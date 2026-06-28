# 영상 → GIF 변환기 설계 문서

- **날짜**: 2026-06-29
- **저장소**: https://github.com/blackrabbitDeveloper/video-to-gif.git
- **배포 URL(예정)**: https://blackrabbitdeveloper.github.io/video-to-gif/
- **상태**: 설계 승인됨, 구현 계획 대기
- **관련 프로젝트**: `convert-to-image`(이미지 포맷 변환기)와 같은 철학을 공유하지만
  관심사·의존성이 달라 별도 저장소로 둔다.

## 1. 목적

브라우저에서만 동작하는 정적 웹앱. 사용자가 영상을 올리면 원하는 **구간**을 잘라
지정한 **fps**와 **가로 크기**로 **GIF**를 만들어 저장한다. 모든 처리가
클라이언트(브라우저)에서 일어나며 영상은 서버로 전송되지 않는다.

## 2. 범위

### 포함 (MVP)
- 영상 로드(드래그&드롭 / 파일 선택)
- 구간 자르기(시작~끝 초 단위)
- fps 조절(기본 12)
- 가로 크기 축소(기본 min(480, 원본 가로), 업스케일 금지)
- GIF 생성 + 미리보기 + 용량 표시
- 저장 위치 지정(File System Access API, 미지원 시 다운로드 폴백)
- 한국어 UI, 깔끔한 다크 테마

### 제외 (YAGNI)
- 포맷 트랜스코딩(MP4↔WebM 등) — 이건 별개의 큰 작업
- 자막/텍스트/스티커 등 편집
- 색상 수·디더링 등 세부 품질 조절(gif.js 기본 quality 고정)
- 서버/계정/업로드 저장

## 3. 기술 결정

- **순수 바닐라 HTML/CSS/JS, 빌드 단계 없음.** GitHub Pages에 파일 그대로 서빙.
- 변환 엔진은 **gif.js**(JS GIF 인코더, 일반 Web Worker 사용). CDN 대신
  `lib/gif.js`와 `lib/gif.worker.js`를 저장소에 포함한다.
- gif.js는 `SharedArrayBuffer`/COOP·COEP가 **필요 없으므로 GitHub Pages에서 그대로
  동작**한다. (이 점이 ffmpeg.wasm 멀티스레드 대신 gif.js를 택한 이유.)
- 프레임 캡처는 **seek 기반**: 숨은 `<video>`를 타임스탬프로 이동(`currentTime`)하고
  `seeked` 이벤트를 기다린 뒤 canvas에 그린다. (MediaRecorder 실시간 녹화 방식은
  속도·구간 제어가 떨어져 제외.)

## 4. 아키텍처 & 파일 구조

```
video-to-gif/
├── index.html
├── css/
│   └── style.css          # 다크 테마
├── js/
│   ├── gif-maker.js       # 순수 헬퍼 + 프레임 캡처/인코딩 코어
│   └── app.js             # UI 상태·이벤트·진행률·저장
├── lib/
│   ├── gif.js             # 벤더링
│   └── gif.worker.js      # gif.js 워커 (필수, 함께 벤더링)
├── serve.mjs              # 로컬 확인용 정적 서버 (0 의존성)
├── package.json           # type:module + test 스크립트
├── .gitignore
├── .nojekyll              # GitHub Pages Jekyll 우회
└── README.md
```

## 5. 모듈 설계

### 5.1 `gif-maker.js`

DOM에 의존하지 않는 순수 헬퍼와, 브라우저 전용 캡처/인코딩 함수를 함께 둔다.
순수 헬퍼만 단위 테스트 대상이다.

순수 함수(테스트 대상):
- `computeDimensions(srcW, srcH, targetW) -> { width, height }`
  - 비율 유지. `targetW`가 `srcW`보다 크면 `srcW`로 클램프(업스케일 금지).
  - 높이는 `round(width * srcH / srcW)`.
- `frameTimestamps(start, end, fps) -> number[]`
  - `start`부터 `end`까지 `1/fps` 간격의 시각 배열. `end` 포함.
- `clampRange(start, end, duration) -> { start, end }`
  - `0 <= start < end <= duration`이 되도록 보정.
- `formatTime(sec) -> string`
  - `mm:ss.s` 형식(예: `1:03.5`).

브라우저 함수(수동 검증):
- `captureFrames(video, { timestamps, width, height }, onProgress) -> Promise<HTMLCanvasElement[] 또는 ImageData[]>`
  - 각 시각으로 `video.currentTime` 설정 → `seeked` 대기 → canvas에 `drawImage` →
    프레임 저장. `onProgress(done, total)` 호출.
- `encodeGif(frames, { fps, width, height }, onProgress) -> Promise<Blob>`
  - `new GIF({ workers, quality, width, height, workerScript: 'lib/gif.worker.js' })`
    로 각 프레임을 `addFrame(frame, { delay: 1000/fps })` 후 `render()`.
    `progress`/`finished` 이벤트로 진행률·결과 처리.

### 5.2 `app.js`

- 입력: 드래그&드롭 영역 + `<input type="file" accept="video/*">`
- 상태: 현재 영상(File, object URL), 메타데이터(duration, videoWidth/Height), 결과 Blob
- 숨은 `<video>`로 메타데이터 로드 후 컨트롤 기본값 세팅
- 컨트롤: 시작/끝 슬라이더(0~duration), fps, 가로 크기. 시작<끝 검증.
- 예상 프레임 수(구간×fps) 표시.
- `GIF 만들기` → `captureFrames`(진행률) → `encodeGif`(진행률) → 미리보기·용량·저장 버튼
- 저장: `showSaveFilePicker`(미지원 시 `<a download>`), 취소 시 결과 유지.

## 6. 데이터 흐름

1. 영상 선택/드롭 → object URL → `<video>` `loadedmetadata`
2. duration·해상도로 컨트롤 기본값(끝=duration, 가로=min(480, 원본 가로))
3. 사용자가 구간/fps/가로 조절 → 예상 프레임 수 갱신
4. `GIF 만들기` → `frameTimestamps` 계산 → `captureFrames`(seek 루프) → `encodeGif`
5. 결과 GIF 미리보기 + 용량 표시
6. 저장(위치 지정)

## 7. 예외 처리 & 엣지 케이스

- 영상 아닌 파일: 거부 + 안내.
- 브라우저가 못 읽는 코덱: `<video>` `error`/메타데이터 실패 → 안내.
- 시작 ≥ 끝: `clampRange`로 보정, 불가하면 `GIF 만들기` 비활성.
- 프레임 폭주: 예상 프레임 수를 표시하고, 과다(예: 300개 초과) 시 용량·시간 경고.
- 가로 크기: 원본보다 크게 설정해도 업스케일하지 않음(`computeDimensions` 클램프).
- 큰 GIF: 캡처/인코딩 2단계 진행률을 노출해 응답성 유지.
- 저장 취소(`AbortError`): 저장하지 않고 결과 유지(재시도 가능).

## 8. 테스트 전략

- **단위 테스트**: `gif-maker.js`의 순수 헬퍼(`computeDimensions`, `frameTimestamps`,
  `clampRange`, `formatTime`)를 `node --test`로 검증.
- **수동 검증**: 임의의 mp4를 로컬 서버(`node serve.mjs`)로 열어 구간 자르기·fps·
  가로 크기 변경·GIF 생성·미리보기·저장을 브라우저에서 확인.

## 9. 배포

1. 로컬 `git init` → 원격 `origin` 연결(완료) → `main` push.
2. GitHub 저장소 **Settings → Pages → Source: `main` / (root)** 활성화(웹에서 직접).
3. `.nojekyll` 포함으로 Jekyll 우회.
4. 배포 URL: https://blackrabbitdeveloper.github.io/video-to-gif/

## 10. 성공 기준

- 영상을 올려 원하는 구간을 GIF로 만들 수 있다.
- fps·가로 크기로 결과 용량이 실제로 달라진다.
- 결과 GIF를 미리보고 원하는 위치에 저장할 수 있다.
- 업스케일 없이 비율이 유지된다.
- GitHub Pages URL에서 설치 없이 바로 사용 가능하다(헤더 설정 불필요).

## 11. 변경 이력

### v1.1 (2026-06-29) — 영상 미리보기 + 1px 가로 단위

- **영상 미리보기**: `<video>`에 `controls`를 달아 화면에 표시하고
  (`loadedmetadata` 시 노출, 코덱 오류 시 숨김), 시작/끝 슬라이더를 움직이면
  `video.currentTime`을 그 값으로 설정해 **경계 프레임을 보며** 구간을 잡는다.
- **1px 가로 단위**: 가로 크기 슬라이더 `step`을 10 → 1로 변경(드래그 + 방향키로
  1px 단위 선택).
- 두 변경 모두 DOM/브라우저 동작이며 순수 헬퍼는 바뀌지 않으므로 단위 테스트(9개)는
  유지되고, 검증은 브라우저 체크리스트로 한다.

### v1.2 (2026-06-29) — 2열 레이아웃 + 직접 입력 + 영상 비율 대응

- **2열 레이아웃**: 드롭존 아래를 반응형 그리드로. 왼쪽 `stage`(영상 미리보기·메타·
  진행률·결과), 오른쪽 `설정` 패널 카드(컨트롤·예상·만들기 버튼). 640px 이하에서는
  단일 열로 전환.
- **직접 입력**: 각 컨트롤 행을 `[라벨][슬라이더][숫자입력][단위]`로 정렬하고,
  슬라이더↔숫자 입력을 양방향 동기화. 슬라이더는 드래그 중 실시간 반영, 숫자 입력은
  `change`(Enter/포커스 아웃) 시 클램프 후 반영(입력 중 덮어쓰기 방지).
- **영상 비율 대응**: 미리보기·결과 GIF에 `max-height: 60vh` + `stage` 가운데 정렬을
  적용해, 가로 영상은 폭에·세로 영상은 높이에 맞춰 레이아웃이 깨지지 않게 한다.
- 순수 헬퍼 변경 없음 → 단위 테스트(9개) 유지, 검증은 브라우저 체크리스트로 한다.

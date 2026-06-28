# 영상 → GIF 변환기 (video-to-gif)

브라우저에서만 동작하는 영상 → GIF 변환기. 영상의 한 구간을 잘라 원하는 fps·가로
크기의 GIF로 만들어 저장합니다. **영상은 서버로 전송되지 않고 브라우저 안에서만
처리됩니다.**

## 사용법

1. https://blackrabbitdeveloper.github.io/video-to-gif/ 접속
2. 영상을 끌어다 놓거나 클릭해서 선택
3. 구간(시작~끝)·fps·가로 크기 조절 후 `GIF 만들기`
4. 미리보고 원하는 위치에 저장

## 로컬 실행

```bash
node serve.mjs        # http://localhost:8000
```

(ES 모듈을 쓰므로 `file://`로 직접 열면 안 되고 위 서버로 열어야 합니다.)

## 테스트

```bash
node --test           # gif-maker.js 순수 헬퍼 단위 테스트
```

## 기술

순수 바닐라 HTML/CSS/JS, 빌드 없음. 숨은 `<video>`를 seek하며 Canvas로 프레임을
캡처하고 gif.js로 인코딩. gif.js는 일반 Web Worker라 COOP/COEP 헤더가 필요 없어
GitHub Pages에서 그대로 동작합니다.

## 배포

`main` 브랜치를 push하고 저장소 **Settings → Pages → Source: `main` / (root)** 를 켜면 됩니다.

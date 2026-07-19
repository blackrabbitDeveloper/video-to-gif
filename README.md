<div align="center">

# Video to GIF

영상의 원하는 구간을 잘라 브라우저에서 GIF로 만듭니다.

[![Open App](https://img.shields.io/badge/Open_App-E8795A?style=for-the-badge&logo=googlechrome&logoColor=white)](https://blackrabbitdeveloper.github.io/video-to-gif/)
[![Tests](https://img.shields.io/badge/Tests-9_passing-248A5A?style=for-the-badge)](#테스트)

</div>

> 업로드 없이 구간, 프레임 수, 출력 크기를 직접 조절하는 local-first 영상 도구입니다.

## 주요 기능

- 시작 및 종료 구간 지정
- FPS와 출력 너비 조절
- 예상 프레임 수와 결과 미리보기
- Dark/Light 공통 테마와 반응형 인터페이스

## 사용법

1. [Video to GIF](https://blackrabbitdeveloper.github.io/video-to-gif/)를 엽니다.
2. 영상을 끌어 놓거나 클릭해 선택합니다.
3. 구간, FPS, 출력 너비를 설정합니다.
4. **GIF 만들기**를 누르고 결과를 저장합니다.

## 로컬 실행

```bash
npm install
npm run dev
```

브라우저에서 <http://localhost:8000>을 엽니다.

## 테스트

```bash
npm test
```

## 기술

- Vanilla HTML, CSS, JavaScript
- HTML Video 및 Canvas API
- gif.js와 Web Worker
- GitHub Pages

## 개인정보

영상 처리와 GIF 생성은 브라우저 안에서 이루어지며 파일을 별도 서버로 전송하지 않습니다.

## 라이선스

저장소의 라이선스 정책을 따릅니다.

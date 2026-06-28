# 영상 → GIF 변환기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 브라우저에서만 동작하는 정적 웹앱으로, 영상의 한 구간을 잘라 지정한 fps·가로 크기의 GIF로 만들어 저장한다.

**Architecture:** 순수 바닐라 HTML/CSS/JS(빌드 없음). 숨은 `<video>`를 타임스탬프로 seek하며 canvas에 프레임을 그려 모으고, gif.js(일반 Web Worker)로 GIF를 인코딩한다. 순수 헬퍼는 ES 모듈로 작성해 브라우저와 Node 테스트가 공유한다. 모든 처리는 클라이언트에서 일어난다.

**Tech Stack:** HTML5 `<video>`/Canvas, ES Modules(브라우저 + Node), gif.js(벤더링, `gif.js` + `gif.worker.js`), Node 내장 테스트 러너(`node --test`).

**작업 디렉터리:** `D:\Projects\other\video-to-gif` (git 초기화·원격 `origin` 연결 완료). Windows PowerShell(`&&` 미지원, `;` 사용). Node v24, npm 사용 가능. `gh` 없음.

---

## 파일 구조

```
video-to-gif/
├── index.html
├── css/style.css
├── js/
│   ├── gif-maker.js        # 순수 헬퍼 + 프레임 캡처/인코딩 코어 (ES 모듈)
│   └── app.js              # UI 오케스트레이션 (ES 모듈)
├── lib/
│   ├── gif.js              # 벤더링
│   └── gif.worker.js       # gif.js 워커 (필수)
├── test/gif-maker.test.js  # 순수 헬퍼 단위 테스트
├── serve.mjs               # 로컬 확인용 정적 서버
├── package.json / .gitignore / .nojekyll / README.md
```

순수 헬퍼(`computeDimensions`/`frameTimestamps`/`clampRange`/`formatTime`)만 `node --test` 대상이고, 브라우저 의존(`captureFrames`/`encodeGif`/`app.js`)은 수동 검증한다. 각 커밋 메시지 끝에 `Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>` 한 줄을 붙인다.

---

## Task 1: 프로젝트 스캐폴딩

**Files:** Create `package.json`, `.gitignore`, `.nojekyll`, `serve.mjs`

- [ ] **Step 1: package.json**

```json
{
  "name": "video-to-gif",
  "version": "1.0.0",
  "description": "브라우저 기반 영상 → GIF 변환기",
  "type": "module",
  "scripts": {
    "test": "node --test",
    "dev": "node serve.mjs"
  },
  "license": "MIT"
}
```

- [ ] **Step 2: .gitignore**

```
node_modules/
.DS_Store
Thumbs.db
*.log
```

- [ ] **Step 3: .nojekyll** — empty file.

- [ ] **Step 4: serve.mjs**

```js
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const PORT = 8000;
const ROOT = process.cwd();
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.gif': 'image/gif',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    const rel = urlPath === '/' ? '/index.html' : urlPath;
    const filePath = normalize(join(ROOT, rel));
    if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end('Forbidden'); return; }
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': TYPES[extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404); res.end('Not Found');
  }
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));
```

- [ ] **Step 5: 커밋**

```bash
git add package.json .gitignore .nojekyll serve.mjs
git commit -m "chore: 프로젝트 스캐폴딩 (package.json, 정적 서버, .nojekyll)"
```

---

## Task 2: `computeDimensions` (TDD)

**Files:** Create `js/gif-maker.js`, `test/gif-maker.test.js`

- [ ] **Step 1: 실패 테스트**

Create `test/gif-maker.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeDimensions } from '../js/gif-maker.js';

test('computeDimensions: 비율 유지하며 가로에 맞춰 축소', () => {
  assert.deepEqual(computeDimensions(1920, 1080, 480), { width: 480, height: 270 });
});

test('computeDimensions: 원본보다 크면 업스케일하지 않고 원본으로 클램프', () => {
  assert.deepEqual(computeDimensions(640, 480, 1000), { width: 640, height: 480 });
});

test('computeDimensions: 정사각형', () => {
  assert.deepEqual(computeDimensions(1000, 1000, 500), { width: 500, height: 500 });
});
```

- [ ] **Step 2: 실패 확인** — Run `node --test` → FAIL (module/function 없음).

- [ ] **Step 3: 구현**

Create `js/gif-maker.js`:

```js
export function computeDimensions(srcW, srcH, targetW) {
  const width = Math.min(targetW, srcW);
  const height = Math.round((width * srcH) / srcW);
  return { width, height };
}
```

- [ ] **Step 4: 통과 확인** — Run `node --test` → PASS (3 tests).

- [ ] **Step 5: 커밋**

```bash
git add js/gif-maker.js test/gif-maker.test.js
git commit -m "feat: computeDimensions — 비율 유지 축소(업스케일 금지)"
```

---

## Task 3: `frameTimestamps` (TDD)

**Files:** Modify `js/gif-maker.js`, `test/gif-maker.test.js`

- [ ] **Step 1: 실패 테스트** — import 줄을 다음으로 교체:

```js
import { computeDimensions, frameTimestamps } from '../js/gif-maker.js';
```

파일 끝에 추가:

```js
test('frameTimestamps: start~end를 1/fps 간격으로(끝 포함)', () => {
  assert.deepEqual(frameTimestamps(0, 1, 2), [0, 0.5, 1]);
});

test('frameTimestamps: 구간 길이 0이면 한 프레임', () => {
  assert.deepEqual(frameTimestamps(0, 0, 10), [0]);
});

test('frameTimestamps: 중간 구간', () => {
  assert.deepEqual(frameTimestamps(2, 3, 4), [2, 2.25, 2.5, 2.75, 3]);
});
```

- [ ] **Step 2: 실패 확인** — Run `node --test` → FAIL.

- [ ] **Step 3: 구현** — `js/gif-maker.js` 끝에 추가:

```js
export function frameTimestamps(start, end, fps) {
  const step = 1 / fps;
  const count = Math.floor((end - start) / step + 1e-9) + 1;
  const ts = [];
  for (let i = 0; i < count; i++) {
    ts.push(Math.round((start + i * step) * 1000) / 1000);
  }
  return ts;
}
```

- [ ] **Step 4: 통과 확인** — Run `node --test` → PASS (6 tests).

- [ ] **Step 5: 커밋**

```bash
git add js/gif-maker.js test/gif-maker.test.js
git commit -m "feat: frameTimestamps — 캡처할 시각 배열 계산"
```

---

## Task 4: `clampRange` (TDD)

**Files:** Modify `js/gif-maker.js`, `test/gif-maker.test.js`

- [ ] **Step 1: 실패 테스트** — import 줄을 다음으로 교체:

```js
import { computeDimensions, frameTimestamps, clampRange } from '../js/gif-maker.js';
```

파일 끝에 추가:

```js
test('clampRange: 범위를 [0, duration]으로 보정', () => {
  assert.deepEqual(clampRange(-1, 5, 10), { start: 0, end: 5 });
  assert.deepEqual(clampRange(2, 20, 10), { start: 2, end: 10 });
});

test('clampRange: start>=end면 전체 구간으로 리셋', () => {
  assert.deepEqual(clampRange(8, 3, 10), { start: 0, end: 10 });
});
```

- [ ] **Step 2: 실패 확인** — Run `node --test` → FAIL.

- [ ] **Step 3: 구현** — `js/gif-maker.js` 끝에 추가:

```js
export function clampRange(start, end, duration) {
  let s = Math.min(Math.max(start, 0), duration);
  let e = Math.min(Math.max(end, 0), duration);
  if (s >= e) { s = 0; e = duration; }
  return { start: s, end: e };
}
```

- [ ] **Step 4: 통과 확인** — Run `node --test` → PASS (8 tests).

- [ ] **Step 5: 커밋**

```bash
git add js/gif-maker.js test/gif-maker.test.js
git commit -m "feat: clampRange — 유효 구간 보정"
```

---

## Task 5: `formatTime` (TDD)

**Files:** Modify `js/gif-maker.js`, `test/gif-maker.test.js`

- [ ] **Step 1: 실패 테스트** — import 줄을 다음으로 교체:

```js
import { computeDimensions, frameTimestamps, clampRange, formatTime } from '../js/gif-maker.js';
```

파일 끝에 추가:

```js
test('formatTime: m:ss.s 형식', () => {
  assert.equal(formatTime(63.5), '1:03.5');
  assert.equal(formatTime(5), '0:05.0');
  assert.equal(formatTime(0), '0:00.0');
});
```

- [ ] **Step 2: 실패 확인** — Run `node --test` → FAIL.

- [ ] **Step 3: 구현** — `js/gif-maker.js` 끝에 추가:

```js
export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = (sec - m * 60).toFixed(1);
  return `${m}:${s.padStart(4, '0')}`;
}
```

- [ ] **Step 4: 통과 확인** — Run `node --test` → PASS (9 tests).

- [ ] **Step 5: 커밋**

```bash
git add js/gif-maker.js test/gif-maker.test.js
git commit -m "feat: formatTime — 초를 m:ss.s로 표시"
```

---

## Task 6: 브라우저 코어 (`seekTo`/`captureFrames`/`encodeGif`)

**Files:** Modify `js/gif-maker.js`

브라우저 전용(Canvas/video/gif.js). Node 단위 테스트 대상이 아니며 Task 10에서 수동 검증한다.

- [ ] **Step 1: 구현** — `js/gif-maker.js` 끝에 추가:

```js
function seekTo(video, t) {
  return new Promise((resolve) => {
    const onSeeked = () => { video.removeEventListener('seeked', onSeeked); resolve(); };
    video.addEventListener('seeked', onSeeked);
    video.currentTime = t;
  });
}

/**
 * 각 타임스탬프로 video를 seek해 width×height canvas에 그린 ImageData 배열을 만든다.
 */
export async function captureFrames(video, { timestamps, width, height }, onProgress) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const frames = [];
  for (let i = 0; i < timestamps.length; i++) {
    await seekTo(video, timestamps[i]);
    ctx.drawImage(video, 0, 0, width, height);
    frames.push(ctx.getImageData(0, 0, width, height));
    if (onProgress) onProgress(i + 1, timestamps.length);
  }
  return frames;
}

/**
 * gif.js로 프레임 배열을 GIF Blob으로 인코딩한다. (window.GIF, lib/gif.worker.js 필요)
 */
export function encodeGif(frames, { fps, width, height }, onProgress) {
  return new Promise((resolve, reject) => {
    const gif = new window.GIF({
      workers: 2,
      quality: 10,
      width,
      height,
      workerScript: 'lib/gif.worker.js',
    });
    const delay = Math.round(1000 / fps);
    for (const frame of frames) gif.addFrame(frame, { delay });
    gif.on('progress', (p) => { if (onProgress) onProgress(p); });
    gif.on('finished', (blob) => resolve(blob));
    gif.on('abort', () => reject(new Error('GIF 인코딩이 중단되었습니다')));
    gif.render();
  });
}
```

- [ ] **Step 2: 회귀 확인** — Run `node --test` → PASS (9 tests; 새 함수는 호출되지 않아 기존 테스트 유지).

- [ ] **Step 3: 커밋**

```bash
git add js/gif-maker.js
git commit -m "feat: captureFrames/encodeGif — seek 캡처 + gif.js 인코딩"
```

---

## Task 7: 화면 구조(index.html) + 다크 테마(style.css)

**Files:** Create `index.html`, `css/style.css`

- [ ] **Step 1: index.html**

```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>영상 → GIF 변환기</title>
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <main class="container">
    <header>
      <h1>영상 → GIF</h1>
      <p class="subtitle">영상의 한 구간을 잘라 GIF로 — 모두 브라우저에서, 업로드 없음</p>
    </header>

    <section id="dropzone" class="dropzone">
      <p>영상을 여기로 끌어다 놓거나 클릭해서 선택하세요</p>
      <input type="file" id="file-input" accept="video/*" hidden>
    </section>

    <video id="video" muted playsinline preload="auto" hidden></video>

    <section id="controls" class="controls" hidden>
      <p id="meta" class="meta"></p>

      <div class="control-row">
        <label class="control-label" for="start">시작 <span id="start-val">0:00.0</span></label>
        <input type="range" id="start" min="0" max="0" step="0.1" value="0">
      </div>
      <div class="control-row">
        <label class="control-label" for="end">끝 <span id="end-val">0:00.0</span></label>
        <input type="range" id="end" min="0" max="0" step="0.1" value="0">
      </div>
      <div class="control-row">
        <label class="control-label" for="fps">fps <span id="fps-val">12</span></label>
        <input type="range" id="fps" min="1" max="24" step="1" value="12">
      </div>
      <div class="control-row">
        <label class="control-label" for="width">가로 <span id="width-val">480px</span></label>
        <input type="range" id="width" min="60" max="60" step="10" value="60">
      </div>

      <p id="estimate" class="estimate"></p>
      <button id="make-btn" disabled>GIF 만들기</button>
    </section>

    <p id="progress" class="progress"></p>
    <section id="result" class="result"></section>

    <footer>
      <p>영상은 서버로 전송되지 않고 브라우저 안에서만 처리됩니다.</p>
    </footer>
  </main>

  <script src="lib/gif.js"></script>
  <script type="module" src="js/app.js"></script>
</body>
</html>
```

- [ ] **Step 2: css/style.css**

```css
:root {
  --bg: #0f1115;
  --surface: #1a1d24;
  --surface-2: #232730;
  --border: #2e333d;
  --text: #e6e8ec;
  --muted: #9aa0aa;
  --accent: #4f8cff;
  --err: #f87171;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: system-ui, "Segoe UI", "Malgun Gothic", sans-serif;
  line-height: 1.5;
}

.container { max-width: 720px; margin: 0 auto; padding: 2rem 1.25rem 4rem; }
header h1 { margin: 0 0 .25rem; font-size: 1.6rem; }
.subtitle { color: var(--muted); margin: 0 0 1.5rem; font-size: .9rem; }

.dropzone {
  border: 2px dashed var(--border);
  border-radius: 12px;
  padding: 2.5rem 1rem;
  text-align: center;
  color: var(--muted);
  cursor: pointer;
  transition: border-color .15s, background .15s;
}
.dropzone:hover { border-color: var(--accent); }
.dropzone.dragover { border-color: var(--accent); background: var(--surface); color: var(--text); }

.controls {
  margin: 1.5rem 0;
  padding: 1rem 1.25rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
}
.meta { margin: 0 0 1rem; color: var(--muted); font-size: .9rem; }
.control-row { display: flex; align-items: center; gap: 1rem; margin: .6rem 0; }
.control-label { width: 7rem; flex: none; color: var(--muted); font-size: .85rem; }
.control-row input[type="range"] { flex: 1; accent-color: var(--accent); }
.estimate { margin: 1rem 0 1rem; color: var(--muted); font-size: .85rem; }

button {
  background: var(--accent);
  color: #fff;
  border: 0;
  border-radius: 8px;
  padding: .6rem 1.4rem;
  font-size: .95rem;
  cursor: pointer;
}
button:disabled { background: var(--surface-2); color: var(--muted); cursor: not-allowed; }

.progress { color: var(--muted); font-size: .9rem; min-height: 1.2em; }
.result { margin-top: 1rem; display: flex; flex-direction: column; gap: .75rem; align-items: flex-start; }
.result .preview { max-width: 100%; border-radius: 8px; border: 1px solid var(--border); }
.result .summary { margin: 0; color: var(--muted); font-size: .9rem; }

footer { margin-top: 3rem; color: var(--muted); font-size: .8rem; text-align: center; }
```

- [ ] **Step 3: 커밋**

```bash
git add index.html css/style.css
git commit -m "feat: 화면 구조와 다크 테마 스타일"
```

---

## Task 8: UI 오케스트레이션(app.js)

**Files:** Create `js/app.js`

브라우저 전용. Task 10에서 수동 검증한다.

- [ ] **Step 1: app.js**

```js
import {
  computeDimensions, frameTimestamps, clampRange, formatTime, captureFrames, encodeGif,
} from './gif-maker.js';

const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('file-input');
const video = document.getElementById('video');
const controls = document.getElementById('controls');
const metaEl = document.getElementById('meta');
const startSlider = document.getElementById('start');
const endSlider = document.getElementById('end');
const startVal = document.getElementById('start-val');
const endVal = document.getElementById('end-val');
const fpsSlider = document.getElementById('fps');
const fpsVal = document.getElementById('fps-val');
const widthSlider = document.getElementById('width');
const widthVal = document.getElementById('width-val');
const estimateEl = document.getElementById('estimate');
const makeBtn = document.getElementById('make-btn');
const progressEl = document.getElementById('progress');
const resultEl = document.getElementById('result');

let videoUrl = null;
let baseName = 'animation';
let duration = 0;
let srcW = 0;
let srcH = 0;
let resultBlob = null;
let resultUrl = null;

const canPickLocation = () => 'showSaveFilePicker' in window;

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

function loadVideo(file) {
  if (!file || !file.type.startsWith('video/')) {
    metaEl.textContent = '영상 파일이 아닙니다.';
    controls.hidden = true;
    return;
  }
  baseName = file.name.replace(/\.[^.]+$/, '') || 'animation';
  if (videoUrl) URL.revokeObjectURL(videoUrl);
  videoUrl = URL.createObjectURL(file);
  resetResult();
  progressEl.textContent = '';
  video.src = videoUrl;
}

video.addEventListener('loadedmetadata', () => {
  duration = video.duration;
  srcW = video.videoWidth;
  srcH = video.videoHeight;
  startSlider.max = duration; startSlider.value = 0;
  endSlider.max = duration; endSlider.value = duration;
  fpsSlider.value = 12;
  widthSlider.max = srcW; widthSlider.value = Math.min(480, srcW);
  metaEl.textContent = `${formatTime(duration)} · ${srcW}×${srcH}`;
  controls.hidden = false;
  syncLabels();
});

video.addEventListener('error', () => {
  metaEl.textContent = '이 영상을 브라우저에서 열 수 없습니다(코덱 미지원일 수 있음).';
  controls.hidden = true;
});

function syncLabels() {
  let s = Number(startSlider.value);
  let e = Number(endSlider.value);
  startVal.textContent = formatTime(s);
  endVal.textContent = formatTime(e);
  fpsVal.textContent = fpsSlider.value;
  const { width, height } = computeDimensions(srcW, srcH, Number(widthSlider.value));
  widthVal.textContent = `${width}px`;
  const { start, end } = clampRange(s, e, duration);
  const frames = frameTimestamps(start, end, Number(fpsSlider.value)).length;
  estimateEl.textContent = `예상 ${frames}프레임 · ${width}×${height}`
    + (frames > 300 ? ' ⚠ 프레임이 많아 용량·시간이 큽니다' : '');
  makeBtn.disabled = !(e > s);
}

async function handleMake() {
  makeBtn.disabled = true;
  resetResult();
  const { start, end } = clampRange(Number(startSlider.value), Number(endSlider.value), duration);
  const fps = Number(fpsSlider.value);
  const { width, height } = computeDimensions(srcW, srcH, Number(widthSlider.value));
  const timestamps = frameTimestamps(start, end, fps);
  try {
    progressEl.textContent = `프레임 캡처 중… 0/${timestamps.length}`;
    const frames = await captureFrames(video, { timestamps, width, height }, (done, total) => {
      progressEl.textContent = `프레임 캡처 중… ${done}/${total}`;
    });
    progressEl.textContent = 'GIF 인코딩 중… 0%';
    const blob = await encodeGif(frames, { fps, width, height }, (p) => {
      progressEl.textContent = `GIF 인코딩 중… ${Math.round(p * 100)}%`;
    });
    progressEl.textContent = '';
    showResult(blob);
  } catch (err) {
    progressEl.textContent = '실패: ' + err.message;
  } finally {
    makeBtn.disabled = false;
  }
}

function showResult(blob) {
  resultBlob = blob;
  resultUrl = URL.createObjectURL(blob);
  resultEl.innerHTML = `<img class="preview" src="${resultUrl}" alt="결과 GIF"><p class="summary">${formatBytes(blob.size)}</p>`;
  const btn = document.createElement('button');
  btn.textContent = canPickLocation() ? '저장 위치 선택' : 'GIF 다운로드';
  btn.addEventListener('click', saveResult);
  resultEl.appendChild(btn);
}

function resetResult() {
  resultBlob = null;
  if (resultUrl) { URL.revokeObjectURL(resultUrl); resultUrl = null; }
  resultEl.innerHTML = '';
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function saveResult() {
  if (!resultBlob) return;
  const name = baseName + '.gif';
  try {
    if (canPickLocation()) {
      const handle = await window.showSaveFilePicker({
        suggestedName: name,
        types: [{ description: 'GIF', accept: { 'image/gif': ['.gif'] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(resultBlob);
      await writable.close();
    } else {
      downloadBlob(resultBlob, name);
    }
  } catch (err) {
    if (err.name === 'AbortError') return;
    downloadBlob(resultBlob, name);
  }
}

startSlider.addEventListener('input', () => {
  if (Number(startSlider.value) > Number(endSlider.value)) endSlider.value = startSlider.value;
  syncLabels();
});
endSlider.addEventListener('input', () => {
  if (Number(endSlider.value) < Number(startSlider.value)) startSlider.value = endSlider.value;
  syncLabels();
});
fpsSlider.addEventListener('input', syncLabels);
widthSlider.addEventListener('input', syncLabels);
makeBtn.addEventListener('click', handleMake);

dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropzone.classList.remove('dragover');
  loadVideo(e.dataTransfer.files[0]);
});
dropzone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => loadVideo(fileInput.files[0]));
```

- [ ] **Step 2: 커밋**

```bash
git add js/app.js
git commit -m "feat: app.js — 영상 로드·구간/fps/가로 컨트롤·진행률·저장"
```

---

## Task 9: gif.js 벤더링

**Files:** Create `lib/gif.js`, `lib/gif.worker.js`

- [ ] **Step 1: 내려받기 (PowerShell)**

```powershell
New-Item -ItemType Directory -Path "lib" -Force | Out-Null
Invoke-WebRequest -Uri "https://cdnjs.cloudflare.com/ajax/libs/gif.js/0.2.0/gif.js" -OutFile "lib/gif.js" -UseBasicParsing
Invoke-WebRequest -Uri "https://cdnjs.cloudflare.com/ajax/libs/gif.js/0.2.0/gif.worker.js" -OutFile "lib/gif.worker.js" -UseBasicParsing
```

- [ ] **Step 2: 검증**

```powershell
(Get-Item "lib/gif.js").Length; (Get-Item "lib/gif.worker.js").Length
```

Expected: `gif.js`는 약 28KB(20,000바이트 이상), `gif.worker.js`는 약 19KB(10,000바이트 이상), 둘 다 0 아님. (네트워크가 막히면 동일 버전 파일을 수동으로 `lib/`에 넣는다.)

- [ ] **Step 3: 커밋**

```bash
git add lib/gif.js lib/gif.worker.js
git commit -m "chore: gif.js 0.2.0 벤더링 (gif.js + gif.worker.js)"
```

---

## Task 10: 브라우저 수동 검증 + README

**Files:** Create `README.md`

브라우저 의존 코드를 실제 동작으로 검증한다. 샘플은 임의의 짧은 `.mp4`를 사용한다.

- [ ] **Step 1: 로컬 서버 실행** — Run `node serve.mjs` → 콘솔 `http://localhost:8000`, 브라우저로 접속.

- [ ] **Step 2: 수동 체크리스트**

- [ ] mp4를 드롭 → 길이·해상도 표시, 컨트롤 노출
- [ ] 시작/끝 슬라이더로 구간 지정 → 라벨이 `m:ss.s`로 갱신, 예상 프레임 수 갱신
- [ ] 시작을 끝보다 뒤로 끌면 자동 보정(겹침 방지)
- [ ] fps·가로 변경 → 예상 프레임 수/해상도 갱신
- [ ] `GIF 만들기` → 캡처 진행률 → 인코딩 진행률 → 결과 GIF 미리보기 + 용량
- [ ] `저장 위치 선택`(Chrome/Edge)으로 원하는 위치에 `.gif` 저장 / 취소 시 결과 유지
- [ ] 가로를 원본보다 크게 해도 업스케일 안 됨(미리보기 크기 확인)
- [ ] 영상 아닌 파일 드롭 → "영상 파일이 아닙니다" 안내

- [ ] **Step 3: README.md**

```markdown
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
```

- [ ] **Step 4: 커밋**

```bash
git add README.md
git commit -m "docs: README — 사용법, 로컬 실행, 테스트, 배포 안내"
```

---

## Task 11: 배포 (사용자 확인 필요)

원격 push는 외부 공개 작업이므로 실행 전 사용자 확인을 받는다.

- [ ] **Step 1: 최종 테스트** — Run `node --test` → PASS (9 tests).

- [ ] **Step 2: main push (사용자 확인 후)**

```bash
git push -u origin main
```

- [ ] **Step 3: Pages 활성화 안내** — `gh` 없음. 사용자가 웹에서: 저장소 → **Settings → Pages → Source: `Deploy from a branch` → Branch: `main` / `/ (root)` → Save**. 1~2분 후 https://blackrabbitdeveloper.github.io/video-to-gif/ 확인.

- [ ] **Step 4: 배포 확인** — 배포 URL에서 짧은 영상으로 GIF 생성·저장 동작 확인.

---

## 완료 기준 (설계서 §10 대응)

- [ ] 영상을 올려 원하는 구간을 GIF로 만들 수 있다 (Task 6, 8, 10)
- [ ] fps·가로 크기로 결과 용량이 달라진다 (Task 8, 10)
- [ ] 결과 GIF 미리보기 + 원하는 위치 저장 (Task 8, 10)
- [ ] 업스케일 없이 비율 유지 (Task 2, 8, 10)
- [ ] GitHub Pages에서 설치·헤더 설정 없이 사용 가능 (Task 9, 11)
```

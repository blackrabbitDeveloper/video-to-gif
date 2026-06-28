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
const startNum = document.getElementById('start-num');
const endNum = document.getElementById('end-num');
const fpsSlider = document.getElementById('fps');
const fpsNum = document.getElementById('fps-num');
const widthSlider = document.getElementById('width');
const widthNum = document.getElementById('width-num');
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
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

function loadVideo(file) {
  if (!file || !file.type.startsWith('video/')) {
    metaEl.textContent = '영상 파일이 아닙니다.';
    controls.hidden = true;
    video.hidden = true;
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
  startSlider.max = duration; startNum.max = duration; startSlider.value = 0;
  endSlider.max = duration; endNum.max = duration; endSlider.value = duration;
  fpsSlider.value = 12;
  widthSlider.max = srcW; widthNum.max = srcW; widthSlider.value = Math.min(480, srcW);
  metaEl.textContent = `${formatTime(duration)} · ${srcW}×${srcH}`;
  controls.hidden = false;
  video.hidden = false;
  syncAll();
});

video.addEventListener('error', () => {
  metaEl.textContent = '이 영상을 브라우저에서 열 수 없습니다(코덱 미지원일 수 있음).';
  controls.hidden = true;
  video.hidden = true;
});

function updateEstimate() {
  const s = Number(startSlider.value);
  const e = Number(endSlider.value);
  const fps = Number(fpsSlider.value);
  const { width, height } = computeDimensions(srcW, srcH, Number(widthSlider.value));
  const { start, end } = clampRange(s, e, duration);
  const frames = frameTimestamps(start, end, fps).length;
  estimateEl.textContent = `예상 ${frames}프레임 · ${width}×${height}`
    + (frames > 300 ? ' ⚠ 프레임이 많아 용량·시간이 큽니다' : '');
  makeBtn.disabled = !(e > s);
}

// 슬라이더 값을 숫자 입력칸에 반영하고 예상치를 갱신
function syncAll() {
  startNum.value = Number(startSlider.value).toFixed(1);
  endNum.value = Number(endSlider.value).toFixed(1);
  fpsNum.value = Number(fpsSlider.value);
  widthNum.value = Number(widthSlider.value);
  updateEstimate();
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

// 슬라이더: 드래그 중 실시간 반영(미리보기 seek 포함)
startSlider.addEventListener('input', () => {
  if (Number(startSlider.value) > Number(endSlider.value)) endSlider.value = startSlider.value;
  video.currentTime = Number(startSlider.value);
  syncAll();
});
endSlider.addEventListener('input', () => {
  if (Number(endSlider.value) < Number(startSlider.value)) startSlider.value = endSlider.value;
  video.currentTime = Number(endSlider.value);
  syncAll();
});
fpsSlider.addEventListener('input', syncAll);
widthSlider.addEventListener('input', syncAll);

// 숫자 입력: Enter/포커스 아웃 시 반영(클램프 후 슬라이더 동기화)
startNum.addEventListener('change', () => {
  const v = clamp(Number(startNum.value) || 0, 0, duration);
  startSlider.value = v;
  if (v > Number(endSlider.value)) endSlider.value = v;
  video.currentTime = v;
  syncAll();
});
endNum.addEventListener('change', () => {
  const v = clamp(Number(endNum.value) || 0, 0, duration);
  endSlider.value = v;
  if (v < Number(startSlider.value)) startSlider.value = v;
  video.currentTime = v;
  syncAll();
});
fpsNum.addEventListener('change', () => {
  const v = clamp(Math.round(Number(fpsNum.value) || 12), 1, 24);
  fpsSlider.value = v;
  syncAll();
});
widthNum.addEventListener('change', () => {
  const v = clamp(Math.round(Number(widthNum.value) || 0), 60, srcW || 60);
  widthSlider.value = v;
  syncAll();
});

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

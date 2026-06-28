export function computeDimensions(srcW, srcH, targetW) {
  const width = Math.min(targetW, srcW);
  const height = Math.round((width * srcH) / srcW);
  return { width, height };
}

export function frameTimestamps(start, end, fps) {
  const step = 1 / fps;
  const count = Math.floor((end - start) / step + 1e-9) + 1;
  const ts = [];
  for (let i = 0; i < count; i++) {
    ts.push(Math.round((start + i * step) * 1000) / 1000);
  }
  return ts;
}

export function clampRange(start, end, duration) {
  let s = Math.min(Math.max(start, 0), duration);
  let e = Math.min(Math.max(end, 0), duration);
  if (s >= e) { s = 0; e = duration; }
  return { start: s, end: e };
}

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = (sec - m * 60).toFixed(1);
  return `${m}:${s.padStart(4, '0')}`;
}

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

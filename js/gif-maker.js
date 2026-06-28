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

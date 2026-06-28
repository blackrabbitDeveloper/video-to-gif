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

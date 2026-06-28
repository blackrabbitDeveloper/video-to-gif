export function computeDimensions(srcW, srcH, targetW) {
  const width = Math.min(targetW, srcW);
  const height = Math.round((width * srcH) / srcW);
  return { width, height };
}

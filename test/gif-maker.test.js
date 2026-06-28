import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeDimensions, frameTimestamps, clampRange, formatTime } from '../js/gif-maker.js';

test('computeDimensions: 비율 유지하며 가로에 맞춰 축소', () => {
  assert.deepEqual(computeDimensions(1920, 1080, 480), { width: 480, height: 270 });
});

test('computeDimensions: 원본보다 크면 업스케일하지 않고 원본으로 클램프', () => {
  assert.deepEqual(computeDimensions(640, 480, 1000), { width: 640, height: 480 });
});

test('computeDimensions: 정사각형', () => {
  assert.deepEqual(computeDimensions(1000, 1000, 500), { width: 500, height: 500 });
});

test('frameTimestamps: start~end를 1/fps 간격으로(끝 포함)', () => {
  assert.deepEqual(frameTimestamps(0, 1, 2), [0, 0.5, 1]);
});

test('frameTimestamps: 구간 길이 0이면 한 프레임', () => {
  assert.deepEqual(frameTimestamps(0, 0, 10), [0]);
});

test('frameTimestamps: 중간 구간', () => {
  assert.deepEqual(frameTimestamps(2, 3, 4), [2, 2.25, 2.5, 2.75, 3]);
});

test('clampRange: 범위를 [0, duration]으로 보정', () => {
  assert.deepEqual(clampRange(-1, 5, 10), { start: 0, end: 5 });
  assert.deepEqual(clampRange(2, 20, 10), { start: 2, end: 10 });
});

test('clampRange: start>=end면 전체 구간으로 리셋', () => {
  assert.deepEqual(clampRange(8, 3, 10), { start: 0, end: 10 });
});

test('formatTime: m:ss.s 형식', () => {
  assert.equal(formatTime(63.5), '1:03.5');
  assert.equal(formatTime(5), '0:05.0');
  assert.equal(formatTime(0), '0:00.0');
});

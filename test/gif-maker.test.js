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

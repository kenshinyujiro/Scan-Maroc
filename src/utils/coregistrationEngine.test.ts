import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyGcpNudge,
  computeCrossSensorShift,
  shiftRasterBilinear,
} from './coregistrationEngine.ts';

test('computeCrossSensorShift detects a known 1-pixel shift and aligns via shiftRasterBilinear', () => {
  const rows = 24;
  const cols = 24;
  const ref = new Float64Array(rows * cols);
  const shifted = new Float64Array(rows * cols);

  // Create a distinct high-contrast structural rectangle in reference
  for (let r = 6; r <= 14; r++) {
    for (let c = 7; c <= 15; c++) {
      ref[r * cols + c] = 10;
    }
  }
  // Shift secondary raster by (+1 col, +1 row)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const srcR = r - 1;
      const srcC = c - 1;
      if (srcR >= 0 && srcC >= 0) {
        shifted[r * cols + c] = ref[srcR * cols + srcC];
      }
    }
  }

  const res = computeCrossSensorShift({
    referenceOptical: ref,
    secondarySensor: shifted,
    rows,
    cols,
    cellResM: 10,
  });

  assert.equal(res.telemetry.applied, true);
  assert.ok(res.dxPx > 0.6 && res.dxPx <= 1.3, `Expected dxPx ~1, got ${res.dxPx}`);
  assert.ok(res.dyPx > 0.6 && res.dyPx <= 1.3, `Expected dyPx ~1, got ${res.dyPx}`);
  assert.ok(res.residualShiftM <= 1.15);

  const aligned = shiftRasterBilinear(shifted, rows, cols, res.dxPx, res.dyPx);
  assert.ok(aligned[10 * cols + 11] > 8.5, 'Aligned interior pixel should match reference');
});

test('applyGcpNudge translates north/east meter offsets accurately into WGS84 coordinates', () => {
  const baseLat = 31.21;
  const baseLon = -7.87;
  const moved = applyGcpNudge(baseLat, baseLon, 11.132, 0);
  assert.ok(Math.abs(moved.lat - (baseLat + 0.0001)) < 1e-5);
  assert.equal(moved.lon, baseLon);
});

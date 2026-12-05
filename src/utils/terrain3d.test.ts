import test from 'node:test';
import assert from 'node:assert/strict';
import type { ReliefPatch3D, SurferGrid3D } from '../types/geospatial';
import {
  buildSurferQuads,
  buildTerrainQuads,
  extractGridContours,
  getTerrainCellColor,
  projectSurferMarkers,
  projectTerrainPoint,
} from './terrain3d';

test('projectTerrainPoint produces finite bounded coordinates for center and corners', () => {
  const center = projectTerrainPoint(10, 10, 20, 20, 0.5, 0.65, 0.72, 340, 220, 1);
  assert.ok(Number.isFinite(center.sx) && Number.isFinite(center.sy));
  assert.ok(center.sx > 80 && center.sx < 260);
  assert.ok(center.sy > 40 && center.sy < 190);
});

test('buildTerrainQuads returns (rows-1)*(cols-1) sorted quads with valid colors', () => {
  const rows = 8;
  const cols = 8;
  const zeros = Array.from({ length: rows }, () => Array(cols).fill(0));
  const elev = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => 500 + r * 0.5 - c * 0.2),
  );
  const patch: ReliefPatch3D = {
    rows,
    cols,
    elevation: elev,
    anomaly: zeros.map((row) => row.map(() => 1.8)),
    thermal: zeros.map((row) => row.map(() => 1.5)),
    palsar: zeros.map((row) => row.map(() => -10.5)),
    center_row: 4,
    center_col: 4,
  };

  const quads = buildTerrainQuads(patch, 'relief', 0.65, 0.7, 320, 210, 1);
  assert.equal(quads.length, (rows - 1) * (cols - 1));
  for (let i = 1; i < quads.length; i++) {
    assert.ok(quads[i].avgDepth >= quads[i - 1].avgDepth);
  }
  assert.ok(getTerrainCellColor(0.9, 'thermal').startsWith('rgb('));
  assert.ok(getTerrainCellColor(0.5, 'palsar').startsWith('rgb('));
  assert.ok(getTerrainCellColor(0.85, 'similarity').startsWith('rgb('));
});

test('extractGridContours and projectSurferMarkers produce valid Surfer contours and pins', () => {
  const n = 12;
  const elev = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => 200 + Math.sin(r * 0.4) * 5 + c * 0.8),
  );
  const anom = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => 0.4 + Math.exp(-((r - 6) ** 2 + (c - 6) ** 2) / 8) * 2.4),
  );
  const grid: SurferGrid3D = {
    rows: n,
    cols: n,
    bounds: [
      [32.938, -8.455],
      [32.946, -8.444],
    ],
    elevation: elev,
    anomaly: anom,
    ndvi: anom,
    ndwi: anom,
    swir1_nir: anom,
    thermal: anom,
    geophysical: anom,
    palsar: anom,
    similarity: anom,
  };

  const built = buildSurferQuads(grid, 'anomaly', 0.68, 0.74, 380, 240, 1, 1.2);
  assert.equal(built.quads.length, (n - 1) * (n - 1));
  const contours = extractGridContours(grid.anomaly, built.elevNormMatrix, 6);
  assert.ok(contours.length > 10, `Expected contour segments, got ${contours.length}`);

  const projected = projectSurferMarkers(
    [
      {
        id: 'R-1',
        category: 'reference',
        lat: 32.9426529,
        lon: -8.450209,
        subtitle: 'Ref 1',
        metricLabel: '95%',
      },
      {
        id: 'OUT-1',
        category: 'reference',
        lat: 31.0,
        lon: -7.0,
        subtitle: 'Outside',
        metricLabel: '0%',
      },
    ],
    grid,
    built.elevNormMatrix,
    0.68,
    0.74,
    380,
    240,
    1,
    1.2,
  );
  assert.equal(projected.length, 1);
  assert.equal(projected[0].id, 'R-1');
  assert.ok(projected[0].topSy < projected[0].baseSy);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStakeoutCsv,
  buildStakeoutGrid1m,
  computeLandmarkOffset,
  generateSampleFieldCsv,
  parseFieldSurveyText,
  refineSubPixelPeak,
} from './submeterPrecision';
import type { BBox } from '../types/geospatial';

test('refineSubPixelPeak localizes sub-pixel peak accurately within [-0.5, 0.5] px and reduces effective resolution with multi-date stacking', () => {
  // 5x5 grid with asymmetric peak shifted slightly South-East of (2, 2)
  const rows = 5;
  const cols = 5;
  const vals = new Float64Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dr = r - 2.25;
      const dc = c - 2.3;
      vals[r * cols + c] = 10 - (dr * dr + dc * dc);
    }
  }
  const bbox: BBox = [-5.56, 34.06, -5.55, 34.07];
  const singleDate = refineSubPixelPeak(vals, rows, cols, 2, 2, bbox, 1, 10);
  const stacked6 = refineSubPixelPeak(vals, rows, cols, 2, 2, bbox, 6, 10);

  assert.ok(singleDate.offsetRow > 0.15 && singleDate.offsetRow < 0.35);
  assert.ok(singleDate.offsetCol > 0.2 && singleDate.offsetCol < 0.4);
  assert.ok(singleDate.shiftMeters > 0);
  assert.equal(singleDate.effectiveResM, 10);
  assert.ok(stacked6.effectiveResM < 4.5, `Expected stacked resolution < 4.5m, got ${stacked6.effectiveResM}`);
  assert.ok(stacked6.uncertaintyRadiusM < singleDate.uncertaintyRadiusM);
});

test('buildStakeoutGrid1m creates 100 exact 1m² cells with peak identification and CSV export', () => {
  const grid = buildStakeoutGrid1m({
    targetId: 'C-1',
    centerLat: 34.0734,
    centerLon: -5.5547,
    gridDim: 10,
    cellSizeM: 1.0,
  });

  assert.equal(grid.cells.length, 100);
  assert.equal(grid.cellSizeM, 1.0);
  assert.equal(grid.cells[0].id, 'A1');
  assert.equal(grid.cells[99].id, 'J10');
  const peaks = grid.cells.filter((c) => c.isPeak);
  assert.equal(peaks.length, 1);
  assert.equal(peaks[0].id, grid.peakCellId);

  const csv = buildStakeoutCsv(grid);
  const lines = csv.split('\n');
  assert.equal(lines.length, 101);
  assert.ok(lines[0].includes('cell_id,target_id,lat_wgs84'));
});

test('computeLandmarkOffset calculates exact meter distances and cardinal azimuths', () => {
  // ~11.132m directly North
  const north = computeLandmarkOffset(34.0, -5.5, 34.0001, -5.5);
  assert.ok(Math.abs(north.distanceM - 11.13) < 0.1);
  assert.equal(north.cardinalFr, 'N');
  assert.equal(north.cardinalAr, 'شمال');
  assert.ok(north.deltaNorthM > 11 && Math.abs(north.deltaEastM) < 0.01);

  // Due East
  const east = computeLandmarkOffset(34.0, -5.5, 34.0, -5.4998);
  assert.equal(east.cardinalFr, 'E');
  assert.ok(Math.abs(east.bearingDeg - 90) < 0.5);
  assert.ok(east.distanceM > 15 && east.distanceM < 22);
});

test('parseFieldSurveyText parses local meter CSV (GPR/Magnetometer) into 1m² grid and SurferGrid3D', () => {
  const sampleCsv = generateSampleFieldCsv('gpr');
  const dataset = parseFieldSurveyText({
    content: sampleCsv,
    fileName: 'sample_gpr_1m.csv',
    sensorKind: 'gpr',
    anchorLat: 34.0734,
    anchorLon: -5.5547,
    baseElevationM: 405,
  });

  assert.equal(dataset.coordinateMode, 'local_meters');
  assert.equal(dataset.pointCount, 225);
  assert.ok(dataset.cellSizeM <= 1.05, `Expected ~1m cell size, got ${dataset.cellSizeM}`);
  assert.ok(dataset.maxVal > dataset.minVal + 40);
  assert.equal(dataset.surferGrid.rows, dataset.rows);
  assert.equal(dataset.surferGrid.cols, dataset.cols);
  assert.ok(Array.isArray(dataset.surferGrid.field_1m));
});

test('parseFieldSurveyText parses Golden Software Surfer ASCII DSAA (.grd) files', () => {
  const dsaa = [
    'DSAA',
    '4 4',
    '0 3',
    '0 3',
    '10 95',
    '10 15 20 12',
    '14 40 55 18',
    '12 65 95 25',
    '11 20 22 14',
  ].join('\n');

  const dataset = parseFieldSurveyText({
    content: dsaa,
    fileName: 'resistivity_patch.grd',
    sensorKind: 'resistivity',
    anchorLat: 34.0734,
    anchorLon: -5.5547,
  });

  assert.equal(dataset.rows, 4);
  assert.equal(dataset.cols, 4);
  assert.equal(dataset.cellSizeM, 1);
  assert.equal(dataset.maxVal, 95);
  assert.equal(dataset.minVal, 10);
});

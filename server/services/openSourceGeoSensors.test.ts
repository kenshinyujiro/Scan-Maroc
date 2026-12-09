import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeVhrTilePatchRgb,
  computeVhrTileCoordinates,
  decodeEsaWorldCoverCode,
  estimateInterSatelliteShift,
  getRollingSatelliteDateWindow,
} from './openSourceGeoSensors.ts';

function buildSyntheticTile(
  bgRgb: [number, number, number],
  coreRgb: [number, number, number],
  cx = 128,
  cy = 128,
  coreRadius = 4,
): Uint8Array {
  const w = 256;
  const h = 256;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const inCore = Math.abs(x - cx) <= coreRadius && Math.abs(y - cy) <= coreRadius;
      // Add realistic subtle spatial variation in background so tile is not flagged blank
      const jitter = ((x * 7 + y * 13) % 19) - 9;
      const [r, g, b] = inCore ? coreRgb : bgRgb;
      data[idx] = Math.max(0, Math.min(255, r + (inCore ? 0 : jitter)));
      data[idx + 1] = Math.max(0, Math.min(255, g + (inCore ? 0 : jitter)));
      data[idx + 2] = Math.max(0, Math.min(255, b + (inCore ? 0 : jitter)));
      data[idx + 3] = 255;
    }
  }
  return data;
}

function buildTexturedShiftTile(shiftX = 0, shiftY = 0): Uint8Array {
  const w = 256;
  const h = 256;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = x - shiftX;
      const sy = y - shiftY;
      // Rich multi-frequency non-periodic terrain texture + landmark ridge
      const v1 = Math.sin(sx * 0.19) * Math.cos(sy * 0.17) * 48;
      const v2 = Math.sin((sx + sy * 0.7) * 0.31) * 28;
      const dLandmark = Math.hypot(sx - 124, sy - 131);
      const landmark = dLandmark < 7 ? -65 : dLandmark < 12 ? 42 : 0;
      const lum = Math.max(12, Math.min(245, Math.round(135 + v1 + v2 + landmark)));
      const idx = (y * w + x) * 4;
      data[idx] = lum;
      data[idx + 1] = Math.max(0, lum - 12);
      data[idx + 2] = Math.max(0, lum - 28);
      data[idx + 3] = 255;
    }
  }
  return data;
}

test('computeVhrTileCoordinates computes exact Web Mercator zoom-18 Esri Maxar tile and pixel coordinates', () => {
  const tile = computeVhrTileCoordinates(31.6295, -7.9811, 18);
  assert.equal(tile.zoom, 18);
  assert.ok(tile.tileX > 0 && tile.tileX < 2 ** 18);
  assert.ok(tile.tileY > 0 && tile.tileY < 2 ** 18);
  assert.ok(tile.pixelX >= 0 && tile.pixelX <= 255);
  assert.ok(tile.pixelY >= 0 && tile.pixelY <= 255);
  assert.ok(tile.pixelXPct >= 0 && tile.pixelXPct <= 100);
  assert.ok(tile.pixelYPct >= 0 && tile.pixelYPct <= 100);
  // At ~31.6°N and Z18, ground resolution is ~0.51 m/px
  assert.ok(tile.metersPerPixel >= 0.45 && tile.metersPerPixel <= 0.56);
  assert.equal(
    tile.tileUrl,
    `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/${tile.tileY}/${tile.tileX}`,
  );
  const gTile = computeVhrTileCoordinates(31.6295, -7.9811, 19, 'google_earth');
  assert.ok(gTile.tileUrl.includes('mt1.google.com/vt/lyrs=s'));
  assert.ok(gTile.metersPerPixel < 0.35);
});

test('analyzeVhrTilePatchRgb accurately classifies trees, white roofs, dark well mouths, bare soil, rejects blanks, and detects neighbor tree contrast', () => {
  // 1. Tree canopy (rich dark green foliage over ochre Moroccan soil)
  const treeTile = buildSyntheticTile([178, 138, 102], [46, 98, 42]);
  const treeRes = analyzeVhrTilePatchRgb(treeTile, 256, 256, 128, 128, 0.25);
  assert.equal(treeRes.isBlankTile, false);
  assert.equal(treeRes.surfaceClass, 'tree_canopy');
  assert.equal(treeRes.flags.treeDetected, true);

  // 2. Modern white concrete roof
  const roofTile = buildSyntheticTile([156, 124, 98], [228, 226, 222]);
  const roofRes = analyzeVhrTilePatchRgb(roofTile, 256, 256, 128, 128, 0.25);
  assert.equal(roofRes.surfaceClass, 'building_roof');
  assert.equal(roofRes.flags.buildingDetected, true);

  // 3. Dark circular well mouth surrounded by bright dry rim
  const wellTile = buildSyntheticTile([165, 140, 114], [28, 34, 38]);
  const wellRes = analyzeVhrTilePatchRgb(wellTile, 256, 256, 128, 128, 0.25);
  assert.equal(wellRes.surfaceClass, 'water_or_well_rim');
  assert.equal(wellRes.flags.waterOrDepressionDetected, true);

  // 4. Bare warm ochre Moroccan soil with a neighboring green tree 12px (~3m) east
  const soilWithNeighbor = buildSyntheticTile([172, 132, 98], [166, 126, 92]);
  for (let y = 123; y <= 133; y++) {
    for (let x = 136; x <= 146; x++) {
      const idx = (y * 256 + x) * 4;
      soilWithNeighbor[idx] = 40;
      soilWithNeighbor[idx + 1] = 104;
      soilWithNeighbor[idx + 2] = 36;
    }
  }
  const soilRes = analyzeVhrTilePatchRgb(soilWithNeighbor, 256, 256, 128, 128, 0.25);
  assert.equal(soilRes.surfaceClass, 'bare_soil_rock');
  assert.equal(soilRes.flags.bareSoilDetected, true);
  assert.ok(soilRes.neighborSummary, 'neighborSummary should be present');
  assert.equal(soilRes.neighborSummary.centerDiffersFromNeighbor, true);
  assert.equal(soilRes.neighborSummary.neighborHasTree, true);

  // 5. Flat uniform gray placeholder tile ("Map data not available")
  const blankTile = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < 256 * 256; i++) {
    blankTile[i * 4] = 210;
    blankTile[i * 4 + 1] = 210;
    blankTile[i * 4 + 2] = 210;
    blankTile[i * 4 + 3] = 255;
  }
  const blankRes = analyzeVhrTilePatchRgb(blankTile, 256, 256, 128, 128, 0.25);
  assert.equal(blankRes.isBlankTile, true);
  assert.equal(blankRes.surfaceClass, 'uncertain');
});

test('estimateInterSatelliteShift accurately detects 0m alignment, 2m compensated shift, and >4m doubt warning between Maxar and Google Earth', () => {
  const baseTile = buildTexturedShiftTile(0, 0);

  // Case 1: Identical aligned tiles -> status aligned, no doubt flag
  const aligned = estimateInterSatelliteShift({
    refRgba: baseTile,
    refW: 256,
    refH: 256,
    cmpRgba: baseTile,
    cmpW: 256,
    cmpH: 256,
    refPx: 128,
    refPy: 128,
    cmpPx: 128,
    cmpPy: 128,
    metersPerPixel: 1.0,
  });
  assert.equal(aligned.status, 'aligned');
  assert.equal(aligned.doubt_flag, false);
  assert.ok(aligned.total_shift_m <= 0.5);
  assert.ok(aligned.ncc_score >= 0.95);

  // Case 2: 2px east shift at 1.0 m/px -> status compensated (~2m), no doubt flag
  const shifted2m = buildTexturedShiftTile(2, 0);
  const comp = estimateInterSatelliteShift({
    refRgba: baseTile,
    refW: 256,
    refH: 256,
    cmpRgba: shifted2m,
    cmpW: 256,
    cmpH: 256,
    refPx: 128,
    refPy: 128,
    cmpPx: 128,
    cmpPy: 128,
    metersPerPixel: 1.0,
  });
  assert.equal(comp.status, 'compensated');
  assert.equal(comp.doubt_flag, false);
  assert.ok(Math.abs(comp.shift_east_m - 2) <= 1, `Expected ~2m east shift, got ${comp.shift_east_m}`);
  assert.ok(comp.ncc_score >= 0.9);

  // Case 3: 6px east + 2px south shift (~6.3m) -> status doubt_warning, doubt_flag true
  const shifted6m = buildTexturedShiftTile(6, 2);
  const warn = estimateInterSatelliteShift({
    refRgba: baseTile,
    refW: 256,
    refH: 256,
    cmpRgba: shifted6m,
    cmpW: 256,
    cmpH: 256,
    refPx: 128,
    refPy: 128,
    cmpPx: 128,
    cmpPy: 128,
    metersPerPixel: 1.0,
  });
  assert.equal(warn.status, 'doubt_warning');
  assert.equal(warn.doubt_flag, true);
  assert.ok(warn.total_shift_m >= 5.0);
});

test('decodeEsaWorldCoverCode decodes standard ESA WorldCover v200 codes and handles unknown safely', () => {
  assert.equal(decodeEsaWorldCoverCode(10).classKey, 'tree_cover');
  assert.equal(decodeEsaWorldCoverCode(40).classKey, 'cropland');
  assert.equal(decodeEsaWorldCoverCode(50).classKey, 'built_up');
  assert.equal(decodeEsaWorldCoverCode(60).classKey, 'bare_sparse');
  assert.equal(decodeEsaWorldCoverCode(80).classKey, 'water');
  assert.equal(decodeEsaWorldCoverCode(999).classKey, 'unknown');
});

test('getRollingSatelliteDateWindow produces a dynamic rolling ISO date window ending today', () => {
  const win = getRollingSatelliteDateWindow(90);
  assert.match(win.startDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(win.endDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(win.startDate < win.endDate);
  const diffDays = Math.round(
    (new Date(win.endDate).getTime() - new Date(win.startDate).getTime()) / (86400 * 1000),
  );
  assert.ok(diffDays >= 89 && diffDays <= 91, `Expected ~90 day span, got ${diffDays}`);
});

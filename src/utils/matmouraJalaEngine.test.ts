import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computePrecisionFootprintBounds,
  discriminateMatmouraVsJala,
  scoreMultiPhysicsSignatureMatch,
  type MultiPhysicsMatchVector,
} from './matmouraJalaEngine.ts';

test('discriminateMatmouraVsJala strictly identifies dry lime-sealed Matmoura and never confuses it with Jala', () => {
  const res = discriminateMatmouraVsJala({
    ndmi: -0.07,
    ndwi: -0.16,
    ndvi: 0.16,
    clayB11B12: 1.48,
    swir1Nir: 1.24,
    tpiM: -0.34,
    curvature: -0.22,
    slopeDeg: 4.2,
    thermalDeltaC: 0.95,
    geophysIndex: -1.3,
    sarDb: -14.1,
    radarVvVhDb: 7.9,
    ferricOxide: 1.38,
    isWetSeasonSoil: false,
  });

  assert.equal(res.verdict, 'matmoura');
  assert.ok(res.matmoura_score_pct >= 70, `Expected high Matmoura score, got ${res.matmoura_score_pct}`);
  assert.ok(res.jala_score_pct <= 38, `Expected suppressed Jala score, got ${res.jala_score_pct}`);
  assert.ok(res.separation_pct >= 30);
});

test('discriminateMatmouraVsJala strictly identifies wet cool vertical Jala / Well and never confuses it with Matmoura', () => {
  const res = discriminateMatmouraVsJala({
    ndmi: 0.16,
    ndwi: 0.09,
    ndvi: 0.24,
    clayB11B12: 1.12,
    swir1Nir: 0.84,
    tpiM: -0.62,
    curvature: -0.58,
    slopeDeg: 3.5,
    thermalDeltaC: -1.65,
    geophysIndex: -1.8,
    sarDb: -9.4,
    radarVvVhDb: 5.4,
    ferricOxide: 1.05,
    isWetSeasonSoil: false,
  });

  assert.equal(res.verdict, 'jala');
  assert.ok(res.jala_score_pct >= 75, `Expected high Jala score, got ${res.jala_score_pct}`);
  assert.ok(res.matmoura_score_pct <= 38, `Expected suppressed Matmoura score, got ${res.matmoura_score_pct}`);
  assert.ok(res.separation_pct >= 35);
});

test('discriminateMatmouraVsJala compensates Open-Meteo wet-season rain so dry clay Matmoura is not misclassified as Jala', () => {
  const res = discriminateMatmouraVsJala({
    ndmi: 0.08, // elevated by recent rainfall
    ndwi: 0.01,
    ndvi: 0.19,
    clayB11B12: 1.44,
    swir1Nir: 1.18,
    tpiM: -0.28,
    curvature: -0.18,
    slopeDeg: 5.0,
    thermalDeltaC: 0.65,
    geophysIndex: -1.0,
    sarDb: -13.6,
    radarVvVhDb: 7.4,
    ferricOxide: 1.32,
    isWetSeasonSoil: true,
  });

  assert.equal(res.verdict, 'matmoura');
  assert.ok(res.matmoura_score_pct > res.jala_score_pct + 15);
});

test('computePrecisionFootprintBounds produces an exact 2.5 m² (1.58m x 1.58m) WGS84 bounding box', () => {
  const lat = 31.6295;
  const lon = -7.9811;
  const fp = computePrecisionFootprintBounds(lat, lon, 2.5);

  assert.equal(fp.areaM2, 2.5);
  assert.equal(fp.sideM, 1.58);
  const heightM = (fp.bounds[1][0] - fp.bounds[0][0]) * 111_320;
  const widthM =
    (fp.bounds[1][1] - fp.bounds[0][1]) * 111_320 * Math.cos((lat * Math.PI) / 180);
  assert.ok(Math.abs(heightM - 1.58) < 0.04, `Expected ~1.58m height, got ${heightM}`);
  assert.ok(Math.abs(widthM - 1.58) < 0.04, `Expected ~1.58m width, got ${widthM}`);
});

test('scoreMultiPhysicsSignatureMatch enforces 2–3 m² footprint and strictly separates Matmoura vs Jala matches', () => {
  const refVec: MultiPhysicsMatchVector = {
    zThermal: 1.1,
    zThermalInertia: 0.9,
    zGeophys: -1.4,
    zTpi: -0.9,
    zClay: 1.6,
    zPalsar: -1.2,
    zS1: -0.8,
    zVvVh: 1.1,
    zFerric: 0.4,
    zSw1: 1.0,
    zSw2: 0.6,
    zNdvi: -0.5,
  };
  const closeCand: MultiPhysicsMatchVector = { ...refVec, zThermal: 1.15, zClay: 1.55 };

  const matmouraDisc = discriminateMatmouraVsJala({
    ndmi: -0.06,
    ndwi: -0.14,
    ndvi: 0.17,
    clayB11B12: 1.46,
    swir1Nir: 1.2,
    tpiM: -0.32,
    curvature: -0.2,
    slopeDeg: 4,
    thermalDeltaC: 0.85,
    sarDb: -14.0,
    radarVvVhDb: 7.7,
    ferricOxide: 1.3,
  });

  const jalaDisc = discriminateMatmouraVsJala({
    ndmi: 0.17,
    ndwi: 0.08,
    ndvi: 0.22,
    clayB11B12: 1.08,
    swir1Nir: 0.82,
    tpiM: -0.64,
    curvature: -0.55,
    slopeDeg: 3,
    thermalDeltaC: -1.7,
    sarDb: -9.5,
    radarVvVhDb: 5.3,
    ferricOxide: 1.0,
  });

  const matMatch = scoreMultiPhysicsSignatureMatch({
    candidate: closeCand,
    reference: refVec,
    matchClass: 'matmoura',
    candidateDiscrimination: matmouraDisc,
    swir2Swir1: 0.72,
    sentinel1Db: -13.4,
    isModernMasked: false,
  });

  const wrongJalaInMatmouraMode = scoreMultiPhysicsSignatureMatch({
    candidate: closeCand,
    reference: refVec,
    matchClass: 'matmoura',
    candidateDiscrimination: jalaDisc,
    swir2Swir1: 0.72,
    sentinel1Db: -13.4,
    isModernMasked: false,
  });

  const jalaMatch = scoreMultiPhysicsSignatureMatch({
    candidate: closeCand,
    reference: refVec,
    matchClass: 'well',
    candidateDiscrimination: jalaDisc,
    swir2Swir1: 0.65,
    sentinel1Db: -10.2,
    isModernMasked: false,
  });

  assert.ok(matMatch.footprintAreaM2 >= 2.0 && matMatch.footprintAreaM2 <= 3.0);
  assert.ok(jalaMatch.footprintAreaM2 >= 2.0 && jalaMatch.footprintAreaM2 <= 3.0);
  assert.equal(matMatch.structureVerdict, 'matmoura');
  assert.equal(jalaMatch.structureVerdict, 'jala');
  assert.ok(matMatch.thermalPct >= 90);
  assert.ok(matMatch.geophysicalPct >= 90);
  assert.ok(matMatch.electromagneticPct >= 90);
  assert.ok(
    matMatch.overallPct > wrongJalaInMatmouraMode.overallPct + 25,
    `Matmoura candidate (${matMatch.overallPct}%) must decisively beat Jala candidate (${wrongJalaInMatmouraMode.overallPct}%) in matmoura mode`,
  );
});

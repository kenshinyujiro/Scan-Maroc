import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyOneSquareMeterSpot } from './spotClassifier.ts';
import {
  buildSpotVolumetricAnalysis,
  buildUniqueSpotGeometryProfile,
  compute4DTemporalState,
  computeXrayTomogramSlice,
} from './volumetricInspector.ts';

test('buildSpotVolumetricAnalysis returns 3 levels (top/middle/bottom) and 5 multi-analyse channels', () => {
  const matmoura = classifyOneSquareMeterSpot({
    lat: 32.94265,
    lon: -8.45021,
    elevationM: 184,
    slopeDeg: 3.1,
    tpiM: -0.45,
    curvature: -0.3,
    ndvi: 0.21,
    ndmi: -0.08,
    ndwi: -0.15,
    bsi: 0.14,
    swir1Nir: 1.24,
    clayB11B12: 1.52,
    ferricOxide: 1.35,
    sarDb: -14.2,
    radarVvVhDb: 8.1,
    thermalDeltaC: 0.85,
    lstCelsius: 28.4,
    fromActiveScan: true,
    demSource: 'OpenTopography COP30',
    opticalSource: 'Sentinel-2 L2A',
    sarSource: 'Sentinel-1 RTC',
  });

  assert.equal(matmoura.primary_category, 'buried_silo_matmoura');

  const vol = buildSpotVolumetricAnalysis(matmoura);
  assert.equal(vol.levels.length, 3);
  assert.equal(vol.levels[0].id, 'top');
  assert.equal(vol.levels[1].id, 'middle');
  assert.equal(vol.levels[2].id, 'bottom');
  assert.equal(vol.levels[1].statusTone, 'void');
  assert.ok(vol.levels[1].densityIndexPct < 30);

  assert.equal(vol.multiAnalyse.channels.length, 5);
  assert.ok(vol.multiAnalyse.convergedCount >= 3);
  assert.ok(vol.multiAnalyse.overallScorePct >= 55);
});

test('computeXrayTomogramSlice resolves low-density void at chamber depth and high-density core for metal halo', () => {
  const matmoura = classifyOneSquareMeterSpot({
    lat: 31.4167,
    lon: -7.75,
    elevationM: 720,
    slopeDeg: 4.0,
    tpiM: -0.35,
    curvature: -0.25,
    ndvi: 0.19,
    ndmi: -0.05,
    ndwi: -0.12,
    bsi: 0.15,
    swir1Nir: 1.22,
    clayB11B12: 1.49,
    ferricOxide: 1.25,
    sarDb: -13.9,
    radarVvVhDb: 7.9,
    thermalDeltaC: 0.75,
    lstCelsius: 27.1,
    fromActiveScan: true,
    demSource: 'OpenTopography COP30',
    opticalSource: 'Sentinel-2',
    sarSource: 'Sentinel-1',
  });

  const sliceAtChamber = computeXrayTomogramSlice(matmoura, 2.2, 12);
  assert.equal(sliceAtChamber.values.length, 12);
  assert.ok(sliceAtChamber.values[6][6] <= 0.25, 'Center of matmoura chamber must show X-Ray void');

  const metalSpot = classifyOneSquareMeterSpot({
    lat: 31.417,
    lon: -7.749,
    elevationM: 715,
    slopeDeg: 5.0,
    tpiM: 0.05,
    curvature: 0.1,
    ndvi: 0.11,
    ndmi: -0.1,
    ndwi: -0.18,
    bsi: 0.21,
    swir1Nir: 1.32,
    clayB11B12: 1.54,
    ferricOxide: 2.15,
    sarDb: -10.8,
    radarVvVhDb: 8.2,
    thermalDeltaC: 1.4,
    lstCelsius: 32.5,
    fromActiveScan: false,
    demSource: 'OpenTopography COP30',
    opticalSource: 'Sentinel-2',
    sarSource: 'Sentinel-1',
  });

  assert.equal(metalSpot.primary_category, 'metallic_mineral_halo');
  const sliceAtMetal = computeXrayTomogramSlice(metalSpot, 2.2, 12);
  assert.ok(sliceAtMetal.values[6][6] >= 0.85, 'Center of metallic halo must show high X-Ray attenuation');
});

test('buildUniqueSpotGeometryProfile creates genuinely distinct 3D geometry per spot instead of repeating the same shape', () => {
  const spotA = classifyOneSquareMeterSpot({
    lat: 32.94265,
    lon: -8.45021,
    elevationM: 184,
    slopeDeg: 3.1,
    tpiM: -0.45,
    curvature: -0.3,
    ndvi: 0.21,
    ndmi: -0.08,
    ndwi: -0.15,
    bsi: 0.14,
    swir1Nir: 1.24,
    clayB11B12: 1.52,
    ferricOxide: 1.35,
    sarDb: -14.2,
    radarVvVhDb: 8.1,
    thermalDeltaC: 0.85,
    lstCelsius: 28.4,
    fromActiveScan: true,
    demSource: 'COP30',
    opticalSource: 'S2',
    sarSource: 'S1',
    localRelief3x3: [184.4, 184.2, 184.0, 184.1, 183.6, 183.9, 183.8, 183.7, 183.5],
  });

  const spotB = classifyOneSquareMeterSpot({
    lat: 31.51234,
    lon: -7.12345,
    elevationM: 640,
    slopeDeg: 9.8,
    tpiM: -0.22,
    curvature: -0.15,
    ndvi: 0.15,
    ndmi: -0.04,
    ndwi: -0.11,
    bsi: 0.19,
    swir1Nir: 1.15,
    clayB11B12: 1.38,
    ferricOxide: 1.62,
    sarDb: -13.1,
    radarVvVhDb: 7.2,
    thermalDeltaC: 0.5,
    lstCelsius: 31.2,
    fromActiveScan: true,
    demSource: 'COP30',
    opticalSource: 'S2',
    sarSource: 'S1',
    localRelief3x3: [639.1, 639.5, 640.4, 639.8, 640.0, 641.2, 640.5, 641.0, 641.8],
  });

  const profA = buildUniqueSpotGeometryProfile(spotA);
  const profB = buildUniqueSpotGeometryProfile(spotB);

  assert.equal(profA.surfaceGrid7x7.length, 7);
  assert.equal(profA.surfaceGrid7x7[0].length, 7);
  assert.notEqual(profA.shapeSignatureId, profB.shapeSignatureId);
  assert.notEqual(profA.orientationDeg, profB.orientationDeg);
  assert.ok(
    Math.abs(profA.bellyRadius - profB.bellyRadius) > 0.01 ||
      Math.abs(profA.bottomDepthM - profB.bottomDepthM) > 0.05,
    'Two different Matmoura spots must have distinct chamber dimensions',
  );
});

test('compute4DTemporalState distinguishes dry Matmoura diurnal thermal swing from persistent Jala cold sink', () => {
  const matmoura = classifyOneSquareMeterSpot({
    lat: 32.94265,
    lon: -8.45021,
    elevationM: 184,
    slopeDeg: 3.1,
    tpiM: -0.45,
    curvature: -0.3,
    ndvi: 0.21,
    ndmi: -0.08,
    ndwi: -0.15,
    bsi: 0.14,
    swir1Nir: 1.24,
    clayB11B12: 1.52,
    ferricOxide: 1.35,
    sarDb: -14.2,
    radarVvVhDb: 8.1,
    thermalDeltaC: 0.85,
    lstCelsius: 28.4,
    fromActiveScan: true,
    demSource: 'COP30',
    opticalSource: 'S2',
    sarSource: 'S1',
  });

  const jala = classifyOneSquareMeterSpot({
    lat: 32.9431,
    lon: -8.4508,
    elevationM: 182,
    slopeDeg: 2.5,
    tpiM: -0.68,
    curvature: -0.58,
    ndvi: 0.26,
    ndmi: 0.18,
    ndwi: 0.09,
    bsi: 0.05,
    swir1Nir: 0.82,
    clayB11B12: 1.1,
    ferricOxide: 1.0,
    sarDb: -9.6,
    radarVvVhDb: 5.2,
    thermalDeltaC: -1.75,
    lstCelsius: 24.5,
    fromActiveScan: true,
    demSource: 'COP30',
    opticalSource: 'S2',
    sarSource: 'S1',
  });

  assert.equal(jala.primary_category, 'well_cistern');

  const matNoon = compute4DTemporalState(matmoura, 14, 'dry');
  const matPreDawn = compute4DTemporalState(matmoura, 4, 'dry');
  const jalaNoon = compute4DTemporalState(jala, 14, 'dry');

  assert.equal(matNoon.diurnalCurve24h.length, 24);
  assert.ok(
    matPreDawn.anomalyDeltaC > matNoon.anomalyDeltaC,
    `Matmoura hollow air cavity should invert thermally (warmer pre-dawn ${matPreDawn.anomalyDeltaC}°C vs cooler peak noon ${matNoon.anomalyDeltaC}°C)`,
  );
  assert.ok(
    jalaNoon.anomalyDeltaC < -1.0,
    `Jala must remain a strong cold sink at 14:00 (got ${jalaNoon.anomalyDeltaC}°C)`,
  );
});

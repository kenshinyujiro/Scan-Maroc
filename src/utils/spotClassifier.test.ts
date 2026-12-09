import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyOneSquareMeterSpot,
  computeOneSquareMeterBounds,
  type SpotClassifierInput,
} from './spotClassifier.ts';

function baseInput(overrides: Partial<SpotClassifierInput> = {}): SpotClassifierInput {
  return {
    lat: 33.2495,
    lon: -8.5061,
    elevationM: 242.5,
    slopeDeg: 3.2,
    tpiM: 0.02,
    curvature: 0.01,
    ndvi: 0.14,
    ndmi: -0.05,
    ndwi: -0.18,
    bsi: 0.08,
    swir1Nir: 0.92,
    clayB11B12: 1.12,
    ferricOxide: 1.18,
    sarDb: -11.4,
    radarVvVhDb: 6.2,
    thermalDeltaC: 0.1,
    lstCelsius: 25.4,
    fromActiveScan: true,
    demSource: 'OpenTopography Portal API COP30 30m',
    opticalSource: 'Sentinel-2 L2A',
    sarSource: 'Sentinel-1 RTC',
    ...overrides,
  };
}

test('computeOneSquareMeterBounds returns an accurate ~1m x 1m bounding box around coordinates', () => {
  const bounds = computeOneSquareMeterBounds(33.25, -8.5);
  const dLatM = (bounds[1][0] - bounds[0][0]) * 111_320;
  const dLonM = (bounds[1][1] - bounds[0][1]) * 111_320 * Math.cos((33.25 * Math.PI) / 180);
  assert.ok(dLatM >= 0.95 && dLatM <= 1.05, `Expected ~1m height, got ${dLatM}`);
  assert.ok(dLonM >= 0.95 && dLonM <= 1.05, `Expected ~1m width, got ${dLonM}`);
});

test('classifyOneSquareMeterSpot identifies a well/cistern from depression + moisture + cool thermal signature', () => {
  const res = classifyOneSquareMeterSpot(
    baseInput({
      tpiM: -0.62,
      curvature: -0.85,
      ndmi: 0.19,
      ndwi: 0.08,
      thermalDeltaC: -1.4,
      ndvi: 0.18,
    }),
  );
  assert.equal(res.primary_category, 'well_cistern');
  assert.equal(res.below_surface.anomaly_kind, 'well_shaft');
  assert.equal(res.below_surface.layers.length, 4);
  assert.ok(res.confidence_pct >= 75);
});

test('classifyOneSquareMeterSpot identifies a tree/canopy from high NDVI and volume SAR depolarization', () => {
  const res = classifyOneSquareMeterSpot(
    baseInput({
      ndvi: 0.61,
      ndmi: 0.14,
      radarVvVhDb: 4.3,
      thermalDeltaC: -0.7,
    }),
  );
  assert.equal(res.primary_category, 'tree_vegetation');
  assert.equal(res.above_surface.cover_type, 'canopy');
  assert.ok(res.primary_label_ar.includes('شجرة'));
});

test('classifyOneSquareMeterSpot identifies a buried matmoura/silo from micro-depression + clay/lime backfill + thermal contrast', () => {
  const res = classifyOneSquareMeterSpot(
    baseInput({
      tpiM: -0.32,
      clayB11B12: 1.54,
      swir1Nir: 1.18,
      thermalDeltaC: 1.45,
      sarDb: -14.2,
      radarVvVhDb: 7.5,
      ndvi: 0.19,
      ndmi: -0.04,
      ferricOxide: 1.25,
    }),
  );
  assert.equal(res.primary_category, 'buried_silo_matmoura');
  assert.equal(res.below_surface.anomaly_kind, 'cavity_matmoura');
  assert.ok(res.below_surface.est_depth_min_m >= 1.0);
});

test('classifyOneSquareMeterSpot identifies a stone ruin/wall from positive TPI mound + strong SAR backscatter + bare stone BSI', () => {
  const res = classifyOneSquareMeterSpot(
    baseInput({
      tpiM: 0.65,
      curvature: 0.72,
      bsi: 0.24,
      ndvi: 0.08,
      sarDb: -8.1,
      radarVvVhDb: 8.4,
      thermalDeltaC: 1.2,
    }),
  );
  assert.equal(res.primary_category, 'stone_ruin_wall');
  assert.equal(res.below_surface.anomaly_kind, 'stone_foundation');
});

test('classifyOneSquareMeterSpot flags OSM modern buildings/roads cleanly', () => {
  const res = classifyOneSquareMeterSpot(
    baseInput({
      isModernMasked: true,
      osmFeature: {
        matched: true,
        kind: 'building',
        labelFr: 'Bâtiment moderne référencé (OSM)',
        labelAr: 'بناية حديثة مسجلة (OSM)',
      },
    }),
  );
  assert.equal(res.primary_category, 'modern_structure');
  assert.equal(res.above_surface.cover_type, 'modern');
});

test('classifyOneSquareMeterSpot classifies neutral flat terrain as bare natural soil/rock', () => {
  const res = classifyOneSquareMeterSpot(baseInput());
  assert.equal(res.primary_category, 'bare_soil_rock');
  assert.equal(res.below_surface.anomaly_kind, 'natural_bedrock');
});

test('Double Analyse Pass-2 corrects Sentinel-2 canopy spillover when Maxar VHR confirms bare soil/rock', () => {
  const res = classifyOneSquareMeterSpot(
    baseInput({
      ndvi: 0.44, // Moderate 10m pixel spillover from adjacent olive grove
      ndmi: 0.06,
      deepVerify: true,
      vhrImagery: {
        tile_url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/106584/125264',
        zoom: 18,
        pixel_x_pct: 48,
        pixel_y_pct: 52,
        meters_per_pixel: 0.51,
        provider_label: 'Esri World Imagery (Maxar / Airbus VHR)',
        vision_verified: true,
        surface_class: 'bare_soil_rock',
        surface_label_ar: 'تربة وصخور مكشوفة',
        surface_label_fr: 'Sol nu et roche',
        summary_ar: 'لا توجد شجرة مباشرة فوق المتر المربع.',
        summary_fr: 'Aucun arbre directement sur le mètre carré.',
        confidence_pct: 89,
      },
      worldCover: {
        code: 60,
        class_key: 'bare_sparse',
        label_ar: 'تربة مكشوفة',
        label_fr: 'Sol nu',
        source: 'ESA WorldCover 10m v200',
      },
    }),
  );
  assert.equal(res.double_analysis?.mode, 'double_pass_deep');
  assert.equal(res.double_analysis?.pass1_category, 'tree_vegetation');
  assert.equal(res.double_analysis?.pass2_category, 'bare_soil_rock');
  assert.equal(res.double_analysis?.corrected_by_pass2, true);
  assert.equal(res.primary_category, 'bare_soil_rock');
});

test('Double Analyse Pass-2 suppresses false well alert during heavy Open-Meteo rain and flags ESA built-up zones', () => {
  const rainRes = classifyOneSquareMeterSpot(
    baseInput({
      tpiM: -0.2,
      ndmi: 0.11,
      ndwi: 0.02,
      thermalDeltaC: -0.5,
      deepVerify: true,
      soilHydrology: {
        moisture_0_1cm: 0.36,
        moisture_3_9cm: 0.34,
        moisture_9_27cm: 0.32,
        temp_0cm: 16.2,
        temp_6cm: 16.9,
        temp_18cm: 17.5,
        rain_24h_mm: 14.5,
        is_wet_season_soil: true,
        source: 'Open-Meteo ERA5',
      },
    }),
  );
  assert.notEqual(rainRes.primary_category, 'well_cistern');
  assert.ok((rainRes.double_analysis?.false_positive_guards_ar.length ?? 0) >= 1);

  const builtRes = classifyOneSquareMeterSpot(
    baseInput({
      tpiM: 0.45,
      sarDb: -8.2,
      deepVerify: true,
      worldCover: {
        code: 50,
        class_key: 'built_up',
        label_ar: 'منطقة مبنية',
        label_fr: 'Zone bâtie',
        source: 'ESA WorldCover 10m v200',
      },
    }),
  );
  assert.equal(builtRes.primary_category, 'modern_structure');
});

test('False-positive guards prevent normal flat Moroccan red/clay soil and steep slopes from false-triggering matmoura or mineral alerts', () => {
  // Normal dry Moroccan red/clay soil (high clayB11B12 + ferricOxide, but flat TPI & normal thermal)
  const drySoilRes = classifyOneSquareMeterSpot(
    baseInput({
      tpiM: 0.04,
      slopeDeg: 4.5,
      clayB11B12: 1.44,
      swir1Nir: 1.12,
      ferricOxide: 1.72,
      thermalDeltaC: 0.3,
      sarDb: -11.5,
      radarVvVhDb: 6.4,
    }),
  );
  assert.equal(drySoilRes.primary_category, 'bare_soil_rock');

  // Steep mountain slope (30 deg) should not false-trigger a buried matmoura
  const steepSlopeRes = classifyOneSquareMeterSpot(
    baseInput({
      slopeDeg: 31.0,
      tpiM: -0.25,
      clayB11B12: 1.38,
      swir1Nir: 1.08,
      thermalDeltaC: 0.95,
      sarDb: -13.2,
    }),
  );
  assert.notEqual(steepSlopeRes.primary_category, 'buried_silo_matmoura');
});



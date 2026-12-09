import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAnalysisCsv, buildAnalysisExportPayload } from './exportService';
import type { AnalysisResult, LayerResult, MultiSensorReading } from '../types/geospatial';

const mockSensors: MultiSensorReading = {
  ndvi: 0.14,
  ndwi: -0.22,
  swir1_nir: 1.54,
  swir2_swir1: 0.91,
  palsar_db: -11.4,
  palsar_roughness: 0.42,
  elevation_m: 412.5,
  slope_deg: 3.1,
  curvature: -0.18,
  geophys_index: 2.15,
  thermal_delta_c: -1.6,
  thermal_inertia: 0.72,
};

const sampleLayer: LayerResult = {
  overlay_base64: 'data:image/png;base64,iVBORw0KGgo=',
  stats: {
    min: -1.0,
    mean: 0.25,
    max: 3.1,
    std: 0.62,
    p10: -0.4,
    p50: 0.2,
    p90: 1.4,
    valid_pixels: 1200,
    total_pixels: 1200,
    valid_coverage_pct: 100,
  },
  anomalies: {
    positive_pct: 3.2,
    negative_pct: 1.1,
    total_anomaly_pct: 4.3,
    threshold_sigma: 1.75,
  },
  histogram: [],
  colormap: {
    cmap: 'inferno',
    vmin: 0,
    vmax: 3.2,
    label: 'Test',
    formula: 'Z',
    unit: 'σ',
    stops: [],
  },
};

const mockResult: AnalysisResult = {
  bbox: [-7.88, 31.2, -7.86, 31.22],
  bounds: [
    [31.2, -7.88],
    [31.22, -7.86],
  ],
  precision_mode: 'high_precision',
  layers: {
    anomaly: sampleLayer,
    ndvi: sampleLayer,
    ndwi: sampleLayer,
    swir1_nir: sampleLayer,
    swir2_swir1: sampleLayer,
    clay_carbonate: sampleLayer,
    palsar: sampleLayer,
    sentinel1_sar: sampleLayer,
    ferric_oxide: sampleLayer,
    geophysical: sampleLayer,
    thermal: sampleLayer,
    similarity: sampleLayer,
  },
  filtering: {
    precision_mode: 'high_precision',
    z_threshold_used: 1.75,
    pass1_duration_s: 2.1,
    pass2_duration_s: 1.4,
    cloud_filtered_pct: 0,
    slope_filtered_pct: 1.2,
    water_filtered_pct: 0,
    speckle_removed_pct: 0.8,
    pass1_raw_candidates: 24,
    pass2_confirmed_cavities: 1,
    pass2_confirmed_caches: 1,
    dem_source: 'Terrarium DEM',
    palsar_mode: 'L-Band Model',
  },
  cavities: {
    affected_pct: 2.4,
    summary_fr: 'Cavité détectée',
    summary_ar: 'تم رصد فراغ',
    targets: [
      {
        id: 'C-1',
        rank: 1,
        lat: 31.2105,
        lon: -7.8702,
        bounds: [
          [31.2102, -7.8705],
          [31.2108, -7.8699],
        ],
        subtype_fr: 'Matmoura / Silo',
        subtype_ar: 'مطمورة',
        confidence_pct: 84,
        z_score: 2.41,
        elevation_m: 412.5,
        distance_m: 45,
        bearing_deg: 110,
        bearing_cardinal_fr: 'ESE',
        bearing_cardinal_ar: 'جنوب شرق',
        interpretation_fr: 'Signature sèche localisée',
        interpretation_ar: 'بصمة جافة موضعية',
        sensors: mockSensors,
        relief_3d: {
          rows: 3,
          cols: 3,
          elevation: [
            [412, 412, 412],
            [412, 411, 412],
            [412, 412, 412],
          ],
          anomaly: [
            [0.2, 0.4, 0.2],
            [0.4, 2.4, 0.4],
            [0.2, 0.4, 0.2],
          ],
          thermal: [
            [0, 0, 0],
            [0, -1.6, 0],
            [0, 0, 0],
          ],
          palsar: [
            [-12, -12, -12],
            [-12, -11.4, -12],
            [-12, -12, -12],
          ],
          center_row: 1,
          center_col: 1,
        },
      },
    ],
  },
  caches: {
    affected_pct: 1.1,
    summary_fr: 'Indice ponctuel',
    summary_ar: 'مؤشر موضعي',
    targets: [
      {
        id: 'T-1',
        rank: 1,
        lat: 31.2112,
        lon: -7.8695,
        bounds: [
          [31.211, -7.8698],
          [31.2114, -7.8692],
        ],
        anomaly_strength_pct: 79,
        signal_clarity_pct: 88,
        z_score: 2.12,
        temporal_persistence_pct: 91,
        offset_x_m: 50,
        offset_y_m: 80,
        subtype_fr: 'Remaniement ancien',
        subtype_ar: 'ردم قديم',
        interpretation_fr: 'Micro-anomalie SWIR',
        interpretation_ar: 'شذوذ طيفي موضعي',
        sensors: mockSensors,
      },
    ],
    historical_context: {
      region_name_fr: 'Haouz',
      region_name_ar: 'الحوز',
      settlement_context_fr: 'Contexte rural',
      settlement_context_ar: 'سياق قروي',
      route_context_fr: 'Axe caravanier',
      route_context_ar: 'مسلك قوافل',
      temporal_stability_pct: 92,
      comparison_date: '2026-08-15',
      comparison_scene_id: 'S2A_COMP_SCENE',
      delta_ndvi_mean: 0.01,
      delta_swir_mean: 0.02,
      notes_fr: 'Note',
      notes_ar: 'ملاحظة',
    },
  },
  signature_match: {
    active: true,
    reference_profiles: [],
    composite_signature: null,
    matches: [],
    note_fr: 'Match note',
    note_ar: 'ملاحظة مطابقة',
  },
  disclaimer_fr: 'Vérification terrain requise.',
  disclaimer_ar: 'يتطلب تحققاً ميدانياً.',
  scene: {
    id: 'S2A_TEST_SCENE',
    datetime: '2026-11-20T11:00:00Z',
    cloud_cover: 2.5,
    platform: 'sentinel-2a',
    constellation: 'sentinel-2',
    mgrs_tile: '29RQP',
    sun_elevation: 45,
    sun_azimuth: 155,
    bbox: [-8, 31, -7, 32],
    thumbnail: null,
  },
  candidate_scenes: [],
};

test('buildAnalysisExportPayload omits heavy base64 images and preserves targets & metadata', () => {
  const payload = buildAnalysisExportPayload(mockResult);
  assert.equal(payload.scene.id, 'S2A_TEST_SCENE');
  assert.equal(payload.cavities.targets[0].id, 'C-1');
  assert.equal(payload.caches.targets[0].id, 'T-1');
  assert.equal('overlay_base64' in payload.layer_analytics.anomaly, false);
});

test('buildAnalysisCsv formats separated Track A, Track B, and layer stats with UTF-8 BOM', () => {
  const csv = buildAnalysisCsv(mockResult);
  assert.ok(csv.startsWith('\uFEFFcategory,id,'));
  assert.ok(csv.includes('CAVITY_MATMOURA_GALLERY,C-1,'));
  assert.ok(csv.includes('CACHE_TREASURE_INDICATOR,T-1,'));
  assert.ok(csv.includes('LAYER_STATS,anomaly,'));
});

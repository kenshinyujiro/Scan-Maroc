import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDeepSiteSynthesis, haversineMeters } from './deepSynthesisEngine';
import { analyzeObservedSign } from './signsEngine';
import type { AnalysisResult } from '../types/geospatial';

test('haversineMeters computes accurate short-range distance', () => {
  const d = haversineMeters(31.4167, -7.75, 31.4176, -7.75);
  assert.ok(d > 95 && d < 105, `Expected ~100m, got ${d}`);
});

test('buildDeepSiteSynthesis fuses satellite double-scan, 8-band match, and archaeological sign to exceed 80% convergence', () => {
  const sign = analyzeObservedSign({
    signId: 'cupule',
    sizeCm: 15,
    depthCm: 5,
    azimuthDeg: 45,
    rockPlane: 'horizontal_flat',
    accompaniment: 'runnel_outflow',
    anchorLat: 31.4167,
    anchorLon: -7.75,
  });

  const mockScan = {
    bbox: [-7.76, 31.41, -7.74, 31.42],
    bounds: [[31.41, -7.76], [31.42, -7.74]],
    precision_mode: 'ultra_forensic',
    layers: {} as AnalysisResult['layers'],
    filtering: {
      precision_mode: 'ultra_forensic',
      z_threshold_used: 2.35,
      pass1_duration_s: 1.2,
      pass2_duration_s: 1.4,
      cloud_filtered_pct: 1.2,
      slope_filtered_pct: 5.0,
      water_filtered_pct: 0.5,
      speckle_removed_pct: 3.1,
      pass1_raw_candidates: 18,
      pass2_confirmed_cavities: 2,
      pass2_confirmed_caches: 2,
      false_positives_rejected: 14,
      double_scan_agreement_pct: 91.5,
      dem_source: 'Copernicus DEM',
      palsar_mode: 'PALSAR-2 Live',
    },
    satellites: [
      { id: 'sentinel2', name_fr: 'S2', name_ar: 'S2', agency: 'ESA', band_spec: '10m', role_fr: '', role_ar: '', enabled: true, live_acquired: true, scene_id: 'S2', datetime: null, source_detail: '' },
      { id: 'alos_palsar', name_fr: 'P2', name_ar: 'P2', agency: 'JAXA', band_spec: 'L', role_fr: '', role_ar: '', enabled: true, live_acquired: true, scene_id: 'P2', datetime: null, source_detail: '' },
      { id: 'sentinel1_sar', name_fr: 'S1', name_ar: 'S1', agency: 'ESA', band_spec: 'C', role_fr: '', role_ar: '', enabled: true, live_acquired: true, scene_id: 'S1', datetime: null, source_detail: '' },
      { id: 'landsat_thermal', name_fr: 'L8', name_ar: 'L8', agency: 'NASA', band_spec: 'TIR', role_fr: '', role_ar: '', enabled: true, live_acquired: true, scene_id: 'L8', datetime: null, source_detail: '' },
      { id: 'cop_dem', name_fr: 'DEM', name_ar: 'DEM', agency: 'ESA', band_spec: '30m', role_fr: '', role_ar: '', enabled: true, live_acquired: true, scene_id: 'DEM', datetime: null, source_detail: '' },
    ],
    cavities: {
      summary_fr: '',
      summary_ar: '',
      affected_pct: 2.1,
      targets: [
        {
          id: 'C-1',
          rank: 1,
          lat: sign.projectedLat,
          lon: sign.projectedLon,
          bounds: [[31.416, -7.751], [31.417, -7.749]],
          subtype_fr: 'Matmoura',
          subtype_ar: 'مطمورة صخرية',
          confidence_pct: 84,
          z_score: 2.9,
          elevation_m: 620,
          distance_m: 15,
          bearing_deg: 45,
          bearing_cardinal_fr: 'NE',
          bearing_cardinal_ar: 'شمال شرق',
          sensors: {
            ndvi: 0.14, ndwi: -0.2, swir1_nir: 1.15, swir2_swir1: 0.9,
            palsar_db: -15.4, palsar_roughness: 1.2, elevation_m: 620, slope_deg: 6,
            curvature: -0.25, geophys_index: 1.6, thermal_delta_c: -2.1, thermal_inertia: 0.72,
          },
          interpretation_fr: '',
          interpretation_ar: '',
          relief_3d: { rows: 1, cols: 1, elevation: [[620]], anomaly: [[2]], thermal: [[-2]], palsar: [[-15]], center_row: 0, center_col: 0 },
          morphology: {
            shape_kind: 'circular_cavity',
            shape_label_fr: 'Cavité circulaire',
            shape_label_ar: 'فجوة دائرية',
            est_depth_min_m: 2.0,
            est_depth_max_m: 4.5,
            est_width_m: 3.5,
            est_length_m: 4.0,
            orientation_deg: 45,
            multi_sensor_consensus: 5,
            pass2_stability_pct: 90,
            cross_section_surface: [0, 0, 0],
            cross_section_subsurface: [0, 1, 0],
          },
        },
      ],
    },
    caches: {
      summary_fr: '',
      summary_ar: '',
      affected_pct: 1.4,
      targets: [],
      historical_context: {
        region_name_fr: 'Aghmat',
        region_name_ar: 'أغمات',
        comparison_scene_id: null,
        comparison_date: '2026-08-01',
        delta_ndvi_mean: 0.02,
        delta_swir_mean: 0.01,
        temporal_stability_pct: 88,
        settlement_context_fr: '',
        settlement_context_ar: '',
        route_context_fr: '',
        route_context_ar: '',
        notes_fr: '',
        notes_ar: '',
      },
    },
    signature_match: {
      active: true,
      reference_profiles: [],
      composite_signature: null,
      matches: [
        {
          id: 'S-1',
          rank: 1,
          lat: sign.projectedLat,
          lon: sign.projectedLon,
          bounds: [[31.416, -7.751], [31.417, -7.749]],
          similarity_pct: 89.2,
          closest_ref_id: 'R-1',
          closest_ref_distance_m: 40,
          distance_m: 20,
          bearing_deg: 45,
          bearing_cardinal_fr: 'NE',
          bearing_cardinal_ar: 'شمال شرق',
          elevation_m: 620,
          sensors: {
            ndvi: 0.14, ndwi: -0.2, swir1_nir: 1.15, swir2_swir1: 0.9,
            palsar_db: -15.4, geophys_index: 1.6, thermal_delta_c: -2.1, thermal_inertia: 0.72,
          },
          explanation_fr: '',
          explanation_ar: '',
        },
      ],
      note_fr: '',
      note_ar: '',
    },
    disclaimer_fr: '',
    disclaimer_ar: '',
    scene: {
      id: 'S2A_TEST',
      datetime: '2026-11-15T11:00:00Z',
      cloud_cover: 2.5,
      platform: 'sentinel-2a',
      constellation: 'sentinel-2',
      mgrs_tile: '29RMP',
      sun_elevation: 45,
      sun_azimuth: 155,
      bbox: null,
      thumbnail: null,
    },
    candidate_scenes: [],
  } as AnalysisResult;

  const report = buildDeepSiteSynthesis({
    analysisResult: mockScan,
    documentResult: null,
    analyzedSigns: [sign],
    targetLabel: 'أغمات',
    targetPoint: [31.4167, -7.75],
  });

  assert.equal(report.pillars.length, 5);
  assert.ok(report.overallPrecisionPct >= 80, `Expected >=80%, got ${report.overallPrecisionPct}%`);
  assert.equal(report.reachedHighPrecision80, true);
  assert.equal(report.priorityTargets[0].id, 'S-1');
  assert.equal(report.priorityTargets[1].id, 'C-1');
  assert.ok(report.priorityTargets[0].convergedScorePct >= report.priorityTargets[1].convergedScorePct);
  assert.equal(report.priorityTargets[1].nearestSignId, sign.id);
  assert.equal(report.priorityTargets[1].nearestSignDistM, 0);
  assert.ok(report.priorityTargets[1].convergedScorePct > report.priorityTargets[1].baseScorePct);
});

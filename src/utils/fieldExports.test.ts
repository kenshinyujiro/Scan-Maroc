import assert from 'node:assert/strict';
import test from 'node:test';
import type { AnalysisResult } from '../types/geospatial.ts';
import { buildPrintableDossierHtml, buildScanGpx, buildScanKml } from './fieldExports.ts';

function makeMockResult(): AnalysisResult {
  return {
    bbox: [-7.88, 31.2, -7.86, 31.22],
    bounds: [
      [31.2, -7.88],
      [31.22, -7.86],
    ],
    precision_mode: 'ultra_forensic',
    layers: {} as AnalysisResult['layers'],
    filtering: {
      precision_mode: 'ultra_forensic',
      z_threshold_used: 2.0,
      pass1_duration_s: 1.2,
      pass2_duration_s: 1.4,
      cloud_filtered_pct: 1.2,
      slope_filtered_pct: 4.5,
      water_filtered_pct: 0.4,
      speckle_removed_pct: 6.0,
      pass1_raw_candidates: 24,
      pass2_confirmed_cavities: 1,
      pass2_confirmed_caches: 1,
      dem_source: 'Copernicus DEM GLO-30',
      palsar_mode: 'derived',
      coregistration: {
        applied: true,
        sensor_shift_dx_m: 1.1,
        sensor_shift_dy_m: -0.7,
        residual_shift_m: 0.35,
        sar_layover_comp_m: 0.25,
        alignment_score_pct: 97,
        crs_reference: 'WGS84 / EPSG:4326',
        method_ar: 'NCC',
        method_fr: 'NCC',
      },
    },
    cavities: {
      summary_fr: '1 cavité',
      summary_ar: '1 تجويف',
      affected_pct: 1.2,
      targets: [
        {
          id: 'C-1',
          rank: 1,
          lat: 31.211,
          lon: -7.871,
          bounds: [
            [31.21, -7.872],
            [31.212, -7.87],
          ],
          subtype_fr: 'Matmoura',
          subtype_ar: 'مطمورة صخرية',
          confidence_pct: 89.2,
          z_score: 2.9,
          elevation_m: 980,
          distance_m: 45,
          bearing_deg: 60,
          bearing_cardinal_fr: 'NE',
          bearing_cardinal_ar: 'شمال شرق',
          sensors: {
            ndvi: 0.14,
            ndwi: -0.1,
            swir1_nir: 1.2,
            swir2_swir1: 0.85,
            palsar_db: -11.5,
            palsar_roughness: 0.3,
            elevation_m: 980,
            slope_deg: 5.1,
            curvature: -0.02,
            geophys_index: 0.78,
            thermal_delta_c: -1.4,
            thermal_inertia: 0.8,
            tpi_m: -0.35,
          },
          interpretation_fr: 'Cavité',
          interpretation_ar: 'فراغ مؤكد',
          relief_3d: {
            rows: 1,
            cols: 1,
            elevation: [[980]],
            anomaly: [[0.8]],
            thermal: [[-1]],
            palsar: [[-11]],
            center_row: 0,
            center_col: 0,
          },
          entrance_analysis: {
            door_lat: 31.21105,
            door_lon: -7.87095,
            door_azimuth_deg: 115,
            door_cardinal_fr: 'ESE',
            door_cardinal_ar: 'شرق-جنوب-شرق',
            door_distance_m: 3.8,
            seal_thickness_m: 0.6,
            confidence_pct: 84,
            entry_type_fr: 'Couloir',
            entry_type_ar: 'ممر مغلق',
            guidance_fr: 'Test',
            guidance_ar: 'اختبار',
            sectors: [],
          },
        },
      ],
    },
    caches: {
      summary_fr: '1 cache',
      summary_ar: '1 دفين',
      affected_pct: 0.8,
      targets: [
        {
          id: 'T-1',
          rank: 1,
          lat: 31.2116,
          lon: -7.8699,
          bounds: [
            [31.211, -7.8705],
            [31.212, -7.8693],
          ],
          offset_x_m: 12,
          offset_y_m: 18,
          anomaly_strength_pct: 91.5,
          signal_clarity_pct: 88.0,
          z_score: 3.1,
          temporal_persistence_pct: 94.0,
          subtype_fr: 'Cache Au',
          subtype_ar: 'خبيئة ذهب',
          sensors: {
            ndvi: 0.12,
            ndwi: -0.14,
            swir1_nir: 1.1,
            swir2_swir1: 0.9,
            palsar_db: -6.4,
            palsar_roughness: 0.4,
            elevation_m: 985,
            slope_deg: 4.0,
            curvature: 0.01,
            geophys_index: 0.88,
            thermal_delta_c: 2.1,
            thermal_inertia: 0.9,
          },
          interpretation_fr: 'Cache noble',
          interpretation_ar: 'خبيئة غير حديدية',
          precious_metals: {
            dominant_class: 'gold_au',
            label_ar: 'توافق مرتفع مع الذهب (Au)',
            label_fr: 'Haute compatibilité Or (Au)',
            gold_score_pct: 86,
            silver_score_pct: 74,
            iron_false_positive_risk_pct: 14,
            estimated_error_margin_pct: 1.9,
            conductivity_tier_ar: 'موصلية غير حديدية',
            conductivity_tier_fr: 'Non-ferreux',
            container_hypothesis_ar: 'جرة فخارية جافة',
            container_hypothesis_fr: 'Jarre sèche',
            four_sciences: {
              geophysics_ar: 'G',
              geophysics_fr: 'G',
              geochemistry_ar: 'C',
              geochemistry_fr: 'C',
              geomorphology_ar: 'M',
              geomorphology_fr: 'M',
              archaeology_ar: 'A',
              archaeology_fr: 'A',
            },
            xtrem_gold_silver_protocol_ar: 'IAR 4-5',
            xtrem_gold_silver_protocol_fr: 'IAR 4-5',
          },
        },
      ],
      historical_context: {
        region_name_fr: 'Ourika & Haut Atlas',
        region_name_ar: 'أوريكة والأطلس الكبير',
        comparison_scene_id: null,
        comparison_date: null,
        delta_ndvi_mean: 0,
        delta_swir_mean: 0,
        temporal_stability_pct: 92,
        settlement_context_fr: '',
        settlement_context_ar: '',
        route_context_fr: '',
        route_context_ar: '',
        notes_fr: '',
        notes_ar: '',
      },
    },
    disclaimer_fr: 'Validation terrain obligatoire.',
    disclaimer_ar: 'التحقق الميداني إلزامي.',
    scene: {
      id: 'S2_TEST',
      datetime: '2026-08-15T11:00:00Z',
      cloud_cover: 1.1,
      platform: 'Sentinel-2A',
      constellation: 'sentinel-2',
      mgrs_tile: '29RMP',
      sun_elevation: 62,
      sun_azimuth: 145,
      bbox: [-7.88, 31.2, -7.86, 31.22],
      thumbnail: null,
    },
    candidate_scenes: [],
  };
}

test('buildScanKml emits valid KML 2.2 with polygon, cavities, and Au/Ag caches', () => {
  const kml = buildScanKml(makeMockResult(), 'ar');
  assert.match(kml, /<kml xmlns="http:\/\/www\.opengis\.net\/kml\/2\.2">/);
  assert.match(kml, /<Polygon>/);
  assert.match(kml, /T-1 · Au 86% \/ Ag 74%/);
  assert.match(kml, /-7\.869900,31\.211600/);
  assert.match(kml, /C-1 · 89%/);
});

test('buildScanGpx emits valid GPX 1.1 waypoints including cavity door entrance', () => {
  const gpx = buildScanGpx(makeMockResult(), 'fr');
  assert.match(gpx, /<gpx version="1\.1"/);
  assert.match(gpx, /<name>C-1-DOOR<\/name>/);
  assert.match(gpx, /<name>T-1<\/name>/);
  assert.match(gpx, /Au 86% Ag 74%/);
});

test('buildPrintableDossierHtml emits RTL Arabic dossier with Au/Ag metrics and disclaimer', () => {
  const html = buildPrintableDossierHtml(makeMockResult(), 'ar');
  assert.match(html, /dir="rtl"/);
  assert.match(html, /Au 86% \/ Ag 74%/);
  assert.match(html, /IAR 4-5/);
  assert.match(html, /التحقق الميداني إلزامي/);
});

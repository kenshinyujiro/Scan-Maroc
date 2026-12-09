import assert from 'node:assert/strict';
import test from 'node:test';
import { buildExternalAuditPrompt } from './multiAiReviewService.ts';

test('buildExternalAuditPrompt formats exact satellite, 5-indicator, and gold/silver telemetry for DeepSeek/Duck.ai review', () => {
  const prompt = buildExternalAuditPrompt({
    target_id: 'T-1',
    target_kind: 'cache',
    lat: 31.210456,
    lon: -7.870123,
    region_name_ar: 'الحوز / أغمات',
    region_name_fr: 'Al Haouz / Aghmat',
    subtype_ar: 'مخبأ ذهب غير حديدي',
    coregistration_residual_m: 0.34,
    summer_baseline_years: [2024, 2025, 2026],
    sensors: {
      palsar_db: -7.4,
      sentinel1_db: -8.1,
      radar_vv_vh_db: 11.4,
      ferric_oxide: 1.38,
      clay_carbonate: 1.12,
      ndmi: -0.14,
      ndvi: 0.11,
      thermal_delta_c: 2.1,
      tpi_m: -0.75,
      slope_deg: 5.2,
    },
    convergence_5: {
      z_ndmi: -2.1,
      z_ndvi: -1.4,
      z_mineral_b11_b12: 1.9,
      z_vv_vh: 2.3,
      z_tpi: -2.6,
      indicators_converged: 5,
      convergence_score_pct: 94,
      grade: 'A+',
    },
    precious_metals: {
      dominant_class: 'gold_au',
      gold_score_pct: 84,
      silver_score_pct: 69,
      iron_false_positive_risk_pct: 14,
      estimated_error_margin_pct: 2.0,
    },
  });

  assert.ok(prompt.includes('T-1'));
  assert.ok(prompt.includes('31.210456, -7.870123'));
  assert.ok(prompt.includes('2024, 2025, 2026'));
  assert.ok(prompt.includes('Au=84%'));
  assert.ok(prompt.includes('Ag=69%'));
  assert.ok(prompt.includes('±0.34'));
  assert.ok(prompt.includes('XP Xtrem Hunter'));
});

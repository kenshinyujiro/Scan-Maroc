import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluatePreciousMetalSignature } from './preciousMetalsEngine.ts';

test('evaluatePreciousMetalSignature distinguishes clean dry non-ferrous Gold (Au) cache from iron/basalt', () => {
  const goldCase = evaluatePreciousMetalSignature({
    palsarDb: -6.2,
    sentinel1Db: -7.5,
    vvVhDb: 11.2,
    ferricOxide: 1.45,
    clayCarbonate: 1.02,
    ndmi: -0.18,
    ndvi: 0.09,
    thermalDeltaC: 2.4,
    tpiM: -0.85,
    slopeDeg: 4.2,
    convergenceScorePct: 96,
    indicatorsConverged: 5,
    pass2StabilityPct: 96,
    coregistrationResidualM: 0.35,
    estDepthMinM: 1.8,
    estDepthMaxM: 3.1,
    regionNameAr: 'أغمات — الحوز',
    regionNameFr: 'Aghmat — Al Haouz',
  });

  assert.equal(goldCase.dominant_class, 'gold_au');
  assert.ok(goldCase.gold_score_pct >= 72);
  assert.ok(goldCase.iron_false_positive_risk_pct < 25);
  assert.ok(goldCase.estimated_error_margin_pct <= 2.5);
  assert.ok(goldCase.four_sciences.geophysics_ar.includes('PALSAR-2'));
});

test('evaluatePreciousMetalSignature flags high ferric oxide steep basalt as iron_mineral_rejected', () => {
  const basaltCase = evaluatePreciousMetalSignature({
    palsarDb: -12.4,
    sentinel1Db: -11.8,
    vvVhDb: 6.1,
    ferricOxide: 4.4,
    clayCarbonate: 0.9,
    ndmi: 0.16,
    ndvi: 0.25,
    thermalDeltaC: 0.2,
    tpiM: 0.1,
    slopeDeg: 29,
    convergenceScorePct: 45,
    indicatorsConverged: 1,
    pass2StabilityPct: 72,
    coregistrationResidualM: 1.0,
    estDepthMinM: 0.5,
    estDepthMaxM: 1.2,
  });

  assert.equal(basaltCase.dominant_class, 'iron_mineral_rejected');
  assert.ok(basaltCase.iron_false_positive_risk_pct >= 62);
  assert.ok(basaltCase.estimated_error_margin_pct >= 6);
});

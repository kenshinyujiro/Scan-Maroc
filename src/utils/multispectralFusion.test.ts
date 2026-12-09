import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDetailedFieldAnalysis,
  buildSceneMultispectralSummary,
  computeFiveIndicatorConvergence,
  computeMultispectralIndices,
  computePixelwiseMedian,
  computePolarimetricVvVhDb,
  evaluateCrossSpectralCoherence,
} from './multispectralFusion.ts';

test('computePolarimetricVvVhDb computes VV-VH backscatter ratio in dB cleanly', () => {
  assert.equal(computePolarimetricVvVhDb(-9.5, -17.0), 7.5);
  assert.equal(computePolarimetricVvVhDb(-11.2, -16.2), 5.0);
  assert.equal(computePolarimetricVvVhDb(Number.NaN, -16.0), 6.5);
});

test('computePixelwiseMedian computes exact 3-year summer median ignoring zero/nodata pixels', () => {
  const y1 = new Float64Array([0.12, 0.25, 0.0]);
  const y2 = new Float64Array([0.30, 0.15, 0.22]);
  const y3 = new Float64Array([0.18, 0.20, 0.26]);
  const med = computePixelwiseMedian([y1, y2, y3]);
  assert.ok(Math.abs(med[0] - 0.18) < 1e-6);
  assert.ok(Math.abs(med[1] - 0.20) < 1e-6);
  assert.ok(Math.abs(med[2] - 0.24) < 1e-6);
});

test('computeFiveIndicatorConvergence flags A+ strict high-probability convergence across 5 indicators', () => {
  const highProb = computeFiveIndicatorConvergence({
    zNdmi: 2.6,
    zNdvi: -1.1,
    zMineralB11B12: 1.4,
    zVvVh: -1.3,
    zTpi: -1.2,
    tpiM: -0.45,
    vvVhDb: 5.2,
    track: 'cavity',
  });
  assert.equal(highProb.indicators_converged, 5);
  assert.equal(highProb.strict_high_probability, true);
  assert.equal(highProb.grade, 'A+');
  assert.ok(highProb.convergence_score_pct >= 90);

  const singleHit = computeFiveIndicatorConvergence({
    zNdmi: 0.3,
    zNdvi: 0.1,
    zMineralB11B12: 1.4,
    zVvVh: 0.2,
    zTpi: 0.1,
    tpiM: 0.05,
    vvVhDb: 7.1,
    track: 'cavity',
  });
  assert.equal(singleHit.indicators_converged, 1);
  assert.equal(singleHit.strict_high_probability, false);
  assert.equal(singleHit.grade, 'B');
});

test('computeMultispectralIndices computes accurate BSI, NDMI, SAVI, and NDBI from Sentinel-2 reflectance', () => {
  // Disturbed bare dry soil: high SWIR1 & Red, low NIR & Green
  const bare = computeMultispectralIndices({
    b03: 0.09,
    b04: 0.19,
    b08: 0.16,
    b11: 0.34,
    b12: 0.24,
  });
  assert.ok(bare.bsi > 0.25, `expected high BSI for disturbed bare soil, got ${bare.bsi}`);
  assert.ok(bare.ndmi < -0.25, `expected negative NDMI for dry soil, got ${bare.ndmi}`);
  assert.ok(bare.ndbi > 0.25, `expected positive NDBI for dry compacted soil, got ${bare.ndbi}`);

  // Dense healthy vegetation: high NIR, low Red & SWIR1
  const veg = computeMultispectralIndices({
    b03: 0.08,
    b04: 0.05,
    b08: 0.48,
    b11: 0.18,
    b12: 0.1,
  });
  assert.ok(veg.savi > 0.55, `expected high SAVI for vegetation, got ${veg.savi}`);
  assert.ok(veg.ndmi > 0.35, `expected high NDMI for moist canopy, got ${veg.ndmi}`);
  assert.ok(veg.bsi < -0.3, `expected negative BSI for vegetated ground, got ${veg.bsi}`);
});

test('evaluateCrossSpectralCoherence boosts multi-domain anomalies and suppresses single-band noise', () => {
  const strongCavity = evaluateCrossSpectralCoherence({
    track: 'cavity',
    zSavi: -1.1,
    zBsi: 1.2,
    zNdmi: -0.9,
    zClay: 1.4,
    zFerric: 0.2,
    zPalsar: -1.3,
    zS1: -0.9,
    zThermal: -1.0,
    zGeophys: -1.2,
  });
  assert.equal(strongCavity.domainsAgreeing, 6);
  assert.ok(strongCavity.coherencePct >= 95);
  assert.ok(strongCavity.fusionMultiplier > 1.1);

  const singleBandSpike = evaluateCrossSpectralCoherence({
    track: 'cavity',
    zSavi: 0.1,
    zBsi: 1.5,
    zNdmi: 0.0,
    zClay: 0.1,
    zFerric: 0.0,
    zPalsar: 0.2,
    zS1: 0.1,
    zThermal: 0.1,
    zGeophys: 0.2,
  });
  assert.equal(singleBandSpike.domainsAgreeing, 1);
  assert.ok(singleBandSpike.fusionMultiplier < 0.85);
});

test('buildDetailedFieldAnalysis produces 3 stratigraphy layers, Xtrem preset, and 4 verification steps', () => {
  const coherence = evaluateCrossSpectralCoherence({
    track: 'cavity',
    zSavi: -0.9,
    zBsi: 1.0,
    zNdmi: -0.7,
    zClay: 1.3,
    zFerric: 0.9,
    zPalsar: -1.1,
    zS1: -0.8,
    zThermal: -0.9,
    zGeophys: -1.1,
  });

  const detailed = buildDetailedFieldAnalysis({
    baseBrief: {
      terrain_class_fr: 'Plateau',
      terrain_class_ar: 'هضبة',
      slope_aspect_fr: 'Pente 4° Nord',
      slope_aspect_ar: 'انحدار 4° شمال',
      vegetation_fr: 'Sol nu',
      vegetation_ar: 'تربة مكشوفة',
      soil_moisture_fr: 'Sec',
      soil_moisture_ar: 'جاف',
      mineral_halo_fr: 'Chaux',
      mineral_halo_ar: 'جير',
      ground_temp_c: 22.4,
      on_site_summary_fr: 'Résumé',
      on_site_summary_ar: 'ملخص',
    },
    sensors: {
      ndvi: 0.12,
      ndwi: -0.18,
      swir1_nir: 1.24,
      swir2_swir1: 0.91,
      clay_carbonate: 1.62,
      ferric_oxide: 1.85,
      palsar_db: -11.4,
      palsar_roughness: 0.52,
      elevation_m: 620,
      slope_deg: 4.2,
      curvature: -0.25,
      geophys_index: -1.2,
      thermal_delta_c: -1.1,
      thermal_inertia: 0.78,
      bsi: 0.22,
      ndmi: -0.19,
      savi: 0.09,
      ndbi: 0.19,
    },
    track: 'cavity',
    coherence,
  });

  assert.equal(detailed.mineralization_level, 'high');
  assert.equal(detailed.soil_layers?.length, 3);
  assert.equal(detailed.verification_steps_ar?.length, 4);
  assert.equal(detailed.verification_steps_fr?.length, 4);
  assert.ok(detailed.xtrem_quick_preset_ar?.includes('Sens 80'));
  assert.equal(detailed.multispectral_metrics?.domains_agreeing, 6);

  const summary = buildSceneMultispectralSummary({
    bsiMean: 0.15,
    ndmiMean: -0.12,
    saviMean: 0.18,
    clayMean: 1.54,
    ferricMean: 1.42,
    avgCoherencePct: 84.5,
    noiseSuppressionGainPct: 18.2,
    liveSatellitesCount: 5,
  });
  assert.equal(summary.bands_fused_count, 12);
  assert.equal(summary.spectral_coherence_pct, 84.5);
});

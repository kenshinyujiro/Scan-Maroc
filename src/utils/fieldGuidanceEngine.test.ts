import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ASYAKH_FIELD_STEPS,
  computeXpXtremHunterSettings,
  lookupMoroccoRegionalArchive,
  recommendSatellitesForSite,
  XTREM_HUNTER_WORKFLOW_STEPS,
} from './fieldGuidanceEngine.ts';

test('lookupMoroccoRegionalArchive matches major Moroccan regions accurately', () => {
  const ourika = lookupMoroccoRegionalArchive(31.21, -7.87);
  assert.equal(ourika.id, 'high_atlas_haouz');
  assert.ok(ourika.knownTaqyidMotifsAr.length >= 1);

  const doukkala = lookupMoroccoRegionalArchive(32.94, -8.45);
  assert.equal(doukkala.id, 'doukkala_abdas');

  const volubilis = lookupMoroccoRegionalArchive(34.07, -5.55);
  assert.equal(volubilis.id, 'volubilis_fes_meknes');

  const draa = lookupMoroccoRegionalArchive(30.3, -5.8);
  assert.equal(draa.id, 'draa_tafilalet_souss');
});

test('recommendSatellitesForSite adapts constellation priorities to mountain, arid, and vegetated terrain', () => {
  const mountain = recommendSatellitesForSite({
    lat: 31.21,
    lon: -7.87,
    meanSlopeDeg: 22,
    targetClass: 'toufri_jalat',
  });
  assert.equal(mountain.primaryLayer, 'sentinel1_sar');
  assert.ok(mountain.recommendedSatellites.includes('sentinel1_sar'));
  assert.ok(mountain.recommendedSatellites.includes('cop_dem'));

  const arid = recommendSatellitesForSite({
    lat: 30.2,
    lon: -5.6,
    meanSlopeDeg: 4,
    meanNdvi: 0.08,
    meanNdwi: -0.25,
    targetClass: 'matmoura',
  });
  assert.equal(arid.primaryLayer, 'palsar');
  assert.equal(arid.recommendedSatellites[0], 'alos_palsar');

  const farm = recommendSatellitesForSite({
    lat: 32.94,
    lon: -8.45,
    meanSlopeDeg: 2,
    meanNdvi: 0.45,
    targetClass: 'matmoura',
  });
  assert.equal(farm.primaryLayer, 'clay_carbonate');
  assert.equal(farm.secondaryLayer, 'ndvi');
});

test('computeXpXtremHunterSettings lowers sensitivity on mineralized/saline soil and outputs A-to-Z protocols', () => {
  const normal = computeXpXtremHunterSettings({
    soil: 'low',
    targetProfile: 'large_chest_deep',
    estimatedDepthM: 3.5,
  });
  const iron = computeXpXtremHunterSettings({
    soil: 'high_iron',
    targetProfile: 'cavity_with_metal',
    estimatedDepthM: 2.2,
  });
  const saline = computeXpXtremHunterSettings({
    soil: 'wet_saline',
    targetProfile: 'deep_metallic_cache',
    estimatedDepthM: 2.0,
  });

  assert.ok(normal.sensitivity > iron.sensitivity);
  assert.ok(iron.sensitivity > saline.sensitivity);
  assert.ok(normal.sweepProtocolAr.length >= 5);
  assert.ok(iron.antiErrorRulesAr.length >= 4);
  assert.equal(ASYAKH_FIELD_STEPS.length, 5);
  assert.equal(XTREM_HUNTER_WORKFLOW_STEPS.length, 5);
});

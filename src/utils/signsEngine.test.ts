import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeObservedSign,
  detectSignsInText,
  projectPointByAzimuth,
  SIGNS_CATALOG,
} from './signsEngine';

test('SIGNS_CATALOG provides 10 distinct archaeological sign categories', () => {
  assert.equal(SIGNS_CATALOG.length, 10);
  const ids = new Set(SIGNS_CATALOG.map((s) => s.id));
  assert.equal(ids.size, 10);
});

test('projectPointByAzimuth moves North and East accurately in meters', () => {
  const startLat = 31.4167;
  const startLon = -7.75;
  // 111.32 meters due North ≈ +0.001 deg latitude
  const north = projectPointByAzimuth(startLat, startLon, 0, 111.32);
  assert.ok(north.lat > startLat + 0.0009 && north.lat < startLat + 0.0011);
  assert.ok(Math.abs(north.lon - startLon) < 0.00001);

  const east = projectPointByAzimuth(startLat, startLon, 90, 100);
  assert.ok(east.lon > startLon);
  assert.ok(Math.abs(east.lat - startLat) < 0.00002);
});

test('analyzeObservedSign computes distance bracket, projected GPS, and higher reliability with runnel accompaniment', () => {
  const plain = analyzeObservedSign({
    signId: 'cupule',
    sizeCm: 12,
    depthCm: 4,
    azimuthDeg: 45,
    rockPlane: 'horizontal_flat',
    accompaniment: 'none',
    anchorLat: 31.4167,
    anchorLon: -7.75,
  });

  const withRunnel = analyzeObservedSign({
    signId: 'cupule',
    sizeCm: 12,
    depthCm: 4,
    azimuthDeg: 45,
    rockPlane: 'horizontal_flat',
    accompaniment: 'runnel_outflow',
    anchorLat: 31.4167,
    anchorLon: -7.75,
  });

  assert.ok(withRunnel.estDistanceMinM > 0 && withRunnel.estDistanceMaxM > withRunnel.estDistanceMinM);
  assert.ok(withRunnel.reliabilityPct > plain.reliabilityPct);
  assert.equal(withRunnel.cardinalFr, 'NE');
  assert.ok(withRunnel.projectedLat > 31.4167);
  assert.ok(withRunnel.projectedLon > -7.75);
});

test('detectSignsInText extracts mentioned signs from Arabic and French taqyid descriptions', () => {
  const arMatches = detectSignsInText('عند الصخرة البيضاء يوجد جرن دائري مع سيال يتجه نحو الهلال شرقاً');
  const ids = arMatches.map((m) => m.id);
  assert.ok(ids.includes('cupule'));
  assert.ok(ids.includes('runnel'));
  assert.ok(ids.includes('crescent'));

  const frMatches = detectSignsInText('Une flèche gravée près d’un triangle sur le rocher');
  const frIds = frMatches.map((m) => m.id);
  assert.ok(frIds.includes('arrow'));
  assert.ok(frIds.includes('triangle'));
});

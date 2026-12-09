import assert from 'node:assert/strict';
import test from 'node:test';
import { computeGeodesicNavigation } from './fieldNavigation.ts';

test('computeGeodesicNavigation calculates accurate North distance and bearing', () => {
  // ~111.3m directly North of origin
  const nav = computeGeodesicNavigation(31.21, -7.87, 31.211, -7.87, 0);
  assert.ok(nav.distanceM >= 109 && nav.distanceM <= 113);
  assert.ok(nav.bearingDeg <= 1 || nav.bearingDeg >= 359);
  assert.equal(nav.cardinalFr, 'N');
  assert.equal(nav.arrivalZone, 'far');
});

test('computeGeodesicNavigation locks arrived_1m zone and computes relative turn angle', () => {
  // ~0.9m East of origin while phone faces North (heading 0) -> +90 deg right turn
  const nav = computeGeodesicNavigation(31.21, -7.87, 31.21, -7.86999, 0);
  assert.ok(nav.distanceM <= 1.5);
  assert.equal(nav.arrivalZone, 'arrived_1m');
  assert.ok(nav.relativeTurnDeg >= 85 && nav.relativeTurnDeg <= 95);
});

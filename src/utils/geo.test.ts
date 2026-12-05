import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bboxEnclosingPoints,
  buildLinearGradientCss,
  computeBboxAreaKm2,
  DEFAULT_REFERENCE_POINTS_TEXT,
  formatCoord,
  formatSurfaceArea,
  metersToBbox,
  MOROCCO_DEFAULT_BBOX,
  normalizeCornersToBbox,
  parseGpsCoordinates,
  parseMultiGpsCoordinates,
  validateBboxClient,
} from './geo';

test('metersToBbox creates accurate 100m x 100m and 500m x 500m areas', () => {
  const bbox100 = metersToBbox(31.21, -7.87, 100, 100);
  const area100m2 = computeBboxAreaKm2(bbox100) * 1_000_000;
  assert.ok(area100m2 > 9500 && area100m2 < 10500, `Unexpected 100m area: ${area100m2}`);
  assert.equal(validateBboxClient(bbox100).valid, true);

  const bbox500 = metersToBbox(31.21, -7.87, 500, 500);
  const area500m2 = computeBboxAreaKm2(bbox500) * 1_000_000;
  assert.ok(area500m2 > 245000 && area500m2 < 255000, `Unexpected 500m area: ${area500m2}`);
});

test('parseGpsCoordinates parses decimal, comma-decimal, Google Maps URL, cardinal, and DMS formats', () => {
  assert.deepEqual(parseGpsCoordinates('31.2108, -7.8700'), { lat: 31.2108, lon: -7.87 });
  assert.deepEqual(parseGpsCoordinates('32,9426529, -8,4502090'), {
    lat: 32.9426529,
    lon: -8.450209,
  });
  assert.deepEqual(parseGpsCoordinates('32,9426529 -8,4502090'), {
    lat: 32.9426529,
    lon: -8.450209,
  });
  assert.deepEqual(parseGpsCoordinates('31.2108 -7.8700'), { lat: 31.2108, lon: -7.87 });
  assert.deepEqual(
    parseGpsCoordinates('https://www.google.com/maps/@31.6258257,-7.9891608,15z'),
    { lat: 31.6258257, lon: -7.9891608 },
  );
  assert.deepEqual(parseGpsCoordinates('31.2108° N, 7.8700° O'), { lat: 31.2108, lon: -7.87 });
  const dms = parseGpsCoordinates(`31°12'38.9"N 7°52'12.0"W`);
  assert.ok(dms && Math.abs(dms.lat - 31.2108) < 0.001 && Math.abs(dms.lon + 7.87) < 0.001);
  assert.equal(parseGpsCoordinates('invalid text'), null);
});

test('parseMultiGpsCoordinates parses all 7 preset reference points and computes valid enclosing bbox', () => {
  const pts = parseMultiGpsCoordinates(DEFAULT_REFERENCE_POINTS_TEXT);
  assert.equal(pts.length, 7);
  assert.equal(pts[0].label, 'R-1');
  assert.equal(pts[6].label, 'R-7');
  const mixed = parseMultiGpsCoordinates('32,9426529, -8,4502090\n32.8986612, -8.4212133');
  assert.equal(mixed.length, 2);
  const enclosing = bboxEnclosingPoints(pts, 250);
  assert.equal(validateBboxClient(enclosing).valid, true);
  assert.ok(enclosing[0] < -8.4505 && enclosing[2] > -8.4208);
  assert.ok(enclosing[1] < 32.8985 && enclosing[3] > 32.9429);
});

test('validateBboxClient accepts default 500m bbox and rejects oversized or tiny bbox', () => {
  assert.equal(validateBboxClient(MOROCCO_DEFAULT_BBOX).valid, true);
  assert.equal(validateBboxClient([-7.8, 31.1, -7.9, 31.2]).valid, false);
  assert.equal(validateBboxClient([-8.5, 31.0, -7.0, 32.0]).valid, false);
  assert.equal(validateBboxClient([-7.87, 31.21, -7.8701, 31.2101]).valid, false);
});

test('formatSurfaceArea formats m², hectares, and km² clearly in French and Arabic', () => {
  assert.ok(formatSurfaceArea(0.01, 'fr').includes('10'));
  assert.ok(formatSurfaceArea(0.01, 'fr').includes('ha'));
  assert.ok(formatSurfaceArea(1.0, 'fr').includes('km²'));
  assert.ok(formatSurfaceArea(0.01, 'ar').includes('م²'));
  assert.ok(formatSurfaceArea(1.0, 'ar').includes('كم²'));
});

test('normalizeCornersToBbox and formatCoord work accurately in French and Arabic', () => {
  const bbox = normalizeCornersToBbox(31.255, -7.805, 31.165, -7.935);
  assert.deepEqual(bbox, [-7.935, 31.165, -7.805, 31.255]);
  assert.equal(formatCoord(31.21, 'lat', 'fr'), '31.21000° N');
  assert.equal(formatCoord(-7.87, 'lon', 'fr'), '7.87000° O');
  assert.equal(formatCoord(31.21, 'lat', 'ar'), '31.21000° ش');
  assert.equal(formatCoord(-7.87, 'lon', 'ar'), '7.87000° غ');
  assert.equal(
    buildLinearGradientCss([
      { value: 0, color: '#000' },
      { value: 1, color: '#fff' },
    ]),
    'linear-gradient(90deg, #000, #fff)',
  );
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeJafrText,
  buildWafq3x3,
  buildWafq4x4,
  computeDigitalRoot,
  DAILY_HERITAGE_SCHEDULE,
  HERITAGE_METHODS_LIBRARY,
} from './heritageEngine';

test('analyzeJafrText accurately computes Maghribi vs Mashriqi Abjad sums and strips diacritics', () => {
  // "شمس" -> Maghribi: ش=1000 + م=40 + س=300 = 1340 | Mashriqi: ش=300 + م=40 + س=60 = 400
  const maghribi = analyzeJafrText('شَمْس', 'maghribi');
  assert.equal(maghribi.totalJumal, 1340);
  assert.equal(maghribi.digitalRoot, computeDigitalRoot(1340)); // 1+3+4+0 = 8
  assert.equal(maghribi.letters.length, 3);

  const mashriqi = analyzeJafrText('شَمْس', 'mashriqi');
  assert.equal(mashriqi.totalJumal, 400);
  assert.equal(mashriqi.digitalRoot, 4);
});

test('analyzeJafrText handles Arabic alef variants and Latin fallback cleanly', () => {
  const resAr = analyzeJafrText('أغمات', 'maghribi');
  // ا=1 + غ=900 + م=40 + ا=1 + ت=400 = 1342
  assert.equal(resAr.totalJumal, 1342);
  assert.equal(resAr.hasLatinApprox, false);

  const resLat = analyzeJafrText('Aghmat', 'maghribi');
  assert.ok(resLat.totalJumal > 0);
  assert.equal(resLat.hasLatinApprox, true);
});

test('buildWafq3x3 produces balanced magic rows, columns, and diagonals', () => {
  const base15 = buildWafq3x3(15);
  assert.deepEqual(base15.rowSums, [15, 15, 15]);
  assert.deepEqual(base15.colSums, [15, 15, 15]);
  assert.deepEqual(base15.diagonalSums, [15, 15]);

  const div3 = buildWafq3x3(66);
  assert.deepEqual(div3.rowSums, [66, 66, 66]);
  assert.deepEqual(div3.colSums, [66, 66, 66]);
  assert.deepEqual(div3.diagonalSums, [66, 66]);

  const withRem = buildWafq3x3(67);
  assert.deepEqual(withRem.rowSums, [67, 67, 67]);
  assert.deepEqual(withRem.colSums, [67, 67, 67]);
  assert.equal(withRem.remainderApplied, 1);
});

test('buildWafq4x4 produces balanced 4x4 rows and columns', () => {
  const g34 = buildWafq4x4(34);
  assert.deepEqual(g34.rowSums, [34, 34, 34, 34]);
  assert.deepEqual(g34.colSums, [34, 34, 34, 34]);
  assert.deepEqual(g34.diagonalSums, [34, 34]);

  const g100 = buildWafq4x4(100);
  assert.deepEqual(g100.rowSums, [100, 100, 100, 100]);
  assert.deepEqual(g100.colSums, [100, 100, 100, 100]);
});

test('DAILY_HERITAGE_SCHEDULE covers all 7 weekdays and HERITAGE_METHODS_LIBRARY covers Ghazali & Rasd', () => {
  assert.equal(DAILY_HERITAGE_SCHEDULE.length, 7);
  assert.ok(HERITAGE_METHODS_LIBRARY.some((m) => m.id === 'ghazali_kachf'));
  assert.ok(HERITAGE_METHODS_LIBRARY.some((m) => m.id === 'rasd_tarbi_heritage'));
});

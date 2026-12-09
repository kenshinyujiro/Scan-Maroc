import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeJafrText,
  buildGhazaliTazkiyahPlan,
  buildWafq3x3,
  buildWafq4x4,
  buildWafq5x5,
  buildWellnessAndNameProfile,
  computeClassicalManuscriptProfile,
  computeDigitalRoot,
  computeGeoAstronomicalJafr,
  DAILY_HERITAGE_SCHEDULE,
  HERITAGE_METHODS_LIBRARY,
  verifyWafqIntegrity,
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

test('buildWafq3x3 produces balanced magic rows, columns, and diagonals with miftah/mughlaq', () => {
  const base15 = buildWafq3x3(15);
  assert.deepEqual(base15.rowSums, [15, 15, 15]);
  assert.deepEqual(base15.colSums, [15, 15, 15]);
  assert.deepEqual(base15.diagonalSums, [15, 15]);
  assert.equal(base15.miftah, 1);
  assert.equal(base15.mughlaq, 9);
  assert.equal(base15.adl, 10);
  assert.equal(base15.qutb, 5);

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
  assert.equal(g34.miftah, 1);
  assert.equal(g34.mughlaq, 16);

  const g100 = buildWafq4x4(100);
  assert.deepEqual(g100.rowSums, [100, 100, 100, 100]);
  assert.deepEqual(g100.colSums, [100, 100, 100, 100]);
});

test('buildWafq5x5 produces balanced 5x5 Mukhammas rows, columns, and diagonals', () => {
  const g65 = buildWafq5x5(65);
  assert.equal(g65.order, 5);
  assert.deepEqual(g65.rowSums, [65, 65, 65, 65, 65]);
  assert.deepEqual(g65.colSums, [65, 65, 65, 65, 65]);
  assert.deepEqual(g65.diagonalSums, [65, 65]);
  assert.equal(g65.miftah, 1);
  assert.equal(g65.mughlaq, 25);
  assert.equal(g65.qutb, 13);

  const g1342 = buildWafq5x5(1342);
  assert.deepEqual(g1342.rowSums, [1342, 1342, 1342, 1342, 1342]);
  assert.deepEqual(g1342.colSums, [1342, 1342, 1342, 1342, 1342]);
  assert.equal(g1342.remainderApplied, 2);
});

test('computeClassicalManuscriptProfile yields deterministic philological keys, lunar mansion, and 3 field protocols', () => {
  const jafr = analyzeJafrText('أغمات', 'maghribi');
  const profile = computeClassicalManuscriptProfile(jafr, DAILY_HERITAGE_SCHEDULE[0]);
  assert.ok(profile.smallJumal > 0);
  assert.equal(profile.luminousCount + profile.darkCount, jafr.letters.length);
  assert.ok(profile.lunarMansionIndex >= 1 && profile.lunarMansionIndex <= 28);
  assert.ok(profile.symbolicRootCodeAr.length > 0);
  assert.equal(profile.protocols.length, 3);
  assert.ok(profile.protocols.some((p) => p.id === 'sarf_ammar'));
  assert.ok(profile.protocols.some((p) => p.id === 'tathbit_site'));
});

test('DAILY_HERITAGE_SCHEDULE covers all 7 weekdays and HERITAGE_METHODS_LIBRARY covers Ghazali & Rasd', () => {
  assert.equal(DAILY_HERITAGE_SCHEDULE.length, 7);
  assert.ok(HERITAGE_METHODS_LIBRARY.some((m) => m.id === 'ghazali_kachf'));
  assert.ok(HERITAGE_METHODS_LIBRARY.some((m) => m.id === 'rasd_tarbi_heritage'));
});

test('computeGeoAstronomicalJafr produces zero-error perfect magic squares for orders 3, 4, and 5', () => {
  for (const order of [3, 4, 5] as const) {
    const res = computeGeoAstronomicalJafr({
      placeName: 'أغمات',
      abjadSystem: 'maghribi',
      lat: 31.4167,
      lon: -7.8,
      weekdayAr: 'الجمعة',
      weekdayFr: 'Vendredi',
      hourPlanetAr: 'الزهرة',
      hourPlanetFr: 'Vénus',
      hourPlanetAbjad: 217,
      dayPlanetAbjad: 217,
      mansionIndex: 14,
      mansionAr: 'السماك',
      mansionFr: 'Al-Simak',
      zodiacIndex: 9,
      zodiacAr: 'القوس',
      zodiacFr: 'Sagittaire',
      order,
      alignToExactZeroRemainder: true,
    });
    assert.equal(res.integrity.isRowsExact, true);
    assert.equal(res.integrity.isColsExact, true);
    assert.equal(res.integrity.isDiagonalsExact, true);
    assert.equal(res.integrity.isPerfectMagic, true);
    assert.equal(res.integrity.remainderApplied, 0);
    assert.equal(verifyWafqIntegrity(res.wafq).isPerfectMagic, true);
    assert.ok(res.copyPlateAr.includes('أغمات'));
  }
});

test('buildWellnessAndNameProfile enforces strict medical disclaimer and exact Ghazali 3x3 math', () => {
  const profile = buildWellnessAndNameProfile({
    personName: 'محمد',
    motherName: 'فاطمة',
    system: 'maghribi',
  });
  assert.equal(profile.wafqIntegrity.isPerfectMagic, true);
  assert.equal(profile.ghazaliWafq3x3.order, 3);
  assert.ok(profile.medicalNoticeAr.includes('طبيب'));
  assert.ok(profile.medicalNoticeFr.includes('médecin'));
  assert.ok(profile.ruqyahTexts.length >= 4);
  assert.ok(profile.evidenceBasedWellbeingAr.length >= 4);
});

test('buildGhazaliTazkiyahPlan delivers 7 authentic stages, 5 astronomical Wird windows, and rejects occult Mandal', () => {
  const plan = buildGhazaliTazkiyahPlan({
    practitionerName: 'يوسف',
    system: 'maghribi',
    focusGoal: 'serenity',
    times: {
      fajr: '05:15',
      sunrise: '06:42',
      noon: '13:18',
      sunset: '19:54',
      isha: '21:18',
      lastThirdNight: '02:05',
    },
  });
  assert.equal(plan.stages.length, 7);
  assert.equal(plan.dailySchedule.length, 5);
  assert.equal(plan.wafqIntegrity.isPerfectMagic, true);
  assert.ok(plan.historicalMandalCritiqueAr.includes('المندل'));
  assert.ok(plan.historicalMandalCritiqueFr.includes('Mandal'));
});


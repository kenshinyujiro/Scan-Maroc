import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAstronomicalAlmanac,
  computeJulianDay,
  computeQiblaAzimuth,
  julianDayToHijri,
} from './astronomyCalendar.ts';

test('computeJulianDay matches J2000.0 reference epoch accurately', () => {
  const jdJ2000 = computeJulianDay(2000, 1, 1, 12);
  assert.equal(jdJ2000, 2451545.0);
});

test('julianDayToHijri produces valid Hijri year, month, and day labels', () => {
  const jd = computeJulianDay(2026, 6, 15, 12);
  const hijri = julianDayToHijri(jd);
  assert.ok(hijri.year >= 1447 && hijri.year <= 1448, `Unexpected Hijri year: ${hijri.year}`);
  assert.ok(hijri.month >= 1 && hijri.month <= 12);
  assert.ok(hijri.day >= 1 && hijri.day <= 30);
  assert.ok(hijri.formattedAr.includes('هـ'));
  assert.ok(hijri.formattedFr.includes('H'));
});

test('computeQiblaAzimuth yields realistic East-Southeast bearing from Morocco (Rabat/Marrakech)', () => {
  const rabatQibla = computeQiblaAzimuth(34.0209, -6.8416);
  const marrakechQibla = computeQiblaAzimuth(31.6295, -7.9811);
  // From Morocco, Mecca is roughly East / slightly South of East (~90°–98°)
  assert.ok(rabatQibla >= 88 && rabatQibla <= 102, `Unexpected Rabat Qibla: ${rabatQibla}`);
  assert.ok(
    marrakechQibla >= 88 && marrakechQibla <= 100,
    `Unexpected Marrakech Qibla: ${marrakechQibla}`,
  );
});

test('computeAstronomicalAlmanac returns 24 unequal Chaldean hours, valid zodiac, mansion, and prayer/reflection times', () => {
  const almanac = computeAstronomicalAlmanac({
    isoDate: '2026-06-21',
    clockTime: '14:30',
    lat: 31.6295,
    lon: -7.9811,
  });

  assert.equal(almanac.weekday, 'sunday');
  assert.equal(almanac.dayRulerFr, 'Soleil');
  assert.equal(almanac.planetaryHours.length, 24);
  assert.equal(almanac.planetaryHours[0].planetKey, 'sun');
  assert.equal(almanac.planetaryHours[0].period, 'day');
  assert.equal(almanac.planetaryHours[12].period, 'night');

  // Exactly one active planetary hour should match 14:30
  const activeCount = almanac.planetaryHours.filter((h) => h.isCurrent).length;
  assert.equal(activeCount, 1);
  assert.equal(almanac.activePlanetaryHour.isCurrent, true);

  // June 21 solstice -> solar longitude near 90° (Gemini/Cancer boundary)
  assert.ok(almanac.solarLongitudeDeg >= 88 && almanac.solarLongitudeDeg <= 93);
  assert.ok(almanac.zodiacIndex >= 3 && almanac.zodiacIndex <= 4);
  assert.ok(almanac.lunarMansionIndex >= 1 && almanac.lunarMansionIndex <= 28);
  assert.ok(almanac.lunarIlluminationPct >= 0 && almanac.lunarIlluminationPct <= 100);
  // In summer in Morocco, day hours are longer than 60 min and night hours shorter than 60 min
  assert.ok(almanac.dayHourMinutes > 65);
  assert.ok(almanac.nightHourMinutes < 55);
  assert.match(almanac.sunriseTime, /^\d{2}:\d{2}$/);
  assert.match(almanac.sunsetTime, /^\d{2}:\d{2}$/);
  assert.match(almanac.lastThirdNightStart, /^\d{2}:\d{2}$/);
});

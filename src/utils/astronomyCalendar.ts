/**
 * Pure Deterministic Astronomical Almanac & Classical Planetary Hour Calculator.
 * Computes exact Julian Day, Tabular Hijri date, Solar Zodiac longitude, Lunar phase &
 * astronomical 28 Lunar Mansions, Sunrise/Sunset & Last Third of Night for any GPS (lat, lon),
 * Qibla azimuth, and all 24 unequal Chaldean planetary hours (12 day + 12 night).
 */

import type { HeritageWeekday } from './heritageEngine';

export interface HijriDateInfo {
  year: number;
  month: number;
  day: number;
  monthNameAr: string;
  monthNameFr: string;
  formattedAr: string;
  formattedFr: string;
}

export interface PlanetaryHourSlot {
  index: number; // 1..24 (1..12 day, 13..24 night)
  period: 'day' | 'night';
  hourInPeriod: number; // 1..12
  planetKey: 'sun' | 'venus' | 'mercury' | 'moon' | 'saturn' | 'jupiter' | 'mars';
  planetAr: string;
  planetFr: string;
  planetAbjad: number;
  startTime: string; // HH:MM
  endTime: string;   // HH:MM
  isCurrent: boolean;
}

export interface AstronomicalAlmanac {
  isoDate: string;
  clockTime: string;
  lat: number;
  lon: number;
  julianDay: number;
  weekday: HeritageWeekday;
  weekdayAr: string;
  weekdayFr: string;
  dayRulerAr: string;
  dayRulerFr: string;
  hijri: HijriDateInfo;
  solarLongitudeDeg: number;
  zodiacIndex: number; // 1..12
  zodiacAr: string;
  zodiacFr: string;
  zodiacElementAr: string;
  zodiacElementFr: string;
  lunarLongitudeDeg: number;
  lunarAgeDays: number;
  lunarIlluminationPct: number;
  lunarPhaseAr: string;
  lunarPhaseFr: string;
  lunarMansionIndex: number; // 1..28
  lunarMansionAr: string;
  lunarMansionFr: string;
  sunriseTime: string;
  solarNoonTime: string;
  sunsetTime: string;
  fajrApproxTime: string;
  ishaApproxTime: string;
  lastThirdNightStart: string;
  dayHourMinutes: number;
  nightHourMinutes: number;
  qiblaAzimuthDeg: number;
  planetaryHours: PlanetaryHourSlot[];
  activePlanetaryHour: PlanetaryHourSlot;
}

const HIJRI_MONTHS_AR = [
  'محرم',
  'صفر',
  'ربيع الأول',
  'ربيع الثاني',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذو القعدة',
  'ذو الحجة',
];

const HIJRI_MONTHS_FR = [
  'Mouharram',
  'Safar',
  'Rabi‘ al-Awwal',
  'Rabi‘ al-Thani',
  'Joumada al-Oula',
  'Joumada al-Thania',
  'Rajab',
  'Cha‘bane',
  'Ramadan',
  'Chawwal',
  'Dhou al-Qi‘da',
  'Dhou al-Hijja',
];

const ZODIAC_12: Array<{
  ar: string;
  fr: string;
  elAr: string;
  elFr: string;
}> = [
  { ar: 'الحمل', fr: 'Bélier', elAr: 'ناري', elFr: 'Feu' },
  { ar: 'الثور', fr: 'Taureau', elAr: 'ترابي', elFr: 'Terre' },
  { ar: 'الجوزاء', fr: 'Gémeaux', elAr: 'هوائي', elFr: 'Air' },
  { ar: 'السرطان', fr: 'Cancer', elAr: 'مائي', elFr: 'Eau' },
  { ar: 'الأسد', fr: 'Lion', elAr: 'ناري', elFr: 'Feu' },
  { ar: 'العذراء', fr: 'Vierge', elAr: 'ترابي', elFr: 'Terre' },
  { ar: 'الميزان', fr: 'Balance', elAr: 'هوائي', elFr: 'Air' },
  { ar: 'العقرب', fr: 'Scorpion', elAr: 'مائي', elFr: 'Eau' },
  { ar: 'القوس', fr: 'Sagittaire', elAr: 'ناري', elFr: 'Feu' },
  { ar: 'الجدي', fr: 'Capricorne', elAr: 'ترابي', elFr: 'Terre' },
  { ar: 'الدلو', fr: 'Verseau', elAr: 'هوائي', elFr: 'Air' },
  { ar: 'الحوت', fr: 'Poissons', elAr: 'مائي', elFr: 'Eau' },
];

const LUNAR_MANSIONS_NAMES: Array<{ ar: string; fr: string }> = [
  { ar: 'الشرطين', fr: 'Al-Sharatayn' },
  { ar: 'البطين', fr: 'Al-Butayn' },
  { ar: 'الثريا', fr: 'Al-Thurayya' },
  { ar: 'الدبران', fr: 'Al-Dabaran' },
  { ar: 'الهقعة', fr: 'Al-Haq‘a' },
  { ar: 'الهنعة', fr: 'Al-Han‘a' },
  { ar: 'الذراع', fr: 'Al-Dhira‘' },
  { ar: 'النثرة', fr: 'Al-Nathra' },
  { ar: 'الطرف', fr: 'Al-Tarf' },
  { ar: 'الجبهة', fr: 'Al-Jabha' },
  { ar: 'الزبرة', fr: 'Al-Zubra' },
  { ar: 'الصرفة', fr: 'Al-Sarfa' },
  { ar: 'العواء', fr: 'Al-‘Awwa' },
  { ar: 'السماك', fr: 'Al-Simak' },
  { ar: 'الغفر', fr: 'Al-Ghafr' },
  { ar: 'الزبانى', fr: 'Al-Zubana' },
  { ar: 'الإكليل', fr: 'Al-Iklil' },
  { ar: 'القلب', fr: 'Al-Qalb' },
  { ar: 'الشولة', fr: 'Al-Shawla' },
  { ar: 'النعائم', fr: 'Al-Na‘a’im' },
  { ar: 'البلدة', fr: 'Al-Balda' },
  { ar: 'سعد الذابح', fr: 'Sa‘d al-Dhabih' },
  { ar: 'سعد بلع', fr: 'Sa‘d Bula‘' },
  { ar: 'سعد السعود', fr: 'Sa‘d al-Su‘ud' },
  { ar: 'سعد الأخبية', fr: 'Sa‘d al-Akhbiya' },
  { ar: 'الفرغ المقدم', fr: 'Al-Fargh al-Muqaddam' },
  { ar: 'الفرغ المؤخر', fr: 'Al-Fargh al-Mu’akhkhar' },
  { ar: 'بطن الحوت (الرشاء)', fr: 'Batn al-Hut (Al-Risha’)' },
];

// Chaldean planetary sequence (slowest to fastest)
const CHALDEAN_ORDER: Array<{
  key: PlanetaryHourSlot['planetKey'];
  ar: string;
  fr: string;
  abjad: number;
}> = [
  { key: 'saturn', ar: 'زحل', fr: 'Saturne', abjad: 45 },
  { key: 'jupiter', ar: 'المشتري', fr: 'Jupiter', abjad: 981 },
  { key: 'mars', ar: 'المريخ', fr: 'Mars', abjad: 851 },
  { key: 'sun', ar: 'الشمس', fr: 'Soleil', abjad: 400 },
  { key: 'venus', ar: 'الزهرة', fr: 'Vénus', abjad: 217 },
  { key: 'mercury', ar: 'عطارد', fr: 'Mercure', abjad: 284 },
  { key: 'moon', ar: 'القمر', fr: 'Lune', abjad: 340 },
];

const WEEKDAY_META: Array<{
  id: HeritageWeekday;
  ar: string;
  fr: string;
  chaldeanStartIdx: number;
}> = [
  { id: 'sunday', ar: 'الأحد', fr: 'Dimanche', chaldeanStartIdx: 3 },    // Sun
  { id: 'monday', ar: 'الإثنين', fr: 'Lundi', chaldeanStartIdx: 6 },       // Moon
  { id: 'tuesday', ar: 'الثلاثاء', fr: 'Mardi', chaldeanStartIdx: 2 },     // Mars
  { id: 'wednesday', ar: 'الأربعاء', fr: 'Mercredi', chaldeanStartIdx: 5 },// Mercury
  { id: 'thursday', ar: 'الخميس', fr: 'Jeudi', chaldeanStartIdx: 1 },      // Jupiter
  { id: 'friday', ar: 'الجمعة', fr: 'Vendredi', chaldeanStartIdx: 4 },     // Venus
  { id: 'saturday', ar: 'السبت', fr: 'Samedi', chaldeanStartIdx: 0 },      // Saturn
];

function normDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function degToRad(d: number): number {
  return (d * Math.PI) / 180;
}

function radToDeg(r: number): number {
  return (r * 180) / Math.PI;
}

function formatMinutesToHHMM(totalMin: number): string {
  const m = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Exact Julian Day Number for a UTC Gregorian date + decimal hour.
 */
export function computeJulianDay(
  year: number,
  month: number,
  day: number,
  hourDecimal = 12,
): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    hourDecimal / 24 +
    B -
    1524.5
  );
}

/**
 * Kuwaiti / Islamic Tabular Calendar conversion from Julian Day.
 */
export function julianDayToHijri(jd: number): HijriDateInfo {
  const j = Math.floor(jd + 0.5);
  const l = j - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  const l2 = l - 10631 * n + 354;
  const j2 =
    Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
    Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
  const l3 =
    l2 -
    Math.floor((30 - j2) / 15) * Math.floor((17719 * j2) / 50) -
    Math.floor(j2 / 16) * Math.floor((15238 * j2) / 43) +
    29;
  const month = Math.max(1, Math.min(12, Math.floor((24 * l3) / 709)));
  const day = Math.max(1, Math.min(30, l3 - Math.floor((709 * month) / 24)));
  const year = 30 * n + j2 - 30;
  const monthNameAr = HIJRI_MONTHS_AR[month - 1] ?? HIJRI_MONTHS_AR[0];
  const monthNameFr = HIJRI_MONTHS_FR[month - 1] ?? HIJRI_MONTHS_FR[0];

  return {
    year,
    month,
    day,
    monthNameAr,
    monthNameFr,
    formattedAr: `${day} ${monthNameAr} ${year} هـ`,
    formattedFr: `${day} ${monthNameFr} ${year} H`,
  };
}

/**
 * Great-circle Qibla bearing in degrees clockwise from True North (0°–360°).
 */
export function computeQiblaAzimuth(lat: number, lon: number): number {
  const kaabaLat = degToRad(21.422487);
  const kaabaLon = degToRad(39.826206);
  const phi = degToRad(lat);
  const dLon = kaabaLon - degToRad(lon);
  const y = Math.sin(dLon);
  const x = Math.cos(phi) * Math.tan(kaabaLat) - Math.sin(phi) * Math.cos(dLon);
  return Math.round(normDeg(radToDeg(Math.atan2(y, x))) * 10) / 10;
}

/**
 * Computes solar ecliptic longitude, declination, equation of time, and sunrise/sunset minutes (Morocco UTC+1).
 */
function computeSolarEphemeris(jd: number, lat: number, lon: number, tzOffsetHours = 1) {
  const n = jd - 2451545.0; // days since J2000.0
  const L = normDeg(280.46 + 0.9856474 * n);
  const g = normDeg(357.528 + 0.9856003 * n);
  const gRad = degToRad(g);
  const lambda = normDeg(L + 1.915 * Math.sin(gRad) + 0.02 * Math.sin(2 * gRad));
  const eps = degToRad(23.439 - 0.0000004 * n);
  const lambdaRad = degToRad(lambda);
  const decl = Math.asin(Math.sin(eps) * Math.sin(lambdaRad));

  // Equation of time in minutes
  const B = degToRad((360 / 365) * ((n % 365.25) - 81));
  const eqTimeMin = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);

  // Solar noon in local minutes
  const solarNoonMin = 720 - 4 * lon - eqTimeMin + tzOffsetHours * 60;

  const hourAngleForAltitude = (altDeg: number): number => {
    const latRad = degToRad(lat);
    const cosH =
      (Math.sin(degToRad(altDeg)) - Math.sin(latRad) * Math.sin(decl)) /
      Math.max(1e-6, Math.cos(latRad) * Math.cos(decl));
    const clamped = Math.max(-0.999, Math.min(0.999, cosH));
    return radToDeg(Math.acos(clamped)) * 4; // minutes
  };

  const halfDayMin = hourAngleForAltitude(-0.833);
  const halfFajrMin = hourAngleForAltitude(-18.0);
  const halfIshaMin = hourAngleForAltitude(-17.0);

  return {
    solarLongitudeDeg: Math.round(lambda * 100) / 100,
    sunriseMin: solarNoonMin - halfDayMin,
    solarNoonMin,
    sunsetMin: solarNoonMin + halfDayMin,
    fajrMin: solarNoonMin - halfFajrMin,
    ishaMin: solarNoonMin + halfIshaMin,
  };
}

/**
 * Computes approximate ecliptic longitude, synodic age, illumination %, and 28 Lunar Mansion index.
 */
function computeLunarEphemeris(jd: number, solarLonDeg: number) {
  const d = jd - 2451545.0;
  // Mean longitude & anomaly of the Moon (Meeus low-precision, accurate to ~0.3°)
  const L0 = normDeg(218.3164477 + 13.17639648 * d);
  const M = normDeg(134.9633964 + 13.06499295 * d);
  const F = normDeg(93.272095 + 13.22935024 * d);
  const D = normDeg(297.8501921 + 12.19074912 * d);

  const lon = normDeg(
    L0 +
      6.289 * Math.sin(degToRad(M)) +
      1.274 * Math.sin(degToRad(2 * D - M)) +
      0.658 * Math.sin(degToRad(2 * D)) -
      0.186 * Math.sin(degToRad(357.529 + 0.9856 * d)) -
      0.114 * Math.sin(degToRad(2 * F)),
  );

  const elongation = normDeg(lon - solarLonDeg);
  const illuminationPct = Math.round(((1 - Math.cos(degToRad(elongation))) / 2) * 100);
  const lunarAgeDays = Math.round(((elongation / 360) * 29.530588) * 10) / 10;

  // 28 Sidereal/Tropical Lunar Mansions (each = 360 / 28 = 12.85714°)
  const mansionIdx = Math.max(1, Math.min(28, Math.floor(lon / (360 / 28)) + 1));

  let phaseAr = 'هلال متزايد';
  let phaseFr = 'Premier croissant';
  if (lunarAgeDays < 1.5 || lunarAgeDays >= 28.2) {
    phaseAr = 'محاق (ولادة الهلال)';
    phaseFr = 'Nouvelle Lune';
  } else if (lunarAgeDays < 6.4) {
    phaseAr = 'هلال متزايد (زيادة النور)';
    phaseFr = 'Croissant ascendant';
  } else if (lunarAgeDays < 8.6) {
    phaseAr = 'تربيع أول';
    phaseFr = 'Premier quartier';
  } else if (lunarAgeDays < 13.5) {
    phaseAr = 'أحدب متزايد';
    phaseFr = 'Gibbeuse croissante';
  } else if (lunarAgeDays < 16.2) {
    phaseAr = 'بدر مكتمل';
    phaseFr = 'Pleine Lune';
  } else if (lunarAgeDays < 21.0) {
    phaseAr = 'أحدب متناقص';
    phaseFr = 'Gibbeuse décroissante';
  } else if (lunarAgeDays < 23.4) {
    phaseAr = 'تربيع أخير';
    phaseFr = 'Dernier quartier';
  } else {
    phaseAr = 'هلال متناقص (آخر الشهر)';
    phaseFr = 'Dernier croissant';
  }

  return {
    lunarLongitudeDeg: Math.round(lon * 100) / 100,
    lunarAgeDays,
    illuminationPct,
    phaseAr,
    phaseFr,
    mansionIdx,
  };
}

/**
 * Computes the complete Astronomical Almanac for any date (`YYYY-MM-DD`), clock time (`HH:MM`),
 * and Moroccan GPS coordinate (`lat`, `lon`).
 */
export function computeAstronomicalAlmanac(params: {
  isoDate: string;
  clockTime: string;
  lat: number;
  lon: number;
  tzOffsetHours?: number;
}): AstronomicalAlmanac {
  const { lat, lon, tzOffsetHours = 1 } = params;
  const dateParts = params.isoDate.split('-').map((s) => Number(s));
  const year = Number.isFinite(dateParts[0]) ? dateParts[0] : 2026;
  const month = Number.isFinite(dateParts[1]) ? Math.max(1, Math.min(12, dateParts[1])) : 1;
  const day = Number.isFinite(dateParts[2]) ? Math.max(1, Math.min(31, dateParts[2])) : 1;

  const timeParts = params.clockTime.split(':').map((s) => Number(s));
  const hour = Number.isFinite(timeParts[0]) ? Math.max(0, Math.min(23, timeParts[0])) : 12;
  const minute = Number.isFinite(timeParts[1]) ? Math.max(0, Math.min(59, timeParts[1])) : 0;
  const localMinutes = hour * 60 + minute;

  const utcHourDecimal = hour + minute / 60 - tzOffsetHours;
  const jd = computeJulianDay(year, month, day, utcHourDecimal);
  const hijri = julianDayToHijri(jd);

  // Exact Gregorian weekday (0 = Sunday .. 6 = Saturday)
  const weekdayNum = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const wdMeta = WEEKDAY_META[weekdayNum] ?? WEEKDAY_META[0];
  const dayRuler = CHALDEAN_ORDER[wdMeta.chaldeanStartIdx];

  const solar = computeSolarEphemeris(jd, lat, lon, tzOffsetHours);
  const lunar = computeLunarEphemeris(jd, solar.solarLongitudeDeg);

  const zodiacIndex = Math.max(1, Math.min(12, Math.floor(solar.solarLongitudeDeg / 30) + 1));
  const zodiac = ZODIAC_12[zodiacIndex - 1] ?? ZODIAC_12[0];
  const mansion = LUNAR_MANSIONS_NAMES[lunar.mansionIdx - 1] ?? LUNAR_MANSIONS_NAMES[0];

  const dayDurationMin = Math.max(180, solar.sunsetMin - solar.sunriseMin);
  const nightDurationMin = Math.max(180, 1440 - dayDurationMin);
  const dayHourMin = dayDurationMin / 12;
  const nightHourMin = nightDurationMin / 12;

  // Last third of the night: Sunset + (2/3) * nightDuration
  const lastThirdStartMin = solar.sunsetMin + (nightDurationMin * 2) / 3;

  const planetaryHours: PlanetaryHourSlot[] = [];
  for (let i = 0; i < 24; i++) {
    const isDay = i < 12;
    const hInPeriod = isDay ? i + 1 : i - 11;
    const startMin = isDay
      ? solar.sunriseMin + i * dayHourMin
      : solar.sunsetMin + (i - 12) * nightHourMin;
    const endMin = startMin + (isDay ? dayHourMin : nightHourMin);
    const planet = CHALDEAN_ORDER[(wdMeta.chaldeanStartIdx + i) % 7];

    // Check if localMinutes falls inside this unequal hour (handling wrap across midnight)
    const normalizedLocal = localMinutes < solar.sunriseMin ? localMinutes + 1440 : localMinutes;
    const isCurrent = normalizedLocal >= startMin && normalizedLocal < endMin;

    planetaryHours.push({
      index: i + 1,
      period: isDay ? 'day' : 'night',
      hourInPeriod: hInPeriod,
      planetKey: planet.key,
      planetAr: planet.ar,
      planetFr: planet.fr,
      planetAbjad: planet.abjad,
      startTime: formatMinutesToHHMM(startMin),
      endTime: formatMinutesToHHMM(endMin),
      isCurrent,
    });
  }

  const activePlanetaryHour =
    planetaryHours.find((h) => h.isCurrent) ?? planetaryHours[0];

  return {
    isoDate: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    clockTime: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    lat,
    lon,
    julianDay: Math.round(jd * 10000) / 10000,
    weekday: wdMeta.id,
    weekdayAr: wdMeta.ar,
    weekdayFr: wdMeta.fr,
    dayRulerAr: dayRuler.ar,
    dayRulerFr: dayRuler.fr,
    hijri,
    solarLongitudeDeg: solar.solarLongitudeDeg,
    zodiacIndex,
    zodiacAr: zodiac.ar,
    zodiacFr: zodiac.fr,
    zodiacElementAr: zodiac.elAr,
    zodiacElementFr: zodiac.elFr,
    lunarLongitudeDeg: lunar.lunarLongitudeDeg,
    lunarAgeDays: lunar.lunarAgeDays,
    lunarIlluminationPct: lunar.illuminationPct,
    lunarPhaseAr: lunar.phaseAr,
    lunarPhaseFr: lunar.phaseFr,
    lunarMansionIndex: lunar.mansionIdx,
    lunarMansionAr: mansion.ar,
    lunarMansionFr: mansion.fr,
    sunriseTime: formatMinutesToHHMM(solar.sunriseMin),
    solarNoonTime: formatMinutesToHHMM(solar.solarNoonMin),
    sunsetTime: formatMinutesToHHMM(solar.sunsetMin),
    fajrApproxTime: formatMinutesToHHMM(solar.fajrMin),
    ishaApproxTime: formatMinutesToHHMM(solar.ishaMin),
    lastThirdNightStart: formatMinutesToHHMM(lastThirdStartMin),
    dayHourMinutes: Math.round(dayHourMin * 10) / 10,
    nightHourMinutes: Math.round(nightHourMin * 10) / 10,
    qiblaAzimuthDeg: computeQiblaAzimuth(lat, lon),
    planetaryHours,
    activePlanetaryHour,
  };
}

/**
 * Pure Multi-Physics Engine for:
 * 1. Strict Matmoura (مطمورة - dry lime/clay underground silo) vs
 *    Jala (جالة / بئر / مطفية - wet cool vertical shaft / cistern) discrimination
 *    using Open-Source multi-satellite physics (Copernicus S2/S1, Landsat TIR,
 *    OpenTopography DEM, ALOS PALSAR-2, Open-Meteo Hydrology).
 * 2. 2–3 m² Precision Footprint Geometry & Thermal + Geophysical + Electromagnetic
 *    Signature Matching (Matmoura ↔ Matmoura, Jala ↔ Jala, Toufri ↔ Toufri).
 */

import type {
  MatmouraVsJalaReport,
  ReferenceMatchClass,
} from '../types/geospatial.ts';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

export interface MatmouraJalaInput {
  ndmi: number;
  ndwi: number;
  ndvi: number;
  clayB11B12: number;
  swir1Nir: number;
  swir2Swir1?: number;
  tpiM: number;
  curvature: number;
  slopeDeg: number;
  thermalDeltaC: number;
  geophysIndex?: number;
  sarDb: number;
  radarVvVhDb: number;
  ferricOxide: number;
  isWetSeasonSoil?: boolean;
  osmKind?: 'well' | 'tree' | 'ruin' | 'building' | 'road' | 'water' | 'none';
  vhrSurfaceClass?: string;
}

/**
 * Separates Matmoura (dry sealed subterranean silo) from Jala (deep wet/cool vertical well/cistern)
 * across 3 independent physical pillars: Thermal, Geophysical, and Electromagnetic/Dielectric.
 */
export function discriminateMatmouraVsJala(input: MatmouraJalaInput): MatmouraVsJalaReport {
  const {
    ndmi,
    ndwi,
    ndvi,
    clayB11B12,
    swir1Nir,
    tpiM,
    curvature,
    slopeDeg,
    thermalDeltaC,
    geophysIndex = 0,
    sarDb,
    radarVvVhDb,
    ferricOxide,
    isWetSeasonSoil = false,
    osmKind = 'none',
    vhrSurfaceClass = 'uncertain',
  } = input;

  // Normalize moisture when Open-Meteo reports recent rain / wet-season surface soil
  const effectiveNdmi = isWetSeasonSoil ? ndmi - 0.06 : ndmi;
  const effectiveNdwi = isWetSeasonSoil ? ndwi - 0.04 : ndwi;

  // --- MATMOURA (مطمورة: تجويف تخزين جاف مغلق بالجير والطين) ---
  let matmouraPts = 12;
  // 1. Dry interior/cap (critical separator from Jala!)
  if (effectiveNdmi <= 0.04 && effectiveNdwi <= -0.02) matmouraPts += 20;
  else if (effectiveNdmi >= 0.1 || effectiveNdwi >= 0.03) matmouraPts -= 28; // Hard wet penalty -> favors Jala

  // 2. Lime-clay seal & dry disturbed backfill (B11/B12 + SWIR1/NIR)
  if (clayB11B12 >= 1.32) matmouraPts += 22;
  else if (clayB11B12 >= 1.2) matmouraPts += 10;
  if (swir1Nir >= 1.04) matmouraPts += 14;

  // 3. Thermal physics: dry cavity shows moderate-to-warm contrast or mild diurnal inertia (NOT deep cold water sink)
  if (thermalDeltaC >= 0.35 && thermalDeltaC <= 2.6) matmouraPts += 16;
  else if (thermalDeltaC > -0.65 && thermalDeltaC < 0.35 && Math.abs(thermalDeltaC) >= 0.25) matmouraPts += 8;
  else if (thermalDeltaC <= -0.85) matmouraPts -= 22; // Cold thermal sink strongly indicates Jala/water!

  // 4. Geophysical micro-depression: shallow-to-moderate settlement (-0.12m..-0.85m), gentle slope
  if (tpiM <= -0.14 && tpiM >= -0.95) matmouraPts += 18;
  else if (tpiM < -1.1) matmouraPts -= 8; // Very deep pit more typical of Jala/well mouth
  if (slopeDeg <= 18) matmouraPts += 6;
  else if (slopeDeg > 24) matmouraPts -= 26;

  // 5. Electromagnetic / SAR dielectric void: dry air cavity increases VV/VH contrast or drops L/C backscatter
  if (radarVvVhDb >= 6.8 || sarDb <= -12.8) matmouraPts += 14;
  if (geophysIndex <= -0.45 && geophysIndex >= -2.4) matmouraPts += 8;
  if (ndvi > 0.48) matmouraPts -= 20;

  // --- JALA / PUITS / CITERNE (جالة / بئر / مطفية: بئر عمودي رطب وبارد) ---
  let jalaPts = 12;
  if (osmKind === 'well' || osmKind === 'water') jalaPts += 44;
  if (vhrSurfaceClass === 'water_or_well_rim') jalaPts += 26;

  // 1. Trapped moisture / water table (critical separator from dry Matmoura!)
  if (effectiveNdmi >= 0.08 || effectiveNdwi >= 0.01) jalaPts += 26;
  else if (effectiveNdmi >= 0.04) jalaPts += 10;
  else if (effectiveNdmi <= -0.02 && effectiveNdwi <= -0.08) jalaPts -= 24; // Bone-dry ground penalizes Jala

  // 2. Thermal physics: strong cool sink (ΔT <= -0.65°C) caused by deep vertical air/water column
  if (thermalDeltaC <= -0.75) jalaPts += 24;
  else if (thermalDeltaC <= -0.45) jalaPts += 12;
  else if (thermalDeltaC >= 0.65) jalaPts -= 20; // Warm dry soil/cap penalizes Jala

  // 3. Geophysical throat: deeper concave depression (TPI <= -0.30, curvature <= -0.35)
  if (tpiM <= -0.32) jalaPts += 20;
  else if (tpiM <= -0.16) jalaPts += 10;
  if (curvature <= -0.35) jalaPts += 16;
  if (slopeDeg > 26 && osmKind !== 'well' && osmKind !== 'water') jalaPts -= 26;

  // 4. Electromagnetic dielectric moisture/rim signature
  if (radarVvVhDb <= 6.3 && effectiveNdmi >= 0.05) jalaPts += 12;
  else if (sarDb >= -9.8 && curvature <= -0.25) jalaPts += 8; // Stone well rim dihedral bounce
  if (ferricOxide >= 1.75 && effectiveNdmi < 0.02) jalaPts -= 8;

  // Mutual exclusion boost when physics decisively separates dry-clay-warm vs wet-cool-deep
  const strictJalaPhysics =
    (effectiveNdmi >= 0.08 && thermalDeltaC <= -0.65) ||
    osmKind === 'well' ||
    vhrSurfaceClass === 'water_or_well_rim';
  const strictMatmouraPhysics =
    effectiveNdmi <= 0.04 &&
    effectiveNdwi <= -0.02 &&
    clayB11B12 >= 1.32 &&
    thermalDeltaC > -0.55 &&
    tpiM <= -0.12 &&
    slopeDeg <= 22;

  if (strictJalaPhysics && !strictMatmouraPhysics) {
    matmouraPts = Math.min(matmouraPts, 38);
  } else if (strictMatmouraPhysics && !strictJalaPhysics) {
    jalaPts = Math.min(jalaPts, 38);
  }

  const matmouraScorePct = Math.round(clamp(matmouraPts, 4, 97));
  const jalaScorePct = Math.round(clamp(jalaPts, 4, 97));
  const separationPct = Math.abs(matmouraScorePct - jalaScorePct);

  let verdict: MatmouraVsJalaReport['verdict'] = 'neither';
  if (matmouraScorePct >= 56 && matmouraScorePct >= jalaScorePct + 10) {
    verdict = 'matmoura';
  } else if (jalaScorePct >= 56 && jalaScorePct >= matmouraScorePct + 10) {
    verdict = 'jala';
  } else if (Math.max(matmouraScorePct, jalaScorePct) >= 54) {
    verdict = 'ambiguous';
  }

  const thermalAxisAr =
    thermalDeltaC <= -0.65
      ? `تبريد عميق (${thermalDeltaC.toFixed(1)}°C) يوافق عمود هواء/ماء جالة`
      : thermalDeltaC >= 0.4
        ? `قصور حراري دافئ (+${thermalDeltaC.toFixed(1)}°C) يوافق غطاء مطمورة جافة`
        : `تباين حراري معتدل (${thermalDeltaC >= 0 ? '+' : ''}${thermalDeltaC.toFixed(1)}°C)`;

  const thermalAxisFr =
    thermalDeltaC <= -0.65
      ? `Puits froid (${thermalDeltaC.toFixed(1)}°C) typique d'une Jala / citerne`
      : thermalDeltaC >= 0.4
        ? `Inertie chaude (+${thermalDeltaC.toFixed(1)}°C) typique d'une Matmoura sèche`
        : `Contraste thermique modéré (${thermalDeltaC >= 0 ? '+' : ''}${thermalDeltaC.toFixed(1)}°C)`;

  const geophysAxisAr =
    tpiM <= -0.32 && curvature <= -0.35
      ? `انخفاض عمودي مقعّر (TPI ${tpiM.toFixed(2)}م · تقعّر ${curvature.toFixed(2)}) يرجّح جالة`
      : tpiM <= -0.14 && clayB11B12 >= 1.32
        ? `هبوط طفيف مع طين/جير (${clayB11B12.toFixed(2)}) يرجّح مطمورة`
        : `تضاريس معتدلة (TPI ${tpiM >= 0 ? '+' : ''}${tpiM.toFixed(2)}م · B11/B12 ${clayB11B12.toFixed(2)})`;

  const geophysAxisFr =
    tpiM <= -0.32 && curvature <= -0.35
      ? `Dépression concave profonde (TPI ${tpiM.toFixed(2)}m, courb. ${curvature.toFixed(2)}) → Jala`
      : tpiM <= -0.14 && clayB11B12 >= 1.32
        ? `Micro-tassement + argile/chaux (${clayB11B12.toFixed(2)}) → Matmoura`
        : `Relief modéré (TPI ${tpiM >= 0 ? '+' : ''}${tpiM.toFixed(2)}m, B11/B12 ${clayB11B12.toFixed(2)})`;

  const emAxisAr =
    radarVvVhDb >= 6.8 && effectiveNdmi <= 0.04
      ? `تباين عازلية كهرومغناطيسي جاف (VV/VH ${radarVvVhDb.toFixed(1)} dB · NDMI ${ndmi.toFixed(2)}) → مطمورة`
      : effectiveNdmi >= 0.08
        ? `توقيع رطوبة/عازلية مائية (NDMI ${ndmi.toFixed(2)} · SAR ${sarDb.toFixed(1)} dB) → جالة`
        : `توقيع كهرومغناطيسي متوسط (VV/VH ${radarVvVhDb.toFixed(1)} dB · Fer ${ferricOxide.toFixed(2)})`;

  const emAxisFr =
    radarVvVhDb >= 6.8 && effectiveNdmi <= 0.04
      ? `Contraste diélectrique EM sec (VV/VH ${radarVvVhDb.toFixed(1)} dB, NDMI ${ndmi.toFixed(2)}) → Matmoura`
      : effectiveNdmi >= 0.08
        ? `Signature diélectrique humide (NDMI ${ndmi.toFixed(2)}, SAR ${sarDb.toFixed(1)} dB) → Jala`
        : `Signature EM modérée (VV/VH ${radarVvVhDb.toFixed(1)} dB, Fer ${ferricOxide.toFixed(2)})`;

  const summaryAr =
    verdict === 'matmoura'
      ? `التمييز الفيزيائي يؤكد مطمورة جافة (${matmouraScorePct}% مقابل ${jalaScorePct}% جالة): غياب الرطوبة + جير/طين مرتفع + قصور حراري وعازلية فراغ جاف.`
      : verdict === 'jala'
        ? `التمييز الفيزيائي يؤكد جالة / بئر (${jalaScorePct}% مقابل ${matmouraScorePct}% مطمورة): رطوبة محبوسة + تبريد حراري + تقعّر فوهة عمودي.`
        : verdict === 'ambiguous'
          ? `منطقة حدّية بين مطمورة (${matmouraScorePct}%) وجالة (${jalaScorePct}%) — استخدم شريحة X-Ray و4D للحسم البصري.`
          : `إشارة ضعيفة لكلٍّ من المطمورة (${matmouraScorePct}%) والجالة (${jalaScorePct}%) — أقرب لأرض طبيعية.`;

  const summaryFr =
    verdict === 'matmoura'
      ? `Discrimination physique confirmée : Matmoura sèche (${matmouraScorePct}% vs ${jalaScorePct}% Jala) — sol sec, chaux/argile élevée et cavité diélectrique.`
      : verdict === 'jala'
        ? `Discrimination physique confirmée : Jala / Puits (${jalaScorePct}% vs ${matmouraScorePct}% Matmoura) — humidité piégée, puits froid et gorge concave.`
        : verdict === 'ambiguous'
          ? `Profil intermédiaire Matmoura (${matmouraScorePct}%) / Jala (${jalaScorePct}%) — contrôlez la coupe X-Ray & 4D.`
          : `Signal faible pour Matmoura (${matmouraScorePct}%) et Jala (${jalaScorePct}%) — terrain proche du naturel.`;

  return {
    verdict,
    matmoura_score_pct: matmouraScorePct,
    jala_score_pct: jalaScorePct,
    separation_pct: separationPct,
    thermal_axis_ar: thermalAxisAr,
    thermal_axis_fr: thermalAxisFr,
    geophys_axis_ar: geophysAxisAr,
    geophys_axis_fr: geophysAxisFr,
    em_axis_ar: emAxisAr,
    em_axis_fr: emAxisFr,
    summary_ar: summaryAr,
    summary_fr: summaryFr,
  };
}

/**
 * Computes an exact WGS84 bounding box for a precision footprint of `areaM2` (2.0 to 3.0 m²,
 * default 2.5 m² = 1.58m × 1.58m) centered strictly on (lat, lon).
 */
export function computePrecisionFootprintBounds(
  lat: number,
  lon: number,
  areaM2 = 2.5,
): { areaM2: number; sideM: number; bounds: [[number, number], [number, number]] } {
  const safeArea = round(clamp(areaM2, 1.0, 4.0), 2);
  const sideM = round(Math.sqrt(safeArea), 2);
  const halfM = sideM / 2;
  const halfLat = halfM / 111_320;
  const cosLat = Math.max(0.15, Math.cos((lat * Math.PI) / 180));
  const halfLon = halfM / (111_320 * cosLat);
  return {
    areaM2: safeArea,
    sideM,
    bounds: [
      [round(lat - halfLat, 7), round(lon - halfLon, 7)],
      [round(lat + halfLat, 7), round(lon + halfLon, 7)],
    ],
  };
}

export interface MultiPhysicsMatchVector {
  // Thermal domain
  zThermal: number;
  zThermalInertia: number;
  // Geophysical domain
  zGeophys: number;
  zTpi: number;
  zClay: number;
  // Electromagnetic / dielectric domain
  zPalsar: number;
  zS1: number;
  zVvVh: number;
  zFerric: number;
  // Optical context
  zSw1: number;
  zSw2: number;
  zNdvi: number;
}

export interface MultiPhysicsMatchScore {
  overallPct: number;
  thermalPct: number;
  geophysicalPct: number;
  electromagneticPct: number;
  spectralPct: number;
  footprintAreaM2: number;
  structureVerdict: 'matmoura' | 'jala' | 'toufri' | 'mixed';
}

function domainRbfSimilarity(diffs: number[], sigmaSq = 2.2): number {
  if (diffs.length === 0) return 50;
  const mse = diffs.reduce((acc, d) => acc + d * d, 0) / diffs.length;
  return round(clamp(Math.exp(-mse / sigmaSq) * 100, 8, 99.4), 1);
}

/**
 * Computes Multi-Physics Signature Matching explicitly across 3 physical pillars:
 * - Thermal (التحليل الحراري: ΔT + القصور الحراري)
 * - Geophysical (التحليل الجيوفيزيائي: DEM Geophys + TPI + طين/جير)
 * - Electromagnetic (التحليل الكهرومغناطيسي: PALSAR-2 L + Sentinel-1 C + VV/VH + أكاسيد حديدية)
 * With strict Matmoura vs Jala vs Toufri gating and 2.0–3.0 m² precision window sizing.
 */
export function scoreMultiPhysicsSignatureMatch(params: {
  candidate: MultiPhysicsMatchVector;
  reference: MultiPhysicsMatchVector;
  matchClass: ReferenceMatchClass;
  candidateDiscrimination: MatmouraVsJalaReport;
  swir2Swir1: number;
  sentinel1Db: number;
  isModernMasked: boolean;
}): MultiPhysicsMatchScore {
  const {
    candidate,
    reference,
    matchClass,
    candidateDiscrimination,
    swir2Swir1,
    sentinel1Db,
    isModernMasked,
  } = params;

  const thermalPct = domainRbfSimilarity(
    [
      candidate.zThermal - reference.zThermal,
      candidate.zThermalInertia - reference.zThermalInertia,
    ],
    2.1,
  );

  const geophysicalPct = domainRbfSimilarity(
    [
      candidate.zGeophys - reference.zGeophys,
      candidate.zTpi - reference.zTpi,
      candidate.zClay - reference.zClay,
    ],
    2.2,
  );

  const electromagneticPct = domainRbfSimilarity(
    [
      candidate.zPalsar - reference.zPalsar,
      candidate.zS1 - reference.zS1,
      candidate.zVvVh - reference.zVvVh,
      candidate.zFerric - reference.zFerric,
    ],
    2.4,
  );

  const spectralPct = domainRbfSimilarity(
    [
      candidate.zSw1 - reference.zSw1,
      candidate.zSw2 - reference.zSw2,
      candidate.zNdvi - reference.zNdvi,
    ],
    2.5,
  );

  // Domain weighting tuned per archaeological structure class
  let wTh = 0.28;
  let wGeo = 0.30;
  let wEm = 0.28;
  let wSp = 0.14;
  let classAffinity = 1.0;

  if (matchClass === 'matmoura') {
    wTh = 0.26;
    wGeo = 0.34;
    wEm = 0.26;
    wSp = 0.14;
    // Strict Matmoura ↔ Matmoura gating: penalize wet/cold Jala signatures heavily!
    if (candidateDiscrimination.verdict === 'matmoura') classAffinity = 1.08;
    else if (candidateDiscrimination.verdict === 'jala') classAffinity = 0.58;
    else if (candidateDiscrimination.matmoura_score_pct >= 50) classAffinity = 1.0;
    else classAffinity = 0.82;
  } else if (matchClass === 'well') {
    // Jala / Puits ↔ Jala / Puits: heavy Thermal + Geophysical throat + EM dielectric moisture
    wTh = 0.32;
    wGeo = 0.32;
    wEm = 0.26;
    wSp = 0.10;
    if (candidateDiscrimination.verdict === 'jala') classAffinity = 1.09;
    else if (candidateDiscrimination.verdict === 'matmoura') classAffinity = 0.58;
    else if (candidateDiscrimination.jala_score_pct >= 50) classAffinity = 1.0;
    else classAffinity = 0.82;
  } else if (matchClass === 'toufri_jalat') {
    wTh = 0.24;
    wGeo = 0.30;
    wEm = 0.34;
    wSp = 0.12;
    classAffinity = swir2Swir1 > 0.78 && sentinel1Db > -13.5 ? 1.07 : 0.84;
  }

  const weighted =
    wTh * thermalPct + wGeo * geophysicalPct + wEm * electromagneticPct + wSp * spectralPct;
  const modernPenalty = isModernMasked ? 0.42 : 1.0;
  const overallPct = round(clamp(weighted * classAffinity * modernPenalty, 0, 99.2), 1);

  // Precision footprint strictly locked to 2.0–3.0 m²:
  // Tighter 2.0–2.4 m² for compact Matmoura/Jala throats, 2.6–3.0 m² for broader chambers/Toufri
  const footprintAreaM2 =
    matchClass === 'well'
      ? 2.2
      : matchClass === 'matmoura'
        ? 2.5
        : matchClass === 'toufri_jalat'
          ? 2.9
          : round(clamp(2.0 + (100 - overallPct) * 0.02, 2.0, 3.0), 1);

  const structureVerdict: MultiPhysicsMatchScore['structureVerdict'] =
    matchClass === 'toufri_jalat'
      ? 'toufri'
      : candidateDiscrimination.verdict === 'matmoura'
        ? 'matmoura'
        : candidateDiscrimination.verdict === 'jala'
          ? 'jala'
          : matchClass === 'matmoura'
            ? 'matmoura'
            : matchClass === 'well'
              ? 'jala'
              : 'mixed';

  return {
    overallPct,
    thermalPct,
    geophysicalPct,
    electromagneticPct,
    spectralPct,
    footprintAreaM2,
    structureVerdict,
  };
}

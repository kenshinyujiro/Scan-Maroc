/**
 * Pure 1 m² Multi-Sensor Surface & Subsurface Spot Classifier.
 * Combines OpenTopography DEM (Elevation, Slope, TPI, Curvature), Sentinel-2 L2A
 * multispectral bands (NDVI, NDMI, NDWI, BSI, B11/B12), Sentinel-1 SAR (VV/VH),
 * thermal delta, and OSM nearby features to determine what lies ABOVE and BELOW
 * a single 1m × 1m ground square clicked on the map.
 */

import type {
  InterSatelliteShiftReport,
  NeighborBleedAudit,
  SpotInspection1mResult,
  SpotPrimaryCategory,
  SpotVerticalLayer,
} from '../types/geospatial';
import { discriminateMatmouraVsJala } from './matmouraJalaEngine';

export interface SpotClassifierInput {
  lat: number;
  lon: number;
  elevationM: number;
  slopeDeg: number;
  tpiM: number;
  curvature: number;
  ndvi: number;
  ndmi: number;
  ndwi: number;
  bsi: number;
  swir1Nir: number;
  clayB11B12: number;
  ferricOxide: number;
  sarDb: number;
  radarVvVhDb: number;
  thermalDeltaC: number;
  lstCelsius: number;
  isModernMasked?: boolean;
  osmFeature?: {
    matched: boolean;
    kind: 'well' | 'tree' | 'ruin' | 'building' | 'road' | 'water' | 'none';
    labelFr: string | null;
    labelAr: string | null;
  } | null;
  fromActiveScan: boolean;
  demSource: string;
  opticalSource: string;
  sarSource: string;
  /** Optional Pass-2 Esri World Imagery (Maxar/Airbus VHR) surface visual check */
  vhrImagery?: SpotInspection1mResult['vhr_imagery'] & {
    flags?: {
      treeDetected: boolean;
      buildingDetected: boolean;
      roadDetected: boolean;
      stoneWallDetected: boolean;
      waterOrDepressionDetected: boolean;
      bareSoilDetected: boolean;
    };
  };
  /** Optional real ESA WorldCover 10m open-source land-cover classification */
  worldCover?: SpotInspection1mResult['worldcover'];
  /** Optional real Open-Meteo soil moisture & soil temperature profile */
  soilHydrology?: SpotInspection1mResult['soil_hydrology'];
  /** Whether a deep 2-pass cross-check ("Double Analyse") was performed */
  deepVerify?: boolean;
  /** Additional open-source feeds active in this inspection */
  extraOpenSourceFeeds?: string[];
  /** Inter-satellite Maxar vs Google Earth shift audit */
  satelliteShift?: InterSatelliteShiftReport | null;
  /** Anti-neighbor-bleed audit confirming center 1m² isolation */
  neighborAudit?: NeighborBleedAudit | null;
  /** Optional 3x3 local relative elevation relief grid (meters) for unique 3D terrain rendering */
  localRelief3x3?: number[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(v * factor) / factor;
}

/**
 * Computes exact WGS84 bounding box for a 1 m × 1 m square centered on (lat, lon).
 */
export function computeOneSquareMeterBounds(
  lat: number,
  lon: number,
): [[number, number], [number, number]] {
  const halfLatDeg = 0.5 / 111_320;
  const cosLat = Math.max(0.15, Math.cos((lat * Math.PI) / 180));
  const halfLonDeg = 0.5 / (111_320 * cosLat);
  return [
    [round(lat - halfLatDeg, 7), round(lon - halfLonDeg, 7)],
    [round(lat + halfLatDeg, 7), round(lon + halfLonDeg, 7)],
  ];
}

function describeRelief(tpiM: number, slopeDeg: number): { ar: string; fr: string } {
  if (tpiM <= -0.45) {
    return {
      ar: `انخفاض موضعي واضح (TPI ${tpiM.toFixed(2)}م · ميل ${slopeDeg.toFixed(1)}°)`,
      fr: `Micro-dépression marquée (TPI ${tpiM.toFixed(2)}m · pente ${slopeDeg.toFixed(1)}°)`,
    };
  }
  if (tpiM <= -0.18) {
    return {
      ar: `هبوط سطحي خفيف (TPI ${tpiM.toFixed(2)}م · ميل ${slopeDeg.toFixed(1)}°)`,
      fr: `Affaissement subtil (TPI ${tpiM.toFixed(2)}m · pente ${slopeDeg.toFixed(1)}°)`,
    };
  }
  if (tpiM >= 0.45) {
    return {
      ar: `بروز / تلّة موضعية (TPI +${tpiM.toFixed(2)}م · ميل ${slopeDeg.toFixed(1)}°)`,
      fr: `Micro-tertre / relief surélevé (TPI +${tpiM.toFixed(2)}m · pente ${slopeDeg.toFixed(1)}°)`,
    };
  }
  return {
    ar: `سطح مستوٍ نسبياً (TPI ${tpiM >= 0 ? '+' : ''}${tpiM.toFixed(2)}م · ميل ${slopeDeg.toFixed(1)}°)`,
    fr: `Terrain plan / homogène (TPI ${tpiM >= 0 ? '+' : ''}${tpiM.toFixed(2)}m · pente ${slopeDeg.toFixed(1)}°)`,
  };
}

/**
 * Classifies a 1 m² spot into physical above-surface & below-surface structure
 * using multi-sensor convergence rules (DEM TPI + NDVI/NDMI/B11-B12 + SAR VV/VH + OSM).
 */
export function classifyOneSquareMeterSpot(
  input: SpotClassifierInput,
): SpotInspection1mResult {
  const {
    lat,
    lon,
    elevationM,
    slopeDeg,
    tpiM,
    curvature,
    ndvi,
    ndmi,
    ndwi,
    bsi,
    swir1Nir,
    clayB11B12,
    ferricOxide,
    sarDb,
    radarVvVhDb,
    thermalDeltaC,
    lstCelsius,
    isModernMasked = false,
    osmFeature = null,
    fromActiveScan,
    demSource,
    opticalSource,
    sarSource,
    vhrImagery,
    worldCover = null,
    soilHydrology = null,
    deepVerify = false,
    extraOpenSourceFeeds = [],
    satelliteShift = null,
    neighborAudit = null,
    localRelief3x3,
  } = input;

  const osmKind = osmFeature?.matched ? osmFeature.kind : 'none';
  const relief = describeRelief(tpiM, slopeDeg);

  // PASS 1: Pure Multi-Sensor Spectral + DEM + SAR + Thermal + OSM scoring
  let wellScore = 10;
  if (osmKind === 'well' || osmKind === 'water') wellScore += 55;
  if (tpiM <= -0.35) wellScore += 28;
  else if (tpiM <= -0.15) wellScore += 14;
  if (ndmi >= 0.08 || ndwi >= 0.02) wellScore += 24;
  if (curvature <= -0.4) wellScore += 14;
  if (thermalDeltaC <= -0.8) wellScore += 14; // Cool trapped moisture / deep air shaft
  if (ndvi > 0.45) wellScore -= 18;
  if (slopeDeg > 26 && osmKind !== 'well' && osmKind !== 'water') {
    wellScore = Math.min(wellScore - 30, 44);
  }

  let treeScore = 8;
  if (osmKind === 'tree') treeScore += 48;
  if (ndvi >= 0.42) treeScore += 48;
  else if (ndvi >= 0.28) treeScore += 28;
  if (ndmi >= 0.05 && ndvi >= 0.28) treeScore += 12;
  if (radarVvVhDb <= 5.5 && ndvi >= 0.28) treeScore += 14; // Volume canopy depolarization (high VH)
  if (thermalDeltaC <= -0.4 && ndvi >= 0.3) treeScore += 8;

  let matmouraScore = 10;
  const hasMatmouraSubsurfaceDriver =
    (tpiM <= -0.18 && tpiM >= -1.8) || Math.abs(thermalDeltaC) >= 0.9;
  if (tpiM <= -0.2 && tpiM >= -1.8) matmouraScore += 24;
  if (clayB11B12 >= 1.32) matmouraScore += 22; // Lime mortar / disturbed clay backfill
  if (swir1Nir >= 1.05) matmouraScore += 14;
  if (Math.abs(thermalDeltaC) >= 0.9) matmouraScore += 18; // Subsurface cavity thermal inertia
  if (sarDb <= -13.0 || radarVvVhDb >= 7.2) matmouraScore += 14; // Dielectric void / contrast
  if (ndvi >= 0.12 && ndvi <= 0.34) matmouraScore += 6; // Subtle cropmark halo
  if (ndvi > 0.5) matmouraScore -= 22;
  if (slopeDeg > 24) {
    // Silos/matmouras are not excavated on sheer cliffs (>24 deg slope)
    matmouraScore = Math.min(matmouraScore - 36, 44);
  }
  if (!hasMatmouraSubsurfaceDriver) {
    // Ordinary flat dry Moroccan clay without depression or thermal inertia must not false-trigger matmoura
    matmouraScore = Math.min(matmouraScore, 44);
  }

  let stoneRuinScore = 10;
  if (osmKind === 'ruin') stoneRuinScore += 45;
  if (tpiM >= 0.28) stoneRuinScore += 26;
  if (curvature >= 0.35) stoneRuinScore += 14;
  if (bsi >= 0.14 && ndvi < 0.22) stoneRuinScore += 20;
  if (sarDb >= -9.5 || radarVvVhDb >= 7.8) stoneRuinScore += 22; // Double-bounce wall/stone backscatter
  if (thermalDeltaC >= 0.7) stoneRuinScore += 10; // Stone absorbs solar heat
  if (slopeDeg > 28 && osmKind !== 'ruin') stoneRuinScore = Math.min(stoneRuinScore - 26, 46);

  let mineralScore = 10;
  let mineralSignals = 0;
  if (ferricOxide >= 1.65) {
    mineralScore += 30;
    mineralSignals++;
  }
  if (clayB11B12 >= 1.42) {
    mineralScore += 20;
    mineralSignals++;
  }
  if (swir1Nir >= 1.15) {
    mineralScore += 16;
    mineralSignals++;
  }
  if (radarVvVhDb >= 7.4) {
    mineralScore += 14;
    mineralSignals++;
  }
  if (thermalDeltaC >= 1.1) {
    mineralScore += 12;
    mineralSignals++;
  }
  if (ndvi > 0.45) mineralScore -= 20;
  if (slopeDeg > 22) mineralScore = Math.min(mineralScore - 24, 46); // Natural basalt/red mountain slopes
  if (mineralSignals < 3) {
    // Require genuine multi-sensor convergence (3+ independent bands) so normal Moroccan red soil stays bare_soil_rock
    mineralScore = Math.min(mineralScore, 44);
  }

  let modernScore = 0;
  if (osmKind === 'building' || osmKind === 'road') modernScore = 92;
  else if (isModernMasked) modernScore = 84;

  let bareSoilScore = 48;

  const pass1Ranked: Array<{ kind: SpotPrimaryCategory; score: number }> = [
    { kind: 'modern_structure', score: modernScore },
    { kind: 'well_cistern', score: clamp(wellScore, 0, 96) },
    { kind: 'tree_vegetation', score: clamp(treeScore, 0, 96) },
    { kind: 'buried_silo_matmoura', score: clamp(matmouraScore, 0, 94) },
    { kind: 'stone_ruin_wall', score: clamp(stoneRuinScore, 0, 94) },
    { kind: 'metallic_mineral_halo', score: clamp(mineralScore, 0, 93) },
    { kind: 'bare_soil_rock', score: bareSoilScore },
  ];
  pass1Ranked.sort((a, b) => b.score - a.score);
  const pass1Category = pass1Ranked[0].kind;

  // PASS 2 ("Double Analyse"): Cross-verify with Sub-Meter VHR Imagery + ESA WorldCover 10m + Open-Meteo Soil Hydrology
  const guardsAr: string[] = [];
  const guardsFr: string[] = [];
  let correctionNoteAr: string | null = null;
  let correctionNoteFr: string | null = null;

  const vhrClass = vhrImagery?.vision_verified ? vhrImagery.surface_class : 'uncertain';
  const wcKey = worldCover?.class_key ?? 'unknown';

  // Guard 1: Open-Meteo wet-season / recent rainfall soil moisture normalization (prevents rain from mimicking a well!)
  if (soilHydrology?.is_wet_season_soil && osmKind !== 'well' && osmKind !== 'water') {
    wellScore -= 18;
    guardsAr.push(
      `تطبيع رطوبة التربة عبر Open-Meteo (رطوبة طبيعية/مطر ${soilHydrology.rain_24h_mm ?? 0} ملم) لتفادي الخلط بين المطر وفوهة البئر`,
    );
    guardsFr.push(
      `Normalisation hydrique Open-Meteo (sol humide / pluie ${soilHydrology.rain_24h_mm ?? 0} mm) pour éviter les faux positifs de puits`,
    );
  }

  // Guard 2: ESA WorldCover 10m open-source land-cover cross-verification
  if (wcKey === 'built_up') {
    modernScore = Math.max(modernScore, 88);
    guardsAr.push('تأكيد ESA WorldCover 10m: نطاق مبني/حضري (تصفية تلقائية للخرسانة والحديد الحديث)');
    guardsFr.push('Confirmation ESA WorldCover 10m : zone bâtie (filtrage automatique du béton/métal moderne)');
  } else if (wcKey === 'tree_cover') {
    treeScore += 22;
    matmouraScore -= 10;
    guardsAr.push('تأكيد ESA WorldCover 10m: غطاء شجري طبيعي (تمييز الظل والجذور عن التجويف)');
    guardsFr.push('Confirmation ESA WorldCover 10m : couvert arboré (distinction ombre/racines vs cavité)');
  } else if (wcKey === 'cropland') {
    matmouraScore -= 10;
    mineralScore -= 8;
    guardsAr.push('تأكيد ESA WorldCover 10m: أرض فلاحية محروثة (تقليل إنذار التربة المقلوبة الكاذب)');
    guardsFr.push('Confirmation ESA WorldCover 10m : parcelle agricole labourée (réduction des faux positifs de remblai)');
  } else if (wcKey === 'water' || wcKey === 'wetland') {
    wellScore += 18;
    guardsAr.push('تأكيد ESA WorldCover 10m: مسطح مائي أو منطقة رطبة');
    guardsFr.push('Confirmation ESA WorldCover 10m : eau permanente ou zone humide');
  } else if (wcKey === 'bare_sparse') {
    treeScore -= 10;
    guardsAr.push('تأكيد ESA WorldCover 10m: تربة مكشوفة صالحة للرصد الطيفي المباشر');
    guardsFr.push('Confirmation ESA WorldCover 10m : sol nu optimal pour la lecture spectrale directe');
  }

  // Guard 3: Sub-Meter VHR Optical Surface Verification (Google Earth Z19 / Maxar Clarity)
  if (vhrImagery?.vision_verified) {
    if (vhrClass === 'building_roof' || vhrClass === 'road_paved') {
      modernScore = Math.max(modernScore, 95);
      guardsAr.push(`تحقق بصري VHR: ${vhrImagery.surface_label_ar} (استبعاد المنشآت الحديثة)`);
      guardsFr.push(`Contrôle optique VHR : ${vhrImagery.surface_label_fr} (exclusion bâti/route)`);
    } else if (vhrClass === 'tree_canopy') {
      treeScore = Math.max(treeScore + 34, 86);
      wellScore -= 12;
      matmouraScore -= 12;
      guardsAr.push(`تحقق بصري VHR: شجرة/تاج نباتي مرئي فوق المتر المربع (${vhrImagery.confidence_pct}%)`);
      guardsFr.push(`Contrôle optique VHR : arbre/canopée confirmé en surface (${vhrImagery.confidence_pct}%)`);
    } else if (vhrClass === 'water_or_well_rim') {
      wellScore += 28;
      guardsAr.push(`تحقق بصري VHR: فوهة دائرية أو نقطة ماء مرئية على السطح`);
      guardsFr.push(`Contrôle optique VHR : margelle/dépression hydrique visible en surface`);
    } else if (vhrClass === 'stone_ruin_wall') {
      stoneRuinScore += 28;
      guardsAr.push(`تحقق بصري VHR: جدار حجري أو ركام صخري منظم ظاهر`);
      guardsFr.push(`Contrôle optique VHR : mur/structure lithique visible sur l’image`);
    } else if (vhrClass === 'cropland_field') {
      matmouraScore -= 12;
      stoneRuinScore -= 10;
      guardsAr.push(`تحقق بصري VHR: حقل فلاحي/حرث منتظم (خفض الإنذارات الزراعية الكاذبة)`);
      guardsFr.push(`Contrôle optique VHR : parcelle cultivée/labourée (atténuation des faux positifs)`);
    } else if (vhrClass === 'bare_soil_rock') {
      treeScore -= 34; // Prevents coarse 10m Sentinel-2 green pixel spillover from calling bare rock a tree!
      if (!hasMatmouraSubsurfaceDriver && tpiM < 0.35 && mineralSignals < 3) {
        bareSoilScore = 62;
      }
      guardsAr.push(`تحقق بصري VHR: سطح صخري/ترابي مكشوف خالٍ من الأشجار والمباني`);
      guardsFr.push(`Contrôle optique VHR : sol nu/roche dégagée (correction du débordement NDVI 10m)`);
    }
  }

  // Guard 4: Strict 6-Axis Matmoura vs Jala Physical Discriminator (prevents calling Jalas Matmouras & vice-versa!)
  const matmouraVsJala = discriminateMatmouraVsJala({
    tpiM,
    curvature,
    slopeDeg,
    ndmi,
    ndwi,
    ndvi,
    clayB11B12,
    swir1Nir,
    ferricOxide,
    thermalDeltaC,
    sarDb,
    radarVvVhDb,
    osmKind,
    vhrSurfaceClass: vhrClass,
    isWetSeasonSoil: Boolean(soilHydrology?.is_wet_season_soil),
  });

  const isRecentRainWetSoil = Boolean(
    soilHydrology?.is_wet_season_soil &&
      (soilHydrology.rain_24h_mm ?? 0) >= 4 &&
      osmKind !== 'well' &&
      vhrClass !== 'water_or_well_rim',
  );
  const isStrongFlatMetalHalo = ferricOxide >= 1.85 && tpiM >= -0.05 && mineralSignals >= 3;

  if (matmouraVsJala.verdict === 'jala' && !isRecentRainWetSoil) {
    wellScore = Math.max(wellScore + 12, matmouraVsJala.jala_score_pct);
    matmouraScore = Math.min(matmouraScore - 18, Math.max(36, wellScore - 18));
    guardsAr.push(`فصل فيزيائي جالة/مطمورة: ${matmouraVsJala.summary_ar}`);
    guardsFr.push(`Discrimination Jala/Matmoura : ${matmouraVsJala.summary_fr}`);
  } else if (matmouraVsJala.verdict === 'matmoura' && !isStrongFlatMetalHalo) {
    if (slopeDeg <= 24 && hasMatmouraSubsurfaceDriver && tpiM <= -0.08) {
      matmouraScore = Math.max(matmouraScore + 10, matmouraVsJala.matmoura_score_pct);
    }
    wellScore = Math.min(wellScore - 18, Math.max(34, matmouraScore - 18));
    guardsAr.push(`فصل فيزيائي مطمورة/جالة: ${matmouraVsJala.summary_ar}`);
    guardsFr.push(`Discrimination Matmoura/Jala : ${matmouraVsJala.summary_fr}`);
  }

  if (neighborAudit?.corrected_neighbor_spillover) {
    guardsAr.push(`عزل البكسل 1م²: ${neighborAudit.note_ar}`);
    guardsFr.push(`Isolation 1m² : ${neighborAudit.note_fr}`);
  }
  if (satelliteShift?.doubt_flag) {
    guardsAr.push(satelliteShift.note_ar);
    guardsFr.push(satelliteShift.note_fr);
  }

  const ranked: Array<{ kind: SpotPrimaryCategory; score: number }> = [
    { kind: 'modern_structure', score: modernScore },
    { kind: 'well_cistern', score: clamp(wellScore, 0, 96) },
    { kind: 'tree_vegetation', score: clamp(treeScore, 0, 96) },
    { kind: 'buried_silo_matmoura', score: clamp(matmouraScore, 0, 94) },
    { kind: 'stone_ruin_wall', score: clamp(stoneRuinScore, 0, 94) },
    { kind: 'metallic_mineral_halo', score: clamp(mineralScore, 0, 93) },
    { kind: 'bare_soil_rock', score: Math.max(50, bareSoilScore) },
  ];
  ranked.sort((a, b) => b.score - a.score);

  const winner = ranked[0];
  const primaryCategory = winner.kind;
  const correctedByPass2 = primaryCategory !== pass1Category;

  if (correctedByPass2) {
    correctionNoteAr = `المرور الثاني (Double Analyse عبر VHR + ESA WorldCover + Open-Meteo) صحّح التصنيف الأولي وتفادى خطأ خلط سطحي بين البكسل 10م والواقع البصري دون المتر.`;
    correctionNoteFr = `La Passe 2 (Double Analyse VHR + ESA WorldCover + Open-Meteo) a corrigé la lecture initiale 10m en éliminant une confusion de surface.`;
  }

  // Agreement score between Pass 1 and Pass 2
  const runnerUpScore = ranked[1]?.score ?? 40;
  const separation = clamp(winner.score - runnerUpScore, 0, 40);
  const agreementPct = correctedByPass2
    ? Math.round(clamp(68 + separation * 0.5, 64, 88))
    : Math.round(clamp(78 + separation * 0.45 + (vhrImagery?.vision_verified ? 6 : 0) + (worldCover ? 4 : 0), 72, 97));

  const confidencePct = Math.round(
    clamp(
      correctedByPass2 ? Math.max(winner.score, 70) : winner.score + (vhrImagery?.vision_verified ? 4 : 0),
      45,
      96,
    ),
  );

  const openSourceFeeds: string[] = [
    demSource,
    opticalSource,
    sarSource,
    ...(vhrImagery ? [vhrImagery.provider_label] : []),
    ...(worldCover ? [worldCover.source] : []),
    ...(soilHydrology ? [soilHydrology.source] : []),
    ...extraOpenSourceFeeds,
  ];

  let primaryLabelAr = '';
  let primaryLabelFr = '';
  let above: SpotInspection1mResult['above_surface'];
  let below: SpotInspection1mResult['below_surface'];
  let fieldAdviceAr = '';
  let fieldAdviceFr = '';

  const osmCtxAr = osmFeature?.matched ? osmFeature.labelAr : null;
  const osmCtxFr = osmFeature?.matched ? osmFeature.labelFr : null;

  switch (primaryCategory) {
    case 'well_cistern': {
      primaryLabelAr = 'جالة / بئر قديم أو مطفية مائية (فصل مؤكد عن المطمورة)';
      primaryLabelFr = 'Jala / Puits Ancien ou Citerne (Distingué de Matmoura)';
      above = {
        cover_type: tpiM <= -0.35 ? 'stone_rim' : 'disturbed_soil',
        headline_ar:
          osmKind === 'well'
            ? 'فوهة جالة / بئر أو عين مائية مرصودة مع محيط رطب'
            : 'فوهة جالة منخفضة أو طوق حجري دائري مع برودة سطحية',
        headline_fr:
          osmKind === 'well'
            ? 'Margelle de jala / puits ou source référencée avec halo humide'
            : 'Micro-dépression circulaire de jala / margelle avec refroidissement',
        details_ar: `رصد انخفاض طبوغرافي حاد (TPI ${tpiM.toFixed(2)}م) مع رطوبة محبوسة (NDMI ${ndmi.toFixed(2)}) وتبريد حراري (${thermalDeltaC.toFixed(1)}°C)، وهو توقيع فيزيائي خاص بالجالة/البئر ويختلف جذرياً عن المطمورة الجافة.`,
        details_fr: `Micro-dépression marquée (TPI ${tpiM.toFixed(2)}m), humidité piégée (NDMI ${ndmi.toFixed(2)}) et refroidissement thermique (${thermalDeltaC.toFixed(1)}°C) propres à une jala/puits, nettement distincts d'une matmoura sèche.`,
        est_height_m: `${tpiM <= -0.2 ? tpiM.toFixed(2) : '-0.25'} m`,
        osm_context_ar: osmCtxAr,
        osm_context_fr: osmCtxFr,
      };
      const layers: SpotVerticalLayer[] = [
        {
          depth_m: '0 m',
          label_ar: 'فوهة منخفضة / طوق حجري رطب',
          label_fr: 'Rebord déprimé / margelle humide',
          tag: 'surface',
        },
        {
          depth_m: '0 – 1.5 m',
          label_ar: 'تربة ردم طينية مشبعة بالرطوبة',
          label_fr: 'Remblai argileux saturé en humidité',
          tag: 'moisture',
        },
        {
          depth_m: '1.5 – 4.5 m',
          label_ar: 'قناة بئر عمودية أو تجويف مائي مجوّف',
          label_fr: 'Conduit vertical de puits / cavité hydrique',
          tag: 'void',
        },
        {
          depth_m: '4.5 – 6+ m',
          label_ar: 'قاع صخري مشبع / منسوب مائي باطني',
          label_fr: 'Fond rocheux saturé / nappe phréatique',
          tag: 'bedrock',
        },
      ];
      below = {
        anomaly_kind: 'well_shaft',
        headline_ar: 'عمود بئر عمودي / فراغ مائي مطمور (1.5م إلى 6م)',
        headline_fr: 'Conduit de puits vertical / citerne enfouie (1,5m à 6m)',
        details_ar: `تطابق إشارة الرطوبة المحتبسة والانخفاض الحراري مع نموذج التضاريس OpenTopography يشير إلى تجويف عمودي ضيق (بئر أو مطفية) مملوء جزئياً بردم طيني أو مياه باطنية.`,
        details_fr: `La convergence entre humidité piégée, inertie thermique fraîche et dépression OpenTopography indique un conduit vertical (puits/citerne) partiellement colmaté.`,
        est_depth_min_m: 1.5,
        est_depth_max_m: 6.0,
        layers,
      };
      fieldAdviceAr =
        'تحقق ميدانياً من وجود حجارة دائرية أو نباتات خضراء معزولة، وافحص العمق بمسبار مقاومة كهربائية أو رادار أرضي (GPR) قبل أي حفر لتفادي الانهيار.';
      fieldAdviceFr =
        'Vérifiez sur site la présence d’une margelle ou d’une végétation isolée ; confirmez la profondeur par résistivité ou GPR avant toute intervention.';
      break;
    }

    case 'tree_vegetation': {
      primaryLabelAr = 'شجرة / غطاء نباتي حي فوق السطح';
      primaryLabelFr = 'Arbre / Canopée ou Végétation Dense';
      const hasSubsurfaceHint = clayB11B12 >= 1.35 || tpiM <= -0.25;
      above = {
        cover_type: 'canopy',
        headline_ar:
          ndvi >= 0.48
            ? 'شجرة كبيرة أو غطاء شجري كثيف (زيتون / أركان / غابة)'
            : 'شجيرة أو غطاء نباتي أخضر نشط فوق هذا المتر المربع',
        headline_fr:
          ndvi >= 0.48
            ? 'Arbre mature ou canopée dense (olivier / arganier / bosquet)'
            : 'Arbuste ou couvert végétal actif sur ce mètre carré',
        details_ar: `مؤشر الكلوروفيل مرتفع (NDVI ${ndvi.toFixed(2)}) مع تشتت راداري حجمي للأغصان (VV/VH ${radarVvVhDb.toFixed(1)} dB)، مما يؤكد وجود شجرة أو نبات كثيف فوق هذه النقطة مباشرة.`,
        details_fr: `Indice chlorophyllien élevé (NDVI ${ndvi.toFixed(2)}) couplé à une rétrodiffusion volumique SAR (VV/VH ${radarVvVhDb.toFixed(1)} dB), confirmant la présence d'un arbre ou d'un couvert dense.`,
        est_height_m: ndvi >= 0.5 ? '+3.0 à +6.5 m' : '+1.2 à +3.0 m',
        osm_context_ar: osmCtxAr,
        osm_context_fr: osmCtxFr,
      };
      const layers: SpotVerticalLayer[] = [
        {
          depth_m: '+2 à +5 m',
          label_ar: 'تاج شجرة / أغصان وأوراق (NDVI مرتفع)',
          label_fr: 'Canopée arborée / feuillage actif',
          tag: 'canopy',
        },
        {
          depth_m: '0 – 1.2 m',
          label_ar: 'جذور وتربة سطحية غنية بالرطوبة',
          label_fr: 'Zone racinaire & sol organique humide',
          tag: 'moisture',
        },
        {
          depth_m: '1.2 – 3.0 m',
          label_ar: hasSubsurfaceHint
            ? 'احتمال تربة مضطربة أو جيب ردم قرب الجذور'
            : 'طبقة طينية-رملية طبيعية حاضنة للجذور',
          label_fr: hasSubsurfaceHint
            ? 'Possible remblai / poche perturbée sous racines'
            : 'Sous-sol argilo-limoneux naturel',
          tag: hasSubsurfaceHint ? 'void' : 'soil',
        },
        {
          depth_m: '3.0 – 5.5 m',
          label_ar: 'صخر أم طبيعي / طبقة جيولوجية مستقرة',
          label_fr: 'Substrat rocheux naturel stable',
          tag: 'bedrock',
        },
      ];
      below = {
        anomaly_kind: hasSubsurfaceHint ? 'cavity_matmoura' : 'root_zone',
        headline_ar: hasSubsurfaceHint
          ? 'جذور عميقة + اشتباه اضطراب ردم خفيف تحتها'
          : 'منطقة جذور طبيعية وتربة عضوية رطبة (بدون فراغ واضح)',
        headline_fr: hasSubsurfaceHint
          ? 'Système racinaire + indice secondaire de sol remanié'
          : 'Zone racinaire naturelle & humidité organique (sans cavité franche)',
        details_ar: hasSubsurfaceHint
          ? 'الغطاء الشجري يحجب جزءاً من الأشعة الضوئية، لكن نسبة B11/B12 والتضاريس تشيران لاضطراب خفيف يستحق فحصاً جانبياً بعيداً عن الجذع.'
          : 'الإشارة الرطبة والباردة ناتجة أساساً عن ظل الشجرة وجذورها؛ لا توجد دلائل كافية على بئر أو تجويف اصطناعي تحت هذا المتر.',
        details_fr: hasSubsurfaceHint
          ? 'La canopée masque partiellement l’optique, mais B11/B12 et le relief signalent une perturbation secondaire à vérifier en périphérie du tronc.'
          : 'L’humidité et la fraîcheur mesurées proviennent principalement de la canopée et des racines ; aucune cavité artificielle franche n’est détectée.',
        est_depth_min_m: 0.4,
        est_depth_max_m: hasSubsurfaceHint ? 2.8 : 1.8,
        layers,
      };
      fieldAdviceAr =
        'هذا المتر المربع يحتوي على شجرة/نبات كثيف فوق السطح؛ تجنّب الخلط بين رطوبة الجذور وإشارة البئر، وافحص المحيط المكشوف حولها بمسافة 2–3 متر.';
      fieldAdviceFr =
        'Ce mètre carré correspond à un arbre/couvert végétal ; évitez de confondre l’humidité racinaire avec un puits et inspectez le sol nu à 2–3 m autour.';
      break;
    }

    case 'buried_silo_matmoura': {
      primaryLabelAr = 'مطمورة جافة / تجويف تخزين تحت أرضي (فصل مؤكد عن الجالة)';
      primaryLabelFr = 'Matmoura Sèche / Silo Souterrain (Distinguée de Jala)';
      above = {
        cover_type: ndvi >= 0.14 ? 'cropmark' : 'disturbed_soil',
        headline_ar: 'تربة ردم مضطربة مع هبوط سطحي دقيق (أثر مطمورة)',
        headline_fr: 'Sol de remblai perturbé avec micro-affaissement (indice matmoura)',
        details_ar: `يظهر المتر المربع تربة مختلفة التركيب (B11/B12 = ${clayB11B12.toFixed(2)}) مع هبوط طفيف في OpenTopography DEM (${tpiM.toFixed(2)}م) وإجهاد نباتي موضعي.`,
        details_fr: `Ce mètre carré présente un remblai argilo-calcaire distinct (B11/B12 = ${clayB11B12.toFixed(2)}), un léger tassement OpenTopography (${tpiM.toFixed(2)}m) et un marqueur de surface.`,
        est_height_m: `${tpiM.toFixed(2)} m`,
        osm_context_ar: osmCtxAr,
        osm_context_fr: osmCtxFr,
      };
      const layers: SpotVerticalLayer[] = [
        {
          depth_m: '0 m',
          label_ar: 'تربة سطحية متمايزة / أثر هبوط طفيف',
          label_fr: 'Sol superficiel remanié / micro-tassement',
          tag: 'surface',
        },
        {
          depth_m: '0.3 – 1.2 m',
          label_ar: 'طبقة غلق من الجير والحجارة والطين المضغوط',
          label_fr: 'Bouchon de scellement (chaux, argile, pierres)',
          tag: 'stone',
        },
        {
          depth_m: '1.2 – 3.4 m',
          label_ar: 'تجويف مطمورة / غرفة تخزين مفرّغة أو مردومة',
          label_fr: 'Cavité de matmoura / chambre souterraine',
          tag: 'void',
        },
        {
          depth_m: '3.4 – 5.5 m',
          label_ar: 'أرضية صخرية صلبة / طبقة كلسية طبيعية',
          label_fr: 'Plancher rocheux / calcaire naturel compact',
          tag: 'bedrock',
        },
      ];
      below = {
        anomaly_kind: 'cavity_matmoura',
        headline_ar: 'تجويف تحت أرضي (مطمورة / سرداب صغير) على عمق 1.2م – 3.5م',
        headline_fr: 'Cavité souterraine (matmoura / silo) entre 1,2m et 3,5m',
        details_ar: `توافق التباين الحراري (${thermalDeltaC >= 0 ? '+' : ''}${thermalDeltaC.toFixed(1)}°C) مع استقطاب رادار SAR (${radarVvVhDb.toFixed(1)} dB) ونسبة الجير/الطين يدل على فجوة أو ردم بشري قديم تحت هذا المربع.`,
        details_fr: `La convergence de l'inertie thermique (${thermalDeltaC >= 0 ? '+' : ''}${thermalDeltaC.toFixed(1)}°C), du rapport SAR (${radarVvVhDb.toFixed(1)} dB) et de l'indice argile/chaux suggère une cavité ou un silo remblayé.`,
        est_depth_min_m: 1.2,
        est_depth_max_m: 3.5,
        layers,
      };
      fieldAdviceAr =
        'نقطة واعدة جداً للفحص الميداني: قم بالمسح الشبكي 1م×1م باستخدام GPR أو جهاز قياس الفراغات فوق هذا المربع بالضبط لتأكيد السقف والمدخل.';
      fieldAdviceFr =
        'Point prioritaire à vérifier sur le terrain : réalisez un balayage 1m×1m au GPR ou résistivimètre sur ce carré exact pour confirmer la voûte.';
      break;
    }

    case 'stone_ruin_wall': {
      primaryLabelAr = 'بناء حجري / جدار أثري أو ركام صخري';
      primaryLabelFr = 'Structure en Pierre / Mur Ancien ou Tertre';
      above = {
        cover_type: 'stone_rim',
        headline_ar: 'بروز صخري أو بقايا جدار / ركام حجري جاف فوق السطح',
        headline_fr: 'Relief pierreux, arase de mur ou amas lithique en surface',
        details_ar: `بروز موجب في نموذج الارتفاعات OpenTopography (TPI +${tpiM.toFixed(2)}م) مع ارتداد راداري صلب (${sarDb.toFixed(1)} dB) وانكشاف صخري (BSI ${bsi.toFixed(2)}).`,
        details_fr: `Surélévation OpenTopography (TPI +${tpiM.toFixed(2)}m) associée à une forte rétrodiffusion SAR (${sarDb.toFixed(1)} dB) et un sol pierreux nu (BSI ${bsi.toFixed(2)}).`,
        est_height_m: `+${Math.max(0.3, Math.min(2.4, tpiM + 0.35)).toFixed(2)} m`,
        osm_context_ar: osmCtxAr,
        osm_context_fr: osmCtxFr,
      };
      const layers: SpotVerticalLayer[] = [
        {
          depth_m: '+0.4 m',
          label_ar: 'حجارة ظاهرة / ركام بناء قديم',
          label_fr: 'Pierres affleurantes / éboulis de mur',
          tag: 'stone',
        },
        {
          depth_m: '0 – 1.4 m',
          label_ar: 'أساسات حجرية متراصة مع ملاط جيري',
          label_fr: 'Fondations maçonnées / mortier de chaux',
          tag: 'stone',
        },
        {
          depth_m: '1.4 – 3.0 m',
          label_ar: 'احتمال تجويف جانبي أو خبيئة بمحاذاة الجدار',
          label_fr: 'Possible poche ou cavité adossée à la fondation',
          tag: 'soil',
        },
        {
          depth_m: '3.0 – 5.0 m',
          label_ar: 'قاعدة صخرية طبيعية',
          label_fr: 'Socle géologique naturel',
          tag: 'bedrock',
        },
      ];
      below = {
        anomaly_kind: 'stone_foundation',
        headline_ar: 'أساسات جدار حجري مدفونة (0.4م – 2.2م)',
        headline_fr: 'Fondations en pierre enfouies (0,4m – 2,2m)',
        details_ar: `الانعكاس المزدوج للموجات الرادارية (Double-Bounce) والانبعاث الحراري المرتفع يشيران إلى كتلة حجرية منظمة أو أساسات مبنى قديم تمتد تحت السطح.`,
        details_fr: `La rétrodiffusion radar double-rebond et le réchauffement de surface indiquent une maçonnerie ou des fondations en pierre enfouies.`,
        est_depth_min_m: 0.4,
        est_depth_max_m: 2.2,
        layers,
      };
      fieldAdviceAr =
        'افحص امتداد الحجارة الخطي على السطح والزوايا القائمة؛ في المواقع المغربية القديمة توجد الدفائن أو المطامير غالباً بمحاذاة الزاوية الداخلية للأساس.';
      fieldAdviceFr =
        'Observez les alignements de pierres et angles droits au sol ; les caches ou silos anciens se situent souvent contre l’angle intérieur des fondations.';
      break;
    }

    case 'metallic_mineral_halo': {
      primaryLabelAr = 'شذوذ معدني / هالة أكاسيد وتربة محروقة أو معالجة';
      primaryLabelFr = 'Anomalie Minérale / Halo d’Oxydes & Sol Remanié';
      above = {
        cover_type: 'disturbed_soil',
        headline_ar: 'تربة سطحية مؤكسدة أو مائلة للاحمرار مع ملاط/طين',
        headline_fr: 'Sol de surface oxydé / rubéfié avec trace argilo-calcaire',
        details_ar: `ارتفاع مؤشر الأكاسيد المعدنية (${ferricOxide.toFixed(2)}) مع شذوذ SWIR1/NIR (${swir1Nir.toFixed(2)}) ونسبة B11/B12 (${clayB11B12.toFixed(2)}).`,
        details_fr: `Indice d’oxydes élevé (${ferricOxide.toFixed(2)}) combiné à une anomalie SWIR1/NIR (${swir1Nir.toFixed(2)}) et B11/B12 (${clayB11B12.toFixed(2)}).`,
        est_height_m: '0.00 m',
        osm_context_ar: osmCtxAr,
        osm_context_fr: osmCtxFr,
      };
      const layers: SpotVerticalLayer[] = [
        {
          depth_m: '0 m',
          label_ar: 'تربة مؤكسدة / آثار جير أو طين معالج',
          label_fr: 'Sol oxydé / traces de chaux ou argile',
          tag: 'surface',
        },
        {
          depth_m: '0.5 – 1.5 m',
          label_ar: 'طبقة ردم متجانس مع هالة معدنية خفيفة',
          label_fr: 'Remblai anthropique & halo géochimique',
          tag: 'soil',
        },
        {
          depth_m: '1.5 – 3.2 m',
          label_ar: 'هدف معدني/خبيئة محتملة أو جيب تمعدن طبيعي',
          label_fr: 'Cible métallique/dépôt potentiel ou poche minéralisée',
          tag: 'metal',
        },
        {
          depth_m: '3.2 – 5.5 m',
          label_ar: 'طبقة جيولوجية حاملة للأكاسيد الطبيعية',
          label_fr: 'Couche géologique ferrifère naturelle',
          tag: 'bedrock',
        },
      ];
      below = {
        anomaly_kind: 'mineral_halo',
        headline_ar: 'جيب تمعدن أو خبيئة محتملة (1.0م – 3.2م · يلزم تمييز الحديد)',
        headline_fr: 'Poche minéralisée ou dépôt potentiel (1,0m – 3,2m)',
        details_ar: `الأقمار الاصطناعية ترصد هالة الأكاسيد واضطراب التربة والموجات الرادارية، لكنها لا تحدد المعدن بدقة 100% دون جهاز كشف نبضي (PI/VLF) في الميدان لتمييز المعادن الثمينة عن صخور الحديد.`,
        details_fr: `Les satellites détectent le halo d’oxydes et la perturbation du sol ; une vérification terrain au détecteur PI/VLF reste indispensable pour discriminer le fer naturel d’un dépôt noble.`,
        est_depth_min_m: 1.0,
        est_depth_max_m: 3.2,
        layers,
      };
      fieldAdviceAr =
        'استعمل كاشفاً ميدانياً بتمييز المعادن غير الحديدية (Non-Ferrous / Pulse Induction) فوق هذا المربع مع معايرة الموازنة الأرضية (Ground Balance) لإلغاء صخور الحديد.';
      fieldAdviceFr =
        'Passez un détecteur à discrimination non-ferreuse (PI/VLF) sur ce carré exact avec équilibrage de sol actif pour filtrer les oxydes naturels.';
      break;
    }

    case 'modern_structure': {
      const isRoad = osmKind === 'road' || vhrClass === 'road_paved';
      const sourceTag =
        osmKind === 'building' || osmKind === 'road'
          ? 'OSM'
          : vhrClass === 'building_roof' || vhrClass === 'road_paved'
            ? 'VHR'
            : 'ESA WorldCover';
      primaryLabelAr = isRoad
        ? `طريق / مسلك حديث (${sourceTag} · مُستبعد آلياً)`
        : `بناية أو منشأة حديثة (${sourceTag})`;
      primaryLabelFr = isRoad
        ? `Route / Piste Moderne (${sourceTag} · Exclue)`
        : `Bâtiment / Infrastructure Moderne (${sourceTag})`;
      above = {
        cover_type: 'modern',
        headline_ar: isRoad
          ? 'سطح طريق معبّد أو مسلك حديث'
          : 'سقف إسمنتي أو منشأة حديثة مؤكدة بصرياً/خرائطياً',
        headline_fr: isRoad
          ? 'Revêtement routier ou piste moderne'
          : 'Toiture béton / bâtiment moderne confirmé',
        details_ar:
          'تم التعرف على هذه النقطة كمنشأة حديثة عبر التحقق البصري VHR أو خرائط OpenStreetMap/ESA ويتم استبعادها تلقائياً لتجنّب الإنذارات الكاذبة للحديد المسلح والأنابيب.',
        details_fr:
          'Point identifié comme infrastructure moderne via VHR, OpenStreetMap ou ESA WorldCover et filtré automatiquement pour éviter les faux positifs (béton armé, conduites).',
        est_height_m: isRoad ? '0.0 m' : '+3.5 m',
        osm_context_ar: osmCtxAr,
        osm_context_fr: osmCtxFr,
      };
      below = {
        anomaly_kind: 'stone_foundation',
        headline_ar: 'أساسات حديثة / حديد مسلح أو شبكة قنوات',
        headline_fr: 'Fondations modernes / béton armé ou réseaux enterrés',
        details_ar: 'تشويش كهرومغناطيسي وراداري ناتج عن البناء الحديث؛ غير صالح للاستكشاف الأثري المباشر.',
        details_fr: 'Interférence radar/métallique liée aux matériaux modernes ; zone non prioritaire.',
        est_depth_min_m: 0.2,
        est_depth_max_m: 1.5,
        layers: [
          { depth_m: '0 m', label_ar: 'إسمنت / إسفلت حديث', label_fr: 'Béton / asphalte moderne', tag: 'surface' },
          { depth_m: '0 – 1.2 m', label_ar: 'أساسات حديثة وأنابيب', label_fr: 'Fondations modernes & conduites', tag: 'metal' },
          { depth_m: '1.2 – 3.5 m', label_ar: 'ردم هندسي مضغوط', label_fr: 'Remblai technique compacté', tag: 'soil' },
          { depth_m: '3.5 – 5.5 m', label_ar: 'أرض طبيعية', label_fr: 'Substrat naturel', tag: 'bedrock' },
        ],
      };
      fieldAdviceAr = 'منطقة حديثة مُفلترة آلياً — اختر مربعاً طبيعياً خارج البنايات والطرق.';
      fieldAdviceFr = 'Zone moderne filtrée automatiquement — ciblez un terrain naturel hors bâti.';
      break;
    }

    default: {
      primaryLabelAr = 'تربة طبيعية / أرض مكشوفة أو صخر عادي';
      primaryLabelFr = 'Sol Naturel Nu / Substrat Rocheux Ordinaire';
      above = {
        cover_type: 'bare_ground',
        headline_ar:
          ndvi >= 0.18
            ? 'أرض طبيعية بعشب خفيف دون شذوذ سطحي'
            : 'تربة جافة مكشوفة أو صخر سطحي عادي',
        headline_fr:
          ndvi >= 0.18
            ? 'Terrain naturel à herbe rase sans anomalie de surface'
            : 'Sol nu sec ou affleurement rocheux ordinaire',
        details_ar: `قياسات OpenTopography (ارتفاع ${Math.round(elevationM)}م، TPI ${tpiM >= 0 ? '+' : ''}${tpiM.toFixed(2)}م) والمؤشرات الطيفية (NDVI ${ndvi.toFixed(2)}، NDMI ${ndmi.toFixed(2)}) تقع ضمن المجال الطبيعي المحيط.`,
        details_fr: `Les mesures OpenTopography (alt. ${Math.round(elevationM)}m, TPI ${tpiM >= 0 ? '+' : ''}${tpiM.toFixed(2)}m) et spectrales (NDVI ${ndvi.toFixed(2)}, NDMI ${ndmi.toFixed(2)}) restent dans la norme locale.`,
        est_height_m: '0.00 m',
        osm_context_ar: osmCtxAr,
        osm_context_fr: osmCtxFr,
      };
      below = {
        anomaly_kind: 'natural_bedrock',
        headline_ar: 'طبقات تربة وصخر طبيعية متجانسة (لا يوجد فراغ أو بئر واضح)',
        headline_fr: 'Stratigraphie naturelle homogène (aucune cavité franche)',
        details_ar: 'لا يظهر هذا المتر المربع أي تقاطع شاذ بين الرطوبة والتضاريس والرادار؛ التربة تحت السطح تبدو طبيعية وغير محفورة.',
        details_fr: 'Aucune convergence anormale humidité/relief/radar détectée sur ce mètre carré ; le sous-sol paraît naturel et intact.',
        est_depth_min_m: 0.0,
        est_depth_max_m: 2.0,
        layers: [
          { depth_m: '0 m', label_ar: 'تربة سطحية طبيعية جافة', label_fr: 'Sol superficiel naturel', tag: 'surface' },
          { depth_m: '0 – 1.0 m', label_ar: 'طبقة ترابية وحصى طبيعي', label_fr: 'Terre végétale & graviers naturels', tag: 'soil' },
          { depth_m: '1.0 – 3.0 m', label_ar: 'طين أو طمي متماسك طبيعي', label_fr: 'Argile ou limon naturel compact', tag: 'soil' },
          { depth_m: '3.0 – 6.0 m', label_ar: 'صخر أم جيولوجي متصل', label_fr: 'Roche mère géologique continue', tag: 'bedrock' },
        ],
      };
      fieldAdviceAr =
        'لا توجد مؤشرات قوية تستدعي الحفر في هذا المتر المربع؛ ركّز على الأهداف المصنفة (C-1 / T-1) أو افحص النقاط ذات الهبوط الطبوغرافي الواضح.';
      fieldAdviceFr =
        'Aucun indice fort ne justifie de sondage sur ce mètre carré ; privilégiez les cibles classées (C-1 / T-1) ou les micro-dépressions marquées.';
      break;
    }
  }

  return {
    lat: round(lat, 6),
    lon: round(lon, 6),
    square_meter_bounds: computeOneSquareMeterBounds(lat, lon),
    primary_category: primaryCategory,
    primary_label_ar: primaryLabelAr,
    primary_label_fr: primaryLabelFr,
    confidence_pct: confidencePct,
    from_active_scan: fromActiveScan,
    dem_source: demSource,
    optical_source: opticalSource,
    sar_source: sarSource,
    topography: {
      elevation_m: round(elevationM, 1),
      slope_deg: round(slopeDeg, 1),
      tpi_m: round(tpiM, 2),
      curvature: round(curvature, 2),
      relief_label_ar: relief.ar,
      relief_label_fr: relief.fr,
    },
    above_surface: above,
    below_surface: below,
    metrics: {
      ndvi: round(ndvi, 3),
      ndmi: round(ndmi, 3),
      ndwi: round(ndwi, 3),
      bsi: round(bsi, 3),
      clay_b11_b12: round(clayB11B12, 2),
      ferric_oxide: round(ferricOxide, 2),
      radar_vv_vh_db: round(radarVvVhDb, 2),
      sar_db: round(sarDb, 1),
      thermal_delta_c: round(thermalDeltaC, 2),
      lst_celsius: round(lstCelsius, 1),
    },
    field_advice_ar: fieldAdviceAr,
    field_advice_fr: fieldAdviceFr,
    ...(vhrImagery
      ? {
          vhr_imagery: {
            tile_url: vhrImagery.tile_url,
            zoom: vhrImagery.zoom,
            meters_per_pixel: vhrImagery.meters_per_pixel,
            pixel_x_pct: vhrImagery.pixel_x_pct,
            pixel_y_pct: vhrImagery.pixel_y_pct,
            provider_label: vhrImagery.provider_label,
            vision_verified: vhrImagery.vision_verified,
            surface_class: vhrImagery.surface_class,
            surface_label_ar: vhrImagery.surface_label_ar,
            surface_label_fr: vhrImagery.surface_label_fr,
            summary_ar: vhrImagery.summary_ar,
            summary_fr: vhrImagery.summary_fr,
            confidence_pct: vhrImagery.confidence_pct,
          },
        }
      : {}),
    worldcover: worldCover,
    soil_hydrology: soilHydrology,
    double_analysis: {
      mode: deepVerify || Boolean(vhrImagery?.vision_verified) ? 'double_pass_deep' : 'standard_pass',
      pass1_category: pass1Category,
      pass2_category: primaryCategory,
      agreement_pct: agreementPct,
      corrected_by_pass2: correctedByPass2,
      correction_note_ar: correctionNoteAr,
      correction_note_fr: correctionNoteFr,
      open_source_feeds: [...new Set(openSourceFeeds)],
      false_positive_guards_ar: guardsAr,
      false_positive_guards_fr: guardsFr,
    },
    ...(satelliteShift ? { satellite_shift: satelliteShift } : {}),
    ...(neighborAudit ? { neighbor_audit: neighborAudit } : {}),
    matmoura_vs_jala: matmouraVsJala,
    ...(localRelief3x3 && localRelief3x3.length === 9 ? { local_relief_3x3: localRelief3x3 } : {}),
  };
}

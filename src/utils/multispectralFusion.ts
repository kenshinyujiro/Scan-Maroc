import type {
  FiveIndicatorConvergence,
  MultiSensorReading,
  MultispectralFusionSummary,
  MultispectralTargetMetrics,
  SiteFieldBrief,
  SoilStratigraphyLayer,
  SubsurfaceMorphology,
} from '../types/geospatial';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 3): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

export interface OpticalBandSample {
  b03: number; // Green (560nm)
  b04: number; // Red (665nm)
  b08: number; // NIR (842nm)
  b11: number; // SWIR1 (1610nm)
  b12: number; // SWIR2 (2190nm)
}

export interface ComputedMultispectralIndices {
  /** Bare Soil & Excavation Disturbance Index: ((SWIR1 + Red) - (NIR + Green)) / ((SWIR1 + Red) + (NIR + Green)) */
  bsi: number;
  /** Normalized Difference Moisture Index: (NIR - SWIR1) / (NIR + SWIR1) */
  ndmi: number;
  /** Soil-Adjusted Vegetation Index (L=0.5): 1.5 * (NIR - Red) / (NIR + Red + 0.5) */
  savi: number;
  /** Normalized Difference Built-up / Stone Masonry Index: (SWIR1 - NIR) / (SWIR1 + NIR) */
  ndbi: number;
}

/**
 * Computes 4 high-precision archaeological multispectral indices directly from Sentinel-2 L2A reflectance bands.
 */
export function computeMultispectralIndices(sample: OpticalBandSample): ComputedMultispectralIndices {
  const g = Math.max(0, sample.b03);
  const r = Math.max(0, sample.b04);
  const nir = Math.max(0, sample.b08);
  const sw1 = Math.max(0, sample.b11);

  const bsiNum = sw1 + r - (nir + g);
  const bsiDen = sw1 + r + nir + g + 1e-5;
  const bsi = clamp(bsiNum / bsiDen, -0.95, 0.95);

  const ndmi = clamp((nir - sw1) / (nir + sw1 + 1e-5), -0.95, 0.95);
  const savi = clamp((1.5 * (nir - r)) / (nir + r + 0.5 + 1e-5), -0.95, 0.95);
  const ndbi = clamp((sw1 - nir) / (sw1 + nir + 1e-5), -0.95, 0.95);

  return { bsi, ndmi, savi, ndbi };
}

/**
 * Computes the Sentinel-1 polarimetric backscatter ratio VV/VH in dB:
 * In logarithmic dB units, 10*log10(VV_lin / VH_lin) = VV_dB - VH_dB.
 * This cancels terrain illumination bias and isolates soil roughness & buried stone structure.
 */
export function computePolarimetricVvVhDb(vvDb: number, vhDb: number): number {
  if (!Number.isFinite(vvDb) || !Number.isFinite(vhDb)) return 6.5;
  return clamp(vvDb - vhDb, -2.0, 18.0);
}

/**
 * Computes the exact pixel-wise median across N multi-year summer grids (e.g. July–August × 3 years),
 * ignoring non-finite or zero/nodata samples where valid observations exist.
 */
export function computePixelwiseMedian(
  grids: Float64Array[],
  fallback?: Float64Array,
): Float64Array {
  if (grids.length === 0) {
    return fallback ? new Float64Array(fallback) : new Float64Array(0);
  }
  const len = grids[0].length;
  const out = new Float64Array(len);
  const vals: number[] = [];

  for (let i = 0; i < len; i++) {
    vals.length = 0;
    for (let g = 0; g < grids.length; g++) {
      const v = grids[g][i];
      if (Number.isFinite(v) && v > 0.0005) {
        vals.push(v);
      }
    }
    if (vals.length === 0) {
      out[i] = fallback ? fallback[i] : 0;
      continue;
    }
    vals.sort((a, b) => a - b);
    const mid = Math.floor(vals.length / 2);
    out[i] = vals.length % 2 === 1 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
  }
  return out;
}

export interface FiveIndicatorInput {
  zNdmi: number;
  zNdvi: number;
  zMineralB11B12: number;
  zVvVh: number;
  zTpi: number;
  tpiM: number;
  vvVhDb: number;
  track: 'cavity' | 'cache' | 'signature';
}

/**
 * High-Precision 5-Indicator Z-Score Convergence Gate:
 * Crosses NDMI (trapped moisture / dry void contrast), NDVI (cropmarks), B11/B12 (mineral/backfill),
 * Sentinel-1 VV/VH ratio (roughness/structure), and DEM GLO-30 TPI (micro-depression).
 * Unlike a rigid single-sign threshold (Z_NDMI > 2.5 alone), uses directional physics so both
 * damp filled matmouras/wells (+NDMI) and hollow dry stone cavities (-NDMI) are accurately detected.
 */
export function computeFiveIndicatorConvergence(
  input: FiveIndicatorInput,
): FiveIndicatorConvergence {
  const { zNdmi, zNdvi, zMineralB11B12, zVvVh, zTpi, tpiM, vvVhDb, track } = input;

  const hitNdmi = Math.abs(zNdmi) >= 1.15;
  const hitNdvi = track === 'cavity' ? zNdvi <= -0.65 || Math.abs(zNdvi) >= 1.2 : Math.abs(zNdvi) >= 0.8;
  const hitMineral = zMineralB11B12 >= 0.75;
  const hitRadar = Math.abs(zVvVh) >= 0.75;
  const hitTpi = track === 'cavity' ? zTpi <= -0.55 || tpiM < -0.12 : Math.abs(zTpi) >= 0.6;

  const indicatorsConverged =
    (hitNdmi ? 1 : 0) +
    (hitNdvi ? 1 : 0) +
    (hitMineral ? 1 : 0) +
    (hitRadar ? 1 : 0) +
    (hitTpi ? 1 : 0);

  const opticalMoistureHit = hitNdmi || hitNdvi || hitMineral;
  const structuralRadarHit = hitRadar || hitTpi;
  const extremeNdmiOrMulti =
    Math.abs(zNdmi) >= 2.2 ||
    (indicatorsConverged >= 3 && opticalMoistureHit && structuralRadarHit);

  const strictHighProbability = indicatorsConverged >= 3 && extremeNdmiOrMulti;

  const rawMagnitude =
    Math.min(3.5, Math.abs(zNdmi)) * 0.24 +
    Math.min(3.0, Math.abs(zNdvi)) * 0.14 +
    Math.min(3.5, Math.max(0, zMineralB11B12)) * 0.22 +
    Math.min(3.5, Math.abs(zVvVh)) * 0.2 +
    Math.min(3.5, Math.abs(zTpi)) * 0.2;

  const convergenceScorePct = round(
    clamp(34 + indicatorsConverged * 9.5 + rawMagnitude * 11, 35, 98.5),
    1,
  );

  const grade: 'A+' | 'A' | 'B' =
    indicatorsConverged >= 4 && strictHighProbability
      ? 'A+'
      : strictHighProbability || indicatorsConverged >= 3
        ? 'A'
        : 'B';

  return {
    z_ndmi: round(zNdmi, 2),
    z_ndvi: round(zNdvi, 2),
    z_mineral_b11_b12: round(zMineralB11B12, 2),
    z_vv_vh: round(zVvVh, 2),
    z_tpi: round(zTpi, 2),
    tpi_m: round(tpiM, 2),
    vv_vh_db: round(vvVhDb, 2),
    indicators_converged: indicatorsConverged,
    strict_high_probability: strictHighProbability,
    convergence_score_pct: convergenceScorePct,
    grade,
  };
}

export interface CrossSpectralFusionInput {
  track: 'cavity' | 'cache';
  zSavi: number;
  zBsi: number;
  zNdmi: number;
  zClay: number;
  zFerric: number;
  zPalsar: number;
  zS1: number;
  zThermal: number;
  zGeophys: number;
}

export interface CrossSpectralCoherenceResult {
  domainsAgreeing: number; // 0..6 independent physical domains
  coherencePct: number; // 0..100
  fusionMultiplier: number; // 0.82..1.16 precision boost/suppression factor
}

/**
 * Evaluates cross-domain consensus across 6 physically distinct remote-sensing domains:
 * 1. VNIR Cropmark (SAVI)
 * 2. SWIR Soil/Mortar Disturbance (BSI + Clay/Carbonate)
 * 3. Subsurface Capillary Moisture Contrast (NDMI)
 * 4. Deep + Shallow Radar Backscatter (ALOS PALSAR-2 L-Band + Sentinel-1 C-Band)
 * 5. Thermal Inertia & Ferric Mineralization (Landsat TIRS/OLI)
 * 6. Micro-Topography (DEM Curvature/TPI)
 */
export function evaluateCrossSpectralCoherence(
  input: CrossSpectralFusionInput,
): CrossSpectralCoherenceResult {
  const { track, zSavi, zBsi, zNdmi, zClay, zFerric, zPalsar, zS1, zThermal, zGeophys } = input;

  let agreeing = 0;

  if (track === 'cavity') {
    // 1. Cropmark stress (negative SAVI over buried roof/void or strong contrast)
    if (zSavi < -0.45 || Math.abs(zSavi) > 1.1) agreeing += 1;
    // 2. Excavated/disturbed soil or lime mortar backfill
    if (zBsi > 0.45 || zClay > 0.55) agreeing += 1;
    // 3. Moisture contrast (dry air pocket or damp trapped backfill)
    if (Math.abs(zNdmi) > 0.5) agreeing += 1;
    // 4. Radar void attenuation (negative backscatter in L-band or C-band)
    if (zPalsar < -0.4 || zS1 < -0.4) agreeing += 1;
    // 5. Thermal inertia anomaly (cool/buffered subsurface void)
    if (zThermal < -0.45) agreeing += 1;
    // 6. Local concave depression / settling
    if (zGeophys < -0.45) agreeing += 1;
  } else {
    // Cache / high-density metallic or mineralized deposit
    if (Math.abs(zSavi) > 0.4) agreeing += 1;
    if (zBsi > 0.4 || zClay > 0.45) agreeing += 1;
    if (Math.abs(zNdmi) > 0.4) agreeing += 1;
    if (zPalsar > 0.45 || zS1 > 0.45) agreeing += 1;
    if (zFerric > 0.5 || zThermal > 0.45) agreeing += 1;
    if (Math.abs(zGeophys) > 0.4) agreeing += 1;
  }

  const coherencePct = round(clamp(28 + (agreeing / 6) * 70, 28, 98), 1);
  // Single-domain noise gets attenuated (0.82–0.90), while 4–6 domain convergence gets boosted (1.04–1.16)
  const fusionMultiplier =
    agreeing >= 5
      ? 1.15
      : agreeing === 4
        ? 1.07
        : agreeing === 3
          ? 1.0
          : agreeing === 2
            ? 0.91
            : 0.82;

  return {
    domainsAgreeing: agreeing,
    coherencePct,
    fusionMultiplier,
  };
}

export function buildSceneMultispectralSummary(params: {
  bsiMean: number;
  ndmiMean: number;
  saviMean: number;
  clayMean: number;
  ferricMean: number;
  vvVhMeanDb?: number;
  avgCoherencePct: number;
  noiseSuppressionGainPct: number;
  liveSatellitesCount: number;
  summerBaselineLive?: boolean;
  summerBaselineYears?: number[];
  summerCloudMaxPct?: number;
  strictConvergentTargets?: number;
}): MultispectralFusionSummary {
  const {
    bsiMean,
    ndmiMean,
    saviMean,
    clayMean,
    ferricMean,
    vvVhMeanDb,
    avgCoherencePct,
    noiseSuppressionGainPct,
    liveSatellitesCount,
    summerBaselineLive,
    summerBaselineYears,
    summerCloudMaxPct,
    strictConvergentTargets,
  } = params;

  let soilAr = 'تربة كلسية-طينية متوازنة مناسبة للمسح الطيفي';
  let soilFr = 'Sol calcaire-argileux équilibré favorable à la télédétection';
  if (ferricMean > 1.72) {
    soilAr = 'تربة غنية بأكاسيد الحديد/البازلت (يتطلب ضبط IAR والموازنة الأرضية)';
    soilFr = 'Sol riche en oxydes ferriques/basalte (calibrage IAR & sol requis)';
  } else if (clayMean > 1.48 && bsiMean > 0.08) {
    soilAr = 'تربة مضطربة غنية بالجير والملاط الأثري (بصمة ردم عالية)';
    soilFr = 'Sol remanié riche en chaux/mortier anthropique (forte signature remblai)';
  } else if (ndmiMean > 0.12) {
    soilAr = 'رطوبة تحت-سطحية ملحوظة (تباين حراري وكهربائي واضح فجراً)';
    soilFr = 'Humidité sub-superficielle notable (contraste thermique optimal à l’aube)';
  } else if (bsiMean > 0.14) {
    soilAr = 'سطح جاف مكشوف عالي النفاذية لرادار موجة L و SWIR';
    soilFr = 'Sol nu sec à forte pénétration L-Band & SWIR';
  }

  // 5 S2 bands (B03,B04,B08,B11,B12) + 2 S1 polarizations + 2 PALSAR + 2 Landsat (TIRS+OLI) + DEM = 12 channels max
  const bandsFusedCount = Math.min(12, Math.max(6, 5 + liveSatellitesCount * 1 + 2));

  return {
    bands_fused_count: bandsFusedCount,
    spectral_coherence_pct: round(clamp(avgCoherencePct, 45, 97.5), 1),
    bsi_mean: round(bsiMean, 3),
    ndmi_mean: round(ndmiMean, 3),
    savi_mean: round(saviMean, 3),
    clay_mean: round(clayMean, 3),
    ferric_mean: round(ferricMean, 3),
    vv_vh_mean_db: typeof vvVhMeanDb === 'number' ? round(vvVhMeanDb, 2) : undefined,
    noise_suppression_gain_pct: round(clamp(noiseSuppressionGainPct, 4, 42), 1),
    summer_baseline_live: summerBaselineLive,
    summer_baseline_years: summerBaselineYears,
    summer_cloud_max_pct: summerCloudMaxPct,
    strict_convergent_targets: strictConvergentTargets,
    dominant_soil_signature_ar: soilAr,
    dominant_soil_signature_fr: soilFr,
  };
}

export function buildDetailedFieldAnalysis(params: {
  baseBrief: SiteFieldBrief;
  sensors: MultiSensorReading;
  track: 'cavity' | 'cache' | 'signature';
  morphology?: SubsurfaceMorphology;
  coherence: CrossSpectralCoherenceResult;
  convergence5?: FiveIndicatorConvergence;
}): SiteFieldBrief {
  const { baseBrief, sensors, track, morphology, coherence, convergence5 } = params;

  const bsi = sensors.bsi ?? clamp((sensors.swir1_nir - 0.95) * 0.45, -0.6, 0.7);
  const ndmi = sensors.ndmi ?? clamp((1.0 - sensors.swir1_nir) * 0.42, -0.6, 0.6);
  const savi = sensors.savi ?? clamp(sensors.ndvi * 0.85, -0.5, 0.8);
  const ndbi = sensors.ndbi ?? round(-ndmi, 3);
  const clay = sensors.clay_carbonate ?? 1.25;
  const ferric = sensors.ferric_oxide ?? 1.35;

  const depthMin = morphology?.est_depth_min_m ?? (track === 'cavity' ? 1.4 : 1.0);
  const depthMax = morphology?.est_depth_max_m ?? (track === 'cavity' ? 3.2 : 2.6);
  const midDepth = round((depthMin + depthMax) / 2, 1);

  const mineralizationLevel: 'low' | 'moderate' | 'high' =
    ferric > 1.75 || sensors.palsar_db > -6.8
      ? 'high'
      : ferric > 1.4 || clay > 1.5
        ? 'moderate'
        : 'low';

  const mineralizationLabelAr =
    mineralizationLevel === 'high'
      ? 'تمعدن مرتفع (أكاسيد حديد/صخر بركاني)'
      : mineralizationLevel === 'moderate'
        ? 'تمعدن متوسط (جير/طين ممزوج بالردم)'
        : 'تمعدن منخفض (تربة كلسية صافية)';

  const mineralizationLabelFr =
    mineralizationLevel === 'high'
      ? 'Minéralisation élevée (oxydes ferriques / basalte)'
      : mineralizationLevel === 'moderate'
        ? 'Minéralisation modérée (chaux / argile remaniée)'
        : 'Minéralisation faible (substrat calcaire propre)';

  // Build 3-layer subsurface stratigraphy profile tailored to multispectral + radar readings
  const layer1Max = round(clamp(depthMin * 0.38, 0.25, 0.6), 2);
  const layer2Max = round(clamp(depthMin, layer1Max + 0.35, 1.8), 2);
  const layer3Max = round(Math.max(depthMax, layer2Max + 0.8), 2);

  const soilLayers: SoilStratigraphyLayer[] = [
    {
      depth_range_m: `0.0–${layer1Max} m`,
      material_ar:
        bsi > 0.1
          ? 'طبقة سطحية مفككة ومضطربة (ردم قديم وحصى سطحي)'
          : sensors.ndvi > 0.32
            ? 'تربة دبالية سطحية مع جذور نباتية وعلامات محصول (SAVI)'
            : 'قشرة سطحية جافة كلسية-رملية',
      material_fr:
        bsi > 0.1
          ? 'Couche superficielle remaniée (remblai ancien & cailloutis)'
          : sensors.ndvi > 0.32
            ? 'Terre végétale active avec anomalies de croissance (SAVI)'
            : 'Croûte superficielle sèche calcaro-sableuse',
      density_tag: bsi > 0.1 ? 'low' : 'medium',
    },
    {
      depth_range_m: `${layer1Max}–${layer2Max} m`,
      material_ar:
        clay > 1.45
          ? 'طبقة ردم مضغوطة غنية بالجير والملاط والطين (مؤشر طيفي SWIR مرتفع)'
          : ferric > 1.65
            ? 'تربة حمراء ممعدنة بأكاسيد الحديد وطمي متماسك'
            : 'تشكيل طيني-كلسي انتقالي مع تفاوت رطوبة (NDMI)',
      material_fr:
        clay > 1.45
          ? 'Remblai compacté riche en chaux, mortier et argiles (SWIR élevé)'
          : ferric > 1.65
            ? 'Terre rubéfiée minéralisée aux oxydes de fer et limons'
            : 'Horizon argilo-calcaire de transition à contraste hydrique (NDMI)',
      density_tag: clay > 1.45 ? 'high' : 'medium',
    },
    {
      depth_range_m: `${layer2Max}–${layer3Max} m`,
      material_ar:
        track === 'cavity'
          ? `نطاق التجويف / السقف الحجري المستهدف (توهين راداري ${sensors.palsar_db.toFixed(1)} dB)`
          : `نواة الشذوذ الكثيف / الكتلة المدفونة (انعكاس راداري ${sensors.palsar_db.toFixed(1)} dB)`,
      material_fr:
        track === 'cavity'
          ? `Zone de cavité / voûte ciblée (atténuation radar ${sensors.palsar_db.toFixed(1)} dB)`
          : `Noyau dense / anomalie enfouie (réflexion radar ${sensors.palsar_db.toFixed(1)} dB)`,
      density_tag: track === 'cavity' ? 'void' : 'high',
    },
  ];

  // Optimal field timing based on thermal delta & moisture
  const bestScanWindowAr =
    Math.abs(sensors.thermal_delta_c) > 0.8 || ndmi > 0.05
      ? 'الصباح الباكر (06:30 – 09:30) بعد ندى الفجر أو بعد 48 ساعة من المطر الخفيف لإبراز التباين الحراري والرطوبي.'
      : 'الفترة الجافة الصباحية (08:00 – 11:30) قبل اشتداد الحرارة لتفادي انجراف موازنة الأجهزة.';
  const bestScanWindowFr =
    Math.abs(sensors.thermal_delta_c) > 0.8 || ndmi > 0.05
      ? 'Tôt le matin (06h30–09h30) après la rosée ou 48h après pluie légère pour maximiser le contraste thermique/hydrique.'
      : 'Matinée sèche (08h00–11h30) avant le pic thermique pour stabiliser l’équilibrage sol des appareils.';

  // Target-tuned XP Xtrem Hunter quick preset
  const xtremSens = mineralizationLevel === 'high' ? 80 : mineralizationLevel === 'moderate' ? 88 : 93;
  const xtremReact = mineralizationLevel === 'high' ? '2.5' : '2.0';
  const xtremIar = mineralizationLevel === 'high' ? '4' : mineralizationLevel === 'moderate' ? '3' : '2';
  const xtremQuickPresetAr = `XP Xtrem Hunter: Sens ${xtremSens} · React ${xtremReact} · IAR ${xtremIar} · Autotune 7 · حمل ثابت ${mineralizationLevel === 'high' ? '35' : '28'} سم (عمق متوقع ~${midDepth} م)`;
  const xtremQuickPresetFr = `XP Xtrem Hunter : Sens ${xtremSens} · React ${xtremReact} · IAR ${xtremIar} · Autotune 7 · Hauteur ${mineralizationLevel === 'high' ? '35' : '28'} cm (prof. ~${midDepth} m)`;

  const falsePositiveRiskAr =
    mineralizationLevel === 'high'
      ? 'تنبيه مهم: التربة غنية بأكاسيد الحديد؛ تأكد من اختبار رفع الجهاز +40 سم والمسح المتقاطع X/Y لتفادي الصخور الممعدنة.'
      : sensors.ndwi > 0.05
        ? 'تنبيه رطوبة: وجود احتباس مائي موضعي قد يعطي صدى مشابهاً للفراغ — قارن بجوار الهدف بـ 4 أمتار.'
        : 'خطر تشويش منخفض: تحقق فقط من خلو أول 40 سم من قطع حديد سطحية باستعمال قرص DEUS II العادي أولاً.';

  const falsePositiveRiskFr =
    mineralizationLevel === 'high'
      ? 'Alerte minéralisation : sol riche en oxydes ferriques ; validez par test de levée +40 cm et balayage croisé X/Y.'
      : sensors.ndwi > 0.05
        ? 'Alerte humidité : poche humide locale pouvant imiter une cavité — comparez avec un point témoin à 4 m.'
        : 'Risque faible : vérifiez les 40 premiers cm au disque DEUS II standard pour écarter tout ferreux de surface.';

  const verificationStepsAr = [
    `1. الفحص البصري السطحي: راقب تغيّر لون التربة (${bsi > 0.08 ? 'ردم مائل للرمادي/الجيري' : 'اختلاف كثافة الأعشاب SAVI'}) وأي هبوط دائري أو حجارة مصفوفة.`,
    `2. تحديد الحدود بالأسياخ النحاسية: امشِ من مسافة 6 أمتار نحو المركز من 4 جهات لرسم حدود ${track === 'cavity' ? 'الفراغ وتحديد نقطة المدخل' : 'الكتلة المركزة'} بأوتاد خشبية.`,
    `3. الفحص بـ XP Xtrem Hunter: اضبط Sens ${xtremSens} و IAR ${xtremIar} وامسح شبكة 1×1 متر بالاتجاهين (شمال-جنوب ثم شرق-غرب) مع اختبار الرفع +40 سم.`,
    `4. التأكيد الختامي: طابق قمة الإشارة مع إحداثيات الشبكة المترية (1م²) قبل أي إجراء ميداني إضافي.`,
  ];

  const verificationStepsFr = [
    `1. Inspection visuelle : repérez les indices de surface (${bsi > 0.08 ? 'remblai chaulé / terre perturbée' : 'anomalie végétale SAVI'}), micro-tassements ou pierres taillées.`,
    `2. Délimitation terrain : tracez un périmètre de 6 m depuis les 4 points cardinaux pour matérialiser les bords de ${track === 'cavity' ? 'la cavité et son accès' : 'l’anomalie dense'}.`,
    `3. Contrôle XP Xtrem Hunter : réglez Sens ${xtremSens} / IAR ${xtremIar}, balayez en grille croisée X/Y (1×1 m) et appliquez le test de levée +40 cm.`,
    `4. Validation finale : vérifiez la superposition exacte du pic sur la grille métrique 1 m² avant toute confirmation.`,
  ];

  const metrics: MultispectralTargetMetrics = {
    bsi: round(bsi, 3),
    ndmi: round(ndmi, 3),
    savi: round(savi, 3),
    ndbi: round(ndbi, 3),
    clay_carbonate: round(clay, 3),
    ferric_oxide: round(ferric, 3),
    domains_agreeing: coherence.domainsAgreeing,
    spectral_coherence_pct: coherence.coherencePct,
    convergence_5: convergence5,
  };

  return {
    ...baseBrief,
    mineralization_level: mineralizationLevel,
    mineralization_label_ar: mineralizationLabelAr,
    mineralization_label_fr: mineralizationLabelFr,
    best_scan_window_ar: bestScanWindowAr,
    best_scan_window_fr: bestScanWindowFr,
    xtrem_quick_preset_ar: xtremQuickPresetAr,
    xtrem_quick_preset_fr: xtremQuickPresetFr,
    false_positive_risk_ar: falsePositiveRiskAr,
    false_positive_risk_fr: falsePositiveRiskFr,
    multispectral_metrics: metrics,
    soil_layers: soilLayers,
    verification_steps_ar: verificationStepsAr,
    verification_steps_fr: verificationStepsFr,
  };
}

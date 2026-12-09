/**
 * Pure Volumetric 3D, X-Ray Tomographic Slicing, Top/Middle/Bottom (فوق · وسط · تحت),
 * and 5-Sensor Multi-Analyse Engine for 1 m² Spot Inspections.
 */

import type { SpotInspection1mResult } from '../types/geospatial.ts';

export type SpotDepthLevelId = 'top' | 'middle' | 'bottom';

export interface SpotThreeLevelBand {
  id: SpotDepthLevelId;
  depthRangeLabel: string;
  titleAr: string;
  titleFr: string;
  headlineAr: string;
  headlineFr: string;
  detailsAr: string;
  detailsFr: string;
  densityIndexPct: number; // 0..100 (low = air void, high = dense stone/metal)
  moistureIndexPct: number; // 0..100
  conductivityIndexPct: number; // 0..100
  statusTone: 'void' | 'metal' | 'water' | 'stone' | 'canopy' | 'neutral';
  badgeAr: string;
  badgeFr: string;
}

export interface MultiAnalyseChannel {
  id: 'dem_topo' | 'optical_s2' | 'radar_sar' | 'thermal_lst' | 'mineral_metal';
  labelAr: string;
  labelFr: string;
  scorePct: number;
  rawReading: string;
  verdictAr: string;
  verdictFr: string;
  anomalyDetected: boolean;
}

export interface SpotVolumetricAnalysis {
  levels: [SpotThreeLevelBand, SpotThreeLevelBand, SpotThreeLevelBand];
  multiAnalyse: {
    channels: MultiAnalyseChannel[];
    convergedCount: number;
    overallScorePct: number;
    verdictAr: string;
    verdictFr: string;
  };
  recommendedSliceDepthM: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Builds the 3 explicit vertical levels:
 *   1. Top / Dessus / فوق السطح (0 m -> +6 m)
 *   2. Middle / Milieu / الوسط (-0.5 m -> -3.2 m)
 *   3. Bottom / Dessous / تحت (-3.2 m -> -8.0 m)
 * plus the 5-sensor Multi-Analyse diagnostic matrix.
 */
export function buildSpotVolumetricAnalysis(
  spot: SpotInspection1mResult,
): SpotVolumetricAnalysis {
  const { metrics, topography, primary_category: cat, above_surface: above, below_surface: below } = spot;

  const moisturePct = Math.round(clamp((metrics.ndmi + 0.35) * 115, 6, 98));
  const ferricPct = Math.round(clamp((metrics.ferric_oxide - 0.6) * 42, 8, 96));
  const clayPct = Math.round(clamp((metrics.clay_b11_b12 - 0.85) * 95, 10, 96));
  const sarContrastPct = Math.round(clamp((metrics.radar_vv_vh_db - 2.5) * 12, 10, 96));

  // Level 1: TOP (فوق السطح / Dessus)
  const topTone: SpotThreeLevelBand['statusTone'] =
    cat === 'tree_vegetation'
      ? 'canopy'
      : cat === 'well_cistern'
        ? 'water'
        : cat === 'stone_ruin_wall' || cat === 'modern_structure'
          ? 'stone'
          : cat === 'metallic_mineral_halo'
            ? 'metal'
            : 'neutral';

  const topBand: SpotThreeLevelBand = {
    id: 'top',
    depthRangeLabel: '0.0 m → +6.0 m',
    titleAr: 'فوق السطح (المستوى العلوي)',
    titleFr: 'Dessus / Surface (0 m)',
    headlineAr: above.headline_ar,
    headlineFr: above.headline_fr,
    detailsAr: above.details_ar,
    detailsFr: above.details_fr,
    densityIndexPct:
      cat === 'stone_ruin_wall' || cat === 'modern_structure'
        ? 82
        : cat === 'tree_vegetation'
          ? 34
          : 54,
    moistureIndexPct: moisturePct,
    conductivityIndexPct: Math.round(clamp(22 + metrics.ndvi * 35 + moisturePct * 0.25, 10, 88)),
    statusTone: topTone,
    badgeAr:
      cat === 'tree_vegetation'
        ? 'غطاء شجري / نباتي'
        : cat === 'well_cistern'
          ? 'فوهة منخفضة / رطبة'
          : cat === 'stone_ruin_wall'
            ? 'حجارة / بروز سطحي'
            : cat === 'modern_structure'
              ? 'منشأة حديثة'
              : 'سطح تربة / هبوط',
    badgeFr:
      cat === 'tree_vegetation'
        ? 'Canopée / Arbre'
        : cat === 'well_cistern'
          ? 'Margelle / Dépression'
          : cat === 'stone_ruin_wall'
            ? 'Pierres / Mur surface'
            : cat === 'modern_structure'
              ? 'Bâti moderne'
              : 'Sol / Micro-relief',
  };

  // Level 2: MIDDLE (الوسط / Milieu -0.5m à -3.2m)
  const midLayer = below.layers[1] ?? below.layers[0];
  const midLayer2 = below.layers[2] ?? midLayer;
  let midTone: SpotThreeLevelBand['statusTone'] = 'neutral';
  let midDensity = 58;
  let midCond = 42;
  let midBadgeAr = 'طبقة ردم / تربة وسطى';
  let midBadgeFr = 'Couche médiane';

  if (cat === 'buried_silo_matmoura') {
    midTone = 'void';
    midDensity = 18; // Hollow air cavity = low density!
    midCond = 64;
    midBadgeAr = 'فراغ / سقف مطمورة';
    midBadgeFr = 'Cavité / Voûte Matmoura';
  } else if (cat === 'well_cistern') {
    midTone = 'water';
    midDensity = 24;
    midCond = 78;
    midBadgeAr = 'قناة بئر / ردم رطب';
    midBadgeFr = 'Conduit de puits / Humide';
  } else if (cat === 'metallic_mineral_halo') {
    midTone = 'metal';
    midDensity = 86;
    midCond = Math.round(clamp(68 + ferricPct * 0.28, 65, 97));
    midBadgeAr = 'هالة معدنية / هدف محتمل';
    midBadgeFr = 'Halo minéral / Cible';
  } else if (cat === 'stone_ruin_wall') {
    midTone = 'stone';
    midDensity = 84;
    midCond = 48;
    midBadgeAr = 'أساسات حجرية وجير';
    midBadgeFr = 'Fondations pierre & chaux';
  } else if (cat === 'tree_vegetation') {
    midTone = 'canopy';
    midDensity = 46;
    midCond = 52;
    midBadgeAr = 'جذور وتربة عضوية';
    midBadgeFr = 'Zone racinaire active';
  }

  const middleBand: SpotThreeLevelBand = {
    id: 'middle',
    depthRangeLabel: '-0.5 m → -3.2 m',
    titleAr: 'الوسط (الطبقة الباطنية المتوسطة)',
    titleFr: 'Milieu / Sous-sol intermédiaire',
    headlineAr: midLayer2 ? `${midLayer.label_ar} ← ${midLayer2.label_ar}` : below.headline_ar,
    headlineFr: midLayer2 ? `${midLayer.label_fr} → ${midLayer2.label_fr}` : below.headline_fr,
    detailsAr: below.details_ar,
    detailsFr: below.details_fr,
    densityIndexPct: midDensity,
    moistureIndexPct: Math.round(clamp(moisturePct + (cat === 'well_cistern' ? 18 : 0), 8, 99)),
    conductivityIndexPct: midCond,
    statusTone: midTone,
    badgeAr: midBadgeAr,
    badgeFr: midBadgeFr,
  };

  // Level 3: BOTTOM (تحت / Fond Profond -3.2m à -8.0m)
  const deepLayer = below.layers[below.layers.length - 1] ?? below.layers[0];
  let botTone: SpotThreeLevelBand['statusTone'] = 'neutral';
  let botDensity = 88;
  let botCond = 36;
  let botHeadlineAr = deepLayer?.label_ar ?? 'صخر أم جيولوجي مستقر';
  let botHeadlineFr = deepLayer?.label_fr ?? 'Substrat rocheux continu';
  let botDetailsAr =
    'طبقة الأساس الجيولوجي العميقة (3.2م – 8م)؛ تفصل بين الرواسب السطحية والقاعدة الصخرية الصلبة.';
  let botDetailsFr =
    'Horizon profond (-3,2m à -8m) marquant la transition vers le substrat géologique compact.';
  let botBadgeAr = 'قاعدة صخرية طبيعية';
  let botBadgeFr = 'Roche mère / Socle';

  if (cat === 'well_cistern') {
    botTone = 'water';
    botDensity = 32;
    botCond = 88;
    botHeadlineAr = 'قاع البئر العميق ومنسوب المياه الباطنية (-3.5م إلى -7م)';
    botHeadlineFr = 'Fond du puits & nappe phréatique profonde (-3,5m à -7m)';
    botDetailsAr =
      'استمرار الشذوذ الحراري البارد والرطوبة العميقة يشير إلى وصول القناة إلى مستوى مشبع بالماء أو قاع مبطّن بالحجارة.';
    botDetailsFr =
      'La persistance du refroidissement et de la signature hydrique suggère un fond de conduit saturé ou un radier maçonné.';
    botBadgeAr = 'قاع مائي / بئر عميق';
    botBadgeFr = 'Nappe / Fond de puits';
  } else if (cat === 'buried_silo_matmoura') {
    botTone = 'void';
    botDensity = 74;
    botCond = 52;
    botHeadlineAr = 'أرضية المطمورة المبطّنة + امتداد محتمل نحو الأسفل (-3.2م إلى -5.5م)';
    botHeadlineFr = 'Plancher de cavité scellé & socle calcaire (-3,2m à -5,5m)';
    botDetailsAr =
      'انتقال حاد من فراغ منخفض الكثافة إلى أرضية كلسية/صخرية صلبة، وهو الحد السفلي المميز للتجاويف المحفورة.';
    botDetailsFr =
      'Contraste net entre le vide sus-jacent et un plancher calcaire compact typique des silos et chambres creusées.';
    botBadgeAr = 'أرضية تجويف / كلس';
    botBadgeFr = 'Plancher cavité / Calcaire';
  } else if (cat === 'metallic_mineral_halo') {
    botTone = 'metal';
    botDensity = 92;
    botCond = Math.round(clamp(74 + ferricPct * 0.22, 70, 98));
    botHeadlineAr = 'جيب معدني عميق أو عرق أكاسيد طبيعي تحت -3م';
    botHeadlineFr = 'Concentration minérale profonde ou filon ferrifère (> 3m)';
    botDetailsAr =
      'كثافة مرتفعة وتوقيع موصلية بارز في العمق؛ يُنصح بمطابقته بجهاز نبضي عميق (Pulse Induction) للتحقق الميداني.';
    botDetailsFr =
      'Forte densité et conductivité en profondeur ; contrôle recommandé au détecteur Pulse Induction sur la verticale exacte.';
    botBadgeAr = 'تمعدن / كثافة عالية';
    botBadgeFr = 'Haute densité minérale';
  }

  const bottomBand: SpotThreeLevelBand = {
    id: 'bottom',
    depthRangeLabel: '-3.2 m → -8.0 m',
    titleAr: 'تحت (القاع والعمق الجيولوجي)',
    titleFr: 'Dessous / Fond Profond',
    headlineAr: botHeadlineAr,
    headlineFr: botHeadlineFr,
    detailsAr: botDetailsAr,
    detailsFr: botDetailsFr,
    densityIndexPct: botDensity,
    moistureIndexPct:
      cat === 'well_cistern' ? 92 : Math.round(clamp(moisturePct * 0.75 + 12, 10, 88)),
    conductivityIndexPct: botCond,
    statusTone: botTone,
    badgeAr: botBadgeAr,
    badgeFr: botBadgeFr,
  };

  // Multi-Analyse 5-Channel Matrix
  const topoScore = Math.round(
    clamp(35 + Math.abs(topography.tpi_m) * 78 + Math.abs(topography.curvature) * 28, 18, 97),
  );
  const opticalScore = Math.round(
    clamp(30 + Math.abs(metrics.ndvi) * 55 + Math.abs(metrics.ndmi) * 65 + Math.max(0, clayPct - 40) * 0.6, 20, 96),
  );
  const radarScore = Math.round(
    clamp(28 + sarContrastPct * 0.68 + Math.abs(metrics.sar_db + 11.5) * 4.5, 22, 97),
  );
  const thermalScore = Math.round(clamp(25 + Math.abs(metrics.thermal_delta_c) * 42, 18, 96));
  const mineralScore = Math.round(clamp(22 + ferricPct * 0.5 + clayPct * 0.45, 18, 96));

  const channels: MultiAnalyseChannel[] = [
    {
      id: 'dem_topo',
      labelAr: 'تضاريس OpenTopography DEM',
      labelFr: 'Topographie OpenTopography DEM',
      scorePct: topoScore,
      rawReading: `Alt ${topography.elevation_m.toFixed(1)}m · TPI ${topography.tpi_m >= 0 ? '+' : ''}${topography.tpi_m.toFixed(2)}m`,
      verdictAr: topography.relief_label_ar,
      verdictFr: topography.relief_label_fr,
      anomalyDetected: Math.abs(topography.tpi_m) >= 0.22,
    },
    {
      id: 'optical_s2',
      labelAr: 'الطيف البصري Sentinel-2',
      labelFr: 'Optique Multispectral Sentinel-2',
      scorePct: opticalScore,
      rawReading: `NDVI ${metrics.ndvi.toFixed(2)} · NDMI ${metrics.ndmi.toFixed(2)}`,
      verdictAr:
        metrics.ndvi >= 0.35
          ? 'غطاء نباتي / شجري نشط فوق النقطة'
          : metrics.ndmi >= 0.06
            ? 'رطوبة موضعية محبوسة بالتربة'
            : 'تربة مكشوفة أو ردم جاف متمايز',
      verdictFr:
        metrics.ndvi >= 0.35
          ? 'Canopée / végétation active détectée'
          : metrics.ndmi >= 0.06
            ? 'Humidité locale piégée dans le sol'
            : 'Sol nu ou remblai sec contrasté',
      anomalyDetected: metrics.ndvi >= 0.35 || metrics.ndmi >= 0.06 || metrics.bsi >= 0.14,
    },
    {
      id: 'radar_sar',
      labelAr: 'الرادار المخترق SAR (VV/VH)',
      labelFr: 'Radar SAR / PALSAR (VV/VH)',
      scorePct: radarScore,
      rawReading: `VV/VH ${metrics.radar_vv_vh_db.toFixed(1)} dB · ${metrics.sar_db.toFixed(1)} dB`,
      verdictAr:
        metrics.radar_vv_vh_db >= 7.0
          ? 'تباين عازلية قوي (فراغ أو جدار حجري)'
          : metrics.radar_vv_vh_db <= 5.2
            ? 'تشتت حجمي (أغصان شجرة أو تربة رطبة)'
            : 'ارتداد راداري متوسط متجانس',
      verdictFr:
        metrics.radar_vv_vh_db >= 7.0
          ? 'Fort contraste diélectrique (cavité / mur)'
          : metrics.radar_vv_vh_db <= 5.2
            ? 'Diffusion volumique (canopée / humidité)'
            : 'Rétrodiffusion radar modérée',
      anomalyDetected: metrics.radar_vv_vh_db >= 7.0 || metrics.sar_db <= -13.0 || metrics.sar_db >= -9.5,
    },
    {
      id: 'thermal_lst',
      labelAr: 'التصوير الحراري (ΔT قصور حراري)',
      labelFr: 'Thermique / Inertie Sol (ΔT)',
      scorePct: thermalScore,
      rawReading: `ΔT ${metrics.thermal_delta_c >= 0 ? '+' : ''}${metrics.thermal_delta_c.toFixed(1)}°C · ${metrics.lst_celsius.toFixed(1)}°C`,
      verdictAr:
        metrics.thermal_delta_c <= -0.7
          ? 'تبريد موضعي (فراغ هوائي أو ماء باطني)'
          : metrics.thermal_delta_c >= 0.7
            ? 'احتباس حراري (حجارة مدفونة أو ردم صلب)'
            : 'توازن حراري طبيعي',
      verdictFr:
        metrics.thermal_delta_c <= -0.7
          ? 'Refroidissement local (cavité / eau)'
          : metrics.thermal_delta_c >= 0.7
            ? 'Rétention thermique (pierre / remblai)'
            : 'Équilibre thermique ordinaire',
      anomalyDetected: Math.abs(metrics.thermal_delta_c) >= 0.75,
    },
    {
      id: 'mineral_metal',
      labelAr: 'المعادن والأكاسيد (B11/B12 + Fer)',
      labelFr: 'Minéralogie & Oxydes (B11/B12)',
      scorePct: mineralScore,
      rawReading: `B11/B12 ${metrics.clay_b11_b12.toFixed(2)} · Fer ${metrics.ferric_oxide.toFixed(2)}`,
      verdictAr:
        metrics.clay_b11_b12 >= 1.32 || metrics.ferric_oxide >= 1.6
          ? 'أثر جير/طين معالج أو هالة أكاسيد معدنية'
          : 'تركيب معدني طبيعي للتربة',
      verdictFr:
        metrics.clay_b11_b12 >= 1.32 || metrics.ferric_oxide >= 1.6
          ? 'Trace de chaux/argile remaniée ou halo d’oxydes'
          : 'Composition minérale naturelle',
      anomalyDetected: metrics.clay_b11_b12 >= 1.32 || metrics.ferric_oxide >= 1.6,
    },
  ];

  const convergedCount = channels.filter((c) => c.anomalyDetected).length;
  const overallScorePct = Math.round(
    clamp(
      channels.reduce((acc, c) => acc + c.scorePct, 0) / channels.length * 0.65 +
        spot.confidence_pct * 0.35,
      35,
      98,
    ),
  );

  const recommendedSliceDepthM =
    cat === 'well_cistern'
      ? 3.2
      : cat === 'buried_silo_matmoura'
        ? 2.2
        : cat === 'metallic_mineral_halo'
          ? 2.4
          : cat === 'stone_ruin_wall'
            ? 1.3
            : 1.5;

  return {
    levels: [topBand, middleBand, bottomBand],
    multiAnalyse: {
      channels,
      convergedCount,
      overallScorePct,
      verdictAr:
        convergedCount >= 4
          ? `تقاطع قوي (${convergedCount}/5 مجسّات) — شذوذ مؤكد يستحق المعاينة الميدانية الدقيقة.`
          : convergedCount >= 2
            ? `تقاطع متوسط (${convergedCount}/5 مجسّات) — مؤشرات واضحة في المقطع العمودي وX-Ray.`
            : `تقاطع ضعيف (${convergedCount}/5 مجسّات) — أقرب لتربة أو صخر طبيعي.`,
      verdictFr:
        convergedCount >= 4
          ? `Convergence forte (${convergedCount}/5 capteurs) — anomalie cohérente à vérifier sur site.`
          : convergedCount >= 2
            ? `Convergence modérée (${convergedCount}/5 capteurs) — indices visibles en 3D & X-Ray.`
            : `Convergence faible (${convergedCount}/5 capteurs) — profil proche du terrain naturel.`,
    },
    recommendedSliceDepthM,
  };
}

export interface UniqueSpotGeometryProfile {
  shapeSignatureId: string;
  /** 7x7 normalized local terrain height offsets (-0.38..+0.38 in 3D units) */
  surfaceGrid7x7: number[][];
  orientationRad: number;
  orientationDeg: number;
  aspectX: number;
  aspectZ: number;
  offsetX: number;
  offsetZ: number;
  neckRadius: number;
  bellyRadius: number;
  topDepthM: number;
  bottomDepthM: number;
  waterLevelM: number | null;
  /** Organic shape harmonics [amp2, phase2, amp3, phase3] so no two spots share identical silhouettes */
  contourHarmonics: [number, number, number, number];
  lobeCount: number;
  tiltX: number;
  tiltZ: number;
  morphologySummaryAr: string;
  morphologySummaryFr: string;
}

/**
 * Generates a deterministic, physically-driven unique 3D geometry profile for each 1 m² spot
 * from its actual local DEM relief (3x3), slope, TPI, curvature, clay/lime, moisture, SAR, and thermal readings.
 */
export function buildUniqueSpotGeometryProfile(
  spot: SpotInspection1mResult,
): UniqueSpotGeometryProfile {
  const { topography, metrics, primary_category: cat, below_surface: below } = spot;
  const seedA = Math.sin(spot.lat * 1847.31 + spot.lon * 923.17);
  const seedB = Math.cos(spot.lat * 613.91 - spot.lon * 2411.43);
  const seedC = Math.sin((spot.lat + spot.lon) * 3191.7);

  // Build unique 7x7 local surface relief mesh from real local_relief_3x3 + slope + TPI + curvature
  const flatRelief: number[] | null = (() => {
    const raw = spot.local_relief_3x3;
    if (!raw || raw.length === 0) return null;
    const flat = Array.isArray(raw[0])
      ? (raw as number[][]).flat()
      : (raw as number[]);
    return flat.length === 9 ? flat : null;
  })();

  const r3: number[] =
    flatRelief ?? [
      topography.tpi_m * 0.4 + seedA * 0.18,
      topography.tpi_m * 0.25 + seedB * 0.12,
      -topography.tpi_m * 0.15 + seedC * 0.16,
      topography.tpi_m * 0.2 - seedC * 0.14,
      0,
      -topography.tpi_m * 0.2 + seedA * 0.15,
      -topography.tpi_m * 0.35 + seedB * 0.17,
      -topography.tpi_m * 0.2 - seedA * 0.12,
      topography.tpi_m * 0.3 - seedB * 0.16,
    ];

  // Estimate dominant terrain tilt & structure orientation from 3x3 DEM gradient + SAR
  const gradX = (r3[5] - r3[3]) * 0.5 + (r3[2] - r3[0] + r3[8] - r3[6]) * 0.25;
  const gradZ = (r3[7] - r3[1]) * 0.5 + (r3[6] - r3[0] + r3[8] - r3[2]) * 0.25;
  const rawAngle =
    Math.hypot(gradX, gradZ) > 0.04
      ? Math.atan2(gradZ, gradX)
      : ((seedA * 0.5 + 0.5) * Math.PI);
  const orientationRad = ((rawAngle % Math.PI) + Math.PI) % Math.PI;
  const orientationDeg = Math.round((orientationRad * 180) / Math.PI);

  const slopeScale = clamp(topography.slope_deg / 36, 0.05, 0.65);
  const tiltX = clamp(Math.cos(orientationRad) * slopeScale * 0.28, -0.22, 0.22);
  const tiltZ = clamp(Math.sin(orientationRad) * slopeScale * 0.28, -0.22, 0.22);

  const surfaceGrid7x7: number[][] = [];
  const tpiCenterDip = clamp(topography.tpi_m * 0.22, -0.26, 0.24);
  for (let row = 0; row < 7; row++) {
    const line: number[] = [];
    const gz = (row / 6) * 2; // 0..2 into 3x3 grid
    const z0 = Math.min(1, Math.floor(gz));
    const tz = gz - z0;
    const nz = (row / 6) * 2 - 1;
    for (let col = 0; col < 7; col++) {
      const gx = (col / 6) * 2;
      const x0 = Math.min(1, Math.floor(gx));
      const tx = gx - x0;
      const nx = (col / 6) * 2 - 1;
      const v00 = r3[z0 * 3 + x0];
      const v10 = r3[z0 * 3 + x0 + 1];
      const v01 = r3[(z0 + 1) * 3 + x0];
      const v11 = r3[(z0 + 1) * 3 + x0 + 1];
      const interp =
        v00 * (1 - tx) * (1 - tz) +
        v10 * tx * (1 - tz) +
        v01 * (1 - tx) * tz +
        v11 * tx * tz;
      const rDist = Math.hypot(nx, nz);
      const dip = tpiCenterDip * Math.exp(-rDist * rDist * 2.2);
      const micro = 0.025 * Math.sin(nx * 4.1 + seedA * 3) * Math.cos(nz * 4.3 + seedB * 3);
      const h = clamp(interp * 0.14 + nx * tiltX + nz * tiltZ + dip + micro, -0.34, 0.34);
      line.push(Math.round(h * 1000) / 1000);
    }
    surfaceGrid7x7.push(line);
  }

  // Unique elongation, eccentricity, chamber radii & organic contour harmonics per spot
  const sarSpread = clamp((metrics.radar_vv_vh_db - 4.5) / 6.5, 0, 1);
  const clayFactor = clamp((metrics.clay_b11_b12 - 1.0) / 0.8, 0, 1);
  const moistFactor = clamp((metrics.ndmi + 0.25) / 0.55, 0, 1);

  let aspectX = 1.0 + Math.abs(seedA) * 0.26;
  let aspectZ = 1.0 - Math.abs(seedA) * 0.14;
  let neckRadius = 0.24;
  let bellyRadius = 0.52;
  let topDepthM = clamp(below.est_depth_min_m, 0.2, 3.5);
  let bottomDepthM = clamp(below.est_depth_max_m, topDepthM + 0.8, 7.6);
  let waterLevelM: number | null = null;
  let lobeCount = 2;

  if (cat === 'buried_silo_matmoura') {
    neckRadius = clamp(0.16 + Math.abs(topography.tpi_m) * 0.12, 0.15, 0.30);
    bellyRadius = clamp(0.46 + clayFactor * 0.24 + sarSpread * 0.1, 0.44, 0.78);
    aspectX = clamp(0.96 + Math.abs(seedA) * 0.28, 0.92, 1.32);
    aspectZ = clamp(0.92 + Math.abs(seedB) * 0.22, 0.85, 1.18);
    topDepthM = clamp(0.35 + (1 - clayFactor) * 0.45, 0.3, 1.1);
    bottomDepthM = clamp(below.est_depth_max_m + sarSpread * 0.5, 2.6, 5.2);
    lobeCount = clayFactor > 0.6 ? 3 : 2;
  } else if (cat === 'well_cistern') {
    neckRadius = clamp(0.24 + Math.abs(topography.curvature) * 0.16, 0.24, 0.44);
    bellyRadius = clamp(neckRadius * (0.94 + Math.abs(seedC) * 0.16), 0.24, 0.46);
    aspectX = clamp(0.95 + Math.abs(seedB) * 0.12, 0.92, 1.12);
    aspectZ = clamp(0.95 + Math.abs(seedC) * 0.12, 0.92, 1.12);
    topDepthM = 0.15;
    bottomDepthM = clamp(5.2 + moistFactor * 2.1, 4.8, 7.6);
    waterLevelM = clamp(bottomDepthM - (1.4 + moistFactor * 1.9), 2.2, bottomDepthM - 0.8);
    lobeCount = 2;
  } else if (cat === 'stone_ruin_wall' || cat === 'modern_structure') {
    aspectX = clamp(1.38 + Math.abs(seedA) * 0.35, 1.3, 1.75);
    aspectZ = clamp(0.38 + Math.abs(seedB) * 0.22, 0.32, 0.64);
    bellyRadius = 0.56;
    topDepthM = 0.05;
    bottomDepthM = clamp(1.6 + Math.max(0, topography.tpi_m) * 1.1, 1.4, 3.2);
    lobeCount = 4;
  } else if (cat === 'metallic_mineral_halo') {
    const ferricNorm = clamp((metrics.ferric_oxide - 1.1) / 1.2, 0, 1);
    neckRadius = clamp(0.18 + ferricNorm * 0.12, 0.18, 0.32);
    bellyRadius = clamp(0.38 + ferricNorm * 0.28, 0.36, 0.7);
    aspectX = clamp(0.92 + Math.abs(seedB) * 0.36, 0.88, 1.34);
    aspectZ = clamp(0.84 + Math.abs(seedC) * 0.3, 0.78, 1.2);
    topDepthM = clamp(0.9 + (1 - ferricNorm) * 0.6, 0.8, 2.0);
    bottomDepthM = clamp(topDepthM + 1.6 + sarSpread * 1.1, 2.4, 4.6);
    lobeCount = 3;
  } else if (cat === 'tree_vegetation') {
    neckRadius = clamp(0.12 + metrics.ndvi * 0.14, 0.12, 0.26);
    bellyRadius = clamp(0.55 + metrics.ndvi * 0.3, 0.5, 0.85);
    topDepthM = 0.05;
    bottomDepthM = clamp(1.4 + metrics.ndvi * 1.4, 1.3, 2.9);
    lobeCount = 5;
  } else {
    aspectX = clamp(0.85 + Math.abs(seedA) * 0.4, 0.85, 1.25);
    aspectZ = clamp(0.85 + Math.abs(seedB) * 0.35, 0.85, 1.2);
    bellyRadius = 0.45;
  }

  const offsetX = Math.round(clamp(seedA * 0.14 - gradX * 0.08, -0.18, 0.18) * 100) / 100;
  const offsetZ = Math.round(clamp(seedB * 0.14 - gradZ * 0.08, -0.18, 0.18) * 100) / 100;
  const contourHarmonics: [number, number, number, number] = [
    Math.round((0.05 + Math.abs(seedA) * 0.12) * 100) / 100,
    Math.round(seedB * Math.PI * 100) / 100,
    Math.round((0.03 + Math.abs(seedC) * 0.08) * 100) / 100,
    Math.round(seedA * Math.PI * 100) / 100,
  ];

  const sigHash = Math.abs(
    Math.round((spot.lat * 100000) ^ (spot.lon * 100000) ^ Math.round(topography.elevation_m * 10)),
  )
    .toString(36)
    .toUpperCase()
    .slice(0, 6);

  const morphologySummaryAr =
    cat === 'buried_silo_matmoura'
      ? `غرفة مطمورة جافة خاصة بهذا الموقع · اتجاه ${orientationDeg}° · عمق ${topDepthM.toFixed(1)}–${bottomDepthM.toFixed(1)}م · اتساع ×${bellyRadius.toFixed(2)}`
      : cat === 'well_cistern'
        ? `قناة جالة/بئر عمودية خاصة بهذا الموقع · عمق ${bottomDepthM.toFixed(1)}م · منسوب ماء تقديري -${(waterLevelM ?? 3.8).toFixed(1)}م`
        : cat === 'stone_ruin_wall'
          ? `جدار/أساس حجري ممتد بزاوية ${orientationDeg}° · عمق ${bottomDepthM.toFixed(1)}م`
          : cat === 'metallic_mineral_halo'
            ? `جيب معدني/أكاسيد متعدد الفصوص (${lobeCount}) بزاوية ${orientationDeg}° · عمق ${topDepthM.toFixed(1)}–${bottomDepthM.toFixed(1)}م`
            : `طبقات وميل خاص بهذا الموقع (${topography.slope_deg.toFixed(1)}° · اتجاه ${orientationDeg}°)`;

  const morphologySummaryFr =
    cat === 'buried_silo_matmoura'
      ? `Chambre Matmoura propre à ce site · azimut ${orientationDeg}° · prof. ${topDepthM.toFixed(1)}–${bottomDepthM.toFixed(1)}m · rayon ×${bellyRadius.toFixed(2)}`
      : cat === 'well_cistern'
        ? `Conduit Jala/Puits propre à ce site · prof. ${bottomDepthM.toFixed(1)}m · nappe estimée -${(waterLevelM ?? 3.8).toFixed(1)}m`
        : cat === 'stone_ruin_wall'
          ? `Arase / Fondation lithique orientée ${orientationDeg}° · prof. ${bottomDepthM.toFixed(1)}m`
          : cat === 'metallic_mineral_halo'
            ? `Poche minérale multi-lobes (${lobeCount}) orientée ${orientationDeg}° · prof. ${topDepthM.toFixed(1)}–${bottomDepthM.toFixed(1)}m`
            : `Stratigraphie locale inclinée (${topography.slope_deg.toFixed(1)}° · azimut ${orientationDeg}°)`;

  return {
    shapeSignatureId: `GEO-${sigHash}`,
    surfaceGrid7x7,
    orientationRad,
    orientationDeg,
    aspectX: Math.round(aspectX * 100) / 100,
    aspectZ: Math.round(aspectZ * 100) / 100,
    offsetX,
    offsetZ,
    neckRadius: Math.round(neckRadius * 100) / 100,
    bellyRadius: Math.round(bellyRadius * 100) / 100,
    topDepthM: Math.round(topDepthM * 10) / 10,
    bottomDepthM: Math.round(bottomDepthM * 10) / 10,
    waterLevelM: waterLevelM !== null ? Math.round(waterLevelM * 10) / 10 : null,
    contourHarmonics,
    lobeCount,
    tiltX,
    tiltZ,
    morphologySummaryAr,
    morphologySummaryFr,
  };
}

export interface Spot4DTemporalState {
  hourOfDay: number;
  season: 'dry' | 'wet';
  ambientTempC: number;
  anomalyDeltaC: number;
  subsurfaceContrastPct: number;
  moistureFluxPct: number;
  radarPenetrationPct: number;
  /** 24 hourly anomaly ΔT values (00:00..23:00) for plotting the 4D thermal-inertia wave */
  diurnalCurve24h: number[];
  phaseLabelAr: string;
  phaseLabelFr: string;
  diagnosticAr: string;
  diagnosticFr: string;
}

/**
 * Computes 4D (3D + Time) diurnal thermal-inertia & seasonal hydrological evolution for any 1 m² spot.
 * Physically distinguishes:
 * - Dry Matmoura: diurnal thermal-inertia phase inversion (warmer pre-dawn, phase-lagged noon, peak dry SAR contrast)
 * - Wet Jala/Puits: persistent cold sink through solar peak (11h–17h) + elevated seasonal moisture flux
 * - Stone/Metal: strong daytime heat absorption + slow evening emission
 * - Natural bedrock/soil: flat low-amplitude contrast curve
 */
export function compute4DTemporalState(
  spot: SpotInspection1mResult,
  hourOfDay: number,
  season: 'dry' | 'wet' = 'dry',
): Spot4DTemporalState {
  const h = ((hourOfDay % 24) + 24) % 24;
  const cat = spot.primary_category;
  const baseLst = spot.metrics.lst_celsius;
  const baseDelta = spot.metrics.thermal_delta_c;
  const seasonOffset = season === 'wet' ? -6.5 : 4.5;
  const diurnalSwing = season === 'wet' ? 5.2 : 9.6;

  const calcDeltaAtHour = (hr: number): number => {
    const solarPhase = Math.sin(((hr - 8) / 24) * Math.PI * 2); // peak at 14:00, trough at 02:00
    const lagPhase = Math.sin(((hr - 11.5) / 24) * Math.PI * 2); // 3.5h thermal-inertia lag
    const seasonalScale = season === 'wet' ? 0.78 : 1.15;

    if (cat === 'buried_silo_matmoura') {
      // Hollow dry air chamber: insulates heat -> cooler at peak noon, warmer at night (classic archaeological thermal flip!)
      return clamp(
        (-1.15 * solarPhase + 0.55 * lagPhase + baseDelta * 0.35) * seasonalScale,
        -3.6,
        3.6,
      );
    }
    if (cat === 'well_cistern') {
      // Deep wet Jala/Puits: strong persistent evaporative/air-column cold sink during solar peak
      const coolBias = season === 'wet' ? -1.45 : -1.15;
      return clamp(
        coolBias - 1.35 * Math.max(-0.2, solarPhase) + baseDelta * 0.28,
        -4.4,
        0.5,
      );
    }
    if (cat === 'stone_ruin_wall' || cat === 'metallic_mineral_halo') {
      // High heat-capacity stone/metal: heats up strongly midday & releases heat through evening
      return clamp(
        (0.85 * solarPhase + 1.05 * lagPhase + baseDelta * 0.35) * seasonalScale,
        -2.2,
        4.2,
      );
    }
    if (cat === 'tree_vegetation') {
      return clamp(-0.9 * Math.max(0, solarPhase) + baseDelta * 0.25, -2.5, 0.6);
    }
    return clamp(0.18 * solarPhase + baseDelta * 0.2, -1.2, 1.2);
  };

  const diurnalCurve24h: number[] = [];
  for (let hr = 0; hr < 24; hr++) {
    diurnalCurve24h.push(Math.round(calcDeltaAtHour(hr) * 100) / 100);
  }

  const solarNow = Math.sin(((h - 8) / 24) * Math.PI * 2);
  const ambientTempC = Math.round((baseLst + seasonOffset + solarNow * diurnalSwing * 0.55) * 10) / 10;
  const anomalyDeltaC = Math.round(calcDeltaAtHour(h) * 100) / 100;

  const subsurfaceContrastPct = Math.round(
    clamp(
      34 +
        Math.abs(anomalyDeltaC) * 18 +
        (cat === 'buried_silo_matmoura' || cat === 'well_cistern' || cat === 'metallic_mineral_halo'
          ? 16
          : 0) +
        (season === 'dry' ? 8 : -5),
      18,
      98,
    ),
  );

  const baseMoist = clamp((spot.metrics.ndmi + 0.3) * 110, 8, 92);
  const moistureFluxPct = Math.round(
    clamp(
      baseMoist +
        (season === 'wet' ? 22 : -10) +
        (cat === 'well_cistern' ? 18 : cat === 'buried_silo_matmoura' ? -12 : 0) -
        Math.max(0, solarNow) * 7,
      6,
      99,
    ),
  );

  const radarPenetrationPct = Math.round(
    clamp(92 - moistureFluxPct * 0.52 + (season === 'dry' ? 10 : -8), 24, 98),
  );

  const phaseLabelAr =
    h >= 5 && h < 11
      ? 'تسخين صباحي (انقلاب حراري)'
      : h >= 11 && h < 17
        ? 'ذروة شمسية (أعلى تباين حراري)'
        : h >= 17 && h < 22
          ? 'تفريغ مسائي (قصور حراري)'
          : 'تبريد ليلي عميق (إشعاع الفراغات)';
  const phaseLabelFr =
    h >= 5 && h < 11
      ? 'Montée matinale (inversion thermique)'
      : h >= 11 && h < 17
        ? 'Pic solaire (contraste thermique max)'
        : h >= 17 && h < 22
          ? 'Restitution vespérale (inertie)'
          : 'Refroidissement nocturne (halo cavité)';

  const diagnosticAr =
    cat === 'buried_silo_matmoura'
      ? `سلوك 4D نموذجي لمطمورة جافة: انقلاب حراري واضح بين الليل والنهار (${anomalyDeltaC >= 0 ? '+' : ''}${anomalyDeltaC.toFixed(1)}°C) مع اختراق راداري مرتفع (${radarPenetrationPct}%).`
      : cat === 'well_cistern'
        ? `سلوك 4D نموذجي لجالة/بئر: برودة مستمرة (${anomalyDeltaC.toFixed(1)}°C) ورطوبة عميقة (${moistureFluxPct}%) لا تنقلب إلى سخونة وقت الظهيرة.`
        : cat === 'metallic_mineral_halo'
          ? `سلوك 4D لكتلة عالية الكثافة: تخزين حراري قوي نهاراً وتفريغ بطيء مساءً (${anomalyDeltaC >= 0 ? '+' : ''}${anomalyDeltaC.toFixed(1)}°C).`
          : `تطور 4D متوازن (${anomalyDeltaC >= 0 ? '+' : ''}${anomalyDeltaC.toFixed(1)}°C) يوافق الطبيعة الفيزيائية للتربة والصخر المحلي.`;

  const diagnosticFr =
    cat === 'buried_silo_matmoura'
      ? `Signature 4D de Matmoura sèche : inversion thermique jour/nuit (${anomalyDeltaC >= 0 ? '+' : ''}${anomalyDeltaC.toFixed(1)}°C) & pénétration radar optimale (${radarPenetrationPct}%).`
      : cat === 'well_cistern'
        ? `Signature 4D de Jala / Puits : puits froid persistant (${anomalyDeltaC.toFixed(1)}°C) et flux hydrique profond (${moistureFluxPct}%) sans inversion chaude.`
        : cat === 'metallic_mineral_halo'
          ? `Signature 4D haute densité : absorption solaire marquée et restitution lente en soirée (${anomalyDeltaC >= 0 ? '+' : ''}${anomalyDeltaC.toFixed(1)}°C).`
          : `Évolution 4D régulière (${anomalyDeltaC >= 0 ? '+' : ''}${anomalyDeltaC.toFixed(1)}°C) cohérente avec le substrat local.`;

  return {
    hourOfDay: Math.round(h * 10) / 10,
    season,
    ambientTempC,
    anomalyDeltaC,
    subsurfaceContrastPct,
    moistureFluxPct,
    radarPenetrationPct,
    diurnalCurve24h,
    phaseLabelAr,
    phaseLabelFr,
    diagnosticAr,
    diagnosticFr,
  };
}

export interface XrayTomogramSlice {
  depthM: number;
  size: number;
  /** 2D normalized attenuation matrix (0 = air/void, 0.5 = normal soil, 1.0 = dense metal/stone) */
  values: number[][];
  minVal: number;
  maxVal: number;
  centerTagAr: string;
  centerTagFr: string;
}

/**
 * Generates a unique, site-specific 2D horizontal X-Ray tomogram slice (size x size over 1m x 1m)
 * at any exact depth (0.0m to 8.0m below ground) using the spot's own UniqueSpotGeometryProfile.
 */
export function computeXrayTomogramSlice(
  spot: SpotInspection1mResult,
  depthM: number,
  size = 12,
): XrayTomogramSlice {
  const d = clamp(depthM, 0, 8);
  const cat = spot.primary_category;
  const geo = buildUniqueSpotGeometryProfile(spot);
  const cosO = Math.cos(-geo.orientationRad);
  const sinO = Math.sin(-geo.orientationRad);
  const [a2, p2, a3, p3] = geo.contourHarmonics;
  const seed = Math.abs(Math.sin(spot.lat * 1241.7 + spot.lon * 791.3)) * 100;
  const values: number[][] = [];
  let minVal = 1;
  let maxVal = 0;

  for (let r = 0; r < size; r++) {
    const row: number[] = [];
    const ny = (r / (size - 1)) * 2 - 1; // -1..1
    for (let c = 0; c < size; c++) {
      const nx = (c / (size - 1)) * 2 - 1;
      // Transform into spot-local rotated, shifted, aspect-scaled coordinates
      const dx = nx - geo.offsetX;
      const dy = ny - geo.offsetZ;
      const rx = (dx * cosO - dy * sinO) / geo.aspectX;
      const ry = (dx * sinO + dy * cosO) / geo.aspectZ;
      const angle = Math.atan2(ry, rx);
      const organicScale = 1 + a2 * Math.cos(2 * angle + p2) + a3 * Math.sin(3 * angle + p3);
      const dist = Math.hypot(rx, ry) / Math.max(0.65, organicScale);

      const grain = 0.045 * Math.sin(rx * 5.8 + seed) * Math.cos(ry * 5.4 - d * 1.15);
      // Base geological compaction increases slowly with depth + terrain tilt
      let v = clamp(0.41 + (d / 8) * 0.25 + (nx * geo.tiltX + ny * geo.tiltZ) * 0.35 + grain, 0.05, 0.95);

      if (cat === 'well_cistern') {
        const shaftR = geo.neckRadius;
        const wLevel = geo.waterLevelM ?? 4.2;
        if (dist < shaftR && d >= geo.topDepthM && d <= geo.bottomDepthM) {
          v = d > wLevel ? 0.26 : 0.07; // Hollow upper throat -> water column below waterLevelM
        } else if (dist >= shaftR && dist < shaftR + 0.19 && d <= geo.bottomDepthM - 0.6) {
          v = 0.85; // Unique stone casing rim
        }
      } else if (cat === 'buried_silo_matmoura') {
        const neckEnd = Math.min(geo.bottomDepthM - 1.0, geo.topDepthM + 0.85);
        let chamberR = 0;
        if (d >= geo.topDepthM && d < neckEnd) {
          chamberR = geo.neckRadius;
        } else if (d >= neckEnd && d <= geo.bottomDepthM) {
          const frac = (d - neckEnd) / Math.max(0.4, geo.bottomDepthM - neckEnd);
          chamberR = geo.neckRadius + (geo.bellyRadius - geo.neckRadius) * Math.sin(frac * Math.PI * 0.88 + 0.15);
        }
        if (chamberR > 0 && dist < chamberR) {
          v = 0.05; // Distinct dry air cavity in X-Ray
        } else if (chamberR > 0 && dist < chamberR + 0.14) {
          v = 0.79; // Lime-clay plaster wall
        } else if (d > geo.bottomDepthM && d <= geo.bottomDepthM + 0.8 && dist < geo.bellyRadius * 1.05) {
          v = 0.87; // Compacted limestone floor
        }
      } else if (cat === 'stone_ruin_wall') {
        if (d <= geo.bottomDepthM && Math.abs(ry) < 0.36 && Math.abs(rx) < 0.85) {
          v = 0.91; // Rotated linear masonry wall
        } else if (d > geo.bottomDepthM * 0.45 && d <= geo.bottomDepthM + 0.7 && ry > 0.36 && Math.abs(rx) < 0.42) {
          v = 0.21; // Disturbed pocket beside wall
        }
      } else if (cat === 'metallic_mineral_halo') {
        if (d >= geo.topDepthM && d <= geo.bottomDepthM) {
          if (dist < geo.neckRadius * 1.25) {
            v = 0.98; // Dense metallic/mineral core
          } else if (dist < geo.bellyRadius) {
            v = 0.72; // Surrounding geochemical halo
          }
        }
      } else if (cat === 'tree_vegetation') {
        if (d <= geo.bottomDepthM) {
          const rootArm = Math.abs(Math.sin(angle * geo.lobeCount + p2)) < 0.24 && dist < geo.bellyRadius;
          if (dist < geo.neckRadius || rootArm) {
            v = 0.25;
          }
        }
      } else if (cat === 'modern_structure') {
        if (d <= geo.bottomDepthM && (Math.abs(rx) < 0.14 || Math.abs(ry) < 0.14)) {
          v = 0.94;
        }
      }

      v = clamp(Math.round(v * 1000) / 1000, 0.02, 0.99);
      if (v < minVal) minVal = v;
      if (v > maxVal) maxVal = v;
      row.push(v);
    }
    values.push(row);
  }

  let centerTagAr = 'تربة / صخر طبيعي';
  let centerTagFr = 'Sol / Substrat naturel';
  const centerR = clamp(Math.round(((geo.offsetZ + 1) / 2) * (size - 1)), 0, size - 1);
  const centerC = clamp(Math.round(((geo.offsetX + 1) / 2) * (size - 1)), 0, size - 1);
  const centerVal = values[centerR][centerC];
  if (centerVal <= 0.18) {
    centerTagAr = 'فراغ هوائي واضح (X-Ray Void)';
    centerTagFr = 'Vide / Cavité franche (X-Ray)';
  } else if (centerVal <= 0.32) {
    centerTagAr = 'رطوبة / قناة مائية أو جذور';
    centerTagFr = 'Humidité / Conduit hydrique';
  } else if (centerVal >= 0.86) {
    centerTagAr = 'كتلة عالية الكثافة (حجر / معدن)';
    centerTagFr = 'Masse haute densité (Pierre / Métal)';
  } else if (centerVal >= 0.68) {
    centerTagAr = 'جدار / هالة معدنية متماسكة';
    centerTagFr = 'Paroi / Halo minéralisé';
  }

  return {
    depthM: Math.round(d * 10) / 10,
    size,
    values,
    minVal,
    maxVal,
    centerTagAr,
    centerTagFr,
  };
}

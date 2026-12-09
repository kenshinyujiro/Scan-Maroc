import type {
  BBox,
  PrecisionMode,
  ReferenceMatchClass,
  SatelliteConstellationId,
  SpectralLayerKey,
} from '../types/geospatial.ts';

export interface SatelliteRecommendation {
  terrainTypeAr: string;
  terrainTypeFr: string;
  recommendedSatellites: SatelliteConstellationId[];
  recommendedPrecision: PrecisionMode;
  primaryLayer: SpectralLayerKey;
  secondaryLayer: SpectralLayerKey;
  rationaleAr: string;
  rationaleFr: string;
  satNotes: Array<{
    id: SatelliteConstellationId;
    priority: 'essential' | 'recommended' | 'optional';
    reasonAr: string;
    reasonFr: string;
  }>;
  avoidErrorTipsAr: string[];
  avoidErrorTipsFr: string[];
}

export interface RegionalArchiveRecord {
  id: string;
  regionAr: string;
  regionFr: string;
  bounds: BBox; // [west, south, east, north]
  historicalPeriodsAr: string;
  historicalPeriodsFr: string;
  typicalStructuresAr: string[];
  typicalStructuresFr: string[];
  knownTaqyidMotifsAr: string[];
  knownTaqyidMotifsFr: string[];
  regionalFalsePositivesAr: string[];
  regionalFalsePositivesFr: string[];
  archiveSummaryAr: string;
  archiveSummaryFr: string;
}

export type SoilMineralizationLevel = 'low' | 'moderate' | 'high_iron' | 'wet_saline';
export type XtremTargetProfile = 'deep_metallic_cache' | 'cavity_with_metal' | 'large_chest_deep';

export interface XtremHunterSettingsResult {
  sensitivity: number;
  reactivity: number;
  autotune: number;
  audioThreshold: number;
  groundBalanceModeAr: string;
  groundBalanceModeFr: string;
  groundOffsetNoteAr: string;
  groundOffsetNoteFr: string;
  ironRejectionNoteAr: string;
  ironRejectionNoteFr: string;
  coilHeightCm: string;
  expectedDepthM: string;
  sweepProtocolAr: string[];
  sweepProtocolFr: string[];
  antiErrorRulesAr: string[];
  antiErrorRulesFr: string[];
}

export interface AsyakhStep {
  step: number;
  titleAr: string;
  titleFr: string;
  actionAr: string;
  actionFr: string;
  verificationAr: string;
  verificationFr: string;
}

export interface XtremWorkflowStage {
  stage: string;
  titleAr: string;
  titleFr: string;
  detailsAr: string;
  detailsFr: string;
}

const MOROCCO_REGIONAL_ARCHIVES: RegionalArchiveRecord[] = [
  {
    id: 'high_atlas_haouz',
    regionAr: 'الحوز والأطلس الكبير (أغمات · أوريكة · تحناوت · مراكش)',
    regionFr: 'Haouz & Haut Atlas (Aghmat · Ourika · Tahanaout · Marrakech)',
    bounds: [-8.7, 30.8, -7.1, 31.95],
    historicalPeriodsAr: 'المرابطون · الموحدون · السعديون · قبائل مصمودة التاريخية',
    historicalPeriodsFr: 'Almoravides · Almohades · Saadiens · Confédérations Masmouda',
    typicalStructuresAr: [
      'مطامير الحبوب والمخازن الصخرية المبطنة بالجير والطين',
      'خطارات قديمة وآبار دائرية مكسوة بالحجر المنحوت',
      'توفري ومغارات جبلية بمداخل جانبية نحو المنحدر',
    ],
    typicalStructuresFr: [
      'Matmouras piriformes enduites de chaux et d’argile compactée',
      'Khettaras anciennes et puits circulaires parementés en pierre',
      'Toufri / galeries rupestres à entrée latérale orientée vers la pente',
    ],
    knownTaqyidMotifsAr: [
      'تقييدات أغمات وأوريكة تذكر غالباً: العين الجارية، شجرة الخروب أو الزيتون المعمرة، الصخرة المنقوشة بجُرن، واتجاه القبلة أو الشمال الشرقي.',
      'توصيات الدفائن السعدية والموحدية تربط الخزائن بأساسات القصبات القديمة ومصاطب الوديان غير المعرضة للفيضان.',
    ],
    knownTaqyidMotifsFr: [
      'Les taqyids d’Aghmat et de l’Ourika mentionnent fréquemment : source pérenne, caroubier/olivier centenaire, rocher à cupule, orientation Est / Qibla.',
      'Les archives historiques associent les caches aux terrasses hautes hors crue et aux fondations d’anciennes kasbahs.',
    ],
    regionalFalsePositivesAr: [
      'صخور البازلت والحديد الطبيعي في سفوح الأطلس (تسبب إشارة معدنية كاذبة إذا لم يُضبط التوازن الأرضي)',
      'السواقي والخطارات المهجورة قد تشبه الجلات في صور الرادار',
    ],
    regionalFalsePositivesFr: [
      'Basaltes ferrugineux des contreforts (faux signaux métalliques sans effet de sol précis)',
      'Anciennes seguias/khettaras pouvant mimer une galerie en radar SAR',
    ],
    archiveSummaryAr:
      'منطقة غنية بالمطامير الموحدية والسعدية والآبار الحجرية والقصبات المهجورة؛ الأولوية لمطابقة الجير والردم (SWIR) مع رادار الاختراق العميق.',
    archiveSummaryFr:
      'Secteur riche en matmouras, puits maçonnés et anciennes kasbahs ; priorité à la fusion argile/chaux (SWIR) et radar L-Band.',
  },
  {
    id: 'doukkala_abdas',
    regionAr: 'دكالة وعبدة والشاوية (الجديدة · أزمور · سيدي بنور · آسفي)',
    regionFr: 'Doukkala, Abda & Chaouia (El Jadida · Azemmour · Sidi Bennour · Safi)',
    bounds: [-9.5, 32.0, -7.5, 33.4],
    historicalPeriodsAr: 'الفترات المرابطية والمرينية والبرتغالية والسعدية والعلوية',
    historicalPeriodsFr: 'Périodes Almoravide, Mérinide, Portugaise, Saadienne & Alaouite',
    typicalStructuresAr: [
      'مطامير دائرية عميقة في التربة التيرس والكلسية (2 إلى 5 أمتار)',
      'صهاريج ومطفيات مقببة مكسوة بالملاط الجيري المقاوم للماء',
      'آبار حجرية قديمة ومخازن قرب القصبات الساحلية والمزارات',
    ],
    typicalStructuresFr: [
      'Matmouras profondes creusées dans le tirs et calcaire tendre (2–5 m)',
      'Citernes (metfiyas) voûtées enduites de mortier de chaux hydraulique',
      'Puits anciens et celliers près des kasbahs côtières et sanctuaires',
    ],
    knownTaqyidMotifsAr: [
      'التقييدات الدكالية تركز على «النزالة»، «المطفية»، «البئر المطمور»، وقياسات الخطوة والذراع من الزاوية الشرقية أو العتبة.',
      'كثرة الإشارات الهندسية (المثلث، الجرن المتقن، السيال نحو البئر) على الصخور الكلسية المسطحة.',
    ],
    knownTaqyidMotifsFr: [
      'Les taqyids de Doukkala citent souvent la metfiya (citerne), le puits comblé et des mesures en pas/coudées depuis l’angle Est.',
      'Présence fréquente de gravures géométriques sur dalles calcaires planes.',
    ],
    regionalFalsePositivesAr: [
      'المطامير الفلاحية الحديثة للحبوب (غير الأثرية)',
      'الأنابيب الفلاحية المدفونة وأسلاك الري في سهول دكالة الخصبة',
    ],
    regionalFalsePositivesFr: [
      'Silos agricoles modernes récents (non anciens)',
      'Conduites d’irrigation enterrées dans les parcelles cultivées',
    ],
    archiveSummaryAr:
      'تربة دكالة الكلسية والخصبة مثالية لكشف المطامير والمطفيات بالمقارنة الموسمية (2 تواريخ) وبصمة الجير B11/B12 مع رادار Sentinel-1.',
    archiveSummaryFr:
      'Sols calcaires/tirs idéaux pour isoler matmouras et metfiyas par comparaison 2-dates, ratio chaux B11/B12 et Sentinel-1 RTC.',
  },
  {
    id: 'volubilis_fes_meknes',
    regionAr: 'سايس ومكناس وفاس ووليلي ومولاي إدريس زرهون',
    regionFr: 'Saïss, Meknès, Fès, Volubilis & Zerhoun',
    bounds: [-6.1, 33.4, -4.4, 34.4],
    historicalPeriodsAr: 'الموريطانية الرومانية · الأدارسة · المرينيون · الإسماعيليون',
    historicalPeriodsFr: 'Maurétanie Romaine · Idrissides · Mérinides · Période Ismaïlienne',
    typicalStructuresAr: [
      'سراديب وغرف حجرية مستطيلة وممرات مبلطة (توفري وجلات)',
      'صهاريج ومطامير إسماعيلية ومرينية واسعة تحت الأرض',
      'آبار رومانية مربعة أو دائرية مطمورة بالردم المختلط بالرماد',
    ],
    typicalStructuresFr: [
      'Chambres maçonnées rectangulaires, caves voûtées et galeries (jalat)',
      'Vast silos et citernes mérinides/ismaïliennes enterrées',
      'Puits romains carrés ou circulaires comblés de remblai cendreux',
    ],
    knownTaqyidMotifsAr: [
      'تقييدات فاس وزرهون ومكناس تشير غالباً للأقواس المدفونة، السواري الحجرية، الدرج الهابط (3 أو 7 درجات)، والقبور الصخرية المنحوتة.',
    ],
    knownTaqyidMotifsFr: [
      'Les manuscrits de Fès/Zerhoun évoquent arches enfouies, escaliers descendants (3 ou 7 marches) et chambres taillées dans le roc.',
    ],
    regionalFalsePositivesAr: [
      'الأفران التقليدية القديمة للفخار والجير (تعطي حرارة ورماد مشابه للردم)',
      'شبكات المياه القديمة والحديثة بمحيط المدن العتيقة',
    ],
    regionalFalsePositivesFr: [
      'Anciens fours à chaux/poterie (signature thermique/cendres proche)',
      'Canalisations péri-urbaines autour des médinas',
    ],
    archiveSummaryAr:
      'أعلى كثافة للمباني والغرف الحجرية التحت-سطحية؛ التركيز على SWIR2/SWIR1 (الملاط والحجر المنحوت) والعاكسات الزاوية بـ Sentinel-1.',
    archiveSummaryFr:
      'Forte densité de maçonneries enterrées ; privilégier SWIR2/SWIR1 (mortier/pierre taillée) et réflecteurs dièdres Sentinel-1.',
  },
  {
    id: 'draa_tafilalet_souss',
    regionAr: 'درعة تافيلالت وسوس (سجلماسة · ورزازات · زاكورة · تارودانت)',
    regionFr: 'Drâa-Tafilalet & Souss (Sijilmasa · Ouarzazate · Zagora · Taroudant)',
    bounds: [-9.8, 29.2, -3.5, 31.8],
    historicalPeriodsAr: 'سجلماسة التجارية · قوافل الذهب · السعديون · القصبات الصحراوية',
    historicalPeriodsFr: 'Sijilmasa caravanière · Routes de l’or · Saadiens · Kasbahs du Sud',
    typicalStructuresAr: [
      'مخازن طينية وحجرية مدفونة تحت الرمال الجافة (اختراق مثالي بـ PALSAR-2)',
      'آبار القوافل القديمة ومطامير مبطنة بالطوب المجفف والحجر',
      'أكواخ وقصبات مطمورة بالرمال الزاحفة بطبقات ردم واضحة',
    ],
    typicalStructuresFr: [
      'Structures en pisé/pierre enfouies sous sable sec (pénétration optimale PALSAR-2)',
      'Anciens puits caravaniers et caves scellées sous alluvions',
      'Fondations de kasbahs ensablées à fort contraste radar L-Band',
    ],
    knownTaqyidMotifsAr: [
      'التقييدات الصحراوية وسوسية تعتمد على «الأكادير» (المخزن الجماعي)، «الخطارة»، «الرجم الحجري»، ومسارات القوافل ومغيب الشمس.',
    ],
    knownTaqyidMotifsFr: [
      'Les traditions du Sud/Souss renvoient aux agadirs (greniers fortifiés), cairns (rjem), khettaras et repères d’axes caravaniers.',
    ],
    regionalFalsePositivesAr: [
      'تمعدن الحديد والمنغنيز الطبيعي في الصخور الصحراوية الداكنة',
      'السبخات المالحة التي تشوش على أجهزة الحث النبضي إذا ارتفع الملح',
    ],
    regionalFalsePositivesFr: [
      'Minéralisation naturelle fer/manganèse des roches désertiques',
      'Sebkhas salines perturbant la conductivité de surface',
    ],
    archiveSummaryAr:
      'التربة الرملية الجافة تمنح رادار ALOS PALSAR-2 (موجة L 23.6 سم) أقصى عمق اختراق (2–3.5 م) مع دقة عالية لحرارة الليل والنهار.',
    archiveSummaryFr:
      'Sols secs et sableux offrant une pénétration maximale au radar ALOS PALSAR-2 L-Band (2–3.5 m) et un fort contraste thermique.',
  },
  {
    id: 'rif_taza_middle_atlas',
    regionAr: 'الريف وتازة والأطلس المتوسط (تازة · صفرو · أزرو · خنيفرة · شفشاون)',
    regionFr: 'Rif, Taza & Moyen Atlas (Taza · Sefrou · Azrou · Khénifra · Chefchaouen)',
    bounds: [-6.4, 32.5, -2.2, 35.8],
    historicalPeriodsAr: 'المرابطون · الموحدون · المرينيون · الحصون الجبلية والمغارات الكارستية',
    historicalPeriodsFr: 'Almoravides · Almohades · Mérinides · Forteresses & cavités karstiques',
    typicalStructuresAr: [
      'مغارات وتوفري كارستية معدلة بشرياً بمداخل مغلقة بالحجر والملاط',
      'مطامير جبلية محفورة في الصخر الكلسي ومغطاة ببلاطات حجرية',
      'خزائن الحصون الجبلية والخنادق الدفاعية القديمة',
    ],
    typicalStructuresFr: [
      'Grottes/toufri karstiques aménagées à entrées scellées au mortier',
      'Matmouras rupestres couvertes de dalles calcaires',
      'Réserves de forteresses de crête et galeries taillées',
    ],
    knownTaqyidMotifsAr: [
      'التقييدات الجبلية تذكر «الكاف المسدود»، «البلاطة المربعة»، «الدرج الصخري»، والينابيع الموسمية وتوجه المدخل نحو الشرق أو الجنوب الشرقي.',
    ],
    knownTaqyidMotifsFr: [
      'Les récits de montagne citent la grotte scellée (kef), la dalle taillée et les entrées abritées orientées Est / Sud-Est.',
    ],
    regionalFalsePositivesAr: [
      'الشقوق الكارستية والكهوف الطبيعية غير المعدلة بشرياً (يجب فحص الجير والردم B11/B12)',
      'الغطاء الغابوي الكثيف يضعف المستشعر البصري ويتطلب الاعتماد على الرادار L-Band + C-Band',
    ],
    regionalFalsePositivesFr: [
      'Cavités karstiques 100% naturelles (à filtrer via mortier/chaux B11/B12)',
      'Couvert forestier dense nécessitant la priorité radar L-Band + C-Band',
    ],
    archiveSummaryAr:
      'تضاريس جبلية وكارستية؛ ضرورة تفعيل دمج المسار الصاعد والهابط (Sentinel-1 Asc+Desc) و OpenTopography DEM لإزالة ظلال الجبال وكشف المداخل.',
    archiveSummaryFr:
      'Relief montagneux/karstique : privilégier la fusion Sentinel-1 Asc+Desc anti-ombres et OpenTopography DEM pour isoler les entrées.',
  },
];

export function lookupMoroccoRegionalArchive(lat: number, lon: number): RegionalArchiveRecord {
  for (const rec of MOROCCO_REGIONAL_ARCHIVES) {
    const [w, s, e, n] = rec.bounds;
    if (lon >= w && lon <= e && lat >= s && lat <= n) {
      return rec;
    }
  }
  // Nearest archive fallback by centroid distance
  let best = MOROCCO_REGIONAL_ARCHIVES[0];
  let bestDist = Infinity;
  for (const rec of MOROCCO_REGIONAL_ARCHIVES) {
    const cLon = (rec.bounds[0] + rec.bounds[2]) / 2;
    const cLat = (rec.bounds[1] + rec.bounds[3]) / 2;
    const d = Math.hypot(lat - cLat, lon - cLon);
    if (d < bestDist) {
      bestDist = d;
      best = rec;
    }
  }
  return best;
}

export function recommendSatellitesForSite(params: {
  lat: number;
  lon: number;
  meanSlopeDeg?: number;
  meanNdvi?: number;
  meanNdwi?: number;
  targetClass?: ReferenceMatchClass;
}): SatelliteRecommendation {
  const { lat, lon, meanSlopeDeg = 12, meanNdvi = 0.22, meanNdwi = -0.1, targetClass = 'all' } = params;

  const isAridSouth = lat < 31.1 || lon > -4.8 || (meanNdvi < 0.14 && meanNdwi < -0.15);
  const isMountainous = meanSlopeDeg >= 16 || (lat >= 30.8 && lat <= 31.6 && lon >= -8.5 && lon <= -6.8);
  const isDenseVegetation = meanNdvi >= 0.36;

  if (isMountainous) {
    return {
      terrainTypeAr: 'تضاريس جبلية ومنحدرات صخرية (الأطلس / الريف)',
      terrainTypeFr: 'Relief montagneux & versants rocheux (Atlas / Rif)',
      recommendedSatellites: ['sentinel2', 'sentinel1_sar', 'alos_palsar', 'cop_dem', 'landsat_thermal'],
      recommendedPrecision: 'ultra_forensic',
      primaryLayer: targetClass === 'toufri_jalat' ? 'sentinel1_sar' : 'anomaly',
      secondaryLayer: 'geophysical',
      rationaleAr:
        'في الجبال تسبب المنحدرات ظلالاً رادارية؛ لذا يُفرض تفعيل Sentinel-1 بالدمج المزدوج (صاعد+هابط) مع OpenTopography DEM لعزل المنحدرات وكشف التوفري والمداخل الجانبية، مدعوماً بـ PALSAR-2 و Sentinel-2.',
      rationaleFr:
        'En zone montagneuse, les pentes génèrent des ombres radar : activer impérativement Sentinel-1 RTC (fusion Asc+Desc) + OpenTopography DEM pour isoler les galeries/entrées latérales, complété par PALSAR-2 et Sentinel-2.',
      satNotes: [
        {
          id: 'sentinel1_sar',
          priority: 'essential',
          reasonAr: 'ضروري جداً: دمج المسار الصاعد والهابط يزيل ظلال الجبال ويكشف مداخل التوفري.',
          reasonFr: 'Indispensable : la fusion Asc+Desc élimine les ombres radar et détecte les entrées.',
        },
        {
          id: 'cop_dem',
          priority: 'essential',
          reasonAr: 'ضروري جداً: يعزل المنحدرات فوق 28° ويكشف المصاطب والمطامير المحفورة.',
          reasonFr: 'Indispensable : masque les pentes >28° et isole replats et micro-dépressions.',
        },
        {
          id: 'alos_palsar',
          priority: 'essential',
          reasonAr: 'يخترق الردم الصخري الجاف والغابات الخفيفة (موجة 23.6 سم).',
          reasonFr: 'Pénètre les éboulis secs et le couvert arboré léger (onde L 23.6 cm).',
        },
        {
          id: 'sentinel2',
          priority: 'recommended',
          reasonAr: 'يكشف الجير والملاط (B11/B12) حول أبواب المغارات والمطامير.',
          reasonFr: 'Détecte chaux et mortiers (B11/B12) autour des entrées scellées.',
        },
        {
          id: 'landsat_thermal',
          priority: 'recommended',
          reasonAr: 'يرصد الفرق الحراري بين الفجوات العميقة والصخر المحيط.',
          reasonFr: 'Capte le contraste thermique entre cavités profondes et roche encaissante.',
        },
      ],
      avoidErrorTipsAr: [
        'تجنب الاعتماد على طبقة واحدة فقط في المنحدرات؛ تحقق دائماً من تطابق Sentinel-1 مع طبقة الجير B11/B12.',
        'ابحث عن المدخل دائماً في الجهة الأقل انحداراً أو نحو الشرق/الجنوب الشرقي (حسب تحليل الأبواب).',
      ],
      avoidErrorTipsFr: [
        'Ne jamais se fier à une seule couche sur pente forte ; croiser Sentinel-1 avec Argile/Chaux B11/B12.',
        'Vérifier la zone d’entrée du côté le moins abrupt ou selon le vecteur porte calculé.',
      ],
    };
  }

  if (isAridSouth) {
    return {
      terrainTypeAr: 'تربة جافة أو شبه صحراوية (الجنوب / درعة / سوس / الهضاب الجافة)',
      terrainTypeFr: 'Sol aride / semi-désertique (Sud / Drâa / Souss / Plateaux secs)',
      recommendedSatellites: ['alos_palsar', 'sentinel2', 'landsat_thermal', 'sentinel1_sar', 'cop_dem'],
      recommendedPrecision: 'ultra_forensic',
      primaryLayer: targetClass === 'well' ? 'ndwi' : 'palsar',
      secondaryLayer: 'thermal',
      rationaleAr:
        'التربة الجافة تمنح رادار ALOS PALSAR-2 (موجة L) أعمق اختراق حقيقي يصل إلى 3 أمتار تحت الرمل والردم، ويُظهر القمر الحراري Landsat-8/9 أعلى تباين ليلي/نهاري للفراغات والدفائن.',
      rationaleFr:
        'En sol sec, ALOS PALSAR-2 (L-Band) atteint sa pénétration maximale (jusqu’à 3 m sous sable/remblai) et Landsat-8/9 Thermique révèle un contraste jour/nuit optimal sur les cavités.',
      satNotes: [
        {
          id: 'alos_palsar',
          priority: 'essential',
          reasonAr: 'الأقوى في التربة الجافة: يخترق 1.5 إلى 3.5 متر لكشف الجدران والمطامير والآبار.',
          reasonFr: 'Optimal en sol sec : pénètre 1.5 à 3.5 m pour révéler murs, puits et cavités.',
        },
        {
          id: 'landsat_thermal',
          priority: 'essential',
          reasonAr: 'تباين حراري ليلي/نهاري واضح جداً + كشف هالات أكاسيد المعادن.',
          reasonFr: 'Contraste thermique jour/nuit maximal + détection des halos d’oxydes.',
        },
        {
          id: 'sentinel2',
          priority: 'essential',
          reasonAr: 'يكشف الرطوبة الموضعية للآبار (NDWI) وبصمة الطوب والجير (SWIR).',
          reasonFr: 'Détecte l’humidité résiduelle des puits (NDWI) et remblais de chaux (SWIR).',
        },
        {
          id: 'sentinel1_sar',
          priority: 'recommended',
          reasonAr: 'يؤكد الزوايا الحجرية والأساسات المدفونة تحت الطبقة السطحية.',
          reasonFr: 'Confirme les arêtes maçonnées et fondations enfouies.',
        },
        {
          id: 'cop_dem',
          priority: 'recommended',
          reasonAr: 'يكشف الرجوم والتلال الأثرية والانخفاضات الدقيقة في الهضاب.',
          reasonFr: 'Met en évidence tertres, cairns et micro-cuvettes.',
        },
      ],
      avoidErrorTipsAr: [
        'انتبه للسبخات المالحة وصخور الحديد السوداء في الصحراء؛ قارن دائماً بطبقة الأكاسيد والحرارة.',
        'للبحث عن الآبار المطمورة في المناطق الجافة، راقب بقعة رطوبة دائرية صغيرة في NDWI وسط الجفاف.',
      ],
      avoidErrorTipsFr: [
        'Attention aux sebkhas salines et roches ferrugineuses : recouper Oxydes + Thermique.',
        'Pour les puits comblés en zone aride, repérer les micro-poches d’humidité circulaires en NDWI.',
      ],
    };
  }

  if (isDenseVegetation) {
    return {
      terrainTypeAr: 'سهول فلاحية أو غطاء نباتي كثيف (الغرب / دكالة / سايس)',
      terrainTypeFr: 'Plaines agricoles / couvert végétal dense (Gharb / Doukkala / Saïss)',
      recommendedSatellites: ['sentinel2', 'alos_palsar', 'sentinel1_sar', 'cop_dem', 'landsat_thermal'],
      recommendedPrecision: 'ultra_forensic',
      primaryLayer: 'clay_carbonate',
      secondaryLayer: 'ndvi',
      rationaleAr:
        'الغطاء النباتي يكشف «العلامات المحصولية» (Cropmarks) فوق المطامير والأساسات عبر Sentinel-2 (NDVI + مقارنة تاريخين)، بينما يخترق PALSAR-2 و Sentinel-1 الغطاء النباتي مباشرة نحو التربة.',
      rationaleFr:
        'La végétation révèle les cropmarks au-dessus des murs et matmouras via Sentinel-2 (NDVI + filtre 2-dates), tandis que PALSAR-2 et Sentinel-1 traversent la canopée.',
      satNotes: [
        {
          id: 'sentinel2',
          priority: 'essential',
          reasonAr: 'ضروري: يكشف العلامات المحصولية (NDVI) ويعزل الحرث الموسمي عبر مقارنة تاريخين.',
          reasonFr: 'Indispensable : révèle les cropmarks (NDVI) et filtre le labour via 2-dates.',
        },
        {
          id: 'alos_palsar',
          priority: 'essential',
          reasonAr: 'موجة L تخترق الأشجار والمحاصيل للوصول مباشرة للتربة والمطامير.',
          reasonFr: 'La bande L traverse le couvert végétal jusqu’au sous-sol.',
        },
        {
          id: 'sentinel1_sar',
          priority: 'essential',
          reasonAr: 'لا يتأثر بالسحب ولا بالغطاء النباتي الخفيف ويكشف هبوط أسقف المطامير.',
          reasonFr: 'Insensible aux nuages ; détecte la micro-subsidence des toits de matmouras.',
        },
        {
          id: 'cop_dem',
          priority: 'recommended',
          reasonAr: 'يرصد الهبوطات الدائرية الخفيفة فوق المطامير والآبار المطمورة.',
          reasonFr: 'Isole les légères cuvettes au-dessus des matmouras et puits comblés.',
        },
        {
          id: 'landsat_thermal',
          priority: 'optional',
          reasonAr: 'مفيد أكثر في الصيف بعد الحصاد عندما تنكشف التربة.',
          reasonFr: 'Plus efficace en période sèche après récolte (sol nu).',
        },
      ],
      avoidErrorTipsAr: [
        'لا تحكم على إشارة في أرض محروثة حديثاً بدون التأكد من تفعيل التصفية الموسمية (تاريخين متعاكسين).',
        'فعّل قناع OSM لعزل البيوت والطرق وقنوات الري الحديثة تلقائياً.',
      ],
      avoidErrorTipsFr: [
        'Toujours vérifier la persistance 2-dates en zone labourée pour écarter les anomalies agricoles.',
        'Vérifier que le masque OSM exclut bien bâtiments, routes et canaux modernes.',
      ],
    };
  }

  return {
    terrainTypeAr: 'أراضي مختلطة وهضاب كلسية (توازن مثالي بين البصري والرادار)',
    terrainTypeFr: 'Plateaux calcaires & sols mixtes (équilibre optique / radar)',
    recommendedSatellites: ['sentinel2', 'alos_palsar', 'sentinel1_sar', 'landsat_thermal', 'cop_dem'],
    recommendedPrecision: 'ultra_forensic',
    primaryLayer:
      targetClass === 'well'
        ? 'ndwi'
        : targetClass === 'matmoura'
          ? 'clay_carbonate'
          : targetClass === 'toufri_jalat'
            ? 'swir2_swir1'
            : 'anomaly',
    secondaryLayer: 'palsar',
    rationaleAr:
      'التربة الكلسية المختلطة تسمح بدمج الأقمار الخمسة معاً بأعلى دقة ممكنة: Sentinel-2 للبصمة الطيفية والجير، PALSAR-2 و Sentinel-1 للعمق والفراغات، Landsat للحرارة، و OpenTopography للتضاريس.',
    rationaleFr:
      'Les plateaux calcaires mixtes permettent une fusion optimale des 5 constellations : Sentinel-2 (chaux/SWIR), PALSAR-2 + Sentinel-1 (profondeur/cavités), Landsat (thermique) et OpenTopography DEM.',
    satNotes: [
      {
        id: 'sentinel2',
        priority: 'essential',
        reasonAr: 'أساسي لمطابقة الجير والردم (B11/B12) والمقارنة الزمنية عبر Copernicus API.',
        reasonFr: 'Base spectrale (chaux/remblai B11/B12) et empilement multi-dates Copernicus.',
      },
      {
        id: 'sentinel1_sar',
        priority: 'essential',
        reasonAr: 'أساسي بوضع RTC (صاعد+هابط) لرصد الجدران والزوايا والآبار.',
        reasonFr: 'Essentiel en RTC (Asc+Desc) pour murs, arêtes et puits.',
      },
      {
        id: 'alos_palsar',
        priority: 'essential',
        reasonAr: 'اختراق عميق تحت التربة الكلسية لكشف الفراغات المغلقة.',
        reasonFr: 'Pénétration profonde en sol calcaire pour les vides scellés.',
      },
      {
        id: 'landsat_thermal',
        priority: 'recommended',
        reasonAr: 'يكشف التباين الحراري وهالات الأكاسيد المعدنية.',
        reasonFr: 'Contraste thermique IR et halos d’oxydes ferriques.',
      },
      {
        id: 'cop_dem',
        priority: 'recommended',
        reasonAr: 'تضاريس OpenTopography 30m لرصد المداخل والانخفاضات الدقيقة.',
        reasonFr: 'Relief OpenTopography 30m pour entrées et micro-dépressions.',
      },
    ],
    avoidErrorTipsAr: [
      'اعتمد فقط على الأهداف التي يتجاوز توافقها 80% عبر 3 أقمار على الأقل قبل النزول الميداني.',
      'استعمل مطابقة النوعية (آبار↔آبار، مطامير↔مطامير، توفري↔توفري) عند توفر نقاط مرجعية معروفة.',
    ],
    avoidErrorTipsFr: [
      'Ne retenir que les cibles dépassant 80% de consensus sur au moins 3 capteurs avant le terrain.',
      'Activer l’appariement par classe (Puits↔Puits, Matmoura↔Matmoura, Toufri↔Toufri) avec vos repères.',
    ],
  };
}

export function computeXpXtremHunterSettings(params: {
  soil: SoilMineralizationLevel;
  targetProfile: XtremTargetProfile;
  estimatedDepthM: number;
}): XtremHunterSettingsResult {
  const { soil, targetProfile, estimatedDepthM } = params;
  const depth = Math.max(0.8, Math.min(6, estimatedDepthM));

  let sensitivity = 92;
  let reactivity = 2;
  let autotune = 5;
  let audioThreshold = 15;
  let groundBalanceModeAr = 'ضبط يدوي + ضخ أرضي (Ground Grab) في نقطة نظيفة خالية من المعدن على بعد 5 أمتار.';
  let groundBalanceModeFr = 'Effet de sol par pompage (Ground Grab) sur zone propre à 5 m de la cible, puis verrouillage manuel.';
  let groundOffsetNoteAr = 'القيمة المرجعية: 82–88 (أرض كلسية/عادية). لا تفعّل التتبع التلقائي أثناء المسح حتى لا يمحو إشارة الهدف العميق.';
  let groundOffsetNoteFr = 'Valeur type : 82–88 (sol normal/calcaire). Désactiver le suivi automatique (Tracking OFF) pour ne pas gommer une masse profonde.';
  let ironRejectionNoteAr = 'IAR (رفض الحديد): 2 إلى 3 — يعزل المسامير والحديد السطحي الصغير دون فقدان الكتل العميقة.';
  let ironRejectionNoteFr = 'IAR (Rejet Ferreux) : 2 à 3 — élimine les petits ferreux de surface sans perdre les grosses masses profondes.';
  let coilHeightCm = '25–30 سم فوق سطح الأرض (متوازي تماماً مع التربة)';

  if (soil === 'high_iron') {
    sensitivity = 82;
    reactivity = 2.5;
    autotune = 6;
    audioThreshold = 12;
    groundBalanceModeAr = 'أرض عالية التمعدن/البازلت: ارفع الجهاز 35 سم واضبط Ground Balance بدقة، ثم أنقص 2–3 درجات يدوياً لتفادي صخور الحديد.';
    groundBalanceModeFr = 'Sol fortement minéralisé/basalte : lever le cadre à 35 cm, pomper puis baisser l’effet de sol de 2–3 points pour calmer les pierres chaudes.';
    groundOffsetNoteAr = 'انتبه: الصخور البركانية/البازلتية تعطي صوتاً واسعاً غير متماثل عند العبور بالاتجاه المعاكس.';
    groundOffsetNoteFr = 'Attention : les pierres chaudes donnent un signal asymétrique ou qui disparaît en élevant le détecteur de +30 cm.';
    ironRejectionNoteAr = 'IAR: 3 إلى 4 لتقليل تشويش أكاسيد الحديد السطحية.';
    ironRejectionNoteFr = 'IAR : 3 à 4 pour rejeter les oxydes ferreux de surface.';
    coilHeightCm = '30–35 سم ثابتة (لتجاوز طبقة التمعدن السطحي)';
  } else if (soil === 'wet_saline') {
    sensitivity = 78;
    reactivity = 2;
    autotune = 6;
    audioThreshold = 11;
    groundBalanceModeAr = 'أرض رطبة أو مالحة: خفّض الحساسية إلى 78 واضبط التوازن الأرضي على 70–76 مع تفعيل تقليل ضجيج الملح في DEUS II.';
    groundBalanceModeFr = 'Sol humide/salin : réduire la sensibilité à 78, effet de sol bas (70–76) et stabiliser le seuil audio.';
    groundOffsetNoteAr = 'الرطوبة تزيد موصلية التربة؛ امشِ ببطء وثبات لتجنب تغيّر الارتفاع.';
    groundOffsetNoteFr = 'L’humidité augmente la conductivité ; maintenir une hauteur absolument constante.';
    ironRejectionNoteAr = 'IAR: 3 مع إعادة التصفير (Retune) كل 4 أمتار.';
    ironRejectionNoteFr = 'IAR : 3 avec appui Retune (rééquilibrage) tous les 4 mètres.';
    coilHeightCm = '30 سم ثابتة بدون ميلان';
  } else if (soil === 'moderate') {
    sensitivity = 88;
    reactivity = 2;
    autotune = 5;
    audioThreshold = 14;
    groundOffsetNoteAr = 'أرض طينية/حمراء متوسطة التمعدن: القيمة المثالية للتوازن 78–84 مع إبقاء الجهاز أفقياً تماماً.';
    groundOffsetNoteFr = 'Sol argileux moyennement minéralisé : effet de sol 78–84, cadre strictement parallèle au sol.';
  }

  if (targetProfile === 'large_chest_deep' || depth >= 3.2) {
    sensitivity = Math.min(95, sensitivity + 3);
    reactivity = Math.max(1.5, reactivity - 0.5);
    autotune = Math.max(3, autotune - 1);
  } else if (targetProfile === 'cavity_with_metal') {
    autotune = Math.min(7, autotune + 1);
    ironRejectionNoteAr += ' (ملاحظة: Xtrem Hunter يكشف المعادن الكبيرة ولا يكشف الفراغ الفارغ — استعمل الأسياخ أولاً لتحديد الفراغ والمدخل، ثم مرر Xtrem Hunter فوق المركز لتأكيد وجود معدن داخل الفراغ).';
    ironRejectionNoteFr += ' (Important : le Xtrem Hunter détecte les masses métalliques, pas les cavités vides — confirmer le vide et l’entrée aux baguettes puis passer le Xtrem Hunter pour valider une masse métallique interne).';
  }

  const expectedDepthM =
    targetProfile === 'large_chest_deep'
      ? '2.5 م – 5.0 م (حسب حجم الكتلة المعدنية)'
      : targetProfile === 'cavity_with_metal'
        ? '1.5 م – 4.0 م (كتلة معدنية داخل فراغ/مطمورة)'
        : '1.2 م – 3.5 م (دفينة معدنية متوسطة إلى كبيرة)';

  return {
    sensitivity,
    reactivity,
    autotune,
    audioThreshold,
    groundBalanceModeAr,
    groundBalanceModeFr,
    groundOffsetNoteAr,
    groundOffsetNoteFr,
    ironRejectionNoteAr,
    ironRejectionNoteFr,
    coilHeightCm,
    expectedDepthM,
    sweepProtocolAr: [
      '1. قبل التشغيل: انزع كل ما هو معدني من ملابسك (ساعة، حزام، مفاتيح، حذاء بنعل معدني، هاتف على بعد 1.5م على الأقل).',
      '2. شغّل DEUS II على برنامج Xtrem Hunter (FMF Non-Motion) واضغط التصفير (Retune) والهيكل مرفوع عن الأرض في منطقة نظيفة.',
      '3. امشِ بخطوط مستقيمة متوازية داخل شبكة التوقيع 1m×1m (شرق→غرب ثم شمال→جنوب) مع الحفاظ على ارتفاع ثابت وتوازي تام مع الأرض.',
      '4. عند التقاط ذروة إشارة على شاشة الرسم البياني (3D/2D): علّم النقطة بحجر، ثم أعد العبور عمودياً بزاوية 90° للتأكد أن المركز يتقاطع في نفس المتر المربع.',
      '5. اختبار العمق الحقيقي (اختبار الرفع): ارفع الجهاز +40 سم وأعد المرور فوق النقطة؛ إذا استمرت الإشارة بقوة متناسقة فالهدف عميق وكبير، أما إذا اختفت فجأة فالهدف سطحي صغير أو صخرة ساخنة.',
    ],
    sweepProtocolFr: [
      '1. Zéro métal sur l’opérateur : retirer montre, ceinture, clés, chaussures coquées et éloigner le téléphone.',
      '2. Lancer le programme Xtrem Hunter (FMF Non-Motion) sur la télécommande DEUS II et effectuer un Retune en zone neutre.',
      '3. Balayer en lignes droites parallèles sur la grille 1m×1m (Est→Ouest puis Nord→Sud) à hauteur parfaitement constante.',
      '4. Sur un pic graphique net : marquer le sommet, puis croiser à 90° pour vérifier la superposition exacte du centre.',
      '5. Test d’élévation (+40 cm) : si le signal reste net et large en hauteur, la masse est profonde et volumineuse ; s’il disparaît brutalement, il s’agit d’un débris superficiel ou d’une pierre chaude.',
    ],
    antiErrorRulesAr: [
      'لا تمِل الذراع للأعلى أو للأسفل أثناء المشي: أي تغيير بمقدار 10 سم في الارتفاع يخلق إشارة كاذبة في وضع Non-Motion.',
      'لا تحفر على إشارة تظهر في اتجاه واحد فقط؛ الهدف الحقيقي يعطي قمة متناظرة في المحورين X و Y.',
      'استعمل دائماً جهاز قرص عادي (أو Pinpointer/DEUS II بالقرص) لفحص أول 40 سم من التربة للتأكد من عدم وجود صفيحة حديد أو علبة سطحية قبل الحفر العميق.',
      'لا تخلط بين دور الأسياخ (رسم حدود الفراغ والمدخل) ودور Xtrem Hunter (التأكيد الفيزيائي لوجود كتلة معدنية عميقة).',
    ],
    antiErrorRulesFr: [
      'Ne jamais incliner ni faire osciller le détecteur en marchant : une variation de 10 cm génère un faux pic en mode Non-Motion.',
      'Ne jamais valider un pic unidirectionnel : une vraie cible donne un sommet symétrique sur les axes X et Y.',
      'Toujours contrôler les 40 premiers cm avec un disque classique avant d’interpréter un gros signal profond (écarter tôle/ferraille de surface).',
      'Respecter la séparation des rôles : Baguettes/Satellite pour délimiter le vide et la porte, Xtrem Hunter pour valider la masse métallique.',
    ],
  };
}

export const ASYAKH_FIELD_STEPS: AsyakhStep[] = [
  {
    step: 1,
    titleAr: 'مواصفات الأسياخ وتجهيز الجسم (التفريغ والتوازن)',
    titleFr: 'Préparation des baguettes (L-Rods) & neutralisation',
    actionAr:
      'استعمل سيخين من النحاس الأحمر الصافي بطول 50–60 سم وقطر 4 مم، مع مقبض بطول 12–14 سم داخل أنبوب عازل حر الدوران. انزع المعادن والهاتف، امسك السيخين بزاوية 90° متوازيين أمام الصدر بارتخاء تام دون شدّ المعصم، وتنفس بهدوء.',
    actionFr:
      'Utiliser deux baguettes en cuivre pur (50–60 cm, Ø 4 mm, poignée 12–14 cm dans manchon libre). Retirer tout métal/téléphone, tenir parallèlement à l’horizontale devant le thorax, poignets détendus sans crispation.',
    verificationAr: 'تأكد أن السيخين يبقيان متوازيين تماماً عند المشي فوق أرض طبيعية مفتوحة بعيدة عن الهدف.',
    verificationFr: 'Vérifier la parfaite stabilité parallèle en marchant sur un sol neutre hors cible.',
  },
  {
    step: 2,
    titleAr: 'الالتقاط الأولي للفراغ (دخول حدود المطمورة أو التوفري)',
    titleFr: 'Détection de la bordure du vide (entrée en zone de cavité)',
    actionAr:
      'ابدأ المشي ببطء وثبات من خارج مربع التوقيع 10م×10م باتجاه مركز الهدف الفضائي. عند الوصول للحافة الأولى للفراغ التحت-سطحي يبدأ السيخان بالانفراج نحو الخارج (فتح السيخين) أو التأكيس فوق الجدار الحجري للحدود ثم الانفراج فوق الفراغ.',
    actionFr:
      'Avancer lentement depuis l’extérieur de la grille 10m×10m vers le centroïde satellite. Au passage de la première paroi/bordure du vide, les baguettes s’écartent (ouverture) ou se croisent sur le mur puis s’ouvrent au-dessus du vide.',
    verificationAr: 'ضع حجراً صغيراً عند نقطة التغير الأولى دون التوقف المفاجئ، ثم واصل حتى يغلق السيخان عند الحافة المقابلة.',
    verificationFr: 'Poser un repère au premier changement franc, continuer jusqu’à la fermeture à la bordure opposée.',
  },
  {
    step: 3,
    titleAr: 'تحديد الشكل الهندسي والتمييز بين الفراغ الحقيقي والشق الطبيعي',
    titleFr: 'Tracé géométrique : vrai vide aménagé vs fissure naturelle',
    actionAr:
      'أعد العبور من الجهات الأربع (شمال، جنوب، شرق، غرب) وضع حجراً عند كل حدّ. الفراغ البشري (مطمورة، غرفة، بئر) يرسم شكلاً هندسياً منتظماً (دائري متماثل أو مستطيل بزوايا واضحة)، بينما الشقوق الصخرية والرطوبة ترسم خطوطاً عشوائية غير مغلقة.',
    actionFr:
      'Traverser depuis les 4 points cardinaux et baliser chaque bord. Une cavité anthropique (matmoura, chambre, puits) dessine une géométrie fermée régulière (cercle ou rectangle), contrairement aux fissures naturelles irrégulières.',
    verificationAr: 'اختبار التكرار المعصوب: كرر العبور من زاوية جديدة وتأكد أن الحجارة تقع على نفس المحيط بفارق أقل من 30 سم.',
    verificationFr: 'Test de répétabilité : répéter depuis un nouvel axe ; les repères doivent coïncider à ±30 cm.',
  },
  {
    step: 4,
    titleAr: 'كشف مكان الباب أو المدخل (الممر الجانبي / الدرج)',
    titleFr: 'Localisation de la porte / entrée (dromos ou puits d’accès)',
    actionAr:
      'امشِ ببطء حول المحيط الخارجي للغرفة على مسافة 50 سم خارج الحجارة المحددة للحدود (محيط كامل 360°). عند المرور أمام المدخل أو السرداب الجانبي ستجد فتحة واضحة أو انفراجاً مستمراً يمتد خارج الجدار (بعرض 0.8 إلى 1.5 متر) وغالباً ما يطابق اتجاه «تحليل الأبواب» في النظام.',
    actionFr:
      'Longer lentement le périmètre extérieur à 50 cm des repères (tour complet 360°). Devant l’entrée ou le couloir d’accès, une ouverture nette se prolonge hors du mur (0.8–1.5 m de large), à croiser avec le vecteur porte satellite.',
    verificationAr: 'تتبع امتداد الفتحة للخارج حتى تنتهي؛ هناك عادة تكون العتبة أو البلاطة المغلقة للمدخل.',
    verificationFr: 'Suivre le prolongement du couloir vers l’extérieur jusqu’à sa fermeture : zone probable du seuil scellé.',
  },
  {
    step: 5,
    titleAr: 'تقدير العمق وتأكيد المعدن بـ XP Xtrem Hunter',
    titleFr: 'Estimation de profondeur & confirmation au XP Xtrem Hunter',
    actionAr:
      'قف فوق حافة الفراغ وابتعد للخارج بخطوات متساوية حتى تعود الأسياخ لوضع التوازن الكامل — المسافة من الجدار إلى نقطة العودة تعطي تقديراً تقريبياً لعمق السقف. بعد تثبيت حدود الفراغ والمدخل، مرر جهاز XP Xtrem Hunter فوق نفس النقطة للتحقق الفيزيائي الدقيق من وجود كتلة معدنية داخلية.',
    actionFr:
      'Depuis la bordure du vide, reculer à pas réguliers jusqu’au retour neutre complet (estimation indicative du toit). Passer ensuite le XP Xtrem Hunter en croix (X/Y) pour une confirmation physique objective d’une masse métallique.',
    verificationAr: 'لا تعتمد على الأسياخ وحدها في قرار الحفر؛ يجب تطابق (القمر >80% + هندسة الفراغ + قراءة Xtrem Hunter).',
    verificationFr: 'Ne jamais décider sur les baguettes seules : exiger la convergence Satellite (>80%) + géométrie + Xtrem Hunter.',
  },
];

export const XTREM_HUNTER_WORKFLOW_STEPS: XtremWorkflowStage[] = [
  {
    stage: 'A',
    titleAr: 'التجميع والتوازن الميكانيكي (قبل الوصول للموقع)',
    titleFr: 'Assemblage & équilibrage mécanique',
    detailsAr:
      'ثبّت الصندوق الأمامي والخلفي بإحكام على العصا التلسكوبية بدون أي اهتزاز، واشحن البطارية وجهاز التحكم DEUS II بالكامل، وتحقق من اقتران السماعات والملف المزدوج FMF.',
    detailsFr:
      'Verrouiller solidement les deux antennes FMF sans jeu mécanique, charger la télécommande DEUS II et le casque, et vérifier l’appairage Xtrem Hunter.',
  },
  {
    stage: 'B',
    titleAr: 'تطهير المشغّل والمحيط من المعادن السطحية',
    titleFr: 'Purge métallique de l’opérateur et de la surface',
    detailsAr:
      'أي مفتاح أو هاتف أو حزام معدني أو أسلاك سياج على بعد 3 أمتار يشوّش على الملف الخلفي. افحص أولاً السطح بقرص عادي أو عينياً لإبعاد العلب والأسلاك.',
    detailsFr:
      'Tout objet métallique sur l’opérateur ou clôture à moins de 3 m perturbe l’antenne arrière. Nettoyer les ferrailles de surface avant le passage.',
  },
  {
    stage: 'C',
    titleAr: 'الموازنة الأرضية (Ground Balance) وإعادة التصفير (Retune)',
    titleFr: 'Effet de sol (Ground Balance) & Retune',
    detailsAr:
      'قف في منطقة نظيفة خارج الهدف بـ 5 أمتار، اختر التوازن الأرضي اليدوي، واضغط Retune والجهاز في ارتفاع العمل (25–30 سم) متوازياً تماماً مع الأرض.',
    detailsFr:
      'Se placer en zone neutre à 5 m, régler l’effet de sol puis effectuer un Retune à hauteur exacte de travail (25–30 cm), cadre strictement horizontal.',
  },
  {
    stage: 'D',
    titleAr: 'المسح الشبكي المتقاطع فوق شبكة 1m × 1m',
    titleFr: 'Balayage quadrillé croisé sur la grille 1m × 1m',
    detailsAr:
      'امسح مربع 10م×10م بخطوط متوازية متباعدة بـ 1 متر في اتجاه X ثم أعد المسح عمودياً في اتجاه Y، وسجل أعلى قمة متكررة في المحورين على شاشة الرسم البياني.',
    detailsFr:
      'Balayer la zone 10m×10m par couloirs de 1 m en axe X puis croiser en axe Y ; noter le sommet récurrent sur l’affichage graphique non-motion.',
  },
  {
    stage: 'E',
    titleAr: 'بروتوكول منع الخطأ (اختبار الرفع + فحص الحديد IAR)',
    titleFr: 'Protocole anti-erreur (Test d’élévation + IAR)',
    detailsAr:
      'أجرِ اختبار الرفع +40 سم للتمييز بين الصفيحة السطحية والكتلة العميقة، وتحقق من مؤشر IAR لعزل الحديد، وتأكد من تطابق النقطة مع مركز التوقيع الفضائي.',
    detailsFr:
      'Réaliser le test d’élévation (+40 cm) pour distinguer débris superficiel et masse profonde, contrôler l’IAR et valider l’alignement avec la grille satellite.',
  },
];

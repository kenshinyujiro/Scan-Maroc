import type { SubsurfaceShapeKind } from '../types/geospatial';

export type SignCategoryId =
  | 'cupule'
  | 'runnel'
  | 'crescent'
  | 'triangle'
  | 'square'
  | 'arrow'
  | 'footprint'
  | 'cross'
  | 'zoomorphic'
  | 'survey_pin';

export type RockSurfacePlane =
  | 'horizontal_flat'
  | 'vertical_cliff'
  | 'sloped_boulder'
  | 'cave_wall';

export type SignAccompaniment =
  | 'none'
  | 'runnel_outflow'
  | 'small_dot_fingerprint'
  | 'double_cupule'
  | 'water_source_near';

export interface SignCatalogEntry {
  id: SignCategoryId;
  nameAr: string;
  nameFr: string;
  eraAr: string;
  eraFr: string;
  typologyAr: string;
  typologyFr: string;
  expectedShape: SubsurfaceShapeKind;
  /** Heuristic field-survey multiplier (meters per cm of carved dimension) */
  distanceFactorMin: number;
  distanceFactorMax: number;
  recommendedSensorsAr: string;
  recommendedSensorsFr: string;
  descriptionAr: string;
  descriptionFr: string;
  keywords: string[];
}

export interface ObservedSignInput {
  signId: SignCategoryId;
  sizeCm: number;
  depthCm: number;
  azimuthDeg: number;
  rockPlane: RockSurfacePlane;
  accompaniment: SignAccompaniment;
  anchorLat: number;
  anchorLon: number;
  notes?: string;
}

export interface AnalyzedSignReport {
  id: string;
  createdAt: string;
  input: ObservedSignInput;
  catalog: SignCatalogEntry;
  estDistanceMinM: number;
  estDistanceMaxM: number;
  estDistanceMidM: number;
  projectedLat: number;
  projectedLon: number;
  cardinalAr: string;
  cardinalFr: string;
  reliabilityPct: number;
  analysisAr: string;
  analysisFr: string;
}

export const SIGNS_CATALOG: SignCatalogEntry[] = [
  {
    id: 'cupule',
    nameAr: 'الجرن الدائري / المخروطي',
    nameFr: 'Cupule Circulaire / Conique',
    eraAr: 'روماني · بيزنطي · مغاربي قديم',
    eraFr: 'Romain · Byzantin · Maghreb ancien',
    typologyAr: 'دلالة على بئر، مطمورة، أو مدفن صخري قريب',
    typologyFr: 'Indice de puits, matmoura ou cavité funéraire proche',
    expectedShape: 'circular_cavity',
    distanceFactorMin: 0.65,
    distanceFactorMax: 0.95,
    recommendedSensorsAr: 'رادار PALSAR-2 + تدرج DEM + حراري Landsat',
    recommendedSensorsFr: 'Radar PALSAR-2 + DEM + Thermique Landsat',
    descriptionAr:
      'حفرة دائرية منحوتة بانتظام في الصخر الثابت. يُدرس قطرها وعمقها وميل جدارها الداخلي؛ إذا اقترنت بسيال أو بصمة تُحدد اتجاه المعاينة الأولي.',
    descriptionFr:
      'Cavité circulaire taillée dans la roche mère. Son diamètre, sa profondeur et un éventuel canal (runnel) servent à orienter le relevé géophysique.',
    keywords: ['جرن', 'جرون', 'جورن', 'حفرة دائرية', 'cupule', 'bassin circulaire'],
  },
  {
    id: 'runnel',
    nameAr: 'السيال الصخري (المجرى التوجيهي)',
    nameFr: 'Rigole / Canal Gravé (Sayal)',
    eraAr: 'متوسطي · قروي وتحصينات قديمة',
    eraFr: 'Méditerranéen · Hydraulique & repérage',
    typologyAr: 'توجيه لمسرب مائي، ممر تحت أرضي أو مدخل سرداب',
    typologyFr: 'Orientation vers canal hydraulique ou galerie souterraine',
    expectedShape: 'linear_gallery',
    distanceFactorMin: 0.45,
    distanceFactorMax: 0.78,
    recommendedSensorsAr: 'رادار Sentinel-1 C-SAR + PALSAR-2 L-Band',
    recommendedSensorsFr: 'Sentinel-1 C-SAR + PALSAR-2 L-Band',
    descriptionAr:
      'قناة محفورة طولياً في الصخر. ينبغي التمييز بدقة بين الشقوق التكتونية الطبيعية والسيالات المنتظمة الحواف ذات اتجاه مصب واضح.',
    descriptionFr:
      'Sillon gravé dans la roche. Il faut toujours distinguer une diaclase géologique naturelle d’une rigole anthropique régulière.',
    keywords: ['سيال', 'سيالات', 'قناة صخرية', 'مجرى محفور', 'rigole', 'canal gravé'],
  },
  {
    id: 'square',
    nameAr: 'الجرن المربع / المستطيل',
    nameFr: 'Cupule Carrée / Rectangulaire',
    eraAr: 'روماني · إسلامي مبكر · قصبات',
    eraFr: 'Romain · Islamique ancien · Kasbahs',
    typologyAr: 'غرفة صخرية، قبو بناء، أو قاعدة معلم معماري',
    typologyFr: 'Chambre taillée, caveau maçonné ou base architecturale',
    expectedShape: 'rectangular_chamber',
    distanceFactorMin: 0.55,
    distanceFactorMax: 0.85,
    recommendedSensorsAr: 'Sentinel-2 SWIR + Sentinel-1 SAR + DEM 30m',
    recommendedSensorsFr: 'Sentinel-2 SWIR + Sentinel-1 SAR + DEM 30m',
    descriptionAr:
      'نحت هندسي بزوايا قائمة يظهر غالباً قرب أساسات المباني الحجرية أو مداخل الغرف المنحوتة في الصخر الجيري.',
    descriptionFr:
      'Entaille géométrique à angles droits fréquente près des fondations antiques ou des entrées de chambres rupestres.',
    keywords: ['مربع', 'مستطيل', 'جرن مربع', 'جرن مستطيل', 'carré gravé', 'rectangulaire'],
  },
  {
    id: 'triangle',
    nameAr: 'إشارة المثلث المحفور',
    nameFr: 'Triangle Gravé',
    eraAr: 'فينيقي · روماني · تراث حدودي',
    eraFr: 'Phénicien · Romain · Bornage ancien',
    typologyAr: 'تثليث معماري، نقطة تقاطع ثلاثية أو مدفن مغلق',
    typologyFr: 'Triangulation topographique ou structure close',
    expectedShape: 'rectangular_chamber',
    distanceFactorMin: 0.72,
    distanceFactorMax: 1.05,
    recommendedSensorsAr: 'PALSAR-2 + أكاسيد الحديد Landsat + SWIR',
    recommendedSensorsFr: 'PALSAR-2 + Oxydes Landsat + SWIR',
    descriptionAr:
      'يُقاس الضلع المختلف أو الرأس المميز للمثلث لتقدير زاوية المعاينة؛ شائع أيضاً كعلامة حدود أراضٍ تاريخية ومساحات زراعية قديمة.',
    descriptionFr:
      'Le sommet distinctif sert de repère d’orientation ; également très répandu comme borne foncière historique.',
    keywords: ['مثلث', 'مثلث محفور', 'triangle'],
  },
  {
    id: 'crescent',
    nameAr: 'الهلال (النفر أو الحفر)',
    nameFr: 'Croissant Gravé / En Relief',
    eraAr: 'مغاربي · أندلسي · عثماني/سعدي',
    eraFr: 'Maghrébin · Andalou · Période Saadienne',
    typologyAr: 'معلم طريق قوافل، ضريح تاريخي أو مخزن محفوظ',
    typologyFr: 'Repère de piste caravanière, sanctuaire ou dépôt ancien',
    expectedShape: 'compact_deposit',
    distanceFactorMin: 0.7,
    distanceFactorMax: 1.1,
    recommendedSensorsAr: 'أكاسيد الحديد Landsat + حراري TIRS-2 + SWIR',
    recommendedSensorsFr: 'Oxydes Landsat + Thermique TIRS-2 + SWIR',
    descriptionAr:
      'علامة قوسية تُقرأ وفق فتحة الهلال أو النجمة/البصمة المرافقة له. تتطلب التحقق من ارتباطها بمحراب أو طريق تاريخي مجاور.',
    descriptionFr:
      'Symbole arqué lu selon l’ouverture des cornes ou un point compagnon ; toujours vérifier le lien avec une piste ou un édifice ancien.',
    keywords: ['هلال', 'قمر', 'هلال ونجمة', 'croissant'],
  },
  {
    id: 'arrow',
    nameAr: 'السهم التوجيهي',
    nameFr: 'Flèche Directionnelle',
    eraAr: 'عسكري · قافلي · مساحي قديم',
    eraFr: 'Militaire · Caravanier · Topographique',
    typologyAr: 'إشارة مسار مباشر نحو معلم أو فجوة على نفس المحور',
    typologyFr: 'Direction directe vers un repère ou une cavité dans l’axe',
    expectedShape: 'linear_gallery',
    distanceFactorMin: 0.85,
    distanceFactorMax: 1.35,
    recommendedSensorsAr: 'Sentinel-2 SWIR1/NIR + DEM + Sentinel-1 SAR',
    recommendedSensorsFr: 'Sentinel-2 SWIR1/NIR + DEM + Sentinel-1 SAR',
    descriptionAr:
      'مؤشر اتجاه واضح؛ يُؤخذ السمت المغناطيسي (Azimut) على محور رأس السهم وتُقاس طول الساق بالسنتيمتر لتقدير مسافة المسح المبدئية.',
    descriptionFr:
      'Indicateur directionnel net ; l’azimut suit la pointe et la longueur de la hampe sert d’ordre de grandeur pour le rayon de scan.',
    keywords: ['سهم', 'أسهم', 'رأس سهم', 'flèche'],
  },
  {
    id: 'footprint',
    nameAr: 'إشارة القدم / البصمة الصخرية',
    nameFr: 'Empreinte de Pied / Cupule Pouce',
    eraAr: 'ما قبل التاريخ · أمازيغي · روماني',
    eraFr: 'Protohistorique · Amazigh · Romain',
    typologyAr: 'نقطة وقوف ومراقبة (موضع النظر نحو المعلم المقابل)',
    typologyFr: 'Point de stationnement et de visée vers le repère opposé',
    expectedShape: 'layered_backfill',
    distanceFactorMin: 0.6,
    distanceFactorMax: 0.95,
    recommendedSensorsAr: 'تضاريس DEM 30m + Sentinel-2 + حراري IR',
    recommendedSensorsFr: 'Relief DEM 30m + Sentinel-2 + Thermique IR',
    descriptionAr:
      'من أكثر النقوش الصخرية انتشاراً في الأطلس المغربي (تُعرف بنقوش النعال والأقدام). تشير علمياً إما لمسار عبور قديم أو لموضع وقوف لرصد معلم مقابل.',
    descriptionFr:
      'Très fréquente dans l’art rupestre de l’Atlas marocain (gravures de sandales/pieds), marquant un axe de passage ou un point d’observation.',
    keywords: ['قدم', 'دعسة', 'بصمة', 'نعل', 'empreinte', 'pied gravé'],
  },
  {
    id: 'cross',
    nameAr: 'علامة الصليب / التقاطع المتعامد',
    nameFr: 'Croix / Croisement Orthogonal',
    eraAr: 'بيزنطي · مساحي · طرق قديمة',
    eraFr: 'Byzantin · Bornage · Carrefour ancien',
    typologyAr: 'تقاطع محاور أو علامة تثبيت/حدود (مع فحص الضلع المميز)',
    typologyFr: 'Intersection d’axes ou borne de limite (vérifier la branche longue)',
    expectedShape: 'rectangular_chamber',
    distanceFactorMin: 0.68,
    distanceFactorMax: 1.0,
    recommendedSensorsAr: 'Sentinel-1 SAR + PALSAR-2 + أكاسيد الحديد',
    recommendedSensorsFr: 'Sentinel-1 SAR + PALSAR-2 + Oxydes ferriques',
    descriptionAr:
      'علامة تقاطع متعامدة قد تكون مساحية (تقاطع حدود) أو رمزية بيزنطية/متوسطية؛ يُراعى قياس الضلع الأطول عند وجود عدم تناظر.',
    descriptionFr:
      'Marque cruciforme souvent liée au bornage géométrique ou à des vestiges antiques ; on note l’orientation de la branche asymétrique.',
    keywords: ['صليب', 'زائد', 'تقاطع', 'croix'],
  },
  {
    id: 'zoomorphic',
    nameAr: 'النقوش الحيوانية (سلحفاة · عقرب · أفعى · جمل)',
    nameFr: 'Gravures Zoomorphes (Tortue · Scorpion · Serpent)',
    eraAr: 'فن صخري أطلسي · متوسطي قديم',
    eraFr: 'Art rupestre de l’Atlas · Antiquité',
    typologyAr: 'رموز بيئية/تراثية تُدرس وفق اتجاه الرأس أو الذيل والبيئة الصخرية',
    typologyFr: 'Motifs patrimoniaux étudiés selon l’orientation de la tête et le contexte rupestre',
    expectedShape: 'compact_deposit',
    distanceFactorMin: 0.75,
    distanceFactorMax: 1.2,
    recommendedSensorsAr: 'جميع الأقمار الخمسة (مسح مزدوج شامل)',
    recommendedSensorsFr: '5 Constellations (Double-Passe Complet)',
    descriptionAr:
      'تشكل النقوش الحيوانية تراثاً صخرياً محمياً بالمغرب (مثل نقوش الأطلس الكبير والجنوب). تُحلل زاوية الرأس مع مقارنة فورية بالتصوير الفضائي دون المساس بالنقش.',
    descriptionFr:
      'Patrimoine rupestre protégé au Maroc (Haut Atlas, Draa). L’orientation est croisée à distance avec l’imagerie satellitaire sans altérer la roche.',
    keywords: ['سلحفاة', 'فكرون', 'عقرب', 'أفعى', 'حنش', 'ثعبان', 'جمل', 'سمكة', 'tortue', 'scorpion', 'serpent'],
  },
  {
    id: 'survey_pin',
    nameAr: 'المسمار المعدني / الوتد الصخري',
    nameFr: 'Clou Métallique / Repère Fichés',
    eraAr: 'تاريخي متأخر · عسكري · مسح طبوغرافي',
    eraFr: 'Historique récent · Militaire · Géodésique',
    typologyAr: 'نقطة إسناد مساحية أو تثبيت قريب جداً (1 إلى 8 أمتار)',
    typologyFr: 'Point géodésique ou repère de très courte portée (1 à 8 m)',
    expectedShape: 'compact_deposit',
    distanceFactorMin: 0.25,
    distanceFactorMax: 0.55,
    recommendedSensorsAr: 'أكاسيد الحديد Landsat + SWIR2/SWIR1 + حراري',
    recommendedSensorsFr: 'Oxydes ferriques Landsat + SWIR2/SWIR1 + Thermique',
    descriptionAr:
      'وتد حديدي أو نحاسي مغروس في صخرة ثابتة. كثير منها مسامير مسح طوبوغرافي حديثة (ANCFCC)؛ يجب التحقق من القدم والصدأ والختم قبل أي افتراض تاريخي.',
    descriptionFr:
      'Broche métallique fichée dans la roche. Attention : beaucoup sont des bornes géodésiques modernes — vérifier l’ancienneté avant toute hypothèse.',
    keywords: ['مسمار', 'وتد', 'سيخ', 'حديد مغروس', 'clou', 'borne métallique'],
  },
];

function cardinalFromAzimuth(deg: number): { ar: string; fr: string } {
  const norm = ((deg % 360) + 360) % 360;
  const dirs = [
    { ar: 'شمال', fr: 'N' },
    { ar: 'شمال شرق', fr: 'NE' },
    { ar: 'شرق', fr: 'E' },
    { ar: 'جنوب شرق', fr: 'SE' },
    { ar: 'جنوب', fr: 'S' },
    { ar: 'جنوب غرب', fr: 'SO' },
    { ar: 'غرب', fr: 'O' },
    { ar: 'شمال غرب', fr: 'NO' },
  ];
  return dirs[Math.round(norm / 45) % 8];
}

/**
 * Projects a destination GPS coordinate from `(lat, lon)` along `azimuthDeg` for `distanceMeters`.
 */
export function projectPointByAzimuth(
  lat: number,
  lon: number,
  azimuthDeg: number,
  distanceMeters: number,
): { lat: number; lon: number } {
  const R = 6371000;
  const brng = (azimuthDeg * Math.PI) / 180;
  const dR = distanceMeters / R;
  const lat1 = (lat * Math.PI) / 180;
  const lon1 = (lon * Math.PI) / 180;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(dR) +
      Math.cos(lat1) * Math.sin(dR) * Math.cos(brng),
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(dR) * Math.cos(lat1),
      Math.cos(dR) - Math.sin(lat1) * Math.sin(lat2),
    );

  return {
    lat: Number(((lat2 * 180) / Math.PI).toFixed(6)),
    lon: Number(((lon2 * 180) / Math.PI).toFixed(6)),
  };
}

export function analyzeObservedSign(input: ObservedSignInput): AnalyzedSignReport {
  const catalog =
    SIGNS_CATALOG.find((item) => item.id === input.signId) ?? SIGNS_CATALOG[0];

  const safeSizeCm = Math.max(1, Math.min(200, Number(input.sizeCm) || 8));
  const safeDepthCm = Math.max(0.2, Math.min(60, Number(input.depthCm) || 2));
  const normAzimuth = ((Math.round(Number(input.azimuthDeg) || 0) % 360) + 360) % 360;

  // Plane adjustment: vertical cliff / cave wall usually implies closer target on face or directly beneath
  const planeFactor =
    input.rockPlane === 'cave_wall'
      ? 0.55
      : input.rockPlane === 'vertical_cliff'
        ? 0.75
        : input.rockPlane === 'sloped_boulder'
          ? 0.9
          : 1.0;

  const estDistanceMinM = Number(
    Math.max(1.5, safeSizeCm * catalog.distanceFactorMin * planeFactor).toFixed(1),
  );
  const estDistanceMaxM = Number(
    Math.max(estDistanceMinM + 1.5, safeSizeCm * catalog.distanceFactorMax * planeFactor).toFixed(1),
  );
  const estDistanceMidM = Number(((estDistanceMinM + estDistanceMaxM) / 2).toFixed(1));

  const projected = projectPointByAzimuth(
    input.anchorLat,
    input.anchorLon,
    normAzimuth,
    estDistanceMidM,
  );
  const cardinal = cardinalFromAzimuth(normAzimuth);

  // Reliability score reflects how well-constrained the directional & typological clues are
  let reliability = 48;
  if (input.accompaniment === 'runnel_outflow') reliability += 18;
  else if (input.accompaniment === 'small_dot_fingerprint') reliability += 15;
  else if (input.accompaniment === 'double_cupule') reliability += 12;
  else if (input.accompaniment === 'water_source_near') reliability += 10;

  if (safeDepthCm >= 1.5 && safeDepthCm <= 25) reliability += 10;
  if (input.rockPlane === 'horizontal_flat' || input.rockPlane === 'cave_wall') {
    reliability += 8;
  }
  if (input.signId === 'arrow' || input.signId === 'cupule' || input.signId === 'square') {
    reliability += 6;
  }
  const reliabilityPct = Math.max(35, Math.min(92, Math.round(reliability)));

  const accTextAr =
    input.accompaniment === 'runnel_outflow'
      ? 'وجود سيال مرافق يعزز دقة محور التوجيه بشكل واضح'
      : input.accompaniment === 'small_dot_fingerprint'
        ? 'وجود بصمة توجيهية يؤكد جهة الفحص الميداني'
        : input.accompaniment === 'double_cupule'
          ? 'اقتران الإشارة بجرن مرافق يرجح وجود معلمين متجاورين أو مدخل وممر'
          : input.accompaniment === 'water_source_near'
            ? 'قرب مصدر مائي قديم يتوافق مع أنماط الاستيطان التاريخي والمطامير'
            : 'إشارة منفردة تتطلب التحقق من عدم كونها تآكلاً صخرياً طبيعياً';

  const accTextFr =
    input.accompaniment === 'runnel_outflow'
      ? 'La rigole associée renforce nettement l’axe d’orientation'
      : input.accompaniment === 'small_dot_fingerprint'
        ? 'Le point compagnon précise le secteur de contrôle prioritaire'
        : input.accompaniment === 'double_cupule'
          ? 'L’association double suggère deux aménagements voisins ou un accès + chambre'
          : input.accompaniment === 'water_source_near'
            ? 'La proximité d’un point d’eau correspond aux zones d’habitat ancien'
            : 'Marque isolée : vérifier d’abord qu’il ne s’agit pas d’une érosion naturelle';

  const analysisAr = `قراءة علم الإشارات (${catalog.nameAr}): قياس ${safeSizeCm} سم وعمق ${safeDepthCm} سم على سمت ${normAzimuth}° (${cardinal.ar}). ${accTextAr}. نطاق المعاينة التقديري يمتد بين ${estDistanceMinM} و${estDistanceMaxM} متراً نحو الإحداثية المسقطة (\u2066${projected.lat.toFixed(6)}, ${projected.lon.toFixed(6)}\u2069) — يُنصح بمطابقتها فوراً عبر ${catalog.recommendedSensorsAr}.`;

  const analysisFr = `Lecture typologique (${catalog.nameFr}) : dimension ${safeSizeCm} cm, profondeur ${safeDepthCm} cm, azimut ${normAzimuth}° (${cardinal.fr}). ${accTextFr}. Rayon d’inspection estimé : ${estDistanceMinM}–${estDistanceMaxM} m vers (${projected.lat.toFixed(6)}, ${projected.lon.toFixed(6)}) — à croiser immédiatement via ${catalog.recommendedSensorsFr}.`;

  return {
    id: `SG-${Date.now().toString(36).slice(-4).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    input: {
      ...input,
      sizeCm: safeSizeCm,
      depthCm: safeDepthCm,
      azimuthDeg: normAzimuth,
    },
    catalog,
    estDistanceMinM,
    estDistanceMaxM,
    estDistanceMidM,
    projectedLat: projected.lat,
    projectedLon: projected.lon,
    cardinalAr: cardinal.ar,
    cardinalFr: cardinal.fr,
    reliabilityPct,
    analysisAr,
    analysisFr,
  };
}

/**
 * Automatically detects classic rock-sign mentions inside Arabic/Darija/French Taqyid text.
 */
export function detectSignsInText(rawText: string): SignCatalogEntry[] {
  if (!rawText || !rawText.trim()) return [];
  const lower = rawText.toLowerCase();
  return SIGNS_CATALOG.filter((entry) =>
    entry.keywords.some((kw) => lower.includes(kw.toLowerCase())),
  );
}

import type {
  BBox,
  LayerConfig,
  PresetZone,
  ReferencePointInput,
  SpectralLayerKey,
  ZoneSizeOption,
} from '../types/geospatial';

export const MOROCCO_DEFAULT_CENTER: [number, number] = [31.21, -7.87];
export const MOROCCO_DEFAULT_ZOOM = 14;
export const MOROCCO_DEFAULT_BBOX: BBox = metersToBbox(31.21, -7.87, 500, 500);

export const MAX_BBOX_SPAN_DEG = 0.65;
export const MIN_BBOX_SPAN_DEG = 0.0004;

export const ZONE_SIZE_OPTIONS: ZoneSizeOption[] = [
  {
    id: '100m',
    labelFr: '100 m × 100 m (10 000 m²)',
    labelAr: '100 م × 100 م (10,000 م²)',
    widthM: 100,
    heightM: 100,
  },
  {
    id: '250m',
    labelFr: '250 m × 250 m (62 500 m²)',
    labelAr: '250 م × 250 م (62,500 م²)',
    widthM: 250,
    heightM: 250,
  },
  {
    id: '500m',
    labelFr: '500 m × 500 m (250 000 m²)',
    labelAr: '500 م × 500 م (250,000 م²)',
    widthM: 500,
    heightM: 500,
  },
  {
    id: '1000m',
    labelFr: '1 km × 1 km (100 ha)',
    labelAr: '1 كم × 1 كم (100 هكتار)',
    widthM: 1000,
    heightM: 1000,
  },
  {
    id: 'custom_meters',
    labelFr: 'Dimensions personnalisées (mètres)',
    labelAr: 'أبعاد مخصصة (بالمتر)',
    widthM: 400,
    heightM: 400,
  },
];

export const LAYER_CONFIGS: Record<SpectralLayerKey, LayerConfig> = {
  anomaly: {
    id: 'anomaly',
    shortLabelFr: 'Anomalies',
    shortLabelAr: 'الشذوذ',
    labelFr: 'Carte d’Anomalies Multi-Capteurs (Z-Score)',
    labelAr: 'خريطة الشذوذ المدمجة متعددة المستشعرات',
    formula: 'Fusion(Sentinel-2 SWIR/VNIR · PALSAR · Géophysique · Thermique)',
    interpretationFr:
      'Synthèse pondérée après double filtrage (Pass 1 & Pass 2) isolant les anomalies cohérentes.',
    interpretationAr:
      'تركيب موزون بعد التصفية المزدوجة لعزل الشذوذات المؤكدة عن الخلفية الطبيعية.',
    stops: [
      { value: 0.0, color: '#000004' },
      { value: 0.8, color: '#420a68' },
      { value: 1.6, color: '#932667' },
      { value: 2.4, color: '#dd513a' },
      { value: 3.2, color: '#fcffa4' },
    ],
  },
  ndvi: {
    id: 'ndvi',
    shortLabelFr: 'NDVI',
    shortLabelAr: 'NDVI',
    labelFr: 'Sentinel-2 NDVI · Végétation & Cropmarks',
    labelAr: 'مؤشر الغطاء النباتي والعلامات المحصولية NDVI',
    formula: '(B08 - B04) / (B08 + B04)',
    interpretationFr:
      'Stress végétal négatif sur toits/murs enfouis ou vigueur positive sur fosses comblées.',
    interpretationAr:
      'يكشف الإجهاد النباتي فوق الأسقف الصخرية والجدران المدفونة أو الخصوبة الموضعية فوق الحفر.',
    stops: [
      { value: -0.2, color: '#a50026' },
      { value: 0.05, color: '#f46d43' },
      { value: 0.3, color: '#ffffbf' },
      { value: 0.58, color: '#66bd63' },
      { value: 0.85, color: '#006837' },
    ],
  },
  ndwi: {
    id: 'ndwi',
    shortLabelFr: 'NDWI',
    shortLabelAr: 'NDWI',
    labelFr: 'Sentinel-2 NDWI · Rétention Hydrique',
    labelAr: 'مؤشر الاحتفاظ بالرطوبة السطحية NDWI',
    formula: '(B03 - B08) / (B03 + B08)',
    interpretationFr:
      'Détecte les poches sèches localisées au-dessus des cavités, citernes, puits et matmouras.',
    interpretationAr:
      'يرصد الجيوب الجافة الموضعية فوق الفراغات والصهاريج والآبار والمطامير.',
    stops: [
      { value: -0.55, color: '#a50026' },
      { value: -0.25, color: '#f46d43' },
      { value: 0.0, color: '#ffffbf' },
      { value: 0.25, color: '#74add1' },
      { value: 0.55, color: '#313695' },
    ],
  },
  swir1_nir: {
    id: 'swir1_nir',
    shortLabelFr: 'SWIR1/NIR',
    shortLabelAr: 'SWIR1/NIR',
    labelFr: 'Sentinel-2 SWIR1 / NIR · Sols Remaniés',
    labelAr: 'نسبة SWIR1 / NIR لاضطراب التربة والردم',
    formula: 'B11 (1610 nm) / B08 (842 nm)',
    interpretationFr:
      'Met en évidence la terre tassée, les remaniements anciens et les zones de dessiccation.',
    interpretationAr:
      'يبرز التربة المضغوطة والردم البشري القديم وتغيرات الجفاف التحت سطحي.',
    stops: [
      { value: 0.35, color: '#000004' },
      { value: 0.8, color: '#57106e' },
      { value: 1.3, color: '#bc3754' },
      { value: 1.75, color: '#f98e09' },
      { value: 2.25, color: '#fcffa4' },
    ],
  },
  swir2_swir1: {
    id: 'swir2_swir1',
    shortLabelFr: 'SWIR2/SWIR1',
    shortLabelAr: 'SWIR2/SWIR1',
    labelFr: 'Sentinel-2 SWIR2 / SWIR1 · Maçonnerie & Chaux',
    labelAr: 'نسبة SWIR2 / SWIR1 للبناء والجير والرماد',
    formula: 'B12 (2190 nm) / B11 (1610 nm)',
    interpretationFr:
      'Distingue les concentrations de chaux, mortier, cendres et pierres taillées du substrat naturel.',
    interpretationAr:
      'يميز تركزات الجير والملاط والرماد والأحجار المهذبة عن الصخور الطبيعية المحيطة.',
    stops: [
      { value: 0.45, color: '#0d0887' },
      { value: 0.65, color: '#7e03a8' },
      { value: 0.85, color: '#cc4778' },
      { value: 1.05, color: '#f89540' },
      { value: 1.25, color: '#f0f921' },
    ],
  },
  palsar: {
    id: 'palsar',
    shortLabelFr: 'PALSAR SAR',
    shortLabelAr: 'PALSAR',
    labelFr: 'Radar PALSAR L-Band · Rétrodiffusion & Linéaments',
    labelAr: 'رادار PALSAR L-Band · الخشونة والبصمة البنيوية',
    formula: 'σ° L-Band HH/HV · Pénétration sèche & linéaments',
    interpretationFr:
      'Évalue la rugosité de surface, les réflecteurs angulaires enfouis et la cohérence linéaire.',
    interpretationAr:
      'يقيّم خشونة السطح والعاكسات الزاوية المدفونة والاستمرارية الخطية تحت الغطاء الجاف.',
    stops: [
      { value: -18.0, color: '#0d0887' },
      { value: -15.4, color: '#6a00a8' },
      { value: -12.8, color: '#b12a90' },
      { value: -10.1, color: '#e16462' },
      { value: -7.5, color: '#f0f921' },
    ],
  },
  geophysical: {
    id: 'geophysical',
    shortLabelFr: 'Géophysique',
    shortLabelAr: 'جيوفيزياء',
    labelFr: 'Dérivées Géophysiques · Micro-Relief & Courbure',
    labelAr: 'المشتقات الجيوفيزيائية · التضاريس الدقيقة والانحناء',
    formula: 'Pente · Courbure Laplacienne · Indice Linéament DEM',
    interpretationFr:
      'Identifie les micro-dépressions d’effondrement (matmouras/galeries) et tertres anthropiques.',
    interpretationAr:
      'يكشف الانخفاضات الدقيقة الناتجة عن الهبوط (المطامير/السراديب) والركام الاصطناعي.',
    stops: [
      { value: 0.0, color: '#0f172a' },
      { value: 0.25, color: '#1d4ed8' },
      { value: 0.5, color: '#10b981' },
      { value: 0.75, color: '#f59e0b' },
      { value: 1.0, color: '#ef4444' },
    ],
  },
  thermal: {
    id: 'thermal',
    shortLabelFr: 'Thermique LST',
    shortLabelAr: 'حراري LST',
    labelFr: 'Signature Thermique LST · Inertie & Contraste ΔT',
    labelAr: 'البصمة الحرارية LST · القصور الحراري وتباين ΔT',
    formula: 'ΔLST (°C) · Albédo, émissivité SWIR & éclairement DEM',
    interpretationFr:
      'Révèle les anomalies thermiques diurnes : cavités sèches ou murs retenant la chaleur différemment.',
    interpretationAr:
      'يكشف التباينات الحرارية السطحية حيث تحتفظ الفراغات الجافة أو الجدران المدفونة بالحرارة بشكل مختلف.',
    stops: [
      { value: -3.5, color: '#1e3a8a' },
      { value: -1.5, color: '#38bdf8' },
      { value: 0.0, color: '#e2e8f0' },
      { value: 1.8, color: '#f97316' },
      { value: 3.5, color: '#dc2626' },
    ],
  },
  similarity: {
    id: 'similarity',
    shortLabelFr: 'Similarité',
    shortLabelAr: 'التشابه',
    labelFr: 'Carte de Similarité · Points de Référence',
    labelAr: 'خريطة التشابه الطيفي والراداري مع نقاط المرجع',
    formula: 'exp(-0.42 · d²(S2 · PALSAR · Géophysique · LST))',
    interpretationFr:
      'Localise les secteurs présentant la plus forte similitude spectrale, radar et thermique avec les points de référence.',
    interpretationAr:
      'يحدد المواقع ذات التقارب الأعلى في البصمة الطيفية والرادارية والحرارية مع نقاط المرجع المحددة.',
    stops: [
      { value: 0.0, color: '#0f172a' },
      { value: 35.0, color: '#1e3a8a' },
      { value: 60.0, color: '#0d9488' },
      { value: 82.0, color: '#10b981' },
      { value: 100.0, color: '#fde047' },
    ],
  },
};

export const LAYER_ORDER: SpectralLayerKey[] = [
  'anomaly',
  'ndvi',
  'ndwi',
  'swir1_nir',
  'swir2_swir1',
  'palsar',
  'geophysical',
  'thermal',
  'similarity',
];

export const DEFAULT_REFERENCE_POINTS: ReferencePointInput[] = [
  { lat: 32.9426529, lon: -8.450209, label: 'R-1' },
  { lat: 32.9429674, lon: -8.4471771, label: 'R-2' },
  { lat: 32.9417685, lon: -8.4505221, label: 'R-3' },
  { lat: 32.9403208, lon: -8.4491063, label: 'R-4' },
  { lat: 32.9403884, lon: -8.4490995, label: 'R-5' },
  { lat: 32.8985153, lon: -8.4208566, label: 'R-6' },
  { lat: 32.8986612, lon: -8.4212133, label: 'R-7' },
];

export const DEFAULT_REFERENCE_POINTS_TEXT = [
  '32.9426529, -8.4502090',
  '32.9429674, -8.4471771',
  '32.9417685, -8.4505221',
  '32.9403208, -8.4491063',
  '32.9403884, -8.4490995',
  '32.8985153, -8.4208566',
  '32.8986612, -8.4212133',
].join('\n');

export const MOROCCO_PRESETS: PresetZone[] = [
  {
    id: 'atlas-ourika',
    nameFr: "Haut Atlas · Vallée de l'Ourika",
    nameAr: 'الأطلس الكبير · وادي أوريكة',
    regionFr: 'Marrakech-Safi',
    regionAr: 'مراكش-آسفي',
    recommendedLayer: 'anomaly',
    bbox: metersToBbox(31.21, -7.87, 500, 500),
    center: [31.21, -7.87],
    zoom: 15,
  },
  {
    id: 'aghmat-haouz',
    nameFr: 'Site historique d’Aghmat',
    nameAr: 'الموقع التاريخي أغمات',
    regionFr: 'Haouz · Ourika',
    regionAr: 'الحوز · أوريكة',
    recommendedLayer: 'anomaly',
    bbox: metersToBbox(31.4215, -7.8015, 500, 500),
    center: [31.4215, -7.8015],
    zoom: 15,
  },
  {
    id: 'volubilis-saiss',
    nameFr: 'Site archéologique de Volubilis',
    nameAr: 'الموقع الأثري وليلي',
    regionFr: 'Fès-Meknès',
    regionAr: 'فاس-مكناس',
    recommendedLayer: 'anomaly',
    bbox: metersToBbox(34.0725, -5.5545, 500, 500),
    center: [34.0725, -5.5545],
    zoom: 15,
  },
  {
    id: 'sijilmassa-tafilalet',
    nameFr: 'Site de Sijilmassa · Rissani',
    nameAr: 'موقع سجلماسة · الريصاني',
    regionFr: 'Drâa-Tafilalet',
    regionAr: 'درعة-تافيلالت',
    recommendedLayer: 'anomaly',
    bbox: metersToBbox(31.281, -4.277, 1000, 1000),
    center: [31.281, -4.277],
    zoom: 14,
  },
  {
    id: 'lixus-loukkos',
    nameFr: 'Site antique de Lixus · Larache',
    nameAr: 'موقع ليكسوس الأثري · العرائش',
    regionFr: 'Tanger-Tétouan-Al Hoceïma',
    regionAr: 'طنجة-تطوان-الحسيمة',
    recommendedLayer: 'anomaly',
    bbox: metersToBbox(35.1995, -6.1095, 500, 500),
    center: [35.1995, -6.1095],
    zoom: 15,
  },
];

export function metersToBbox(
  lat: number,
  lon: number,
  widthMeters: number,
  heightMeters: number,
): BBox {
  const safeW = Math.max(50, Math.min(40000, widthMeters));
  const safeH = Math.max(50, Math.min(40000, heightMeters));
  const metersPerDegLat = 111320.0;
  const metersPerDegLon = Math.max(111320.0 * Math.cos((lat * Math.PI) / 180), 10000.0);

  const halfDLat = safeH / 2.0 / metersPerDegLat;
  const halfDLon = safeW / 2.0 / metersPerDegLon;

  const round5 = (n: number) => Math.round(n * 100000) / 100000;
  return [
    round5(Math.max(-179.99, lon - halfDLon)),
    round5(Math.max(-89.99, lat - halfDLat)),
    round5(Math.min(179.99, lon + halfDLon)),
    round5(Math.min(89.99, lat + halfDLat)),
  ];
}

export function getBboxCenter(bbox: BBox): [number, number] {
  return [(bbox[1] + bbox[3]) / 2, (bbox[0] + bbox[2]) / 2];
}

export function parseGpsCoordinates(raw: string): { lat: number; lon: number } | null {
  const input = raw.trim();
  if (!input) return null;

  const gmapsAtMatch = input.match(/@(-?\d+(?:[.,]\d+)?),\s*(-?\d+(?:[.,]\d+)?)/);
  if (gmapsAtMatch) {
    const lat = Number.parseFloat(gmapsAtMatch[1].replace(',', '.'));
    const lon = Number.parseFloat(gmapsAtMatch[2].replace(',', '.'));
    if (isValidLatLon(lat, lon)) return { lat, lon };
  }

  const dmsRegex =
    /(\d{1,3})\s*[°]\s*(\d{1,2})\s*['′’]\s*(\d{1,2}(?:[.,]\d+)?)\s*["″”]?\s*([NSns])\s*[,;\s]+\s*(\d{1,3})\s*[°]\s*(\d{1,2})\s*['′’]\s*(\d{1,2}(?:[.,]\d+)?)\s*["″”]?\s*([EWOewo])/;
  const dmsMatch = input.match(dmsRegex);
  if (dmsMatch) {
    let lat =
      Number.parseFloat(dmsMatch[1]) +
      Number.parseFloat(dmsMatch[2]) / 60 +
      Number.parseFloat(dmsMatch[3].replace(',', '.')) / 3600;
    if (dmsMatch[4].toUpperCase() === 'S') lat = -lat;

    let lon =
      Number.parseFloat(dmsMatch[5]) +
      Number.parseFloat(dmsMatch[6]) / 60 +
      Number.parseFloat(dmsMatch[7].replace(',', '.')) / 3600;
    const lonHemi = dmsMatch[8].toUpperCase();
    if (lonHemi === 'W' || lonHemi === 'O') lon = -lon;

    if (isValidLatLon(lat, lon)) {
      return {
        lat: Math.round(lat * 1000000) / 1000000,
        lon: Math.round(lon * 1000000) / 1000000,
      };
    }
  }

  // Supports both dot and comma decimals: e.g. "32,9426529, -8,4502090", "32.9426529,-8.4502090", "32,942 -8,450"
  const hemiDecMatch = input.match(
    /(-?\d+(?:[.,]\d+)?)\s*°?\s*([NSns])?\s*(?:[,;]\s*|\s+)\s*(-?\d+(?:[.,]\d+)?)\s*°?\s*([EWOewo])?/,
  );
  if (hemiDecMatch) {
    let lat = Number.parseFloat(hemiDecMatch[1].replace(',', '.'));
    let lon = Number.parseFloat(hemiDecMatch[3].replace(',', '.'));
    if (hemiDecMatch[2]?.toUpperCase() === 'S') lat = -Math.abs(lat);
    if (hemiDecMatch[4] && ['W', 'O'].includes(hemiDecMatch[4].toUpperCase())) {
      lon = -Math.abs(lon);
    }
    if (isValidLatLon(lat, lon)) return { lat, lon };
  }

  return null;
}

export function parseMultiGpsCoordinates(raw: string): ReferencePointInput[] {
  const lines = raw
    .split(/[\n;|]+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const points: ReferencePointInput[] = [];
  for (const line of lines) {
    // Allow optional label prefix like "R-1: 32.94, -8.45" or "Pt1 | 32,94, -8,45"
    const parsed = parseGpsCoordinates(line);
    if (parsed) {
      points.push({
        lat: parsed.lat,
        lon: parsed.lon,
        label: `R-${points.length + 1}`,
      });
    }
    if (points.length >= 20) break;
  }
  return points;
}

export function bboxEnclosingPoints(
  points: Array<{ lat: number; lon: number }>,
  paddingMeters: number = 250,
): BBox {
  if (points.length === 0) return MOROCCO_DEFAULT_BBOX;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const pt of points) {
    if (pt.lat < minLat) minLat = pt.lat;
    if (pt.lat > maxLat) maxLat = pt.lat;
    if (pt.lon < minLon) minLon = pt.lon;
    if (pt.lon > maxLon) maxLon = pt.lon;
  }
  const midLat = (minLat + maxLat) / 2;
  const dLat = paddingMeters / 111320.0;
  const dLon = paddingMeters / Math.max(111320.0 * Math.cos((midLat * Math.PI) / 180), 10000.0);
  const round5 = (n: number) => Math.round(n * 100000) / 100000;
  return [
    round5(Math.max(-179.99, minLon - dLon)),
    round5(Math.max(-89.99, minLat - dLat)),
    round5(Math.min(179.99, maxLon + dLon)),
    round5(Math.min(89.99, maxLat + dLat)),
  ];
}

function isValidLatLon(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -89.9 &&
    lat <= 89.9 &&
    lon >= -179.9 &&
    lon <= 179.9
  );
}

export function computeBboxAreaKm2(bbox: BBox): number {
  const [west, south, east, north] = bbox;
  if (east <= west || north <= south) return 0;
  const earthRadiusKm = 6371.0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const latMid = toRad((south + north) / 2);
  const dLat = toRad(north - south);
  const dLon = toRad(east - west);
  const heightKm = earthRadiusKm * dLat;
  const widthKm = earthRadiusKm * Math.cos(latMid) * dLon;
  return Math.max(0, widthKm * heightKm);
}

export function formatSurfaceArea(areaKm2: number, lang: 'fr' | 'ar' = 'fr'): string {
  const m2 = Math.round(areaKm2 * 1_000_000);
  const ha = areaKm2 * 100;
  if (lang === 'ar') {
    if (areaKm2 < 0.1) return `${m2.toLocaleString('en-US')} م² (${ha.toFixed(2)} هـ)`;
    if (areaKm2 < 1.0) return `${m2.toLocaleString('en-US')} م² (${ha.toFixed(1)} هـ)`;
    return `${areaKm2.toFixed(2)} كم² (${ha.toFixed(0)} هـ)`;
  }
  if (areaKm2 < 0.1) {
    return `${m2.toLocaleString('fr-FR')} m² (${ha.toFixed(2)} ha)`;
  }
  if (areaKm2 < 1.0) {
    return `${m2.toLocaleString('fr-FR')} m² (${ha.toFixed(1)} ha)`;
  }
  return `${areaKm2.toFixed(2)} km² (${ha.toFixed(0)} ha)`;
}

export function validateBboxClient(
  bbox: BBox,
  lang: 'fr' | 'ar' = 'fr',
): { valid: boolean; error?: string } {
  const [west, south, east, north] = bbox;
  if ([west, south, east, north].some((v) => !Number.isFinite(v))) {
    return {
      valid: false,
      error: lang === 'ar' ? 'إحداثيات غير صالحة.' : 'Coordonnées invalides.',
    };
  }
  if (west >= east || south >= north) {
    return {
      valid: false,
      error:
        lang === 'ar'
          ? 'يجب أن يكون الحد الشرقي/الشمالي أكبر من الغربي/الجنوبي.'
          : 'La borne Est/Nord doit être supérieure à Ouest/Sud.',
    };
  }
  if (west < -180 || east > 180 || south < -90 || north > 90) {
    return {
      valid: false,
      error:
        lang === 'ar'
          ? 'الإحداثيات خارج الحدود الجغرافية.'
          : 'Coordonnées hors limites géographiques.',
    };
  }
  const lonSpan = east - west;
  const latSpan = north - south;
  if (lonSpan < MIN_BBOX_SPAN_DEG || latSpan < MIN_BBOX_SPAN_DEG) {
    return {
      valid: false,
      error:
        lang === 'ar'
          ? 'المنطقة صغيرة جداً (الحد الأدنى ~45 متر).'
          : 'Zone trop petite (minimum ~45 m de côté).',
    };
  }
  if (lonSpan > MAX_BBOX_SPAN_DEG || latSpan > MAX_BBOX_SPAN_DEG) {
    return {
      valid: false,
      error:
        lang === 'ar'
          ? `المنطقة كبيرة جداً (الحد الأقصى ${MAX_BBOX_SPAN_DEG.toFixed(2)}° لكل ضلع).`
          : `Zone trop étendue (max ${MAX_BBOX_SPAN_DEG.toFixed(2)}° par côté).`,
    };
  }
  return { valid: true };
}

export function normalizeCornersToBbox(
  latA: number,
  lngA: number,
  latB: number,
  lngB: number,
): BBox {
  const round5 = (n: number) => Math.round(n * 100000) / 100000;
  const west = round5(Math.min(lngA, lngB));
  const east = round5(Math.max(lngA, lngB));
  const south = round5(Math.min(latA, latB));
  const north = round5(Math.max(latA, latB));
  return [west, south, east, north];
}

export function formatCoord(
  val: number,
  axis: 'lat' | 'lon',
  lang: 'fr' | 'ar' = 'fr',
): string {
  const abs = Math.abs(val).toFixed(5);
  if (lang === 'ar') {
    if (axis === 'lat') return `${abs}° ${val >= 0 ? 'ش' : 'ج'}`;
    return `${abs}° ${val >= 0 ? 'ق' : 'غ'}`;
  }
  if (axis === 'lat') return `${abs}° ${val >= 0 ? 'N' : 'S'}`;
  return `${abs}° ${val >= 0 ? 'E' : 'O'}`;
}

export function formatFrenchDateTime(
  iso: string | null | undefined,
  lang: 'fr' | 'ar' = 'fr',
): string {
  if (!iso) return lang === 'ar' ? 'تاريخ غير معروف' : 'Date inconnue';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : 'fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    }).format(d) + ' UTC'
  );
}

export function formatShortFrenchDate(
  iso: string | null | undefined,
  lang: 'fr' | 'ar' = 'fr',
): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : 'fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function buildLinearGradientCss(
  stops: Array<{ value: number; color: string }>,
): string {
  if (stops.length === 0) return 'linear-gradient(90deg, #000, #fff)';
  const colors = stops.map((s) => s.color).join(', ');
  return `linear-gradient(90deg, ${colors})`;
}

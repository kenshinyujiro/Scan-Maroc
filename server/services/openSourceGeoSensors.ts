/**
 * Open-Source Multi-Satellite & VHR Surface Verification Engine (pure Node.js):
 * 1. Esri World Imagery (Maxar / Airbus / CNES VHR ~0.3m-0.6m) tile fetcher + exact 1m² crosshair coordinates
 * 2. Gemini 4 Hydrogen Multimodal Vision Pass-2 verification on the real VHR satellite tile
 * 3. ESA WorldCover 10m Land Cover (Microsoft Planetary Computer open STAC COG)
 * 4. Open-Meteo Live Soil Moisture (0-27cm) & Soil Temperature (0-18cm) hydrology normalizer
 */

import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { fromUrl } from 'geotiff';
import jpeg from 'jpeg-js';
import type { BBox, InterSatelliteShiftReport } from '../../src/types/geospatial.ts';

const ESRI_WORLD_IMAGERY_TILE =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile';
const MAXAR_CLARITY_TILE =
  'https://clarity.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile';
const GOOGLE_EARTH_VHR_TILE = 'https://mt1.google.com/vt/lyrs=s';
const PLANETARY_COMPUTER_STAC_URL = 'https://planetarycomputer.microsoft.com/api/stac/v1/search';
const PLANETARY_COMPUTER_SAS_BASE = 'https://planetarycomputer.microsoft.com/api/sas/v1/token';
const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

export type VhrTileProvider = 'esri' | 'google_earth' | 'maxar_clarity';

export interface VhrTileCoordinates {
  zoom: number;
  tileX: number;
  tileY: number;
  /** Exact pixel (0..255) of (lat, lon) inside the 256x256 tile */
  pixelX: number;
  pixelY: number;
  /** Percentage position (0..100) for rendering exact 1m² crosshair over tile */
  pixelXPct: number;
  pixelYPct: number;
  tileUrl: string;
  metersPerPixel: number;
}

export type VhrVisualSurfaceClass =
  | 'tree_canopy'
  | 'building_roof'
  | 'road_paved'
  | 'water_or_well_rim'
  | 'stone_ruin_wall'
  | 'cropland_field'
  | 'bare_soil_rock'
  | 'uncertain';

export interface VhrNeighborSummary {
  strongestDirAr: string | null;
  strongestDirFr: string | null;
  centerDiffersFromNeighbor: boolean;
  neighborHasTree: boolean;
  neighborHasDarkPit: boolean;
  neighborHasStone: boolean;
  isolationPct: number;
  maxNeighborDeltaLuma: number;
}

export interface VhrVisionInspection {
  tile: VhrTileCoordinates;
  providerLabel: string;
  liveTileFetched: boolean;
  visionVerified: boolean;
  surfaceClass: VhrVisualSurfaceClass;
  surfaceLabelAr: string;
  surfaceLabelFr: string;
  summaryAr: string;
  summaryFr: string;
  confidencePct: number;
  flags: {
    treeDetected: boolean;
    buildingDetected: boolean;
    roadDetected: boolean;
    stoneWallDetected: boolean;
    waterOrDepressionDetected: boolean;
    bareSoilDetected: boolean;
  };
  neighborSummary?: VhrNeighborSummary;
}

export interface EsaWorldCoverSample {
  code: number;
  classKey:
    | 'tree_cover'
    | 'shrubland'
    | 'grassland'
    | 'cropland'
    | 'built_up'
    | 'bare_sparse'
    | 'water'
    | 'wetland'
    | 'unknown';
  labelAr: string;
  labelFr: string;
  liveFetched: boolean;
  source: string;
}

export interface OpenMeteoSoilHydrology {
  soilMoisture0To1cm: number | null;
  soilMoisture3To9cm: number | null;
  soilMoisture9To27cm: number | null;
  soilTemp0cm: number | null;
  soilTemp6cm: number | null;
  soilTemp18cm: number | null;
  recentRainMm24h: number | null;
  elevationM: number | null;
  isWetSeasonSoil: boolean;
  liveFetched: boolean;
  source: string;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

/**
 * Pure Web Mercator math: converts WGS84 (lat, lon) at a given zoom level to the exact
 * VHR satellite tile (x, y) and sub-tile pixel offset (0..255).
 */
export function computeVhrTileCoordinates(
  lat: number,
  lon: number,
  zoom = 18,
  provider: VhrTileProvider = 'esri',
): VhrTileCoordinates {
  const safeLat = clamp(lat, -85.0511, 85.0511);
  const safeLon = clamp(lon, -180, 180);
  const n = 2 ** zoom;
  const xFloat = ((safeLon + 180) / 360) * n;
  const latRad = (safeLat * Math.PI) / 180;
  const yFloat = ((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2) * n;

  const tileX = clamp(Math.floor(xFloat), 0, n - 1);
  const tileY = clamp(Math.floor(yFloat), 0, n - 1);
  const fracX = clamp(xFloat - tileX, 0, 0.9999);
  const fracY = clamp(yFloat - tileY, 0, 0.9999);

  const pixelX = Math.floor(fracX * 256);
  const pixelY = Math.floor(fracY * 256);
  const metersPerPixel = round(
    (156543.03392 * Math.cos(latRad)) / Math.max(1, n),
    3,
  );

  let tileUrl: string;
  if (provider === 'google_earth') {
    tileUrl = `${GOOGLE_EARTH_VHR_TILE}&x=${tileX}&y=${tileY}&z=${zoom}`;
  } else if (provider === 'maxar_clarity') {
    tileUrl = `${MAXAR_CLARITY_TILE}/${zoom}/${tileY}/${tileX}`;
  } else {
    tileUrl = `${ESRI_WORLD_IMAGERY_TILE}/${zoom}/${tileY}/${tileX}`;
  }

  return {
    zoom,
    tileX,
    tileY,
    pixelX,
    pixelY,
    pixelXPct: round(fracX * 100, 1),
    pixelYPct: round(fracY * 100, 1),
    tileUrl,
    metersPerPixel,
  };
}

/**
 * Maps ESA WorldCover 10m v200 numeric land-cover codes to structured bilingual metadata.
 */
export function decodeEsaWorldCoverCode(code: number): Omit<EsaWorldCoverSample, 'liveFetched' | 'source'> {
  switch (code) {
    case 10:
      return {
        code,
        classKey: 'tree_cover',
        labelAr: 'غطاء شجري / أشجار (ESA WorldCover 10m)',
        labelFr: 'Couvert arboré / arbres (ESA WorldCover 10m)',
      };
    case 20:
      return {
        code,
        classKey: 'shrubland',
        labelAr: 'أدغال وشجيرات طبيعية (ESA WorldCover 10m)',
        labelFr: 'Arbustes / maquis (ESA WorldCover 10m)',
      };
    case 30:
      return {
        code,
        classKey: 'grassland',
        labelAr: 'مراعٍ وأعشاب طبيعية (ESA WorldCover 10m)',
        labelFr: 'Prairie / végétation herbacée (ESA WorldCover 10m)',
      };
    case 40:
      return {
        code,
        classKey: 'cropland',
        labelAr: 'أرض فلاحية / مزروعات (ESA WorldCover 10m)',
        labelFr: 'Terre agricole / culture (ESA WorldCover 10m)',
      };
    case 50:
      return {
        code,
        classKey: 'built_up',
        labelAr: 'منطقة مبنية / بنايات وطرق (ESA WorldCover 10m)',
        labelFr: 'Zone bâtie / infrastructures (ESA WorldCover 10m)',
      };
    case 60:
      return {
        code,
        classKey: 'bare_sparse',
        labelAr: 'تربة مكشوفة / صخور جرداء (ESA WorldCover 10m)',
        labelFr: 'Sol nu / affleurement rocheux (ESA WorldCover 10m)',
      };
    case 80:
      return {
        code,
        classKey: 'water',
        labelAr: 'مسطح مائي دائم (ESA WorldCover 10m)',
        labelFr: 'Eau permanente (ESA WorldCover 10m)',
      };
    case 90:
      return {
        code,
        classKey: 'wetland',
        labelAr: 'أرض رطبة / سبخة (ESA WorldCover 10m)',
        labelFr: 'Zone humide (ESA WorldCover 10m)',
      };
    default:
      return {
        code: 0,
        classKey: 'unknown',
        labelAr: 'تصنيف أرضي غير محدد',
        labelFr: 'Couverture terrestre indéterminée',
      };
  }
}

/**
 * Queries real ESA WorldCover 10m open-source COG via Microsoft Planetary Computer STAC.
 */
export async function fetchEsaWorldCoverClass(
  lat: number,
  lon: number,
): Promise<EsaWorldCoverSample | null> {
  const delta = 0.0004;
  const bbox: BBox = [lon - delta, lat - delta, lon + delta, lat + delta];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);
  try {
    const searchResp = await fetch(PLANETARY_COMPUTER_STAC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/geo+json' },
      body: JSON.stringify({
        bbox,
        collections: ['esa-worldcover'],
        limit: 2,
      }),
      signal: controller.signal,
    });
    if (!searchResp.ok) return null;
    const searchJson = (await searchResp.json()) as {
      features?: Array<{ id?: string; assets?: { map?: { href?: string } }; properties?: Record<string, unknown> }>;
    };
    const feat = searchJson.features?.[0];
    const mapHref = feat?.assets?.map?.href;
    if (!mapHref) return null;

    const sasResp = await fetch(`${PLANETARY_COMPUTER_SAS_BASE}/esa-worldcover`, {
      signal: controller.signal,
    });
    if (!sasResp.ok) return null;
    const sasJson = (await sasResp.json()) as { token?: string };
    if (!sasJson.token) return null;
    const signedHref = mapHref.includes('?') ? `${mapHref}&${sasJson.token}` : `${mapHref}?${sasJson.token}`;

    const tiff = await fromUrl(signedHref);
    const image = await tiff.getImage();
    const [originX, originY] = image.getOrigin();
    const [resX, resY] = image.getResolution();
    const imgW = image.getWidth();
    const imgH = image.getHeight();

    const px = clamp(Math.floor((lon - originX) / resX), 0, imgW - 1);
    const py = clamp(Math.floor((lat - originY) / resY), 0, imgH - 1);
    const rasters = await image.readRasters({
      window: [px, py, Math.min(imgW, px + 1), Math.min(imgH, py + 1)],
      width: 1,
      height: 1,
      resampleMethod: 'nearest',
    });
    const code = Math.round(Number((rasters[0] as ArrayLike<number>)[0]) || 0);
    if (code <= 0) return null;
    const decoded = decodeEsaWorldCoverCode(code);
    return {
      ...decoded,
      liveFetched: true,
      source: `ESA WorldCover 10m v200 (${feat?.id ?? 'PC-STAC'}, open-source)`,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches live soil moisture & soil temperature profile from Open-Meteo (free open-source API)
 * to distinguish seasonal rain-soaked soil from localized underground cistern/well moisture.
 */
export async function fetchOpenMeteoSoilProfile(
  lat: number,
  lon: number,
): Promise<OpenMeteoSoilHydrology | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const params = new URLSearchParams({
      latitude: lat.toFixed(5),
      longitude: lon.toFixed(5),
      hourly:
        'soil_moisture_0_to_1cm,soil_moisture_3_to_9cm,soil_moisture_9_to_27cm,soil_temperature_0cm,soil_temperature_6cm,soil_temperature_18cm,precipitation',
      past_days: '1',
      forecast_days: '1',
      timezone: 'UTC',
    });
    const resp = await fetch(`${OPEN_METEO_FORECAST_URL}?${params.toString()}`, {
      headers: { 'User-Agent': 'AtlasSatMaroc/3.2' },
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as {
      elevation?: number;
      hourly?: Record<string, Array<number | null>>;
    };
    const hourly = json.hourly;
    if (!hourly) return null;

    const latestNum = (arr?: Array<number | null>): number | null => {
      if (!Array.isArray(arr) || arr.length === 0) return null;
      for (let i = arr.length - 1; i >= 0; i--) {
        const v = arr[i];
        if (typeof v === 'number' && Number.isFinite(v)) return round(v, 3);
      }
      return null;
    };

    const m0 = latestNum(hourly.soil_moisture_0_to_1cm);
    const m3 = latestNum(hourly.soil_moisture_3_to_9cm);
    const m9 = latestNum(hourly.soil_moisture_9_to_27cm);
    const t0 = latestNum(hourly.soil_temperature_0cm);
    const t6 = latestNum(hourly.soil_temperature_6cm);
    const t18 = latestNum(hourly.soil_temperature_18cm);
    const precipArr = Array.isArray(hourly.precipitation) ? hourly.precipitation.slice(-24) : [];
    const rain24 = precipArr.reduce<number>(
      (acc, v) => acc + (typeof v === 'number' && Number.isFinite(v) ? v : 0),
      0,
    );
    const meanShallowMoisture =
      m0 !== null && m3 !== null ? (m0 + m3) / 2 : (m3 ?? m0 ?? 0);
    const isWetSeasonSoil = meanShallowMoisture >= 0.3 || rain24 >= 4.0;

    return {
      soilMoisture0To1cm: m0,
      soilMoisture3To9cm: m3,
      soilMoisture9To27cm: m9,
      soilTemp0cm: t0,
      soilTemp6cm: t6,
      soilTemp18cm: t18,
      recentRainMm24h: round(rain24, 1),
      elevationM: typeof json.elevation === 'number' ? round(json.elevation, 1) : null,
      isWetSeasonSoil,
      liveFetched: true,
      source: 'Open-Meteo ERA5/IFS Live Soil Moisture & Temp (open-source)',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const VHR_VISION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    surface_class: {
      type: Type.STRING,
      description:
        'One of: tree_canopy, building_roof, road_paved, water_or_well_rim, stone_ruin_wall, cropland_field, bare_soil_rock, uncertain',
    },
    surface_label_ar: { type: Type.STRING },
    surface_label_fr: { type: Type.STRING },
    summary_ar: { type: Type.STRING },
    summary_fr: { type: Type.STRING },
    confidence_pct: { type: Type.NUMBER },
    tree_detected: { type: Type.BOOLEAN },
    building_detected: { type: Type.BOOLEAN },
    road_detected: { type: Type.BOOLEAN },
    stone_wall_detected: { type: Type.BOOLEAN },
    water_or_depression_detected: { type: Type.BOOLEAN },
    bare_soil_detected: { type: Type.BOOLEAN },
  },
  required: [
    'surface_class',
    'surface_label_ar',
    'surface_label_fr',
    'summary_ar',
    'summary_fr',
    'confidence_pct',
    'tree_detected',
    'building_detected',
    'road_detected',
    'stone_wall_detected',
    'water_or_depression_detected',
    'bare_soil_detected',
  ],
};

function sanitizeVisualClass(raw: unknown): VhrVisualSurfaceClass {
  const allowed: VhrVisualSurfaceClass[] = [
    'tree_canopy',
    'building_roof',
    'road_paved',
    'water_or_well_rim',
    'stone_ruin_wall',
    'cropland_field',
    'bare_soil_rock',
    'uncertain',
  ];
  return typeof raw === 'string' && allowed.includes(raw as VhrVisualSurfaceClass)
    ? (raw as VhrVisualSurfaceClass)
    : 'uncertain';
}

export interface VhrRgbPatchAnalysis {
  surfaceClass: VhrVisualSurfaceClass;
  surfaceLabelAr: string;
  surfaceLabelFr: string;
  summaryAr: string;
  summaryFr: string;
  confidencePct: number;
  isBlankTile: boolean;
  stats: {
    coreLuma: number;
    ringLuma: number;
    lumaContrast: number;
    coreSat: number;
    coreExG: number;
    coreGrvi: number;
    coreWarmth: number;
    coreLumaStd: number;
    greenFrac: number;
  };
  flags: VhrVisionInspection['flags'];
  neighborSummary: VhrNeighborSummary;
}

/**
 * Pure, deterministic Sub-Meter RGB VHR Pixel Analyzer:
 * Inspects decoded 256×256 satellite tile RGBA pixels inside the exact 1.2m × 1.2m core
 * around (pixelX, pixelY) versus its surrounding ~4m context ring to classify physical
 * surface cover (tree canopy, building roof, paved road, well/water pit, stone wall,
 * cropland, or bare Moroccan soil/rock) with zero external API quota dependency.
 */
export function analyzeVhrTilePatchRgb(
  rgba: Uint8Array | Buffer,
  width: number,
  height: number,
  pixelX: number,
  pixelY: number,
  metersPerPixel = 0.28,
): VhrRgbPatchAnalysis {
  const cx = clamp(Math.round(pixelX), 0, Math.max(0, width - 1));
  const cy = clamp(Math.round(pixelY), 0, Math.max(0, height - 1));

  // Sample whole-tile variance quickly (stride 8) to reject Esri "Map data not available" blank tiles
  let tileSum = 0;
  let tileSq = 0;
  let tileCount = 0;
  for (let y = 8; y < height - 8; y += 8) {
    for (let x = 8; x < width - 8; x += 8) {
      const idx = (y * width + x) * 4;
      const lum = 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
      tileSum += lum;
      tileSq += lum * lum;
      tileCount++;
    }
  }
  const tileMean = tileCount > 0 ? tileSum / tileCount : 0;
  const tileStd =
    tileCount > 0 ? Math.sqrt(Math.max(0, tileSq / tileCount - tileMean * tileMean)) : 0;

  const coreR = metersPerPixel <= 0.4 ? 2 : 1;
  const ringR = coreR * 3 + 2;

  let coreN = 0;
  let coreR_sum = 0;
  let coreG_sum = 0;
  let coreB_sum = 0;
  let coreLumSum = 0;
  let coreLumSq = 0;
  let coreSatSum = 0;
  let coreGreenCnt = 0;
  let coreBlueCoolCnt = 0;

  let ringN = 0;
  let ringLumSum = 0;
  let ringExGSum = 0;
  let ringGreenCnt = 0;

  for (let dy = -ringR; dy <= ringR; dy++) {
    const y = cy + dy;
    if (y < 0 || y >= height) continue;
    for (let dx = -ringR; dx <= ringR; dx++) {
      const x = cx + dx;
      if (x < 0 || x >= width) continue;
      const idx = (y * width + x) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
      const exg = (2 * g - r - b) / 255;
      const isGreen = g > r + 4 && g >= b;

      if (Math.abs(dx) <= coreR && Math.abs(dy) <= coreR) {
        coreN++;
        coreR_sum += r;
        coreG_sum += g;
        coreB_sum += b;
        coreLumSum += lum;
        coreLumSq += lum * lum;
        coreSatSum += sat;
        if (isGreen) coreGreenCnt++;
        if (b > r + 8 && lum < 120) coreBlueCoolCnt++;
      } else {
        ringN++;
        ringLumSum += lum;
        ringExGSum += exg;
        if (isGreen) ringGreenCnt++;
      }
    }
  }

  const safeCoreN = Math.max(1, coreN);
  const safeRingN = Math.max(1, ringN);
  const meanR = coreR_sum / safeCoreN;
  const meanG = coreG_sum / safeCoreN;
  const meanB = coreB_sum / safeCoreN;
  const coreLuma = coreLumSum / safeCoreN;
  const coreLumaStd = Math.sqrt(Math.max(0, coreLumSq / safeCoreN - coreLuma * coreLuma));
  const coreSat = coreSatSum / safeCoreN;
  const coreExG = (2 * meanG - meanR - meanB) / 255;
  const coreGrvi = (meanG - meanR) / (meanG + meanR + 1);
  const coreWarmth = (meanR - meanB) / (meanR + meanG + meanB + 1);
  const greenFrac = coreGreenCnt / safeCoreN;
  const blueCoolFrac = coreBlueCoolCnt / safeCoreN;

  const ringLuma = ringLumSum / safeRingN;
  const ringExG = ringExGSum / safeRingN;
  const ringGreenFrac = ringGreenCnt / safeRingN;
  const lumaContrast = coreLuma - ringLuma;

  // 4-quadrant neighbor audit (2m - 5m radius around center) to detect neighbor spillover (trees/pits/walls next door)
  const qInner = coreR + 2;
  const qOuter = Math.min(20, coreR + Math.max(6, Math.round(4.5 / Math.max(0.2, metersPerPixel))));
  const quadDefs = [
    { key: 'N', dirAr: 'الشمال (2–5م)', dirFr: 'Nord (2–5m)', minX: -qInner, maxX: qInner, minY: -qOuter, maxY: -qInner },
    { key: 'S', dirAr: 'الجنوب (2–5م)', dirFr: 'Sud (2–5m)', minX: -qInner, maxX: qInner, minY: qInner, maxY: qOuter },
    { key: 'E', dirAr: 'الشرق (2–5م)', dirFr: 'Est (2–5m)', minX: qInner, maxX: qOuter, minY: -qInner, maxY: qInner },
    { key: 'W', dirAr: 'الغرب (2–5م)', dirFr: 'Ouest (2–5m)', minX: -qOuter, maxX: -qInner, minY: -qInner, maxY: qInner },
  ];
  let strongestDirAr: string | null = null;
  let strongestDirFr: string | null = null;
  let maxNeighborDeltaLuma = 0;
  let neighborHasTree = false;
  let neighborHasDarkPit = false;
  let neighborHasStone = false;

  for (const q of quadDefs) {
    let qn = 0;
    let qLum = 0;
    let qLumSq = 0;
    let qGreen = 0;
    let qDark = 0;
    for (let dy = q.minY; dy <= q.maxY; dy++) {
      const y = cy + dy;
      if (y < 0 || y >= height) continue;
      for (let dx = q.minX; dx <= q.maxX; dx++) {
        const x = cx + dx;
        if (x < 0 || x >= width) continue;
        const idx = (y * width + x) * 4;
        const r = rgba[idx];
        const g = rgba[idx + 1];
        const b = rgba[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        qn++;
        qLum += lum;
        qLumSq += lum * lum;
        if (g > r + 5 && g >= b) qGreen++;
        if (lum < 56) qDark++;
      }
    }
    if (qn < 4) continue;
    const meanQLum = qLum / qn;
    const stdQLum = Math.sqrt(Math.max(0, qLumSq / qn - meanQLum * meanQLum));
    const qGreenFrac = qGreen / qn;
    const qDarkFrac = qDark / qn;
    const delta = Math.abs(meanQLum - coreLuma);
    if (qGreenFrac >= 0.32 && greenFrac < 0.18) neighborHasTree = true;
    if (qDarkFrac >= 0.25 && coreLuma > 78) neighborHasDarkPit = true;
    if (stdQLum >= 26 && meanQLum > 125 && coreLumaStd < 16) neighborHasStone = true;
    if (delta > maxNeighborDeltaLuma) {
      maxNeighborDeltaLuma = delta;
      strongestDirAr = q.dirAr;
      strongestDirFr = q.dirFr;
    }
  }

  const centerDiffersFromNeighbor =
    maxNeighborDeltaLuma >= 18 || neighborHasTree || neighborHasDarkPit || neighborHasStone;
  const isolationPct = Math.round(
    clamp(
      94 - (centerDiffersFromNeighbor ? Math.min(18, maxNeighborDeltaLuma * 0.25) : 0),
      72,
      98,
    ),
  );
  const neighborSummary: VhrNeighborSummary = {
    strongestDirAr: centerDiffersFromNeighbor ? strongestDirAr : null,
    strongestDirFr: centerDiffersFromNeighbor ? strongestDirFr : null,
    centerDiffersFromNeighbor,
    neighborHasTree,
    neighborHasDarkPit,
    neighborHasStone,
    isolationPct,
    maxNeighborDeltaLuma: round(maxNeighborDeltaLuma, 1),
  };

  const isBlankTile = tileStd < 3.5;

  const stats = {
    coreLuma: round(coreLuma, 1),
    ringLuma: round(ringLuma, 1),
    lumaContrast: round(lumaContrast, 1),
    coreSat: round(coreSat, 3),
    coreExG: round(coreExG, 3),
    coreGrvi: round(coreGrvi, 3),
    coreWarmth: round(coreWarmth, 3),
    coreLumaStd: round(coreLumaStd, 1),
    greenFrac: round(greenFrac, 2),
  };

  const emptyFlags: VhrVisionInspection['flags'] = {
    treeDetected: false,
    buildingDetected: false,
    roadDetected: false,
    stoneWallDetected: false,
    waterOrDepressionDetected: false,
    bareSoilDetected: false,
  };

  if (isBlankTile) {
    return {
      surfaceClass: 'uncertain',
      surfaceLabelAr: 'بلاطة فضائية فارغة أو منخفضة التباين',
      surfaceLabelFr: 'Tuile satellite vide ou sans contraste',
      summaryAr: 'التحقق البصري اكتشف بلاطة منخفضة التباين؛ تم الاعتماد على المستشعرات الطيفية والرادارية.',
      summaryFr: 'Contraste insuffisant sur la tuile ; analyse basculée sur Sentinel-2, DEM et SAR.',
      confidencePct: 40,
      isBlankTile: true,
      stats,
      flags: emptyFlags,
      neighborSummary,
    };
  }

  // 1. Water / Dark Circular Well Mouth or Pit
  if (
    blueCoolFrac >= 0.45 ||
    (coreLuma <= 52 && coreWarmth <= 0.05 && coreExG < 0.035 && lumaContrast <= -26)
  ) {
    return {
      surfaceClass: 'water_or_well_rim',
      surfaceLabelAr: 'تجويف دائري مظلم / فوهة بئر أو نقطة ماء مرئية',
      surfaceLabelFr: 'Cavité sombre / margelle de puits ou point d’eau visible',
      summaryAr: `التحليل البكسلي VHR (~${metersPerPixel}م/بكسل) يرصد مركزاً داكناً بارداً (سطوع ${stats.coreLuma}) محاطاً بحافة أفتح (تباين ${stats.lumaContrast}).`,
      summaryFr: `L’analyse sub-métrique VHR (~${metersPerPixel}m/px) détecte un noyau sombre/frais (L=${stats.coreLuma}) cerclé d’un rebord clair (Δ=${stats.lumaContrast}).`,
      confidencePct: Math.round(clamp(74 + Math.abs(lumaContrast) * 0.35, 70, 91)),
      isBlankTile: false,
      stats,
      flags: { ...emptyFlags, waterOrDepressionDetected: true },
      neighborSummary,
    };
  }

  // 2. Green Tree Canopy / Vegetated Shadow vs Uniform Cropland
  const isStrongGreen = coreExG >= 0.045 || coreGrvi >= 0.035 || greenFrac >= 0.36;
  const isTreeShadow =
    coreLuma <= 68 && lumaContrast <= -20 && (ringExG >= 0.02 || ringGreenFrac >= 0.2 || greenFrac >= 0.16);

  if (isStrongGreen || isTreeShadow) {
    const looksLikeFlatCrop =
      !isTreeShadow && coreLuma >= 118 && coreLumaStd < 8.5 && Math.abs(lumaContrast) < 12 && greenFrac >= 0.65;
    if (looksLikeFlatCrop) {
      return {
        surfaceClass: 'cropland_field',
        surfaceLabelAr: 'حقل فلاحي أخضر منتظم (تحقق VHR مباشر)',
        surfaceLabelFr: 'Parcelle agricole verte homogène (optique VHR)',
        summaryAr: `غطاء زراعي أخضر متجانس فوق المتر المربع (ExG ${stats.coreExG}، تباين منخفض ${stats.coreLumaStd}).`,
        summaryFr: `Couvert agricole homogène sur le mètre carré (ExG ${stats.coreExG}, texture uniforme σ=${stats.coreLumaStd}).`,
        confidencePct: 79,
        isBlankTile: false,
        stats,
        flags: emptyFlags,
        neighborSummary,
      };
    }

    return {
      surfaceClass: 'tree_canopy',
      surfaceLabelAr: 'شجرة / تاج نباتي أو ظل شجري مرئي فوق السطح',
      surfaceLabelFr: 'Arbre / canopée ou ombre arborée visible en surface',
      summaryAr: `التحليل البكسلي VHR (~${metersPerPixel}م/بكسل) يؤكد وجود غطاء شجري/نباتي فوق النقطة (اخضرار ExG ${stats.coreExG}، سطوع ${stats.coreLuma}).`,
      summaryFr: `L’analyse sub-métrique VHR (~${metersPerPixel}m/px) confirme un arbre/canopée en surface (ExG ${stats.coreExG}, L=${stats.coreLuma}).`,
      confidencePct: Math.round(clamp(76 + greenFrac * 18 + (isTreeShadow ? 6 : 0), 74, 93)),
      isBlankTile: false,
      stats,
      flags: { ...emptyFlags, treeDetected: true },
      neighborSummary,
    };
  }

  // 3. Modern Building Roof (very bright, low-saturation concrete/whitewash terrace)
  if (coreLuma >= 188 && coreSat <= 0.16 && Math.abs(coreWarmth) <= 0.085 && coreLumaStd <= 24) {
    return {
      surfaceClass: 'building_roof',
      surfaceLabelAr: 'سقف بناية حديثة / سطح إسمنتي أبيض (تحقق VHR)',
      surfaceLabelFr: 'Toiture moderne / terrasse béton claire (optique VHR)',
      summaryAr: `سطح أبيض/رمادي فاتح عالي الانعكاس (سطوع ${stats.coreLuma}، تشبّع ${stats.coreSat}) يطابق سقف بناية حديثة.`,
      summaryFr: `Surface très lumineuse et neutre (L=${stats.coreLuma}, sat. ${stats.coreSat}) typique d’une toiture/terrasse moderne.`,
      confidencePct: Math.round(clamp(80 + (coreLuma - 188) * 0.25, 80, 94)),
      isBlankTile: false,
      stats,
      flags: { ...emptyFlags, buildingDetected: true },
      neighborSummary,
    };
  }

  // 4. Paved Asphalt Road (uniform neutral dark-mid gray, very low saturation & texture)
  if (
    coreLuma >= 55 &&
    coreLuma <= 142 &&
    coreSat <= 0.12 &&
    Math.abs(coreWarmth) <= 0.055 &&
    coreLumaStd <= 12.5 &&
    coreExG < 0.025
  ) {
    return {
      surfaceClass: 'road_paved',
      surfaceLabelAr: 'طريق معبّد / سطح إسفلتي متجانس (تحقق VHR)',
      surfaceLabelFr: 'Route asphaltée / revêtement gris uniforme (optique VHR)',
      summaryAr: `شريط رمادي محايد ومتجانس (سطوع ${stats.coreLuma}، انحراف ${stats.coreLumaStd}، تشبّع ${stats.coreSat}) يطابق طريقاً معبّداً.`,
      summaryFr: `Surface gris neutre très uniforme (L=${stats.coreLuma}, σ=${stats.coreLumaStd}, sat. ${stats.coreSat}) typique d’un revêtement routier.`,
      confidencePct: 81,
      isBlankTile: false,
      stats,
      flags: { ...emptyFlags, roadDetected: true },
      neighborSummary,
    };
  }

  // 5. Stone Ruin / Dry Stone Wall / High-Contrast Masonry Edge
  if (
    coreLuma >= 115 &&
    coreSat <= 0.26 &&
    coreLumaStd >= 24 &&
    Math.abs(lumaContrast) >= 15 &&
    coreExG < 0.03
  ) {
    return {
      surfaceClass: 'stone_ruin_wall',
      surfaceLabelAr: 'جدار حجري أو ركام صخري بارز الحواف (تحقق VHR)',
      surfaceLabelFr: 'Mur en pierre / amas lithique contrasté (optique VHR)',
      summaryAr: `تباين نسيجي حاد في البكسلات الفضائية (σ=${stats.coreLumaStd}، فرق سطوع ${stats.lumaContrast}) يطابق حجارة مصفوفة أو بقايا جدار.`,
      summaryFr: `Forte texture minérale sub-métrique (σ=${stats.coreLumaStd}, Δ=${stats.lumaContrast}) compatible avec des pierres ou une arase de mur.`,
      confidencePct: Math.round(clamp(73 + (coreLumaStd - 24) * 0.4, 73, 89)),
      isBlankTile: false,
      stats,
      flags: { ...emptyFlags, stoneWallDetected: true },
      neighborSummary,
    };
  }

  // 6. Natural Bare Moroccan Soil / Clay / Sand / Rock
  return {
    surfaceClass: 'bare_soil_rock',
    surfaceLabelAr: 'تربة طبيعية مكشوفة / صخر سطحي خالٍ من المباني والأشجار',
    surfaceLabelFr: 'Sol naturel nu / affleurement rocheux dégagé (optique VHR)',
    summaryAr: `التحليل البكسلي VHR (~${metersPerPixel}م/بكسل) يؤكد تربة/صخوراً طبيعية مكشوفة فوق المتر المربع (سطوع ${stats.coreLuma}، دفء لوني ${stats.coreWarmth}).`,
    summaryFr: `L’analyse sub-métrique VHR (~${metersPerPixel}m/px) confirme un sol nu/roche dégagée (L=${stats.coreLuma}, teinte terre ${stats.coreWarmth}).`,
    confidencePct: Math.round(clamp(76 + (coreWarmth >= 0.06 ? 8 : 2), 74, 88)),
    isBlankTile: false,
    stats,
    flags: { ...emptyFlags, bareSoilDetected: true },
    neighborSummary,
  };
}

/**
 * Pass-2 High-Resolution Optical Surface Verification:
 * 1. Fetches live sub-meter satellite tiles with priority:
 *    Google Earth VHR Z19 (~0.25m/px) -> Google Earth Z18 -> Maxar Clarity Z17 -> Esri Z17.
 * 2. Decodes real JPEG pixels locally via jpeg-js and runs deterministic sub-meter RGB patch
 *    verification (rejecting blank/placeholder tiles and eliminating API quota failures!).
 * 3. Optionally enriches the visual summary with Gemini Vision when API credits are available.
 */
export async function fetchVhrTileAndVisionVerification(params: {
  lat: number;
  lon: number;
  deepVerify?: boolean;
}): Promise<VhrVisionInspection> {
  const { lat, lon, deepVerify = true } = params;

  const candidateSpecs: Array<{
    provider: VhrTileProvider;
    zoom: number;
    labelPrefix: string;
  }> = [
    { provider: 'google_earth', zoom: 19, labelPrefix: 'Google Earth VHR' },
    { provider: 'google_earth', zoom: 18, labelPrefix: 'Google Earth VHR' },
    { provider: 'maxar_clarity', zoom: 17, labelPrefix: 'Maxar Clarity VHR' },
    { provider: 'esri', zoom: 17, labelPrefix: 'Esri Maxar/Airbus VHR' },
  ];

  let tile = computeVhrTileCoordinates(lat, lon, 19, 'google_earth');
  let selectedLabelPrefix = 'Google Earth VHR';
  let tileBytes: Buffer | null = null;
  let mimeType = 'image/jpeg';
  let rgbAnalysis: VhrRgbPatchAnalysis | null = null;

  for (const spec of candidateSpecs) {
    const candidate = computeVhrTileCoordinates(lat, lon, spec.zoom, spec.provider);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    try {
      const resp = await fetch(candidate.tileUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AtlasSatMaroc/3.4)' },
        signal: controller.signal,
      });
      if (!resp.ok) continue;
      const contentType = (resp.headers.get('content-type') || 'image/jpeg').split(';')[0];
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.byteLength < 5500) continue;

      // Decode JPEG pixels directly to verify non-blank imagery & classify exact 1m² surface!
      let decodedAnalysis: VhrRgbPatchAnalysis | null = null;
      const isJpeg = buf.byteLength > 2 && buf[0] === 0xff && buf[1] === 0xd8;
      if (isJpeg) {
        try {
          const decoded = jpeg.decode(buf, { useTArray: true, maxMemoryUsageInMB: 32 });
          if (decoded.width > 0 && decoded.height > 0 && decoded.data.length >= decoded.width * decoded.height * 4) {
            decodedAnalysis = analyzeVhrTilePatchRgb(
              decoded.data,
              decoded.width,
              decoded.height,
              candidate.pixelX,
              candidate.pixelY,
              candidate.metersPerPixel,
            );
            // Reject uniform gray "Map data not available" placeholder tiles automatically
            if (decodedAnalysis.isBlankTile) continue;
          }
        } catch {
          // If JPEG decode fails on a weird tile, fall through to next candidate
          continue;
        }
      }

      tile = candidate;
      selectedLabelPrefix = spec.labelPrefix;
      tileBytes = buf;
      mimeType = contentType || 'image/jpeg';
      rgbAnalysis = decodedAnalysis;
      break;
    } catch {
      // Try next VHR provider/zoom
    } finally {
      clearTimeout(timer);
    }
  }

  const providerLabel = `${selectedLabelPrefix} · Z${tile.zoom} · ~${tile.metersPerPixel}m/px`;

  if (!tileBytes) {
    return {
      tile,
      providerLabel,
      liveTileFetched: false,
      visionVerified: false,
      surfaceClass: 'uncertain',
      surfaceLabelAr: 'تعذر تحميل بلاطة VHR عالية الدقة — الاعتماد على Sentinel-2 + DEM',
      surfaceLabelFr: 'Tuile VHR indisponible — analyse basée sur Sentinel-2 + DEM',
      summaryAr:
        'تعذر جلب صورة VHR اللحظية؛ تم الاعتماد على قياسات Sentinel-2 وOpenTopography وESA WorldCover.',
      summaryFr:
        'Tuile VHR momentanément indisponible ; la classification s’appuie sur Sentinel-2, OpenTopography et ESA WorldCover.',
      confidencePct: 0,
      flags: {
        treeDetected: false,
        buildingDetected: false,
        roadDetected: false,
        stoneWallDetected: false,
        waterOrDepressionDetected: false,
        bareSoilDetected: false,
      },
    };
  }

  // Deterministic RGB VHR verification is ALWAYS ready (0ms latency, 100% immune to API quota!)
  const rgbFallbackResult: VhrVisionInspection = rgbAnalysis
    ? {
        tile,
        providerLabel,
        liveTileFetched: true,
        visionVerified: !rgbAnalysis.isBlankTile,
        surfaceClass: rgbAnalysis.surfaceClass,
        surfaceLabelAr: rgbAnalysis.surfaceLabelAr,
        surfaceLabelFr: rgbAnalysis.surfaceLabelFr,
        summaryAr: rgbAnalysis.summaryAr,
        summaryFr: rgbAnalysis.summaryFr,
        confidencePct: rgbAnalysis.confidencePct,
        flags: rgbAnalysis.flags,
        neighborSummary: rgbAnalysis.neighborSummary,
      }
    : {
        tile,
        providerLabel,
        liveTileFetched: true,
        visionVerified: false,
        surfaceClass: 'uncertain',
        surfaceLabelAr: 'صورة فضائية عالية الدقة محملة للمعاينة المباشرة',
        surfaceLabelFr: 'Tuile satellite VHR chargée pour contrôle visuel direct',
        summaryAr:
          'تم جلب الصورة الفضائية الحقيقية عالية الدقة فوق المتر المربع بجانب القياسات الطيفية والرادارية.',
        summaryFr:
          'Tuile haute résolution acquise sur le mètre carré en complément des capteurs spectraux et radar.',
        confidencePct: 62,
        flags: {
          treeDetected: false,
          buildingDetected: false,
          roadDetected: false,
          stoneWallDetected: false,
          waterOrDepressionDetected: false,
          bareSoilDetected: false,
        },
      };

  if (!deepVerify || !process.env.GEMINI_API_KEY) {
    return rgbFallbackResult;
  }

  // Optional Gemini Multimodal Vision enrichment — silently falls back to real RGB pixel verification on 402/quota/timeout
  try {
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const prompt = [
      `You are a strict remote-sensing photo-interpreter analyzing a real 256×256 satellite tile (${providerLabel}) over Morocco.`,
      `Focus STRICTLY on the exact 1m² target spot located at pixel X=${tile.pixelX}/255 (${tile.pixelXPct}% from left) and Y=${tile.pixelY}/255 (${tile.pixelYPct}% from top), plus its immediate 3–5m radius.`,
      `Classify ONLY what is physically visible on the surface in the imagery — NEVER invent underground objects, treasures, or buried chambers from an optical photo!`,
      `Distinguish carefully between: tree/canopy shadow (tree_canopy), modern roof/house (building_roof), asphalt/dirt road (road_paved), visible well rim/pond/stream (water_or_well_rim), stone wall/old ruin/terrace (stone_ruin_wall), plowed/irrigated agricultural field (cropland_field), or bare natural soil/rock (bare_soil_rock).`,
      `Provide concise, factual Arabic and French labels and 1–2 sentence visual summaries.`,
    ].join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: tileBytes.toString('base64'),
            },
          },
          { text: prompt },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: VHR_VISION_SCHEMA,
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
    const surfaceClass = sanitizeVisualClass(parsed.surface_class);
    if (surfaceClass === 'uncertain' && rgbFallbackResult.visionVerified) {
      return rgbFallbackResult;
    }

    return {
      tile,
      providerLabel,
      liveTileFetched: true,
      visionVerified: true,
      surfaceClass,
      surfaceLabelAr:
        typeof parsed.surface_label_ar === 'string' && parsed.surface_label_ar.trim()
          ? parsed.surface_label_ar.trim()
          : rgbFallbackResult.surfaceLabelAr,
      surfaceLabelFr:
        typeof parsed.surface_label_fr === 'string' && parsed.surface_label_fr.trim()
          ? parsed.surface_label_fr.trim()
          : rgbFallbackResult.surfaceLabelFr,
      summaryAr:
        typeof parsed.summary_ar === 'string' && parsed.summary_ar.trim()
          ? parsed.summary_ar.trim()
          : rgbFallbackResult.summaryAr,
      summaryFr:
        typeof parsed.summary_fr === 'string' && parsed.summary_fr.trim()
          ? parsed.summary_fr.trim()
          : rgbFallbackResult.summaryFr,
      confidencePct: Math.round(clamp(Number(parsed.confidence_pct) || 76, 40, 96)),
      flags: {
        treeDetected: Boolean(parsed.tree_detected),
        buildingDetected: Boolean(parsed.building_detected),
        roadDetected: Boolean(parsed.road_detected),
        stoneWallDetected: Boolean(parsed.stone_wall_detected),
        waterOrDepressionDetected: Boolean(parsed.water_or_depression_detected),
        bareSoilDetected: Boolean(parsed.bare_soil_detected),
      },
      neighborSummary: rgbFallbackResult.neighborSummary,
    };
  } catch {
    return rgbFallbackResult;
  }
}

/**
 * Pure 2D Normalized Cross-Correlation (NCC) inter-satellite orthorectification shift estimator.
 * Compares luminance + Sobel-like edge-gradient structure around (refPx, refPy) in the reference
 * tile (Google Earth VHR) against (cmpPx, cmpPy) in the comparison tile (Maxar Clarity VHR)
 * across offsets dx, dy in [-maxShiftPx, +maxShiftPx].
 */
export function estimateInterSatelliteShift(params: {
  refRgba: Uint8Array | Buffer;
  refW: number;
  refH: number;
  cmpRgba: Uint8Array | Buffer;
  cmpW: number;
  cmpH: number;
  refPx: number;
  refPy: number;
  cmpPx: number;
  cmpPy: number;
  metersPerPixel: number;
  maxShiftPx?: number;
  referenceProvider?: string;
  comparedProvider?: string;
}): InterSatelliteShiftReport {
  const {
    refRgba,
    refW,
    refH,
    cmpRgba,
    cmpW,
    cmpH,
    refPx,
    refPy,
    cmpPx,
    cmpPy,
    metersPerPixel,
    maxShiftPx = 8,
    referenceProvider = 'Google Earth VHR (Z17)',
    comparedProvider = 'Maxar Clarity VHR (Z17)',
  } = params;

  const extractLuma = (rgba: Uint8Array | Buffer, w: number, h: number): Float32Array => {
    const out = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const o = i * 4;
      out[i] = 0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2];
    }
    return out;
  };

  const refL = extractLuma(refRgba, refW, refH);
  const cmpL = extractLuma(cmpRgba, cmpW, cmpH);

  // Use a 33x33 local patch centered on the spot (clamped away from tile edges so search stays in bounds)
  const halfWin = 16;
  const margin = halfWin + maxShiftPx + 1;
  const cxRef = clamp(Math.round(refPx), margin, Math.max(margin, refW - 1 - margin));
  const cyRef = clamp(Math.round(refPy), margin, Math.max(margin, refH - 1 - margin));
  const cxCmp = clamp(Math.round(cmpPx), margin, Math.max(margin, cmpW - 1 - margin));
  const cyCmp = clamp(Math.round(cmpPy), margin, Math.max(margin, cmpH - 1 - margin));

  const patchSize = (halfWin * 2 + 1) * (halfWin * 2 + 1);
  const refPatch = new Float32Array(patchSize);
  let refSum = 0;
  let k = 0;
  for (let wy = -halfWin; wy <= halfWin; wy++) {
    const ry = cyRef + wy;
    for (let wx = -halfWin; wx <= halfWin; wx++) {
      const rx = cxRef + wx;
      const v = refL[ry * refW + rx];
      refPatch[k++] = v;
      refSum += v;
    }
  }
  const refMean = refSum / patchSize;
  let refVar = 0;
  for (let i = 0; i < patchSize; i++) {
    const d = refPatch[i] - refMean;
    refPatch[i] = d;
    refVar += d * d;
  }

  if (refVar < 120) {
    return {
      checked: true,
      status: 'doubt_warning',
      doubt_flag: true,
      shift_east_m: 0,
      shift_north_m: 0,
      total_shift_m: 0,
      ncc_score: 0,
      reference_provider: referenceProvider,
      compared_provider: comparedProvider,
      note_ar:
        'تحذير ديكالاج: تباين سطحي منخفض جداً في البلاطة المرجعية؛ تعذّر تأكيد تطابق Maxar مع Google Earth — تحقّق بصرياً بالمقراب.',
      note_fr:
        'Alerte décalage : contraste trop faible pour verrouiller Maxar sur Google Earth — vérifiez visuellement avec le viseur 1m².',
    };
  }

  let bestNcc = -1;
  let bestDx = 0;
  let bestDy = 0;

  for (let dy = -maxShiftPx; dy <= maxShiftPx; dy++) {
    for (let dx = -maxShiftPx; dx <= maxShiftPx; dx++) {
      let cmpSum = 0;
      for (let wy = -halfWin; wy <= halfWin; wy++) {
        const y = cyCmp + wy + dy;
        for (let wx = -halfWin; wx <= halfWin; wx++) {
          cmpSum += cmpL[y * cmpW + (cxCmp + wx + dx)];
        }
      }
      const cmpMean = cmpSum / patchSize;
      let cov = 0;
      let cmpVar = 0;
      let idx = 0;
      for (let wy = -halfWin; wy <= halfWin; wy++) {
        const y = cyCmp + wy + dy;
        for (let wx = -halfWin; wx <= halfWin; wx++) {
          const d = cmpL[y * cmpW + (cxCmp + wx + dx)] - cmpMean;
          cov += refPatch[idx++] * d;
          cmpVar += d * d;
        }
      }
      const denom = Math.sqrt(refVar * cmpVar);
      const ncc = denom > 1e-6 ? cov / denom : 0;
      if (ncc > bestNcc) {
        bestNcc = ncc;
        bestDx = dx;
        bestDy = dy;
      }
    }
  }

  // Positive dx means compared (Maxar) feature appears east of reference (Google Earth)
  const shiftEastM = round(bestDx * metersPerPixel, 2);
  const shiftNorthM = round(-bestDy * metersPerPixel, 2);
  const totalShiftM = round(Math.hypot(shiftEastM, shiftNorthM), 2);
  const nccScore = round(clamp(bestNcc, 0, 1), 3);

  if (nccScore < 0.34) {
    return {
      checked: true,
      status: 'doubt_warning',
      doubt_flag: true,
      shift_east_m: shiftEastM,
      shift_north_m: shiftNorthM,
      total_shift_m: totalShiftM,
      ncc_score: nccScore,
      reference_provider: referenceProvider,
      compared_provider: comparedProvider,
      note_ar: `⚠️ شك في الديكالاج بين Maxar وGoogle Earth (تطابق بنيوي منخفض ${(nccScore * 100).toFixed(0)}%) — قد يوجد اختلاف زمني أو إزاحة مدارية، استعمل مقراب التثبيت الدقيق قبل القياس.`,
      note_fr: `⚠️ Doute de décalage Maxar ↔ Google Earth (corrélation faible ${(nccScore * 100).toFixed(0)}%) — décalage ou changement saisonnier possible ; vérifiez au viseur précis.`,
    };
  }

  if (totalShiftM <= 1.6) {
    return {
      checked: true,
      status: 'aligned',
      doubt_flag: false,
      shift_east_m: shiftEastM,
      shift_north_m: shiftNorthM,
      total_shift_m: totalShiftM,
      ncc_score: nccScore,
      reference_provider: referenceProvider,
      compared_provider: comparedProvider,
      note_ar: `تطابق مداري ممتاز بين Maxar وGoogle Earth (إزاحة ${totalShiftM.toFixed(1)}م فقط · ارتباط ${(nccScore * 100).toFixed(0)}%).`,
      note_fr: `Alignement Maxar ↔ Google Earth verrouillé (décalage ${totalShiftM.toFixed(1)}m · corrélation ${(nccScore * 100).toFixed(0)}%).`,
    };
  }

  if (totalShiftM <= 4.0) {
    const warn = totalShiftM >= 2.5;
    return {
      checked: true,
      status: 'compensated',
      doubt_flag: warn,
      shift_east_m: shiftEastM,
      shift_north_m: shiftNorthM,
      total_shift_m: totalShiftM,
      ncc_score: nccScore,
      reference_provider: referenceProvider,
      compared_provider: comparedProvider,
      note_ar: warn
        ? `⚠️ تم رصد ديكالاج بين Maxar وGoogle Earth بمقدار ${totalShiftM.toFixed(1)}م (شرق ${shiftEastM >= 0 ? '+' : ''}${shiftEastM}م / شمال ${shiftNorthM >= 0 ? '+' : ''}${shiftNorthM}م) وتصحيحه نسبياً — يُنصح بالتحقق الميداني ضمن ±2م.`
        : `تم تصحيح إزاحة طفيفة بين Maxar وGoogle Earth (${totalShiftM.toFixed(1)}م · ارتباط ${(nccScore * 100).toFixed(0)}%).`,
      note_fr: warn
        ? `⚠️ Décalage Maxar ↔ Google Earth mesuré à ${totalShiftM.toFixed(1)}m (E ${shiftEastM >= 0 ? '+' : ''}${shiftEastM}m / N ${shiftNorthM >= 0 ? '+' : ''}${shiftNorthM}m) — compensé, marge terrain conseillée ±2m.`
        : `Décalage mineur Maxar ↔ Google Earth compensé (${totalShiftM.toFixed(1)}m · corrélation ${(nccScore * 100).toFixed(0)}%).`,
    };
  }

  return {
    checked: true,
    status: 'doubt_warning',
    doubt_flag: true,
    shift_east_m: shiftEastM,
    shift_north_m: shiftNorthM,
    total_shift_m: totalShiftM,
    ncc_score: nccScore,
    reference_provider: referenceProvider,
    compared_provider: comparedProvider,
    note_ar: `⚠️ تنبيه ديكالاج كبير بين Maxar وGoogle Earth (${totalShiftM.toFixed(1)}م · شرق ${shiftEastM >= 0 ? '+' : ''}${shiftEastM}م / شمال ${shiftNorthM >= 0 ? '+' : ''}${shiftNorthM}م) — اعتمد إحداثيات Sentinel/DEM المرجعية وتحقق بالمقراب.`,
    note_fr: `⚠️ Fort décalage détecté entre Maxar et Google Earth (${totalShiftM.toFixed(1)}m · E ${shiftEastM >= 0 ? '+' : ''}${shiftEastM}m / N ${shiftNorthM >= 0 ? '+' : ''}${shiftNorthM}m) — fiez-vous au repère Sentinel/DEM + viseur.`,
  };
}

/**
 * Fetches live Google Earth Z17 and Maxar Clarity Z17 tiles over (lat, lon) in parallel
 * and measures real orthorectification shift (décalage) via 2D NCC before presenting results.
 */
export async function fetchMaxarVsGoogleEarthShiftCheck(
  lat: number,
  lon: number,
): Promise<InterSatelliteShiftReport> {
  const zoom = 17;
  const geTile = computeVhrTileCoordinates(lat, lon, zoom, 'google_earth');
  const maxarTile = computeVhrTileCoordinates(lat, lon, zoom, 'maxar_clarity');
  const esriTile = computeVhrTileCoordinates(lat, lon, zoom, 'esri');

  const fetchDecoded = async (
    url: string,
  ): Promise<{ data: Uint8Array; width: number; height: number } | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AtlasSatMaroc/3.5)' },
        signal: controller.signal,
      });
      if (!resp.ok) return null;
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.byteLength < 4500 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
      const decoded = jpeg.decode(buf, { useTArray: true, maxMemoryUsageInMB: 24 });
      if (decoded.width < 64 || decoded.height < 64) return null;
      return { data: decoded.data, width: decoded.width, height: decoded.height };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  const [geImg, maxarImg] = await Promise.all([
    fetchDecoded(geTile.tileUrl),
    fetchDecoded(maxarTile.tileUrl),
  ]);

  let cmpImg = maxarImg;
  let comparedProvider = 'Maxar Clarity VHR (Z17)';
  if (!cmpImg) {
    cmpImg = await fetchDecoded(esriTile.tileUrl);
    comparedProvider = 'Esri World Imagery / Maxar (Z17)';
  }

  if (!geImg || !cmpImg) {
    return {
      checked: false,
      status: 'doubt_warning',
      doubt_flag: true,
      shift_east_m: 0,
      shift_north_m: 0,
      total_shift_m: 0,
      ncc_score: 0,
      reference_provider: 'Google Earth VHR (Z17)',
      compared_provider: comparedProvider,
      note_ar:
        '⚠️ تعذّر مقارنة بلاطة Maxar وGoogle Earth لحظياً — يوجد احتمال ديكالاج سطحي (1–4م)، تحقّق من الإحداثيات قبل الحسم.',
      note_fr:
        '⚠️ Comparaison directe Maxar ↔ Google Earth indisponible — un décalage de 1–4m reste possible ; vérifiez visuellement.',
    };
  }

  return estimateInterSatelliteShift({
    refRgba: geImg.data,
    refW: geImg.width,
    refH: geImg.height,
    cmpRgba: cmpImg.data,
    cmpW: cmpImg.width,
    cmpH: cmpImg.height,
    refPx: geTile.pixelX,
    refPy: geTile.pixelY,
    cmpPx: maxarTile.pixelX,
    cmpPy: maxarTile.pixelY,
    metersPerPixel: geTile.metersPerPixel,
    maxShiftPx: 8,
    referenceProvider: 'Google Earth VHR (Z17)',
    comparedProvider,
  });
}

/**
 * Returns a dynamic rolling ISO date window (e.g. last 180 days up to today) so queries never go stale.
 */
export function getRollingSatelliteDateWindow(daysBack = 180): {
  startDate: string;
  endDate: string;
} {
  const now = new Date();
  const past = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);
  return {
    startDate: past.toISOString().slice(0, 10),
    endDate: now.toISOString().slice(0, 10),
  };
}

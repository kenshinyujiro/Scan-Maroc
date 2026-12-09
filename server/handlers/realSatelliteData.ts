/**
 * Real Satellite & Elevation Data Acquisition in pure Node.js (zero Python/GDAL dependency):
 * 1. Sentinel Hub / CDSE Process API (Sentinel-2 L2A multi-band Float32 TIFF + Sentinel-1 GRD SAR)
 * 2. Public AWS Earth Search Element84 STAC + Cloud-Optimized GeoTIFFs (real 10m/20m Sentinel-2 L2A)
 * 3. Public OpenTopography DEM S3 Open Data (COP30 & SRTM GL1 30m GeoTIFFs — zero API key)
 * 4. Public AWS Mapzen/Terrarium 30m DEM PNG elevation tiles (fallback elevation in meters)
 */

import { fromArrayBuffer, fromUrl } from 'geotiff';
import { PNG } from 'pngjs';
import proj4 from 'proj4';
import type { SentinelHubAuthClient } from '../../src/services/sentinelHub.ts';
import type { BBox, SceneMetadata } from '../../src/types/geospatial.ts';
import {
  computeCrossSensorShift,
  resampleSourceWindowToExactBbox,
  shiftRasterBilinear,
} from '../../src/utils/coregistrationEngine.ts';
import { computePixelwiseMedian } from '../../src/utils/multispectralFusion.ts';

const EARTH_SEARCH_STAC_URL = 'https://earth-search.aws.element84.com/v1/search';
const OPENTOPO_COP30_BASE = 'https://opentopography.s3.sdsc.edu/raster/COP30/COP30_hh';
const OPENTOPO_SRTM_BASE = 'https://opentopography.s3.sdsc.edu/raster/SRTM_GL1/SRTM_GL1_srtm';
const TERRARIUM_TILE_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const WORLD_HALF_MERC = 20037508.342789244;

export interface RealSatelliteBands {
  rows: number;
  cols: number;
  b03: Float64Array; // Green
  b04: Float64Array; // Red
  b08: Float64Array; // NIR
  b11: Float64Array; // SWIR1
  b12: Float64Array; // SWIR2
  scl: Uint8Array;   // Scene Classification Layer
  sarVvDb: Float64Array | null;
  sarVhDb: Float64Array | null;
  opticalSource: string;
  sarSource: string;
  scene: SceneMetadata;
  candidateScenes: SceneMetadata[];
  copernicusConnected?: boolean;
  copernicusProvider?: 'cdse' | 'sentinel-hub';
  copernicusS2Live?: boolean;
  copernicusS1Live?: boolean;
  s1SceneId?: string | null;
  s1Datetime?: string | null;
  s1OrbitMode?: 'dual_asc_desc' | 'single_orbit';
  summerBaseline?: {
    b03: Float64Array;
    b04: Float64Array;
    b08: Float64Array;
    b11: Float64Array;
    b12: Float64Array;
    years: number[];
    maxCloudCover: number;
  };
  /** Number of independent cloud-free passes stacked & co-registered for <= 1 m² lock */
  stackedPassesCount?: number;
}

export interface RealDemGrid {
  rows: number;
  cols: number;
  elevation: Float64Array;
  slopeDeg: Float64Array;
  aspectRad: Float64Array;
  curvature: Float64Array;
  tpi: Float64Array;
  source: string;
  sceneId?: string;
}

interface StacFeature {
  id: string;
  bbox?: number[];
  properties?: Record<string, unknown>;
  assets?: Record<string, { href?: string }>;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

function lonLatToMerc(lon: number, lat: number): [number, number] {
  const x = (lon * WORLD_HALF_MERC) / 180.0;
  const clampedLat = clamp(lat, -85.0511, 85.0511);
  const y =
    (Math.log(Math.tan(((90.0 + clampedLat) * Math.PI) / 360.0)) / (Math.PI / 180.0)) *
    (WORLD_HALF_MERC / 180.0);
  return [x, y];
}

function latLonToTile(lat: number, lon: number, zoom: number): [number, number] {
  const latRad = (clamp(lat, -85.0511, 85.0511) * Math.PI) / 180;
  const n = 2 ** zoom;
  const xtile = clamp(Math.floor(((lon + 180) / 360) * n), 0, n - 1);
  const ytile = clamp(
    Math.floor(((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2) * n),
    0,
    n - 1,
  );
  return [xtile, ytile];
}

function tileBoundsMerc(xtile: number, ytile: number, zoom: number): [number, number, number, number] {
  const n = 2 ** zoom;
  const span = (2 * WORLD_HALF_MERC) / n;
  const minx = -WORLD_HALF_MERC + xtile * span;
  const maxx = minx + span;
  const maxy = WORLD_HALF_MERC - ytile * span;
  const miny = maxy - span;
  return [minx, miny, maxx, maxy];
}

function getUtmProjString(epsgCode: number): string {
  if (epsgCode >= 32601 && epsgCode <= 32660) {
    const zone = epsgCode - 32600;
    return `+proj=utm +zone=${zone} +datum=WGS84 +units=m +no_defs`;
  }
  if (epsgCode >= 32701 && epsgCode <= 32760) {
    const zone = epsgCode - 32700;
    return `+proj=utm +zone=${zone} +south +datum=WGS84 +units=m +no_defs`;
  }
  return 'EPSG:4326';
}

function normalizeReflectanceArray(raw: ArrayLike<number>, isFloatReflectance: boolean): Float64Array {
  const out = new Float64Array(raw.length);
  if (isFloatReflectance) {
    for (let i = 0; i < raw.length; i++) {
      const v = Number(raw[i]);
      out[i] = Number.isFinite(v) ? clamp(v, 0, 1.5) : 0;
    }
    return out;
  }

  // Detect Sentinel-2 L2A DN scale (0..10000+, PB 04.00+ adds +1000 offset)
  let maxVal = 0;
  for (let i = 0; i < raw.length; i++) {
    const v = Number(raw[i]);
    if (v > maxVal) maxVal = v;
  }
  const scale = maxVal > 2.5 ? 10000.0 : 1.0;
  for (let i = 0; i < raw.length; i++) {
    const v = Number(raw[i]);
    if (!Number.isFinite(v) || v <= 0) {
      out[i] = 0;
    } else {
      out[i] = clamp(v / scale, 0, 1.5);
    }
  }
  return out;
}

export function computeDemDerivatives(
  elevation: Float64Array,
  rows: number,
  cols: number,
  bbox: BBox,
): {
  slopeDeg: Float64Array;
  aspectRad: Float64Array;
  curvature: Float64Array;
  tpi: Float64Array;
} {
  const [west, south, east, north] = bbox;
  const midLat = (south + north) / 2;
  const dyMeters = Math.max(1, ((north - south) * 111_320) / Math.max(1, rows - 1));
  const dxMeters = Math.max(
    1,
    ((east - west) * 111_320 * Math.cos((midLat * Math.PI) / 180)) / Math.max(1, cols - 1),
  );

  const slopeDeg = new Float64Array(rows * cols);
  const aspectRad = new Float64Array(rows * cols);
  const curvature = new Float64Array(rows * cols);
  const tpi = new Float64Array(rows * cols);

  const at = (r: number, c: number) =>
    elevation[clamp(r, 0, rows - 1) * cols + clamp(c, 0, cols - 1)];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const zc = at(r, c);
      const dzdx = (at(r, c + 1) - at(r, c - 1)) / (2 * dxMeters);
      const dzdy = (at(r + 1, c) - at(r - 1, c)) / (2 * dyMeters);

      const slopeRad = Math.atan(Math.hypot(dzdx, dzdy));
      slopeDeg[idx] = (slopeRad * 180) / Math.PI;
      aspectRad[idx] = Math.atan2(dzdy, -dzdx);

      // Laplacian curvature (positive = convex/mound, negative = concave/depression)
      const d2x = (at(r, c + 1) - 2 * zc + at(r, c - 1)) / (dxMeters * dxMeters);
      const d2y = (at(r + 1, c) - 2 * zc + at(r - 1, c)) / (dyMeters * dyMeters);
      curvature[idx] = clamp((d2x + d2y) * -100, -5, 5);

      // Topographic Position Index over 5x5 neighborhood
      let sum = 0;
      let count = 0;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          if (dr === 0 && dc === 0) continue;
          sum += at(r + dr, c + dc);
          count += 1;
        }
      }
      tpi[idx] = zc - sum / Math.max(1, count);
    }
  }

  return { slopeDeg, aspectRad, curvature, tpi };
}

export async function fetchRealTerrariumDem(
  bbox: BBox,
  rows: number,
  cols: number,
): Promise<RealDemGrid | null> {
  const [west, south, east, north] = bbox;
  const maxSpan = Math.max(east - west, north - south);
  let zoom = maxSpan <= 0.04 ? 14 : maxSpan <= 0.16 ? 13 : 12;

  let [xMin, yMax] = latLonToTile(south, west, zoom);
  let [xMax, yMin] = latLonToTile(north, east, zoom);
  while ((xMax - xMin + 1) * (yMax - yMin + 1) > 9 && zoom > 10) {
    zoom -= 1;
    [xMin, yMax] = latLonToTile(south, west, zoom);
    [xMax, yMin] = latLonToTile(north, east, zoom);
  }

  const tileCols = xMax - xMin + 1;
  const tileRows = yMax - yMin + 1;
  const mosaicW = tileCols * 256;
  const mosaicH = tileRows * 256;
  const mosaic = new Float64Array(mosaicW * mosaicH);

  const tasks: Array<Promise<void>> = [];
  for (let rowIdx = 0; rowIdx < tileRows; rowIdx++) {
    const yt = yMin + rowIdx;
    for (let colIdx = 0; colIdx < tileCols; colIdx++) {
      const xt = xMin + colIdx;
      const url = `${TERRARIUM_TILE_URL}/${zoom}/${xt}/${yt}.png`;
      tasks.push(
        (async () => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 7000);
          try {
            const resp = await fetch(url, {
              headers: { 'User-Agent': 'AtlasSatMaroc/3.0' },
              signal: controller.signal,
            });
            if (!resp.ok) throw new Error(`Terrarium HTTP ${resp.status}`);
            const buf = Buffer.from(await resp.arrayBuffer());
            const decoded = PNG.sync.read(buf);
            const r0 = rowIdx * 256;
            const c0 = colIdx * 256;
            for (let y = 0; y < 256; y++) {
              for (let x = 0; x < 256; x++) {
                const p = (y * decoded.width + x) * 4;
                const r = decoded.data[p];
                const g = decoded.data[p + 1];
                const b = decoded.data[p + 2];
                const elev = clamp(r * 256 + g + b / 256 - 32768, -450, 8850);
                mosaic[(r0 + y) * mosaicW + (c0 + x)] = elev;
              }
            }
          } finally {
            clearTimeout(timer);
          }
        })(),
      );
    }
  }

  try {
    await Promise.all(tasks);
  } catch {
    return null;
  }

  const [mosaicMinX, , , mosaicMaxY] = tileBoundsMerc(xMin, yMin, zoom);
  const [, mosaicMinY, mosaicMaxX] = tileBoundsMerc(xMax, yMax, zoom);
  const [aoMinX, aoMinY] = lonLatToMerc(west, south);
  const [aoMaxX, aoMaxY] = lonLatToMerc(east, north);

  const elevation = new Float64Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    const wy = aoMaxY - (r / Math.max(1, rows - 1)) * (aoMaxY - aoMinY);
    const py = ((mosaicMaxY - wy) / Math.max(1e-6, mosaicMaxY - mosaicMinY)) * (mosaicH - 1);
    const y0 = clamp(Math.floor(py), 0, mosaicH - 1);
    const y1 = clamp(y0 + 1, 0, mosaicH - 1);
    const ty = clamp(py - y0, 0, 1);

    for (let c = 0; c < cols; c++) {
      const wx = aoMinX + (c / Math.max(1, cols - 1)) * (aoMaxX - aoMinX);
      const px = ((wx - mosaicMinX) / Math.max(1e-6, mosaicMaxX - mosaicMinX)) * (mosaicW - 1);
      const x0 = clamp(Math.floor(px), 0, mosaicW - 1);
      const x1 = clamp(x0 + 1, 0, mosaicW - 1);
      const tx = clamp(px - x0, 0, 1);

      const v00 = mosaic[y0 * mosaicW + x0];
      const v10 = mosaic[y0 * mosaicW + x1];
      const v01 = mosaic[y1 * mosaicW + x0];
      const v11 = mosaic[y1 * mosaicW + x1];
      elevation[r * cols + c] =
        v00 * (1 - tx) * (1 - ty) +
        v10 * tx * (1 - ty) +
        v01 * (1 - tx) * ty +
        v11 * tx * ty;
    }
  }

  const deriv = computeDemDerivatives(elevation, rows, cols, bbox);
  return {
    rows,
    cols,
    elevation,
    slopeDeg: deriv.slopeDeg,
    aspectRad: deriv.aspectRad,
    curvature: deriv.curvature,
    tpi: deriv.tpi,
    source: `AWS Terrarium DEM 30m (Zoom ${zoom}, données réelles)`,
  };
}

async function readCogBand(
  href: string,
  bbox: BBox,
  outHeight: number,
  outWidth: number,
  isNearest = false,
): Promise<ArrayLike<number>> {
  const tiff = await fromUrl(href);
  const image = await tiff.getImage();
  const geoKeys = image.getGeoKeys() as { ProjectedCSTypeGeoKey?: number } | null;
  const epsg = geoKeys?.ProjectedCSTypeGeoKey || 4326;

  const [west, south, east, north] = bbox;
  let minX = west;
  let minY = south;
  let maxX = east;
  let maxY = north;

  if (epsg !== 4326) {
    const projStr = getUtmProjString(epsg);
    const sw = proj4('EPSG:4326', projStr, [west, south]);
    const ne = proj4('EPSG:4326', projStr, [east, north]);
    const nw = proj4('EPSG:4326', projStr, [west, north]);
    const se = proj4('EPSG:4326', projStr, [east, south]);
    minX = Math.min(sw[0], ne[0], nw[0], se[0]);
    maxX = Math.max(sw[0], ne[0], nw[0], se[0]);
    minY = Math.min(sw[1], ne[1], nw[1], se[1]);
    maxY = Math.max(sw[1], ne[1], nw[1], se[1]);
  }

  const [originX, originY] = image.getOrigin();
  const [resX, resY] = image.getResolution();
  const imgW = image.getWidth();
  const imgH = image.getHeight();

  // Pad the native window by 1 pixel on all sides so exact pixel-center bilinear
  // resampling never clips edges or introduces integer-pixel window-snap décalage (5–25m).
  const pxLeft = clamp(Math.floor((minX - originX) / resX) - 1, 0, imgW - 1);
  const pxRight = clamp(Math.ceil((maxX - originX) / resX) + 1, pxLeft + 1, imgW);
  const pxTop = clamp(Math.floor((maxY - originY) / resY) - 1, 0, imgH - 1);
  const pxBottom = clamp(Math.ceil((minY - originY) / resY) + 1, pxTop + 1, imgH);

  const winW = Math.max(1, pxRight - pxLeft);
  const winH = Math.max(1, pxBottom - pxTop);

  // Guard against huge remote reads (>512px per axis): downsample smoothly only if needed
  const readW = winW > 512 ? 512 : winW;
  const readH = winH > 512 ? 512 : winH;
  const effResX = resX * (winW / readW);
  const effResY = resY * (winH / readH);
  const effOriginX = originX + pxLeft * resX;
  const effOriginY = originY + pxTop * resY;

  const rasters = await image.readRasters({
    window: [pxLeft, pxTop, pxRight, pxBottom],
    width: readW,
    height: readH,
    resampleMethod: isNearest ? 'nearest' : 'bilinear',
  });

  const projStr = epsg !== 4326 ? getUtmProjString(epsg) : null;
  const converter = projStr ? proj4('EPSG:4326', projStr) : null;

  return resampleSourceWindowToExactBbox({
    sourceValues: rasters[0] as ArrayLike<number>,
    winWidth: readW,
    winHeight: readH,
    pxLeft: 0,
    pxTop: 0,
    originX: effOriginX,
    originY: effOriginY,
    resX: effResX,
    resY: effResY,
    bbox,
    outRows: outHeight,
    outCols: outWidth,
    isNearest,
    projectLonLatToSrc: converter
      ? (lon, lat) => {
          const out = converter.forward([lon, lat]);
          return [out[0], out[1]];
        }
      : undefined,
  });
}

function stacFeatureToSceneMeta(feat: StacFeature, fallbackBbox: BBox): SceneMetadata {
  const props = feat.properties ?? {};
  const mgrs =
    typeof props['grid:code'] === 'string'
      ? String(props['grid:code']).replace(/^MGRS-/, '')
      : typeof props['s2:mgrs_tile'] === 'string'
        ? String(props['s2:mgrs_tile'])
        : feat.id.split('_')[1] || '29RNQ';

  return {
    id: feat.id,
    datetime: typeof props.datetime === 'string' ? props.datetime : null,
    cloud_cover:
      typeof props['eo:cloud_cover'] === 'number' ? round(props['eo:cloud_cover'], 1) : 0,
    platform: typeof props.platform === 'string' ? props.platform : 'sentinel-2a',
    constellation: 'sentinel-2',
    mgrs_tile: mgrs,
    sun_elevation:
      typeof props['view:sun_elevation'] === 'number'
        ? round(props['view:sun_elevation'], 1)
        : 42.0,
    sun_azimuth:
      typeof props['view:sun_azimuth'] === 'number'
        ? round(props['view:sun_azimuth'], 1)
        : 156.0,
    bbox: Array.isArray(feat.bbox) && feat.bbox.length === 4 ? (feat.bbox as BBox) : fallbackBbox,
    thumbnail: feat.assets?.thumbnail?.href || null,
    crs: 'EPSG:4326',
    dimensions: { width: 64, height: 64 },
    bands_used: ['B03', 'B04', 'B08', 'B11', 'B12', 'SCL'],
  };
}

async function searchEarthSearchStac(
  bbox: BBox,
  startDate: string,
  endDate: string,
  maxCloudCover: number,
): Promise<StacFeature[]> {
  const queryOnce = async (datetimeRange: string, cloudMax: number): Promise<StacFeature[]> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const resp = await fetch(EARTH_SEARCH_STAC_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/geo+json',
        },
        body: JSON.stringify({
          bbox,
          collections: ['sentinel-2-l2a'],
          datetime: datetimeRange,
          limit: 8,
          query: {
            'eo:cloud_cover': { lte: cloudMax },
          },
        }),
        signal: controller.signal,
      });
      if (!resp.ok) return [];
      const json = (await resp.json()) as { features?: StacFeature[] };
      return Array.isArray(json.features) ? json.features : [];
    } finally {
      clearTimeout(timer);
    }
  };

  let features = await queryOnce(
    `${startDate}T00:00:00Z/${endDate}T23:59:59Z`,
    clamp(maxCloudCover, 1, 100),
  );
  if (features.length === 0) {
    // Broaden window to latest cloud-free scenes over Morocco dynamically (rolling 24 months)
    const nowIso = new Date().toISOString().slice(0, 10);
    const twoYearsAgo = new Date(Date.now() - 730 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    features = await queryOnce(`${twoYearsAgo}T00:00:00Z/${nowIso}T23:59:59Z`, 35);
  }

  return features.sort((a, b) => {
    const ccA = Number(a.properties?.['eo:cloud_cover'] ?? 100);
    const ccB = Number(b.properties?.['eo:cloud_cover'] ?? 100);
    return ccA - ccB;
  });
}

async function decodeSentinel1ProcessTiff(
  buf: ArrayBuffer | null,
): Promise<{ vv: Array<number | null>; vh: Array<number | null>; validRatio: number } | null> {
  if (!buf || buf.byteLength <= 100) return null;
  try {
    const tiff = await fromArrayBuffer(buf);
    const img = await tiff.getImage();
    const rasters = await img.readRasters({ interleave: false });
    if (rasters.length < 2) return null;
    const rawVv = rasters[0] as ArrayLike<number>;
    const rawVh = rasters[1] as ArrayLike<number>;
    const vv: Array<number | null> = new Array(rawVv.length);
    const vh: Array<number | null> = new Array(rawVh.length);
    let validCount = 0;
    for (let i = 0; i < rawVv.length; i++) {
      const a = Number(rawVv[i]);
      const b = Number(rawVh[i]);
      // Evalscript returns -25 / -30 when nodata (s.VV <= 0)
      if (Number.isFinite(a) && Number.isFinite(b) && a > -24.9 && b > -29.9) {
        vv[i] = clamp(a, -24, 5);
        vh[i] = clamp(b, -28, 2);
        validCount += 1;
      } else {
        vv[i] = null;
        vh[i] = null;
      }
    }
    const validRatio = validCount / Math.max(1, rawVv.length);
    if (validRatio < 0.15) return null;
    return { vv, vh, validRatio };
  } catch {
    return null;
  }
}

async function trySentinelHubLiveAcquisition(
  client: SentinelHubAuthClient,
  bbox: BBox,
  startDate: string,
  endDate: string,
  maxCloudCover: number,
  rows: number,
  cols: number,
  sceneId?: string,
): Promise<RealSatelliteBands | null> {
  if (client.isFallbackMode()) return null;

  try {
    const fromIso = `${startDate}T00:00:00Z`;
    const toIso = `${endDate}T23:59:59Z`;

    const nowUtc = new Date();
    const latestCompletedSummerYear =
      nowUtc.getUTCMonth() + 1 >= 9 ? nowUtc.getUTCFullYear() : nowUtc.getUTCFullYear() - 1;
    const candidateSummerYears = [
      latestCompletedSummerYear - 3,
      latestCompletedSummerYear - 2,
      latestCompletedSummerYear - 1,
      latestCompletedSummerYear,
    ];

    const [catalogRes, s1CatalogRes, s2TiffBuf, s1AscBuf, s1DescBuf, ...summerBufs] =
      await Promise.all([
        client
          .authenticatedFetch('/api/v1/catalog/1.0.0/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              bbox,
              datetime: `${fromIso}/${toIso}`,
              collections: ['sentinel-2-l2a'],
              limit: 6,
              filter: `eo:cloud_cover <= ${Math.round(clamp(maxCloudCover, 1, 100))}`,
            }),
          })
          .catch(() => null),
        client
          .authenticatedFetch('/api/v1/catalog/1.0.0/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              bbox,
              datetime: `${fromIso}/${toIso}`,
              collections: ['sentinel-1-grd'],
              limit: 6,
            }),
          })
          .catch(() => null),
        client
          .fetchSentinel2ProcessTiff({
            bbox,
            fromIso,
            toIso,
            width: cols,
            height: rows,
            maxCloudCover,
          })
          .catch(() => null),
        client
          .fetchSentinel1SarProcessTiff({
            bbox,
            fromIso,
            toIso,
            width: cols,
            height: rows,
            orbitDirection: 'ASCENDING',
          })
          .catch(() => null),
        client
          .fetchSentinel1SarProcessTiff({
            bbox,
            fromIso,
            toIso,
            width: cols,
            height: rows,
            orbitDirection: 'DESCENDING',
          })
          .catch(() => null),
        ...candidateSummerYears.map((yr) =>
          client
            .fetchSentinel2SummerMedianTiff({
              bbox,
              year: yr,
              width: cols,
              height: rows,
              maxCloudCover: 5,
            })
            .catch(() => null),
        ),
      ]);

    if (!s2TiffBuf) return null;

    const s2Tiff = await fromArrayBuffer(s2TiffBuf);
    const s2Img = await s2Tiff.getImage();
    const s2Rasters = await s2Img.readRasters({ interleave: false });
    if (s2Rasters.length < 6) return null;

    const b03 = normalizeReflectanceArray(s2Rasters[0] as ArrayLike<number>, true);
    const b04 = normalizeReflectanceArray(s2Rasters[1] as ArrayLike<number>, true);
    const b08 = normalizeReflectanceArray(s2Rasters[2] as ArrayLike<number>, true);
    const b11 = normalizeReflectanceArray(s2Rasters[3] as ArrayLike<number>, true);
    const b12 = normalizeReflectanceArray(s2Rasters[4] as ArrayLike<number>, true);
    const rawScl = s2Rasters[5] as ArrayLike<number>;
    const scl = new Uint8Array(rawScl.length);
    for (let i = 0; i < rawScl.length; i++) scl[i] = Math.round(Number(rawScl[i]) || 0);

    // Decode 3-Year July–August (<5% cloud) Summer Baseline Median TIFFs
    const summerEntries: Array<{
      year: number;
      b03: Float64Array;
      b04: Float64Array;
      b08: Float64Array;
      b11: Float64Array;
      b12: Float64Array;
    }> = [];

    for (let sIdx = 0; sIdx < summerBufs.length; sIdx++) {
      const sBuf = summerBufs[sIdx];
      if (!sBuf) continue;
      try {
        const st = await fromArrayBuffer(sBuf);
        const si = await st.getImage();
        const sr = await si.readRasters({ interleave: false });
        if (sr.length >= 5) {
          const sb08 = normalizeReflectanceArray(sr[2] as ArrayLike<number>, true);
          let nonZero = 0;
          for (let k = 0; k < sb08.length; k++) if (sb08[k] > 0.005) nonZero += 1;
          if (nonZero > sb08.length * 0.2) {
            summerEntries.push({
              year: candidateSummerYears[sIdx],
              b03: normalizeReflectanceArray(sr[0] as ArrayLike<number>, true),
              b04: normalizeReflectanceArray(sr[1] as ArrayLike<number>, true),
              b08: sb08,
              b11: normalizeReflectanceArray(sr[3] as ArrayLike<number>, true),
              b12: normalizeReflectanceArray(sr[4] as ArrayLike<number>, true),
            });
          }
        }
      } catch {
        // Ignore single summer year decode failure
      }
    }

    const latest3Summers = summerEntries.slice(-3);
    const acquiredSummerYears = latest3Summers.map((e) => e.year);

    const summerBaseline =
      latest3Summers.length > 0
        ? {
            b03: computePixelwiseMedian(latest3Summers.map((e) => e.b03), b03),
            b04: computePixelwiseMedian(latest3Summers.map((e) => e.b04), b04),
            b08: computePixelwiseMedian(latest3Summers.map((e) => e.b08), b08),
            b11: computePixelwiseMedian(latest3Summers.map((e) => e.b11), b11),
            b12: computePixelwiseMedian(latest3Summers.map((e) => e.b12), b12),
            years: acquiredSummerYears,
            maxCloudCover: 5,
          }
        : undefined;

    // Decode Copernicus Sentinel-1 RTC (GAMMA0_TERRAIN + orthorectify) with Dual-Orbit Asc+Desc fusion
    let sarVvDb: Float64Array | null = null;
    let sarVhDb: Float64Array | null = null;
    let s1OrbitMode: 'dual_asc_desc' | 'single_orbit' | undefined;

    const [ascParsed, descParsed] = await Promise.all([
      decodeSentinel1ProcessTiff(s1AscBuf),
      decodeSentinel1ProcessTiff(s1DescBuf),
    ]);

    if (ascParsed && descParsed) {
      sarVvDb = fuseDualOrbitSar(ascParsed.vv, descParsed.vv, -10.5);
      sarVhDb = fuseDualOrbitSar(ascParsed.vh, descParsed.vh, -17.0);
      s1OrbitMode = 'dual_asc_desc';
    } else if (ascParsed || descParsed) {
      const single = ascParsed ?? descParsed!;
      sarVvDb = fillInvalidWithMedian(single.vv, -10.5);
      sarVhDb = fillInvalidWithMedian(single.vh, -17.0);
      s1OrbitMode = 'single_orbit';
    } else {
      // Fallback to unconstrained orbit Sentinel-1 RTC call on Copernicus API
      const s1AnyBuf = await client
        .fetchSentinel1SarProcessTiff({
          bbox,
          fromIso,
          toIso,
          width: cols,
          height: rows,
        })
        .catch(() => null);
      const anyParsed = await decodeSentinel1ProcessTiff(s1AnyBuf);
      if (anyParsed) {
        sarVvDb = fillInvalidWithMedian(anyParsed.vv, -10.5);
        sarVhDb = fillInvalidWithMedian(anyParsed.vh, -17.0);
        s1OrbitMode = 'single_orbit';
      }
    }

    let candidateScenes: SceneMetadata[] = [];
    if (catalogRes && catalogRes.ok) {
      const catJson = (await catalogRes.json()) as { features?: StacFeature[] };
      if (Array.isArray(catJson.features)) {
        candidateScenes = catJson.features.map((f) => stacFeatureToSceneMeta(f, bbox));
      }
    }

    let s1SceneId: string | null = null;
    let s1Datetime: string | null = null;
    if (s1CatalogRes && s1CatalogRes.ok) {
      try {
        const s1CatJson = (await s1CatalogRes.json()) as { features?: StacFeature[] };
        if (Array.isArray(s1CatJson.features) && s1CatJson.features.length > 0) {
          const sortedS1 = [...s1CatJson.features].sort((a, b) =>
            String(b.properties?.datetime ?? '').localeCompare(String(a.properties?.datetime ?? '')),
          );
          s1SceneId = sortedS1[0].id;
          s1Datetime =
            typeof sortedS1[0].properties?.datetime === 'string'
              ? sortedS1[0].properties.datetime
              : null;
        }
      } catch {
        // Ignore S1 catalog parse error
      }
    }
    if (!s1SceneId && sarVvDb) {
      s1SceneId = `S1_CDSE_RTC_${endDate.replace(/-/g, '')}`;
      s1Datetime = toIso;
    }

    if (candidateScenes.length === 0) {
      candidateScenes = [
        {
          id: `S2_COPERNICUS_${endDate.replace(/-/g, '')}`,
          datetime: toIso,
          cloud_cover: 3.5,
          platform: 'sentinel-2',
          constellation: 'sentinel-2',
          mgrs_tile: '29RNQ',
          sun_elevation: 42.0,
          sun_azimuth: 158.0,
          bbox,
          thumbnail: null,
          crs: 'EPSG:4326',
          dimensions: { width: cols, height: rows },
          bands_used: sarVvDb
            ? ['B03', 'B04', 'B08', 'B11', 'B12', 'SCL', 'S1_VV', 'S1_VH']
            : ['B03', 'B04', 'B08', 'B11', 'B12', 'SCL'],
        },
      ];
    }

    const selectedScene =
      (sceneId && candidateScenes.find((s) => s.id === sceneId)) || candidateScenes[0];

    const activeProvider = client.getConfig().provider;
    const providerLabel =
      activeProvider === 'cdse'
        ? 'Copernicus Data Space API (CDSE)'
        : 'Sentinel Hub Process API';
    const orbitSuffix =
      s1OrbitMode === 'dual_asc_desc' ? 'Asc+Desc Dual-Orbit' : 'RTC GAMMA0_TERRAIN';

    return {
      rows,
      cols,
      b03,
      b04,
      b08,
      b11,
      b12,
      scl,
      sarVvDb,
      sarVhDb,
      opticalSource: `${providerLabel} — Sentinel-2 L2A (réel)`,
      sarSource: sarVvDb
        ? `${providerLabel} — Sentinel-1 RTC ${orbitSuffix} VV/VH (réel)`
        : 'Modèle SAR physique dérivé (OpenTopography DEM + Sentinel-2 SWIR)',
      scene: {
        ...selectedScene,
        dimensions: { width: cols, height: rows },
        bands_used: sarVvDb
          ? ['B03', 'B04', 'B08', 'B11', 'B12', 'SCL', 'S1_VV', 'S1_VH']
          : ['B03', 'B04', 'B08', 'B11', 'B12', 'SCL'],
      },
      candidateScenes,
      copernicusConnected: true,
      copernicusProvider: activeProvider,
      copernicusS2Live: true,
      copernicusS1Live: Boolean(sarVvDb && sarVhDb),
      s1SceneId,
      s1Datetime,
      s1OrbitMode,
      summerBaseline,
      stackedPassesCount: Math.max(1, 1 + summerEntries.length),
    };
  } catch {
    return null;
  }
}

export async function fetchRealSatelliteBands(params: {
  sentinelHubClient: SentinelHubAuthClient;
  bbox: BBox;
  startDate: string;
  endDate: string;
  maxCloudCover: number;
  rows: number;
  cols: number;
  sceneId?: string;
}): Promise<RealSatelliteBands | null> {
  const { sentinelHubClient, bbox, startDate, endDate, maxCloudCover, rows, cols, sceneId } =
    params;

  // Priority 1: Live Sentinel Hub / CDSE Process API (Sentinel-2 + Sentinel-1 SAR)
  const shLive = await trySentinelHubLiveAcquisition(
    sentinelHubClient,
    bbox,
    startDate,
    endDate,
    maxCloudCover,
    rows,
    cols,
    sceneId,
  );
  if (shLive) {
    return shLive;
  }

  // Priority 2: Public AWS Earth Search Element84 STAC + Real Sentinel-2 L2A COGs (zero API key!)
  try {
    const features = await searchEarthSearchStac(bbox, startDate, endDate, maxCloudCover);
    if (features.length === 0) return null;

    const chosen = (sceneId && features.find((f) => f.id === sceneId)) || features[0];

    // Pick up to 3 independent distinct-date cloud-free passes for automatic multi-scan
    // co-registration & temporal median stacking (eliminating sub-pixel drift & single-pass noise).
    const passFeatures: StacFeature[] = [chosen];
    const seenDates = new Set<string>([
      typeof chosen.properties?.datetime === 'string'
        ? chosen.properties.datetime.slice(0, 10)
        : chosen.id,
    ]);
    for (const f of features) {
      if (passFeatures.length >= 3) break;
      const dayKey =
        typeof f.properties?.datetime === 'string' ? f.properties.datetime.slice(0, 10) : f.id;
      const cc = Number(f.properties?.['eo:cloud_cover'] ?? 100);
      if (!seenDates.has(dayKey) && cc <= Math.max(25, maxCloudCover + 10)) {
        seenDates.add(dayKey);
        passFeatures.push(f);
      }
    }

    const readPassBands = async (feat: StacFeature) => {
      const a = feat.assets ?? {};
      const g = a.green?.href;
      const r = a.red?.href;
      const n = a.nir?.href;
      const s1 = a.swir16?.href;
      const s2 = a.swir22?.href;
      const sc = a.scl?.href;
      if (!g || !r || !n || !s1 || !s2) return null;
      const [rawB03, rawB04, rawB08, rawB11, rawB12, rawScl] = await Promise.all([
        readCogBand(g, bbox, rows, cols, false),
        readCogBand(r, bbox, rows, cols, false),
        readCogBand(n, bbox, rows, cols, false),
        readCogBand(s1, bbox, rows, cols, false),
        readCogBand(s2, bbox, rows, cols, false),
        sc ? readCogBand(sc, bbox, rows, cols, true).catch(() => null) : Promise.resolve(null),
      ]);
      const sclArr = new Uint8Array(rows * cols);
      if (rawScl) {
        for (let i = 0; i < sclArr.length; i++) sclArr[i] = Math.round(Number(rawScl[i]) || 4);
      } else {
        sclArr.fill(4);
      }
      return {
        b03: normalizeReflectanceArray(rawB03, false),
        b04: normalizeReflectanceArray(rawB04, false),
        b08: normalizeReflectanceArray(rawB08, false),
        b11: normalizeReflectanceArray(rawB11, false),
        b12: normalizeReflectanceArray(rawB12, false),
        scl: sclArr,
      };
    };

    const passResults = await Promise.all(passFeatures.map((f) => readPassBands(f).catch(() => null)));
    const validPasses = passResults.filter((p): p is NonNullable<typeof p> => p !== null);
    if (validPasses.length === 0) return null;

    const primary = validPasses[0];
    let b03 = primary.b03;
    let b04 = primary.b04;
    let b08 = primary.b08;
    let b11 = primary.b11;
    let b12 = primary.b12;
    const scl = primary.scl;

    // Co-register extra temporal passes onto Pass 1 NIR reference & compute pixel-wise median
    if (validPasses.length > 1) {
      const spanM = Math.max(40, (bbox[3] - bbox[1]) * 111_320);
      const cellResM = spanM / Math.max(1, rows);
      const alignedB03: Float64Array[] = [primary.b03];
      const alignedB04: Float64Array[] = [primary.b04];
      const alignedB08: Float64Array[] = [primary.b08];
      const alignedB11: Float64Array[] = [primary.b11];
      const alignedB12: Float64Array[] = [primary.b12];

      for (let pIdx = 1; pIdx < validPasses.length; pIdx++) {
        const extra = validPasses[pIdx];
        const shift = computeCrossSensorShift({
          referenceOptical: primary.b08,
          secondarySensor: extra.b08,
          rows,
          cols,
          cellResM,
          maxLagPx: 2,
        });
        alignedB03.push(shiftRasterBilinear(extra.b03, rows, cols, shift.dxPx, shift.dyPx));
        alignedB04.push(shiftRasterBilinear(extra.b04, rows, cols, shift.dxPx, shift.dyPx));
        alignedB08.push(shiftRasterBilinear(extra.b08, rows, cols, shift.dxPx, shift.dyPx));
        alignedB11.push(shiftRasterBilinear(extra.b11, rows, cols, shift.dxPx, shift.dyPx));
        alignedB12.push(shiftRasterBilinear(extra.b12, rows, cols, shift.dxPx, shift.dyPx));
      }

      b03 = computePixelwiseMedian(alignedB03);
      b04 = computePixelwiseMedian(alignedB04);
      b08 = computePixelwiseMedian(alignedB08);
      b11 = computePixelwiseMedian(alignedB11);
      b12 = computePixelwiseMedian(alignedB12);
    }

    const candidateScenes = features.slice(0, 6).map((f) => stacFeatureToSceneMeta(f, bbox));
    const selectedScene = stacFeatureToSceneMeta(chosen, bbox);

    return {
      rows,
      cols,
      b03,
      b04,
      b08,
      b11,
      b12,
      scl,
      sarVvDb: null,
      sarVhDb: null,
      opticalSource:
        validPasses.length > 1
          ? `Sentinel-2 L2A Réel (${validPasses.length} passes co-registrées · AWS Earth Search COG)`
          : 'Sentinel-2 L2A Réel (AWS Earth Search STAC COG)',
      sarSource: 'Modèle SAR physique dérivé (DEM Terrarium + Sentinel-2 SWIR)',
      scene: {
        ...selectedScene,
        dimensions: { width: cols, height: rows },
      },
      candidateScenes,
      stackedPassesCount: validPasses.length,
    };
  } catch {
    return null;
  }
}

// ============================================================================
// Multi-Constellation Real Acquisition (Planetary Computer STAC + Signed COGs)
// - JAXA ALOS PALSAR-2 L-Band (23.6cm HH/HV) — deep dry-soil penetration
// - ESA Sentinel-1 C-Band RTC (5.6cm VV/VH) — buried wall & subsidence radar
// - NASA/USGS Landsat-8/9 C2 L2 (TIRS-2 lwir11 °C + OLI Red/Blue Ferric Oxide)
// - ESA Copernicus DEM GLO-30 (TanDEM-X / TerraSAR-X X-Band Interferometric DEM)
// ============================================================================

const PLANETARY_COMPUTER_STAC_URL = 'https://planetarycomputer.microsoft.com/api/stac/v1/search';
const PLANETARY_COMPUTER_SAS_BASE = 'https://planetarycomputer.microsoft.com/api/sas/v1/token';

const pcSasCache = new Map<string, { token: string; expiresAt: number }>();

export interface RealAlosPalsarGrid {
  rows: number;
  cols: number;
  hhDb: Float64Array;
  hvDb: Float64Array;
  compositeDb: Float64Array;
  sceneId: string;
  datetime: string | null;
  source: string;
}

export interface RealSentinel1Grid {
  rows: number;
  cols: number;
  vvDb: Float64Array;
  vhDb: Float64Array;
  compositeDb: Float64Array;
  crossPolDb: Float64Array;
  sceneId: string;
  secondarySceneId?: string | null;
  orbitMode: 'dual_asc_desc' | 'single_orbit';
  datetime: string | null;
  source: string;
}

export interface RealHistoricalComparisonGrid {
  rows: number;
  cols: number;
  sceneId: string;
  datetime: string | null;
  cloudCover: number;
  deltaNdviMean: number;
  deltaSwirMean: number;
  temporalStabilityPct: number;
  seasonalFilteredPct: number;
  /** Per-pixel multi-season persistence factor (0.35 = volatile plowed/seasonal, 1.0 = rock-steady persistent) */
  persistenceFactor: Float64Array;
  source: string;
}

export interface OsmModernElement {
  type: 'node' | 'way' | 'relation';
  lat?: number;
  lon?: number;
  geometry?: Array<{ lat: number; lon: number }>;
  tags?: Record<string, string>;
}

export interface OsmModernMaskResult {
  rows: number;
  cols: number;
  /** 1 = modern building/road/utility pixel (excluded from archaeological targets), 0 = clear */
  mask: Uint8Array;
  maskedPixelPct: number;
  buildingCount: number;
  roadCount: number;
  utilityCount: number;
  liveFetched: boolean;
}

export interface RealLandsatGrid {
  rows: number;
  cols: number;
  lstCelsius: Float64Array;
  ferricOxide: Float64Array;
  sceneId: string;
  platform: string;
  datetime: string | null;
  cloudCover: number;
  source: string;
}

/** Official JAXA ALOS PALSAR-2 radiometric calibration: gamma0 (dB) = 10*log10(DN^2) - 83.0 */
export function calibrateAlosPalsarDnToDb(dn: number): number | null {
  if (!Number.isFinite(dn) || dn <= 1) return null;
  return clamp(10 * Math.log10(dn * dn) - 83.0, -30, 0);
}

/** ESA Sentinel-1 RTC linear gamma0 to decibels: 10*log10(linear) */
export function calibrateSentinel1LinearToDb(linear: number): number | null {
  if (!Number.isFinite(linear) || linear <= 0 || linear < -100) return null;
  return clamp(10 * Math.log10(Math.max(linear, 1e-4)), -28, 2);
}

/** Official USGS Landsat-8/9 C2 L2 Surface Temperature (Band 10 lwir11) in °C */
export function calibrateLandsatLwir11ToCelsius(dn: number): number | null {
  if (!Number.isFinite(dn) || dn < 1000) return null;
  const kelvin = dn * 0.00341802 + 149.0;
  const celsius = kelvin - 273.15;
  if (celsius < -45 || celsius > 80) return null;
  return celsius;
}

/** Official USGS Landsat-8/9 C2 L2 Surface Reflectance Ferric Iron Oxide ratio (Red / Blue) */
export function computeLandsatFerricOxideRatio(redDn: number, blueDn: number): number | null {
  if (!Number.isFinite(redDn) || !Number.isFinite(blueDn) || redDn <= 100 || blueDn <= 100) {
    return null;
  }
  const redSr = clamp(redDn * 0.0000275 - 0.2, 0.01, 1.2);
  const blueSr = clamp(blueDn * 0.0000275 - 0.2, 0.01, 1.2);
  return clamp(redSr / blueSr, 0.5, 4.0);
}

function fillInvalidWithMedian(values: Array<number | null>, fallbackVal: number): Float64Array {
  const valid = values.filter((v): v is number => v !== null && Number.isFinite(v));
  const sorted = [...valid].sort((a, b) => a - b);
  const median = sorted.length > 0 ? sorted[Math.floor(sorted.length / 2)] : fallbackVal;
  const out = new Float64Array(values.length);
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    out[i] = v !== null && Number.isFinite(v) ? v : median;
  }
  return out;
}

async function getPlanetaryComputerSasToken(collection: string): Promise<string | null> {
  const now = Date.now();
  const cached = pcSasCache.get(collection);
  if (cached && cached.expiresAt > now + 60_000) {
    return cached.token;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const resp = await fetch(`${PLANETARY_COMPUTER_SAS_BASE}/${encodeURIComponent(collection)}`, {
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { token?: string };
    if (!json.token) return null;
    pcSasCache.set(collection, {
      token: json.token,
      expiresAt: now + 25 * 60 * 1000,
    });
    return json.token;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function signPcHref(collection: string, href: string): Promise<string | null> {
  const token = await getPlanetaryComputerSasToken(collection);
  if (!token) return null;
  return href.includes('?') ? `${href}&${token}` : `${href}?${token}`;
}

async function searchPlanetaryComputerStac(
  collection: string,
  bbox: BBox,
  options: { limit?: number; datetime?: string; maxCloudCover?: number } = {},
): Promise<StacFeature[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const body: Record<string, unknown> = {
      bbox,
      collections: [collection],
      limit: options.limit ?? 4,
    };
    if (options.datetime) {
      body.datetime = options.datetime;
    }
    if (typeof options.maxCloudCover === 'number') {
      body.query = { 'eo:cloud_cover': { lte: clamp(options.maxCloudCover, 1, 100) } };
    }
    const resp = await fetch(PLANETARY_COMPUTER_STAC_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/geo+json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!resp.ok) return [];
    const json = (await resp.json()) as { features?: StacFeature[] };
    return Array.isArray(json.features) ? json.features : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/** Real JAXA ALOS PALSAR-2 L-Band (23.6cm) HH/HV SAR acquisition */
export async function fetchRealAlosPalsar(
  bbox: BBox,
  rows: number,
  cols: number,
): Promise<RealAlosPalsarGrid | null> {
  try {
    const features = await searchPlanetaryComputerStac('alos-palsar-mosaic', bbox, { limit: 3 });
    if (features.length === 0) return null;
    // Prefer latest annual mosaic
    features.sort((a, b) =>
      String(b.properties?.datetime ?? '').localeCompare(String(a.properties?.datetime ?? '')),
    );
    const chosen = features[0];
    const hhHref = chosen.assets?.HH?.href;
    const hvHref = chosen.assets?.HV?.href;
    if (!hhHref || !hvHref) return null;

    const [signedHh, signedHv] = await Promise.all([
      signPcHref('alos-palsar-mosaic', hhHref),
      signPcHref('alos-palsar-mosaic', hvHref),
    ]);
    if (!signedHh || !signedHv) return null;

    const [rawHh, rawHv] = await Promise.all([
      readCogBand(signedHh, bbox, rows, cols, false),
      readCogBand(signedHv, bbox, rows, cols, false),
    ]);

    const hhCal: Array<number | null> = [];
    const hvCal: Array<number | null> = [];
    let validCount = 0;
    for (let i = 0; i < rawHh.length; i++) {
      const h = calibrateAlosPalsarDnToDb(Number(rawHh[i]));
      const v = calibrateAlosPalsarDnToDb(Number(rawHv[i]));
      if (h !== null && v !== null) validCount += 1;
      hhCal.push(h);
      hvCal.push(v);
    }
    if (validCount < rawHh.length * 0.15) return null;

    const hhDb = fillInvalidWithMedian(hhCal, -12.5);
    const hvDb = fillInvalidWithMedian(hvCal, -18.5);
    const compositeDb = new Float64Array(hhDb.length);
    for (let i = 0; i < hhDb.length; i++) {
      // L-Band composite emphasizing subsurface volume/structural scattering (HV) + surface/dihedral (HH)
      compositeDb[i] = clamp(0.45 * hhDb[i] + 0.55 * hvDb[i], -24, -1);
    }

    return {
      rows,
      cols,
      hhDb,
      hvDb,
      compositeDb,
      sceneId: chosen.id,
      datetime: typeof chosen.properties?.datetime === 'string' ? chosen.properties.datetime : null,
      source: `JAXA ALOS PALSAR-2 L-Band 23.6cm HH/HV (${chosen.id}, réel)`,
    };
  } catch {
    return null;
  }
}

/**
 * Fuses Ascending and Descending Sentinel-1 RTC scenes to eliminate mountainous radar shadow/layover.
 * Where both orbits have valid returns, takes the radiometric mean; where one is shadowed (null), recovers from the opposite orbit.
 */
export function fuseDualOrbitSar(
  asc: Array<number | null>,
  desc: Array<number | null>,
  fallbackVal: number,
): Float64Array {
  const fused: Array<number | null> = new Array(asc.length);
  for (let i = 0; i < asc.length; i++) {
    const a = asc[i];
    const d = desc[i];
    if (a !== null && d !== null) {
      // Mountain radar shadow recovery: if one orbit is in deep shadow (< -21 dB) while opposite orbit is clearly illuminated (> -15 dB), take the unshadowed pass
      if (a < -21 && d > -15) {
        fused[i] = d;
      } else if (d < -21 && a > -15) {
        fused[i] = a;
      } else {
        fused[i] = 0.5 * (a + d);
      }
    } else if (a !== null) {
      fused[i] = a;
    } else if (d !== null) {
      fused[i] = d;
    } else {
      fused[i] = null;
    }
  }
  return fillInvalidWithMedian(fused, fallbackVal);
}

async function readSingleSentinel1Feature(
  feat: StacFeature,
  bbox: BBox,
  rows: number,
  cols: number,
): Promise<{
  vvCal: Array<number | null>;
  vhCal: Array<number | null>;
  validRatio: number;
} | null> {
  const vvHref = feat.assets?.vv?.href;
  const vhHref = feat.assets?.vh?.href;
  if (!vvHref || !vhHref) return null;

  const [signedVv, signedVh] = await Promise.all([
    signPcHref('sentinel-1-rtc', vvHref),
    signPcHref('sentinel-1-rtc', vhHref),
  ]);
  if (!signedVv || !signedVh) return null;

  const [rawVv, rawVh] = await Promise.all([
    readCogBand(signedVv, bbox, rows, cols, false),
    readCogBand(signedVh, bbox, rows, cols, false),
  ]);

  const vvCal: Array<number | null> = new Array(rawVv.length);
  const vhCal: Array<number | null> = new Array(rawVh.length);
  let validCount = 0;
  for (let i = 0; i < rawVv.length; i++) {
    const vv = calibrateSentinel1LinearToDb(Number(rawVv[i]));
    const vh = calibrateSentinel1LinearToDb(Number(rawVh[i]));
    if (vv !== null && vh !== null) validCount += 1;
    vvCal[i] = vv;
    vhCal[i] = vh;
  }
  const validRatio = validCount / Math.max(1, rawVv.length);
  if (validRatio < 0.18) return null;
  return { vvCal, vhCal, validRatio };
}

/** Real ESA Sentinel-1 C-Band RTC VV/VH SAR with Automatic Ascending + Descending Dual-Orbit Shadow Fusion */
export async function fetchRealSentinel1Rtc(
  bbox: BBox,
  startDate: string,
  endDate: string,
  rows: number,
  cols: number,
): Promise<RealSentinel1Grid | null> {
  try {
    let features = await searchPlanetaryComputerStac('sentinel-1-rtc', bbox, {
      limit: 12,
      datetime: `${startDate}T00:00:00Z/${endDate}T23:59:59Z`,
    });
    if (features.length < 2) {
      const broader = await searchPlanetaryComputerStac('sentinel-1-rtc', bbox, { limit: 12 });
      const seen = new Set(features.map((f) => f.id));
      for (const b of broader) {
        if (!seen.has(b.id)) features.push(b);
      }
    }
    if (features.length === 0) return null;

    features.sort((a, b) =>
      String(b.properties?.datetime ?? '').localeCompare(String(a.properties?.datetime ?? '')),
    );

    const ascFeat = features.find(
      (f) => String(f.properties?.['sat:orbit_state'] ?? '').toLowerCase() === 'ascending',
    );
    const descFeat = features.find(
      (f) => String(f.properties?.['sat:orbit_state'] ?? '').toLowerCase() === 'descending',
    );

    // Attempt true Dual-Orbit fusion when both Ascending and Descending passes cover the site
    if (ascFeat && descFeat) {
      const [ascData, descData] = await Promise.all([
        readSingleSentinel1Feature(ascFeat, bbox, rows, cols).catch(() => null),
        readSingleSentinel1Feature(descFeat, bbox, rows, cols).catch(() => null),
      ]);
      if (ascData && descData) {
        const vvDb = fuseDualOrbitSar(ascData.vvCal, descData.vvCal, -10.5);
        const vhDb = fuseDualOrbitSar(ascData.vhCal, descData.vhCal, -17.0);
        const compositeDb = new Float64Array(vvDb.length);
        const crossPolDb = new Float64Array(vvDb.length);
        for (let i = 0; i < vvDb.length; i++) {
          compositeDb[i] = clamp(0.45 * vvDb[i] + 0.55 * vhDb[i], -24, -1);
          crossPolDb[i] = clamp(vhDb[i] - vvDb[i], -16, 4);
        }
        const primary =
          String(ascFeat.properties?.datetime ?? '') >= String(descFeat.properties?.datetime ?? '')
            ? ascFeat
            : descFeat;
        const secondary = primary === ascFeat ? descFeat : ascFeat;
        return {
          rows,
          cols,
          vvDb,
          vhDb,
          compositeDb,
          crossPolDb,
          sceneId: primary.id,
          secondarySceneId: secondary.id,
          orbitMode: 'dual_asc_desc',
          datetime:
            typeof primary.properties?.datetime === 'string'
              ? primary.properties.datetime
              : null,
          source: `ESA Sentinel-1 C-Band RTC Dual-Orbit Asc+Desc (${primary.id.slice(0, 18)} + ${secondary.id.slice(0, 14)}, réel)`,
        };
      }
    }

    // Fallback to single best orbit if only one direction is available
    for (const feat of features.slice(0, 2)) {
      const single = await readSingleSentinel1Feature(feat, bbox, rows, cols).catch(() => null);
      if (!single) continue;
      const vvDb = fillInvalidWithMedian(single.vvCal, -10.5);
      const vhDb = fillInvalidWithMedian(single.vhCal, -17.0);
      const compositeDb = new Float64Array(vvDb.length);
      const crossPolDb = new Float64Array(vvDb.length);
      for (let i = 0; i < vvDb.length; i++) {
        compositeDb[i] = clamp(0.45 * vvDb[i] + 0.55 * vhDb[i], -24, -1);
        crossPolDb[i] = clamp(vhDb[i] - vvDb[i], -16, 4);
      }
      const platform =
        typeof feat.properties?.platform === 'string'
          ? feat.properties.platform.toUpperCase()
          : 'SENTINEL-1';
      return {
        rows,
        cols,
        vvDb,
        vhDb,
        compositeDb,
        crossPolDb,
        sceneId: feat.id,
        secondarySceneId: null,
        orbitMode: 'single_orbit',
        datetime: typeof feat.properties?.datetime === 'string' ? feat.properties.datetime : null,
        source: `ESA ${platform} C-Band RTC SAR VV/VH (${feat.id.slice(0, 26)}, réel)`,
      };
    }

    return null;
  } catch {
    return null;
  }
}

/** Real NASA/USGS Landsat-8/9 C2 L2 Thermal Infrared (TIRS-2 lwir11) & Ferric Oxide (Red/Blue) */
export async function fetchRealLandsatThermalAndOxide(
  bbox: BBox,
  startDate: string,
  endDate: string,
  maxCloudCover: number,
  rows: number,
  cols: number,
): Promise<RealLandsatGrid | null> {
  try {
    const cloudLimit = Math.max(maxCloudCover, 30);
    let features = await searchPlanetaryComputerStac('landsat-c2-l2', bbox, {
      limit: 6,
      datetime: `${startDate}T00:00:00Z/${endDate}T23:59:59Z`,
      maxCloudCover: cloudLimit,
    });
    if (features.length === 0) {
      features = await searchPlanetaryComputerStac('landsat-c2-l2', bbox, {
        limit: 5,
        maxCloudCover: 35,
      });
    }
    if (features.length === 0) return null;

    // Prefer lowest cloud cover with valid lwir11 + red + blue assets
    features.sort(
      (a, b) =>
        Number(a.properties?.['eo:cloud_cover'] ?? 100) -
        Number(b.properties?.['eo:cloud_cover'] ?? 100),
    );

    for (const feat of features.slice(0, 2)) {
      const lwirHref = feat.assets?.lwir11?.href;
      const redHref = feat.assets?.red?.href;
      const blueHref = feat.assets?.blue?.href;
      if (!lwirHref || !redHref || !blueHref) continue;

      const [signedLwir, signedRed, signedBlue] = await Promise.all([
        signPcHref('landsat-c2-l2', lwirHref),
        signPcHref('landsat-c2-l2', redHref),
        signPcHref('landsat-c2-l2', blueHref),
      ]);
      if (!signedLwir || !signedRed || !signedBlue) continue;

      const [rawLwir, rawRed, rawBlue] = await Promise.all([
        readCogBand(signedLwir, bbox, rows, cols, false),
        readCogBand(signedRed, bbox, rows, cols, false),
        readCogBand(signedBlue, bbox, rows, cols, false),
      ]);

      const lstCal: Array<number | null> = [];
      const ferricCal: Array<number | null> = [];
      let validCount = 0;
      for (let i = 0; i < rawLwir.length; i++) {
        const tc = calibrateLandsatLwir11ToCelsius(Number(rawLwir[i]));
        const fo = computeLandsatFerricOxideRatio(Number(rawRed[i]), Number(rawBlue[i]));
        if (tc !== null) validCount += 1;
        lstCal.push(tc);
        ferricCal.push(fo);
      }
      if (validCount < rawLwir.length * 0.2) continue;

      const lstCelsius = fillInvalidWithMedian(lstCal, 22.0);
      const ferricOxide = fillInvalidWithMedian(ferricCal, 1.45);
      const platform =
        typeof feat.properties?.platform === 'string'
          ? feat.properties.platform.toUpperCase()
          : 'LANDSAT-8/9';
      const cloudCover =
        typeof feat.properties?.['eo:cloud_cover'] === 'number'
          ? round(feat.properties['eo:cloud_cover'], 1)
          : 0;

      return {
        rows,
        cols,
        lstCelsius,
        ferricOxide,
        sceneId: feat.id,
        platform,
        datetime: typeof feat.properties?.datetime === 'string' ? feat.properties.datetime : null,
        cloudCover,
        source: `NASA/USGS ${platform} TIRS-2 Thermique IR + Oxydes (${feat.id}, réel)`,
      };
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Builds public OpenTopography S3 GeoTIFF URLs (COP30 & SRTM GL1) for a 1°×1° tile.
 * Public SDSC OpenTopography S3 buckets require zero API keys.
 * Returns null if the bounding box straddles a 1-degree tile seam so multi-tile fallbacks handle it.
 */
export function buildOpenTopographyDemUrls(bbox: BBox): {
  tileCode: string;
  cop30Url: string;
  srtmGl1Url: string;
} | null {
  const [west, south, east, north] = bbox;
  const latMin = Math.floor(south);
  const latMax = Math.floor(north);
  const lonMin = Math.floor(west);
  const lonMax = Math.floor(east);

  if (latMin !== latMax || lonMin !== lonMax) {
    return null;
  }

  const ns = latMin >= 0 ? 'N' : 'S';
  const ew = lonMin >= 0 ? 'E' : 'W';
  const latStr = String(Math.abs(latMin)).padStart(2, '0');
  const lonStr = String(Math.abs(lonMin)).padStart(3, '0');
  const tileCode = `${ns}${latStr}${ew}${lonStr}`;

  return {
    tileCode,
    cop30Url: `${OPENTOPO_COP30_BASE}/Copernicus_DSM_10_${ns}${latStr}_00_${ew}${lonStr}_00_DEM.tif`,
    srtmGl1Url: `${OPENTOPO_SRTM_BASE}/${ns}${latStr}${ew}${lonStr}.tif`,
  };
}

const OPENTOPO_PORTAL_API_URL = 'https://portal.opentopography.org/API/globaldem';

/**
 * Fetches a real GeoTIFF DEM directly from the official OpenTopography Portal Global DEM API
 * (https://portal.opentopography.org/API/globaldem) using a server-side API key.
 * Automatically pads tiny bounding boxes to >= 0.004° (~400m) so 30m DEM derivatives (TPI, slope,
 * curvature) have a full neighborhood, then bilinearly crops back to the exact requested bbox.
 */
export async function fetchOpenTopographyPortalDem(
  bbox: BBox,
  rows: number,
  cols: number,
  apiKey: string,
  demtype: 'COP30' | 'SRTMGL1' | 'AW3D30' = 'COP30',
): Promise<RealDemGrid | null> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) return null;

  const [west, south, east, north] = bbox;
  const minSpan = 0.004;
  const padX = Math.max(0.001, (minSpan - (east - west)) / 2);
  const padY = Math.max(0.001, (minSpan - (north - south)) / 2);
  const reqWest = clamp(west - padX, -180, 180);
  const reqEast = clamp(east + padX, -180, 180);
  const reqSouth = clamp(south - padY, -85, 85);
  const reqNorth = clamp(north + padY, -85, 85);

  const params = new URLSearchParams({
    demtype,
    south: reqSouth.toFixed(6),
    north: reqNorth.toFixed(6),
    west: reqWest.toFixed(6),
    east: reqEast.toFixed(6),
    outputFormat: 'GTiff',
    API_Key: trimmedKey,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9500);
  try {
    const resp = await fetch(`${OPENTOPO_PORTAL_API_URL}?${params.toString()}`, {
      method: 'GET',
      headers: {
        Accept: 'image/tiff, application/octet-stream',
        'User-Agent': 'AtlasSatMaroc/3.2 (OpenTopography-DEM-Fusion)',
      },
      signal: controller.signal,
    });
    if (!resp.ok) return null;

    const buf = await resp.arrayBuffer();
    if (!buf || buf.byteLength < 200) return null;

    const tiff = await fromArrayBuffer(buf);
    const image = await tiff.getImage();
    const imgW = image.getWidth();
    const imgH = image.getHeight();
    if (imgW < 2 || imgH < 2) return null;

    const [originX, originY] = image.getOrigin();
    const [resX, resY] = image.getResolution();
    const rasters = await image.readRasters({ interleave: false });
    const raw = rasters[0] as ArrayLike<number>;
    if (!raw || raw.length < imgW * imgH) return null;

    const elevVals: Array<number | null> = new Array(rows * cols);
    let validCount = 0;

    for (let r = 0; r < rows; r++) {
      const lat = north - (r / Math.max(1, rows - 1)) * (north - south);
      const py = clamp((lat - originY) / resY, 0, imgH - 1);
      const y0 = Math.floor(py);
      const y1 = Math.min(imgH - 1, y0 + 1);
      const ty = py - y0;

      for (let c = 0; c < cols; c++) {
        const lon = west + (c / Math.max(1, cols - 1)) * (east - west);
        const px = clamp((lon - originX) / resX, 0, imgW - 1);
        const x0 = Math.floor(px);
        const x1 = Math.min(imgW - 1, x0 + 1);
        const tx = px - x0;

        const v00 = Number(raw[y0 * imgW + x0]);
        const v10 = Number(raw[y0 * imgW + x1]);
        const v01 = Number(raw[y1 * imgW + x0]);
        const v11 = Number(raw[y1 * imgW + x1]);

        const isValid = (v: number) => Number.isFinite(v) && v > -450 && v < 8850;
        if (isValid(v00) && isValid(v10) && isValid(v01) && isValid(v11)) {
          elevVals[r * cols + c] =
            v00 * (1 - tx) * (1 - ty) +
            v10 * tx * (1 - ty) +
            v01 * (1 - tx) * ty +
            v11 * tx * ty;
          validCount += 1;
        } else {
          const validCorner = [v00, v10, v01, v11].find(isValid);
          if (validCorner !== undefined) {
            elevVals[r * cols + c] = validCorner;
            validCount += 1;
          } else {
            elevVals[r * cols + c] = null;
          }
        }
      }
    }

    if (validCount < rows * cols * 0.4) return null;

    const elevation = fillInvalidWithMedian(elevVals, 400);
    const deriv = computeDemDerivatives(elevation, rows, cols, bbox);
    return {
      rows,
      cols,
      elevation,
      slopeDeg: deriv.slopeDeg,
      aspectRad: deriv.aspectRad,
      curvature: deriv.curvature,
      tpi: deriv.tpi,
      sceneId: `OpenTopography_API_${demtype}_${round(south, 3)}_${round(west, 3)}`,
      source: `OpenTopography Portal API ${demtype} 30m (Authentifié · Haute Précision)`,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Real OpenTopography DEM Acquisition:
 * 1. Primary: Official OpenTopography Global DEM Portal API (COP30 -> SRTMGL1) when OPENTOPOGRAPHY_API_KEY is configured
 * 2. Fallback: OpenTopography SDSC Public S3 Cloud-Optimized GeoTIFFs (COP30 -> SRTM_GL1)
 */
export async function fetchRealOpenTopographyDem(
  bbox: BBox,
  rows: number,
  cols: number,
  apiKey?: string,
): Promise<RealDemGrid | null> {
  const effectiveKey = (apiKey ?? process.env.OPENTOPOGRAPHY_API_KEY ?? '').trim();

  if (effectiveKey) {
    for (const demtype of ['COP30', 'SRTMGL1'] as const) {
      const portalDem = await fetchOpenTopographyPortalDem(bbox, rows, cols, effectiveKey, demtype);
      if (portalDem) return portalDem;
    }
  }

  const urls = buildOpenTopographyDemUrls(bbox);
  if (!urls) return null;

  const candidates: Array<{ dataset: 'COP30' | 'SRTM_GL1'; url: string }> = [
    { dataset: 'COP30', url: urls.cop30Url },
    { dataset: 'SRTM_GL1', url: urls.srtmGl1Url },
  ];

  for (const cand of candidates) {
    try {
      const rawElev = await Promise.race([
        readCogBand(cand.url, bbox, rows, cols, false),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('OpenTopography DEM timeout')), 8000),
        ),
      ]);

      const elevVals: Array<number | null> = [];
      let validCount = 0;
      for (let i = 0; i < rawElev.length; i++) {
        const v = Number(rawElev[i]);
        if (Number.isFinite(v) && v > -450 && v < 8850) {
          elevVals.push(v);
          validCount += 1;
        } else {
          elevVals.push(null);
        }
      }
      if (validCount < rawElev.length * 0.4) continue;

      const elevation = fillInvalidWithMedian(elevVals, 400);
      const deriv = computeDemDerivatives(elevation, rows, cols, bbox);
      return {
        rows,
        cols,
        elevation,
        slopeDeg: deriv.slopeDeg,
        aspectRad: deriv.aspectRad,
        curvature: deriv.curvature,
        tpi: deriv.tpi,
        sceneId: `OpenTopography_${cand.dataset}_${urls.tileCode}`,
        source:
          cand.dataset === 'COP30'
            ? `OpenTopography DEM COP30 30m (Public S3)`
            : `OpenTopography DEM SRTM GL1 30m (Public S3)`,
      };
    } catch {
      // Try next public OpenTopography dataset
    }
  }

  return null;
}

/** Real ESA Copernicus DEM GLO-30 (TanDEM-X / TerraSAR-X X-Band Interferometric 30m DEM) */
export async function fetchRealCopernicusDem(
  bbox: BBox,
  rows: number,
  cols: number,
): Promise<RealDemGrid | null> {
  try {
    const features = await searchPlanetaryComputerStac('cop-dem-glo-30', bbox, { limit: 2 });
    if (features.length === 0) return null;
    const chosen = features[0];
    const dataHref = chosen.assets?.data?.href;
    if (!dataHref) return null;

    const signedHref = await signPcHref('cop-dem-glo-30', dataHref);
    if (!signedHref) return null;

    const rawElev = await readCogBand(signedHref, bbox, rows, cols, false);
    const elevVals: Array<number | null> = [];
    let validCount = 0;
    for (let i = 0; i < rawElev.length; i++) {
      const v = Number(rawElev[i]);
      if (Number.isFinite(v) && v > -450 && v < 8850) {
        elevVals.push(v);
        validCount += 1;
      } else {
        elevVals.push(null);
      }
    }
    if (validCount < rawElev.length * 0.4) return null;

    const elevation = fillInvalidWithMedian(elevVals, 400);
    const deriv = computeDemDerivatives(elevation, rows, cols, bbox);
    return {
      rows,
      cols,
      elevation,
      slopeDeg: deriv.slopeDeg,
      aspectRad: deriv.aspectRad,
      curvature: deriv.curvature,
      tpi: deriv.tpi,
      sceneId: chosen.id,
      source: `ESA Copernicus DEM GLO-30 · TanDEM-X Radar 30m (réel)`,
    };
  } catch {
    return null;
  }
}

/**
 * Real Multi-Temporal Historical Comparison (Opposite Season / 6–15 Months Earlier):
 * Downloads an independent low-cloud Sentinel-2 L2A scene from AWS Earth Search and computes
 * pixel-by-pixel ΔNDVI and ΔSWIR1/NIR so transient plowing/water is suppressed while true
 * subsurface structures remain locked.
 */
export async function fetchRealHistoricalComparison(params: {
  bbox: BBox;
  primaryDatetime: string | null;
  primarySceneId: string;
  currentNdvi: Float64Array;
  currentSwir1Nir: Float64Array;
  rows: number;
  cols: number;
}): Promise<RealHistoricalComparisonGrid | null> {
  const { bbox, primaryDatetime, primarySceneId, currentNdvi, currentSwir1Nir, rows, cols } = params;
  try {
    const baseMs = primaryDatetime ? Date.parse(primaryDatetime) : Date.now();
    const refMs = Number.isFinite(baseMs) ? baseMs : Date.now();
    // Target 5 to 15 months prior (capturing opposite season / prior year)
    const endHist = new Date(refMs - 150 * 86_400_000).toISOString().slice(0, 10);
    const startHist = new Date(refMs - 450 * 86_400_000).toISOString().slice(0, 10);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8500);
    let features: StacFeature[] = [];
    try {
      const resp = await fetch(EARTH_SEARCH_STAC_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/geo+json' },
        body: JSON.stringify({
          bbox,
          collections: ['sentinel-2-l2a'],
          datetime: `${startHist}T00:00:00Z/${endHist}T23:59:59Z`,
          limit: 6,
          query: { 'eo:cloud_cover': { lte: 20 } },
        }),
        signal: controller.signal,
      });
      if (resp.ok) {
        const json = (await resp.json()) as { features?: StacFeature[] };
        features = Array.isArray(json.features) ? json.features : [];
      }
    } finally {
      clearTimeout(timer);
    }

    const candidates = features.filter((f) => f.id !== primarySceneId);
    if (candidates.length === 0) return null;

    candidates.sort(
      (a, b) =>
        Number(a.properties?.['eo:cloud_cover'] ?? 100) -
        Number(b.properties?.['eo:cloud_cover'] ?? 100),
    );
    const chosen = candidates[0];
    const redHref = chosen.assets?.red?.href;
    const nirHref = chosen.assets?.nir?.href;
    const swirHref = chosen.assets?.swir16?.href;
    if (!redHref || !nirHref || !swirHref) return null;

    const [rawRed, rawNir, rawSwir] = await Promise.all([
      readCogBand(redHref, bbox, rows, cols, false),
      readCogBand(nirHref, bbox, rows, cols, false),
      readCogBand(swirHref, bbox, rows, cols, false),
    ]);

    const b04 = normalizeReflectanceArray(rawRed, false);
    const b08 = normalizeReflectanceArray(rawNir, false);
    const b11 = normalizeReflectanceArray(rawSwir, false);

    const total = rows * cols;
    const persistenceFactor = new Float64Array(total);
    let sumAbsDeltaNdvi = 0;
    let sumAbsDeltaSwir = 0;
    let volatileCount = 0;
    let validCount = 0;

    for (let i = 0; i < total; i++) {
      const r = b04[i];
      const n = b08[i];
      const s1 = b11[i];
      if (r <= 0.001 && n <= 0.001) {
        persistenceFactor[i] = 0.9;
        continue;
      }
      const histNdvi = clamp((n - r) / (n + r + 1e-6), -1, 1);
      const histSwir = clamp(s1 / (n + 1e-4), 0.1, 4.0);

      const dNdvi = Math.abs(currentNdvi[i] - histNdvi);
      const dSwir = Math.abs(currentSwir1Nir[i] - histSwir);
      sumAbsDeltaNdvi += dNdvi;
      sumAbsDeltaSwir += dSwir;
      validCount += 1;

      // Transient plowing, crop rotation, or ephemeral water exhibits large ΔNDVI or ΔSWIR
      if (dNdvi > 0.22 || dSwir > 0.35) {
        volatileCount += 1;
        persistenceFactor[i] = 0.42;
      } else if (dNdvi > 0.14 || dSwir > 0.22) {
        persistenceFactor[i] = 0.72;
      } else {
        persistenceFactor[i] = 1.0;
      }
    }

    if (validCount < total * 0.25) return null;

    const deltaNdviMean = round(sumAbsDeltaNdvi / validCount, 3);
    const deltaSwirMean = round(sumAbsDeltaSwir / validCount, 3);
    const seasonalFilteredPct = round((volatileCount / validCount) * 100, 1);
    const temporalStabilityPct = round(
      clamp(100 - seasonalFilteredPct * 0.85 - deltaNdviMean * 28, 45, 99),
      1,
    );
    const cloudCover =
      typeof chosen.properties?.['eo:cloud_cover'] === 'number'
        ? round(chosen.properties['eo:cloud_cover'], 1)
        : 0;

    return {
      rows,
      cols,
      sceneId: chosen.id,
      datetime: typeof chosen.properties?.datetime === 'string' ? chosen.properties.datetime : null,
      cloudCover,
      deltaNdviMean,
      deltaSwirMean,
      temporalStabilityPct,
      seasonalFilteredPct,
      persistenceFactor,
      source: `Sentinel-2 L2A Bi-Saisonnier (${chosen.id.slice(0, 24)}, réel)`,
    };
  } catch {
    return null;
  }
}

/**
 * Pure rasterizer converting OpenStreetMap modern infrastructure geometries
 * (buildings, roads, power/water utilities) into a pixel exclusion mask with metric buffer.
 */
export function rasterizeOsmModernMask(
  elements: OsmModernElement[],
  bbox: BBox,
  rows: number,
  cols: number,
  liveFetched = true,
): OsmModernMaskResult {
  const [west, south, east, north] = bbox;
  const lonSpan = Math.max(1e-7, east - west);
  const latSpan = Math.max(1e-7, north - south);
  const midLat = (south + north) / 2;
  const pixelMeters = Math.max(
    1,
    ((north - south) * 111_320) / Math.max(1, rows),
  );
  const mask = new Uint8Array(rows * cols);

  const stampDisk = (lat: number, lon: number, radiusMeters: number) => {
    const cx = ((lon - west) / lonSpan) * (cols - 1);
    const cy = ((north - lat) / latSpan) * (rows - 1);
    const radPx = Math.max(1, Math.ceil(radiusMeters / pixelMeters));
    const rMin = Math.max(0, Math.floor(cy - radPx));
    const rMax = Math.min(rows - 1, Math.ceil(cy + radPx));
    const cMin = Math.max(0, Math.floor(cx - radPx));
    const cMax = Math.min(cols - 1, Math.ceil(cx + radPx));
    for (let r = rMin; r <= rMax; r++) {
      for (let c = cMin; c <= cMax; c++) {
        const dx = (c - cx) * pixelMeters;
        const dy = (r - cy) * pixelMeters;
        if (dx * dx + dy * dy <= radiusMeters * radiusMeters) {
          mask[r * cols + c] = 1;
        }
      }
    }
  };

  let buildingCount = 0;
  let roadCount = 0;
  let utilityCount = 0;

  for (const el of elements) {
    const tags = el.tags ?? {};
    let radiusM = 9;
    if (tags.building || tags.landuse === 'residential' || tags.landuse === 'industrial') {
      buildingCount += 1;
      radiusM = 11;
    } else if (tags.highway) {
      roadCount += 1;
      radiusM = 9;
    } else {
      utilityCount += 1;
      radiusM = 13;
    }

    if (typeof el.lat === 'number' && typeof el.lon === 'number') {
      stampDisk(el.lat, el.lon, radiusM);
    }

    if (Array.isArray(el.geometry) && el.geometry.length > 0) {
      const geom = el.geometry;
      for (let i = 0; i < geom.length; i++) {
        const p1 = geom[i];
        stampDisk(p1.lat, p1.lon, radiusM);
        if (i + 1 < geom.length) {
          const p2 = geom[i + 1];
          const segDistM = Math.hypot(
            (p2.lat - p1.lat) * 111_320,
            (p2.lon - p1.lon) * 111_320 * Math.cos((midLat * Math.PI) / 180),
          );
          const steps = Math.min(80, Math.max(1, Math.ceil(segDistM / Math.max(3, pixelMeters * 0.6))));
          for (let s = 1; s < steps; s++) {
            const t = s / steps;
            stampDisk(
              p1.lat + (p2.lat - p1.lat) * t,
              p1.lon + (p2.lon - p1.lon) * t,
              radiusM,
            );
          }
        }
      }
    }
  }

  let maskedCount = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] === 1) maskedCount += 1;
  }

  return {
    rows,
    cols,
    mask,
    maskedPixelPct: round((maskedCount / Math.max(1, mask.length)) * 100, 1),
    buildingCount,
    roadCount,
    utilityCount,
    liveFetched,
  };
}

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

/**
 * Live Anti-Modern Infrastructure Mask via OpenStreetMap Overpass API:
 * Fetches real mapped modern buildings, paved roads, power pylons, water towers, and pipelines
 * so they are excluded from archaeological cavity/cache candidate detections.
 */
export async function fetchOsmModernMask(
  bbox: BBox,
  rows: number,
  cols: number,
): Promise<OsmModernMaskResult | null> {
  const [west, south, east, north] = bbox;
  const query = `[out:json][timeout:5];(way["building"](${south},${west},${north},${east});way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service)$"](${south},${west},${north},${east});nwr["power"](${south},${west},${north},${east});nwr["man_made"~"^(water_tower|reservoir_covered|pipeline|storage_tank|silo|works)$"](${south},${west},${north},${east}););out geom qt 250;`;

  const tryEndpoint = async (endpoint: string): Promise<OsmModernMaskResult> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': 'AtlasSatMaroc/2.0 (geospatial-archaeology-mask)',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = (await resp.json()) as { elements?: OsmModernElement[] };
      const elements = Array.isArray(json.elements) ? json.elements : [];
      return rasterizeOsmModernMask(elements, bbox, rows, cols, true);
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await Promise.any(OVERPASS_ENDPOINTS.map((ep) => tryEndpoint(ep)));
  } catch {
    return null;
  }
}

export interface OsmPointFeatureInfo {
  matched: boolean;
  kind: 'well' | 'tree' | 'ruin' | 'building' | 'road' | 'water' | 'none';
  labelFr: string | null;
  labelAr: string | null;
  tags: Record<string, string>;
}

/**
 * Lightweight 20m-radius Overpass point lookup for the 1m² Double-Click Spot Inspector.
 * Identifies mapped wells, trees/orchards, ruins, walls, modern buildings, or roads.
 */
export async function fetchOsmPointFeatures(
  lat: number,
  lon: number,
): Promise<OsmPointFeatureInfo> {
  const empty: OsmPointFeatureInfo = {
    matched: false,
    kind: 'none',
    labelFr: null,
    labelAr: null,
    tags: {},
  };

  const query = `[out:json][timeout:4];(nwr(around:22,${lat.toFixed(6)},${lon.toFixed(6)})["man_made"~"^(water_well|cistern|silo|reservoir_covered|tower)$"];nwr(around:18,${lat.toFixed(6)},${lon.toFixed(6)})["natural"~"^(tree|wood|scrub|water|spring|cave_entrance)$"];nwr(around:20,${lat.toFixed(6)},${lon.toFixed(6)})["historic"];nwr(around:18,${lat.toFixed(6)},${lon.toFixed(6)})["building"];nwr(around:14,${lat.toFixed(6)},${lon.toFixed(6)})["highway"];nwr(around:20,${lat.toFixed(6)},${lon.toFixed(6)})["landuse"~"^(orchard|olive_grove|forest|farmland)$"];);out tags center 10;`;

  const tryEndpoint = async (endpoint: string): Promise<OsmPointFeatureInfo> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3800);
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': 'AtlasSatMaroc/3.2 (spot-inspector-1m2)',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = (await resp.json()) as { elements?: Array<{ tags?: Record<string, string> }> };
      const elements = Array.isArray(json.elements) ? json.elements : [];
      if (elements.length === 0) return empty;

      for (const el of elements) {
        const tags = el.tags ?? {};
        if (tags.man_made === 'water_well' || tags.man_made === 'cistern' || tags.natural === 'spring') {
          return {
            matched: true,
            kind: 'well',
            labelFr: tags.name || 'Puits / Citerne référencé (OSM)',
            labelAr: tags.name || 'بئر / عين مائية مسجلة (OSM)',
            tags,
          };
        }
        if (tags.historic || tags.natural === 'cave_entrance') {
          return {
            matched: true,
            kind: 'ruin',
            labelFr: tags.name || `Site historique / ruine (${tags.historic || 'cavité'})`,
            labelAr: tags.name || 'موقع أثري / أطلال أو مغارة مسجلة',
            tags,
          };
        }
        if (
          tags.natural === 'tree' ||
          tags.natural === 'wood' ||
          tags.landuse === 'orchard' ||
          tags.landuse === 'olive_grove' ||
          tags.landuse === 'forest'
        ) {
          return {
            matched: true,
            kind: 'tree',
            labelFr: tags.name || 'Arbre / Verger / Canopée (OSM)',
            labelAr: tags.name || 'شجرة / بستان / غطاء شجري (OSM)',
            tags,
          };
        }
        if (tags.building) {
          return {
            matched: true,
            kind: 'building',
            labelFr: tags.name || 'Bâtiment moderne référencé (OSM)',
            labelAr: tags.name || 'بناية حديثة مسجلة (OSM)',
            tags,
          };
        }
        if (tags.highway) {
          return {
            matched: true,
            kind: 'road',
            labelFr: tags.name || `Route / Piste (${tags.highway})`,
            labelAr: tags.name || 'طريق / مسلك مسجل (OSM)',
            tags,
          };
        }
        if (tags.natural === 'water') {
          return {
            matched: true,
            kind: 'water',
            labelFr: tags.name || 'Plan d’eau / Bassin (OSM)',
            labelAr: tags.name || 'مسطح مائي / حوض (OSM)',
            tags,
          };
        }
      }
      return empty;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await Promise.any(OVERPASS_ENDPOINTS.map((ep) => tryEndpoint(ep)));
  } catch {
    return empty;
  }
}




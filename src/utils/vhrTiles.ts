/**
 * Pure Web Mercator (EPSG:3857) VHR tile coordinate calculator shared across client & server.
 * Produces exact pixel-centered tile URLs and sub-tile crosshair offsets (0..100%) for:
 * - Maxar / Esri World Imagery Clarity (up to Z19, ~0.3m/px)
 * - Esri World Imagery Standard (up to Z19)
 * - Google Earth Satellite VHR (up to Z20, ~0.15m/px)
 * - OpenTopoMap / Esri World Topo Relief
 * - Direct Google Earth Web 3D launch URL centered on exact WGS84 coordinates
 */

export interface PrecisionTileFocus {
  zoom: number;
  tileX: number;
  tileY: number;
  pixelX: number;
  pixelY: number;
  pixelXPct: number;
  pixelYPct: number;
  metersPerPixel: number;
  maxarClarityUrl: string;
  maxarStandardUrl: string;
  googleEarthTileUrl: string;
  googleHybridTileUrl: string;
  topoTileUrl: string;
  googleEarthWebUrl: string;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

export function computePrecisionTileFocus(
  lat: number,
  lon: number,
  zoom = 19,
): PrecisionTileFocus {
  const safeLat = clamp(lat, -85.0511, 85.0511);
  const safeLon = clamp(lon, -180, 180);
  const safeZoom = clamp(Math.round(zoom), 1, 20);
  const n = 2 ** safeZoom;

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

  // Use Z17 max for topo tiles so OpenTopoMap never returns 404
  const topoZ = Math.min(safeZoom, 16);
  const topoN = 2 ** topoZ;
  const topoX = clamp(Math.floor(((safeLon + 180) / 360) * topoN), 0, topoN - 1);
  const topoY = clamp(
    Math.floor(((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2) * topoN),
    0,
    topoN - 1,
  );

  return {
    zoom: safeZoom,
    tileX,
    tileY,
    pixelX,
    pixelY,
    pixelXPct: round(fracX * 100, 1),
    pixelYPct: round(fracY * 100, 1),
    metersPerPixel,
    maxarClarityUrl: `https://clarity.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/${safeZoom}/${tileY}/${tileX}`,
    maxarStandardUrl: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${safeZoom}/${tileY}/${tileX}`,
    googleEarthTileUrl: `https://mt1.google.com/vt/lyrs=s&x=${tileX}&y=${tileY}&z=${safeZoom}`,
    googleHybridTileUrl: `https://mt1.google.com/vt/lyrs=y&x=${tileX}&y=${tileY}&z=${safeZoom}`,
    topoTileUrl: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${topoZ}/${topoY}/${topoX}`,
    googleEarthWebUrl: `https://earth.google.com/web/@${safeLat.toFixed(6)},${safeLon.toFixed(6)},120a,220d,35y,0h,0t,0r`,
  };
}

/**
 * Computes exact WGS84 bounding box for a 1 m × 1 m ground square centered on (lat, lon).
 */
export function computeExact1mSquareBounds(
  lat: number,
  lon: number,
): [[number, number], [number, number]] {
  const halfLat = 0.5 / 111_320;
  const cosLat = Math.max(0.15, Math.cos((lat * Math.PI) / 180));
  const halfLon = 0.5 / (111_320 * cosLat);
  return [
    [Number((lat - halfLat).toFixed(7)), Number((lon - halfLon).toFixed(7))],
    [Number((lat + halfLat).toFixed(7)), Number((lon + halfLon).toFixed(7))],
  ];
}

export interface ExactTileCropStyle {
  /** CSS transform-origin ('0 0') + translate/scale so target pixel sits centered with zero black margins */
  transformOrigin: string;
  transform: string;
  /** Exact visual crosshair X position inside the viewport container (0..100%) */
  crosshairLeftPct: number;
  /** Exact visual crosshair Y position inside the viewport container (0..100%) */
  crosshairTopPct: number;
}

/**
 * Computes exact CSS translate + scale transform for a 256×256 Web Mercator tile so that
 * (pixelXPct, pixelYPct) lands directly under the crosshair with zero aspect/edge décalage.
 * Clamps translation within [100 - 100 * zoomFactor, 0] so no empty border ever appears.
 */
export function computeExactTileCropStyle(
  pixelXPct: number,
  pixelYPct: number,
  zoomFactor = 2.4,
): ExactTileCropStyle {
  const safeZoom = clamp(Number.isFinite(zoomFactor) ? zoomFactor : 2.4, 1, 6);
  const px = clamp(Number.isFinite(pixelXPct) ? pixelXPct : 50, 0, 100);
  const py = clamp(Number.isFinite(pixelYPct) ? pixelYPct : 50, 0, 100);

  const minShift = 100 - 100 * safeZoom;
  const tx = clamp(50 - safeZoom * px, minShift, 0);
  const ty = clamp(50 - safeZoom * py, minShift, 0);

  const crosshairLeftPct = round(clamp(tx + safeZoom * px, 0, 100), 2);
  const crosshairTopPct = round(clamp(ty + safeZoom * py, 0, 100), 2);

  return {
    transformOrigin: '0 0',
    transform: `translate(${round(tx, 2)}%, ${round(ty, 2)}%) scale(${round(safeZoom, 3)})`,
    crosshairLeftPct,
    crosshairTopPct,
  };
}


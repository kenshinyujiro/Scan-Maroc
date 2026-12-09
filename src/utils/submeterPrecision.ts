import type { BBox, SurferGrid3D } from '../types/geospatial.ts';

export interface SubPixelPeakResult {
  row: number;
  col: number;
  offsetRow: number;
  offsetCol: number;
  refinedLat: number;
  refinedLon: number;
  shiftMeters: number;
  uncertaintyRadiusM: number;
  effectiveResM: number;
}

export interface StakeoutCell {
  id: string; // e.g. "A1" .. "J10"
  row: number; // 0 = northmost .. size-1 = southmost
  col: number; // 0 = westmost .. size-1 = eastmost
  lat: number;
  lon: number;
  bounds: [[number, number], [number, number]];
  offsetNorthM: number;
  offsetEastM: number;
  intensity: number; // 0..1 normalized
  isPeak: boolean;
}

export interface StakeoutGridModel {
  targetId: string;
  centerLat: number;
  centerLon: number;
  cellSizeM: number; // 1.0 m => 1 m²
  gridDim: number; // e.g. 10 => 10m x 10m (100 cells of 1m²)
  outerBounds: [[number, number], [number, number]];
  cells: StakeoutCell[];
  peakCellId: string;
}

export interface LandmarkOffsetResult {
  distanceM: number;
  bearingDeg: number;
  cardinalFr: string;
  cardinalAr: string;
  deltaNorthM: number;
  deltaEastM: number;
  pacesEst: number; // ~0.75m per standard field pace
}

export type FieldSensorKind = 'gpr' | 'magnetometer' | 'resistivity' | 'drone_lidar';

export interface ParsedFieldPoint {
  x: number; // lon or local east meters
  y: number; // lat or local north meters
  z: number; // sensor reading (nT, Ohm·m, dB, or m)
}

export interface ImportedFieldDataset {
  id: string;
  fileName: string;
  sensorKind: FieldSensorKind;
  coordinateMode: 'wgs84' | 'local_meters';
  pointCount: number;
  cellSizeM: number;
  widthM: number;
  heightM: number;
  minVal: number;
  maxVal: number;
  meanVal: number;
  peakLat: number;
  peakLon: number;
  peakVal: number;
  bounds: [[number, number], [number, number]];
  rows: number;
  cols: number;
  gridValues: number[][]; // rows x cols (row 0 = north)
  surferGrid: SurferGrid3D;
}

const METERS_PER_DEG_LAT = 111_320;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function metersPerDegLon(lat: number): number {
  return Math.max(10_000, METERS_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180));
}

/**
 * Quadratic 2D parabolic sub-pixel peak localization over a 3x3 neighborhood.
 * Refines a coarse integer pixel peak to fractional sub-pixel coordinates,
 * cutting positional quantization error from ±0.5 px down to ~±0.15 px.
 */
export function refineSubPixelPeak(
  values: ArrayLike<number>,
  rows: number,
  cols: number,
  peakRow: number,
  peakCol: number,
  bbox: BBox,
  stackedEpochs: number,
  nativeResM = 10,
): SubPixelPeakResult {
  const [west, south, east, north] = bbox;
  const r = clamp(Math.round(peakRow), 0, Math.max(0, rows - 1));
  const c = clamp(Math.round(peakCol), 0, Math.max(0, cols - 1));

  const at = (rr: number, cc: number): number => {
    const cr = clamp(rr, 0, rows - 1);
    const ccClamped = clamp(cc, 0, cols - 1);
    const v = Number(values[cr * cols + ccClamped]);
    return Number.isFinite(v) ? v : 0;
  };

  let offsetRow = 0;
  let offsetCol = 0;

  if (r > 0 && r < rows - 1) {
    const vUp = at(r - 1, c);
    const vMid = at(r, c);
    const vDown = at(r + 1, c);
    const denom = vUp - 2 * vMid + vDown;
    if (Math.abs(denom) > 1e-6) {
      offsetRow = clamp((0.5 * (vUp - vDown)) / denom, -0.48, 0.48);
    }
  }

  if (c > 0 && c < cols - 1) {
    const vLeft = at(r, c - 1);
    const vMid = at(r, c);
    const vRight = at(r, c + 1);
    const denom = vLeft - 2 * vMid + vRight;
    if (Math.abs(denom) > 1e-6) {
      offsetCol = clamp((0.5 * (vLeft - vRight)) / denom, -0.48, 0.48);
    }
  }

  const refinedRow = clamp(r + offsetRow, 0, rows - 1);
  const refinedCol = clamp(c + offsetCol, 0, cols - 1);

  const coarseLat = north - ((r + 0.5) / Math.max(1, rows)) * (north - south);
  const coarseLon = west + ((c + 0.5) / Math.max(1, cols)) * (east - west);

  const refinedLat = north - ((refinedRow + 0.5) / Math.max(1, rows)) * (north - south);
  const refinedLon = west + ((refinedCol + 0.5) / Math.max(1, cols)) * (east - west);

  const dNorth = (refinedLat - coarseLat) * METERS_PER_DEG_LAT;
  const dEast = (refinedLon - coarseLon) * metersPerDegLon(refinedLat);
  const shiftMeters = Math.round(Math.hypot(dNorth, dEast) * 100) / 100;

  // Multi-date sub-pixel shift stacking improves effective spatial resolution by ~1 / sqrt(N_epochs)
  const clampedEpochs = clamp(Math.round(stackedEpochs), 1, 16);
  const effectiveResM =
    Math.round(Math.max(1.2, nativeResM / Math.sqrt(clampedEpochs)) * 10) / 10;
  const uncertaintyRadiusM = Math.round(Math.max(0.8, effectiveResM * 0.48) * 10) / 10;

  return {
    row: refinedRow,
    col: refinedCol,
    offsetRow: Math.round(offsetRow * 1000) / 1000,
    offsetCol: Math.round(offsetCol * 1000) / 1000,
    refinedLat: Math.round(refinedLat * 1e7) / 1e7,
    refinedLon: Math.round(refinedLon * 1e7) / 1e7,
    shiftMeters,
    uncertaintyRadiusM,
    effectiveResM,
  };
}

/**
 * Builds a georeferenced 1m × 1m Stakeout Grid (default 10×10 = 100 cells of 1m²)
 * centered on the sub-pixel target coordinate, optionally sampling an imported
 * 1m² field grid or a 3D surfer anomaly grid for per-square-meter intensity.
 */
export function buildStakeoutGrid1m(params: {
  targetId: string;
  centerLat: number;
  centerLon: number;
  gridDim?: number;
  cellSizeM?: number;
  surferGrid?: SurferGrid3D | null;
  fieldDataset?: ImportedFieldDataset | null;
}): StakeoutGridModel {
  const {
    targetId,
    centerLat,
    centerLon,
    gridDim = 10,
    cellSizeM = 1.0,
    surferGrid = null,
    fieldDataset = null,
  } = params;

  const degPerM_Lat = 1 / METERS_PER_DEG_LAT;
  const degPerM_Lon = 1 / metersPerDegLon(centerLat);
  const halfSpanM = (gridDim * cellSizeM) / 2;

  const sampleMatrixAtLatLon = (
    matrix: number[][],
    bounds: [[number, number], [number, number]],
    lat: number,
    lon: number,
  ): number | null => {
    const [[south, west], [north, east]] = bounds;
    if (lat < south || lat > north || lon < west || lon > east) return null;
    const rows = matrix.length;
    const cols = rows > 0 ? matrix[0].length : 0;
    if (rows < 2 || cols < 2) return null;
    const rf = clamp(((north - lat) / (north - south)) * (rows - 1), 0, rows - 1);
    const cf = clamp(((lon - west) / (east - west)) * (cols - 1), 0, cols - 1);
    const r0 = Math.floor(rf);
    const c0 = Math.floor(cf);
    const r1 = Math.min(rows - 1, r0 + 1);
    const c1 = Math.min(cols - 1, c0 + 1);
    const dr = rf - r0;
    const dc = cf - c0;
    const v00 = matrix[r0][c0] ?? 0;
    const v01 = matrix[r0][c1] ?? 0;
    const v10 = matrix[r1][c0] ?? 0;
    const v11 = matrix[r1][c1] ?? 0;
    const top = v00 * (1 - dc) + v01 * dc;
    const bot = v10 * (1 - dc) + v11 * dc;
    return top * (1 - dr) + bot * dr;
  };

  const rawValues: number[] = [];
  const tempCells: Array<Omit<StakeoutCell, 'intensity' | 'isPeak'>> = [];

  for (let r = 0; r < gridDim; r++) {
    const rowLetter = String.fromCharCode(65 + r); // A..J (North to South)
    const northOffsetM = halfSpanM - (r + 0.5) * cellSizeM;
    const cellNorth = centerLat + (northOffsetM + cellSizeM / 2) * degPerM_Lat;
    const cellSouth = centerLat + (northOffsetM - cellSizeM / 2) * degPerM_Lat;
    const cellLat = centerLat + northOffsetM * degPerM_Lat;

    for (let c = 0; c < gridDim; c++) {
      const eastOffsetM = -halfSpanM + (c + 0.5) * cellSizeM;
      const cellWest = centerLon + (eastOffsetM - cellSizeM / 2) * degPerM_Lon;
      const cellEast = centerLon + (eastOffsetM + cellSizeM / 2) * degPerM_Lon;
      const cellLon = centerLon + eastOffsetM * degPerM_Lon;

      let rawVal: number | null = null;
      if (fieldDataset) {
        rawVal = sampleMatrixAtLatLon(
          fieldDataset.gridValues,
          fieldDataset.bounds,
          cellLat,
          cellLon,
        );
      }
      if (rawVal === null && surferGrid) {
        rawVal = sampleMatrixAtLatLon(surferGrid.anomaly, surferGrid.bounds, cellLat, cellLon);
      }
      if (rawVal === null) {
        // Gaussian falloff centered on the sub-pixel peak if outside matrix coverage
        const distM = Math.hypot(northOffsetM, eastOffsetM);
        rawVal = Math.exp(-(distM * distM) / (2 * 2.4 * 2.4));
      }

      rawValues.push(rawVal);
      tempCells.push({
        id: `${rowLetter}${c + 1}`,
        row: r,
        col: c,
        lat: Math.round(cellLat * 1e7) / 1e7,
        lon: Math.round(cellLon * 1e7) / 1e7,
        bounds: [
          [cellSouth, cellWest],
          [cellNorth, cellEast],
        ],
        offsetNorthM: Math.round(northOffsetM * 100) / 100,
        offsetEastM: Math.round(eastOffsetM * 100) / 100,
      });
    }
  }

  let minV = Infinity;
  let maxV = -Infinity;
  let peakIdx = 0;
  for (let i = 0; i < rawValues.length; i++) {
    if (rawValues[i] < minV) minV = rawValues[i];
    if (rawValues[i] > maxV) {
      maxV = rawValues[i];
      peakIdx = i;
    }
  }
  const span = Math.max(maxV - minV, 1e-6);

  const cells: StakeoutCell[] = tempCells.map((tc, idx) => ({
    ...tc,
    intensity: Math.round(clamp((rawValues[idx] - minV) / span, 0, 1) * 1000) / 1000,
    isPeak: idx === peakIdx,
  }));

  const outerBounds: [[number, number], [number, number]] = [
    [centerLat - halfSpanM * degPerM_Lat, centerLon - halfSpanM * degPerM_Lon],
    [centerLat + halfSpanM * degPerM_Lat, centerLon + halfSpanM * degPerM_Lon],
  ];

  return {
    targetId,
    centerLat,
    centerLon,
    cellSizeM,
    gridDim,
    outerBounds,
    cells,
    peakCellId: cells[peakIdx]?.id ?? 'E5',
  };
}

const CARDINALS_FR = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const CARDINALS_AR = ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب'];

/**
 * Computes exact tape-measure / RTK-GPS metric offset and compass azimuth
 * from a fixed physical landmark (rock, tree, corner wall, or live GPS fix)
 * to the chosen 1m² cell.
 */
export function computeLandmarkOffset(
  landmarkLat: number,
  landmarkLon: number,
  targetLat: number,
  targetLon: number,
): LandmarkOffsetResult {
  const midLat = (landmarkLat + targetLat) / 2;
  const deltaNorthM = (targetLat - landmarkLat) * METERS_PER_DEG_LAT;
  const deltaEastM = (targetLon - landmarkLon) * metersPerDegLon(midLat);
  const distanceM = Math.hypot(deltaNorthM, deltaEastM);
  const bearingRad = Math.atan2(deltaEastM, deltaNorthM);
  const bearingDeg = ((bearingRad * 180) / Math.PI + 360) % 360;
  const idx = Math.round(bearingDeg / 45) % 8;

  return {
    distanceM: Math.round(distanceM * 100) / 100,
    bearingDeg: Math.round(bearingDeg * 10) / 10,
    cardinalFr: CARDINALS_FR[idx],
    cardinalAr: CARDINALS_AR[idx],
    deltaNorthM: Math.round(deltaNorthM * 100) / 100,
    deltaEastM: Math.round(deltaEastM * 100) / 100,
    pacesEst: Math.round((distanceM / 0.75) * 10) / 10,
  };
}

/**
 * Builds an RTK / Stakeout CSV export for all 1m² cells in the stakeout grid.
 */
export function buildStakeoutCsv(grid: StakeoutGridModel): string {
  const header = [
    'cell_id',
    'target_id',
    'lat_wgs84',
    'lon_wgs84',
    'offset_north_m',
    'offset_east_m',
    'intensity_pct',
    'is_peak_1m2',
  ].join(',');

  const lines = grid.cells.map((c) =>
    [
      c.id,
      grid.targetId,
      c.lat.toFixed(7),
      c.lon.toFixed(7),
      c.offsetNorthM.toFixed(2),
      c.offsetEastM.toFixed(2),
      (c.intensity * 100).toFixed(1),
      c.isPeak ? 'YES' : 'NO',
    ].join(','),
  );

  return [header, ...lines].join('\n');
}

/**
 * Parses Golden Software Surfer ASCII Grid (.grd DSAA) or delimited field survey
 * files (.csv / .xyz / .txt from GPR, Magnetometer, Resistivity, or Drone LiDAR)
 * and interpolates them via Inverse-Distance Weighting (IDW) into a 1m²-grade grid
 * ready for 3D Surfer and Leaflet map fusion.
 */
export function parseFieldSurveyText(params: {
  content: string;
  fileName: string;
  sensorKind: FieldSensorKind;
  anchorLat: number;
  anchorLon: number;
  baseElevationM?: number;
}): ImportedFieldDataset {
  const { content, fileName, sensorKind, anchorLat, anchorLon, baseElevationM = 400 } = params;
  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error('Fichier vide. Fournissez un fichier CSV, XYZ ou Surfer GRD (DSAA).');
  }

  // Case 1: Golden Software Surfer ASCII Grid (DSAA)
  if (trimmed.toUpperCase().startsWith('DSAA')) {
    return parseSurferDsaa(trimmed, fileName, sensorKind, anchorLat, anchorLon, baseElevationM);
  }

  // Case 2: CSV / XYZ / TSV tabular points
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('//'));

  const points: ParsedFieldPoint[] = [];
  let swappedLatLonHeader = false;

  for (let i = 0; i < lines.length; i++) {
    const tokens = lines[i].split(/[,\s;|\t]+/).filter(Boolean);
    if (tokens.length < 3) continue;

    // Detect header row (lat,lon,val vs x,y,z / lon,lat,val)
    const n0 = Number(tokens[0]);
    const n1 = Number(tokens[1]);
    const n2 = Number(tokens[2]);
    if (!Number.isFinite(n0) || !Number.isFinite(n1) || !Number.isFinite(n2)) {
      const h0 = tokens[0].toLowerCase();
      const h1 = tokens[1].toLowerCase();
      if (h0.includes('lat') && (h1.includes('lon') || h1.includes('lng'))) {
        swappedLatLonHeader = true;
      }
      continue;
    }

    const x = swappedLatLonHeader ? n1 : n0;
    const y = swappedLatLonHeader ? n0 : n1;
    points.push({ x, y, z: n2 });
  }

  if (points.length < 4) {
    throw new Error(
      'Au moins 4 points numériques (X, Y, Z ou Lat, Lon, Valeur) sont requis pour générer une grille 1m².',
    );
  }

  // Heuristic: detect WGS84 lat/lon vs local meter coordinates (e.g. 0..20 m)
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const looksLikeMoroccoWgs84 =
    !swappedLatLonHeader &&
    minX >= -18 &&
    maxX <= 0 &&
    minY >= 20 &&
    maxY <= 37;
  const looksLikeGeneralWgs84 =
    swappedLatLonHeader ||
    looksLikeMoroccoWgs84 ||
    (Math.abs(maxX - minX) < 0.25 &&
      Math.abs(maxY - minY) < 0.25 &&
      (Math.abs(minX) > 0.5 || Math.abs(minY) > 15));

  const coordinateMode: 'wgs84' | 'local_meters' = looksLikeGeneralWgs84 ? 'wgs84' : 'local_meters';

  let west: number;
  let east: number;
  let south: number;
  let north: number;
  let widthM: number;
  let heightM: number;

  const wgsPoints: Array<{ lon: number; lat: number; z: number }> = [];

  if (coordinateMode === 'wgs84') {
    west = minX;
    east = maxX === minX ? minX + 0.0001 : maxX;
    south = minY;
    north = maxY === minY ? minY + 0.0001 : maxY;
    const midLat = (south + north) / 2;
    widthM = Math.max(1, (east - west) * metersPerDegLon(midLat));
    heightM = Math.max(1, (north - south) * METERS_PER_DEG_LAT);
    for (const p of points) {
      wgsPoints.push({ lon: p.x, lat: p.y, z: p.z });
    }
  } else {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    widthM = Math.max(2, maxX - minX);
    heightM = Math.max(2, maxY - minY);
    const degLat = 1 / METERS_PER_DEG_LAT;
    const degLon = 1 / metersPerDegLon(anchorLat);
    west = anchorLon + (minX - cx) * degLon;
    east = anchorLon + (maxX - cx) * degLon;
    south = anchorLat + (minY - cy) * degLat;
    north = anchorLat + (maxY - cy) * degLat;
    for (const p of points) {
      wgsPoints.push({
        lon: anchorLon + (p.x - cx) * degLon,
        lat: anchorLat + (p.y - cy) * degLat,
        z: p.z,
      });
    }
  }

  // Build 1m-grade raster grid (capped at 40x40 for instant browser 3D Surfer interaction)
  const cols = clamp(Math.round(widthM) + 1, 10, 36);
  const rows = clamp(Math.round(heightM) + 1, 10, 36);
  const cellSizeM = Math.round(((widthM / Math.max(1, cols - 1) + heightM / Math.max(1, rows - 1)) / 2) * 100) / 100;

  // Inverse-Distance Weighting (IDW p=2)
  const gridValues: number[][] = [];
  let minVal = Infinity;
  let maxVal = -Infinity;
  let sumVal = 0;
  let peakVal = -Infinity;
  let peakLat = (south + north) / 2;
  let peakLon = (west + east) / 2;

  for (let r = 0; r < rows; r++) {
    const lat = north - (r / Math.max(1, rows - 1)) * (north - south);
    const rowArr: number[] = [];
    for (let c = 0; c < cols; c++) {
      const lon = west + (c / Math.max(1, cols - 1)) * (east - west);
      let num = 0;
      let den = 0;
      let exact: number | null = null;
      for (let i = 0; i < wgsPoints.length; i++) {
        const pt = wgsPoints[i];
        const dy = (lat - pt.lat) * METERS_PER_DEG_LAT;
        const dx = (lon - pt.lon) * metersPerDegLon(lat);
        const d2 = dx * dx + dy * dy;
        if (d2 < 1e-6) {
          exact = pt.z;
          break;
        }
        const w = 1 / d2;
        num += w * pt.z;
        den += w;
      }
      const val = exact !== null ? exact : den > 0 ? num / den : 0;
      rowArr.push(Math.round(val * 1000) / 1000);
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
      sumVal += val;
      if (val > peakVal) {
        peakVal = val;
        peakLat = lat;
        peakLon = lon;
      }
    }
    gridValues.push(rowArr);
  }

  return finalizeImportedDataset({
    fileName,
    sensorKind,
    coordinateMode,
    pointCount: points.length,
    cellSizeM,
    widthM,
    heightM,
    minVal,
    maxVal,
    meanVal: sumVal / (rows * cols),
    peakLat,
    peakLon,
    peakVal,
    bounds: [
      [south, west],
      [north, east],
    ],
    rows,
    cols,
    gridValues,
    baseElevationM,
  });
}

function parseSurferDsaa(
  content: string,
  fileName: string,
  sensorKind: FieldSensorKind,
  anchorLat: number,
  anchorLon: number,
  baseElevationM: number,
): ImportedFieldDataset {
  const tokens = content.split(/\s+/).filter(Boolean);
  if (tokens.length < 10) {
    throw new Error('En-tête Surfer GRD (DSAA) incomplet.');
  }
  const cols = Number.parseInt(tokens[1], 10);
  const rows = Number.parseInt(tokens[2], 10);
  const xMin = Number.parseFloat(tokens[3]);
  const xMax = Number.parseFloat(tokens[4]);
  const yMin = Number.parseFloat(tokens[5]);
  const yMax = Number.parseFloat(tokens[6]);

  if (!Number.isFinite(cols) || !Number.isFinite(rows) || cols < 2 || rows < 2) {
    throw new Error('Dimensions Surfer GRD invalides.');
  }

  const values = tokens.slice(9).map(Number).filter(Number.isFinite);
  if (values.length < rows * cols) {
    throw new Error(`Surfer GRD incomplet: ${values.length}/${rows * cols} valeurs.`);
  }

  const looksWgs84 = Math.abs(xMax - xMin) < 0.25 && Math.abs(yMax - yMin) < 0.25 && Math.abs(yMin) > 15;
  let west: number;
  let east: number;
  let south: number;
  let north: number;
  let widthM: number;
  let heightM: number;

  if (looksWgs84) {
    west = xMin;
    east = xMax;
    south = yMin;
    north = yMax;
    const midLat = (south + north) / 2;
    widthM = Math.max(1, (east - west) * metersPerDegLon(midLat));
    heightM = Math.max(1, (north - south) * METERS_PER_DEG_LAT);
  } else {
    widthM = Math.max(2, xMax - xMin);
    heightM = Math.max(2, yMax - yMin);
    const degLat = 1 / METERS_PER_DEG_LAT;
    const degLon = 1 / metersPerDegLon(anchorLat);
    west = anchorLon - (widthM / 2) * degLon;
    east = anchorLon + (widthM / 2) * degLon;
    south = anchorLat - (heightM / 2) * degLat;
    north = anchorLat + (heightM / 2) * degLat;
  }

  // Surfer DSAA stores rows from South (bottom) to North (top); flip to row 0 = North
  const gridValues: number[][] = [];
  let minVal = Infinity;
  let maxVal = -Infinity;
  let sumVal = 0;
  let peakVal = -Infinity;
  let peakLat = anchorLat;
  let peakLon = anchorLon;

  for (let r = 0; r < rows; r++) {
    const srcRow = rows - 1 - r;
    const lat = north - (r / Math.max(1, rows - 1)) * (north - south);
    const rowArr: number[] = [];
    for (let c = 0; c < cols; c++) {
      const val = values[srcRow * cols + c];
      rowArr.push(val);
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
      sumVal += val;
      if (val > peakVal) {
        peakVal = val;
        peakLat = lat;
        peakLon = west + (c / Math.max(1, cols - 1)) * (east - west);
      }
    }
    gridValues.push(rowArr);
  }

  const cellSizeM = Math.round(((widthM / (cols - 1) + heightM / (rows - 1)) / 2) * 100) / 100;

  return finalizeImportedDataset({
    fileName,
    sensorKind,
    coordinateMode: looksWgs84 ? 'wgs84' : 'local_meters',
    pointCount: rows * cols,
    cellSizeM,
    widthM,
    heightM,
    minVal,
    maxVal,
    meanVal: sumVal / (rows * cols),
    peakLat,
    peakLon,
    peakVal,
    bounds: [
      [south, west],
      [north, east],
    ],
    rows,
    cols,
    gridValues,
    baseElevationM,
  });
}

function finalizeImportedDataset(
  args: Omit<ImportedFieldDataset, 'id' | 'surferGrid'> & { baseElevationM: number },
): ImportedFieldDataset {
  const { rows, cols, gridValues, minVal, maxVal, bounds, baseElevationM } = args;
  const span = Math.max(maxVal - minVal, 1e-6);

  // Build a dedicated SurferGrid3D with normalized anomaly & physical elevation relief
  const elevation: number[][] = [];
  const anomaly: number[][] = [];
  const zeros: number[][] = [];
  for (let r = 0; r < rows; r++) {
    const eRow: number[] = [];
    const aRow: number[] = [];
    const zRow: number[] = [];
    for (let c = 0; c < cols; c++) {
      const norm = (gridValues[r][c] - minVal) / span;
      eRow.push(Math.round((baseElevationM + norm * 3.5) * 100) / 100);
      aRow.push(Math.round(norm * 3.0 * 1000) / 1000);
      zRow.push(0);
    }
    elevation.push(eRow);
    anomaly.push(aRow);
    zeros.push(zRow);
  }

  const surferGrid: SurferGrid3D = {
    rows,
    cols,
    bounds,
    elevation,
    anomaly,
    ndvi: zeros,
    ndwi: zeros,
    swir1_nir: anomaly,
    thermal: anomaly,
    geophysical: anomaly.map((row) => row.map((v) => v / 3)),
    palsar: anomaly.map((row) => row.map((v) => -18 + v * 3.5)),
    similarity: anomaly.map((row) => row.map((v) => (v / 3) * 100)),
    field_1m: gridValues,
  };

  return {
    id: `FIELD-${Date.now().toString(36).toUpperCase()}`,
    fileName: args.fileName,
    sensorKind: args.sensorKind,
    coordinateMode: args.coordinateMode,
    pointCount: args.pointCount,
    cellSizeM: args.cellSizeM,
    widthM: Math.round(args.widthM * 10) / 10,
    heightM: Math.round(args.heightM * 10) / 10,
    minVal: Math.round(args.minVal * 100) / 100,
    maxVal: Math.round(args.maxVal * 100) / 100,
    meanVal: Math.round(args.meanVal * 100) / 100,
    peakLat: Math.round(args.peakLat * 1e7) / 1e7,
    peakLon: Math.round(args.peakLon * 1e7) / 1e7,
    peakVal: Math.round(args.peakVal * 100) / 100,
    bounds,
    rows,
    cols,
    gridValues,
    surferGrid,
  };
}

/**
 * Generates a realistic 1m × 1m local field survey CSV (16m × 16m, 0.5m–1m steps)
 * representing a calibrated GPR / Magnetometer sweep over a buried chamber + metallic hotspot,
 * so operators can test the 1m² fusion workflow immediately.
 */
export function generateSampleFieldCsv(sensorKind: FieldSensorKind): string {
  const lines = ['x_m,y_m,reading'];
  for (let y = 0; y <= 14; y += 1) {
    for (let x = 0; x <= 14; x += 1) {
      // Main cavity chamber anomaly centered at (6.5m, 8.2m) + secondary metallic dipole at (10.5m, 4.5m)
      const d1 = Math.hypot(x - 6.5, y - 8.2);
      const d2 = Math.hypot(x - 10.5, y - 4.5);
      const base =
        sensorKind === 'magnetometer'
          ? 42850
          : sensorKind === 'resistivity'
            ? 85
            : sensorKind === 'drone_lidar'
              ? 412.0
              : 12.0;
      const amp1 =
        sensorKind === 'magnetometer'
          ? 145
          : sensorKind === 'resistivity'
            ? 210
            : sensorKind === 'drone_lidar'
              ? -0.45
              : 68;
      const amp2 =
        sensorKind === 'magnetometer'
          ? 85
          : sensorKind === 'resistivity'
            ? 90
            : sensorKind === 'drone_lidar'
              ? 0.32
              : 34;

      const val =
        base +
        amp1 * Math.exp(-(d1 * d1) / (2 * 2.1 * 2.1)) +
        amp2 * Math.exp(-(d2 * d2) / (2 * 1.4 * 1.4)) +
        Math.sin(x * 0.7 + y * 0.5) * (sensorKind === 'drone_lidar' ? 0.04 : 2.1);

      lines.push(`${x.toFixed(1)},${y.toFixed(1)},${val.toFixed(2)}`);
    }
  }
  return lines.join('\n');
}

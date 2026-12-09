import type { ReliefPatch3D, SurferGrid3D } from '../types/geospatial';

export type Terrain3DMode = 'relief' | 'thermal' | 'palsar';

export type SurferSurfaceMode =
  | 'anomaly'
  | 'ndvi'
  | 'ndwi'
  | 'swir1_nir'
  | 'thermal'
  | 'geophysical'
  | 'palsar'
  | 'similarity'
  | 'field_1m';

export interface ProjectedVertex {
  sx: number;
  sy: number;
  depth: number;
  elevNorm: number;
  value: number;
}

export interface TerrainQuad {
  points: [ProjectedVertex, ProjectedVertex, ProjectedVertex, ProjectedVertex];
  avgDepth: number;
  fillColor: string;
  strokeColor: string;
}

export interface ContourSegment3D {
  r0: number;
  c0: number;
  e0: number;
  r1: number;
  c1: number;
  e1: number;
  levelNorm: number;
}

export interface SurferMarkerInput {
  id: string;
  category: 'cavity' | 'cache' | 'reference' | 'match';
  lat: number;
  lon: number;
  subtitle: string;
  metricLabel: string;
}

export interface ProjectedSurferMarker {
  id: string;
  category: 'cavity' | 'cache' | 'reference' | 'match';
  lat: number;
  lon: number;
  subtitle: string;
  metricLabel: string;
  elevationM: number;
  baseSx: number;
  baseSy: number;
  topSx: number;
  topSy: number;
  depth: number;
  color: string;
}

/**
 * Project a 3D grid point (row, col, heightNorm) into 2D screen coordinates
 * using yaw (azimuth) and pitch (tilt) orbit angles.
 */
export function projectTerrainPoint(
  row: number,
  col: number,
  rows: number,
  cols: number,
  elevNorm: number,
  yawRad: number,
  pitchRad: number,
  canvasWidth: number,
  canvasHeight: number,
  zoom: number = 1,
  zExaggeration: number = 1.0,
): { sx: number; sy: number; depth: number } {
  const nx = col / Math.max(cols - 1, 1) - 0.5;
  const nz = row / Math.max(rows - 1, 1) - 0.5;
  const ny = (elevNorm - 0.45) * 0.36 * zExaggeration;

  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const rx = nx * cosY - nz * sinY;
  const rz = nx * sinY + nz * cosY;

  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);
  const ry = ny * cosP - rz * sinP;
  const depth = ny * sinP + rz * cosP;

  const scale = Math.min(canvasWidth, canvasHeight) * 0.72 * zoom;
  const perspective = 2.7 / Math.max(2.7 - depth * 0.52, 0.8);

  const sx = canvasWidth * 0.5 + rx * scale * perspective;
  const sy = canvasHeight * 0.53 - ry * scale * perspective;

  return { sx, sy, depth };
}

function lerpColor(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number,
): string {
  const clamped = Math.max(0, Math.min(1, t));
  const r = Math.round(c1[0] + (c2[0] - c1[0]) * clamped);
  const g = Math.round(c1[1] + (c2[1] - c1[1]) * clamped);
  const b = Math.round(c1[2] + (c2[2] - c1[2]) * clamped);
  return `rgb(${r},${g},${b})`;
}

export function getTerrainCellColor(
  normVal: number,
  mode: Terrain3DMode | SurferSurfaceMode,
): string {
  const t = Math.max(0, Math.min(1, normVal));
  if (mode === 'thermal') {
    if (t < 0.5) return lerpColor([30, 58, 138], [226, 232, 240], t * 2);
    return lerpColor([226, 232, 240], [239, 68, 68], (t - 0.5) * 2);
  }
  if (mode === 'palsar') {
    if (t < 0.5) return lerpColor([13, 8, 135], [177, 42, 144], t * 2);
    return lerpColor([177, 42, 144], [240, 249, 33], (t - 0.5) * 2);
  }
  if (mode === 'ndvi') {
    if (t < 0.45) return lerpColor([165, 0, 38], [250, 204, 21], t / 0.45);
    return lerpColor([250, 204, 21], [16, 185, 129], (t - 0.45) / 0.55);
  }
  if (mode === 'ndwi') {
    if (t < 0.5) return lerpColor([180, 83, 9], [226, 232, 240], t * 2);
    return lerpColor([226, 232, 240], [37, 99, 235], (t - 0.5) * 2);
  }
  if (mode === 'similarity') {
    if (t < 0.45) return lerpColor([15, 23, 42], [13, 148, 136], t / 0.45);
    return lerpColor([13, 148, 136], [250, 204, 21], (t - 0.45) / 0.55);
  }
  if (mode === 'geophysical') {
    if (t < 0.5) return lerpColor([15, 23, 42], [16, 185, 129], t * 2);
    return lerpColor([16, 185, 129], [239, 68, 68], (t - 0.5) * 2);
  }
  if (mode === 'field_1m') {
    if (t < 0.35) return lerpColor([10, 22, 40], [6, 182, 212], t / 0.35);
    if (t < 0.72) return lerpColor([6, 182, 212], [212, 164, 58], (t - 0.35) / 0.37);
    return lerpColor([212, 164, 58], [254, 240, 138], (t - 0.72) / 0.28);
  }
  // anomaly / relief / swir1_nir: Surfer obsidian -> cyan -> amber -> highlight peak
  if (t < 0.35) return lerpColor([18, 28, 48], [14, 116, 144], t / 0.35);
  if (t < 0.72) return lerpColor([14, 116, 144], [245, 158, 11], (t - 0.35) / 0.37);
  return lerpColor([245, 158, 11], [254, 240, 138], (t - 0.72) / 0.28);
}

function normalizeMatrixValue(
  val: number,
  mode: SurferSurfaceMode,
  minV: number,
  maxV: number,
): number {
  if (mode === 'field_1m') {
    return Math.max(0, Math.min(1, (val - minV) / Math.max(maxV - minV, 1e-4)));
  }
  if (mode === 'anomaly') return Math.max(0, Math.min(1, val / 3.0));
  if (mode === 'ndvi') return Math.max(0, Math.min(1, (val + 0.15) / 0.95));
  if (mode === 'ndwi') return Math.max(0, Math.min(1, (val + 0.55) / 1.1));
  if (mode === 'swir1_nir') return Math.max(0, Math.min(1, (val - 0.4) / 1.8));
  if (mode === 'thermal') return Math.max(0, Math.min(1, (val + 3.0) / 6.0));
  if (mode === 'geophysical') return Math.max(0, Math.min(1, val));
  if (mode === 'palsar') return Math.max(0, Math.min(1, (val + 19.0) / 12.0));
  if (mode === 'similarity') return Math.max(0, Math.min(1, val / 100.0));
  return Math.max(0, Math.min(1, (val - minV) / Math.max(maxV - minV, 1e-4)));
}

/**
 * Legacy helper preserved for ReliefPatch3D unit test compatibility.
 */
export function buildTerrainQuads(
  patch: ReliefPatch3D,
  mode: Terrain3DMode,
  yawRad: number,
  pitchRad: number,
  canvasWidth: number,
  canvasHeight: number,
  zoom: number = 1,
): TerrainQuad[] {
  const surferMode: SurferSurfaceMode =
    mode === 'thermal' ? 'thermal' : mode === 'palsar' ? 'palsar' : 'anomaly';
  const syntheticGrid: SurferGrid3D = {
    rows: patch.rows,
    cols: patch.cols,
    bounds: [
      [0, 0],
      [1, 1],
    ],
    elevation: patch.elevation,
    anomaly: patch.anomaly,
    ndvi: patch.anomaly,
    ndwi: patch.anomaly,
    swir1_nir: patch.anomaly,
    thermal: patch.thermal,
    geophysical: patch.anomaly,
    palsar: patch.palsar,
    similarity: patch.anomaly,
  };
  return buildSurferQuads(
    syntheticGrid,
    surferMode,
    yawRad,
    pitchRad,
    canvasWidth,
    canvasHeight,
    zoom,
    1.0,
  ).quads;
}

export function getSurferLayerMatrix(
  grid: SurferGrid3D,
  mode: SurferSurfaceMode,
): number[][] {
  return grid[mode] || grid.anomaly;
}

export function buildSurferQuads(
  gridData: SurferGrid3D,
  mode: SurferSurfaceMode,
  yawRad: number,
  pitchRad: number,
  canvasWidth: number,
  canvasHeight: number,
  zoom: number = 1,
  zExaggeration: number = 1.2,
): {
  quads: TerrainQuad[];
  elevMin: number;
  elevMax: number;
  valMin: number;
  valMax: number;
  elevNormMatrix: number[][];
} {
  const { rows, cols, elevation } = gridData;
  const valMatrix = getSurferLayerMatrix(gridData, mode);
  if (rows < 2 || cols < 2) {
    return {
      quads: [],
      elevMin: 0,
      elevMax: 0,
      valMin: 0,
      valMax: 0,
      elevNormMatrix: [],
    };
  }

  let elevMin = Infinity;
  let elevMax = -Infinity;
  let valMin = Infinity;
  let valMax = -Infinity;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const e = elevation[r]?.[c] ?? 0;
      const v = valMatrix[r]?.[c] ?? 0;
      if (e < elevMin) elevMin = e;
      if (e > elevMax) elevMax = e;
      if (v < valMin) valMin = v;
      if (v > valMax) valMax = v;
    }
  }
  const elevSpan = Math.max(elevMax - elevMin, 0.5);

  const projGrid: ProjectedVertex[][] = [];
  const elevNormMatrix: number[][] = [];

  for (let r = 0; r < rows; r++) {
    const rowArr: ProjectedVertex[] = [];
    const eNormRow: number[] = [];
    for (let c = 0; c < cols; c++) {
      const e = elevation[r]?.[c] ?? elevMin;
      const rawVal = valMatrix[r]?.[c] ?? 0;
      const valNorm = normalizeMatrixValue(rawVal, mode, valMin, valMax);
      // Blend physical DEM relief (68%) with subtle surface signal height (32%) like Surfer 3D grid maps
      const baseElevNorm = (e - elevMin) / elevSpan;
      const elevNorm = baseElevNorm * 0.7 + valNorm * 0.3;
      eNormRow.push(elevNorm);

      const proj = projectTerrainPoint(
        r,
        c,
        rows,
        cols,
        elevNorm,
        yawRad,
        pitchRad,
        canvasWidth,
        canvasHeight,
        zoom,
        zExaggeration,
      );
      rowArr.push({
        ...proj,
        elevNorm,
        value: valNorm,
      });
    }
    projGrid.push(rowArr);
    elevNormMatrix.push(eNormRow);
  }

  const quads: TerrainQuad[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const p00 = projGrid[r][c];
      const p01 = projGrid[r][c + 1];
      const p11 = projGrid[r + 1][c + 1];
      const p10 = projGrid[r + 1][c];
      const avgDepth = (p00.depth + p01.depth + p11.depth + p10.depth) * 0.25;
      const avgVal = (p00.value + p01.value + p11.value + p10.value) * 0.25;

      quads.push({
        points: [p00, p01, p11, p10],
        avgDepth,
        fillColor: getTerrainCellColor(avgVal, mode),
        strokeColor: 'rgba(15, 23, 42, 0.34)',
      });
    }
  }

  quads.sort((a, b) => a.avgDepth - b.avgDepth);
  return { quads, elevMin, elevMax, valMin, valMax, elevNormMatrix };
}

/**
 * Marching-Squares contour isoline extractor over 2D value & surface height matrices.
 */
export function extractGridContours(
  valueMatrix: number[][],
  elevNormMatrix: number[][],
  numLevels: number = 7,
): ContourSegment3D[] {
  const rows = valueMatrix.length;
  const cols = rows > 0 ? valueMatrix[0].length : 0;
  if (rows < 2 || cols < 2) return [];

  let minV = Infinity;
  let maxV = -Infinity;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = valueMatrix[r][c];
      if (Number.isFinite(v)) {
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
    }
  }
  if (!Number.isFinite(minV) || !Number.isFinite(maxV) || maxV - minV < 1e-6) {
    return [];
  }

  const segments: ContourSegment3D[] = [];
  for (let li = 1; li <= numLevels; li++) {
    const levelFrac = li / (numLevels + 1);
    const threshold = minV + (maxV - minV) * levelFrac;

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const v00 = valueMatrix[r][c];
        const v01 = valueMatrix[r][c + 1];
        const v11 = valueMatrix[r + 1][c + 1];
        const v10 = valueMatrix[r + 1][c];

        const e00 = elevNormMatrix[r]?.[c] ?? 0;
        const e01 = elevNormMatrix[r]?.[c + 1] ?? 0;
        const e11 = elevNormMatrix[r + 1]?.[c + 1] ?? 0;
        const e10 = elevNormMatrix[r + 1]?.[c] ?? 0;

        const crossings: Array<{ r: number; c: number; e: number }> = [];
        const checkEdge = (
          rA: number,
          cA: number,
          vA: number,
          eA: number,
          rB: number,
          cB: number,
          vB: number,
          eB: number,
        ) => {
          if ((vA < threshold && vB >= threshold) || (vB < threshold && vA >= threshold)) {
            const t = (threshold - vA) / (vB - vA);
            crossings.push({
              r: rA + (rB - rA) * t,
              c: cA + (cB - cA) * t,
              e: eA + (eB - eA) * t,
            });
          }
        };

        checkEdge(r, c, v00, e00, r, c + 1, v01, e01);
        checkEdge(r, c + 1, v01, e01, r + 1, c + 1, v11, e11);
        checkEdge(r + 1, c + 1, v11, e11, r + 1, c, v10, e10);
        checkEdge(r + 1, c, v10, e10, r, c, v00, e00);

        if (crossings.length >= 2) {
          segments.push({
            r0: crossings[0].r,
            c0: crossings[0].c,
            e0: crossings[0].e,
            r1: crossings[1].r,
            c1: crossings[1].c,
            e1: crossings[1].e,
            levelNorm: levelFrac,
          });
          if (crossings.length === 4) {
            segments.push({
              r0: crossings[2].r,
              c0: crossings[2].c,
              e0: crossings[2].e,
              r1: crossings[3].r,
              c1: crossings[3].c,
              e1: crossings[3].e,
              levelNorm: levelFrac,
            });
          }
        }
      }
    }
  }

  return segments;
}

export function projectSurferMarkers(
  markers: SurferMarkerInput[],
  gridData: SurferGrid3D,
  elevNormMatrix: number[][],
  yawRad: number,
  pitchRad: number,
  canvasWidth: number,
  canvasHeight: number,
  zoom: number,
  zExaggeration: number,
): ProjectedSurferMarker[] {
  const [[south, west], [north, east]] = gridData.bounds;
  if (east <= west || north <= south) return [];

  const categoryColor: Record<SurferMarkerInput['category'], string> = {
    cavity: '#f59e0b',
    cache: '#22d3ee',
    reference: '#c084fc',
    match: '#10b981',
  };

  const out: ProjectedSurferMarker[] = [];
  for (const m of markers) {
    if (m.lat < south || m.lat > north || m.lon < west || m.lon > east) {
      continue;
    }
    const colFrac = ((m.lon - west) / (east - west)) * (gridData.cols - 1);
    const rowFrac = ((north - m.lat) / (north - south)) * (gridData.rows - 1);
    const rr = Math.min(gridData.rows - 1, Math.max(0, Math.round(rowFrac)));
    const cc = Math.min(gridData.cols - 1, Math.max(0, Math.round(colFrac)));

    const elevNorm = elevNormMatrix[rr]?.[cc] ?? 0.5;
    const elevationM = gridData.elevation[rr]?.[cc] ?? 0;
    const basePt = projectTerrainPoint(
      rowFrac,
      colFrac,
      gridData.rows,
      gridData.cols,
      elevNorm,
      yawRad,
      pitchRad,
      canvasWidth,
      canvasHeight,
      zoom,
      zExaggeration,
    );
    const topPt = projectTerrainPoint(
      rowFrac,
      colFrac,
      gridData.rows,
      gridData.cols,
      elevNorm + 0.42 / Math.max(zExaggeration, 0.5),
      yawRad,
      pitchRad,
      canvasWidth,
      canvasHeight,
      zoom,
      zExaggeration,
    );

    out.push({
      id: m.id,
      category: m.category,
      lat: m.lat,
      lon: m.lon,
      subtitle: m.subtitle,
      metricLabel: m.metricLabel,
      elevationM,
      baseSx: basePt.sx,
      baseSy: basePt.sy,
      topSx: topPt.sx,
      topSy: topPt.sy,
      depth: basePt.depth,
      color: categoryColor[m.category],
    });
  }

  out.sort((a, b) => a.depth - b.depth);
  return out;
}

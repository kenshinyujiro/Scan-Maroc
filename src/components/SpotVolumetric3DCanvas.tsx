import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  CloudRain,
  Pause,
  Play,
  RotateCcw,
  ScanLine,
  SlidersHorizontal,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Language, SpotInspection1mResult } from '../types/geospatial';
import {
  buildUniqueSpotGeometryProfile,
  compute4DTemporalState,
  computeXrayTomogramSlice,
} from '../utils/volumetricInspector';

interface SpotVolumetric3DCanvasProps {
  spot: SpotInspection1mResult;
  lang: Language;
  renderMode: '3d' | 'xray' | '4d';
  sliceDepthM: number;
  onSliceDepthChange: (depthM: number) => void;
  xrayGain?: number;
  onXrayGainChange?: (gain: number) => void;
  expanded?: boolean;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function project3D(
  p: Vec3,
  yaw: number,
  pitch: number,
  cx: number,
  cy: number,
  scale: number,
): { x: number; y: number; depth: number } {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const x1 = p.x * cosY - p.z * sinY;
  const z1 = p.x * sinY + p.z * cosY;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const y2 = p.y * cosP - z1 * sinP;
  const z2 = p.y * sinP + z1 * cosP;

  const persp = 4.6 / (4.6 + z2 * 0.42);
  return {
    x: cx + x1 * scale * persp,
    y: cy - y2 * scale * persp,
    depth: z2,
  };
}

function xrayColor(v: number, gain: number): string {
  const adj = Math.max(0, Math.min(1, 0.5 + (v - 0.5) * gain));
  if (adj < 0.2) {
    const t = adj / 0.2;
    return `rgb(${Math.round(8 + t * 18)}, ${Math.round(220 - t * 40)}, ${Math.round(255 - t * 20)})`;
  }
  if (adj < 0.52) {
    const t = (adj - 0.2) / 0.32;
    return `rgb(${Math.round(12 + t * 28)}, ${Math.round(32 + t * 56)}, ${Math.round(54 + t * 72)})`;
  }
  if (adj < 0.8) {
    const t = (adj - 0.52) / 0.28;
    return `rgb(${Math.round(90 + t * 140)}, ${Math.round(150 + t * 90)}, ${Math.round(190 + t * 62)})`;
  }
  const t = (adj - 0.8) / 0.2;
  return `rgb(${Math.round(235 + t * 20)}, ${Math.round(212 + t * 35)}, ${Math.round(110 + t * 110)})`;
}

function thermal4DColor(deltaC: number, alpha = 0.45): string {
  if (deltaC <= -1.2) return `rgba(14, 165, 233, ${alpha})`;
  if (deltaC <= -0.35) return `rgba(34, 211, 238, ${alpha})`;
  if (deltaC < 0.35) return `rgba(148, 163, 184, ${alpha * 0.7})`;
  if (deltaC < 1.2) return `rgba(251, 191, 36, ${alpha})`;
  return `rgba(249, 115, 22, ${alpha})`;
}

export const SpotVolumetric3DCanvas: React.FC<SpotVolumetric3DCanvasProps> = ({
  spot,
  lang,
  renderMode,
  sliceDepthM,
  onSliceDepthChange,
  xrayGain = 1.25,
  onXrayGainChange,
  expanded = false,
}) => {
  const isAr = lang === 'ar';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tomogramRef = useRef<HTMLCanvasElement | null>(null);
  const curve4DRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const [yaw, setYaw] = useState(0.66);
  const [pitch, setPitch] = useState(0.46);
  const [zoom, setZoom] = useState(1.0);
  const [hour4D, setHour4D] = useState(14.0);
  const [season4D, setSeason4D] = useState<'dry' | 'wet'>('dry');
  const [isPlaying4D, setIsPlaying4D] = useState(false);

  const geoProfile = useMemo(() => buildUniqueSpotGeometryProfile(spot), [spot]);
  const tomogram = useMemo(
    () => computeXrayTomogramSlice(spot, sliceDepthM, 14),
    [spot, sliceDepthM],
  );
  const state4D = useMemo(
    () => compute4DTemporalState(spot, hour4D, season4D),
    [spot, hour4D, season4D],
  );

  // Smooth 4D diurnal time playback
  useEffect(() => {
    if (renderMode !== '4d' || !isPlaying4D) return;
    const id = window.setInterval(() => {
      setHour4D((prev) => Number(((prev + 0.5) % 24).toFixed(1)));
    }, 180);
    return () => window.clearInterval(id);
  }, [renderMode, isPlaying4D]);

  // Render main site-unique Procedural 3D / X-Ray / 4D Volumetric Block
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = expanded ? 560 : 310;
    const height = expanded ? 370 : 225;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const isXray = renderMode === 'xray';
    const is4D = renderMode === '4d';

    // Backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    if (isXray) {
      bg.addColorStop(0, '#02070D');
      bg.addColorStop(0.5, '#04121F');
      bg.addColorStop(1, '#020A12');
    } else if (is4D) {
      bg.addColorStop(0, '#070611');
      bg.addColorStop(0.55, '#110B1F');
      bg.addColorStop(1, '#070B14');
    } else {
      bg.addColorStop(0, '#070B12');
      bg.addColorStop(1, '#0E1726');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.53;
    const scale = (expanded ? 98 : 60) * zoom;
    const pr = (x: number, y: number, z: number) => project3D({ x, y, z }, yaw, pitch, cx, cy, scale);

    const yOfDepth = (depthM: number) => 0.9 - (depthM / 8) * 2.15;
    const yTop = yOfDepth(0);
    const yMidTop = yOfDepth(Math.max(0.9, geoProfile.topDepthM + 0.6));
    const yMidBot = yOfDepth(Math.min(6.4, Math.max(3.0, geoProfile.bottomDepthM)));
    const yBot = yOfDepth(8.0);
    const ySlice = yOfDepth(sliceDepthM);

    const cosO = Math.cos(geoProfile.orientationRad);
    const sinO = Math.sin(geoProfile.orientationRad);
    const [a2, p2, a3, p3] = geoProfile.contourHarmonics;

    const localToWorld = (lx: number, y: number, lz: number): Vec3 => {
      const rx = lx * geoProfile.aspectX;
      const rz = lz * geoProfile.aspectZ;
      return {
        x: rx * cosO - rz * sinO + geoProfile.offsetX,
        y,
        z: rx * sinO + rz * cosO + geoProfile.offsetZ,
      };
    };

    const drawQuad = (
      pts: Vec3[],
      fill: string,
      stroke?: string,
      lineWidth = 1,
      dash?: number[],
    ) => {
      const p2d = pts.map((p) => pr(p.x, p.y, p.z));
      ctx.beginPath();
      ctx.moveTo(p2d[0].x, p2d[0].y);
      for (let i = 1; i < p2d.length; i++) ctx.lineTo(p2d[i].x, p2d[i].y);
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.save();
        if (dash) ctx.setLineDash(dash);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawBox = (
      x0: number,
      x1: number,
      y0: number,
      y1: number,
      z0: number,
      z1: number,
      faceFill: string,
      topFill: string,
      stroke: string,
      lw = 1,
      rotated = false,
    ) => {
      const mapPt = (x: number, y: number, z: number): Vec3 =>
        rotated ? localToWorld(x, y, z) : { x, y, z };
      const faces: Array<{ pts: Vec3[]; fill: string }> = [
        { pts: [mapPt(x0, y0, z0), mapPt(x1, y0, z0), mapPt(x1, y1, z0), mapPt(x0, y1, z0)], fill: faceFill },
        { pts: [mapPt(x0, y0, z1), mapPt(x1, y0, z1), mapPt(x1, y1, z1), mapPt(x0, y1, z1)], fill: faceFill },
        { pts: [mapPt(x0, y0, z0), mapPt(x0, y0, z1), mapPt(x0, y1, z1), mapPt(x0, y1, z0)], fill: faceFill },
        { pts: [mapPt(x1, y0, z0), mapPt(x1, y0, z1), mapPt(x1, y1, z1), mapPt(x1, y1, z0)], fill: faceFill },
        { pts: [mapPt(x0, y1, z0), mapPt(x1, y1, z0), mapPt(x1, y1, z1), mapPt(x0, y1, z1)], fill: topFill },
        { pts: [mapPt(x0, y0, z0), mapPt(x1, y0, z0), mapPt(x1, y0, z1), mapPt(x0, y0, z1)], fill: faceFill },
      ];
      faces
        .map((f) => ({
          ...f,
          avgDepth: f.pts.reduce((s, p) => s + pr(p.x, p.y, p.z).depth, 0) / f.pts.length,
        }))
        .sort((a, b) => b.avgDepth - a.avgDepth)
        .forEach((f) => drawQuad(f.pts, f.fill, stroke, lw));
    };

    const drawOrganicRings = (
      yStart: number,
      yEnd: number,
      rStart: number,
      rEnd: number,
      rings: number,
      stroke: string,
      fill: string,
      profileMode: 'bell' | 'shaft' | 'lobe' | 'canopy' = 'bell',
    ) => {
      const segs = 20;
      const ringWorldPts: Vec3[][] = [];
      for (let i = 0; i <= rings; i++) {
        const t = i / rings;
        const y = yStart + (yEnd - yStart) * t;
        let baseR = rStart + (rEnd - rStart) * t;
        if (profileMode === 'bell') {
          baseR = rStart + (rEnd - rStart) * Math.sin(t * Math.PI * 0.86 + 0.16);
        } else if (profileMode === 'canopy') {
          baseR = rStart + (rEnd - rStart) * Math.sin(t * Math.PI);
        } else if (profileMode === 'lobe') {
          baseR = rStart + (rEnd - rStart) * Math.sin(t * Math.PI * 0.92 + 0.08);
        }
        const pts: Vec3[] = [];
        for (let s = 0; s < segs; s++) {
          const ang = (s / segs) * Math.PI * 2;
          const harm =
            profileMode === 'shaft'
              ? 1 + a2 * 0.4 * Math.cos(2 * ang + p2)
              : 1 + a2 * Math.cos(2 * ang + p2) + a3 * Math.sin(3 * ang + p3);
          const rad = baseR * harm;
          pts.push(localToWorld(Math.cos(ang) * rad, y, Math.sin(ang) * rad));
        }
        ringWorldPts.push(pts);
        drawQuad(pts, fill, stroke, 1.15);
      }
      // Draw vertical contour ribs connecting rings so the unique 3D silhouette reads clearly from any angle
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.85;
      for (let s = 0; s < segs; s += 4) {
        ctx.beginPath();
        ringWorldPts.forEach((ring, ri) => {
          const p2d = pr(ring[s].x, ring[s].y, ring[s].z);
          if (ri === 0) ctx.moveTo(p2d.x, p2d.y);
          else ctx.lineTo(p2d.x, p2d.y);
        });
        ctx.stroke();
      }
    };

    // 1. Stratified Ground Cutaway Block (tilted strata per local terrain)
    if (isXray) {
      drawBox(-1, 1, yBot, yMidBot, -1, 1, 'rgba(8, 35, 58, 0.15)', 'rgba(14, 165, 233, 0.07)', 'rgba(56, 189, 248, 0.22)', 0.7);
      drawBox(-1, 1, yMidBot, yMidTop, -1, 1, 'rgba(6, 48, 72, 0.13)', 'rgba(34, 211, 238, 0.08)', 'rgba(34, 211, 238, 0.28)', 0.7);
      drawBox(-1, 1, yMidTop, yTop, -1, 1, 'rgba(12, 65, 92, 0.11)', 'rgba(103, 232, 249, 0.06)', 'rgba(103, 232, 249, 0.36)', 0.8);
    } else if (is4D) {
      const fluxFill = thermal4DColor(state4D.anomalyDeltaC, 0.22);
      const fluxStroke = state4D.anomalyDeltaC <= -0.35 ? 'rgba(56, 189, 248, 0.42)' : 'rgba(251, 191, 36, 0.42)';
      drawBox(-1, 1, yBot, yMidBot, -1, 1, 'rgba(28, 22, 46, 0.34)', 'rgba(56, 42, 86, 0.2)', 'rgba(139, 92, 246, 0.32)', 0.7);
      drawBox(-1, 1, yMidBot, yMidTop, -1, 1, fluxFill, 'rgba(167, 139, 250, 0.12)', fluxStroke, 0.8);
      drawBox(-1, 1, yMidTop, yTop, -1, 1, 'rgba(42, 32, 64, 0.2)', 'rgba(129, 140, 248, 0.08)', 'rgba(196, 181, 253, 0.35)', 0.8);
    } else {
      drawBox(-1, 1, yBot, yMidBot, -1, 1, 'rgba(38, 34, 30, 0.36)', 'rgba(71, 64, 58, 0.2)', 'rgba(120, 113, 108, 0.34)', 0.75);
      drawBox(-1, 1, yMidBot, yMidTop, -1, 1, 'rgba(82, 57, 36, 0.26)', 'rgba(120, 82, 48, 0.18)', 'rgba(180, 130, 75, 0.3)', 0.75);
      drawBox(-1, 1, yMidTop, yTop, -1, 1, 'rgba(107, 78, 48, 0.22)', 'rgba(116, 148, 76, 0.12)', 'rgba(163, 230, 53, 0.34)', 0.8);
    }

    // 2. Site-Unique Subsurface 3D Morphology (Driven by geoProfile — never repetitive!)
    const cat = spot.primary_category;
    const stroke4D =
      state4D.anomalyDeltaC <= -0.5
        ? 'rgba(56, 189, 248, 0.98)'
        : state4D.anomalyDeltaC >= 0.45
          ? 'rgba(251, 146, 60, 0.98)'
          : 'rgba(192, 132, 252, 0.95)';
    const fill4D = thermal4DColor(state4D.anomalyDeltaC, 0.34);

    if (cat === 'well_cistern') {
      // Unique Jala / Puits vertical shaft with real estimated depth & dynamic water table
      const wDepth = geoProfile.waterLevelM ?? Math.max(2.6, geoProfile.bottomDepthM - 1.8);
      drawOrganicRings(
        yOfDepth(geoProfile.topDepthM),
        yOfDepth(wDepth),
        geoProfile.neckRadius,
        geoProfile.bellyRadius,
        7,
        isXray ? 'rgba(34, 211, 238, 0.95)' : is4D ? stroke4D : 'rgba(56, 189, 248, 0.9)',
        isXray ? 'rgba(34, 211, 238, 0.16)' : is4D ? fill4D : 'rgba(8, 47, 73, 0.42)',
        'shaft',
      );
      drawOrganicRings(
        yOfDepth(wDepth),
        yOfDepth(geoProfile.bottomDepthM),
        geoProfile.bellyRadius * 0.96,
        geoProfile.bellyRadius * 1.04,
        4,
        isXray ? 'rgba(125, 211, 252, 1)' : 'rgba(14, 165, 233, 0.98)',
        isXray ? 'rgba(56, 189, 248, 0.36)' : 'rgba(2, 132, 199, 0.62)',
        'shaft',
      );
    } else if (cat === 'buried_silo_matmoura') {
      // Unique Matmoura: angled lime/clay cap neck + asymmetric organic pear-bell chamber
      const neckEnd = Math.min(geoProfile.bottomDepthM - 1.0, geoProfile.topDepthM + 0.85);
      drawOrganicRings(
        yOfDepth(geoProfile.topDepthM),
        yOfDepth(neckEnd),
        geoProfile.neckRadius * 0.9,
        geoProfile.neckRadius * 1.15,
        3,
        isXray ? '#67E8F9' : is4D ? stroke4D : '#E2E8F0',
        isXray ? 'rgba(165, 243, 252, 0.28)' : is4D ? fill4D : 'rgba(203, 213, 225, 0.42)',
        'shaft',
      );
      drawOrganicRings(
        yOfDepth(neckEnd),
        yOfDepth(geoProfile.bottomDepthM),
        geoProfile.neckRadius * 1.1,
        geoProfile.bellyRadius,
        9,
        isXray ? 'rgba(34, 211, 238, 0.98)' : is4D ? stroke4D : 'rgba(240, 204, 115, 0.96)',
        isXray ? 'rgba(6, 182, 212, 0.22)' : is4D ? fill4D : 'rgba(212, 164, 58, 0.25)',
        'bell',
      );
    } else if (cat === 'stone_ruin_wall' || cat === 'modern_structure') {
      // Rotated stone foundation course matching spot orientationDeg
      drawBox(
        -0.55,
        0.55,
        yOfDepth(geoProfile.bottomDepthM),
        yOfDepth(geoProfile.topDepthM),
        -0.32,
        0.32,
        isXray ? 'rgba(226, 232, 240, 0.35)' : is4D ? fill4D : 'rgba(148, 163, 184, 0.5)',
        isXray ? 'rgba(248, 250, 252, 0.5)' : is4D ? fill4D : 'rgba(203, 213, 225, 0.56)',
        isXray ? '#F8FAFC' : is4D ? stroke4D : '#F59E0B',
        1.25,
        true,
      );
    } else if (cat === 'metallic_mineral_halo') {
      // Unique multi-lobe metallic/mineral halo + offset core
      drawOrganicRings(
        yOfDepth(geoProfile.topDepthM),
        yOfDepth(geoProfile.bottomDepthM),
        geoProfile.neckRadius,
        geoProfile.bellyRadius,
        6,
        isXray ? 'rgba(254, 240, 138, 0.96)' : is4D ? stroke4D : 'rgba(234, 179, 8, 0.75)',
        isXray ? 'rgba(250, 204, 21, 0.24)' : is4D ? fill4D : 'rgba(234, 179, 8, 0.18)',
        'lobe',
      );
      const midD = (geoProfile.topDepthM + geoProfile.bottomDepthM) / 2;
      drawBox(
        -0.22,
        0.22,
        yOfDepth(midD + 0.45),
        yOfDepth(midD - 0.45),
        -0.18,
        0.18,
        isXray ? 'rgba(254, 249, 195, 0.85)' : 'rgba(234, 179, 8, 0.82)',
        '#FEF08A',
        '#FFFFFF',
        1.5,
        true,
      );
    } else if (cat === 'tree_vegetation') {
      const origin = pr(geoProfile.offsetX, yTop, geoProfile.offsetZ);
      ctx.strokeStyle = isXray ? 'rgba(103, 232, 249, 0.82)' : is4D ? stroke4D : '#A16207';
      ctx.lineWidth = 2;
      for (let i = 0; i < geoProfile.lobeCount; i++) {
        const ang = (i / geoProfile.lobeCount) * Math.PI * 2 + geoProfile.orientationRad;
        const rLen = 0.55 + (i % 2) * 0.22;
        const pEnd = pr(
          geoProfile.offsetX + Math.cos(ang) * rLen,
          yOfDepth(1.2 + (i % 3) * 0.45),
          geoProfile.offsetZ + Math.sin(ang) * rLen,
        );
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(pEnd.x, pEnd.y);
        ctx.stroke();
      }
    } else {
      // Natural terrain: render tilted unique subsurface bedding planes matching real local slope/curvature
      for (const bedDepth of [1.8, 3.8, 5.9]) {
        const yBed = yOfDepth(bedDepth);
        const tilt = geoProfile.tiltX * 0.8;
        const tiltZ = geoProfile.tiltZ * 0.8;
        drawQuad(
          [
            { x: -0.95, y: yBed - tilt - tiltZ, z: -0.95 },
            { x: 0.95, y: yBed + tilt - tiltZ, z: -0.95 },
            { x: 0.95, y: yBed + tilt + tiltZ, z: 0.95 },
            { x: -0.95, y: yBed - tilt + tiltZ, z: 0.95 },
          ],
          isXray ? 'rgba(56, 189, 248, 0.08)' : is4D ? fill4D : 'rgba(148, 163, 184, 0.14)',
          isXray ? 'rgba(56, 189, 248, 0.35)' : is4D ? stroke4D : 'rgba(148, 163, 184, 0.38)',
          0.9,
        );
      }
    }

    // 3. Unique 7x7 Deformed 3D Local Terrain Surface Mesh (from real local_relief_3x3 + slope + TPI!)
    const gridN = geoProfile.surfaceGrid7x7.length;
    const surfQuads: Array<{ pts: Vec3[]; avgDepth: number; hAvg: number }> = [];
    for (let r = 0; r < gridN - 1; r++) {
      for (let c = 0; c < gridN - 1; c++) {
        const x0 = -1 + (c / (gridN - 1)) * 2;
        const x1 = -1 + ((c + 1) / (gridN - 1)) * 2;
        const z0 = -1 + (r / (gridN - 1)) * 2;
        const z1 = -1 + ((r + 1) / (gridN - 1)) * 2;
        const h00 = geoProfile.surfaceGrid7x7[r][c];
        const h10 = geoProfile.surfaceGrid7x7[r][c + 1];
        const h11 = geoProfile.surfaceGrid7x7[r + 1][c + 1];
        const h01 = geoProfile.surfaceGrid7x7[r + 1][c];
        const pts: Vec3[] = [
          { x: x0, y: yTop + h00, z: z0 },
          { x: x1, y: yTop + h10, z: z0 },
          { x: x1, y: yTop + h11, z: z1 },
          { x: x0, y: yTop + h01, z: z1 },
        ];
        const avgDepth = pts.reduce((s, p) => s + pr(p.x, p.y, p.z).depth, 0) / 4;
        surfQuads.push({ pts, avgDepth, hAvg: (h00 + h10 + h11 + h01) / 4 });
      }
    }
    surfQuads.sort((a, b) => b.avgDepth - a.avgDepth);
    for (const q of surfQuads) {
      let fill: string;
      let stroke: string;
      if (isXray) {
        fill = 'rgba(34, 211, 238, 0.11)';
        stroke = 'rgba(103, 232, 249, 0.36)';
      } else if (is4D) {
        fill = thermal4DColor(state4D.anomalyDeltaC + q.hAvg * 2.2, 0.36);
        stroke = 'rgba(196, 181, 253, 0.34)';
      } else {
        const elevShade = Math.round(Math.max(0, Math.min(255, 118 + q.hAvg * 170)));
        const greenBoost = spot.metrics.ndvi >= 0.25 ? 36 : 0;
        fill = `rgba(${Math.round(elevShade * 0.92)}, ${Math.min(220, Math.round(elevShade * 0.8 + greenBoost))}, ${Math.round(elevShade * 0.52)}, 0.44)`;
        stroke = 'rgba(212, 164, 58, 0.32)';
      }
      drawQuad(q.pts, fill, stroke, 0.65);
    }

    // 4. Above-Surface 3D Feature (0 m -> +4 m) anchored on local surface height
    const centerSurfY = yTop + geoProfile.surfaceGrid7x7[3][3];
    if (spot.above_surface.cover_type === 'canopy') {
      drawBox(
        -0.08,
        0.08,
        centerSurfY,
        centerSurfY + 0.44,
        -0.08,
        0.08,
        isXray ? 'rgba(148, 163, 184, 0.45)' : '#78350F',
        isXray ? '#CBD5E1' : '#92400E',
        isXray ? '#67E8F9' : '#451A03',
        1,
        true,
      );
      drawOrganicRings(
        centerSurfY + 0.34,
        centerSurfY + 0.92,
        0.18,
        0.48,
        5,
        isXray ? 'rgba(52, 211, 153, 0.85)' : 'rgba(34, 197, 94, 0.92)',
        isXray ? 'rgba(16, 185, 129, 0.16)' : 'rgba(21, 128, 61, 0.38)',
        'canopy',
      );
    } else if (spot.above_surface.cover_type === 'stone_rim') {
      drawOrganicRings(
        centerSurfY,
        centerSurfY + 0.19,
        geoProfile.neckRadius * 1.25,
        geoProfile.neckRadius * 1.32,
        2,
        isXray ? '#E2E8F0' : '#CBD5E1',
        isXray ? 'rgba(226, 232, 240, 0.24)' : 'rgba(148, 163, 184, 0.46)',
        'shaft',
      );
    } else if (spot.above_surface.cover_type === 'modern') {
      drawBox(
        -0.48,
        0.48,
        centerSurfY,
        centerSurfY + 0.42,
        -0.36,
        0.36,
        isXray ? 'rgba(251, 113, 133, 0.25)' : 'rgba(71, 85, 105, 0.62)',
        isXray ? 'rgba(251, 113, 133, 0.35)' : 'rgba(100, 116, 139, 0.72)',
        '#FB7185',
        1.2,
        true,
      );
    }

    // 5. Active Interactive Horizontal Cutting Slice Plane (at exact `sliceDepthM`)
    drawQuad(
      [
        { x: -1.06, y: ySlice, z: -1.06 },
        { x: 1.06, y: ySlice, z: -1.06 },
        { x: 1.06, y: ySlice, z: 1.06 },
        { x: -1.06, y: ySlice, z: 1.06 },
      ],
      isXray ? 'rgba(34, 211, 238, 0.16)' : is4D ? thermal4DColor(state4D.anomalyDeltaC, 0.18) : 'rgba(240, 204, 115, 0.14)',
      isXray ? '#22D3EE' : is4D ? '#C084FC' : '#F0CC73',
      1.6,
      [5, 3],
    );

    // 6. Depth Ruler & Corner HUD
    const depths = [0, 2, 4, 6, 8];
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    for (const d of depths) {
      const p = pr(-1.12, yOfDepth(d), 1.02);
      ctx.fillStyle = d === 0 ? '#86EFAC' : isXray ? '#67E8F9' : is4D ? '#DDD6FE' : '#94A3B8';
      ctx.fillText(d === 0 ? '0m' : `-${d}m`, p.x - 4, p.y + 3);
    }

    const pSlice = pr(1.12, ySlice, 1.02);
    ctx.textAlign = 'left';
    ctx.fillStyle = isXray ? '#22D3EE' : is4D ? '#C084FC' : '#F0CC73';
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.fillText(`-${sliceDepthM.toFixed(1)}m`, pSlice.x + 4, pSlice.y + 3);

    ctx.textAlign = 'left';
    ctx.fillStyle = isXray ? '#67E8F9' : is4D ? '#DDD6FE' : '#F0CC73';
    ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
    const hh = String(Math.floor(hour4D)).padStart(2, '0');
    const mm = hour4D % 1 >= 0.5 ? '30' : '00';
    ctx.fillText(
      isXray
        ? `/X-RAY · ${geoProfile.shapeSignatureId} · AZ ${geoProfile.orientationDeg}°`
        : is4D
          ? `4D TEMPOREL · ${hh}:${mm} (${season4D === 'dry' ? 'SEC' : 'HUMIDE'}) · ΔT ${state4D.anomalyDeltaC >= 0 ? '+' : ''}${state4D.anomalyDeltaC.toFixed(1)}°C`
          : `3D UNIQUE · ${geoProfile.shapeSignatureId} · AZ ${geoProfile.orientationDeg}°`,
      10,
      15,
    );

    ctx.fillStyle = '#94A3B8';
    ctx.font = '9px sans-serif';
    ctx.fillText(
      isAr ? 'اسحب لتدوير حر 360° · عجلة للزوم' : 'Glisser : rotation libre 360° · Molette : zoom',
      10,
      height - 7,
    );

    ctx.restore();
  }, [spot, geoProfile, state4D, renderMode, sliceDepthM, yaw, pitch, zoom, expanded, isAr, hour4D, season4D]);

  // Render Horizontal 2D X-Ray Tomogram Slice Inset
  useEffect(() => {
    const canvas = tomogramRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const side = expanded ? 168 : 96;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== side * dpr || canvas.height !== side * dpr) {
      canvas.width = side * dpr;
      canvas.height = side * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    const cell = side / tomogram.size;
    for (let r = 0; r < tomogram.size; r++) {
      for (let c = 0; c < tomogram.size; c++) {
        ctx.fillStyle = xrayColor(tomogram.values[r][c], xrayGain);
        ctx.fillRect(c * cell, r * cell, cell + 0.5, cell + 0.5);
      }
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(side / 2, 0);
    ctx.lineTo(side / 2, side);
    ctx.moveTo(0, side / 2);
    ctx.lineTo(side, side / 2);
    ctx.stroke();

    ctx.restore();
  }, [tomogram, xrayGain, expanded, renderMode]);

  // Render 4D Diurnal 24h Thermal-Inertia Curve Canvas
  useEffect(() => {
    if (renderMode !== '4d') return;
    const canvas = curve4DRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = expanded ? 172 : 284;
    const h = expanded ? 112 : 76;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#060812';
    ctx.fillRect(0, 0, w, h);

    // Zero-line (ambient equilibrium)
    const zeroY = h * 0.52;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(6, zeroY);
    ctx.lineTo(w - 6, zeroY);
    ctx.stroke();
    ctx.setLineDash([]);

    // 24h ΔT curve
    const padX = 8;
    const spanW = w - padX * 2;
    ctx.beginPath();
    state4D.diurnalCurve24h.forEach((val, hr) => {
      const px = padX + (hr / 23) * spanW;
      const py = zeroY - (val / 4.2) * (h * 0.4);
      if (hr === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Current hour marker
    const curX = padX + (hour4D / 23.5) * spanW;
    const curY = zeroY - (state4D.anomalyDeltaC / 4.2) * (h * 0.4);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(curX, 6);
    ctx.lineTo(curX, h - 10);
    ctx.stroke();

    ctx.fillStyle = state4D.anomalyDeltaC <= -0.35 ? '#38BDF8' : '#FBBF24';
    ctx.beginPath();
    ctx.arc(curX, curY, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '8.5px "JetBrains Mono", monospace';
    ctx.fillText('00h', 6, h - 2);
    ctx.fillText('12h', w * 0.47, h - 2);
    ctx.fillText('24h', w - 22, h - 2);

    ctx.restore();
  }, [renderMode, state4D, hour4D, expanded]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    setYaw((prev) => prev + dx * 0.012);
    setPitch((prev) => Math.max(-1.2, Math.min(1.25, prev + dy * 0.012)));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setZoom((z) => Math.max(0.7, Math.min(1.65, z + (e.deltaY < 0 ? 0.08 : -0.08))));
  };

  const hhStr = String(Math.floor(hour4D)).padStart(2, '0');
  const mmStr = hour4D % 1 >= 0.5 ? '30' : '00';

  return (
    <div className="space-y-2" data-testid={`spot-volumetric-${renderMode}`}>
      {/* Site-Unique Morphology Header Strip */}
      <div
        data-testid="spot-unique-morphology-strip"
        className="px-2 py-1 bg-[#080E19] border border-[#1E2A3D] rounded-[2px] flex items-center justify-between gap-2 text-[9.5px]"
      >
        <span className="text-slate-200 truncate">
          {isAr ? geoProfile.morphologySummaryAr : geoProfile.morphologySummaryFr}
        </span>
        <span dir="ltr" className="font-mono text-[9px] text-cyan-300 shrink-0">
          {geoProfile.shapeSignatureId}
        </span>
      </div>

      {/* Camera Angle Presets + Free Zoom Controls */}
      <div className="flex flex-wrap items-center justify-between gap-1">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            data-testid="cam-preset-3d"
            onClick={() => {
              setYaw(0.66);
              setPitch(0.46);
              setZoom(1.0);
            }}
            className="px-1.5 py-0.5 text-[9.5px] font-medium bg-[#0E1624] hover:bg-[#18263D] text-slate-200 border border-[#1E2A3D] rounded-[2px] cursor-pointer"
          >
            3D
          </button>
          <button
            type="button"
            data-testid="cam-preset-top"
            onClick={() => {
              setYaw(0.0);
              setPitch(1.22);
              onSliceDepthChange(0.2);
            }}
            className="px-1.5 py-0.5 text-[9.5px] font-medium bg-[#0E1624] hover:bg-[#18263D] text-emerald-300 border border-emerald-500/35 rounded-[2px] cursor-pointer"
          >
            {isAr ? 'فوق (0م)' : 'Dessus (0m)'}
          </button>
          <button
            type="button"
            data-testid="cam-preset-middle"
            onClick={() => {
              setYaw(0.78);
              setPitch(0.18);
              onSliceDepthChange(2.2);
            }}
            className="px-1.5 py-0.5 text-[9.5px] font-medium bg-[#0E1624] hover:bg-[#18263D] text-[#F0CC73] border border-[#D4A43A]/45 rounded-[2px] cursor-pointer"
          >
            {isAr ? 'وسط (-2.2م)' : 'Milieu (-2.2m)'}
          </button>
          <button
            type="button"
            data-testid="cam-preset-bottom"
            onClick={() => {
              setYaw(0.52);
              setPitch(-0.55);
              onSliceDepthChange(5.2);
            }}
            className="px-1.5 py-0.5 text-[9.5px] font-medium bg-[#0E1624] hover:bg-[#18263D] text-cyan-300 border border-cyan-500/40 rounded-[2px] cursor-pointer"
          >
            {isAr ? 'تحت (-5.2م)' : 'Dessous (-5.2m)'}
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.65, Number((z + 0.14).toFixed(2))))}
            title={isAr ? 'تكبير 3D' : 'Zoomer'}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <ZoomIn className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.14).toFixed(2))))}
            title={isAr ? 'تصغير 3D' : 'Dézoomer'}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <ZoomOut className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setYaw(0.66);
              setPitch(0.46);
              setZoom(1.0);
            }}
            title={isAr ? 'إعادة ضبط الكاميرا' : 'Réinitialiser la vue'}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Main 3D / X-Ray / 4D Canvas + Inset */}
      <div className={expanded ? 'grid grid-cols-1 md:grid-cols-[1fr_196px] gap-3 items-start' : 'space-y-2'}>
        <div className="relative bg-[#04070D] border border-[#1E2A3D] rounded-[2px] overflow-hidden">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            className="w-full h-auto block cursor-grab active:cursor-grabbing touch-none"
            style={{ aspectRatio: expanded ? '560 / 370' : '310 / 225' }}
          />
        </div>

        {/* Horizontal Tomogram Slice Card (X-Ray or Expanded) */}
        {(renderMode === 'xray' || (expanded && renderMode !== '4d')) && (
          <div className="bg-[#050A12] border border-cyan-500/45 rounded-[2px] p-2 flex sm:flex-col items-center gap-2.5">
            <canvas
              ref={tomogramRef}
              className="rounded-[2px] border border-cyan-400/50 shrink-0"
              style={{ width: expanded ? 168 : 96, height: expanded ? 168 : 96 }}
            />
            <div className="text-[10px] space-y-1 min-w-0 flex-1 sm:w-full">
              <div className="flex items-center justify-between gap-1 text-cyan-300 font-mono font-semibold">
                <span className="flex items-center gap-1">
                  <ScanLine className="w-3 h-3 shrink-0" />
                  <span>{isAr ? 'شريحة أفقية' : 'Coupe H'}</span>
                </span>
                <span dir="ltr">-{sliceDepthM.toFixed(1)} m</span>
              </div>
              <div className="text-slate-200 font-medium leading-snug">
                {isAr ? tomogram.centerTagAr : tomogram.centerTagFr}
              </div>
              <div className="flex items-center justify-between text-[9px] font-mono text-slate-400 pt-0.5">
                <span className="text-cyan-300">{isAr ? 'فراغ' : 'Vide'}</span>
                <span className="text-slate-400">{isAr ? 'تربة' : 'Sol'}</span>
                <span className="text-[#F0CC73]">{isAr ? 'صخر/معدن' : 'Dense'}</span>
              </div>
              <div
                className="h-1.5 w-full rounded-[1px]"
                style={{
                  background:
                    'linear-gradient(90deg, #08DCFF 0%, #163352 38%, #CBD5E1 75%, #FEF08A 100%)',
                }}
              />
            </div>
          </div>
        )}

        {/* 4D Diurnal & Seasonal Evolution Panel */}
        {renderMode === '4d' && (
          <div
            data-testid="spot-4d-temporal-panel"
            className="bg-[#090714] border border-violet-500/50 rounded-[2px] p-2 space-y-2"
          >
            <div className="flex items-center justify-between gap-1.5 text-[10px]">
              <span className="text-violet-200 font-semibold flex items-center gap-1">
                <Clock className="w-3 h-3 text-violet-400 shrink-0" />
                <span>{isAr ? 'تطور 4D (24 ساعة)' : 'Évolution 4D (24h)'}</span>
              </span>
              <span dir="ltr" className="font-mono font-bold text-[#F0CC73]">
                {hhStr}:{mmStr} · {state4D.ambientTempC}°C
              </span>
            </div>

            <canvas
              ref={curve4DRef}
              className="w-full h-auto block rounded-[2px] border border-violet-500/35"
              style={{ aspectRatio: expanded ? '172 / 112' : '284 / 76' }}
            />

            <div className="grid grid-cols-3 gap-1 text-[9px] font-mono" dir="ltr">
              <div className="bg-[#060812] border border-[#1E2A3D] rounded-[2px] px-1.5 py-1 text-center">
                <div className="text-slate-400">ΔT 4D</div>
                <div className={state4D.anomalyDeltaC <= -0.35 ? 'text-sky-300 font-bold' : 'text-amber-300 font-bold'}>
                  {state4D.anomalyDeltaC >= 0 ? '+' : ''}
                  {state4D.anomalyDeltaC.toFixed(1)}°C
                </div>
              </div>
              <div className="bg-[#060812] border border-[#1E2A3D] rounded-[2px] px-1.5 py-1 text-center">
                <div className="text-slate-400">H₂O</div>
                <div className="text-cyan-300 font-bold">{state4D.moistureFluxPct}%</div>
              </div>
              <div className="bg-[#060812] border border-[#1E2A3D] rounded-[2px] px-1.5 py-1 text-center">
                <div className="text-slate-400">SAR</div>
                <div className="text-emerald-300 font-bold">{state4D.radarPenetrationPct}%</div>
              </div>
            </div>

            <div className="text-[9.5px] text-violet-100 leading-snug">
              {isAr ? state4D.diagnosticAr : state4D.diagnosticFr}
            </div>
          </div>
        )}
      </div>

      {/* 4D Time Scrubber + Play/Pause + Season Toggle */}
      {renderMode === '4d' && (
        <div className="bg-[#0A0816] border border-violet-500/45 rounded-[2px] p-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="spot-4d-play-btn"
                onClick={() => setIsPlaying4D((p) => !p)}
                className="px-2 py-1 text-[10px] font-semibold bg-violet-500/25 hover:bg-violet-500/35 text-violet-100 border border-violet-400/60 rounded-[2px] flex items-center gap-1 cursor-pointer"
              >
                {isPlaying4D ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
                <span>{isPlaying4D ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تشغيل 4D' : 'Animer 4D'}</span>
              </button>
              <span className="text-[9.5px] text-slate-300 truncate">
                {isAr ? state4D.phaseLabelAr : state4D.phaseLabelFr}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="spot-4d-season-dry"
                onClick={() => setSeason4D('dry')}
                className={`px-1.5 py-0.5 text-[9.5px] font-semibold rounded-[2px] border flex items-center gap-0.5 cursor-pointer ${
                  season4D === 'dry'
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400/65'
                    : 'bg-[#080B14] text-slate-400 border-[#1E2A3D]'
                }`}
              >
                <Sun className="w-2.5 h-2.5" />
                <span>{isAr ? 'جاف' : 'Sec'}</span>
              </button>
              <button
                type="button"
                data-testid="spot-4d-season-wet"
                onClick={() => setSeason4D('wet')}
                className={`px-1.5 py-0.5 text-[9.5px] font-semibold rounded-[2px] border flex items-center gap-0.5 cursor-pointer ${
                  season4D === 'wet'
                    ? 'bg-sky-500/20 text-sky-200 border-sky-400/65'
                    : 'bg-[#080B14] text-slate-400 border-[#1E2A3D]'
                }`}
              >
                <CloudRain className="w-2.5 h-2.5" />
                <span>{isAr ? 'ممطر' : 'Humide'}</span>
              </button>
            </div>
          </div>

          <input
            type="range"
            data-testid="spot-4d-hour-slider"
            min={0}
            max={23.5}
            step={0.5}
            value={hour4D}
            onChange={(e) => {
              setIsPlaying4D(false);
              setHour4D(Number(e.target.value));
            }}
            aria-label={isAr ? 'الساعة (البعد الرابع الزمني)' : 'Heure 4D'}
            className="w-full h-1.5 accent-violet-400 cursor-pointer"
          />
        </div>
      )}

      {/* Interactive Depth Slice Slider (0.0m -> -8.0m) + X-Ray Contrast Gain */}
      <div className="bg-[#080D16] border border-[#1E2A3D] rounded-[2px] p-2 space-y-2">
        <div className="space-y-0.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-slate-300 font-medium">
              {isAr ? 'عمق القطع (فوق 0م ← وسط ← تحت -8م)' : 'Profondeur de coupe (Dessus 0m → Dessous -8m)'}
            </span>
            <span dir="ltr" className="font-mono font-bold text-cyan-300 tabular-nums">
              -{sliceDepthM.toFixed(1)} m
            </span>
          </div>
          <input
            type="range"
            data-testid="spot-depth-slice-slider"
            min={0}
            max={8}
            step={0.2}
            value={sliceDepthM}
            onChange={(e) => onSliceDepthChange(Number(e.target.value))}
            aria-label={isAr ? 'عمق القطع بالمتر' : 'Profondeur de coupe'}
            className="w-full h-1.5 accent-cyan-400 cursor-pointer"
          />
        </div>

        {renderMode === 'xray' && onXrayGainChange && (
          <div className="space-y-0.5 pt-1 border-t border-[#162030]">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-cyan-200 flex items-center gap-1">
                <SlidersHorizontal className="w-3 h-3" />
                <span>{isAr ? 'تباين الأشعة X-Ray (Gain)' : 'Contraste Radiographique X-Ray'}</span>
              </span>
              <span dir="ltr" className="font-mono text-[#F0CC73]">
                ×{xrayGain.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              data-testid="spot-xray-gain-slider"
              min={0.8}
              max={2.2}
              step={0.05}
              value={xrayGain}
              onChange={(e) => onXrayGainChange(Number(e.target.value))}
              aria-label="X-Ray Gain"
              className="w-full h-1.5 accent-[#D4A43A] cursor-pointer"
            />
          </div>
        )}
      </div>
    </div>
  );
};

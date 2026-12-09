import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { Language, ReliefPatch3D, SurferGrid3D } from '../types/geospatial';
import { TRANSLATIONS } from '../i18n/translations';
import {
  buildSurferQuads,
  extractGridContours,
  getSurferLayerMatrix,
  projectSurferMarkers,
  projectTerrainPoint,
  type ProjectedSurferMarker,
  type SurferMarkerInput,
  type SurferSurfaceMode,
} from '../utils/terrain3d';

interface Terrain3DViewProps {
  surferGrid?: SurferGrid3D;
  fieldGrid?: SurferGrid3D | null;
  fieldLabel?: string | null;
  patch?: ReliefPatch3D;
  targetId?: string;
  elevationM?: number;
  markers?: SurferMarkerInput[];
  lang: Language;
  initialMode?: SurferSurfaceMode;
  compact?: boolean;
}

export const Terrain3DView: React.FC<Terrain3DViewProps> = ({
  surferGrid,
  fieldGrid = null,
  fieldLabel = null,
  patch,
  targetId = 'C-1',
  elevationM = 400,
  markers = [],
  lang,
  initialMode = 'anomaly',
  compact = false,
}) => {
  const t = TRANSLATIONS[lang];
  const [mode, setMode] = useState<SurferSurfaceMode>(initialMode);
  const [showContours, setShowContours] = useState(true);
  const [zExaggeration, setZExaggeration] = useState(1.25);
  const [yaw, setYaw] = useState(0.68);
  const [pitch, setPitch] = useState(0.74);
  const [zoom, setZoom] = useState(1.0);
  const [expanded, setExpanded] = useState(false);
  const [hoveredMarker, setHoveredMarker] = useState<ProjectedSurferMarker | null>(null);

  useEffect(() => {
    if (fieldGrid) {
      setMode('field_1m');
    } else if (mode === 'field_1m') {
      setMode(initialMode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fieldGrid]);

  const compactCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const modalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const projectedMarkersRef = useRef<ProjectedSurferMarker[]>([]);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const activeGrid: SurferGrid3D = useMemo(() => {
    if (mode === 'field_1m' && fieldGrid) return fieldGrid;
    if (surferGrid) return surferGrid;
    if (patch) {
      return {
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
    }
    return {
      rows: 10,
      cols: 10,
      bounds: [
        [0, 0],
        [1, 1],
      ],
      elevation: Array.from({ length: 10 }, () => Array(10).fill(elevationM)),
      anomaly: Array.from({ length: 10 }, () => Array(10).fill(0)),
      ndvi: Array.from({ length: 10 }, () => Array(10).fill(0)),
      ndwi: Array.from({ length: 10 }, () => Array(10).fill(0)),
      swir1_nir: Array.from({ length: 10 }, () => Array(10).fill(1)),
      thermal: Array.from({ length: 10 }, () => Array(10).fill(0)),
      geophysical: Array.from({ length: 10 }, () => Array(10).fill(0)),
      palsar: Array.from({ length: 10 }, () => Array(10).fill(-14)),
      similarity: Array.from({ length: 10 }, () => Array(10).fill(0)),
    };
  }, [surferGrid, fieldGrid, mode, patch, elevationM]);

  const elevRange = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const row of activeGrid.elevation) {
      for (const v of row) {
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    return {
      min: Number.isFinite(min) ? min : elevationM,
      max: Number.isFinite(max) ? max : elevationM,
    };
  }, [activeGrid, elevationM]);

  const modeOptions: Array<{ id: SurferSurfaceMode; label: string }> = [
    ...(fieldGrid
      ? [
          {
            id: 'field_1m' as const,
            label: lang === 'ar' ? 'ميداني 1m²' : 'Terrain 1m²',
          },
        ]
      : []),
    { id: 'anomaly', label: t.surferModeAnomaly },
    { id: 'ndvi', label: t.surferModeNdvi },
    { id: 'ndwi', label: t.surferModeNdwi },
    { id: 'swir1_nir', label: t.surferModeSwir },
    { id: 'thermal', label: t.surferModeThermal },
    { id: 'geophysical', label: t.surferModeGeophys },
    { id: 'palsar', label: t.surferModePalsar },
    { id: 'similarity', label: t.surferModeSimilarity },
  ];

  const drawSurferScene = (
    canvas: HTMLCanvasElement | null,
    width: number,
    height: number,
  ) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Obsidian backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#07090E');
    bgGrad.addColorStop(1, '#0C1424');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const { rows, cols } = activeGrid;
    const built = buildSurferQuads(
      activeGrid,
      mode,
      yaw,
      pitch,
      width,
      height,
      zoom,
      zExaggeration,
    );
    const valMatrix = getSurferLayerMatrix(activeGrid, mode);
    const contours = showContours
      ? extractGridContours(valMatrix, built.elevNormMatrix, 7)
      : [];

    // 1. Surfer Base Contour Projection Plane (at baseElev = -0.22)
    const baseElev = -0.22;
    const c00 = projectTerrainPoint(0, 0, rows, cols, baseElev, yaw, pitch, width, height, zoom, zExaggeration);
    const c01 = projectTerrainPoint(0, cols - 1, rows, cols, baseElev, yaw, pitch, width, height, zoom, zExaggeration);
    const c11 = projectTerrainPoint(rows - 1, cols - 1, rows, cols, baseElev, yaw, pitch, width, height, zoom, zExaggeration);
    const c10 = projectTerrainPoint(rows - 1, 0, rows, cols, baseElev, yaw, pitch, width, height, zoom, zExaggeration);

    ctx.beginPath();
    ctx.moveTo(c00.sx, c00.sy);
    ctx.lineTo(c01.sx, c01.sy);
    ctx.lineTo(c11.sx, c11.sy);
    ctx.lineTo(c10.sx, c10.sy);
    ctx.closePath();
    ctx.fillStyle = 'rgba(11, 18, 32, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Floor wireframe lines
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.4)';
    ctx.lineWidth = 0.6;
    for (let i = 1; i <= 4; i++) {
      const f = (i / 5) * (rows - 1);
      const a = projectTerrainPoint(f, 0, rows, cols, baseElev, yaw, pitch, width, height, zoom, zExaggeration);
      const b = projectTerrainPoint(f, cols - 1, rows, cols, baseElev, yaw, pitch, width, height, zoom, zExaggeration);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();

      const fc = (i / 5) * (cols - 1);
      const cA = projectTerrainPoint(0, fc, rows, cols, baseElev, yaw, pitch, width, height, zoom, zExaggeration);
      const cB = projectTerrainPoint(rows - 1, fc, rows, cols, baseElev, yaw, pitch, width, height, zoom, zExaggeration);
      ctx.beginPath();
      ctx.moveTo(cA.sx, cA.sy);
      ctx.lineTo(cB.sx, cB.sy);
      ctx.stroke();
    }

    // Floor-projected contours (signature Golden Software Surfer effect)
    if (showContours && contours.length > 0) {
      ctx.lineWidth = 0.85;
      for (const seg of contours) {
        const p0 = projectTerrainPoint(seg.r0, seg.c0, rows, cols, baseElev + 0.01, yaw, pitch, width, height, zoom, zExaggeration);
        const p1 = projectTerrainPoint(seg.r1, seg.c1, rows, cols, baseElev + 0.01, yaw, pitch, width, height, zoom, zExaggeration);
        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy);
        ctx.lineTo(p1.sx, p1.sy);
        ctx.strokeStyle = seg.levelNorm > 0.65 ? 'rgba(245, 158, 11, 0.55)' : 'rgba(34, 211, 238, 0.42)';
        ctx.stroke();
      }
    }

    // Vertical bounding pillars on back/front corners
    const corners: Array<[number, number]> = [
      [0, 0],
      [0, cols - 1],
      [rows - 1, cols - 1],
      [rows - 1, 0],
    ];
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 0.8;
    for (const [cr, cc] of corners) {
      const eSurf = built.elevNormMatrix[cr]?.[cc] ?? 0;
      const bPt = projectTerrainPoint(cr, cc, rows, cols, baseElev, yaw, pitch, width, height, zoom, zExaggeration);
      const sPt = projectTerrainPoint(cr, cc, rows, cols, eSurf, yaw, pitch, width, height, zoom, zExaggeration);
      ctx.beginPath();
      ctx.moveTo(bPt.sx, bPt.sy);
      ctx.lineTo(sPt.sx, sPt.sy);
      ctx.stroke();
    }

    // 2. Painter-sorted 3D Surface Mesh Quads
    for (const q of built.quads) {
      ctx.beginPath();
      ctx.moveTo(q.points[0].sx, q.points[0].sy);
      ctx.lineTo(q.points[1].sx, q.points[1].sy);
      ctx.lineTo(q.points[2].sx, q.points[2].sy);
      ctx.lineTo(q.points[3].sx, q.points[3].sy);
      ctx.closePath();
      ctx.fillStyle = q.fillColor;
      ctx.fill();
      ctx.strokeStyle = q.strokeColor;
      ctx.lineWidth = 0.45;
      ctx.stroke();
    }

    // 3. Surface-draped Contour Isolines
    if (showContours && contours.length > 0) {
      ctx.lineWidth = 1.05;
      for (const seg of contours) {
        const p0 = projectTerrainPoint(seg.r0, seg.c0, rows, cols, seg.e0 + 0.015, yaw, pitch, width, height, zoom, zExaggeration);
        const p1 = projectTerrainPoint(seg.r1, seg.c1, rows, cols, seg.e1 + 0.015, yaw, pitch, width, height, zoom, zExaggeration);
        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy);
        ctx.lineTo(p1.sx, p1.sy);
        ctx.strokeStyle = seg.levelNorm > 0.72 ? 'rgba(254, 243, 199, 0.85)' : 'rgba(226, 232, 240, 0.48)';
        ctx.stroke();
      }
    }

    // 4. Plotted Markers (C-*, T-*, R-*, M-*)
    let renderedMarkers: ProjectedSurferMarker[] = [];
    if (markers.length > 0 && surferGrid) {
      renderedMarkers = projectSurferMarkers(
        markers,
        activeGrid,
        built.elevNormMatrix,
        yaw,
        pitch,
        width,
        height,
        zoom,
        zExaggeration,
      );
      for (const pm of renderedMarkers) {
        const isHov = hoveredMarker?.id === pm.id;
        ctx.beginPath();
        ctx.moveTo(pm.baseSx, pm.baseSy);
        ctx.lineTo(pm.topSx, pm.topSy);
        ctx.strokeStyle = pm.color;
        ctx.lineWidth = isHov ? 2.2 : 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pm.baseSx, pm.baseSy, isHov ? 4.2 : 2.8, 0, Math.PI * 2);
        ctx.fillStyle = pm.color;
        ctx.fill();

        const boxW = Math.max(28, pm.id.length * 7 + 8);
        ctx.fillStyle = isHov ? pm.color : '#07090E';
        ctx.strokeStyle = pm.color;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(pm.topSx - boxW / 2, pm.topSy - 15, boxW, 15, 3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isHov ? '#07090E' : '#f8fafc';
        ctx.font = '700 9.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pm.id, pm.topSx, pm.topSy - 7.5);
      }
    } else if (patch) {
      // Single target center pin fallback
      const cr = Math.min(patch.rows - 1, Math.max(0, patch.center_row));
      const cc = Math.min(patch.cols - 1, Math.max(0, patch.center_col));
      const elevNorm = built.elevNormMatrix[cr]?.[cc] ?? 0.5;
      const basePt = projectTerrainPoint(cr, cc, rows, cols, elevNorm, yaw, pitch, width, height, zoom, zExaggeration);
      const topPt = projectTerrainPoint(cr, cc, rows, cols, elevNorm + 0.45, yaw, pitch, width, height, zoom, zExaggeration);

      ctx.beginPath();
      ctx.moveTo(basePt.sx, basePt.sy);
      ctx.lineTo(topPt.sx, topPt.sy);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#07090E';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(topPt.sx - 16, topPt.sy - 16, 32, 16, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef3c7';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(targetId, topPt.sx, topPt.sy - 8);
    }

    // Elevation Axis Readout corner badge
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`Z: ${elevRange.min.toFixed(0)}–${elevRange.max.toFixed(0)} m`, 8, height - 10);

    projectedMarkersRef.current = renderedMarkers;
    ctx.restore();
  };

  useEffect(() => {
    drawSurferScene(compactCanvasRef.current, compact ? 360 : 380, compact ? 236 : 250);
    if (expanded) {
      drawSurferScene(modalCanvasRef.current, 760, 480);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeGrid, mode, showContours, zExaggeration, yaw, pitch, zoom, expanded, hoveredMarker, markers]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (
    e: React.PointerEvent<HTMLCanvasElement>,
    logicalW: number,
    logicalH: number,
  ) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      dragRef.current.x = e.clientX;
      dragRef.current.y = e.clientY;
      setYaw((prev) => prev + dx * 0.011);
      setPitch((prev) => Math.max(0.24, Math.min(1.42, prev + dy * 0.01)));
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * logicalW;
    const py = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * logicalH;

    let closest: ProjectedSurferMarker | null = null;
    let bestDist = 20;
    for (const pm of projectedMarkersRef.current) {
      const dTop = Math.hypot(px - pm.topSx, py - (pm.topSy - 7));
      const dBase = Math.hypot(px - pm.baseSx, py - pm.baseSy);
      const d = Math.min(dTop, dBase);
      if (d < bestDist) {
        bestDist = d;
        closest = pm;
      }
    }
    setHoveredMarker(closest);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const renderControlsAndCanvas = (isModal: boolean) => {
    const logicalW = isModal ? 760 : compact ? 360 : 380;
    const logicalH = isModal ? 480 : compact ? 236 : 250;

    return (
      <div className="space-y-2">
        {/* Surface Mode Selector */}
        <div
          role="group"
          aria-label={t.surfer3DTitle}
          className="grid grid-cols-4 gap-1 bg-[#0B0F17] border border-slate-800 rounded p-1"
        >
          {modeOptions.map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`surfer-mode-${item.id}${isModal ? '-modal' : ''}`}
                onClick={() => setMode(item.id)}
                aria-pressed={active}
                className={`px-1.5 py-1 text-[10px] font-medium rounded transition-colors cursor-pointer truncate ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Z-Exaggeration & Contours Toolbar */}
        <div className="flex items-center justify-between gap-3 text-[11px] bg-[#0B0F17] border border-slate-800 rounded px-2.5 py-1.5">
          <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={showContours}
              onChange={(e) => setShowContours(e.target.checked)}
              className="accent-cyan-400 cursor-pointer"
            />
            <span>{t.surferContoursLabel}</span>
          </label>

          <div className="flex items-center gap-2 flex-1 max-w-[190px]">
            <span className="text-slate-400 shrink-0">{t.surferZExagLabel}</span>
            <input
              type="range"
              min={0.6}
              max={2.4}
              step={0.15}
              value={zExaggeration}
              onChange={(e) => setZExaggeration(Number(e.target.value))}
              className="w-full h-1 bg-slate-800 rounded cursor-pointer"
            />
            <span dir="ltr" className="font-mono text-cyan-300 text-[10px] tabular-nums shrink-0">
              {zExaggeration.toFixed(1)}×
            </span>
          </div>
        </div>

        {/* Interactive Canvas */}
        <div className="relative rounded border border-slate-800/90 overflow-hidden bg-[#07090E]">
          <canvas
            ref={isModal ? modalCanvasRef : compactCanvasRef}
            data-testid={isModal ? 'surfer-3d-modal-canvas' : 'terrain-3d-canvas'}
            onPointerDown={handlePointerDown}
            onPointerMove={(e) => handlePointerMove(e, logicalW, logicalH)}
            onPointerLeave={() => setHoveredMarker(null)}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`w-full ${isModal ? 'h-[480px]' : 'h-[236px]'} block cursor-grab active:cursor-grabbing touch-none`}
          />

          {/* Interactive Marker Tooltip */}
          {hoveredMarker && (
            <div
              dir="ltr"
              className="absolute top-2 left-2 z-20 bg-[#07090E]/95 border border-slate-700 rounded px-2.5 py-1.5 text-[11px] pointer-events-none max-w-[235px] space-y-0.5 shadow-xl"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold" style={{ color: hoveredMarker.color }}>
                  {hoveredMarker.id}
                </span>
                <span className="font-mono text-slate-200">{hoveredMarker.metricLabel}</span>
              </div>
              <div className="text-[10px] text-slate-300 truncate">{hoveredMarker.subtitle}</div>
              <div className="text-[10px] font-mono text-cyan-300">
                {hoveredMarker.lat.toFixed(6)}, {hoveredMarker.lon.toFixed(6)} · {hoveredMarker.elevationM.toFixed(0)} m
              </div>
            </div>
          )}

          {/* Camera Zoom & Reset */}
          <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1 bg-[#0B0F17]/90 border border-slate-800 rounded p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.85, z + 0.15))}
              aria-label={t.mapZoomIn}
              className="p-1 text-slate-300 hover:text-white cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, z - 0.15))}
              aria-label={t.mapZoomOut}
              className="p-1 text-slate-300 hover:text-white cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setYaw(0.68);
                setPitch(0.74);
                setZoom(1.0);
                setZExaggeration(1.25);
              }}
              aria-label="Reset 3D camera"
              className="p-1 text-slate-300 hover:text-cyan-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <p className="text-[10px] text-slate-400 text-center">{t.surferTooltipHint}</p>
      </div>
    );
  };

  return (
    <>
      <div
        data-testid="terrain-3d-panel"
        className="bg-[#07090E] border border-slate-800 rounded-md p-2.5 space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-semibold text-cyan-300 truncate">{t.surfer3DTitle}</span>
            {mode === 'field_1m' && fieldLabel && (
              <span className="text-[10px] font-mono text-[#F0CC73] truncate">
                · {fieldLabel}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span dir="ltr" className="text-[10px] font-mono text-slate-400 tabular-nums">
              {elevRange.min.toFixed(0)}–{elevRange.max.toFixed(0)} m
            </span>
            <button
              type="button"
              data-testid="surfer-expand-btn"
              onClick={() => setExpanded(true)}
              className="px-1.5 py-0.5 text-[10px] font-medium bg-[#131A26] hover:bg-slate-800 border border-slate-700 rounded text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <Maximize2 className="w-2.5 h-2.5" />
              <span>{t.surferExpandBtn}</span>
            </button>
          </div>
        </div>

        {renderControlsAndCanvas(false)}
      </div>

      {/* Expanded Full-Screen Surfer 3D Modal */}
      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.surfer3DTitle}
          data-testid="surfer-3d-modal"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-4xl bg-[#0B0F17] border border-slate-700 rounded-lg p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-semibold text-cyan-300">{t.surfer3DTitle}</h3>
                <span dir="ltr" className="text-xs font-mono text-slate-400 tabular-nums">
                  {activeGrid.rows}×{activeGrid.cols} · {elevRange.min.toFixed(1)}–{elevRange.max.toFixed(1)} m
                </span>
              </div>
              <button
                type="button"
                data-testid="surfer-modal-close"
                onClick={() => setExpanded(false)}
                aria-label={t.closeLabel}
                className="p-1.5 rounded bg-[#131A26] hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderControlsAndCanvas(true)}
          </div>
        </div>
      )}
    </>
  );
};

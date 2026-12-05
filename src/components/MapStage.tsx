import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { CheckCircle2, Loader2, LocateFixed, Minus, Plus } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { MoroccoCandidateZone } from '../types/document';
import type {
  AnalysisResult,
  BaseLayerType,
  BBox,
  CacheTarget,
  CavityTarget,
  Language,
  Pass1Response,
  ReferencePointInput,
  SignatureMatchTarget,
  SpectralLayerKey,
} from '../types/geospatial';
import {
  buildLinearGradientCss,
  formatCoord,
  LAYER_CONFIGS,
  LAYER_ORDER,
  MOROCCO_DEFAULT_CENTER,
  MOROCCO_DEFAULT_ZOOM,
  normalizeCornersToBbox,
} from '../utils/geo';

export interface ScanProgressState {
  phase: 'pass1_fetch' | 'pass1_filter' | 'pass2_verify' | 'pass2_synthesis';
  percent: number;
  elapsedSec: number;
  pass1Data: Pass1Response | null;
}

interface MapStageProps {
  lang: Language;
  bbox: BBox;
  onBboxChange: (bbox: BBox) => void;
  onMapClickCoordinates: (lat: number, lon: number) => void;
  targetPoint: [number, number] | null;
  targetLabel: string | null;
  baseLayer: BaseLayerType;
  isDrawingMode: boolean;
  onDrawingComplete: () => void;
  overlayOpacity: number;
  analysisResult: AnalysisResult | null;
  activeLayer: SpectralLayerKey;
  onLayerChange: (layer: SpectralLayerKey) => void;
  selectedCavityId: string | null;
  selectedCacheId: string | null;
  selectedMatchId: string | null;
  onSelectCavity: (target: CavityTarget) => void;
  onSelectCache: (target: CacheTarget) => void;
  onSelectMatch: (target: SignatureMatchTarget) => void;
  referencePoints: ReferencePointInput[];
  useReferenceMatching: boolean;
  documentCandidates?: MoroccoCandidateZone[];
  selectedDocCandidateId?: string | null;
  onSelectDocCandidate?: (candidate: MoroccoCandidateZone) => void;
  flyToTrigger: { center: [number, number]; zoom: number; nonce: number } | null;
  isAnalyzing: boolean;
  scanProgress: ScanProgressState | null;
}

export const MapStage: React.FC<MapStageProps> = ({
  lang,
  bbox,
  onBboxChange,
  onMapClickCoordinates,
  targetPoint,
  targetLabel,
  baseLayer,
  isDrawingMode,
  onDrawingComplete,
  overlayOpacity,
  analysisResult,
  activeLayer,
  onLayerChange,
  selectedCavityId,
  selectedCacheId,
  selectedMatchId,
  onSelectCavity,
  onSelectCache,
  onSelectMatch,
  referencePoints,
  useReferenceMatching,
  documentCandidates = [],
  selectedDocCandidateId = null,
  onSelectDocCandidate,
  flyToTrigger,
  isAnalyzing,
  scanProgress,
}) => {
  const t = TRANSLATIONS[lang];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const satelliteLayerRef = useRef<L.TileLayer | null>(null);
  const osmLayerRef = useRef<L.TileLayer | null>(null);
  const bboxRectRef = useRef<L.Rectangle | null>(null);
  const overlayLayerRef = useRef<L.ImageOverlay | null>(null);
  const targetMarkerRef = useRef<L.Marker | null>(null);
  const targetsGroupRef = useRef<L.LayerGroup | null>(null);
  const refPointsGroupRef = useRef<L.LayerGroup | null>(null);
  const docCandidatesGroupRef = useRef<L.LayerGroup | null>(null);

  const isDrawingRef = useRef(isDrawingMode);
  const onBboxChangeRef = useRef(onBboxChange);
  const onMapClickRef = useRef(onMapClickCoordinates);
  const onDrawingCompleteRef = useRef(onDrawingComplete);
  const onSelectCavityRef = useRef(onSelectCavity);
  const onSelectCacheRef = useRef(onSelectCache);
  const onSelectMatchRef = useRef(onSelectMatch);
  const onSelectDocRef = useRef(onSelectDocCandidate);

  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lng: number }>({
    lat: MOROCCO_DEFAULT_CENTER[0],
    lng: MOROCCO_DEFAULT_CENTER[1],
  });

  useEffect(() => {
    isDrawingRef.current = isDrawingMode;
    onBboxChangeRef.current = onBboxChange;
    onMapClickRef.current = onMapClickCoordinates;
    onDrawingCompleteRef.current = onDrawingComplete;
    onSelectCavityRef.current = onSelectCavity;
    onSelectCacheRef.current = onSelectCache;
    onSelectMatchRef.current = onSelectMatch;
    onSelectDocRef.current = onSelectDocCandidate;
  }, [
    isDrawingMode,
    onBboxChange,
    onMapClickCoordinates,
    onDrawingComplete,
    onSelectCavity,
    onSelectCache,
    onSelectMatch,
    onSelectDocCandidate,
  ]);

  // Mount Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: MOROCCO_DEFAULT_CENTER,
      zoom: MOROCCO_DEFAULT_ZOOM,
      zoomControl: false,
      attributionControl: true,
    });

    const satellite = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: 'Imagerie © Esri · Sentinel-2 L2A · Terrarium DEM',
      },
    );

    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      className: 'leaflet-osm-dark',
      attribution: '© OpenStreetMap · Sentinel-2 L2A',
    });

    if (baseLayer === 'satellite') {
      satellite.addTo(map);
    } else {
      osm.addTo(map);
    }

    const initialRect = L.rectangle(
      [
        [bbox[1], bbox[0]],
        [bbox[3], bbox[2]],
      ],
      {
        color: '#22d3ee',
        weight: 2,
        dashArray: '6 4',
        fillColor: '#06b6d4',
        fillOpacity: 0.08,
        interactive: false,
      },
    ).addTo(map);

    const targetsGroup = L.layerGroup().addTo(map);
    const refPointsGroup = L.layerGroup().addTo(map);
    const docCandidatesGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    satelliteLayerRef.current = satellite;
    osmLayerRef.current = osm;
    bboxRectRef.current = initialRect;
    targetsGroupRef.current = targetsGroup;
    refPointsGroupRef.current = refPointsGroup;
    docCandidatesGroupRef.current = docCandidatesGroup;

    let dragStart: L.LatLng | null = null;
    let draftRect: L.Rectangle | null = null;

    const handleMouseMove = (ev: L.LeafletMouseEvent) => {
      setCursorCoords({ lat: ev.latlng.lat, lng: ev.latlng.lng });
      if (!isDrawingRef.current || !dragStart) return;
      const bounds = L.latLngBounds(dragStart, ev.latlng);
      if (draftRect) {
        draftRect.setBounds(bounds);
      } else {
        draftRect = L.rectangle(bounds, {
          color: '#38bdf8',
          weight: 2,
          dashArray: '4 4',
          fillColor: '#38bdf8',
          fillOpacity: 0.16,
          interactive: false,
        }).addTo(map);
      }
    };

    const handleMouseDown = (ev: L.LeafletMouseEvent) => {
      if (!isDrawingRef.current) return;
      dragStart = ev.latlng;
    };

    const handleMouseUp = (ev: L.LeafletMouseEvent) => {
      if (!isDrawingRef.current || !dragStart) return;
      const start = dragStart;
      dragStart = null;
      if (draftRect) {
        map.removeLayer(draftRect);
        draftRect = null;
      }
      const nextBbox = normalizeCornersToBbox(
        start.lat,
        start.lng,
        ev.latlng.lat,
        ev.latlng.lng,
      );
      if (
        Math.abs(nextBbox[2] - nextBbox[0]) >= 0.0004 &&
        Math.abs(nextBbox[3] - nextBbox[1]) >= 0.0004
      ) {
        onBboxChangeRef.current(nextBbox);
      }
      onDrawingCompleteRef.current();
    };

    const handleMapClick = (ev: L.LeafletMouseEvent) => {
      if (isDrawingRef.current) return;
      onMapClickRef.current(ev.latlng.lat, ev.latlng.lng);
    };

    map.on('mousemove', handleMouseMove);
    map.on('mousedown', handleMouseDown);
    map.on('mouseup', handleMouseUp);
    map.on('click', handleMapClick);

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.off('mousemove', handleMouseMove);
      map.off('mousedown', handleMouseDown);
      map.off('mouseup', handleMouseUp);
      map.off('click', handleMapClick);
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Drawing cursor & drag lock
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (isDrawingMode) {
      map.dragging.disable();
      map.getContainer().style.cursor = 'crosshair';
    } else {
      map.dragging.enable();
      map.getContainer().style.cursor = '';
    }
  }, [isDrawingMode]);

  // Base layer switch
  useEffect(() => {
    const map = mapRef.current;
    const sat = satelliteLayerRef.current;
    const osm = osmLayerRef.current;
    if (!map || !sat || !osm) return;

    if (baseLayer === 'satellite') {
      if (map.hasLayer(osm)) map.removeLayer(osm);
      if (!map.hasLayer(sat)) sat.addTo(map);
    } else {
      if (map.hasLayer(sat)) map.removeLayer(sat);
      if (!map.hasLayer(osm)) osm.addTo(map);
    }
  }, [baseLayer]);

  // Bounding box rectangle sync
  useEffect(() => {
    const rect = bboxRectRef.current;
    if (!rect) return;
    rect.setBounds([
      [bbox[1], bbox[0]],
      [bbox[3], bbox[2]],
    ]);
  }, [bbox]);

  // GPS Target pin marker (draggable + auto-fills coordinates)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (targetMarkerRef.current) {
      map.removeLayer(targetMarkerRef.current);
      targetMarkerRef.current = null;
    }

    if (targetPoint) {
      const icon = L.divIcon({
        className: 'atlassat-target-pin',
        html: `<div style="width:18px;height:18px;border-radius:3px;border:2px solid #22d3ee;background:rgba(6,182,212,0.22);display:flex;align-items:center;justify-content:center;box-shadow:0 0 8px rgba(0,0,0,0.8)"><div style="width:5px;height:5px;border-radius:1px;background:#22d3ee"></div></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      const marker = L.marker(targetPoint, {
        icon,
        draggable: true,
        zIndexOffset: 500,
      }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onMapClickRef.current(pos.lat, pos.lng);
      });
      if (targetLabel) {
        marker.bindTooltip(targetLabel, { direction: 'top', offset: [0, -8] });
      }
      targetMarkerRef.current = marker;
    }
  }, [targetPoint, targetLabel]);

  // Render Reference Points (R-1..R-N) whenever enabled
  useEffect(() => {
    const group = refPointsGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!useReferenceMatching || referencePoints.length === 0) return;

    referencePoints.forEach((pt, idx) => {
      const label = pt.label || `R-${idx + 1}`;
      const icon = L.divIcon({
        className: 'atlassat-ref-marker',
        html: `<div style="min-width:30px;height:20px;padding:0 5px;border-radius:3px;border:1.5px solid #c084fc;background:rgba(15,10,30,0.92);color:#e9d5ff;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;line-height:1;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.8)">${label}</div>`,
        iconSize: [34, 20],
        iconAnchor: [17, 10],
      });
      const m = L.marker([pt.lat, pt.lon], { icon, zIndexOffset: 680 });
      m.bindTooltip(`${label} · ${pt.lat.toFixed(5)}, ${pt.lon.toFixed(5)}`, {
        direction: 'top',
        offset: [0, -8],
      });
      m.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onMapClickRef.current(pt.lat, pt.lon);
      });
      m.addTo(group);
    });
  }, [referencePoints, useReferenceMatching]);

  // Render Document Candidate Markers (DOC-1..DOC-N)
  useEffect(() => {
    const group = docCandidatesGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!documentCandidates || documentCandidates.length === 0) return;

    documentCandidates.forEach((cand) => {
      const isSelected = selectedDocCandidateId === cand.id;
      const borderColor = isSelected ? '#fbbf24' : '#f59e0b';
      const bg = isSelected ? '#f59e0b' : 'rgba(18, 12, 5, 0.94)';
      const txt = isSelected ? '#07090e' : '#fde68a';

      if (isSelected) {
        L.circle([cand.lat, cand.lon], {
          radius: cand.suggested_radius_m || 400,
          color: '#fbbf24',
          weight: 1.5,
          dashArray: '5 4',
          fillColor: '#f59e0b',
          fillOpacity: 0.08,
          interactive: false,
        }).addTo(group);
      }

      const icon = L.divIcon({
        className: 'atlassat-doc-marker',
        html: `<div style="min-width:44px;height:24px;padding:0 7px;border-radius:4px;border:2px solid ${borderColor};background:${bg};color:${txt};font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;line-height:1;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.85)">${cand.id}</div>`,
        iconSize: [48, 24],
        iconAnchor: [24, 12],
      });
      const marker = L.marker([cand.lat, cand.lon], {
        icon,
        zIndexOffset: isSelected ? 980 : 710,
      });
      const name = lang === 'ar' ? cand.name_ar : cand.name_fr;
      marker.bindTooltip(`${cand.id} · ${name} (${cand.relevance_pct}%)`, {
        direction: 'top',
        offset: [0, -10],
      });
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        if (onSelectDocRef.current) {
          onSelectDocRef.current(cand);
        } else {
          onMapClickRef.current(cand.lat, cand.lon);
        }
      });
      marker.addTo(group);
    });
  }, [documentCandidates, selectedDocCandidateId, lang]);

  // Fly to location / target / preset
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTrigger) return;
    map.invalidateSize();
    map.flyTo(flyToTrigger.center, flyToTrigger.zoom, { duration: 0.65 });
  }, [flyToTrigger]);

  // Render active spectral layer Base64 PNG overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (overlayLayerRef.current) {
      map.removeLayer(overlayLayerRef.current);
      overlayLayerRef.current = null;
    }

    const activeData = analysisResult?.layers?.[activeLayer];
    if (activeData?.overlay_base64 && analysisResult?.bounds) {
      const overlay = L.imageOverlay(
        activeData.overlay_base64,
        analysisResult.bounds,
        {
          opacity: overlayOpacity / 100,
          interactive: false,
          zIndex: 400,
        },
      ).addTo(map);
      overlayLayerRef.current = overlay;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysisResult, activeLayer]);

  // Fit bounds when a new scan completes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !analysisResult?.bounds) return;
    map.fitBounds(analysisResult.bounds, { padding: [52, 52], maxZoom: 17 });
  }, [analysisResult]);

  // Live opacity slider sync
  useEffect(() => {
    if (overlayLayerRef.current) {
      overlayLayerRef.current.setOpacity(overlayOpacity / 100);
    }
  }, [overlayOpacity]);

  // Render Track A (C-1..C-N amber) & Track B (T-1..T-N cyan) target zones & markers
  useEffect(() => {
    const group = targetsGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!analysisResult) return;

    analysisResult.cavities.targets.forEach((cav) => {
      const isSelected = selectedCavityId === cav.id;
      const color = '#f59e0b';
      if (cav.bounds) {
        L.rectangle(cav.bounds, {
          color,
          weight: isSelected ? 2.5 : 1.5,
          fillColor: color,
          fillOpacity: isSelected ? 0.24 : 0.1,
          interactive: false,
        }).addTo(group);
      }

      const bg = isSelected ? color : 'rgba(7, 9, 14, 0.94)';
      const txt = isSelected ? '#07090e' : '#fde68a';
      const icon = L.divIcon({
        className: 'atlassat-cavity-marker',
        html: `<div style="min-width:36px;height:24px;padding:0 7px;border-radius:4px;border:2px solid ${color};background:${bg};color:${txt};font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;line-height:1;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.85)">${cav.id}</div>`,
        iconSize: [42, 24],
        iconAnchor: [21, 12],
      });
      const marker = L.marker([cav.lat, cav.lon], {
        icon,
        zIndexOffset: isSelected ? 950 : 750,
      });
      const subtype = lang === 'ar' ? cav.subtype_ar : cav.subtype_fr;
      marker.bindTooltip(`${cav.id} · ${subtype} (${cav.confidence_pct}%)`, {
        direction: 'top',
        offset: [0, -10],
      });
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectCavityRef.current(cav);
      });
      marker.addTo(group);
    });

    analysisResult.caches.targets.forEach((cache) => {
      const isSelected = selectedCacheId === cache.id;
      const color = '#22d3ee';
      if (cache.bounds) {
        L.rectangle(cache.bounds, {
          color,
          weight: isSelected ? 2.5 : 1.5,
          dashArray: '4 3',
          fillColor: color,
          fillOpacity: isSelected ? 0.22 : 0.08,
          interactive: false,
        }).addTo(group);
      }

      const bg = isSelected ? color : 'rgba(7, 9, 14, 0.94)';
      const txt = isSelected ? '#07090e' : '#a5f3fc';
      const icon = L.divIcon({
        className: 'atlassat-cache-marker',
        html: `<div style="min-width:36px;height:24px;padding:0 7px;border-radius:4px;border:2px solid ${color};background:${bg};color:${txt};font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;line-height:1;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.85)">${cache.id}</div>`,
        iconSize: [42, 24],
        iconAnchor: [21, 12],
      });
      const marker = L.marker([cache.lat, cache.lon], {
        icon,
        zIndexOffset: isSelected ? 950 : 720,
      });
      const subtype = lang === 'ar' ? cache.subtype_ar : cache.subtype_fr;
      marker.bindTooltip(
        `${cache.id} · ${subtype} (${cache.anomaly_strength_pct}%)`,
        { direction: 'top', offset: [0, -10] },
      );
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectCacheRef.current(cache);
      });
      marker.addTo(group);
    });

    // Track C: Signature Match Candidates (M-1..M-6 emerald)
    analysisResult.signature_match?.matches?.forEach((match) => {
      const isSelected = selectedMatchId === match.id;
      const color = '#10b981';
      if (match.bounds) {
        L.rectangle(match.bounds, {
          color,
          weight: isSelected ? 2.5 : 1.5,
          dashArray: '3 3',
          fillColor: color,
          fillOpacity: isSelected ? 0.25 : 0.1,
          interactive: false,
        }).addTo(group);
      }
      const bg = isSelected ? color : 'rgba(7, 9, 14, 0.94)';
      const txt = isSelected ? '#07090e' : '#a7f3d0';
      const icon = L.divIcon({
        className: 'atlassat-match-marker',
        html: `<div style="min-width:36px;height:24px;padding:0 7px;border-radius:4px;border:2px solid ${color};background:${bg};color:${txt};font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;line-height:1;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.85)">${match.id}</div>`,
        iconSize: [42, 24],
        iconAnchor: [21, 12],
      });
      const marker = L.marker([match.lat, match.lon], {
        icon,
        zIndexOffset: isSelected ? 960 : 740,
      });
      marker.bindTooltip(`${match.id} · ${match.similarity_pct.toFixed(1)}% (${match.closest_ref_id})`, {
        direction: 'top',
        offset: [0, -10],
      });
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectMatchRef.current(match);
      });
      marker.addTo(group);
    });
  }, [analysisResult, selectedCavityId, selectedCacheId, selectedMatchId, lang]);

  const activeLayerResult = analysisResult?.layers?.[activeLayer];
  const activeConfig = LAYER_CONFIGS[activeLayer];
  const gradientCss = buildLinearGradientCss(
    activeLayerResult ? activeLayerResult.colormap.stops : activeConfig.stops,
  );
  const vmin = activeLayerResult
    ? activeLayerResult.colormap.vmin
    : activeConfig.stops[0].value;
  const vmax = activeLayerResult
    ? activeLayerResult.colormap.vmax
    : activeConfig.stops[activeConfig.stops.length - 1].value;
  const vmid = (vmin + vmax) / 2;

  const progressSteps: Array<{
    key: ScanProgressState['phase'];
    label: string;
  }> = [
    { key: 'pass1_fetch', label: t.pass1Label },
    { key: 'pass1_filter', label: t.pass1FilteringLabel },
    { key: 'pass2_verify', label: t.pass2Label },
    { key: 'pass2_synthesis', label: t.pass2SynthesisLabel },
  ];

  const activePhaseIdx = scanProgress
    ? progressSteps.findIndex((s) => s.key === scanProgress.phase)
    : 0;

  return (
    <div dir="ltr" className="relative flex-1 min-h-[480px] h-full bg-[#07090E] overflow-hidden">
      <div
        ref={containerRef}
        data-testid="leaflet-map-container"
        className="w-full h-full z-10"
      />

      {/* Unified Top HUD Row (never overlaps in LTR or RTL) */}
      <div className="absolute inset-x-3 top-3 z-20 flex items-start justify-between gap-2 pointer-events-none">
        {analysisResult ? (
          <div
            role="group"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            aria-label={t.layerSectionTitle}
            className="pointer-events-auto hidden sm:flex flex-wrap items-center gap-1 bg-[#0B0F17]/92 border border-slate-800 rounded-md p-1 max-w-[calc(100%-195px)]"
          >
            {LAYER_ORDER.map((key) => {
              const cfg = LAYER_CONFIGS[key];
              const active = activeLayer === key;
              return (
                <button
                  key={key}
                  type="button"
                  data-testid={`map-layer-${key}`}
                  onClick={() => onLayerChange(key)}
                  aria-pressed={active}
                  className={`px-1.5 py-0.5 text-[10.5px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                    active
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
                      : 'text-slate-300 hover:text-white border border-transparent'
                  }`}
                >
                  {lang === 'ar' ? cfg.shortLabelAr : cfg.shortLabelFr}
                </button>
              );
            })}
          </div>
        ) : (
          <div />
        )}

        <div className="flex flex-col items-end gap-2 shrink-0">
          <div className="pointer-events-auto flex items-center gap-1 bg-[#0B0F17]/90 border border-slate-800 rounded-md p-1">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              aria-label={t.mapZoomIn}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              aria-label={t.mapZoomOut}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                mapRef.current?.fitBounds(
                  [
                    [bbox[1], bbox[0]],
                    [bbox[3], bbox[2]],
                  ],
                  { padding: [52, 52] },
                )
              }
              aria-label={t.mapFitZone}
              title={t.mapFitZone}
              className="p-1.5 text-slate-300 hover:text-cyan-300 hover:bg-slate-800 rounded transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          </div>

          <div
            dir="ltr"
            className="bg-[#0B0F17]/90 border border-slate-800 rounded-md px-2.5 py-1 text-[11px] font-mono text-slate-300 tabular-nums whitespace-nowrap"
          >
            {formatCoord(cursorCoords.lat, 'lat', lang)} · {formatCoord(cursorCoords.lng, 'lon', lang)}
          </div>
        </div>
      </div>

      {/* Bottom-left Colorbar Scale Legend */}
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="absolute bottom-5 left-3 z-20 w-64 bg-[#0B0F17]/92 border border-slate-800 rounded-md p-3 pointer-events-auto"
      >
        <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
          <span className="font-medium text-slate-200 truncate">
            {lang === 'ar' ? activeConfig.shortLabelAr : activeConfig.shortLabelFr}
          </span>
          <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
            {activeLayerResult ? `${t.opacityShort} ${overlayOpacity}%` : t.theoreticalScale}
          </span>
        </div>
        <div
          className="h-2.5 w-full rounded-sm border border-slate-700/80"
          style={{ background: gradientCss }}
        />
        <div
          dir="ltr"
          className="flex justify-between text-[10px] font-mono text-slate-400 mt-1 tabular-nums"
        >
          <span>{vmin.toFixed(2)}</span>
          <span>{vmid.toFixed(2)}</span>
          <span>{vmax.toFixed(2)}</span>
        </div>
      </div>

      {/* Double-Scan Verification Progress HUD */}
      {isAnalyzing && scanProgress && (
        <div
          role="status"
          aria-live="polite"
          data-testid="double-scan-progress"
          className="absolute inset-x-0 top-14 flex justify-center px-4 z-30 pointer-events-none"
        >
          <div className="w-full max-w-md bg-[#0B0F17]/96 border border-cyan-500/50 rounded-md p-3.5 shadow-2xl space-y-2.5 pointer-events-auto">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-200">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-400 shrink-0" />
                <span>{t.doubleScanTitle}</span>
              </div>
              <span dir="ltr" className="text-xs font-mono text-amber-300 tabular-nums shrink-0">
                {scanProgress.percent}% · {scanProgress.elapsedSec}s
              </span>
            </div>

            <div className="w-full h-1.5 bg-slate-800 rounded overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-300"
                style={{ width: `${scanProgress.percent}%` }}
              />
            </div>

            <div className="space-y-1">
              {progressSteps.map((step, idx) => {
                const isDone = idx < activePhaseIdx;
                const isCurr = idx === activePhaseIdx;
                return (
                  <div
                    key={step.key}
                    className={`flex items-center gap-2 text-[11px] ${
                      isDone
                        ? 'text-emerald-300'
                        : isCurr
                          ? 'text-cyan-200 font-medium'
                          : 'text-slate-500'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <span
                        className={`w-2 h-2 rounded-xs shrink-0 ${
                          isCurr ? 'bg-cyan-400' : 'bg-slate-700'
                        }`}
                      />
                    )}
                    <span>{step.label}</span>
                  </div>
                );
              })}
            </div>

            {scanProgress.pass1Data && (
              <div
                dir="ltr"
                className="pt-1.5 border-t border-slate-800 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-mono text-slate-400"
              >
                <span>
                  Clouds:{' '}
                  {scanProgress.pass1Data.filtering_pass1.cloud_filtered_pct.toFixed(1)}%
                </span>
                <span>
                  Slope &gt;28°:{' '}
                  {scanProgress.pass1Data.filtering_pass1.slope_filtered_pct.toFixed(1)}%
                </span>
                <span>
                  Speckle:{' '}
                  {scanProgress.pass1Data.filtering_pass1.speckle_removed_pct.toFixed(1)}%
                </span>
                <span>
                  DEM: {scanProgress.pass1Data.filtering_pass1.dem_source}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

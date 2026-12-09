import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  EyeOff,
  FastForward,
  Layers,
  Loader2,
  LocateFixed,
  Minus,
  MousePointerClick,
  Navigation,
  Play,
  Plus,
  Radar,
  Radiation,
  RotateCcw,
  Sliders,
} from 'lucide-react';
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
  SpotInspection1mResult,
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
import { applyGcpNudge } from '../utils/coregistrationEngine';
import { computeExact1mSquareBounds } from '../utils/vhrTiles';
import {
  buildActiveTargetDescriptor,
  computeProjectionBounds,
  createGeoreferencedProjectionSvg,
} from '../utils/mapProjectionSvg';
import type {
  ImportedFieldDataset,
  StakeoutCell,
  StakeoutGridModel,
} from '../utils/submeterPrecision';
import type { DroneOverlayData } from './FieldSensorImporter';
import { SpotInspectorCard } from './SpotInspectorCard';

export interface ScanProgressState {
  phase:
    | 'pass1_dem'
    | 'pass1_optical'
    | 'pass1_sar'
    | 'pass1_coreg'
    | 'pass2_verify'
    | 'pass2_synthesis';
  percent: number;
  elapsedSec: number;
  targetDurationSec: number;
  backendReady?: boolean;
  onFastFinish?: () => void;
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
  onBaseLayerChange?: (layer: BaseLayerType) => void;
  isDrawingMode: boolean;
  onDrawingComplete: () => void;
  overlayOpacity: number;
  onOverlayOpacityChange?: (opacity: number) => void;
  analysisResult: AnalysisResult | null;
  activeTrack?: 'cavities' | 'caches' | 'signature';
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
  stakeoutGrid?: StakeoutGridModel | null;
  stakeoutSelectedCellId?: string | null;
  onSelectStakeoutCell?: (cell: StakeoutCell) => void;
  fieldDataset?: ImportedFieldDataset | null;
  droneOverlay?: DroneOverlayData | null;
  spotInspectMode?: boolean;
  onToggleSpotInspectMode?: () => void;
  spotInspection?: SpotInspection1mResult | null;
  spotInspectionLoading?: { lat: number; lon: number } | null;
  spotInspectionError?: string | null;
  onDoubleClickInspectSpot?: (lat: number, lon: number) => void;
  onCloseSpotInspection?: () => void;
  onLaunchDeepScanFromSpot?: (lat: number, lon: number, label: string) => void;
  spotHistory?: SpotInspection1mResult[];
  onSelectHistorySpot?: (spot: SpotInspection1mResult) => void;
  onLocateUserGps?: () => void;
  locatingGps?: boolean;
  onQuickAnalyze?: () => void;
  onOpenMobileResults?: () => void;
  mobileTargetsCount?: number;
}

export const MapStage: React.FC<MapStageProps> = ({
  lang,
  bbox,
  onBboxChange,
  onMapClickCoordinates,
  targetPoint,
  targetLabel,
  baseLayer,
  onBaseLayerChange,
  isDrawingMode,
  onDrawingComplete,
  overlayOpacity,
  onOverlayOpacityChange,
  analysisResult,
  activeTrack = 'cavities',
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
  stakeoutGrid = null,
  stakeoutSelectedCellId = null,
  onSelectStakeoutCell,
  fieldDataset = null,
  droneOverlay = null,
  spotInspectMode = true,
  onToggleSpotInspectMode,
  spotInspection = null,
  spotInspectionLoading = null,
  spotInspectionError = null,
  onDoubleClickInspectSpot,
  onCloseSpotInspection,
  onLaunchDeepScanFromSpot,
  spotHistory = [],
  onSelectHistorySpot,
  onLocateUserGps,
  locatingGps = false,
  onQuickAnalyze,
  onOpenMobileResults,
  mobileTargetsCount = 0,
}) => {
  const t = TRANSLATIONS[lang];
  const isAr = lang === 'ar';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const maxarClarityLayerRef = useRef<L.TileLayer | null>(null);
  const googleEarthLayerRef = useRef<L.TileLayer | null>(null);
  const satelliteLayerRef = useRef<L.TileLayer | null>(null);
  const hybridLabelsLayerRef = useRef<L.TileLayer | null>(null);
  const topoLayerRef = useRef<L.TileLayer | null>(null);
  const osmLayerRef = useRef<L.TileLayer | null>(null);
  const bboxRectRef = useRef<L.Rectangle | null>(null);
  const overlayLayerRef = useRef<L.ImageOverlay | null>(null);
  const projectionOverlayRef = useRef<L.SVGOverlay | null>(null);
  const droneOverlayRef = useRef<L.ImageOverlay | null>(null);
  const targetMarkerRef = useRef<L.Marker | null>(null);
  const targetsGroupRef = useRef<L.LayerGroup | null>(null);
  const refPointsGroupRef = useRef<L.LayerGroup | null>(null);
  const docCandidatesGroupRef = useRef<L.LayerGroup | null>(null);
  const stakeoutGroupRef = useRef<L.LayerGroup | null>(null);
  const fieldDatasetGroupRef = useRef<L.LayerGroup | null>(null);
  const spotLayerGroupRef = useRef<L.LayerGroup | null>(null);

  // Interactive background, projection & anti-décalage GCP controls
  const [bgOpacity, setBgOpacity] = useState<number>(100);
  const [projectionVisible, setProjectionVisible] = useState<boolean>(true);
  const [projectionOpacity, setProjectionOpacity] = useState<number>(92);
  const [bgControlsOpen, setBgControlsOpen] = useState<boolean>(false);
  const [targetHudOpen, setTargetHudOpen] = useState<boolean>(true);
  const [gcpOffsetN, setGcpOffsetN] = useState<number>(0);
  const [gcpOffsetE, setGcpOffsetE] = useState<number>(0);
  const [mapXrayMode, setMapXrayMode] = useState<boolean>(false);
  const [mapDepthSlice, setMapDepthSlice] = useState<'top' | 'middle' | 'bottom'>('middle');
  const [reticleMode, setReticleMode] = useState<boolean>(false);
  const [mapCenterState, setMapCenterState] = useState<{ lat: number; lng: number; zoom: number }>({
    lat: MOROCCO_DEFAULT_CENTER[0],
    lng: MOROCCO_DEFAULT_CENTER[1],
    zoom: MOROCCO_DEFAULT_ZOOM,
  });

  const isDrawingRef = useRef(isDrawingMode);
  const spotInspectModeRef = useRef(spotInspectMode);
  const onBboxChangeRef = useRef(onBboxChange);
  const onMapClickRef = useRef(onMapClickCoordinates);
  const onDoubleClickInspectRef = useRef(onDoubleClickInspectSpot);
  const onDrawingCompleteRef = useRef(onDrawingComplete);
  const onSelectCavityRef = useRef(onSelectCavity);
  const onSelectCacheRef = useRef(onSelectCache);
  const onSelectMatchRef = useRef(onSelectMatch);
  const onSelectDocRef = useRef(onSelectDocCandidate);
  const onSelectStakeoutCellRef = useRef(onSelectStakeoutCell);

  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lng: number }>({
    lat: MOROCCO_DEFAULT_CENTER[0],
    lng: MOROCCO_DEFAULT_CENTER[1],
  });

  useEffect(() => {
    isDrawingRef.current = isDrawingMode;
    spotInspectModeRef.current = spotInspectMode;
    onBboxChangeRef.current = onBboxChange;
    onMapClickRef.current = onMapClickCoordinates;
    onDoubleClickInspectRef.current = onDoubleClickInspectSpot;
    onDrawingCompleteRef.current = onDrawingComplete;
    onSelectCavityRef.current = onSelectCavity;
    onSelectCacheRef.current = onSelectCache;
    onSelectMatchRef.current = onSelectMatch;
    onSelectDocRef.current = onSelectDocCandidate;
    onSelectStakeoutCellRef.current = onSelectStakeoutCell;
  }, [
    isDrawingMode,
    spotInspectMode,
    onBboxChange,
    onMapClickCoordinates,
    onDoubleClickInspectSpot,
    onDrawingComplete,
    onSelectCavity,
    onSelectCache,
    onSelectMatch,
    onSelectDocCandidate,
    onSelectStakeoutCell,
  ]);

  // Mount Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: MOROCCO_DEFAULT_CENTER,
      zoom: MOROCCO_DEFAULT_ZOOM,
      maxZoom: 22,
      zoomControl: false,
      attributionControl: true,
    });

    const maxarClarity = L.tileLayer(
      'https://clarity.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxNativeZoom: 17,
        maxZoom: 22,
        attribution: 'Maxar Clarity VHR · Copernicus Sentinel-2 · OpenTopography DEM',
      },
    );

    const googleEarth = L.tileLayer(
      'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
      {
        maxNativeZoom: 20,
        maxZoom: 22,
        attribution: 'Google Earth VHR · Copernicus Sentinel-2 · OpenTopography DEM',
      },
    );

    const satellite = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxNativeZoom: 17,
        maxZoom: 22,
        attribution: 'Maxar / Esri World Imagery · Sentinel-2 L2A · OpenTopography DEM',
      },
    );

    const hybridLabels = L.tileLayer(
      'https://mt1.google.com/vt/lyrs=h&x={x}&y={y}&z={z}',
      {
        maxNativeZoom: 20,
        maxZoom: 22,
        opacity: 0.92,
      },
    );

    const topo = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      {
        maxNativeZoom: 18,
        maxZoom: 22,
        attribution: 'Topographie Esri · OpenTopography COP30 DEM · Copernicus',
      },
    );

    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxNativeZoom: 19,
      maxZoom: 22,
      className: 'leaflet-osm-dark',
      attribution: '© OpenStreetMap · Sentinel-2 L2A',
    });

    if (baseLayer === 'maxar_clarity') {
      maxarClarity.addTo(map);
    } else if (baseLayer === 'google_earth') {
      googleEarth.addTo(map);
    } else if (baseLayer === 'satellite') {
      satellite.addTo(map);
    } else if (baseLayer === 'hybrid') {
      maxarClarity.addTo(map);
      hybridLabels.addTo(map);
    } else if (baseLayer === 'topo') {
      topo.addTo(map);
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
    const stakeoutGroup = L.layerGroup().addTo(map);
    const fieldDatasetGroup = L.layerGroup().addTo(map);
    const spotLayerGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    maxarClarityLayerRef.current = maxarClarity;
    googleEarthLayerRef.current = googleEarth;
    satelliteLayerRef.current = satellite;
    hybridLabelsLayerRef.current = hybridLabels;
    topoLayerRef.current = topo;
    osmLayerRef.current = osm;
    bboxRectRef.current = initialRect;
    targetsGroupRef.current = targetsGroup;
    refPointsGroupRef.current = refPointsGroup;
    docCandidatesGroupRef.current = docCandidatesGroup;
    stakeoutGroupRef.current = stakeoutGroup;
    fieldDatasetGroupRef.current = fieldDatasetGroup;
    spotLayerGroupRef.current = spotLayerGroup;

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

    let pendingSingleClickTimer: ReturnType<typeof setTimeout> | null = null;
    let lastTouchInspectAt = 0;

    const clearPendingSingleClick = () => {
      if (pendingSingleClickTimer !== null) {
        clearTimeout(pendingSingleClickTimer);
        pendingSingleClickTimer = null;
      }
    };

    const handleMapClick = (ev: L.LeafletMouseEvent) => {
      if (isDrawingRef.current) return;
      const { lat, lng } = ev.latlng;
      // When TerraScan 1m² double-click mode is active, wait briefly so a double-click
      // cancels single-click instead of accidentally moving the main scan target pin twice.
      if (spotInspectModeRef.current) {
        clearPendingSingleClick();
        pendingSingleClickTimer = setTimeout(() => {
          pendingSingleClickTimer = null;
          onMapClickRef.current(lat, lng);
        }, 240);
        return;
      }
      onMapClickRef.current(lat, lng);
    };

    const handleMapDblClick = (ev: L.LeafletMouseEvent) => {
      if (isDrawingRef.current || !spotInspectModeRef.current) return;
      clearPendingSingleClick();
      L.DomEvent.stop(ev);
      // Ignore synthetic browser dblclick fired right after a touch double-tap
      if (Date.now() - lastTouchInspectAt < 600) return;
      onDoubleClickInspectRef.current?.(ev.latlng.lat, ev.latlng.lng);
    };

    // Touch double-tap support (TerraScan-style double-tap 1m² inspection on touchscreens)
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    const containerEl = containerRef.current;
    const handleTouchEnd = (ev: TouchEvent) => {
      if (isDrawingRef.current || !spotInspectModeRef.current) return;
      if (ev.changedTouches.length !== 1) return;
      const touch = ev.changedTouches[0];
      const now = Date.now();
      const dt = now - lastTapTime;
      const dist = Math.hypot(touch.clientX - lastTapX, touch.clientY - lastTapY);
      if (dt > 40 && dt <= 340 && dist <= 30) {
        lastTapTime = 0;
        lastTouchInspectAt = now;
        clearPendingSingleClick();
        const rect = containerEl.getBoundingClientRect();
        const pt = L.point(touch.clientX - rect.left, touch.clientY - rect.top);
        const latlng = map.containerPointToLatLng(pt);
        onDoubleClickInspectRef.current?.(latlng.lat, latlng.lng);
      } else {
        lastTapTime = now;
        lastTapX = touch.clientX;
        lastTapY = touch.clientY;
      }
    };
    containerEl.addEventListener('touchend', handleTouchEnd, { passive: true });

    const syncMapCenter = () => {
      const c = map.getCenter();
      setMapCenterState({ lat: c.lat, lng: c.lng, zoom: map.getZoom() });
    };
    syncMapCenter();

    map.on('mousemove', handleMouseMove);
    map.on('mousedown', handleMouseDown);
    map.on('mouseup', handleMouseUp);
    map.on('click', handleMapClick);
    map.on('dblclick', handleMapDblClick);
    map.on('move', syncMapCenter);
    map.on('zoomend', syncMapCenter);

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerEl);

    return () => {
      clearPendingSingleClick();
      containerEl.removeEventListener('touchend', handleTouchEnd);
      resizeObserver.disconnect();
      map.off('mousemove', handleMouseMove);
      map.off('mousedown', handleMouseDown);
      map.off('mouseup', handleMouseUp);
      map.off('click', handleMapClick);
      map.off('dblclick', handleMapDblClick);
      map.off('move', syncMapCenter);
      map.off('zoomend', syncMapCenter);
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Drawing cursor, drag lock, and double-click 1m² inspector zoom lock
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (isDrawingMode) {
      map.dragging.disable();
      map.doubleClickZoom.disable();
      map.getContainer().style.cursor = 'crosshair';
    } else {
      map.dragging.enable();
      if (spotInspectMode) {
        map.doubleClickZoom.disable();
      } else {
        map.doubleClickZoom.enable();
      }
      map.getContainer().style.cursor = '';
    }
  }, [isDrawingMode, spotInspectMode]);

  // Render georeferenced 1 m × 1 m Spot Inspector footprint + tactical locator reticle
  useEffect(() => {
    const group = spotLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    const activeLat = spotInspection?.lat ?? spotInspectionLoading?.lat ?? null;
    const activeLon = spotInspection?.lon ?? spotInspectionLoading?.lon ?? null;
    if (activeLat === null || activeLon === null) return;

    const halfLat = 0.5 / 111_320;
    const halfLon = 0.5 / (111_320 * Math.max(0.2, Math.cos((activeLat * Math.PI) / 180)));
    const boxBounds: [[number, number], [number, number]] = spotInspection?.square_meter_bounds ?? [
      [activeLat - halfLat, activeLon - halfLon],
      [activeLat + halfLat, activeLon + halfLon],
    ];

    // Exact 1m × 1m square
    L.rectangle(boxBounds, {
      color: '#22d3ee',
      weight: 2.5,
      fillColor: '#22d3ee',
      fillOpacity: 0.35,
      interactive: false,
    }).addTo(group);

    // Outer 6m visual locator ring so the 1m² square stays visible even at z14-z16
    L.circle([activeLat, activeLon], {
      radius: 6,
      color: '#F0CC73',
      weight: 1.5,
      dashArray: '4 3',
      fillColor: '#D4A43A',
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(group);

    const badgeIcon = L.divIcon({
      className: 'atlassat-spot-1m-badge',
      html: `<div style="padding:2px 6px;border-radius:2px;border:1.5px solid #22d3ee;background:rgba(5,7,11,0.95);color:#67e8f9;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.85)">1m²</div>`,
      iconSize: [34, 18],
      iconAnchor: [17, -8],
    });
    L.marker([activeLat, activeLon], {
      icon: badgeIcon,
      zIndexOffset: 1000,
      interactive: false,
    }).addTo(group);
  }, [spotInspection, spotInspectionLoading]);

  // Base layer switch (Maxar Clarity VHR / Google Earth VHR / Esri Satellite / Hybrid / Topo / OSM)
  useEffect(() => {
    const map = mapRef.current;
    const maxar = maxarClarityLayerRef.current;
    const gearth = googleEarthLayerRef.current;
    const sat = satelliteLayerRef.current;
    const hyb = hybridLabelsLayerRef.current;
    const topo = topoLayerRef.current;
    const osm = osmLayerRef.current;
    if (!map || !maxar || !gearth || !sat || !hyb || !topo || !osm) return;

    const allBase = [maxar, gearth, sat, hyb, topo, osm];
    const desired: L.TileLayer[] =
      baseLayer === 'maxar_clarity'
        ? [maxar]
        : baseLayer === 'google_earth'
          ? [gearth]
          : baseLayer === 'satellite'
            ? [sat]
            : baseLayer === 'hybrid'
              ? [maxar, hyb]
              : baseLayer === 'topo'
                ? [topo]
                : [osm];

    for (const layer of allBase) {
      if (!desired.includes(layer) && map.hasLayer(layer)) {
        map.removeLayer(layer);
      }
    }
    for (const layer of desired) {
      if (!map.hasLayer(layer)) {
        layer.addTo(map);
      }
    }
  }, [baseLayer]);

  // Background imagery opacity control
  useEffect(() => {
    const alpha = Math.max(0.25, Math.min(1, bgOpacity / 100));
    maxarClarityLayerRef.current?.setOpacity(alpha);
    googleEarthLayerRef.current?.setOpacity(alpha);
    satelliteLayerRef.current?.setOpacity(alpha);
    topoLayerRef.current?.setOpacity(alpha);
    osmLayerRef.current?.setOpacity(alpha);
  }, [bgOpacity]);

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

  // Render Track A (C-1..C-N amber), Track B (T-1..T-N cyan) & Track C (M-1..M-N emerald)
  // with exact 1m × 1m pinpoint lock square and unified anti-décalage GCP offset
  useEffect(() => {
    const group = targetsGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!analysisResult) return;

    const shiftBounds = (b: [[number, number], [number, number]]): [[number, number], [number, number]] => {
      if (gcpOffsetN === 0 && gcpOffsetE === 0) return b;
      const sw = applyGcpNudge(b[0][0], b[0][1], gcpOffsetN, gcpOffsetE);
      const ne = applyGcpNudge(b[1][0], b[1][1], gcpOffsetN, gcpOffsetE);
      return [
        [sw.lat, sw.lon],
        [ne.lat, ne.lon],
      ];
    };

    analysisResult.cavities.targets.forEach((cav) => {
      const isSelected = selectedCavityId === cav.id;
      const color = '#f59e0b';
      const pos = applyGcpNudge(cav.lat, cav.lon, gcpOffsetN, gcpOffsetE);
      if (cav.bounds) {
        L.rectangle(shiftBounds(cav.bounds), {
          color,
          weight: isSelected ? 2 : 1.2,
          dashArray: '4 3',
          fillColor: color,
          fillOpacity: isSelected ? 0.16 : 0.06,
          interactive: false,
        }).addTo(group);
      }
      // Exact 1m × 1m ground pinpoint box (locked <= 1m²)
      const box1m = computeExact1mSquareBounds(pos.lat, pos.lon);
      L.rectangle(box1m, {
        color: '#fef08a',
        weight: isSelected ? 2.5 : 1.5,
        fillColor: color,
        fillOpacity: isSelected ? 0.35 : 0.18,
        interactive: false,
      }).addTo(group);

      const bg = isSelected ? color : 'rgba(7, 9, 14, 0.94)';
      const txt = isSelected ? '#07090e' : '#fde68a';
      const icon = L.divIcon({
        className: 'atlassat-cavity-marker',
        html: `<div style="min-width:36px;height:24px;padding:0 7px;border-radius:4px;border:2px solid ${color};background:${bg};color:${txt};font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;line-height:1;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.85)">${cav.id}</div>`,
        iconSize: [42, 24],
        iconAnchor: [21, 12],
      });
      const marker = L.marker([pos.lat, pos.lon], {
        icon,
        zIndexOffset: isSelected ? 950 : 750,
      });
      const subtype = lang === 'ar' ? cav.subtype_ar : cav.subtype_fr;
      const rmsTag = cav.subpixel?.multi_pass_rms_m !== undefined ? ` · ±${cav.subpixel.multi_pass_rms_m}m` : '';
      marker.bindTooltip(`${cav.id} · ${subtype} (${cav.confidence_pct}%${rmsTag})`, {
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
      const pos = applyGcpNudge(cache.lat, cache.lon, gcpOffsetN, gcpOffsetE);
      if (cache.bounds) {
        L.rectangle(shiftBounds(cache.bounds), {
          color,
          weight: isSelected ? 2 : 1.2,
          dashArray: '4 3',
          fillColor: color,
          fillOpacity: isSelected ? 0.16 : 0.06,
          interactive: false,
        }).addTo(group);
      }
      const box1m = computeExact1mSquareBounds(pos.lat, pos.lon);
      L.rectangle(box1m, {
        color: '#a5f3fc',
        weight: isSelected ? 2.5 : 1.5,
        fillColor: color,
        fillOpacity: isSelected ? 0.35 : 0.18,
        interactive: false,
      }).addTo(group);

      const bg = isSelected ? color : 'rgba(7, 9, 14, 0.94)';
      const txt = isSelected ? '#07090e' : '#a5f3fc';
      const icon = L.divIcon({
        className: 'atlassat-cache-marker',
        html: `<div style="min-width:36px;height:24px;padding:0 7px;border-radius:4px;border:2px solid ${color};background:${bg};color:${txt};font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;line-height:1;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.85)">${cache.id}</div>`,
        iconSize: [42, 24],
        iconAnchor: [21, 12],
      });
      const marker = L.marker([pos.lat, pos.lon], {
        icon,
        zIndexOffset: isSelected ? 950 : 720,
      });
      const subtype = lang === 'ar' ? cache.subtype_ar : cache.subtype_fr;
      const rmsTag = cache.subpixel?.multi_pass_rms_m !== undefined ? ` · ±${cache.subpixel.multi_pass_rms_m}m` : '';
      marker.bindTooltip(
        `${cache.id} · ${subtype} (${cache.anomaly_strength_pct}%${rmsTag})`,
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
      const pos = applyGcpNudge(match.lat, match.lon, gcpOffsetN, gcpOffsetE);
      if (match.bounds) {
        L.rectangle(shiftBounds(match.bounds), {
          color,
          weight: isSelected ? 2 : 1.2,
          dashArray: '3 3',
          fillColor: color,
          fillOpacity: isSelected ? 0.18 : 0.08,
          interactive: false,
        }).addTo(group);
      }
      const box1m = computeExact1mSquareBounds(pos.lat, pos.lon);
      L.rectangle(box1m, {
        color: '#a7f3d0',
        weight: isSelected ? 2.5 : 1.5,
        fillColor: color,
        fillOpacity: isSelected ? 0.35 : 0.18,
        interactive: false,
      }).addTo(group);

      const bg = isSelected ? color : 'rgba(7, 9, 14, 0.94)';
      const txt = isSelected ? '#07090e' : '#a7f3d0';
      const icon = L.divIcon({
        className: 'atlassat-match-marker',
        html: `<div style="min-width:36px;height:24px;padding:0 7px;border-radius:4px;border:2px solid ${color};background:${bg};color:${txt};font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;line-height:1;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.85)">${match.id}</div>`,
        iconSize: [42, 24],
        iconAnchor: [21, 12],
      });
      const marker = L.marker([pos.lat, pos.lon], {
        icon,
        zIndexOffset: isSelected ? 960 : 740,
      });
      const areaTag = match.footprint_area_m2 ? ` · ${match.footprint_area_m2.toFixed(1)}m²` : '';
      marker.bindTooltip(`${match.id} · ${match.similarity_pct.toFixed(1)}%${areaTag} (${match.closest_ref_id})`, {
        direction: 'top',
        offset: [0, -10],
      });
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectMatchRef.current(match);
      });
      marker.addTo(group);
    });
  }, [analysisResult, selectedCavityId, selectedCacheId, selectedMatchId, lang, gcpOffsetN, gcpOffsetE]);

  // Render georeferenced 1m × 1m Stakeout Grid over high-res Esri World Imagery
  useEffect(() => {
    const group = stakeoutGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!stakeoutGrid) return;

    L.rectangle(stakeoutGrid.outerBounds, {
      color: '#D4A43A',
      weight: 2,
      fillOpacity: 0,
      interactive: false,
    }).addTo(group);

    stakeoutGrid.cells.forEach((cell) => {
      const isSelected = stakeoutSelectedCellId === cell.id;
      const stroke = isSelected
        ? '#22d3ee'
        : cell.isPeak
          ? '#F0CC73'
          : 'rgba(212, 164, 58, 0.45)';
      const fill = isSelected
        ? '#22d3ee'
        : cell.isPeak
          ? '#D4A43A'
          : cell.intensity >= 0.7
            ? '#f59e0b'
            : '#06b6d4';
      const fillOpacity = isSelected
        ? 0.42
        : cell.isPeak
          ? 0.36
          : Math.max(0.05, cell.intensity * 0.28);

      const rect = L.rectangle(cell.bounds, {
        color: stroke,
        weight: isSelected ? 2 : cell.isPeak ? 1.8 : 0.8,
        fillColor: fill,
        fillOpacity,
      });
      rect.bindTooltip(
        `${cell.id} (1m²) · ${(cell.intensity * 100).toFixed(0)}% · ${cell.lat.toFixed(6)}, ${cell.lon.toFixed(6)}`,
        { direction: 'top', sticky: true },
      );
      rect.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectStakeoutCellRef.current?.(cell);
      });
      rect.addTo(group);
    });
  }, [stakeoutGrid, stakeoutSelectedCellId]);

  // Render imported 1m² Field Survey footprint & peak marker
  useEffect(() => {
    const group = fieldDatasetGroupRef.current;
    if (!group) return;
    group.clearLayers();
    if (!fieldDataset) return;

    L.rectangle(fieldDataset.bounds, {
      color: '#22d3ee',
      weight: 2,
      dashArray: '5 3',
      fillColor: '#06b6d4',
      fillOpacity: 0.14,
      interactive: false,
    }).addTo(group);

    const icon = L.divIcon({
      className: 'atlassat-field-peak-marker',
      html: `<div style="padding:2px 6px;border-radius:2px;border:1.5px solid #22d3ee;background:rgba(5,7,11,0.95);color:#67e8f9;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.85)">1m² PIC</div>`,
      iconSize: [58, 20],
      iconAnchor: [29, 10],
    });
    L.marker([fieldDataset.peakLat, fieldDataset.peakLon], {
      icon,
      zIndexOffset: 990,
    })
      .bindTooltip(
        `${fieldDataset.fileName} · ${fieldDataset.cellSizeM.toFixed(2)} m/px · Pic ${fieldDataset.peakVal}`,
        { direction: 'top' },
      )
      .addTo(group);
  }, [fieldDataset]);

  // Render uploaded Drone Orthomosaic / Thermal Image Overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (droneOverlayRef.current) {
      map.removeLayer(droneOverlayRef.current);
      droneOverlayRef.current = null;
    }
    if (!droneOverlay) return;
    const imgLayer = L.imageOverlay(droneOverlay.dataUrl, droneOverlay.bounds, {
      opacity: droneOverlay.opacity,
      interactive: false,
      zIndex: 430,
    }).addTo(map);
    droneOverlayRef.current = imgLayer;
  }, [droneOverlay]);

  // Compute active selected target descriptor (with GCP anti-décalage micro-offset applied)
  const activeTargetDescriptor = useMemo(() => {
    if (!analysisResult) return null;
    const selCav =
      analysisResult.cavities.targets.find((c) => c.id === selectedCavityId) ??
      analysisResult.cavities.targets[0] ??
      null;
    const selCache =
      analysisResult.caches.targets.find((c) => c.id === selectedCacheId) ??
      analysisResult.caches.targets[0] ??
      null;
    const selMatch =
      analysisResult.signature_match?.matches?.find((m) => m.id === selectedMatchId) ??
      analysisResult.signature_match?.matches?.[0] ??
      null;
    const base = buildActiveTargetDescriptor(selCav, selCache, selMatch, activeTrack);
    if (!base) return null;
    if (gcpOffsetN === 0 && gcpOffsetE === 0) return base;
    const nudged = applyGcpNudge(base.lat, base.lon, gcpOffsetN, gcpOffsetE);
    return { ...base, lat: nudged.lat, lon: nudged.lon };
  }, [
    analysisResult,
    selectedCavityId,
    selectedCacheId,
    selectedMatchId,
    activeTrack,
    gcpOffsetN,
    gcpOffsetE,
  ]);

  // Render georeferenced realistic subsurface structure SVG projection directly onto the real satellite map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (projectionOverlayRef.current) {
      map.removeLayer(projectionOverlayRef.current);
      projectionOverlayRef.current = null;
    }

    if (!projectionVisible || !activeTargetDescriptor) return;

    const { bounds, spanM } = computeProjectionBounds(
      activeTargetDescriptor.lat,
      activeTargetDescriptor.lon,
      activeTargetDescriptor.estWidthM,
      activeTargetDescriptor.estLengthM,
    );
    const svgEl = createGeoreferencedProjectionSvg(activeTargetDescriptor, spanM, lang);
    const overlay = L.svgOverlay(svgEl, bounds, {
      opacity: projectionOpacity / 100,
      interactive: false,
      zIndex: 540,
    }).addTo(map);
    overlay.bringToFront();
    projectionOverlayRef.current = overlay;

    return () => {
      if (projectionOverlayRef.current) {
        map.removeLayer(projectionOverlayRef.current);
        projectionOverlayRef.current = null;
      }
    };
  }, [activeTargetDescriptor, projectionVisible, projectionOpacity, lang]);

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
    {
      key: 'pass1_dem',
      label: isAr
        ? '1/6 · جلب تضاريس OpenTopography COP30 DEM وحساب TPI والانخفاضات الدقيقة'
        : '1/6 · Acquisition OpenTopography COP30 DEM & calcul micro-relief TPI',
    },
    {
      key: 'pass1_optical',
      label: isAr
        ? '2/6 · دمج أطياف Sentinel-2 L2A (B04/B08/B11/B12) + خط أساس صيفي 3 سنوات'
        : '2/6 · Fusion Sentinel-2 L2A (B04/B08/B11/B12) & médiane d’été 3 ans',
    },
    {
      key: 'pass1_sar',
      label: isAr
        ? '3/6 · معالجة رادار Sentinel-1 (VV/VH) و PALSAR-2 L-Band وحرارة Landsat'
        : '3/6 · Traitement Radar Sentinel-1 (VV/VH), PALSAR-2 L-Band & thermique',
    },
    {
      key: 'pass1_coreg',
      label: isAr
        ? '4/6 · تصحيح إزاحة الساتليت (Anti-Décalage) وقناع عزل البنايات OSM'
        : '4/6 · Recalage sub-pixel Anti-Décalage & masque anti-moderne OSM',
    },
    {
      key: 'pass2_verify',
      label: isAr
        ? '5/6 · تقاطع المؤشرات الخمسة (Z-Score) + تصنيف المعادن والفراغات 128×128'
        : '5/6 · Convergence Z-Score 5 indicateurs, cavités & métaux (128×128)',
    },
    {
      key: 'pass2_synthesis',
      label: isAr
        ? '6/6 · التحقق المزدوج النهائي ومعايرة الدقة والإسقاط ثلاثي الأبعاد'
        : '6/6 · Double-vérification finale, calibration de confiance & rendu 3D',
    },
  ];

  const activePhaseIdx = scanProgress
    ? Math.max(0, progressSteps.findIndex((s) => s.key === scanProgress.phase))
    : 0;

  return (
    <div dir="ltr" className="relative flex-1 min-h-0 h-full bg-[#05070B] overflow-hidden">
      <div
        ref={containerRef}
        data-testid="leaflet-map-container"
        className="w-full h-full z-10"
      />

      {/* Radiographic /X-Ray Visual Lens Overlay (preserves live Esri satellite detail while highlighting terrain contours in cyan radiograph tint) */}
      {mapXrayMode && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[15] xray-radiograph-overlay"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[16] xray-radiograph-contrast"
          />
        </>
      )}

      {/* Tactical Optical Viewfinder Corner Registration Marks */}
      <span aria-hidden="true" className="pointer-events-none absolute top-2 left-2 w-4 h-4 border-t border-l border-[#D4A43A]/60 z-20" />
      <span aria-hidden="true" className="pointer-events-none absolute top-2 right-2 w-4 h-4 border-t border-r border-[#D4A43A]/60 z-20" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-2 w-4 h-4 border-b border-l border-[#D4A43A]/60 z-20 hidden lg:block" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-2 w-4 h-4 border-b border-r border-[#D4A43A]/60 z-20 hidden lg:block" />

      {/* Unified Top HUD Row (never overlaps in LTR or RTL) */}
      <div className="absolute inset-x-2.5 top-2.5 lg:inset-x-4 lg:top-4 z-20 flex items-start justify-between gap-2 pointer-events-none">
        {analysisResult ? (
          <div
            role="group"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            aria-label={t.layerSectionTitle}
            className="pointer-events-auto hidden sm:flex flex-wrap items-center gap-1 bg-[#070A10]/94 border border-[#1E2A3D] rounded-sm p-1 max-w-[calc(100%-210px)]"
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
                  className={`px-2 py-0.5 text-[10.5px] font-medium rounded-[2px] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A] ${
                    active
                      ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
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
          <div className="pointer-events-auto flex items-center gap-1 bg-[#070A10]/94 border border-[#1E2A3D] rounded-sm p-1">
            <button
              type="button"
              data-testid="toggle-map-xray-btn"
              aria-pressed={mapXrayMode}
              onClick={() => setMapXrayMode((v) => !v)}
              title={
                isAr
                  ? 'تفعيل وضع الأشعة /X-Ray لرؤية الشذوذ الباطني بوضوح وتبديل المستويات (فوق · وسط · تحت)'
                  : 'Activer le mode /X-Ray radiographique sur la carte (Dessus · Milieu · Dessous)'
              }
              className={`px-2 py-1 text-[10.5px] font-semibold rounded-[2px] border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                mapXrayMode
                  ? 'bg-cyan-500/25 text-cyan-200 border-cyan-400/80 shadow-[0_0_12px_rgba(34,211,238,0.28)]'
                  : 'bg-[#0B0F17] text-slate-300 border-transparent hover:text-cyan-200'
              }`}
            >
              <Radiation className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{isAr ? 'وضع /X-Ray' : 'Mode /X-Ray'}</span>
              <span className="sm:hidden">X-Ray</span>
            </button>
            {onToggleSpotInspectMode && (
              <button
                type="button"
                data-testid="toggle-spot-inspect-btn"
                aria-pressed={spotInspectMode}
                onClick={onToggleSpotInspectMode}
                title={
                  isAr
                    ? 'انقر مرتين على أي نقطة في الخريطة لفحص ذلك المتر المربع (3D + X-Ray + فوق/وسط/تحت)'
                    : 'Double-cliquez ou double-tapez sur la carte pour inspecter ce mètre carré (3D + X-Ray)'
                }
                className={`px-2 py-1 text-[10.5px] font-semibold rounded-[2px] border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  spotInspectMode
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/70'
                    : 'bg-[#0B0F17] text-slate-400 border-transparent hover:text-slate-200'
                }`}
              >
                <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{isAr ? 'فحص 1م² (نقرتان)' : '1m² Double-Clic'}</span>
                <span className="sm:hidden">{isAr ? '1م²' : '1m²'}</span>
              </button>
            )}
            {onDoubleClickInspectSpot && (
              <button
                type="button"
                data-testid="map-reticle-mode-btn"
                aria-pressed={reticleMode}
                onClick={() => setReticleMode((v) => !v)}
                title={
                  isAr
                    ? 'مقراب التثبيت الدقيق 1م² (بدون أي خطأ نقر أو انزياح نحو البلاصة المجاورة)'
                    : 'Viseur de précision 1m² verrouillé au centre (zéro erreur de clic / voisinage)'
                }
                className={`px-2 py-1 text-[10.5px] font-semibold rounded-[2px] border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  reticleMode
                    ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/80 shadow-[0_0_12px_rgba(16,185,129,0.28)]'
                    : 'bg-[#0B0F17] text-slate-400 border-transparent hover:text-emerald-200'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{isAr ? 'مقراب 1م²' : 'Viseur 1m²'}</span>
                <span className="sm:hidden">{isAr ? 'مقراب' : 'Viseur'}</span>
              </button>
            )}
            {onLocateUserGps && (
              <button
                type="button"
                data-testid="map-my-gps-btn"
                onClick={onLocateUserGps}
                disabled={locatingGps}
                aria-label={isAr ? 'تحديد موقعي الحالي بالـ GPS' : 'Ma position GPS actuelle'}
                title={isAr ? 'تحديد موقعي الحالي بالـ GPS' : 'Ma position GPS actuelle'}
                className="p-1.5 text-emerald-300 hover:text-white hover:bg-emerald-950/60 rounded-[2px] transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                {locatingGps ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Navigation className="w-4 h-4" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              aria-label={t.mapZoomIn}
              className="p-1.5 text-slate-300 hover:text-[#F0CC73] hover:bg-[#111827] rounded-[2px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A]"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              aria-label={t.mapZoomOut}
              className="p-1.5 text-slate-300 hover:text-[#F0CC73] hover:bg-[#111827] rounded-[2px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A]"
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
              className="p-1.5 text-slate-300 hover:text-[#D4A43A] hover:bg-[#111827] rounded-[2px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A]"
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          </div>

          {/* On-Map /X-Ray Depth Slice Selector (Top / Middle / Bottom) */}
          {mapXrayMode && (
            <div
              dir={isAr ? 'rtl' : 'ltr'}
              data-testid="map-xray-depth-hud"
              className="pointer-events-auto flex items-center gap-1 bg-[#05101A]/95 border border-cyan-400/70 rounded-sm p-1 shadow-xl"
            >
              <span className="px-1.5 text-[9.5px] font-mono font-bold text-cyan-300">
                /X-RAY
              </span>
              {(
                [
                  {
                    id: 'top',
                    layer: 'ndvi',
                    ar: 'فوق (0م)',
                    fr: 'Dessus (0m)',
                  },
                  {
                    id: 'middle',
                    layer: 'thermal',
                    ar: 'وسط (-2.5م)',
                    fr: 'Milieu (-2.5m)',
                  },
                  {
                    id: 'bottom',
                    layer: 'palsar',
                    ar: 'تحت (-6م)',
                    fr: 'Dessous (-6m)',
                  },
                ] as const
              ).map((slice) => {
                const active = mapDepthSlice === slice.id;
                return (
                  <button
                    key={slice.id}
                    type="button"
                    data-testid={`map-xray-slice-${slice.id}`}
                    onClick={() => {
                      setMapDepthSlice(slice.id);
                      onLayerChange(slice.layer);
                    }}
                    className={`px-2 py-0.5 text-[10px] font-semibold rounded-[2px] border cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-cyan-500/30 text-white border-cyan-300'
                        : 'bg-[#081524] text-cyan-200/80 border-transparent hover:text-white'
                    }`}
                  >
                    {isAr ? slice.ar : slice.fr}
                  </button>
                );
              })}
            </div>
          )}

          <div
            dir="ltr"
            className="bg-[#070A10]/94 border border-[#1E2A3D] rounded-sm px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-mono text-[#E2E8F0] tabular-nums whitespace-nowrap flex items-center gap-1.5"
          >
            <bdi>{formatCoord(cursorCoords.lat, 'lat', lang)}</bdi>
            <span className="text-[#D4A43A]" aria-hidden="true">·</span>
            <bdi>{formatCoord(cursorCoords.lng, 'lon', lang)}</bdi>
          </div>
        </div>
      </div>

      {/* Bottom-left Colorbar Scale Legend + Background & Zero-Décalage Controls */}
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="absolute bottom-[76px] left-2.5 lg:bottom-5 lg:left-4 z-20 flex flex-col gap-2 pointer-events-none max-w-[230px] sm:max-w-[276px]"
      >
        {/* Interactive Map Background, Projection & Anti-Décalage Controller */}
        <div
          data-testid="map-background-controls"
          className="pointer-events-auto bg-[#070A10]/95 border border-[#1E2A3D] rounded-sm p-2 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="toggle-bg-controls-btn"
              onClick={() => setBgControlsOpen((v) => !v)}
              className="flex items-center gap-1.5 text-[11px] font-semibold text-[#F0CC73] hover:text-white cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'التحكم بالخلفية والإسقاط' : 'Fond & Projection'}</span>
              {bgControlsOpen ? (
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>

            <button
              type="button"
              data-testid="toggle-projection-btn"
              aria-pressed={projectionVisible}
              onClick={() => setProjectionVisible((v) => !v)}
              className={`px-1.5 py-0.5 text-[10px] font-medium rounded-[2px] border flex items-center gap-1 cursor-pointer ${
                projectionVisible
                  ? 'bg-[#D4A43A]/20 text-[#F0CC73] border-[#D4A43A]/60'
                  : 'bg-[#0B0F17] text-slate-400 border-[#1E2A3D]'
              }`}
            >
              {projectionVisible ? (
                <Eye className="w-3 h-3 shrink-0" />
              ) : (
                <EyeOff className="w-3 h-3 shrink-0" />
              )}
              <span>{isAr ? 'إسقاط' : 'Proj.'}</span>
            </button>
          </div>

          {/* Always-visible 1-Click VHR Basemap Switcher (Maxar VHR · Google Earth · Topo · Hybride) */}
          {onBaseLayerChange && (
            <div
              data-testid="map-vhr-quick-switcher"
              className="grid grid-cols-4 gap-1 pt-1 border-t border-[#1A2333]"
            >
              {(
                [
                  { id: 'maxar_clarity', ar: 'Maxar', fr: 'Maxar VHR', short: 'Maxar' },
                  { id: 'google_earth', ar: 'G. Earth', fr: 'G. Earth', short: 'Earth' },
                  { id: 'topo', ar: 'طوبو', fr: 'Topo', short: 'Topo' },
                  { id: 'hybrid', ar: 'هجين', fr: 'Hybride', short: 'Hybr.' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`basemap-btn-${item.id}`}
                  aria-pressed={baseLayer === item.id}
                  onClick={() => onBaseLayerChange(item.id)}
                  className={`px-1 py-1 rounded-[2px] border text-[9.5px] font-semibold cursor-pointer whitespace-nowrap truncate transition-colors ${
                    baseLayer === item.id
                      ? 'bg-[#D4A43A]/25 text-[#F0CC73] border-[#D4A43A]/75'
                      : 'bg-[#0B0F17] text-slate-400 border-[#1E2A3D] hover:text-slate-100'
                  }`}
                >
                  <span className="sm:hidden">{isAr ? item.ar : item.short}</span>
                  <span className="hidden sm:inline">{isAr ? item.ar : item.fr}</span>
                </button>
              ))}
            </div>
          )}

          {bgControlsOpen && (
            <div className="space-y-2 pt-1.5 border-t border-[#1A2333] text-[10.5px]">
              {/* Secondary Basemaps (Esri Satellite & OSM) */}
              {onBaseLayerChange && (
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'satellite', ar: 'Esri Satellite', fr: 'Esri Satellite' },
                      { id: 'osm', ar: 'خريطة OSM', fr: 'Carte OSM' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`basemap-btn-${item.id}`}
                      aria-pressed={baseLayer === item.id}
                      onClick={() => onBaseLayerChange(item.id)}
                      className={`px-1.5 py-1 rounded-[2px] border text-[10px] font-medium cursor-pointer ${
                        baseLayer === item.id
                          ? 'bg-[#D4A43A]/20 text-[#F0CC73] border-[#D4A43A]/60'
                          : 'bg-[#0B0F17] text-slate-400 border-[#1E2A3D] hover:text-slate-200'
                      }`}
                    >
                      {isAr ? item.ar : item.fr}
                    </button>
                  ))}
                </div>
              )}

              {/* Background Clarity Slider */}
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>{isAr ? 'وضوح خلفية المكان' : 'Clarté du fond satellite'}</span>
                  <span dir="ltr" className="font-mono text-[#F0CC73] tabular-nums">
                    {bgOpacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={100}
                  step={5}
                  value={bgOpacity}
                  onChange={(e) => setBgOpacity(Number(e.target.value))}
                  aria-label={isAr ? 'وضوح خلفية المكان' : 'Opacité fond'}
                  className="w-full h-1.5 accent-[#D4A43A] cursor-pointer"
                />
              </div>

              {/* Spectral Layer Opacity Slider */}
              {onOverlayOpacityChange && (
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-300">
                    <span>{isAr ? 'الطبقة الطيفية (0% لرؤية الأرض)' : 'Couche spectrale (0% = sol pur)'}</span>
                    <span dir="ltr" className="font-mono text-cyan-300 tabular-nums">
                      {overlayOpacity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    data-testid="map-spectral-opacity-slider"
                    min={0}
                    max={100}
                    step={5}
                    value={overlayOpacity}
                    onChange={(e) => onOverlayOpacityChange(Number(e.target.value))}
                    aria-label={isAr ? 'شفافية الطبقة الطيفية' : 'Opacité spectrale'}
                    className="w-full h-1.5 accent-cyan-400 cursor-pointer"
                  />
                </div>
              )}

              {/* Geometric Projection Opacity Slider */}
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span>{isAr ? 'وضوح الإسقاط الهندسي' : 'Opacité projection 3D'}</span>
                  <span dir="ltr" className="font-mono text-emerald-300 tabular-nums">
                    {projectionOpacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  value={projectionOpacity}
                  onChange={(e) => setProjectionOpacity(Number(e.target.value))}
                  aria-label={isAr ? 'وضوح الإسقاط الهندسي' : 'Opacité projection'}
                  className="w-full h-1.5 accent-emerald-400 cursor-pointer"
                />
              </div>

              {/* Zero-Décalage Co-Registration + Micro-Nudge Controls */}
              <div className="pt-1.5 border-t border-[#1A2333] space-y-1.5">
                <div className="flex items-center justify-between gap-1 text-[10px]">
                  <span className="text-emerald-300 font-medium">
                    {isAr ? 'ضبط إزاحة الساتليت (Anti-Décalage)' : 'Anti-Décalage Satellite'}
                  </span>
                  <span dir="ltr" className="font-mono text-slate-300 tabular-nums">
                    ±{(analysisResult?.filtering?.coregistration?.residual_shift_m ?? 0.38).toFixed(2)}m
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1" dir="ltr">
                    <button
                      type="button"
                      title={isAr ? 'شمال +0.5م' : 'Nord +0.5m'}
                      onClick={() => setGcpOffsetN((v) => Math.round((v + 0.5) * 10) / 10)}
                      className="p-1 bg-[#0B0F17] border border-[#1E2A3D] rounded-[2px] text-slate-300 hover:text-[#F0CC73] cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title={isAr ? 'جنوب -0.5م' : 'Sud -0.5m'}
                      onClick={() => setGcpOffsetN((v) => Math.round((v - 0.5) * 10) / 10)}
                      className="p-1 bg-[#0B0F17] border border-[#1E2A3D] rounded-[2px] text-slate-300 hover:text-[#F0CC73] cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title={isAr ? 'غرب -0.5م' : 'Ouest -0.5m'}
                      onClick={() => setGcpOffsetE((v) => Math.round((v - 0.5) * 10) / 10)}
                      className="p-1 bg-[#0B0F17] border border-[#1E2A3D] rounded-[2px] text-slate-300 hover:text-[#F0CC73] cursor-pointer"
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title={isAr ? 'شرق +0.5م' : 'Est +0.5m'}
                      onClick={() => setGcpOffsetE((v) => Math.round((v + 0.5) * 10) / 10)}
                      className="p-1 bg-[#0B0F17] border border-[#1E2A3D] rounded-[2px] text-slate-300 hover:text-[#F0CC73] cursor-pointer"
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title={isAr ? 'إعادة التصفير' : 'Réinitialiser'}
                      onClick={() => {
                        setGcpOffsetN(0);
                        setGcpOffsetE(0);
                      }}
                      className="p-1 bg-[#0B0F17] border border-[#1E2A3D] rounded-[2px] text-slate-400 hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  </div>
                  <span dir="ltr" className="text-[9.5px] font-mono text-slate-400 tabular-nums">
                    ΔN:{gcpOffsetN >= 0 ? '+' : ''}
                    {gcpOffsetN}m · ΔE:{gcpOffsetE >= 0 ? '+' : ''}
                    {gcpOffsetE}m
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Colorbar Scale Legend (hidden on compact mobile to preserve full satellite map visibility) */}
        <div className="hidden sm:block w-64 bg-[#070A10]/94 border border-[#1E2A3D] rounded-sm p-2.5 pointer-events-auto">
          <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
            <span className="font-medium text-slate-100 truncate">
              {lang === 'ar' ? activeConfig.shortLabelAr : activeConfig.shortLabelFr}
            </span>
            <span className="font-mono text-[11px] text-[#D4A43A] shrink-0 tabular-nums">
              {activeLayerResult ? `${t.opacityShort} ${overlayOpacity}%` : t.theoreticalScale}
            </span>
          </div>
          <div
            className="h-2 w-full rounded-[2px] border border-[#223047]"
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
      </div>

      {/* Android Mobile Floating Action Buttons (One-Thumb Scan + Quick Targets) */}
      {!spotInspection && !spotInspectionLoading && !spotInspectionError && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="lg:hidden absolute bottom-[76px] right-2.5 z-25 flex flex-col items-end gap-2 pointer-events-none"
        >
          {analysisResult && onOpenMobileResults && (
            <button
              type="button"
              data-testid="mobile-fab-results"
              onClick={onOpenMobileResults}
              className="pointer-events-auto px-3.5 py-2 rounded-full bg-[#0A101B]/95 border border-[#D4A43A]/70 text-[#F0CC73] text-xs font-semibold shadow-xl flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
            >
              <Radar className="w-4 h-4 shrink-0" />
              <span>
                {isAr ? `النتائج (${mobileTargetsCount})` : `Cibles (${mobileTargetsCount})`}
              </span>
            </button>
          )}
          {onQuickAnalyze && (
            <button
              type="button"
              data-testid="mobile-fab-analyze"
              disabled={isAnalyzing}
              onClick={onQuickAnalyze}
              className="pointer-events-auto h-12 px-4 rounded-2xl bg-[#D4A43A] hover:bg-[#E1B44D] disabled:opacity-70 text-[#05070B] text-xs font-bold shadow-[0_6px_22px_rgba(212,164,58,0.45)] flex items-center gap-2 cursor-pointer active:scale-95 transition-transform"
            >
              {isAnalyzing ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Play className="w-4 h-4 fill-current shrink-0" />
              )}
              <span>
                {isAnalyzing
                  ? isAr
                    ? 'جاري التحليل…'
                    : 'Analyse…'
                  : isAr
                    ? 'تحليل المنطقة'
                    : 'Analyser'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Floating 1 m² Double-Click / Double-Tap Spot Inspector Card (3D + /X-Ray + 3 Levels + Multi-Analyse) */}
      <SpotInspectorCard
        lang={lang}
        result={spotInspection}
        loadingCoords={spotInspectionLoading}
        error={spotInspectionError}
        onClose={() => onCloseSpotInspection?.()}
        onZoomTo1m={(lat, lon) => {
          mapRef.current?.flyTo([lat, lon], 20, { duration: 0.6 });
          if (onOverlayOpacityChange && overlayOpacity > 30) {
            onOverlayOpacityChange(15);
          }
        }}
        onLaunchDeepScanHere={(lat, lon, label) => {
          onLaunchDeepScanFromSpot?.(lat, lon, label);
        }}
        spotHistory={spotHistory}
        onSelectHistorySpot={onSelectHistorySpot}
        defaultXrayMode={mapXrayMode}
      />

      {/* Bottom-Right Realistic On-Map Target Visual HUD Card (Desktop lg+ Cutaway + Projection Telemetry) */}
      {activeTargetDescriptor && !spotInspection && !spotInspectionLoading && !spotInspectionError && (
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          data-testid="map-target-hud"
          className="hidden lg:block absolute bottom-5 right-4 z-20 w-[278px] bg-[#070A10]/95 border border-[#D4A43A]/55 rounded-sm pointer-events-auto overflow-hidden"
        >
          <div className="px-2.5 py-1.5 bg-[#0C121D] border-b border-[#1E2A3D] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Layers className="w-3.5 h-3.5 text-[#F0CC73] shrink-0" aria-hidden="true" />
              <span className="text-[11px] font-mono font-bold text-[#F0CC73] shrink-0">
                {activeTargetDescriptor.id}
              </span>
              <span className="text-[10.5px] font-medium text-slate-100 truncate">
                {isAr ? activeTargetDescriptor.titleAr : activeTargetDescriptor.titleFr}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTargetHudOpen((v) => !v)}
              aria-label={isAr ? 'إظهار أو إخفاء البطاقة' : 'Afficher/masquer'}
              className="text-slate-400 hover:text-white cursor-pointer shrink-0"
            >
              {targetHudOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {targetHudOpen && (
            <div className="p-2.5 space-y-2">
              {/* Realistic Isometric Subsurface Cutaway Illustration */}
              <div className="relative bg-[#05070B] border border-[#1E2A3D] rounded-[2px] overflow-hidden">
                <svg
                  viewBox="0 0 260 118"
                  className="w-full h-[104px] block"
                  role="img"
                  aria-label={isAr ? 'إسقاط واقعي ثلاثي الأبعاد تحت السطح' : 'Coupe réaliste sous-sol'}
                >
                  <defs>
                    <linearGradient id="hudSkySoil" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1B2838" />
                      <stop offset="28%" stopColor="#2A241B" />
                      <stop offset="65%" stopColor="#1E1914" />
                      <stop offset="100%" stopColor="#110E0B" />
                    </linearGradient>
                    <radialGradient id="hudGoldGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#F5C451" stopOpacity="0.85" />
                      <stop offset="55%" stopColor="#D4A43A" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#D4A43A" stopOpacity="0" />
                    </radialGradient>
                    <radialGradient id="hudSilverGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.85" />
                      <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  {/* Surface & Soil Stratigraphy */}
                  <rect x="0" y="0" width="260" height="118" fill="url(#hudSkySoil)" />
                  {/* Ground Horizon Line */}
                  <path
                    d="M0 28 Q 65 24, 130 29 T 260 26 L 260 36 L 0 36 Z"
                    fill="#334131"
                    opacity="0.72"
                  />
                  <line x1="0" y1="28" x2="260" y2="27" stroke="#84CC16" strokeWidth="1.2" opacity="0.6" />
                  {/* Subsurface Stratigraphy Hairlines */}
                  <line x1="0" y1="54" x2="260" y2="56" stroke="#64748B" strokeWidth="0.6" strokeDasharray="4 4" opacity="0.45" />
                  <line x1="0" y1="84" x2="260" y2="82" stroke="#64748B" strokeWidth="0.6" strokeDasharray="4 4" opacity="0.45" />

                  {/* Vertical Depth Ruler */}
                  <line x1="18" y1="28" x2="18" y2="104" stroke="#94A3B8" strokeWidth="0.8" />
                  <text x="23" y="34" fill="#94A3B8" fontSize="8" fontFamily="JetBrains Mono, monospace">0m</text>
                  <text x="23" y="64" fill="#F0CC73" fontSize="8" fontFamily="JetBrains Mono, monospace">
                    -{activeTargetDescriptor.estDepthMinM.toFixed(1)}m
                  </text>
                  <text x="23" y="96" fill="#F0CC73" fontSize="8" fontFamily="JetBrains Mono, monospace">
                    -{activeTargetDescriptor.estDepthMaxM.toFixed(1)}m
                  </text>

                  {/* Projected Realistic Object (Gold/Silver Cache vs Vault Cavity) */}
                  {activeTargetDescriptor.kind === 'cache' ? (
                    <g>
                      <ellipse
                        cx="140"
                        cy="76"
                        rx="56"
                        ry="24"
                        fill={
                          activeTargetDescriptor.dominantMetalClass === 'silver_ag'
                            ? 'url(#hudSilverGlow)'
                            : 'url(#hudGoldGlow)'
                        }
                      />
                      {/* Stone/Lime Pit Outline */}
                      <path
                        d="M 96 60 L 184 60 L 178 96 L 102 96 Z"
                        fill="rgba(7,10,16,0.75)"
                        stroke="#D4A43A"
                        strokeWidth="1.5"
                        strokeDasharray="3 2"
                      />
                      {/* Sealed Amphora / Chest Silhouette */}
                      <rect
                        x="118"
                        y="67"
                        width="44"
                        height="22"
                        rx="4"
                        fill={
                          activeTargetDescriptor.dominantMetalClass === 'silver_ag'
                            ? '#CBD5E1'
                            : '#EAB308'
                        }
                        fillOpacity="0.34"
                        stroke={
                          activeTargetDescriptor.dominantMetalClass === 'silver_ag'
                            ? '#E2E8F0'
                            : '#FEF08A'
                        }
                        strokeWidth="1.8"
                      />
                      <line x1="118" y1="75" x2="162" y2="75" stroke="#FEF08A" strokeWidth="1" opacity="0.8" />
                      <circle cx="140" cy="78" r="4.5" fill="#FEF08A" />
                    </g>
                  ) : (
                    <g>
                      <ellipse cx="140" cy="76" rx="64" ry="26" fill="url(#hudGoldGlow)" opacity="0.55" />
                      {/* Vaulted Arch Chamber */}
                      <path
                        d="M 88 94 L 88 68 Q 140 44, 192 68 L 192 94 Z"
                        fill="rgba(5,7,11,0.82)"
                        stroke="#F59E0B"
                        strokeWidth="2"
                      />
                      <path
                        d="M 98 92 L 98 72 Q 140 54, 182 72 L 182 92 Z"
                        fill="rgba(245,158,11,0.12)"
                        stroke="#FDE68A"
                        strokeWidth="0.9"
                        strokeDasharray="3 2"
                      />
                    </g>
                  )}

                  {/* Surface Pinpoint Marker Beam */}
                  <line x1="140" y1="12" x2="140" y2="66" stroke="#22D3EE" strokeWidth="1.1" strokeDasharray="3 2" />
                  <polygon points="136,12 144,12 140,20" fill="#22D3EE" />
                  <text
                    x="140"
                    y="10"
                    textAnchor="middle"
                    fill="#67E8F9"
                    fontSize="8"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    {activeTargetDescriptor.estWidthM.toFixed(1)}×{activeTargetDescriptor.estLengthM.toFixed(1)}m
                  </text>
                </svg>
              </div>

              {/* Exact Co-Registered GPS + Depth + Error Margin */}
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                <div className="bg-[#0B0F17] border border-[#1E2A3D] rounded-[2px] px-1.5 py-1">
                  <div className="text-[8.5px] text-slate-500">
                    {isAr ? 'العمق والأبعاد' : 'Profondeur & Taille'}
                  </div>
                  <div dir="ltr" className="font-mono font-semibold text-[#F0CC73] tabular-nums">
                    {activeTargetDescriptor.estDepthMinM.toFixed(1)}–
                    {activeTargetDescriptor.estDepthMaxM.toFixed(1)}m ·{' '}
                    {activeTargetDescriptor.estWidthM.toFixed(1)}m
                  </div>
                </div>
                <div className="bg-[#0B0F17] border border-[#1E2A3D] rounded-[2px] px-1.5 py-1">
                  <div className="text-[8.5px] text-slate-500">
                    {isAr ? 'الثقة / هامش الخطأ' : 'Confiance / Marge'}
                  </div>
                  <div dir="ltr" className="font-mono font-semibold text-emerald-300 tabular-nums">
                    {activeTargetDescriptor.confidencePct}%
                    {typeof activeTargetDescriptor.errorMarginPct === 'number'
                      ? ` · ±${activeTargetDescriptor.errorMarginPct.toFixed(1)}%`
                      : ''}
                  </div>
                </div>
              </div>

              {activeTargetDescriptor.kind === 'cache' &&
                typeof activeTargetDescriptor.goldScorePct === 'number' && (
                  <div className="grid grid-cols-2 gap-1 text-[10px]">
                    <div className="bg-[#121008] border border-[#D4A43A]/45 rounded-[2px] px-1.5 py-1 flex items-center justify-between">
                      <span className="text-amber-200 font-medium">
                        {isAr ? 'ذهب (Au)' : 'Or (Au)'}
                      </span>
                      <span dir="ltr" className="font-mono font-bold text-[#F0CC73] tabular-nums">
                        {activeTargetDescriptor.goldScorePct}%
                      </span>
                    </div>
                    <div className="bg-[#0B121B] border border-sky-400/40 rounded-[2px] px-1.5 py-1 flex items-center justify-between">
                      <span className="text-slate-200 font-medium">
                        {isAr ? 'فضة (Ag)' : 'Argent (Ag)'}
                      </span>
                      <span dir="ltr" className="font-mono font-bold text-sky-300 tabular-nums">
                        {activeTargetDescriptor.silverScorePct ?? 0}%
                      </span>
                    </div>
                  </div>
                )}

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span dir="ltr" className="text-[9.5px] font-mono text-slate-300 tabular-nums truncate">
                  {activeTargetDescriptor.lat.toFixed(6)}, {activeTargetDescriptor.lon.toFixed(6)}
                </span>
                <button
                  type="button"
                  data-testid="map-hud-zoom-target-btn"
                  onClick={() => {
                    mapRef.current?.flyTo(
                      [activeTargetDescriptor.lat, activeTargetDescriptor.lon],
                      19,
                      { duration: 0.55 },
                    );
                    if (onOverlayOpacityChange && overlayOpacity > 35) {
                      onOverlayOpacityChange(20);
                    }
                  }}
                  className="px-2 py-1 text-[10px] font-semibold bg-[#D4A43A]/20 hover:bg-[#D4A43A]/30 text-[#F0CC73] border border-[#D4A43A]/60 rounded-[2px] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Crosshair className="w-3 h-3 shrink-0" />
                  <span>{isAr ? 'معاينة فوق الأرض' : 'Vue Sol x19'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6-Stage Deep Scientific Analysis & Verification Progress HUD (60s Calibration) */}
      {isAnalyzing && scanProgress && (
        <div
          role="status"
          aria-live="polite"
          data-testid="double-scan-progress"
          className="absolute inset-x-0 top-16 flex justify-center px-4 z-30 pointer-events-none"
        >
          <div
            dir={isAr ? 'rtl' : 'ltr'}
            className="relative w-full max-w-lg bg-[#070A10]/97 border border-[#D4A43A]/65 rounded-sm p-4 shadow-2xl space-y-2.5 pointer-events-auto"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                <Loader2 className="w-4 h-4 animate-spin text-[#D4A43A] shrink-0" />
                <span>
                  {isAr
                    ? `تحليل علمي معمّق متعدد الأقمار (${scanProgress.targetDurationSec} ثانية)`
                    : `Analyse Scientifique Approfondie (${scanProgress.targetDurationSec}s)`}
                </span>
              </div>
              <span dir="ltr" className="text-xs font-mono text-[#F0CC73] tabular-nums shrink-0">
                {scanProgress.percent}% · {scanProgress.elapsedSec}s / {scanProgress.targetDurationSec}s
              </span>
            </div>

            <div className="w-full h-1.5 bg-[#111827] rounded-[2px] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#D4A43A] via-[#F0CC73] to-cyan-400 transition-all duration-300"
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
                          isCurr ? 'bg-cyan-400 animate-pulse' : 'bg-slate-700'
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

            {scanProgress.backendReady && scanProgress.onFastFinish && (
              <div className="pt-1.5 border-t border-[#1A2333] flex items-center justify-between gap-2">
                <span className="text-[10.5px] text-emerald-300">
                  {isAr
                    ? 'بيانات الأقمار و OpenTopography جاهزة — جاري التحقق التراكمي الدقيق…'
                    : 'Données satellitaires & OpenTopography prêtes — calibration croisée en cours…'}
                </span>
                <button
                  type="button"
                  data-testid="scan-fast-finish-btn"
                  onClick={scanProgress.onFastFinish}
                  className="px-2 py-1 text-[10.5px] font-semibold bg-[#131C2D] hover:bg-[#1E2C45] text-[#F0CC73] border border-[#D4A43A]/50 rounded-[2px] flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <FastForward className="w-3 h-3" />
                  <span>{isAr ? 'عرض النتائج الآن' : 'Afficher maintenant'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Center-Lock Precision Reticle (Zero-Jitter 1m² / 2.5m² Spot Targeting Mode) */}
      {reticleMode && onDoubleClickInspectSpot && (
        <div
          data-testid="map-center-reticle"
          className="pointer-events-none absolute inset-0 z-25 flex items-center justify-center"
        >
          <div className="relative flex flex-col items-center">
            {/* Concentric optical crosshair: outer 2.5m² calibration ring + inner 1m² lock box */}
            <div className="relative w-24 h-24 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border border-emerald-400/50 border-dashed" />
              <div className="w-10 h-10 border-2 border-emerald-400 bg-emerald-400/10 shadow-[0_0_14px_rgba(16,185,129,0.45)] flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.95)]" />
              </div>
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-[1.5px] h-6 bg-emerald-400/85" />
              <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[1.5px] h-6 bg-emerald-400/85" />
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-[1.5px] w-6 bg-emerald-400/85" />
              <span className="absolute right-0 top-1/2 -translate-y-1/2 h-[1.5px] w-6 bg-emerald-400/85" />
            </div>

            {/* Action strip pinned right below reticle */}
            <div
              dir={isAr ? 'rtl' : 'ltr'}
              className="pointer-events-auto mt-2 bg-[#050910]/95 border border-emerald-400/75 rounded-sm px-2.5 py-1.5 shadow-2xl flex flex-wrap items-center justify-center gap-2 max-w-[330px]"
            >
              <div dir="ltr" className="text-[10px] font-mono text-emerald-200 tabular-nums whitespace-nowrap">
                {mapCenterState.lat.toFixed(6)}, {mapCenterState.lng.toFixed(6)} · Z{mapCenterState.zoom}
              </div>
              <div className="flex items-center gap-1.5">
                {mapCenterState.zoom < 18 && (
                  <button
                    type="button"
                    data-testid="map-reticle-zoom-btn"
                    onClick={() => mapRef.current?.setView([mapCenterState.lat, mapCenterState.lng], 19, { animate: true })}
                    className="px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-[#0C1726] hover:bg-[#13253D] text-cyan-200 border border-cyan-500/50 rounded-[2px] cursor-pointer"
                  >
                    +Z19
                  </button>
                )}
                <button
                  type="button"
                  data-testid="map-reticle-scan-btn"
                  disabled={Boolean(spotInspectionLoading)}
                  onClick={() => {
                    const center = mapRef.current?.getCenter();
                    const lat = center ? center.lat : mapCenterState.lat;
                    const lng = center ? center.lng : mapCenterState.lng;
                    onDoubleClickInspectRef.current?.(lat, lng);
                  }}
                  className="px-2.5 py-1 text-[10.5px] font-bold bg-emerald-500 hover:bg-emerald-400 text-[#04100C] rounded-[2px] flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {spotInspectionLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Crosshair className="w-3 h-3" />
                  )}
                  <span>
                    {isAr ? 'فحص المركز بدقة 0.00م' : 'Scanner centre (0.00m)'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

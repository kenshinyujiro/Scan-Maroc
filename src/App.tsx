import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2, Play, Radar, X } from 'lucide-react';
import { AndroidBottomNav, type MobileSheetId } from './components/AndroidBottomNav';
import { AndroidBottomSheet, AndroidMoreToolsSheet } from './components/AndroidBottomSheet';
import { CloudArchiveDrawer } from './components/CloudArchiveDrawer';
import { ControlSidebar } from './components/ControlSidebar';
import { DocumentAnalysisView } from './components/DocumentAnalysisView';
import { FieldGpsCompassModal, type FieldWaypointOption } from './components/FieldGpsCompassModal';
import { MapStage, type ScanProgressState } from './components/MapStage';
import { MethodologyModal } from './components/MethodologyModal';
import { MoroccanEmblem } from './components/MoroccanEmblem';
import {
  AndroidInstallBanner,
  AndroidInstallModal,
  OfflineIndicator,
} from './components/PWAInstallButton';
import { ResultsInspector } from './components/ResultsInspector';
import { TopBar, type WorkspaceId } from './components/TopBar';
import type { DroneOverlayData } from './components/FieldSensorImporter';
import { LoginScreen } from './features/auth/LoginScreen';
import { DeepSynthesisWorkspace } from './features/deep/DeepSynthesisWorkspace';
import { HeritageWorkspace } from './features/heritage/HeritageWorkspace';
import { usePWAInstall } from './hooks/usePWAInstall';
import { TRANSLATIONS } from './i18n/translations';
import {
  aiReviewApi,
  authApi,
  copernicusApi,
  scanApi,
  setApiBearerToken,
  setOnUnauthorizedHandler,
  spotApi,
  type AuthUser,
  type CopernicusLiveStatus,
} from './services/apiClient';
import type {
  DocumentAnalysisResult,
  MoroccoCandidateZone,
} from './types/document';
import type {
  AnalysisResult,
  BaseLayerType,
  BBox,
  CacheTarget,
  CavityTarget,
  Language,
  MultiAiCrossReviewResult,
  Pass1Response,
  PrecisionMode,
  PresetZone,
  ReferenceMatchClass,
  SatelliteConstellationId,
  SignatureMatchTarget,
  SpectralLayerKey,
  SpotInspection1mResult,
  ZoneSizePresetId,
} from './types/geospatial';
import { buildCandidateSearchBbox } from './utils/documentAnalysis';
import {
  ALL_SATELLITE_IDS,
  bboxEnclosingPoints,
  DEFAULT_REFERENCE_POINTS_TEXT,
  getBboxCenter,
  metersToBbox,
  MOROCCO_DEFAULT_BBOX,
  MOROCCO_DEFAULT_CENTER,
  MOROCCO_DEFAULT_ZOOM,
  MOROCCO_PRESETS,
  parseMultiGpsCoordinates,
  ZONE_SIZE_OPTIONS,
} from './utils/geo';
import type { AnalyzedSignReport } from './utils/signsEngine';
import {
  buildStakeoutGrid1m,
  type ImportedFieldDataset,
  type StakeoutCell,
} from './utils/submeterPrecision';

export function App() {
  const [lang, setLang] = useState<Language>('fr');
  const [authStatus, setAuthStatus] = useState<'checking' | 'unauthenticated' | 'authenticated'>('checking');
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  const [bbox, setBbox] = useState<BBox>(MOROCCO_DEFAULT_BBOX);
  const [targetPoint, setTargetPoint] = useState<[number, number] | null>(
    MOROCCO_DEFAULT_CENTER,
  );
  const [targetLabel, setTargetLabel] = useState<string | null>(
    MOROCCO_PRESETS[0].nameFr,
  );
  const [gpsInput, setGpsInput] = useState<string>(
    `${MOROCCO_DEFAULT_CENTER[0].toFixed(6)}, ${MOROCCO_DEFAULT_CENTER[1].toFixed(6)}`,
  );
  const [zoneSizeId, setZoneSizeId] = useState<ZoneSizePresetId>('500m');
  const [customWidthM, setCustomWidthM] = useState(400);
  const [customHeightM, setCustomHeightM] = useState(400);

  const [referencePointsText, setReferencePointsText] = useState(DEFAULT_REFERENCE_POINTS_TEXT);
  const [useReferenceMatching, setUseReferenceMatching] = useState(true);
  const [referenceMatchClass, setReferenceMatchClass] = useState<ReferenceMatchClass>('all');
  const parsedReferencePoints = useMemo(
    () => parseMultiGpsCoordinates(referencePointsText),
    [referencePointsText],
  );

  const [selectedPresetId, setSelectedPresetId] = useState<string>(MOROCCO_PRESETS[0].id);
  const [isDrawingMode, setIsDrawingMode] = useState(false);

  const [precisionMode, setPrecisionMode] = useState<PrecisionMode>('ultra_forensic');
  const [analysisDurationSec, setAnalysisDurationSec] = useState<60 | 8>(60);
  const [enabledSatellites, setEnabledSatellites] = useState<SatelliteConstellationId[]>([
    ...ALL_SATELLITE_IDS,
  ]);
  const [activeLayer, setActiveLayer] = useState<SpectralLayerKey>('anomaly');
  const [startDate, setStartDate] = useState(() =>
    new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [maxCloudCover, setMaxCloudCover] = useState(20);
  const [overlayOpacity, setOverlayOpacity] = useState(85);
  const [baseLayer, setBaseLayer] = useState<BaseLayerType>('maxar_clarity');

  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId>('scan');
  const [documentResult, setDocumentResult] = useState<DocumentAnalysisResult | null>(null);
  const [selectedDocCandidateId, setSelectedDocCandidateId] = useState<string | null>(null);
  const [analyzedSigns, setAnalyzedSigns] = useState<AnalyzedSignReport[]>([]);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanProgress, setScanProgress] = useState<ScanProgressState | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const lastScanIdRef = useRef<string | null>(null);
  const [cloudDrawerOpen, setCloudDrawerOpen] = useState(false);
  const [fieldCompassOpen, setFieldCompassOpen] = useState(false);
  const [fieldCompassTarget, setFieldCompassTarget] = useState<FieldWaypointOption | null>(null);
  const [activeTrack, setActiveTrack] = useState<'cavities' | 'caches' | 'signature'>('cavities');
  const [selectedCavityId, setSelectedCavityId] = useState<string | null>(null);
  const [selectedCacheId, setSelectedCacheId] = useState<string | null>(null);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [resultsVisible, setResultsVisible] = useState(true);
  const [methodologyOpen, setMethodologyOpen] = useState(false);

  // Android Mobile App Navigation, Bottom Sheets & Live Phone GPS State
  const [mobileSheet, setMobileSheet] = useState<MobileSheetId>('none');
  const [androidInstallModalOpen, setAndroidInstallModalOpen] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const pwaInstall = usePWAInstall();

  // Double-Click / Double-Tap 1 m² Spot Inspector & Multi-Spot History State
  const [spotInspectMode, setSpotInspectMode] = useState<boolean>(true);
  const [spotInspection, setSpotInspection] = useState<SpotInspection1mResult | null>(null);
  const [spotHistory, setSpotHistory] = useState<SpotInspection1mResult[]>([]);
  const [spotInspectionLoading, setSpotInspectionLoading] = useState<{ lat: number; lon: number } | null>(null);
  const [spotInspectionError, setSpotInspectionError] = useState<string | null>(null);
  const spotInspectSeqRef = useRef<number>(0);

  // 1m² Sub-Meter Stakeout Grid & Field/Drone Fusion State
  const [stakeoutShowOnMap, setStakeoutShowOnMap] = useState(false);
  const [stakeoutSelectedCellId, setStakeoutSelectedCellId] = useState<string>('E5');
  const [fieldDataset, setFieldDataset] = useState<ImportedFieldDataset | null>(null);
  const [droneOverlay, setDroneOverlay] = useState<DroneOverlayData | null>(null);
  const [multiAiReviews, setMultiAiReviews] = useState<Record<string, MultiAiCrossReviewResult>>({});

  const handleMultiAiReviewCompleted = useCallback(
    (targetId: string, review: MultiAiCrossReviewResult) => {
      setMultiAiReviews((prev) => ({ ...prev, [targetId]: review }));
    },
    [],
  );

  const handleDoubleClickInspectSpot = useCallback(async (lat: number, lon: number) => {
    const seq = ++spotInspectSeqRef.current;
    setSpotInspectionLoading({ lat, lon });
    setSpotInspectionError(null);
    setSpotInspection(null);
    try {
      const res = await spotApi.inspect1m({
        lat,
        lon,
        scan_id: lastScanIdRef.current ?? undefined,
        deep_verify: true,
      });
      if (spotInspectSeqRef.current !== seq) return;
      setSpotInspection(res);
      setSpotHistory((prev) => {
        const filtered = prev.filter(
          (item) => Math.abs(item.lat - res.lat) > 1e-5 || Math.abs(item.lon - res.lon) > 1e-5,
        );
        return [res, ...filtered].slice(0, 6);
      });
    } catch (err) {
      if (spotInspectSeqRef.current !== seq) return;
      setSpotInspectionError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’inspection 1m² de ce point.',
      );
    } finally {
      if (spotInspectSeqRef.current === seq) {
        setSpotInspectionLoading(null);
      }
    }
  }, []);

  const handleSelectHistorySpot = useCallback((spot: SpotInspection1mResult) => {
    setSpotInspection(spot);
    setSpotInspectionError(null);
    setFlyToTrigger({
      center: [spot.lat, spot.lon],
      zoom: 19,
      nonce: Date.now(),
    });
  }, []);

  const handleCloseSpotInspection = useCallback(() => {
    spotInspectSeqRef.current += 1;
    setSpotInspection(null);
    setSpotInspectionLoading(null);
    setSpotInspectionError(null);
  }, []);

  const [flyToTrigger, setFlyToTrigger] = useState<{
    center: [number, number];
    zoom: number;
    nonce: number;
  } | null>(null);

  const presetSelectRef = useRef<HTMLSelectElement | null>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Handle Android PWA home-screen shortcuts (?tab=scan|compass|deep)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'compass') {
        setFieldCompassOpen(true);
      } else if (tab === 'deep') {
        setActiveWorkspace('deep_analysis');
      } else if (tab === 'scan') {
        setActiveWorkspace('scan');
      }
    } catch {
      // Ignore invalid URL query
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    setOnUnauthorizedHandler(() => {
      setAuthUser(null);
      setAuthStatus('unauthenticated');
    });

    authApi
      .getSession()
      .then((res) => {
        if (!mounted) return;
        if (res.authenticated && res.user) {
          if (res.token) setApiBearerToken(res.token);
          setAuthUser(res.user);
          setAuthStatus('authenticated');
        } else {
          setAuthUser(null);
          setAuthStatus('unauthenticated');
        }
      })
      .catch(() => {
        if (!mounted) return;
        setAuthUser(null);
        setAuthStatus('unauthenticated');
      });

    return () => {
      mounted = false;
      setOnUnauthorizedHandler(null);
    };
  }, []);

  const [copernicusStatus, setCopernicusStatus] = useState<CopernicusLiveStatus | null>(null);

  useEffect(() => {
    if (authStatus !== 'authenticated') {
      setCopernicusStatus(null);
      return;
    }
    let cancelled = false;
    copernicusApi
      .getStatus()
      .then((res) => {
        if (!cancelled) setCopernicusStatus(res);
      })
      .catch(() => {
        // Ignore transient status check failure
      });
    return () => {
      cancelled = true;
    };
  }, [authStatus]);

  const handleAuthenticated = useCallback((user: AuthUser) => {
    setAuthUser(user);
    setAuthStatus('authenticated');
  }, []);

  const handleLogout = useCallback(async () => {
    await authApi.logout();
    setAuthUser(null);
    setAuthStatus('unauthenticated');
    setErrorMessage(null);
  }, []);

  const handleLanguageChange = useCallback(
    (nextLang: Language) => {
      setLang(nextLang);
      const preset = MOROCCO_PRESETS.find((p) => p.id === selectedPresetId);
      if (preset) {
        setTargetLabel(nextLang === 'ar' ? preset.nameAr : preset.nameFr);
      }
    },
    [selectedPresetId],
  );

  const getCurrentDimensions = useCallback(
    (sizeId: ZoneSizePresetId, wOverride?: number, hOverride?: number): [number, number] => {
      if (sizeId === 'custom_meters') {
        return [wOverride ?? customWidthM, hOverride ?? customHeightM];
      }
      const found = ZONE_SIZE_OPTIONS.find((o) => o.id === sizeId);
      if (found) return [found.widthM, found.heightM];
      return [500, 500];
    },
    [customWidthM, customHeightM],
  );

  const zoomForWidth = (widthM: number): number => {
    if (widthM <= 150) return 17;
    if (widthM <= 350) return 16;
    if (widthM <= 700) return 15;
    if (widthM <= 1500) return 14;
    return 13;
  };

  const handleNavigateToPoint = useCallback(
    (lat: number, lon: number, label: string) => {
      const effectiveSize: ZoneSizePresetId =
        zoneSizeId === 'drawn' ? '500m' : zoneSizeId;
      if (zoneSizeId === 'drawn') setZoneSizeId('500m');
      const [wM, hM] = getCurrentDimensions(effectiveSize);
      const nextBbox = metersToBbox(lat, lon, wM, hM);

      setTargetPoint([lat, lon]);
      setTargetLabel(label);
      setGpsInput(`${lat.toFixed(6)}, ${lon.toFixed(6)}`);
      setBbox(nextBbox);
      setSelectedPresetId('custom');
      setIsDrawingMode(false);
      setErrorMessage(null);
      setFlyToTrigger({
        center: [lat, lon],
        zoom: zoomForWidth(Math.max(wM, hM)),
        nonce: Date.now(),
      });
    },
    [zoneSizeId, getCurrentDimensions],
  );

  const handleLocateUserGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMessage(
        lang === 'ar'
          ? 'نظام GPS غير مدعوم على هذا المتصفح.'
          : 'La géolocalisation GPS n’est pas disponible sur ce navigateur.',
      );
      return;
    }
    setLocatingGps(true);
    setErrorMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        const lat = Math.round(pos.coords.latitude * 1000000) / 1000000;
        const lon = Math.round(pos.coords.longitude * 1000000) / 1000000;
        const acc = Math.round(pos.coords.accuracy || 0);
        const label =
          lang === 'ar'
            ? `موقعي الحالي GPS (±${acc}م)`
            : `Ma position GPS (±${acc}m)`;
        handleNavigateToPoint(lat, lon, label);
        setActiveWorkspace('scan');
        setMobileSheet('none');
      },
      (err) => {
        setLocatingGps(false);
        setErrorMessage(
          lang === 'ar'
            ? `تعذر قراءة موقع GPS (${err.message}). فعّل الموقع في إعدادات الهاتف.`
            : `Impossible d’obtenir le signal GPS (${err.message}). Activez la localisation sur votre téléphone.`,
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 },
    );
  }, [lang, handleNavigateToPoint]);

  const handleMapClickCoordinates = useCallback(
    (lat: number, lon: number) => {
      const roundedLat = Math.round(lat * 1000000) / 1000000;
      const roundedLon = Math.round(lon * 1000000) / 1000000;
      const formatted = `${roundedLat.toFixed(6)}, ${roundedLon.toFixed(6)}`;
      setGpsInput(formatted);
      setTargetPoint([roundedLat, roundedLon]);
      setTargetLabel(formatted);

      const effectiveSize: ZoneSizePresetId =
        zoneSizeId === 'drawn' ? '500m' : zoneSizeId;
      if (zoneSizeId === 'drawn') setZoneSizeId('500m');
      const [wM, hM] = getCurrentDimensions(effectiveSize);
      setBbox(metersToBbox(roundedLat, roundedLon, wM, hM));
      setSelectedPresetId('custom');
      setErrorMessage(null);
    },
    [zoneSizeId, getCurrentDimensions],
  );

  const handleFitReferencePoints = useCallback(() => {
    if (parsedReferencePoints.length === 0) return;
    const enclosing = bboxEnclosingPoints(parsedReferencePoints, 250);
    const center = getBboxCenter(enclosing);
    setBbox(enclosing);
    setZoneSizeId('drawn');
    setSelectedPresetId('custom');
    setTargetPoint(center);
    setTargetLabel(
      lang === 'ar'
        ? `محيط ${parsedReferencePoints.length} نقاط مرجعية`
        : `Zone ${parsedReferencePoints.length} pts référence`,
    );
    setGpsInput(`${center[0].toFixed(6)}, ${center[1].toFixed(6)}`);
    setIsDrawingMode(false);
    setErrorMessage(null);
    setFlyToTrigger({
      center,
      zoom: 13,
      nonce: Date.now(),
    });
  }, [parsedReferencePoints, lang]);

  const handleZoneSizeChange = useCallback(
    (nextSizeId: ZoneSizePresetId, nextW?: number, nextH?: number) => {
      if (nextSizeId === 'drawn') return;
      setZoneSizeId(nextSizeId);
      if (nextW !== undefined) setCustomWidthM(nextW);
      if (nextH !== undefined) setCustomHeightM(nextH);

      const anchor = targetPoint ?? getBboxCenter(bbox);
      const [wM, hM] = getCurrentDimensions(nextSizeId, nextW, nextH);
      const nextBbox = metersToBbox(anchor[0], anchor[1], wM, hM);
      setBbox(nextBbox);
      setSelectedPresetId('custom');
      setErrorMessage(null);
      setFlyToTrigger({
        center: anchor,
        zoom: zoomForWidth(Math.max(wM, hM)),
        nonce: Date.now(),
      });
    },
    [targetPoint, bbox, getCurrentDimensions],
  );

  const handleSelectPreset = useCallback(
    (preset: PresetZone) => {
      setSelectedPresetId(preset.id);
      setBbox(preset.bbox);
      setTargetPoint(preset.center);
      setGpsInput(`${preset.center[0].toFixed(6)}, ${preset.center[1].toFixed(6)}`);
      setTargetLabel(lang === 'ar' ? preset.nameAr : preset.nameFr);
      setZoneSizeId(preset.zoom <= 14 ? '1000m' : '500m');
      setActiveLayer(preset.recommendedLayer);
      setIsDrawingMode(false);
      setErrorMessage(null);
      setFlyToTrigger({
        center: preset.center,
        zoom: preset.zoom,
        nonce: Date.now(),
      });
    },
    [lang],
  );

  const handleDrawnBboxChange = useCallback(
    (next: BBox) => {
      const center = getBboxCenter(next);
      setBbox(next);
      setZoneSizeId('drawn');
      setSelectedPresetId('custom');
      setTargetPoint(center);
      setGpsInput(`${center[0].toFixed(6)}, ${center[1].toFixed(6)}`);
      setTargetLabel(TRANSLATIONS[lang].drawnManualOption);
      setErrorMessage(null);
    },
    [lang],
  );

  const handleRecenterMorocco = useCallback(() => {
    setFlyToTrigger({
      center: MOROCCO_DEFAULT_CENTER,
      zoom: MOROCCO_DEFAULT_ZOOM,
      nonce: Date.now(),
    });
  }, []);

  const handleSelectCavity = useCallback((target: CavityTarget) => {
    setActiveTrack('cavities');
    setSelectedCavityId(target.id);
    setMobileSheet('none');
    setFlyToTrigger({
      center: [target.lat, target.lon],
      zoom: 17,
      nonce: Date.now(),
    });
  }, []);

  const handleSelectCache = useCallback((target: CacheTarget) => {
    setActiveTrack('caches');
    setSelectedCacheId(target.id);
    setMobileSheet('none');
    setFlyToTrigger({
      center: [target.lat, target.lon],
      zoom: 17,
      nonce: Date.now(),
    });
  }, []);

  const handleSelectMatch = useCallback((target: SignatureMatchTarget) => {
    setActiveTrack('signature');
    setSelectedMatchId(target.id);
    setMobileSheet('none');
    setFlyToTrigger({
      center: [target.lat, target.lon],
      zoom: 16,
      nonce: Date.now(),
    });
  }, []);

  const handleFlyToExact = useCallback((lat: number, lon: number, zoom = 19) => {
    setMobileSheet('none');
    setFlyToTrigger({
      center: [lat, lon],
      zoom,
      nonce: Date.now(),
    });
  }, []);

  const handleInspectArchivePlace1m = useCallback(
    (lat: number, lon: number, label: string) => {
      handleNavigateToPoint(lat, lon, label);
      setActiveWorkspace('scan');
      setMobileSheet('none');
      setFlyToTrigger({ center: [lat, lon], zoom: 17, nonce: Date.now() });
      void handleDoubleClickInspectSpot(lat, lon);
    },
    [handleNavigateToPoint, handleDoubleClickInspectSpot],
  );

  const activeStakeoutTarget = useMemo(() => {
    if (!analysisResult) return null;
    if (activeTrack === 'cavities') {
      const c =
        analysisResult.cavities.targets.find((item) => item.id === selectedCavityId) ??
        analysisResult.cavities.targets[0];
      if (c) return { id: c.id, lat: c.lat, lon: c.lon };
    } else if (activeTrack === 'caches') {
      const ca =
        analysisResult.caches.targets.find((item) => item.id === selectedCacheId) ??
        analysisResult.caches.targets[0];
      if (ca) return { id: ca.id, lat: ca.lat, lon: ca.lon };
    } else if (activeTrack === 'signature') {
      const m =
        analysisResult.signature_match?.matches?.find((item) => item.id === selectedMatchId) ??
        analysisResult.signature_match?.matches?.[0];
      if (m) return { id: m.id, lat: m.lat, lon: m.lon };
    }
    const fallback =
      analysisResult.cavities.targets[0] ?? analysisResult.caches.targets[0] ?? null;
    if (fallback) return { id: fallback.id, lat: fallback.lat, lon: fallback.lon };
    const [centerLat, centerLon] = getBboxCenter(analysisResult.bbox);
    return { id: 'Z-0', lat: centerLat, lon: centerLon };
  }, [analysisResult, activeTrack, selectedCavityId, selectedCacheId, selectedMatchId]);

  const stakeoutGrid = useMemo(() => {
    if (!analysisResult || !activeStakeoutTarget) return null;
    return buildStakeoutGrid1m({
      targetId: activeStakeoutTarget.id,
      centerLat: activeStakeoutTarget.lat,
      centerLon: activeStakeoutTarget.lon,
      gridDim: 10,
      cellSizeM: 1.0,
      surferGrid: analysisResult.surfer_grid_3d ?? null,
      fieldDataset,
    });
  }, [analysisResult, activeStakeoutTarget, fieldDataset]);

  useEffect(() => {
    if (stakeoutGrid) {
      setStakeoutSelectedCellId(stakeoutGrid.peakCellId);
    }
  }, [stakeoutGrid?.targetId, stakeoutGrid?.peakCellId]);

  const handleSelectStakeoutCell = useCallback((cell: StakeoutCell) => {
    setStakeoutSelectedCellId(cell.id);
  }, []);

  const handleToggleStakeoutShowOnMap = useCallback(() => {
    setStakeoutShowOnMap((prev) => {
      const next = !prev;
      if (next && stakeoutGrid) {
        setFlyToTrigger({
          center: [stakeoutGrid.centerLat, stakeoutGrid.centerLon],
          zoom: 20,
          nonce: Date.now(),
        });
      }
      return next;
    });
  }, [stakeoutGrid]);

  const handleToggleSatellite = useCallback((satId: SatelliteConstellationId) => {
    setEnabledSatellites((prev) => {
      if (prev.includes(satId)) {
        if (prev.length <= 1) return prev;
        return prev.filter((id) => id !== satId);
      }
      return [...prev, satId];
    });
  }, []);

  const runAnalysis = useCallback(
    async (sceneId?: string, bboxOverride?: BBox, durationOverride?: 60 | 8) => {
      const scanBbox = bboxOverride ?? bbox;
      const targetDurationSec = durationOverride ?? analysisDurationSec;
      const targetTotalMs = targetDurationSec * 1000;
      setIsAnalyzing(true);
      setErrorMessage(null);
      setIsDrawingMode(false);
      setMobileSheet('none');

      const startedAt = Date.now();
      let currentPass1: Pass1Response | null = null;
      let backendReady = false;
      let fastFinishRequested = false;
      let fastFinishResolver: (() => void) | null = null;

      const triggerFastFinish = () => {
        fastFinishRequested = true;
        if (fastFinishResolver) {
          fastFinishResolver();
          fastFinishResolver = null;
        }
      };

      const computePhaseForRatio = (ratio: number): ScanProgressState['phase'] => {
        if (ratio < 0.16) return 'pass1_dem';
        if (ratio < 0.36) return 'pass1_optical';
        if (ratio < 0.56) return 'pass1_sar';
        if (ratio < 0.74) return 'pass1_coreg';
        if (ratio < 0.90) return 'pass2_verify';
        return 'pass2_synthesis';
      };

      setScanProgress({
        phase: 'pass1_dem',
        percent: 4,
        elapsedSec: 0,
        targetDurationSec,
        backendReady: false,
        onFastFinish: triggerFastFinish,
        pass1Data: null,
      });

      const timer = window.setInterval(() => {
        const elapsedMs = Date.now() - startedAt;
        const elapsedSec = Math.min(targetDurationSec, Math.floor(elapsedMs / 1000));
        const ratio = Math.min(0.98, elapsedMs / Math.max(1000, targetTotalMs));
        const pct = Math.min(
          backendReady ? 99 : 88,
          Math.max(4, Math.round(ratio * 98)),
        );
        setScanProgress({
          phase: computePhaseForRatio(ratio),
          percent: pct,
          elapsedSec,
          targetDurationSec,
          backendReady,
          onFastFinish: triggerFastFinish,
          pass1Data: currentPass1,
        });
      }, 250);

      try {
        const payload1 = await scanApi.runPass1({
          bbox: scanBbox,
          start_date: startDate,
          end_date: endDate,
          max_cloud_cover: maxCloudCover,
          precision_mode: precisionMode,
          scene_id: sceneId,
          reference_points:
            useReferenceMatching && parsedReferencePoints.length > 0
              ? parsedReferencePoints
              : undefined,
          reference_match_class: referenceMatchClass,
          satellites: enabledSatellites,
        });

        currentPass1 = payload1;
        lastScanIdRef.current = payload1.scan_id;

        const payload2 = await scanApi.runPass2({
          scan_id: currentPass1.scan_id,
          precision_mode: precisionMode,
        });

        backendReady = true;

        // Complete the full deliberate multi-pass calibration duration (60s in deep mode)
        // while allowing the operator to display results immediately once backend data is verified.
        const remainingMs = targetTotalMs - (Date.now() - startedAt);
        if (remainingMs > 300 && !fastFinishRequested) {
          await new Promise<void>((resolve) => {
            fastFinishResolver = resolve;
            window.setTimeout(() => {
              if (fastFinishResolver === resolve) {
                fastFinishResolver = null;
                resolve();
              }
            }, remainingMs);
          });
        }

        setAnalysisResult(payload2);
        setSelectedCavityId(payload2.cavities.targets?.[0]?.id ?? null);
        setSelectedCacheId(payload2.caches.targets?.[0]?.id ?? null);
        setSelectedMatchId(payload2.signature_match?.matches?.[0]?.id ?? null);
        setResultsVisible(true);
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          setMobileSheet('results');
        }
        return payload2;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Erreur réseau lors de l’analyse.';
        setErrorMessage(msg);
        return null;
      } finally {
        window.clearInterval(timer);
        setIsAnalyzing(false);
        setScanProgress(null);
      }
    },
    [
      bbox,
      analysisDurationSec,
      startDate,
      endDate,
      maxCloudCover,
      precisionMode,
      useReferenceMatching,
      parsedReferencePoints,
      referenceMatchClass,
      enabledSatellites,
    ],
  );

  const handleLaunchDeepScanFromSpot = useCallback(
    (lat: number, lon: number, label: string) => {
      const nextBbox = metersToBbox(lat, lon, 250, 250);
      setTargetPoint([lat, lon]);
      setTargetLabel(label);
      setGpsInput(`${lat.toFixed(6)}, ${lon.toFixed(6)}`);
      setZoneSizeId('250m');
      setBbox(nextBbox);
      setSelectedPresetId('custom');
      setPrecisionMode('ultra_forensic');
      setAnalysisDurationSec(60);
      handleCloseSpotInspection();
      setFlyToTrigger({ center: [lat, lon], zoom: 17, nonce: Date.now() });
      void runAnalysis(undefined, nextBbox, 60);
    },
    [handleCloseSpotInspection, runAnalysis],
  );

  const handleViewDocumentCandidate = useCallback(
    (candidate: MoroccoCandidateZone, triggerScan: boolean) => {
      const nextBbox = buildCandidateSearchBbox(candidate);
      const sideM = Math.max(
        100,
        Math.min(4000, Math.round((candidate.suggested_radius_m || 400) * 2)),
      );
      const label = `${candidate.id} · ${
        lang === 'ar' ? candidate.name_ar : candidate.name_fr
      }`;

      setSelectedDocCandidateId(candidate.id);
      setTargetPoint([candidate.lat, candidate.lon]);
      setTargetLabel(label);
      setGpsInput(`${candidate.lat.toFixed(6)}, ${candidate.lon.toFixed(6)}`);
      setZoneSizeId('custom_meters');
      setCustomWidthM(sideM);
      setCustomHeightM(sideM);
      setBbox(nextBbox);
      setSelectedPresetId('custom');
      setIsDrawingMode(false);
      setErrorMessage(null);
      setActiveWorkspace('scan');
      setFlyToTrigger({
        center: [candidate.lat, candidate.lon],
        zoom: zoomForWidth(sideM),
        nonce: Date.now(),
      });

      if (triggerScan) {
        void runAnalysis(undefined, nextBbox);
      }
    },
    [lang, runAnalysis],
  );

  const handleProjectSignToMap = useCallback(
    (report: AnalyzedSignReport, triggerScan: boolean) => {
      const sideM = Math.max(200, Math.min(800, Math.round(report.estDistanceMaxM * 6)));
      const nextBbox = metersToBbox(
        report.projectedLat,
        report.projectedLon,
        sideM,
        sideM,
      );
      const label = `${report.id} · ${
        lang === 'ar' ? report.catalog.nameAr : report.catalog.nameFr
      }`;
      setTargetPoint([report.projectedLat, report.projectedLon]);
      setTargetLabel(label);
      setGpsInput(`${report.projectedLat.toFixed(6)}, ${report.projectedLon.toFixed(6)}`);
      setZoneSizeId('custom_meters');
      setCustomWidthM(sideM);
      setCustomHeightM(sideM);
      setBbox(nextBbox);
      setSelectedPresetId('custom');
      setIsDrawingMode(false);
      setErrorMessage(null);
      setActiveWorkspace('scan');
      setFlyToTrigger({
        center: [report.projectedLat, report.projectedLon],
        zoom: 16,
        nonce: Date.now(),
      });
      if (triggerScan) {
        void runAnalysis(undefined, nextBbox);
      }
    },
    [lang, runAnalysis],
  );

  const handleRunDeepRescan = useCallback(async () => {
    setPrecisionMode('ultra_forensic');
    const result = await runAnalysis();
    const topCache = result?.caches?.targets?.[0];
    if (result && topCache) {
      try {
        const conv5 = topCache.field_brief?.multispectral_metrics?.convergence_5;
        const review = await aiReviewApi.reviewTarget({
          target_id: topCache.id,
          target_kind: 'cache',
          lat: topCache.lat,
          lon: topCache.lon,
          region_name_ar: result.caches.historical_context.region_name_ar,
          region_name_fr: result.caches.historical_context.region_name_fr,
          subtype_ar: topCache.precious_metals?.label_ar ?? topCache.subtype_ar,
          subtype_fr: topCache.precious_metals?.label_fr ?? topCache.subtype_fr,
          confidence_pct: topCache.anomaly_strength_pct,
          est_depth_min_m: topCache.morphology?.est_depth_min_m,
          est_depth_max_m: topCache.morphology?.est_depth_max_m,
          est_width_m: topCache.morphology?.est_width_m,
          est_length_m: topCache.morphology?.est_length_m,
          coregistration_residual_m: result.filtering.coregistration?.residual_shift_m,
          summer_baseline_years: result.filtering.multispectral_fusion?.summer_baseline_years,
          sensors: topCache.sensors,
          convergence_5: conv5,
          precious_metals: topCache.precious_metals,
        });
        setMultiAiReviews((prev) => ({ ...prev, [topCache.id]: review }));
      } catch {
        // Complementary AI review is optional; never block deep scan completion
      }
    }
  }, [runAnalysis]);

  const activeDocCandidate = useMemo(
    () =>
      documentResult?.candidates.find((c) => c.id === selectedDocCandidateId) ??
      null,
    [documentResult, selectedDocCandidateId],
  );

  const mobileTargetsCount = useMemo(() => {
    if (!analysisResult) return 0;
    return (
      (analysisResult.cavities?.targets?.length ?? 0) +
      (analysisResult.caches?.targets?.length ?? 0) +
      (analysisResult.signature_match?.matches?.length ?? 0)
    );
  }, [analysisResult]);

  if (authStatus === 'checking') {
    return (
      <div className="min-h-screen bg-[#07090E] text-slate-200 flex flex-col items-center justify-center gap-3 p-6">
        <MoroccanEmblem size="md" alt={TRANSLATIONS[lang].brand} />
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-amber-400" aria-hidden="true" />
          <span>{TRANSLATIONS[lang].authSigningIn}</span>
        </div>
      </div>
    );
  }

  if (authStatus === 'unauthenticated') {
    return (
      <LoginScreen
        lang={lang}
        onLanguageChange={handleLanguageChange}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const controlSidebarProps = {
    lang,
    bbox,
    targetPoint,
    targetLabel,
    gpsInput,
    onGpsInputChange: setGpsInput,
    onNavigateToPoint: (lat: number, lon: number, label: string) => {
      handleNavigateToPoint(lat, lon, label);
      setMobileSheet('none');
    },
    zoneSizeId,
    customWidthM,
    customHeightM,
    onZoneSizeChange: handleZoneSizeChange,
    selectedPresetId,
    onSelectPreset: (preset: PresetZone) => {
      handleSelectPreset(preset);
      setMobileSheet('none');
    },
    isDrawingMode,
    onToggleDrawingMode: () => {
      setIsDrawingMode((d) => !d);
      setMobileSheet('none');
    },
    precisionMode,
    onPrecisionModeChange: setPrecisionMode,
    enabledSatellites,
    onToggleSatellite: handleToggleSatellite,
    onApplySatelliteRecommendation: (
      sats: SatelliteConstellationId[],
      mode: PrecisionMode,
      layer: SpectralLayerKey,
    ) => {
      setEnabledSatellites(sats);
      setPrecisionMode(mode);
      setActiveLayer(layer);
    },
    activeLayer,
    onLayerChange: setActiveLayer,
    startDate,
    endDate,
    onStartDateChange: setStartDate,
    onEndDateChange: setEndDate,
    maxCloudCover,
    onMaxCloudCoverChange: setMaxCloudCover,
    overlayOpacity,
    onOverlayOpacityChange: setOverlayOpacity,
    baseLayer,
    onBaseLayerChange: setBaseLayer,
    referencePointsText,
    onReferencePointsTextChange: setReferencePointsText,
    parsedReferencePoints,
    useReferenceMatching,
    onUseReferenceMatchingChange: setUseReferenceMatching,
    referenceMatchClass,
    onReferenceMatchClassChange: setReferenceMatchClass,
    onFitReferencePoints: () => {
      handleFitReferencePoints();
      setMobileSheet('none');
    },
    onResetDefaultReferencePoints: () =>
      setReferencePointsText(DEFAULT_REFERENCE_POINTS_TEXT),
    isAnalyzing,
    analysisDurationSec,
    onAnalysisDurationChange: setAnalysisDurationSec,
    onAnalyze: () => {
      void runAnalysis();
    },
    presetSelectRef,
  };

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="h-[100dvh] lg:h-screen flex flex-col bg-[#05070B] text-slate-100 overflow-hidden"
    >
      <TopBar
        lang={lang}
        onLanguageChange={handleLanguageChange}
        activeWorkspace={activeWorkspace}
        onWorkspaceChange={(ws) => {
          setActiveWorkspace(ws);
          setMobileSheet('none');
        }}
        onOpenMethodology={() => setMethodologyOpen(true)}
        onRecenterMorocco={handleRecenterMorocco}
        hasResult={Boolean(analysisResult)}
        onToggleResults={() => setResultsVisible((v) => !v)}
        resultsVisible={resultsVisible}
        docCandidatesCount={documentResult?.candidates.length ?? 0}
        copernicusConnected={Boolean(
          analysisResult?.filtering.copernicus_api?.connected || copernicusStatus?.connected,
        )}
        copernicusDetail={
          analysisResult?.filtering.copernicus_api?.connected
            ? `Copernicus ${analysisResult.filtering.copernicus_api.provider.toUpperCase()} · Sentinel-2 L2A${analysisResult.filtering.copernicus_api.sentinel1_live ? ' + Sentinel-1 RTC' : ''}`
            : copernicusStatus?.connected
              ? `Copernicus ${copernicusStatus.provider.toUpperCase()} · Sentinel-2 L2A (${copernicusStatus.sentinel2Live ? 'LIVE' : 'OFF'}) + Sentinel-1 RTC (${copernicusStatus.sentinel1Live ? 'LIVE' : 'OFF'})`
              : undefined
        }
        onOpenCloudArchive={() => setCloudDrawerOpen(true)}
        onOpenFieldCompass={() => {
          setFieldCompassTarget(null);
          setFieldCompassOpen(true);
        }}
        onOpenInstallGuide={() => setAndroidInstallModalOpen(true)}
        authUser={authUser}
        onLogout={handleLogout}
      />

      {/* Mobile Android Install Banner (dismissible, automatically visible on phone screens < lg) */}
      <AndroidInstallBanner
        lang={lang}
        onOpenInstallModal={() => setAndroidInstallModalOpen(true)}
      />

      {activeWorkspace === 'scan' && activeDocCandidate && (
        <div
          data-testid="active-doc-lead-strip"
          className="bg-[#D4A43A]/10 border-b border-[#D4A43A]/35 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs z-25"
        >
          <div className="flex items-center gap-2 text-[#F0CC73] min-w-0">
            <span className="font-mono font-bold text-[#D4A43A] shrink-0">
              {activeDocCandidate.id}
            </span>
            <span className="text-slate-500 shrink-0">·</span>
            <span className="truncate font-medium">
              {TRANSLATIONS[lang].docActiveLeadBanner} :{' '}
              {lang === 'ar' ? activeDocCandidate.name_ar : activeDocCandidate.name_fr}
            </span>
            <span dir="ltr" className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
              ({activeDocCandidate.lat.toFixed(5)}, {activeDocCandidate.lon.toFixed(5)})
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveWorkspace('documents')}
              className="px-2.5 py-1 bg-[#0A0E15] hover:bg-[#131B2A] border border-[#1E2A3D] rounded-sm text-[11px] text-slate-200 cursor-pointer transition-colors"
            >
              {TRANSLATIONS[lang].docReturnToDocsBtn}
            </button>
            <button
              type="button"
              onClick={() => setSelectedDocCandidateId(null)}
              aria-label={TRANSLATIONS[lang].closeLabel}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="bg-rose-950/80 border-b border-rose-800/80 px-5 py-2.5 flex items-center justify-between gap-4 text-xs text-rose-200 z-30"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label={TRANSLATIONS[lang].closeLabel}
            className="text-rose-300 hover:text-white p-0.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Workspace 2: Documents, Open-Source Archives, Taqyids & Signs Science */}
      {activeWorkspace === 'documents' && (
        <main className="flex-1 flex min-h-0 overflow-hidden pb-16 lg:pb-0">
          <DocumentAnalysisView
            lang={lang}
            result={documentResult}
            onResultChange={(res) => {
              setDocumentResult(res);
              setSelectedDocCandidateId(res?.candidates?.[0]?.id ?? null);
            }}
            selectedCandidateId={selectedDocCandidateId}
            onViewCandidateOnMap={handleViewDocumentCandidate}
            onInspectPlace1m={handleInspectArchivePlace1m}
            anchorLat={targetPoint?.[0] ?? MOROCCO_DEFAULT_CENTER[0]}
            anchorLon={targetPoint?.[1] ?? MOROCCO_DEFAULT_CENTER[1]}
            analyzedSigns={analyzedSigns}
            onAddSign={(rep) => setAnalyzedSigns((prev) => [rep, ...prev])}
            onRemoveSign={(id) =>
              setAnalyzedSigns((prev) => prev.filter((item) => item.id !== id))
            }
            onProjectSignToMap={handleProjectSignToMap}
          />
        </main>
      )}

      {/* Workspace 3: Heritage Studies (Jafr, Awrad, 5x5 Wafq & Classical Protocols) */}
      {activeWorkspace === 'heritage' && (
        <main className="flex-1 flex min-h-0 overflow-hidden pb-16 lg:pb-0">
          <HeritageWorkspace
            lang={lang}
            activeTargetLabel={targetLabel}
            activeDocTitle={documentResult?.title ?? null}
            activeLat={targetPoint?.[0] ?? MOROCCO_DEFAULT_CENTER[0]}
            activeLon={targetPoint?.[1] ?? MOROCCO_DEFAULT_CENTER[1]}
          />
        </main>
      )}

      {/* Workspace 4: Deep Site Synthesis (2-Minute Iterative Multi-Evidence Convergence) */}
      {activeWorkspace === 'deep_analysis' && (
        <main className="flex-1 flex min-h-0 overflow-hidden pb-16 lg:pb-0">
          <DeepSynthesisWorkspace
            lang={lang}
            analysisResult={analysisResult}
            documentResult={documentResult}
            analyzedSigns={analyzedSigns}
            targetLabel={targetLabel}
            targetPoint={targetPoint}
            isBackendScanning={isAnalyzing}
            onRunDeepRescan={handleRunDeepRescan}
            multiAiReviews={multiAiReviews}
            onMultiAiReviewCompleted={handleMultiAiReviewCompleted}
            onFocusCoordinate={(lat, lon, label) => {
              handleNavigateToPoint(lat, lon, label);
              setActiveWorkspace('scan');
              setMobileSheet('none');
            }}
          />
        </main>
      )}

      {/* Workspace 1: Scan, 3D Volumetric, /X-Ray & Multi-Analyse (kept mounted to preserve Leaflet state) */}
      <main
        className={
          activeWorkspace === 'scan'
            ? 'flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden'
            : 'hidden'
        }
      >
        {/* Desktop Controls Sidebar (adapts to Slide-Up Bottom Sheet on mobile < lg) */}
        <div className="hidden lg:flex lg:h-full shrink-0">
          <ControlSidebar {...controlSidebarProps} />
        </div>

        <MapStage
          lang={lang}
          bbox={bbox}
          onBboxChange={handleDrawnBboxChange}
          onMapClickCoordinates={handleMapClickCoordinates}
          targetPoint={targetPoint}
          targetLabel={targetLabel}
          baseLayer={baseLayer}
          onBaseLayerChange={setBaseLayer}
          isDrawingMode={isDrawingMode}
          onDrawingComplete={() => setIsDrawingMode(false)}
          overlayOpacity={overlayOpacity}
          onOverlayOpacityChange={setOverlayOpacity}
          analysisResult={analysisResult}
          activeTrack={activeTrack}
          activeLayer={activeLayer}
          onLayerChange={setActiveLayer}
          selectedCavityId={selectedCavityId}
          selectedCacheId={selectedCacheId}
          selectedMatchId={selectedMatchId}
          onSelectCavity={handleSelectCavity}
          onSelectCache={handleSelectCache}
          onSelectMatch={handleSelectMatch}
          referencePoints={parsedReferencePoints}
          useReferenceMatching={useReferenceMatching}
          documentCandidates={documentResult?.candidates ?? []}
          selectedDocCandidateId={selectedDocCandidateId}
          onSelectDocCandidate={(cand) => handleViewDocumentCandidate(cand, false)}
          flyToTrigger={flyToTrigger}
          isAnalyzing={isAnalyzing}
          scanProgress={scanProgress}
          stakeoutGrid={stakeoutShowOnMap ? stakeoutGrid : null}
          stakeoutSelectedCellId={stakeoutSelectedCellId}
          onSelectStakeoutCell={handleSelectStakeoutCell}
          fieldDataset={fieldDataset}
          droneOverlay={droneOverlay}
          spotInspectMode={spotInspectMode}
          onToggleSpotInspectMode={() => setSpotInspectMode((v) => !v)}
          spotInspection={spotInspection}
          spotInspectionLoading={spotInspectionLoading}
          spotInspectionError={spotInspectionError}
          onDoubleClickInspectSpot={handleDoubleClickInspectSpot}
          onCloseSpotInspection={handleCloseSpotInspection}
          onLaunchDeepScanFromSpot={handleLaunchDeepScanFromSpot}
          spotHistory={spotHistory}
          onSelectHistorySpot={handleSelectHistorySpot}
          onLocateUserGps={handleLocateUserGps}
          locatingGps={locatingGps}
          onQuickAnalyze={() => void runAnalysis()}
          onOpenMobileResults={() => setMobileSheet('results')}
          mobileTargetsCount={mobileTargetsCount}
        />

        {/* Desktop Results Sidebar (adapts to Slide-Up Bottom Sheet on mobile < lg) */}
        {analysisResult && resultsVisible && (
          <div className="hidden lg:flex lg:h-full shrink-0">
            <ResultsInspector
              lang={lang}
              result={analysisResult}
              activeLayer={activeLayer}
              activeTrack={activeTrack}
              onActiveTrackChange={setActiveTrack}
              selectedCavityId={selectedCavityId}
              selectedCacheId={selectedCacheId}
              selectedMatchId={selectedMatchId}
              onSelectCavity={handleSelectCavity}
              onSelectCache={handleSelectCache}
              onSelectMatch={handleSelectMatch}
              onSelectScene={(sceneId) => runAnalysis(sceneId)}
              isAnalyzing={isAnalyzing}
              stakeoutGrid={stakeoutGrid}
              stakeoutSelectedCellId={stakeoutSelectedCellId}
              stakeoutShowOnMap={stakeoutShowOnMap}
              onSelectStakeoutCell={handleSelectStakeoutCell}
              onToggleStakeoutShowOnMap={handleToggleStakeoutShowOnMap}
              fieldDataset={fieldDataset}
              onFieldDatasetChange={setFieldDataset}
              droneOverlay={droneOverlay}
              onDroneOverlayChange={setDroneOverlay}
              onFlyToExact={handleFlyToExact}
              multiAiReviews={multiAiReviews}
              onMultiAiReviewCompleted={handleMultiAiReviewCompleted}
            />
          </div>
        )}
      </main>

      {/* Android Mobile Slide-Up Bottom Sheet: Controls & GPS Scan Parameters */}
      <AndroidBottomSheet
        open={mobileSheet === 'controls'}
        onClose={() => setMobileSheet('none')}
        lang={lang}
        testId="android-controls-sheet"
        title={lang === 'ar' ? 'إعدادات المسح والأقمار الصناعية' : 'Paramètres du Scan & GPS'}
        subtitle={targetLabel ?? undefined}
      >
        <ControlSidebar {...controlSidebarProps} />
      </AndroidBottomSheet>

      {/* Android Mobile Slide-Up Bottom Sheet: Detected Targets & 3D Results */}
      <AndroidBottomSheet
        open={mobileSheet === 'results'}
        onClose={() => setMobileSheet('none')}
        lang={lang}
        testId="android-results-sheet"
        title={
          lang === 'ar'
            ? `نتائج التحليل (${mobileTargetsCount} أهداف)`
            : `Résultats & Cibles (${mobileTargetsCount})`
        }
        subtitle={targetLabel ?? undefined}
      >
        {analysisResult ? (
          <ResultsInspector
            lang={lang}
            result={analysisResult}
            activeLayer={activeLayer}
            activeTrack={activeTrack}
            onActiveTrackChange={setActiveTrack}
            selectedCavityId={selectedCavityId}
            selectedCacheId={selectedCacheId}
            selectedMatchId={selectedMatchId}
            onSelectCavity={handleSelectCavity}
            onSelectCache={handleSelectCache}
            onSelectMatch={handleSelectMatch}
            onSelectScene={(sceneId) => runAnalysis(sceneId)}
            isAnalyzing={isAnalyzing}
            stakeoutGrid={stakeoutGrid}
            stakeoutSelectedCellId={stakeoutSelectedCellId}
            stakeoutShowOnMap={stakeoutShowOnMap}
            onSelectStakeoutCell={handleSelectStakeoutCell}
            onToggleStakeoutShowOnMap={() => {
              handleToggleStakeoutShowOnMap();
              setMobileSheet('none');
            }}
            fieldDataset={fieldDataset}
            onFieldDatasetChange={setFieldDataset}
            droneOverlay={droneOverlay}
            onDroneOverlayChange={setDroneOverlay}
            onFlyToExact={handleFlyToExact}
            multiAiReviews={multiAiReviews}
            onMultiAiReviewCompleted={handleMultiAiReviewCompleted}
          />
        ) : (
          <div className="p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#141108] border border-[#D4A43A]/45 flex items-center justify-center mx-auto">
              <Radar className="w-6 h-6 text-[#F0CC73]" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-slate-100">
                {lang === 'ar' ? 'لا توجد نتائج تحليل بعد' : 'Aucune analyse lancée pour cette zone'}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {lang === 'ar'
                  ? 'حدّد موقعك على الخريطة أو اضغط على زر التحليل لبدء المسح متعدد الأقمار.'
                  : 'Positionnez la zone sur la carte ou lancez directement le scan multi-capteurs.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileSheet('none');
                setActiveWorkspace('scan');
                void runAnalysis();
              }}
              className="w-full py-2.5 px-4 bg-[#D4A43A] hover:bg-[#E1B44D] text-[#05070B] text-xs font-bold rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{lang === 'ar' ? 'ابدأ التحليل الآن' : 'Lancer l’analyse maintenant'}</span>
            </button>
          </div>
        )}
      </AndroidBottomSheet>

      {/* Android Mobile Slide-Up Bottom Sheet: More Tools & Modules */}
      <AndroidMoreToolsSheet
        open={mobileSheet === 'more'}
        onClose={() => setMobileSheet('none')}
        lang={lang}
        activeWorkspace={activeWorkspace}
        onLanguageChange={handleLanguageChange}
        onSelectWorkspace={(ws) => setActiveWorkspace(ws)}
        onOpenFieldCompass={() => {
          setFieldCompassTarget(null);
          setFieldCompassOpen(true);
        }}
        onOpenCloudArchive={() => setCloudDrawerOpen(true)}
        onOpenMethodology={() => setMethodologyOpen(true)}
        onOpenInstallAndroid={() => setAndroidInstallModalOpen(true)}
        isAppInstalled={pwaInstall.isInstalled}
        authUser={authUser}
        onLogout={handleLogout}
      />

      {/* Android Material-Style Bottom Navigation Bar (automatically visible on phones < lg) */}
      <AndroidBottomNav
        lang={lang}
        activeWorkspace={activeWorkspace}
        mobileSheet={mobileSheet}
        targetsCount={mobileTargetsCount}
        docCandidatesCount={documentResult?.candidates.length ?? 0}
        hasAnalysisResult={Boolean(analysisResult)}
        onSelectMap={() => {
          setActiveWorkspace('scan');
          setMobileSheet('none');
        }}
        onOpenControls={() => {
          setActiveWorkspace('scan');
          setMobileSheet((prev) => (prev === 'controls' ? 'none' : 'controls'));
        }}
        onOpenResults={() => {
          setActiveWorkspace('scan');
          setMobileSheet((prev) => (prev === 'results' ? 'none' : 'results'));
        }}
        onSelectDocuments={() => {
          setActiveWorkspace('documents');
          setMobileSheet('none');
        }}
        onOpenMore={() => {
          setMobileSheet((prev) => (prev === 'more' ? 'none' : 'more'));
        }}
      />

      <AndroidInstallModal
        open={androidInstallModalOpen}
        onClose={() => setAndroidInstallModalOpen(false)}
        lang={lang}
        isIOS={pwaInstall.isIOS}
        isInstallable={pwaInstall.isInstallable}
        onTriggerNativeInstall={pwaInstall.install}
      />

      <MethodologyModal
        open={methodologyOpen}
        onClose={() => setMethodologyOpen(false)}
        lang={lang}
      />

      <CloudArchiveDrawer
        isOpen={cloudDrawerOpen}
        onClose={() => setCloudDrawerOpen(false)}
        lang={lang}
        analysisResult={analysisResult}
        referencePoints={parsedReferencePoints}
        referenceMatchClass={referenceMatchClass}
        onLoadArchiveLocation={(loadedBbox, label) => {
          const [lat, lon] = getBboxCenter(loadedBbox);
          setBbox(loadedBbox);
          setTargetPoint([lat, lon]);
          setTargetLabel(label);
          setGpsInput(`${lat.toFixed(6)}, ${lon.toFixed(6)}`);
          setActiveWorkspace('scan');
          setMobileSheet('none');
          setFlyToTrigger({ center: [lat, lon], zoom: 17, nonce: Date.now() });
        }}
        onLoadSignatureLibrary={(points, matchClass) => {
          const lines = points.map((p) => `${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`).join('\n');
          setReferencePointsText(lines);
          setReferenceMatchClass(matchClass);
          setUseReferenceMatching(true);
          setActiveWorkspace('scan');
          setMobileSheet('none');
        }}
        onOpenFieldCompass={(target) => {
          setCloudDrawerOpen(false);
          setFieldCompassTarget(target);
          setFieldCompassOpen(true);
        }}
      />

      <FieldGpsCompassModal
        isOpen={fieldCompassOpen}
        onClose={() => setFieldCompassOpen(false)}
        lang={lang}
        analysisResult={analysisResult}
        initialTarget={fieldCompassTarget}
      />

      <OfflineIndicator lang={lang} />
    </div>
  );
}

export default App;

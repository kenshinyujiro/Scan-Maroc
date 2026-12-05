import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { ControlSidebar } from './components/ControlSidebar';
import { DocumentAnalysisView } from './components/DocumentAnalysisView';
import { MapStage, type ScanProgressState } from './components/MapStage';
import { MethodologyModal } from './components/MethodologyModal';
import { MoroccanEmblem } from './components/MoroccanEmblem';
import { ResultsInspector } from './components/ResultsInspector';
import { TopBar, type WorkspaceId } from './components/TopBar';
import { LoginScreen } from './features/auth/LoginScreen';
import { HeritageWorkspace } from './features/heritage/HeritageWorkspace';
import { TRANSLATIONS } from './i18n/translations';
import {
  authApi,
  scanApi,
  setApiBearerToken,
  setOnUnauthorizedHandler,
  type AuthUser,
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
  Pass1Response,
  PrecisionMode,
  PresetZone,
  SignatureMatchTarget,
  SpectralLayerKey,
  ZoneSizePresetId,
} from './types/geospatial';
import { buildCandidateSearchBbox } from './utils/documentAnalysis';
import {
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

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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
  const parsedReferencePoints = useMemo(
    () => parseMultiGpsCoordinates(referencePointsText),
    [referencePointsText],
  );

  const [selectedPresetId, setSelectedPresetId] = useState<string>(MOROCCO_PRESETS[0].id);
  const [isDrawingMode, setIsDrawingMode] = useState(false);

  const [precisionMode, setPrecisionMode] = useState<PrecisionMode>('high_precision');
  const [activeLayer, setActiveLayer] = useState<SpectralLayerKey>('anomaly');
  const [startDate, setStartDate] = useState('2026-09-01');
  const [endDate, setEndDate] = useState('2026-12-04');
  const [maxCloudCover, setMaxCloudCover] = useState(20);
  const [overlayOpacity, setOverlayOpacity] = useState(85);
  const [baseLayer, setBaseLayer] = useState<BaseLayerType>('satellite');

  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId>('scan');
  const [documentResult, setDocumentResult] = useState<DocumentAnalysisResult | null>(null);
  const [selectedDocCandidateId, setSelectedDocCandidateId] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanProgress, setScanProgress] = useState<ScanProgressState | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [activeTrack, setActiveTrack] = useState<'cavities' | 'caches' | 'signature'>('cavities');
  const [selectedCavityId, setSelectedCavityId] = useState<string | null>(null);
  const [selectedCacheId, setSelectedCacheId] = useState<string | null>(null);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [resultsVisible, setResultsVisible] = useState(true);
  const [methodologyOpen, setMethodologyOpen] = useState(false);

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
    setFlyToTrigger({
      center: [target.lat, target.lon],
      zoom: 17,
      nonce: Date.now(),
    });
  }, []);

  const handleSelectCache = useCallback((target: CacheTarget) => {
    setActiveTrack('caches');
    setSelectedCacheId(target.id);
    setFlyToTrigger({
      center: [target.lat, target.lon],
      zoom: 17,
      nonce: Date.now(),
    });
  }, []);

  const handleSelectMatch = useCallback((target: SignatureMatchTarget) => {
    setActiveTrack('signature');
    setSelectedMatchId(target.id);
    setFlyToTrigger({
      center: [target.lat, target.lon],
      zoom: 16,
      nonce: Date.now(),
    });
  }, []);

  const runAnalysis = useCallback(
    async (sceneId?: string, bboxOverride?: BBox) => {
      const scanBbox = bboxOverride ?? bbox;
      setIsAnalyzing(true);
      setErrorMessage(null);
      setIsDrawingMode(false);

      const startedAt = Date.now();
      let currentPhase: ScanProgressState['phase'] = 'pass1_fetch';
      let currentPass1: Pass1Response | null = null;

      // Target total 2-pass verification cycle ~45 seconds (Pass 1 ~18s, Pass 2 ~27s)
      const TARGET_TOTAL_MS = 45000;
      const PASS1_MIN_MS = 18000;

      setScanProgress({
        phase: 'pass1_fetch',
        percent: 4,
        elapsedSec: 0,
        pass1Data: null,
      });

      const timer = window.setInterval(() => {
        const elapsedMs = Date.now() - startedAt;
        const elapsedSec = Math.floor(elapsedMs / 1000);
        const pct = Math.min(96, Math.max(4, Math.round((elapsedMs / TARGET_TOTAL_MS) * 96)));
        setScanProgress({
          phase: currentPhase,
          percent: pct,
          elapsedSec,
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
        });

        currentPass1 = payload1;
        currentPhase = 'pass1_filter';

        const afterPass1Elapsed = Date.now() - startedAt;
        if (afterPass1Elapsed < PASS1_MIN_MS) {
          await waitMs(PASS1_MIN_MS - afterPass1Elapsed);
        }

        currentPhase = 'pass2_verify';
        const payload2 = await scanApi.runPass2({
          scan_id: currentPass1.scan_id,
          precision_mode: precisionMode,
        });

        currentPhase = 'pass2_synthesis';
        const remainingMs = TARGET_TOTAL_MS - (Date.now() - startedAt);
        if (remainingMs > 0) {
          await waitMs(remainingMs);
        }

        setAnalysisResult(payload2);
        setSelectedCavityId(payload2.cavities.targets?.[0]?.id ?? null);
        setSelectedCacheId(payload2.caches.targets?.[0]?.id ?? null);
        setSelectedMatchId(payload2.signature_match?.matches?.[0]?.id ?? null);
        setResultsVisible(true);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Erreur réseau lors de l’analyse.';
        setErrorMessage(msg);
      } finally {
        window.clearInterval(timer);
        setIsAnalyzing(false);
        setScanProgress(null);
      }
    },
    [
      bbox,
      startDate,
      endDate,
      maxCloudCover,
      precisionMode,
      useReferenceMatching,
      parsedReferencePoints,
    ],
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

  const activeDocCandidate = useMemo(
    () =>
      documentResult?.candidates.find((c) => c.id === selectedDocCandidateId) ??
      null,
    [documentResult, selectedDocCandidateId],
  );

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

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="min-h-screen lg:h-screen flex flex-col bg-[#07090E] text-slate-100 overflow-x-hidden lg:overflow-hidden"
    >
      <TopBar
        lang={lang}
        onLanguageChange={handleLanguageChange}
        activeWorkspace={activeWorkspace}
        onWorkspaceChange={setActiveWorkspace}
        onOpenMethodology={() => setMethodologyOpen(true)}
        onRecenterMorocco={handleRecenterMorocco}
        hasResult={Boolean(analysisResult)}
        onToggleResults={() => setResultsVisible((v) => !v)}
        resultsVisible={resultsVisible}
        docCandidatesCount={documentResult?.candidates.length ?? 0}
        authUser={authUser}
        onLogout={handleLogout}
      />

      {activeWorkspace === 'scan' && activeDocCandidate && (
        <div
          data-testid="active-doc-lead-strip"
          className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs z-25"
        >
          <div className="flex items-center gap-2 text-amber-200 min-w-0">
            <span className="font-mono font-bold text-amber-300 shrink-0">
              {activeDocCandidate.id}
            </span>
            <span className="text-slate-400 shrink-0">·</span>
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
              className="px-2.5 py-1 bg-[#0B0F17] hover:bg-slate-800 border border-slate-700 rounded text-[11px] text-slate-200 cursor-pointer transition-colors"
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

      {/* Workspace 2: Documents, Taqyids & Morocco Finder */}
      {activeWorkspace === 'documents' && (
        <main className="flex-1 flex min-h-0 overflow-hidden">
          <DocumentAnalysisView
            lang={lang}
            result={documentResult}
            onResultChange={(res) => {
              setDocumentResult(res);
              setSelectedDocCandidateId(res?.candidates?.[0]?.id ?? null);
            }}
            selectedCandidateId={selectedDocCandidateId}
            onViewCandidateOnMap={handleViewDocumentCandidate}
          />
        </main>
      )}

      {/* Workspace 3: Heritage Studies (Jafr, Awrad & Kachf) */}
      {activeWorkspace === 'heritage' && (
        <main className="flex-1 flex min-h-0 overflow-hidden">
          <HeritageWorkspace
            lang={lang}
            activeTargetLabel={targetLabel}
            activeDocTitle={documentResult?.title ?? null}
          />
        </main>
      )}

      {/* Workspace 1: Scan & 3D Surfer (kept mounted to preserve Leaflet state) */}
      <main
        className={
          activeWorkspace === 'scan'
            ? 'flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden'
            : 'hidden'
        }
      >
        <ControlSidebar
          lang={lang}
          bbox={bbox}
          targetPoint={targetPoint}
          targetLabel={targetLabel}
          gpsInput={gpsInput}
          onGpsInputChange={setGpsInput}
          onNavigateToPoint={handleNavigateToPoint}
          zoneSizeId={zoneSizeId}
          customWidthM={customWidthM}
          customHeightM={customHeightM}
          onZoneSizeChange={handleZoneSizeChange}
          selectedPresetId={selectedPresetId}
          onSelectPreset={handleSelectPreset}
          isDrawingMode={isDrawingMode}
          onToggleDrawingMode={() => setIsDrawingMode((d) => !d)}
          precisionMode={precisionMode}
          onPrecisionModeChange={setPrecisionMode}
          activeLayer={activeLayer}
          onLayerChange={setActiveLayer}
          startDate={startDate}
          endDate={endDate}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          maxCloudCover={maxCloudCover}
          onMaxCloudCoverChange={setMaxCloudCover}
          overlayOpacity={overlayOpacity}
          onOverlayOpacityChange={setOverlayOpacity}
          baseLayer={baseLayer}
          onBaseLayerChange={setBaseLayer}
          referencePointsText={referencePointsText}
          onReferencePointsTextChange={setReferencePointsText}
          parsedReferencePoints={parsedReferencePoints}
          useReferenceMatching={useReferenceMatching}
          onUseReferenceMatchingChange={setUseReferenceMatching}
          onFitReferencePoints={handleFitReferencePoints}
          onResetDefaultReferencePoints={() =>
            setReferencePointsText(DEFAULT_REFERENCE_POINTS_TEXT)
          }
          isAnalyzing={isAnalyzing}
          onAnalyze={() => runAnalysis()}
          presetSelectRef={presetSelectRef}
        />

        <MapStage
          lang={lang}
          bbox={bbox}
          onBboxChange={handleDrawnBboxChange}
          onMapClickCoordinates={handleMapClickCoordinates}
          targetPoint={targetPoint}
          targetLabel={targetLabel}
          baseLayer={baseLayer}
          isDrawingMode={isDrawingMode}
          onDrawingComplete={() => setIsDrawingMode(false)}
          overlayOpacity={overlayOpacity}
          analysisResult={analysisResult}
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
        />

        {analysisResult && resultsVisible && (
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
          />
        )}
      </main>

      <MethodologyModal
        open={methodologyOpen}
        onClose={() => setMethodologyOpen(false)}
        lang={lang}
      />
    </div>
  );
}

export default App;

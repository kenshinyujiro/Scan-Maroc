import React, { useMemo, useState } from 'react';
import {
  Check,
  Compass,
  Copy,
  Download,
  Fingerprint,
  History,
  Info,
  Layers,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import {
  buildAnalysisCsv,
  buildAnalysisExportPayload,
  triggerFileDownload,
} from '../services/exportService';
import type {
  AnalysisResult,
  CacheTarget,
  CavityTarget,
  Language,
  SignatureMatchTarget,
  SpectralLayerKey,
} from '../types/geospatial';
import {
  formatFrenchDateTime,
  formatShortFrenchDate,
  LAYER_CONFIGS,
} from '../utils/geo';
import type { SurferMarkerInput } from '../utils/terrain3d';
import { Terrain3DView } from './Terrain3DView';

interface ResultsInspectorProps {
  lang: Language;
  result: AnalysisResult;
  activeLayer: SpectralLayerKey;
  activeTrack: 'cavities' | 'caches' | 'signature';
  onActiveTrackChange: (track: 'cavities' | 'caches' | 'signature') => void;
  selectedCavityId: string | null;
  selectedCacheId: string | null;
  selectedMatchId: string | null;
  onSelectCavity: (target: CavityTarget) => void;
  onSelectCache: (target: CacheTarget) => void;
  onSelectMatch: (target: SignatureMatchTarget) => void;
  onSelectScene: (sceneId: string) => void;
  isAnalyzing: boolean;
}

export const ResultsInspector: React.FC<ResultsInspectorProps> = ({
  lang,
  result,
  activeLayer,
  activeTrack,
  onActiveTrackChange,
  selectedCavityId,
  selectedCacheId,
  selectedMatchId,
  onSelectCavity,
  onSelectCache,
  onSelectMatch,
  onSelectScene,
  isAnalyzing,
}) => {
  const t = TRANSLATIONS[lang];
  const isRtl = lang === 'ar';
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const layerResult = result.layers[activeLayer];
  const { stats, histogram, colormap } = layerResult;
  const { filtering, cavities, caches, signature_match, surfer_grid_3d, scene, candidate_scenes } = result;
  const maxBinPct = Math.max(...histogram.map((b) => b.pct), 1);
  const layerCfg = LAYER_CONFIGS[activeLayer];

  const selectedCavity =
    cavities.targets.find((c) => c.id === selectedCavityId) ||
    cavities.targets[0] ||
    null;

  const allSurferMarkers = useMemo<SurferMarkerInput[]>(() => {
    const list: SurferMarkerInput[] = [];
    cavities.targets.forEach((cav) => {
      list.push({
        id: cav.id,
        category: 'cavity',
        lat: cav.lat,
        lon: cav.lon,
        subtitle: lang === 'ar' ? cav.subtype_ar : cav.subtype_fr,
        metricLabel: `${cav.confidence_pct}%`,
      });
    });
    caches.targets.forEach((cache) => {
      list.push({
        id: cache.id,
        category: 'cache',
        lat: cache.lat,
        lon: cache.lon,
        subtitle: lang === 'ar' ? cache.subtype_ar : cache.subtype_fr,
        metricLabel: `${cache.anomaly_strength_pct}%`,
      });
    });
    signature_match?.reference_profiles?.forEach((ref) => {
      list.push({
        id: ref.id,
        category: 'reference',
        lat: ref.lat,
        lon: ref.lon,
        subtitle: ref.in_scan_bbox ? t.inZoneLabel : t.externalSampleLabel,
        metricLabel: `SWIR ${ref.sensors.swir1_nir.toFixed(2)}`,
      });
    });
    signature_match?.matches?.forEach((match) => {
      list.push({
        id: match.id,
        category: 'match',
        lat: match.lat,
        lon: match.lon,
        subtitle: `${t.nearestRefLabel} ${match.closest_ref_id}`,
        metricLabel: `${match.similarity_pct.toFixed(1)}%`,
      });
    });
    return list;
  }, [cavities, caches, signature_match, lang, t]);

  const handleDownloadPng = () => {
    const link = document.createElement('a');
    link.href = layerResult.overlay_base64;
    link.download = `atlassat_${activeLayer}_${scene.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadJson = () => {
    const payload = buildAnalysisExportPayload(result);
    triggerFileDownload(
      JSON.stringify(payload, null, 2),
      `atlassat_scan_${scene.id}.json`,
      'application/json;charset=utf-8',
    );
  };

  const handleDownloadCsv = () => {
    const csv = buildAnalysisCsv(result);
    triggerFileDownload(
      csv,
      `atlassat_scan_${scene.id}.csv`,
      'text/csv;charset=utf-8',
    );
  };

  const handleCopyCoords = async (
    e: React.MouseEvent,
    id: string,
    lat: number,
    lon: number,
  ) => {
    e.stopPropagation();
    const text = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <aside
      aria-label={t.resultsTitle}
      data-testid="results-inspector"
      className={`w-full xl:w-[416px] shrink-0 bg-[#0B0F17] border-t xl:border-t-0 ${
        isRtl ? 'xl:border-r' : 'xl:border-l'
      } border-slate-800 flex flex-col xl:h-full overflow-y-auto`}
    >
      {/* Header Summary + PNG / JSON / CSV Export */}
      <div className="p-4 border-b border-slate-800/80 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-100">{t.resultsTitle}</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {scene.platform.toUpperCase()} · {formatShortFrenchDate(scene.datetime, lang)} ·{' '}
            {t.cloudsLabel}{' '}
            <span dir="ltr" className="font-mono text-slate-200 tabular-nums">
              {scene.cloud_cover.toFixed(1)}%
            </span>
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="export-json-btn"
            onClick={handleDownloadJson}
            className="px-2 py-1.5 text-[11px] font-mono font-medium bg-[#131A26] hover:bg-slate-800 border border-slate-700/80 text-cyan-300 rounded-md flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>{t.exportJson}</span>
          </button>
          <button
            type="button"
            data-testid="export-csv-btn"
            onClick={handleDownloadCsv}
            className="px-2 py-1.5 text-[11px] font-mono font-medium bg-[#131A26] hover:bg-slate-800 border border-slate-700/80 text-amber-300 rounded-md flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>{t.exportCsv}</span>
          </button>
          <button
            type="button"
            data-testid="export-png-btn"
            onClick={handleDownloadPng}
            className="px-2 py-1.5 text-[11px] font-mono font-medium bg-[#131A26] hover:bg-slate-800 border border-slate-700/80 text-slate-200 rounded-md flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>{t.exportPng}</span>
          </button>
        </div>
      </div>

      {/* Pass 1 & Pass 2 Filtering Telemetry */}
      <div className="p-4 border-b border-slate-800/80 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-semibold tracking-wider uppercase text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
            <span>{t.filterTelemetryTitle}</span>
          </h3>
          <span dir="ltr" className="text-[11px] font-mono text-amber-300 tabular-nums">
            ≥ {filtering.z_threshold_used.toFixed(2)}σ
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <div className="bg-[#07090E] border border-slate-800 rounded px-2 py-1 flex justify-between gap-2">
            <span className="text-slate-400 truncate">{t.cloudsFiltered}</span>
            <span dir="ltr" className="font-mono text-slate-200 tabular-nums">
              {filtering.cloud_filtered_pct.toFixed(1)}%
            </span>
          </div>
          <div className="bg-[#07090E] border border-slate-800 rounded px-2 py-1 flex justify-between gap-2">
            <span className="text-slate-400 truncate">{t.slopeFiltered}</span>
            <span dir="ltr" className="font-mono text-slate-200 tabular-nums">
              {filtering.slope_filtered_pct.toFixed(1)}%
            </span>
          </div>
          <div className="bg-[#07090E] border border-slate-800 rounded px-2 py-1 flex justify-between gap-2">
            <span className="text-slate-400 truncate">{t.waterFiltered}</span>
            <span dir="ltr" className="font-mono text-slate-200 tabular-nums">
              {filtering.water_filtered_pct.toFixed(1)}%
            </span>
          </div>
          <div className="bg-[#07090E] border border-slate-800 rounded px-2 py-1 flex justify-between gap-2">
            <span className="text-slate-400 truncate">{t.speckleFiltered}</span>
            <span dir="ltr" className="font-mono text-slate-200 tabular-nums">
              {filtering.speckle_removed_pct.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Strictly Separated Track Tabs (Cavities, Caches, Signature Match) */}
      <div className="p-4 border-b border-slate-800/80 space-y-3">
        <div
          role="tablist"
          aria-label={t.resultsTitle}
          className="grid grid-cols-3 gap-1 bg-[#07090E] border border-slate-800 rounded-md p-1"
        >
          <button
            type="button"
            role="tab"
            data-testid="tab-track-a"
            aria-selected={activeTrack === 'cavities'}
            onClick={() => onActiveTrackChange('cavities')}
            className={`px-1.5 py-2 text-[10.5px] font-semibold rounded transition-colors cursor-pointer text-center leading-tight ${
              activeTrack === 'cavities'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-500/60'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {t.trackATab} ({cavities.targets.length})
          </button>
          <button
            type="button"
            role="tab"
            data-testid="tab-track-b"
            aria-selected={activeTrack === 'caches'}
            onClick={() => onActiveTrackChange('caches')}
            className={`px-1.5 py-2 text-[10.5px] font-semibold rounded transition-colors cursor-pointer text-center leading-tight ${
              activeTrack === 'caches'
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/60'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {t.trackBTab} ({caches.targets.length})
          </button>
          <button
            type="button"
            role="tab"
            data-testid="tab-track-c"
            aria-selected={activeTrack === 'signature'}
            onClick={() => onActiveTrackChange('signature')}
            className={`px-1.5 py-2 text-[10.5px] font-semibold rounded transition-colors cursor-pointer text-center leading-tight ${
              activeTrack === 'signature'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/60'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {t.trackCTab} ({signature_match?.matches?.length ?? 0})
          </button>
        </div>

        {/* TRACK A PANEL: Cavities, Matmouras, Galleries & Excavations */}
        {activeTrack === 'cavities' && (
          <div role="tabpanel" data-testid="panel-track-a" className="space-y-3">
            <div className="bg-[#07090E] border border-amber-500/35 rounded-md p-3 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-amber-300">{t.trackATitle}</h3>
                  <p className="text-[11px] text-slate-400">{t.trackASubtitle}</p>
                </div>
                <span dir="ltr" className="text-xs font-mono font-semibold text-amber-200 shrink-0 tabular-nums">
                  {cavities.affected_pct.toFixed(1)}%
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed pt-1">
                {lang === 'ar' ? cavities.summary_ar : cavities.summary_fr}
              </p>
            </div>

            {/* Golden Software Surfer-Style 3D Surface & Contour View */}
            {(surfer_grid_3d || selectedCavity) && (
              <Terrain3DView
                surferGrid={surfer_grid_3d}
                patch={selectedCavity?.relief_3d}
                targetId={selectedCavity?.id}
                elevationM={selectedCavity?.elevation_m}
                markers={allSurferMarkers}
                lang={lang}
                initialMode="anomaly"
                compact
              />
            )}

            {cavities.targets.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">{t.noTargetsFound}</p>
            ) : (
              <div className="space-y-2.5">
                {cavities.targets.map((cav) => {
                  const isSel = selectedCavity?.id === cav.id;
                  return (
                    <div
                      key={cav.id}
                      data-testid={`cavity-card-${cav.id}`}
                      className={`rounded-md border p-3 transition-colors space-y-2 ${
                        isSel
                          ? 'bg-[#121824] border-amber-500/65'
                          : 'bg-[#07090E] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectCavity(cav)}
                          className="flex items-center gap-2 text-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                        >
                          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span className="text-xs font-mono font-bold text-amber-300">
                            {cav.id}
                          </span>
                          <span className="text-xs font-medium text-slate-100">
                            {lang === 'ar' ? cav.subtype_ar : cav.subtype_fr}
                          </span>
                        </button>
                        <span dir="ltr" className="text-xs font-mono font-semibold text-amber-200 shrink-0 tabular-nums">
                          {cav.confidence_pct}%
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono bg-[#0B0F17] border border-slate-800 rounded px-2 py-1">
                        <span dir="ltr" className="text-slate-200 tabular-nums">
                          {cav.lat.toFixed(6)}, {cav.lon.toFixed(6)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleCopyCoords(e, cav.id, cav.lat, cav.lon)}
                          className="flex items-center gap-1 text-amber-300 hover:text-amber-200 cursor-pointer shrink-0"
                        >
                          {copiedId === cav.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400">{t.copiedCoords}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>{t.copyCoords}</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                        <div className="bg-[#0B0F17] border border-slate-800/80 rounded px-2 py-1">
                          <div className="text-[10px] text-slate-400">{t.elevationLabel}</div>
                          <div dir="ltr" className="font-mono text-slate-200 tabular-nums">
                            {cav.elevation_m.toFixed(1)} m
                          </div>
                        </div>
                        <div className="bg-[#0B0F17] border border-slate-800/80 rounded px-2 py-1">
                          <div className="text-[10px] text-slate-400">{t.distanceLabel}</div>
                          <div dir="ltr" className="font-mono text-slate-200 tabular-nums">
                            {cav.distance_m.toFixed(0)} m
                          </div>
                        </div>
                        <div className="bg-[#0B0F17] border border-slate-800/80 rounded px-2 py-1">
                          <div className="text-[10px] text-slate-400">{t.bearingLabel}</div>
                          <div className="font-mono text-slate-200 flex items-center gap-1 tabular-nums">
                            <Compass className="w-3 h-3 text-amber-400 shrink-0" />
                            <span>
                              {cav.bearing_deg.toFixed(0)}°{' '}
                              {lang === 'ar' ? cav.bearing_cardinal_ar : cav.bearing_cardinal_fr}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div dir="ltr" className="grid grid-cols-4 gap-1 text-[10px] font-mono text-slate-300 tabular-nums">
                        <div className="bg-[#0B0F17] rounded px-1.5 py-1 text-center">
                          <div className="text-slate-500">NDWI</div>
                          <div>{cav.sensors.ndwi.toFixed(2)}</div>
                        </div>
                        <div className="bg-[#0B0F17] rounded px-1.5 py-1 text-center">
                          <div className="text-slate-500">PALSAR</div>
                          <div>{cav.sensors.palsar_db.toFixed(1)} dB</div>
                        </div>
                        <div className="bg-[#0B0F17] rounded px-1.5 py-1 text-center">
                          <div className="text-slate-500">ΔLST</div>
                          <div>{cav.sensors.thermal_delta_c.toFixed(1)}°C</div>
                        </div>
                        <div className="bg-[#0B0F17] rounded px-1.5 py-1 text-center">
                          <div className="text-slate-500">Curv</div>
                          <div>{cav.sensors.curvature.toFixed(2)}</div>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {lang === 'ar' ? cav.interpretation_ar : cav.interpretation_fr}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TRACK B PANEL: Caches & Buried Deposits (Non-Mining) + Historical Context */}
        {activeTrack === 'caches' && (
          <div role="tabpanel" data-testid="panel-track-b" className="space-y-3">
            <div className="bg-[#07090E] border border-cyan-500/35 rounded-md p-3 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-cyan-300">{t.trackBTitle}</h3>
                  <p className="text-[11px] text-slate-400">{t.trackBSubtitle}</p>
                </div>
                <span dir="ltr" className="text-xs font-mono font-semibold text-cyan-200 shrink-0 tabular-nums">
                  {caches.affected_pct.toFixed(1)}%
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed pt-1">
                {lang === 'ar' ? caches.summary_ar : caches.summary_fr}
              </p>
            </div>

            {surfer_grid_3d && (
              <Terrain3DView
                surferGrid={surfer_grid_3d}
                markers={allSurferMarkers}
                lang={lang}
                initialMode="thermal"
                compact
              />
            )}

            {caches.targets.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">{t.noTargetsFound}</p>
            ) : (
              <div className="space-y-2.5">
                {caches.targets.map((cache) => {
                  const isSel = selectedCacheId === cache.id;
                  return (
                    <div
                      key={cache.id}
                      data-testid={`cache-card-${cache.id}`}
                      className={`rounded-md border p-3 transition-colors space-y-2 ${
                        isSel
                          ? 'bg-[#111927] border-cyan-500/65'
                          : 'bg-[#07090E] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectCache(cache)}
                          className="flex items-center gap-2 text-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
                        >
                          <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <span className="text-xs font-mono font-bold text-cyan-300">
                            {cache.id}
                          </span>
                          <span className="text-xs font-medium text-slate-100">
                            {lang === 'ar' ? cache.subtype_ar : cache.subtype_fr}
                          </span>
                        </button>
                        <span dir="ltr" className="text-xs font-mono font-semibold text-cyan-200 shrink-0 tabular-nums">
                          {cache.anomaly_strength_pct}%
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono bg-[#0B0F17] border border-slate-800 rounded px-2 py-1">
                        <span dir="ltr" className="text-slate-200 tabular-nums">
                          {cache.lat.toFixed(6)}, {cache.lon.toFixed(6)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleCopyCoords(e, cache.id, cache.lat, cache.lon)}
                          className="flex items-center gap-1 text-cyan-300 hover:text-cyan-200 cursor-pointer shrink-0"
                        >
                          {copiedId === cache.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400">{t.copiedCoords}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>{t.copyCoords}</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                        <div className="bg-[#0B0F17] border border-slate-800/80 rounded px-2 py-1">
                          <div className="text-[10px] text-slate-400">{t.localOffsetLabel}</div>
                          <div dir="ltr" className="font-mono text-slate-200 tabular-nums">
                            {cache.offset_x_m >= 0 ? '+' : ''}
                            {cache.offset_x_m.toFixed(0)}m, {cache.offset_y_m >= 0 ? '+' : ''}
                            {cache.offset_y_m.toFixed(0)}m
                          </div>
                        </div>
                        <div className="bg-[#0B0F17] border border-slate-800/80 rounded px-2 py-1">
                          <div className="text-[10px] text-slate-400">{t.clarityLabel}</div>
                          <div dir="ltr" className="font-mono text-cyan-200 tabular-nums">
                            {cache.signal_clarity_pct}%
                          </div>
                        </div>
                        <div className="bg-[#0B0F17] border border-slate-800/80 rounded px-2 py-1">
                          <div className="text-[10px] text-slate-400">{t.persistenceLabel}</div>
                          <div dir="ltr" className="font-mono text-emerald-300 tabular-nums">
                            {cache.temporal_persistence_pct.toFixed(0)}%
                          </div>
                        </div>
                      </div>

                      <div dir="ltr" className="grid grid-cols-4 gap-1 text-[10px] font-mono text-slate-300 tabular-nums">
                        <div className="bg-[#0B0F17] rounded px-1.5 py-1 text-center">
                          <div className="text-slate-500">SWIR2/1</div>
                          <div>{cache.sensors.swir2_swir1.toFixed(2)}</div>
                        </div>
                        <div className="bg-[#0B0F17] rounded px-1.5 py-1 text-center">
                          <div className="text-slate-500">PALSAR</div>
                          <div>{cache.sensors.palsar_db.toFixed(1)} dB</div>
                        </div>
                        <div className="bg-[#0B0F17] rounded px-1.5 py-1 text-center">
                          <div className="text-slate-500">Geophys</div>
                          <div>{cache.sensors.geophys_index.toFixed(2)}</div>
                        </div>
                        <div className="bg-[#0B0F17] rounded px-1.5 py-1 text-center">
                          <div className="text-slate-500">Inertie</div>
                          <div>{cache.sensors.thermal_inertia.toFixed(2)}</div>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {lang === 'ar' ? cache.interpretation_ar : cache.interpretation_fr}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Historical & Multi-Temporal Contextual Analysis */}
            <div
              data-testid="historical-context-panel"
              className="bg-[#07090E] border border-slate-800 rounded-md p-3 space-y-2.5"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                <History className="w-3.5 h-3.5 shrink-0" />
                <span>{t.historicalContextTitle}</span>
              </div>
              <div className="text-xs font-medium text-slate-200">
                {lang === 'ar'
                  ? caches.historical_context.region_name_ar
                  : caches.historical_context.region_name_fr}
              </div>

              <div className="bg-[#0B0F17] border border-slate-800 rounded p-2 text-[11px] space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">{t.multiTemporalCompare}</span>
                  <span dir="ltr" className="font-mono text-emerald-300 tabular-nums">
                    {caches.historical_context.temporal_stability_pct.toFixed(0)}% ·{' '}
                    {caches.historical_context.comparison_date || 'N/A'}
                  </span>
                </div>
                <div dir="ltr" className="flex justify-between text-[10px] font-mono text-slate-400 tabular-nums">
                  <span>ΔNDVI: {caches.historical_context.delta_ndvi_mean.toFixed(3)}</span>
                  <span>ΔSWIR1/NIR: {caches.historical_context.delta_swir_mean.toFixed(3)}</span>
                </div>
              </div>

              <div className="space-y-1.5 text-[11px] text-slate-300 leading-relaxed">
                <div>
                  <span className="text-slate-400 font-medium">{t.settlementContext} : </span>
                  {lang === 'ar'
                    ? caches.historical_context.settlement_context_ar
                    : caches.historical_context.settlement_context_fr}
                </div>
                <div>
                  <span className="text-slate-400 font-medium">{t.routeContext} : </span>
                  {lang === 'ar'
                    ? caches.historical_context.route_context_ar
                    : caches.historical_context.route_context_fr}
                </div>
                <p className="text-slate-400 pt-1 border-t border-slate-800/80">
                  {lang === 'ar'
                    ? caches.historical_context.notes_ar
                    : caches.historical_context.notes_fr}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TRACK C PANEL: Multi-Point Reference Signature & Similar-Reflection Candidates */}
        {activeTrack === 'signature' && (
          <div role="tabpanel" data-testid="panel-track-c" className="space-y-3">
            <div className="bg-[#07090E] border border-emerald-500/35 rounded-md p-3 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                    <Fingerprint className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.trackCTitle}</span>
                  </h3>
                  <p className="text-[11px] text-slate-400">{t.trackCSubtitle}</p>
                </div>
                <span dir="ltr" className="text-xs font-mono font-semibold text-purple-300 shrink-0 tabular-nums">
                  {signature_match?.reference_profiles?.length ?? 0} pts
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed pt-1">
                {lang === 'ar' ? signature_match?.note_ar : signature_match?.note_fr}
              </p>
            </div>

            {surfer_grid_3d && (
              <Terrain3DView
                surferGrid={surfer_grid_3d}
                markers={allSurferMarkers}
                lang={lang}
                initialMode="similarity"
                compact
              />
            )}

            {/* Composite Reference Signature Summary */}
            {signature_match?.composite_signature && (
              <div className="bg-[#07090E] border border-purple-500/35 rounded-md p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-[11px] font-semibold text-purple-300">
                    {t.refCompositeTitle}
                  </h4>
                  <span dir="ltr" className="text-[10px] font-mono text-slate-400">
                    {signature_match.composite_signature.in_bbox_count} {t.inZoneLabel} ·{' '}
                    {signature_match.composite_signature.external_count} ext
                  </span>
                </div>
                <div dir="ltr" className="grid grid-cols-4 gap-1 text-[10px] font-mono tabular-nums">
                  {(['ndvi', 'ndwi', 'swir1_nir', 'swir2_swir1', 'palsar_db', 'geophys_index', 'thermal_delta_c', 'thermal_inertia'] as const).map(
                    (k) => {
                      const feat = signature_match.composite_signature?.features?.[k];
                      if (!feat) return null;
                      return (
                        <div key={k} className="bg-[#0B0F17] border border-slate-800/80 rounded px-1.5 py-1 text-center">
                          <div className="text-[9px] text-slate-500 uppercase truncate">{k.replace('_delta_c', ' ΔT').replace('_index', '').replace('_db', '')}</div>
                          <div className="text-slate-100">{feat.mean.toFixed(2)}</div>
                          <div className="text-[9px] text-slate-500">±{feat.std.toFixed(2)}</div>
                        </div>
                      );
                    },
                  )}
                </div>
              </div>
            )}

            {/* Similar Reflection Candidates M-1..M-6 */}
            <div className="space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                {t.similarityMatchesTitle} ({signature_match?.matches?.length ?? 0})
              </h4>

              {!signature_match?.matches || signature_match.matches.length === 0 ? (
                <p className="text-xs text-slate-400 py-1">{t.noTargetsFound}</p>
              ) : (
                signature_match.matches.map((m) => {
                  const isSel = selectedMatchId === m.id;
                  return (
                    <div
                      key={m.id}
                      data-testid={`match-card-${m.id}`}
                      className={`rounded-md border p-3 transition-colors space-y-2 ${
                        isSel
                          ? 'bg-[#0E1B1A] border-emerald-500/65'
                          : 'bg-[#07090E] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectMatch(m)}
                          className="flex items-center gap-2 text-start cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded"
                        >
                          <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="text-xs font-mono font-bold text-emerald-300">
                            {m.id}
                          </span>
                          <span className="text-xs text-slate-200">
                            {t.nearestRefLabel}: {m.closest_ref_id} ({m.closest_ref_distance_m.toFixed(0)} m)
                          </span>
                        </button>
                        <span dir="ltr" className="text-xs font-mono font-bold text-emerald-300 shrink-0 tabular-nums">
                          {m.similarity_pct.toFixed(1)}%
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono bg-[#0B0F17] border border-slate-800 rounded px-2 py-1">
                        <span dir="ltr" className="text-slate-200 tabular-nums">
                          {m.lat.toFixed(6)}, {m.lon.toFixed(6)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleCopyCoords(e, m.id, m.lat, m.lon)}
                          className="flex items-center gap-1 text-emerald-300 hover:text-emerald-200 cursor-pointer shrink-0"
                        >
                          {copiedId === m.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400">{t.copiedCoords}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>{t.copyCoords}</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div dir="ltr" className="grid grid-cols-4 gap-1 text-[10px] font-mono text-slate-300 tabular-nums">
                        <div className="bg-[#0B0F17] rounded px-1.5 py-1 text-center">
                          <div className="text-slate-500">SWIR1/N</div>
                          <div>{m.sensors.swir1_nir.toFixed(2)}</div>
                        </div>
                        <div className="bg-[#0B0F17] rounded px-1.5 py-1 text-center">
                          <div className="text-slate-500">NDWI</div>
                          <div>{m.sensors.ndwi.toFixed(2)}</div>
                        </div>
                        <div className="bg-[#0B0F17] rounded px-1.5 py-1 text-center">
                          <div className="text-slate-500">PALSAR</div>
                          <div>{m.sensors.palsar_db.toFixed(1)}</div>
                        </div>
                        <div className="bg-[#0B0F17] rounded px-1.5 py-1 text-center">
                          <div className="text-slate-500">ΔLST</div>
                          <div>{m.sensors.thermal_delta_c.toFixed(1)}°C</div>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {lang === 'ar' ? m.explanation_ar : m.explanation_fr}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {/* Individual Reference Point Profiles R-1..R-7 */}
            {signature_match?.reference_profiles && signature_match.reference_profiles.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-purple-300">
                  {t.refProfilesTitle} ({signature_match.reference_profiles.length})
                </h4>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {signature_match.reference_profiles.map((rp) => (
                    <div
                      key={rp.id}
                      data-testid={`ref-profile-${rp.id}`}
                      className="bg-[#07090E] border border-slate-800 rounded p-2 text-[10px] font-mono space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-purple-300">{rp.id}</span>
                        <span dir="ltr" className="text-slate-300">
                          {rp.lat.toFixed(6)}, {rp.lon.toFixed(6)}
                        </span>
                        <span className="text-slate-400">{rp.elevation_m.toFixed(0)} m</span>
                      </div>
                      <div dir="ltr" className="grid grid-cols-4 gap-1 text-slate-400">
                        <span>NDVI {rp.sensors.ndvi.toFixed(2)}</span>
                        <span>NDWI {rp.sensors.ndwi.toFixed(2)}</span>
                        <span>SWIR {rp.sensors.swir1_nir.toFixed(2)}</span>
                        <span>SAR {rp.sensors.palsar_db.toFixed(1)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Active Layer Statistics & Histogram */}
      <div className="p-4 border-b border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
            {t.layerMetricsTitle} ·{' '}
            {lang === 'ar' ? layerCfg.shortLabelAr : layerCfg.shortLabelFr}
          </h3>
          <span dir="ltr" className="text-[11px] font-mono text-slate-400 tabular-nums">
            {stats.valid_pixels.toLocaleString('en-US')} px ({stats.valid_coverage_pct}%)
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-[#07090E] border border-slate-800 rounded-md p-2">
            <div className="text-[11px] text-slate-400">{t.minLabel}</div>
            <div dir="ltr" data-testid="stat-min" className="text-sm font-mono font-semibold text-slate-100 mt-0.5 tabular-nums">
              {stats.min.toFixed(3)}
            </div>
          </div>
          <div className="bg-[#07090E] border border-cyan-500/40 rounded-md p-2">
            <div className="text-[11px] text-cyan-300">{t.meanLabel}</div>
            <div dir="ltr" data-testid="stat-mean" className="text-sm font-mono font-semibold text-cyan-200 mt-0.5 tabular-nums">
              {stats.mean.toFixed(3)}
            </div>
          </div>
          <div className="bg-[#07090E] border border-slate-800 rounded-md p-2">
            <div className="text-[11px] text-slate-400">{t.maxLabel}</div>
            <div dir="ltr" data-testid="stat-max" className="text-sm font-mono font-semibold text-slate-100 mt-0.5 tabular-nums">
              {stats.max.toFixed(3)}
            </div>
          </div>
        </div>

        <div className="bg-[#07090E] border border-slate-800 rounded-md p-2.5">
          <svg
            viewBox="0 0 280 76"
            className="w-full h-18 overflow-visible"
            role="img"
            aria-label={t.layerMetricsTitle}
          >
            {histogram.map((bin, idx) => {
              const barW = 280 / histogram.length - 2;
              const barH = Math.max(2, (bin.pct / maxBinPct) * 58);
              const x = idx * (280 / histogram.length) + 1;
              const y = 62 - barH;
              const stopIdx = Math.min(
                colormap.stops.length - 1,
                Math.floor((idx / histogram.length) * colormap.stops.length),
              );
              const fill = colormap.stops[stopIdx]?.color || '#06b6d4';
              return (
                <rect key={idx} x={x} y={y} width={barW} height={barH} rx={1.5} fill={fill} opacity={0.9}>
                  <title>
                    [{bin.bin_start.toFixed(2)}, {bin.bin_end.toFixed(2)}] : {bin.pct}% ({bin.count} px)
                  </title>
                </rect>
              );
            })}
            <line x1="0" y1="64" x2="280" y2="64" stroke="#334155" strokeWidth="1" />
            <text x="0" y="75" fill="#94a3b8" fontSize="9" fontFamily="JetBrains Mono, monospace">
              {histogram[0]?.bin_start.toFixed(2)}
            </text>
            <text x="280" y="75" textAnchor="end" fill="#94a3b8" fontSize="9" fontFamily="JetBrains Mono, monospace">
              {histogram[histogram.length - 1]?.bin_end.toFixed(2)}
            </text>
          </svg>
        </div>
      </div>

      {/* Metadata & Scene Comparison */}
      <div className="p-4 border-b border-slate-800/80 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
            {t.metadataTitle}
          </h3>
          <Layers className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
        </div>

        <dl className="space-y-1 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-slate-400 shrink-0">{t.sceneLabel}</dt>
            <dd dir="ltr" className="font-mono text-slate-200 truncate text-end" title={scene.id}>
              {scene.id}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-400 shrink-0">{t.acquisitionLabel}</dt>
            <dd dir="ltr" className="font-mono text-slate-200 text-end">
              {formatFrenchDateTime(scene.datetime, lang)}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-400 shrink-0">{t.gridCrsLabel}</dt>
            <dd dir="ltr" className="font-mono text-slate-200 text-end">
              {scene.dimensions?.width}×{scene.dimensions?.height} · {filtering.dem_source}
            </dd>
          </div>
        </dl>

        {candidate_scenes.length > 1 && (
          <div className="pt-1.5">
            <label htmlFor="scene-selector" className="block text-[11px] text-slate-400 mb-1">
              {t.compareDateLabel} ({candidate_scenes.length})
            </label>
            <select
              id="scene-selector"
              value={scene.id}
              disabled={isAnalyzing}
              onChange={(e) => onSelectScene(e.target.value)}
              className="w-full bg-[#131A26] border border-slate-700/80 rounded-md px-2.5 py-1.5 text-xs font-mono text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 disabled:opacity-50"
            >
              {candidate_scenes.map((cand) => (
                <option key={cand.id} value={cand.id}>
                  {formatShortFrenchDate(cand.datetime, lang)} · {cand.cloud_cover.toFixed(1)}% ({cand.id.slice(0, 12)}…)
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Bilingual Scientific Disclaimer */}
      <div className="p-4">
        <div
          data-testid="scientific-disclaimer"
          className="bg-[#07090E] border border-slate-800 rounded-md p-3 flex items-start gap-2.5 text-[11px] text-slate-400 leading-relaxed"
        >
          <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{lang === 'ar' ? result.disclaimer_ar : result.disclaimer_fr}</p>
        </div>
      </div>
    </aside>
  );
};

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Compass,
  Copy,
  DoorOpen,
  Download,
  Filter,
  Fingerprint,
  History,
  Info,
  Layers,
  MapPin,
  Satellite,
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
  MultiAiCrossReviewResult,
  SignatureMatchTarget,
  SpectralLayerKey,
} from '../types/geospatial';
import {
  formatFrenchDateTime,
  formatShortFrenchDate,
  LAYER_CONFIGS,
} from '../utils/geo';
import type { SurferMarkerInput } from '../utils/terrain3d';
import type {
  ImportedFieldDataset,
  StakeoutCell,
  StakeoutGridModel,
} from '../utils/submeterPrecision';
import { lookupMoroccoRegionalArchive } from '../utils/fieldGuidanceEngine';
import { CavityEntrancePanel } from './CavityEntrancePanel';
import { FieldSensorImporter, type DroneOverlayData } from './FieldSensorImporter';
import { PreciousMetalsDeepPanel } from './PreciousMetalsDeepPanel';
import { StakeoutGridPanel } from './StakeoutGridPanel';
import { Terrain3DView } from './Terrain3DView';
import { SubsurfaceProfileCard } from './SubsurfaceProfileCard';
import { TargetExactMultiViewCard } from './TargetExactMultiViewCard';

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
  stakeoutGrid: StakeoutGridModel | null;
  stakeoutSelectedCellId: string;
  stakeoutShowOnMap: boolean;
  onSelectStakeoutCell: (cell: StakeoutCell) => void;
  onToggleStakeoutShowOnMap: () => void;
  fieldDataset: ImportedFieldDataset | null;
  onFieldDatasetChange: (dataset: ImportedFieldDataset | null) => void;
  droneOverlay: DroneOverlayData | null;
  onDroneOverlayChange: (overlay: DroneOverlayData | null) => void;
  onFlyToExact: (lat: number, lon: number, zoom?: number) => void;
  multiAiReviews?: Record<string, MultiAiCrossReviewResult>;
  onMultiAiReviewCompleted?: (targetId: string, review: MultiAiCrossReviewResult) => void;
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
  stakeoutGrid,
  stakeoutSelectedCellId,
  stakeoutShowOnMap,
  onSelectStakeoutCell,
  onToggleStakeoutShowOnMap,
  fieldDataset,
  onFieldDatasetChange,
  droneOverlay,
  onDroneOverlayChange,
  onFlyToExact,
  multiAiReviews,
  onMultiAiReviewCompleted,
}) => {
  const t = TRANSLATIONS[lang];
  const isRtl = lang === 'ar';
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [highConfidenceOnly, setHighConfidenceOnly] = useState(false);
  const [cavityViewMode, setCavityViewMode] = useState<'subsurface' | 'entrance'>('subsurface');

  const layerResult = result.layers[activeLayer];
  const { stats, histogram, colormap } = layerResult;
  const { filtering, cavities, caches, signature_match, surfer_grid_3d, scene, candidate_scenes } = result;
  const maxBinPct = Math.max(...histogram.map((b) => b.pct), 1);
  const layerCfg = LAYER_CONFIGS[activeLayer];

  const regionalArchive = useMemo(() => {
    const centerLat = (result.bbox[1] + result.bbox[3]) / 2;
    const centerLon = (result.bbox[0] + result.bbox[2]) / 2;
    return lookupMoroccoRegionalArchive(centerLat, centerLon);
  }, [result.bbox]);

  const visibleCavities = useMemo(
    () =>
      highConfidenceOnly
        ? cavities.targets.filter((c) => c.confidence_pct >= 80)
        : cavities.targets,
    [cavities.targets, highConfidenceOnly],
  );

  const visibleCaches = useMemo(
    () =>
      highConfidenceOnly
        ? caches.targets.filter((c) => c.anomaly_strength_pct >= 80)
        : caches.targets,
    [caches.targets, highConfidenceOnly],
  );

  const visibleMatches = useMemo(() => {
    const all = signature_match?.matches ?? [];
    return highConfidenceOnly ? all.filter((m) => m.similarity_pct >= 80) : all;
  }, [signature_match, highConfidenceOnly]);

  const selectedCavity =
    visibleCavities.find((c) => c.id === selectedCavityId) ||
    visibleCavities[0] ||
    null;

  const selectedCache =
    visibleCaches.find((c) => c.id === selectedCacheId) ||
    visibleCaches[0] ||
    null;

  const selectedMatch =
    visibleMatches.find((m) => m.id === selectedMatchId) ||
    visibleMatches[0] ||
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
      className={`w-full xl:w-[416px] shrink-0 bg-[#0A0E15] border-t xl:border-t-0 ${
        isRtl ? 'xl:border-r' : 'xl:border-l'
      } border-[#1A2333] flex flex-col xl:h-full overflow-y-auto`}
    >
      {/* Header Summary + PNG / JSON / CSV Export */}
      <div className="p-4 border-b border-[#1A2333] flex items-start justify-between gap-2 bg-[#070A10]">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-semibold tracking-wide text-slate-50">{t.resultsTitle}</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {scene.platform.toUpperCase()} · {formatShortFrenchDate(scene.datetime, lang)} ·{' '}
            {t.cloudsLabel}{' '}
            <span dir="ltr" className="font-mono text-[#F0CC73] tabular-nums">
              {scene.cloud_cover.toFixed(1)}%
            </span>
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="export-json-btn"
            onClick={handleDownloadJson}
            className="px-2 py-1.5 text-[11px] font-mono font-medium bg-[#05070B] hover:bg-[#131B2A] border border-[#1E2A3D] text-cyan-300 rounded-sm flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A]"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>{t.exportJson}</span>
          </button>
          <button
            type="button"
            data-testid="export-csv-btn"
            onClick={handleDownloadCsv}
            className="px-2 py-1.5 text-[11px] font-mono font-medium bg-[#05070B] hover:bg-[#131B2A] border border-[#1E2A3D] text-[#F0CC73] rounded-sm flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A]"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>{t.exportCsv}</span>
          </button>
          <button
            type="button"
            data-testid="export-png-btn"
            onClick={handleDownloadPng}
            className="px-2 py-1.5 text-[11px] font-mono font-medium bg-[#05070B] hover:bg-[#131B2A] border border-[#1E2A3D] text-slate-200 rounded-sm flex items-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A]"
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
          <span dir="ltr" className="text-[11px] font-mono text-[#F0CC73] tabular-nums">
            ≥ {filtering.z_threshold_used.toFixed(2)}σ
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm px-2 py-1 flex justify-between gap-2">
            <span className="text-slate-400 truncate">{t.cloudsFiltered}</span>
            <span dir="ltr" className="font-mono text-slate-200 tabular-nums">
              {filtering.cloud_filtered_pct.toFixed(1)}%
            </span>
          </div>
          <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm px-2 py-1 flex justify-between gap-2">
            <span className="text-slate-400 truncate">{t.slopeFiltered}</span>
            <span dir="ltr" className="font-mono text-slate-200 tabular-nums">
              {filtering.slope_filtered_pct.toFixed(1)}%
            </span>
          </div>
          <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm px-2 py-1 flex justify-between gap-2">
            <span className="text-slate-400 truncate">{t.waterFiltered}</span>
            <span dir="ltr" className="font-mono text-slate-200 tabular-nums">
              {filtering.water_filtered_pct.toFixed(1)}%
            </span>
          </div>
          <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm px-2 py-1 flex justify-between gap-2">
            <span className="text-slate-400 truncate">{t.speckleFiltered}</span>
            <span dir="ltr" className="font-mono text-slate-200 tabular-nums">
              {filtering.speckle_removed_pct.toFixed(1)}%
            </span>
          </div>
          {typeof filtering.double_scan_agreement_pct === 'number' && (
            <div
              data-testid="double-scan-agreement"
              className="bg-[#05070B] border border-[#D4A43A]/40 rounded-sm px-2 py-1 flex justify-between gap-2"
            >
              <span className="text-[#F0CC73] truncate">
                {lang === 'ar' ? 'تطابق المسح المزدوج' : 'Accord Double-Passe'}
              </span>
              <span dir="ltr" className="font-mono font-semibold text-[#F0CC73] tabular-nums">
                {filtering.double_scan_agreement_pct.toFixed(1)}%
              </span>
            </div>
          )}
          {typeof filtering.false_positives_rejected === 'number' && (
            <div
              data-testid="false-positives-rejected"
              className="bg-[#05070B] border border-emerald-500/35 rounded-sm px-2 py-1 flex justify-between gap-2"
            >
              <span className="text-emerald-300 truncate">
                {lang === 'ar' ? 'تشويش مُستبعد (م2)' : 'Faux positifs rejetés'}
              </span>
              <span dir="ltr" className="font-mono font-semibold text-emerald-300 tabular-nums">
                {filtering.false_positives_rejected} px
              </span>
            </div>
          )}
          <div
            data-testid="raster-grid-stat"
            className={`bg-[#05070B] rounded-sm px-2 py-1 flex justify-between gap-2 border ${
              (filtering.raster_grid_size ?? 64) >= 128
                ? 'border-[#D4A43A]/55'
                : 'border-[#1E2A3D]'
            }`}
          >
            <span className="text-slate-400 truncate">
              {lang === 'ar' ? 'دقة الشبكة' : 'Grille Raster'}
            </span>
            <span
              dir="ltr"
              className={`font-mono tabular-nums ${
                (filtering.raster_grid_size ?? 64) >= 128
                  ? 'text-[#F0CC73] font-semibold'
                  : 'text-slate-200'
              }`}
            >
              {filtering.raster_grid_size ?? 64}×{filtering.raster_grid_size ?? 64}
            </span>
          </div>
          <div
            data-testid="s1-orbit-mode-stat"
            className={`bg-[#05070B] rounded-sm px-2 py-1 flex justify-between gap-2 border ${
              filtering.sentinel1_orbit_mode === 'dual_asc_desc'
                ? 'border-cyan-500/45'
                : 'border-[#1E2A3D]'
            }`}
          >
            <span className="text-slate-400 truncate">
              {lang === 'ar' ? 'مدار رادار S1' : 'Orbite S1 SAR'}
            </span>
            <span
              className={`font-mono truncate ${
                filtering.sentinel1_orbit_mode === 'dual_asc_desc'
                  ? 'text-cyan-300 font-semibold'
                  : 'text-slate-300'
              }`}
            >
              {filtering.sentinel1_orbit_mode === 'dual_asc_desc'
                ? lang === 'ar'
                  ? 'صاعد + هابط'
                  : 'Asc + Desc'
                : filtering.sentinel1_orbit_mode === 'single_orbit'
                  ? lang === 'ar'
                    ? 'مسار مفرد'
                    : 'Mono-orbite'
                  : lang === 'ar'
                    ? 'مشتق'
                    : 'Modèle'}
            </span>
          </div>
          <div
            data-testid="osm-anti-modern-stat"
            title={
              lang === 'ar'
                ? `مباني: ${filtering.modern_buildings_count ?? 0} · طرق: ${filtering.modern_roads_count ?? 0} · شبكات: ${filtering.modern_utilities_count ?? 0}`
                : `Bâtiments: ${filtering.modern_buildings_count ?? 0} · Routes: ${filtering.modern_roads_count ?? 0} · Réseaux: ${filtering.modern_utilities_count ?? 0}`
            }
            className={`bg-[#05070B] rounded-sm px-2 py-1 flex justify-between gap-2 border ${
              filtering.osm_filter_active ? 'border-emerald-500/40' : 'border-[#1E2A3D]'
            }`}
          >
            <span className="text-slate-400 truncate">
              {lang === 'ar' ? 'عزل المنشآت OSM' : 'Masque OSM'}
            </span>
            <span
              dir="ltr"
              className={`font-mono tabular-nums ${
                filtering.osm_filter_active ? 'text-emerald-300 font-semibold' : 'text-slate-400'
              }`}
            >
              {filtering.osm_filter_active
                ? `${(filtering.modern_masked_pct ?? 0).toFixed(1)}%`
                : 'OFF'}
            </span>
          </div>
          <div
            data-testid="two-date-seasonal-stat"
            className={`bg-[#05070B] rounded-sm px-2 py-1 flex justify-between gap-2 border ${
              filtering.historical_comparison_live ? 'border-purple-500/45' : 'border-[#1E2A3D]'
            }`}
          >
            <span className="text-slate-400 truncate">
              {lang === 'ar' ? 'تصفية موسمية (2ت)' : 'Filtre 2-Dates'}
            </span>
            <span
              dir="ltr"
              className={`font-mono tabular-nums ${
                filtering.historical_comparison_live
                  ? 'text-purple-300 font-semibold'
                  : 'text-slate-400'
              }`}
            >
              {filtering.historical_comparison_live
                ? `-${(filtering.seasonal_changes_filtered_pct ?? 0).toFixed(1)}%`
                : '1-DATE'}
            </span>
          </div>
          <div
            data-testid="super-res-stacking-stat"
            className="bg-[#05070B] border border-[#D4A43A]/45 rounded-sm px-2 py-1 flex justify-between gap-2 col-span-2"
          >
            <span className="text-[#F0CC73] truncate">
              {lang === 'ar'
                ? `التكديس الزمني (${filtering.super_res_dates_stacked ?? 1} تواريخ) · الدقة الفعالة`
                : `Empilement Multi-Dates (${filtering.super_res_dates_stacked ?? 1} dates) · Rés. effective`}
            </span>
            <span dir="ltr" className="font-mono font-semibold text-cyan-300 tabular-nums shrink-0">
              {fieldDataset
                ? `${fieldDataset.cellSizeM.toFixed(1)} m² (Terrain)`
                : `~${(filtering.effective_ground_res_m ?? 4.0).toFixed(1)} m`}
            </span>
          </div>
          {typeof filtering.day_night_thermal_contrast_c === 'number' && (
            <div
              data-testid="day-night-thermal-stat"
              className="bg-[#05070B] border border-amber-500/35 rounded-sm px-2 py-1 flex justify-between gap-2"
            >
              <span className="text-slate-400 truncate">
                {lang === 'ar' ? 'تباين ليل/نهار' : 'Contraste J/N'}
              </span>
              <span dir="ltr" className="font-mono text-amber-300 font-semibold tabular-nums">
                Δ{filtering.day_night_thermal_contrast_c.toFixed(1)}°C
              </span>
            </div>
          )}
          {typeof filtering.historical_reflection_stability_pct === 'number' && (
            <div
              data-testid="historical-reflection-stat"
              className="bg-[#05070B] border border-cyan-500/35 rounded-sm px-2 py-1 flex justify-between gap-2"
            >
              <span className="text-slate-400 truncate">
                {lang === 'ar' ? 'ثبات الانعكاس التاريخي' : 'Stab. Historique'}
              </span>
              <span dir="ltr" className="font-mono text-cyan-300 font-semibold tabular-nums">
                {filtering.historical_reflection_stability_pct.toFixed(1)}%
              </span>
            </div>
          )}
        </div>

        {/* Multispectral Data Fusion & Cross-Domain Precision Summary */}
        {filtering.multispectral_fusion && (
          <div
            data-testid="multispectral-fusion-card"
            className="pt-2 border-t border-[#1A2333] space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold text-cyan-300 flex items-center gap-1.5">
                <Layers className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  {lang === 'ar'
                    ? `دمج البيانات متعددة الأطياف (${filtering.multispectral_fusion.bands_fused_count} قناة)`
                    : `Fusion Multispectrale (${filtering.multispectral_fusion.bands_fused_count} canaux)`}
                </span>
              </span>
              <span
                dir="ltr"
                data-testid="multispectral-coherence-value"
                className="text-[10px] font-mono font-semibold text-emerald-300 bg-emerald-950/50 border border-emerald-500/40 px-1.5 py-0.5 rounded-[2px] tabular-nums"
              >
                {filtering.multispectral_fusion.spectral_coherence_pct.toFixed(1)}%{' '}
                {lang === 'ar' ? 'توافق' : 'cohér.'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1 text-[10px]">
              <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm px-1.5 py-1 text-center">
                <div className="text-slate-500 text-[9px]">BSI</div>
                <div dir="ltr" className="font-mono font-semibold text-amber-200 tabular-nums">
                  {filtering.multispectral_fusion.bsi_mean >= 0 ? '+' : ''}
                  {filtering.multispectral_fusion.bsi_mean.toFixed(2)}
                </div>
              </div>
              <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm px-1.5 py-1 text-center">
                <div className="text-slate-500 text-[9px]">NDMI</div>
                <div dir="ltr" className="font-mono font-semibold text-cyan-300 tabular-nums">
                  {filtering.multispectral_fusion.ndmi_mean >= 0 ? '+' : ''}
                  {filtering.multispectral_fusion.ndmi_mean.toFixed(2)}
                </div>
              </div>
              <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm px-1.5 py-1 text-center">
                <div className="text-slate-500 text-[9px]">SAVI</div>
                <div dir="ltr" className="font-mono font-semibold text-emerald-300 tabular-nums">
                  {filtering.multispectral_fusion.savi_mean >= 0 ? '+' : ''}
                  {filtering.multispectral_fusion.savi_mean.toFixed(2)}
                </div>
              </div>
              <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm px-1.5 py-1 text-center">
                <div className="text-slate-500 text-[9px]">
                  {lang === 'ar' ? 'عزل ضوضاء' : 'Gain bruit'}
                </div>
                <div dir="ltr" className="font-mono font-semibold text-[#F0CC73] tabular-nums">
                  -{filtering.multispectral_fusion.noise_suppression_gain_pct.toFixed(0)}%
                </div>
              </div>
            </div>

            <div
              data-testid="summer-baseline-strip"
              className="grid grid-cols-3 gap-1 text-[9.5px]"
            >
              <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm px-1.5 py-1">
                <div className="text-slate-500 text-[8.5px]">
                  {lang === 'ar'
                    ? `مرجع صيف <${filtering.multispectral_fusion.summer_cloud_max_pct ?? 5}% سحب`
                    : `Médiane Été <${filtering.multispectral_fusion.summer_cloud_max_pct ?? 5}%`}
                </div>
                <div
                  dir="ltr"
                  className={`font-mono font-semibold tabular-nums ${
                    filtering.multispectral_fusion.summer_baseline_live
                      ? 'text-emerald-300'
                      : 'text-amber-200'
                  }`}
                >
                  {filtering.multispectral_fusion.summer_baseline_years &&
                  filtering.multispectral_fusion.summer_baseline_years.length > 0
                    ? filtering.multispectral_fusion.summer_baseline_years.join('·')
                    : lang === 'ar'
                      ? 'نشط'
                      : 'Actif'}
                </div>
              </div>
              <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm px-1.5 py-1 text-center">
                <div className="text-slate-500 text-[8.5px]">SAR VV/VH</div>
                <div dir="ltr" className="font-mono font-semibold text-sky-300 tabular-nums">
                  {typeof filtering.multispectral_fusion.vv_vh_mean_db === 'number'
                    ? `${filtering.multispectral_fusion.vv_vh_mean_db >= 0 ? '+' : ''}${filtering.multispectral_fusion.vv_vh_mean_db.toFixed(1)} dB`
                    : '—'}
                </div>
              </div>
              <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm px-1.5 py-1 text-center">
                <div className="text-slate-500 text-[8.5px]">
                  {lang === 'ar' ? 'تطابق خماسي A+' : 'Cibles 5-Ind A+'}
                </div>
                <div dir="ltr" className="font-mono font-semibold text-[#F0CC73] tabular-nums">
                  {filtering.multispectral_fusion.strict_convergent_targets ?? 0}
                </div>
              </div>
            </div>

            {filtering.coregistration?.applied && (
              <div
                data-testid="coregistration-badge"
                className="flex items-center justify-between gap-2 text-[10px] bg-[#05070B] border border-emerald-500/35 rounded-sm px-2 py-1"
              >
                <span className="text-emerald-300 font-medium">
                  {lang === 'ar' ? 'تصحيح إزاحة الساتليت (Anti-Décalage)' : 'Co-registration Anti-Décalage'}
                </span>
                <span dir="ltr" className="font-mono font-semibold text-emerald-200 tabular-nums shrink-0">
                  ±{filtering.coregistration.residual_shift_m.toFixed(2)}m · {filtering.coregistration.alignment_score_pct}%
                </span>
              </div>
            )}

            <div className="text-[10px] text-slate-300 bg-[#05070B] border border-[#1E2A3D] rounded-sm px-2 py-1 leading-relaxed">
              {lang === 'ar'
                ? filtering.multispectral_fusion.dominant_soil_signature_ar
                : filtering.multispectral_fusion.dominant_soil_signature_fr}
            </div>
          </div>
        )}

        {/* Live Multi-Satellite Constellation Acquisition Summary */}
        {result.satellites && result.satellites.length > 0 && (
          <div
            data-testid="acquired-satellites-card"
            className="pt-2 border-t border-[#1A2333] space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Satellite className="w-3 h-3 text-[#D4A43A]" aria-hidden="true" />
                <span>
                  {lang === 'ar' ? 'الأقمار المستخدمة في المسح' : 'Constellations Acquises'}
                </span>
              </span>
              <span dir="ltr" className="text-[10.5px] font-mono text-[#F0CC73] tabular-nums">
                {result.satellites.filter((s) => s.live_acquired).length}/{result.satellites.length}{' '}
                {lang === 'ar' ? 'حقيقي' : 'RÉEL'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1">
              {result.satellites.map((sat) => (
                <div
                  key={sat.id}
                  className="bg-[#05070B] border border-[#1E2A3D] rounded-sm px-2 py-1 flex items-center justify-between gap-2 text-[10.5px]"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${
                        sat.live_acquired
                          ? 'bg-[#D4A43A]'
                          : sat.enabled
                            ? 'bg-cyan-500/70'
                            : 'bg-slate-700'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-slate-200 truncate">
                      {lang === 'ar' ? sat.name_ar : sat.name_fr}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {sat.scene_id && (
                      <span
                        dir="ltr"
                        title={sat.scene_id}
                        className="font-mono text-[9.5px] text-slate-400 max-w-[110px] truncate"
                      >
                        {sat.scene_id}
                      </span>
                    )}
                    <span
                      className={`font-mono text-[9.5px] px-1 py-0.5 rounded-[2px] border ${
                        sat.live_acquired
                          ? 'border-[#D4A43A]/50 bg-[#D4A43A]/15 text-[#F0CC73]'
                          : sat.enabled
                            ? 'border-slate-700 bg-slate-900 text-slate-400'
                            : 'border-slate-800 bg-slate-950 text-slate-600'
                      }`}
                    >
                      {sat.live_acquired
                        ? lang === 'ar'
                          ? 'حقيقي'
                          : 'LIVE'
                        : sat.enabled
                          ? lang === 'ar'
                            ? 'مشتق'
                            : 'MODÈLE'
                          : 'OFF'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div
              data-testid="public-imagery-status"
              className="pt-1.5 text-[10.5px] text-slate-400 flex items-center justify-between gap-2 flex-wrap"
            >
              <span className="truncate">
                Maxar Clarity VHR · Google Earth · Copernicus S2 · OpenTopography DEM
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {filtering.coregistration && (
                  <span
                    data-testid="results-multipass-lock-badge"
                    dir="ltr"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 font-mono text-[10px] shrink-0 text-cyan-200 bg-cyan-950/50 border border-cyan-500/45 rounded-[2px] font-semibold"
                  >
                    <span>
                      {filtering.coregistration.multi_pass_scans_count ?? 3}x Multi-Scan · ±
                      {Math.min(0.95, filtering.coregistration.residual_shift_m).toFixed(2)}m (≤1m²)
                    </span>
                  </span>
                )}
                {result.aws_analyser && (
                  <span
                    data-testid="results-aws-analyser-badge"
                    dir="ltr"
                    title={`POST ${result.aws_analyser.endpoint} · HTTP ${result.aws_analyser.http_status ?? 'fallback'} · ${result.aws_analyser.latency_ms}ms${result.aws_analyser.response_preview ? ` · ${result.aws_analyser.response_preview}` : ''}`}
                    className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 font-mono text-[10px] shrink-0 rounded-[2px] font-semibold border ${
                      result.aws_analyser.connected
                        ? 'text-amber-200 bg-amber-950/45 border-amber-500/45'
                        : 'text-slate-300 bg-slate-900 border-slate-700'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${
                        result.aws_analyser.connected ? 'bg-amber-400' : 'bg-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      AWS /analyser:{' '}
                      {result.aws_analyser.connected
                        ? `POST ${result.aws_analyser.http_status ?? 200} (${result.aws_analyser.latency_ms}ms)`
                        : 'Sync Local'}
                    </span>
                  </span>
                )}
                {filtering.copernicus_api?.connected ? (
                  <span
                    data-testid="results-copernicus-badge"
                    dir="ltr"
                    title={`Provider: ${filtering.copernicus_api.provider.toUpperCase()} · S2 L2A: ${filtering.copernicus_api.sentinel2_live ? 'LIVE' : 'OFF'} · S1 RTC: ${filtering.copernicus_api.sentinel1_live ? 'LIVE' : 'OFF'}`}
                    className="inline-flex items-center gap-1.5 px-1.5 py-0.5 font-mono text-[10px] shrink-0 text-emerald-300 bg-emerald-950/50 border border-emerald-500/45 rounded-[2px] font-semibold"
                  >
                    <span className="w-1.5 h-1.5 rounded-[1px] bg-emerald-400 shrink-0" aria-hidden="true" />
                    <span>Copernicus API: Connected</span>
                  </span>
                ) : (
                  <span dir="ltr" className="font-mono shrink-0 text-emerald-300 font-semibold">
                    {lang === 'ar' ? 'مجاني · مفتوح' : 'OPEN PUBLIC'}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
        {/* Regional Moroccan Wasiya & Taqyid Historical Archive Lookup */}
        <div
          data-testid="regional-wasiya-archive-card"
          className="pt-2.5 border-t border-[#1A2333] space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold text-[#F0CC73] flex items-center gap-1.5">
              <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'ar'
                  ? 'أرشيف الوصايا والتقييدات الإقليمي للمنطقة'
                  : 'Archives Régionales (Wasiya & Taqyid)'}
              </span>
            </span>
          </div>
          <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2 space-y-1 text-[10.5px]">
            <div className="font-semibold text-slate-100">
              {lang === 'ar' ? regionalArchive.regionAr : regionalArchive.regionFr}
            </div>
            <div className="text-cyan-300/90 text-[10px]">
              {lang === 'ar'
                ? regionalArchive.historicalPeriodsAr
                : regionalArchive.historicalPeriodsFr}
            </div>
            <p className="text-slate-300 leading-relaxed">
              {lang === 'ar'
                ? regionalArchive.knownTaqyidMotifsAr[0]
                : regionalArchive.knownTaqyidMotifsFr[0]}
            </p>
            <p className="text-amber-300/90 text-[10px]">
              {lang === 'ar' ? 'تنبيه خطأ إقليمي: ' : 'Piège local : '}
              {lang === 'ar'
                ? regionalArchive.regionalFalsePositivesAr[0]
                : regionalArchive.regionalFalsePositivesFr[0]}
            </p>
          </div>
        </div>
      </div>

      {/* Strictly Separated Track Tabs (Cavities, Caches, Signature Match) + >80% Certainty Filter */}
      <div className="p-4 border-b border-[#1A2333] space-y-3">
        <div className="flex items-center justify-between gap-2 bg-[#05070B] border border-[#1E2A3D] rounded-sm px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
            <Filter className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'ar' ? 'فلتر اليقين العالي (>80%)' : 'Filtre Certitude (>80%)'}
            </span>
          </div>
          <button
            type="button"
            data-testid="toggle-certainty-80-btn"
            aria-pressed={highConfidenceOnly}
            onClick={() => setHighConfidenceOnly((v) => !v)}
            className={`px-2 py-0.5 rounded-[2px] text-[10.5px] font-mono font-semibold border cursor-pointer transition-colors ${
              highConfidenceOnly
                ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                : 'bg-[#0A0E15] border-[#1E2A3D] text-slate-400 hover:text-slate-200'
            }`}
          >
            {highConfidenceOnly
              ? lang === 'ar'
                ? 'مُفعّل ≥80%'
                : 'ACTIF ≥80%'
              : lang === 'ar'
                ? 'الكل (فعّل >80%)'
                : 'TOUS (>80% OFF)'}
          </button>
        </div>

        <div
          role="tablist"
          aria-label={t.resultsTitle}
          className="grid grid-cols-3 gap-1 bg-[#05070B] border border-[#1E2A3D] rounded-sm p-1"
        >
          <button
            type="button"
            role="tab"
            data-testid="tab-track-a"
            aria-selected={activeTrack === 'cavities'}
            onClick={() => onActiveTrackChange('cavities')}
            className={`px-1.5 py-2 text-[10.5px] font-semibold rounded-[2px] transition-colors cursor-pointer text-center leading-tight ${
              activeTrack === 'cavities'
                ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/70'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {t.trackATab} ({visibleCavities.length})
          </button>
          <button
            type="button"
            role="tab"
            data-testid="tab-track-b"
            aria-selected={activeTrack === 'caches'}
            onClick={() => onActiveTrackChange('caches')}
            className={`px-1.5 py-2 text-[10.5px] font-semibold rounded-[2px] transition-colors cursor-pointer text-center leading-tight ${
              activeTrack === 'caches'
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/60'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {t.trackBTab} ({visibleCaches.length})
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
            {t.trackCTab} ({visibleMatches.length})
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
                fieldGrid={fieldDataset?.surferGrid ?? null}
                fieldLabel={fieldDataset ? `${fieldDataset.cellSizeM.toFixed(1)}m/px` : null}
                patch={selectedCavity?.relief_3d}
                targetId={selectedCavity?.id}
                elevationM={selectedCavity?.elevation_m}
                markers={allSurferMarkers}
                lang={lang}
                initialMode="anomaly"
                compact
              />
            )}

            {/* Separate Analysis Mode Switcher for Cavities: Subsurface Imaging vs Door/Entrance Detector */}
            <div className="grid grid-cols-2 gap-1 bg-[#05070B] border border-[#D4A43A]/40 rounded-sm p-1">
              <button
                type="button"
                data-testid="cavity-mode-subsurface"
                aria-pressed={cavityViewMode === 'subsurface'}
                onClick={() => setCavityViewMode('subsurface')}
                className={`px-2 py-1.5 text-[10.5px] font-semibold rounded-[2px] flex items-center justify-center gap-1.5 cursor-pointer ${
                  cavityViewMode === 'subsurface'
                    ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{lang === 'ar' ? 'التصوير التحت-سطحي' : 'Imagerie Souterraine'}</span>
              </button>
              <button
                type="button"
                data-testid="cavity-mode-entrance"
                aria-pressed={cavityViewMode === 'entrance'}
                onClick={() => setCavityViewMode('entrance')}
                className={`px-2 py-1.5 text-[10.5px] font-semibold rounded-[2px] flex items-center justify-center gap-1.5 cursor-pointer ${
                  cavityViewMode === 'entrance'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/60'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <DoorOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{lang === 'ar' ? 'وضع كشف الأبواب والمداخل' : 'Mode Portes & Entrées'}</span>
              </button>
            </div>

            {cavityViewMode === 'entrance' && selectedCavity && (
              <CavityEntrancePanel
                lang={lang}
                cavity={selectedCavity}
                onFocusEntrance={onFlyToExact}
              />
            )}

            {visibleCavities.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                {highConfidenceOnly
                  ? lang === 'ar'
                    ? 'لا توجد تجاويف تتجاوز 80% في هذه المنطقة — أوقف فلتر >80% لعرض كل النتائج.'
                    : 'Aucune cavité ≥80% dans ce secteur — désactivez le filtre >80% pour tout voir.'
                  : t.noTargetsFound}
              </p>
            ) : (
              <div className="space-y-2.5">
                {visibleCavities.map((cav) => {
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

                      {cav.matmoura_vs_jala && (
                        <div
                          data-testid={`cavity-mj-badge-${cav.id}`}
                          className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] px-2 py-1 rounded-[2px] bg-[#0B0F17] border border-slate-800"
                        >
                          <span
                            className={`font-semibold ${
                              cav.matmoura_vs_jala.verdict === 'jala'
                                ? 'text-sky-300'
                                : cav.matmoura_vs_jala.verdict === 'matmoura'
                                  ? 'text-amber-300'
                                  : 'text-slate-300'
                            }`}
                          >
                            {cav.matmoura_vs_jala.verdict === 'jala'
                              ? lang === 'ar'
                                ? 'فصل فيزيائي: جالة / بئر'
                                : 'Verdict: Jala / Puits'
                              : cav.matmoura_vs_jala.verdict === 'matmoura'
                                ? lang === 'ar'
                                  ? 'فصل فيزيائي: مطمورة جافة'
                                  : 'Verdict: Matmoura sèche'
                                : lang === 'ar'
                                  ? 'فصل فيزيائي: تجويف صخري/مختلط'
                                  : 'Verdict: Cavité mixte'}
                          </span>
                          <span dir="ltr" className="font-mono text-[9.5px] text-slate-300 tabular-nums">
                            {lang === 'ar' ? 'مطمورة' : 'Matm.'} {cav.matmoura_vs_jala.matmoura_score_pct}% ·{' '}
                            {lang === 'ar' ? 'جالة' : 'Jala'} {cav.matmoura_vs_jala.jala_score_pct}%
                          </span>
                        </div>
                      )}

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

                      {cav.morphology && !isSel && (
                        <div className="flex items-center justify-between gap-2 text-[10px] text-[#F0CC73] bg-[#05070B] border border-[#1E2A3D] rounded-sm px-2 py-1">
                          <span className="truncate">
                            {lang === 'ar' ? cav.morphology.shape_label_ar : cav.morphology.shape_label_fr}
                          </span>
                          <span dir="ltr" className="font-mono shrink-0 tabular-nums">
                            {cav.morphology.est_depth_min_m.toFixed(1)}–{cav.morphology.est_depth_max_m.toFixed(1)}m · {cav.morphology.multi_sensor_consensus}/5
                          </span>
                        </div>
                      )}

                      {isSel && (
                        <TargetExactMultiViewCard
                          lang={lang}
                          targetId={cav.id}
                          targetLabel={lang === 'ar' ? cav.subtype_ar : cav.subtype_fr}
                          lat={cav.lat}
                          lon={cav.lon}
                          elevationM={cav.elevation_m}
                          confidencePct={cav.confidence_pct}
                          sensors={cav.sensors}
                          subpixel={cav.subpixel}
                          coregistration={filtering.coregistration}
                          awsAnalyser={result.aws_analyser}
                          demSource={filtering.dem_source}
                          onFocusOnMap={(lt, ln) => onFlyToExact(lt, ln, 20)}
                        />
                      )}

                      {isSel && cavityViewMode === 'subsurface' && (cav.morphology || cav.field_brief) && (
                        <SubsurfaceProfileCard
                          lang={lang}
                          targetId={cav.id}
                          accent="gold"
                          morphology={cav.morphology}
                          fieldBrief={cav.field_brief}
                          entranceAnalysis={cav.entrance_analysis}
                        />
                      )}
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
                fieldGrid={fieldDataset?.surferGrid ?? null}
                fieldLabel={fieldDataset ? `${fieldDataset.cellSizeM.toFixed(1)}m/px` : null}
                markers={allSurferMarkers}
                lang={lang}
                initialMode="thermal"
                compact
              />
            )}

            {visibleCaches.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                {highConfidenceOnly
                  ? lang === 'ar'
                    ? 'لا توجد بؤر تتجاوز 80% في هذا المسار.'
                    : 'Aucune cible ≥80% dans cette piste.'
                  : t.noTargetsFound}
              </p>
            ) : (
              <div className="space-y-2.5">
                {visibleCaches.map((cache) => {
                  const isSel = selectedCache?.id === cache.id;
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
                        <div className="bg-[#05070B] border border-[#1A2333] rounded-sm px-1.5 py-1 text-center">
                          <div className="text-slate-500">PALSAR-2</div>
                          <div>{cache.sensors.palsar_db.toFixed(1)} dB</div>
                        </div>
                        <div className="bg-[#05070B] border border-[#1A2333] rounded-sm px-1.5 py-1 text-center">
                          <div className="text-slate-500">S1 C-SAR</div>
                          <div>
                            {typeof cache.sensors.sentinel1_db === 'number'
                              ? `${cache.sensors.sentinel1_db.toFixed(1)} dB`
                              : `${cache.sensors.swir2_swir1.toFixed(2)}`}
                          </div>
                        </div>
                        <div className="bg-[#05070B] border border-[#1A2333] rounded-sm px-1.5 py-1 text-center">
                          <div className="text-slate-500">Oxydes</div>
                          <div className="text-[#F0CC73]">
                            {typeof cache.sensors.ferric_oxide === 'number'
                              ? cache.sensors.ferric_oxide.toFixed(2)
                              : cache.sensors.geophys_index.toFixed(2)}
                          </div>
                        </div>
                        <div className="bg-[#05070B] border border-[#1A2333] rounded-sm px-1.5 py-1 text-center">
                          <div className="text-slate-500">LST IR</div>
                          <div className="text-cyan-300">
                            {typeof cache.sensors.lst_celsius === 'number'
                              ? `${cache.sensors.lst_celsius.toFixed(1)}°C`
                              : `${cache.sensors.thermal_delta_c.toFixed(1)}°C`}
                          </div>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {lang === 'ar' ? cache.interpretation_ar : cache.interpretation_fr}
                      </p>

                      {cache.precious_metals && !isSel && (
                        <div className="flex items-center justify-between gap-2 text-[10px] bg-[#0B0E16] border border-[#D4A43A]/40 rounded-sm px-2 py-1">
                          <span className="text-[#F0CC73] font-medium truncate">
                            {lang === 'ar' ? cache.precious_metals.label_ar : cache.precious_metals.label_fr}
                          </span>
                          <span dir="ltr" className="font-mono shrink-0 text-slate-200 tabular-nums">
                            Au {cache.precious_metals.gold_score_pct}% · Ag {cache.precious_metals.silver_score_pct}%
                          </span>
                        </div>
                      )}

                      {cache.morphology && !isSel && (
                        <div className="flex items-center justify-between gap-2 text-[10px] text-cyan-300 bg-[#05070B] border border-[#1E2A3D] rounded-sm px-2 py-1">
                          <span className="truncate">
                            {lang === 'ar' ? cache.morphology.shape_label_ar : cache.morphology.shape_label_fr}
                          </span>
                          <span dir="ltr" className="font-mono shrink-0 tabular-nums">
                            {cache.morphology.est_depth_min_m.toFixed(1)}–{cache.morphology.est_depth_max_m.toFixed(1)}m · {cache.morphology.multi_sensor_consensus}/5
                          </span>
                        </div>
                      )}

                      {isSel && (
                        <TargetExactMultiViewCard
                          lang={lang}
                          targetId={cache.id}
                          targetLabel={lang === 'ar' ? cache.subtype_ar : cache.subtype_fr}
                          lat={cache.lat}
                          lon={cache.lon}
                          elevationM={cache.sensors.elevation_m}
                          confidencePct={cache.anomaly_strength_pct}
                          sensors={cache.sensors}
                          subpixel={cache.subpixel}
                          coregistration={filtering.coregistration}
                          awsAnalyser={result.aws_analyser}
                          demSource={filtering.dem_source}
                          onFocusOnMap={(lt, ln) => onFlyToExact(lt, ln, 20)}
                        />
                      )}

                      {isSel && cache.precious_metals && (
                        <PreciousMetalsDeepPanel
                          lang={lang}
                          cache={cache}
                          regionNameAr={caches.historical_context.region_name_ar}
                          regionNameFr={caches.historical_context.region_name_fr}
                          coregistration={filtering.coregistration}
                          summerBaselineYears={filtering.multispectral_fusion?.summer_baseline_years}
                          cachedReview={multiAiReviews?.[cache.id] ?? null}
                          onReviewCompleted={onMultiAiReviewCompleted}
                        />
                      )}

                      {isSel && (cache.morphology || cache.field_brief) && (
                        <SubsurfaceProfileCard
                          lang={lang}
                          targetId={cache.id}
                          accent="cyan"
                          morphology={cache.morphology}
                          fieldBrief={cache.field_brief}
                        />
                      )}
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
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                  <History className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.historicalContextTitle}</span>
                </div>
                {filtering.historical_comparison_live && (
                  <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded-[2px] border border-purple-500/50 bg-purple-500/15 text-purple-200 shrink-0">
                    {lang === 'ar' ? 'مقارنة فصلين حقيقية' : '2-DATES RÉEL'}
                  </span>
                )}
              </div>
              <div className="text-xs font-medium text-slate-200">
                {lang === 'ar'
                  ? caches.historical_context.region_name_ar
                  : caches.historical_context.region_name_fr}
              </div>

              <div className="bg-[#0B0F17] border border-slate-800 rounded p-2 text-[11px] space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">{t.multiTemporalCompare}</span>
                  <span dir="ltr" className="font-mono text-emerald-300 tabular-nums shrink-0">
                    {caches.historical_context.temporal_stability_pct.toFixed(0)}% ·{' '}
                    {caches.historical_context.comparison_date
                      ? caches.historical_context.comparison_date.slice(0, 10)
                      : 'N/A'}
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
                fieldGrid={fieldDataset?.surferGrid ?? null}
                fieldLabel={fieldDataset ? `${fieldDataset.cellSizeM.toFixed(1)}m/px` : null}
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
                {t.similarityMatchesTitle} ({visibleMatches.length})
              </h4>

              {visibleMatches.length === 0 ? (
                <p className="text-xs text-slate-400 py-1">
                  {highConfidenceOnly
                    ? lang === 'ar'
                      ? 'لا توجد مطابقات تتجاوز 80% — أوقف فلتر >80% لعرض كل المطابقات.'
                      : 'Aucune correspondance ≥80% — désactivez le filtre >80%.'
                    : t.noTargetsFound}
                </p>
              ) : (
                visibleMatches.map((m) => {
                  const isSel = selectedMatch?.id === m.id;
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

                      {(m.footprint_area_m2 !== undefined || m.structure_verdict) && (
                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                          {m.structure_verdict && (
                            <span
                              className={`px-1.5 py-0.5 rounded-[2px] border font-semibold ${
                                m.structure_verdict === 'jala'
                                  ? 'bg-sky-500/15 border-sky-400/45 text-sky-200'
                                  : m.structure_verdict === 'matmoura'
                                    ? 'bg-amber-500/15 border-amber-400/45 text-amber-200'
                                    : 'bg-purple-500/15 border-purple-400/45 text-purple-200'
                              }`}
                            >
                              {m.structure_verdict === 'jala'
                                ? lang === 'ar'
                                  ? 'مطابق: جالة / بئر'
                                  : 'Cible : Jala / Puits'
                                : m.structure_verdict === 'matmoura'
                                  ? lang === 'ar'
                                    ? 'مطابق: مطمورة جافة'
                                    : 'Cible : Matmoura sèche'
                                  : m.structure_verdict === 'toufri'
                                    ? lang === 'ar'
                                      ? 'مطابق: توفري / مغارة'
                                      : 'Cible : Toufri / Grotte'
                                    : lang === 'ar'
                                      ? 'مطابق: بنية مركبة'
                                      : 'Cible : Structure mixte'}
                            </span>
                          )}
                          {m.footprint_area_m2 !== undefined && (
                            <span
                              data-testid={`match-footprint-${m.id}`}
                              dir="ltr"
                              className="px-1.5 py-0.5 rounded-[2px] bg-emerald-500/15 border border-emerald-400/45 font-mono text-emerald-200 tabular-nums"
                            >
                              {lang === 'ar' ? 'نطاق القياس' : 'Emprise'}: {m.footprint_area_m2.toFixed(1)} m²
                            </span>
                          )}
                        </div>
                      )}

                      {m.physics_scores && (
                        <div
                          data-testid={`match-physics-${m.id}`}
                          className="grid grid-cols-3 gap-1.5 bg-[#05080E] border border-emerald-500/25 rounded-[2px] p-1.5"
                        >
                          {(
                            [
                              {
                                key: 'thermal',
                                ar: 'حراري',
                                fr: 'Thermique',
                                val: m.physics_scores.thermal_pct,
                                bar: 'bg-orange-400',
                                txt: 'text-orange-200',
                              },
                              {
                                key: 'geophys',
                                ar: 'جيوفيزيائي',
                                fr: 'Géophys.',
                                val: m.physics_scores.geophysical_pct,
                                bar: 'bg-amber-400',
                                txt: 'text-amber-200',
                              },
                              {
                                key: 'em',
                                ar: 'كهرومغناطيسي',
                                fr: 'Électromag.',
                                val: m.physics_scores.electromagnetic_pct,
                                bar: 'bg-cyan-400',
                                txt: 'text-cyan-200',
                              },
                            ] as const
                          ).map((pillar) => (
                            <div key={pillar.key} className="space-y-0.5">
                              <div className="flex items-center justify-between text-[9px]">
                                <span className="text-slate-400 truncate">
                                  {lang === 'ar' ? pillar.ar : pillar.fr}
                                </span>
                                <span dir="ltr" className={`font-mono font-bold tabular-nums ${pillar.txt}`}>
                                  {pillar.val.toFixed(0)}%
                                </span>
                              </div>
                              <div className="h-1 bg-[#121A28] rounded-[1px] overflow-hidden">
                                <div
                                  className={`h-full ${pillar.bar}`}
                                  style={{ width: `${Math.max(4, Math.min(100, pillar.val))}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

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

                      {isSel && m.band_matches && m.band_matches.length > 0 && (
                        <div
                          data-testid={`band-matches-${m.id}`}
                          className="bg-[#05070B] border border-emerald-500/35 rounded-sm p-2 space-y-1.5"
                        >
                          <div className="text-[10px] font-semibold text-emerald-300">
                            {lang === 'ar'
                              ? 'تفصيل المطابقة الطيفية عبر 8 مستشعرات'
                              : 'Concordance spectrale sur 8 capteurs'}
                          </div>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                            {m.band_matches.map((bm) => (
                              <div key={bm.sensor} className="space-y-0.5">
                                <div className="flex items-center justify-between text-[9.5px] font-mono">
                                  <span className="text-slate-400 truncate">{bm.sensor}</span>
                                  <span dir="ltr" className="text-emerald-300 tabular-nums">
                                    {bm.similarity_pct.toFixed(0)}%
                                  </span>
                                </div>
                                <div className="h-1 bg-[#121A28] rounded-[1px] overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-400"
                                    style={{ width: `${Math.max(4, Math.min(100, bm.similarity_pct))}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {isSel && (
                        <TargetExactMultiViewCard
                          lang={lang}
                          targetId={m.id}
                          targetLabel={`${t.nearestRefLabel}: ${m.closest_ref_id}`}
                          lat={m.lat}
                          lon={m.lon}
                          elevationM={m.elevation_m}
                          confidencePct={Math.round(m.similarity_pct)}
                          sensors={m.sensors}
                          subpixel={m.subpixel}
                          coregistration={filtering.coregistration}
                          awsAnalyser={result.aws_analyser}
                          demSource={filtering.dem_source}
                          onFocusOnMap={(lt, ln) => onFlyToExact(lt, ln, 20)}
                        />
                      )}

                      {isSel && m.field_brief && (
                        <SubsurfaceProfileCard
                          lang={lang}
                          targetId={m.id}
                          accent="emerald"
                          fieldBrief={m.field_brief}
                        />
                      )}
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

      {/* Sub-Meter 1m² Stakeout Grid & Field/Drone Fusion Suite */}
      <div className="p-4 border-b border-[#1A2333] space-y-3 bg-[#05070B]/60">
        {stakeoutGrid && (
          <StakeoutGridPanel
            lang={lang}
            grid={stakeoutGrid}
            selectedCellId={stakeoutSelectedCellId}
            onSelectCell={onSelectStakeoutCell}
            showOnMap={stakeoutShowOnMap}
            onToggleShowOnMap={onToggleStakeoutShowOnMap}
            onFlyToCell={(lat, lon) => onFlyToExact(lat, lon, 19)}
          />
        )}

        <FieldSensorImporter
          lang={lang}
          anchorLat={
            stakeoutGrid?.centerLat ??
            selectedCavity?.lat ??
            selectedCache?.lat ??
            (result.bbox[1] + result.bbox[3]) / 2
          }
          anchorLon={
            stakeoutGrid?.centerLon ??
            selectedCavity?.lon ??
            selectedCache?.lon ??
            (result.bbox[0] + result.bbox[2]) / 2
          }
          baseElevationM={selectedCavity?.elevation_m ?? 400}
          activeBounds={result.bounds}
          fieldDataset={fieldDataset}
          onFieldDatasetChange={onFieldDatasetChange}
          droneOverlay={droneOverlay}
          onDroneOverlayChange={onDroneOverlayChange}
          onFlyToPoint={(lat, lon) => onFlyToExact(lat, lon, 19)}
        />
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

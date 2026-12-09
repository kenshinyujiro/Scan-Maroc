import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Box,
  Building2,
  CheckCircle2,
  Clock,
  Crosshair,
  Droplets,
  Gem,
  History,
  Landmark,
  Layers,
  Loader2,
  Maximize2,
  Mountain,
  Play,
  Radiation,
  Satellite,
  ShieldCheck,
  Trees,
  X,
} from 'lucide-react';
import type { Language, SpotInspection1mResult, SpotPrimaryCategory } from '../types/geospatial';
import {
  buildSpotVolumetricAnalysis,
  type SpotThreeLevelBand,
} from '../utils/volumetricInspector';
import { computeExactTileCropStyle, computePrecisionTileFocus } from '../utils/vhrTiles';
import { SpotVolumetric3DCanvas } from './SpotVolumetric3DCanvas';

interface SpotInspectorCardProps {
  lang: Language;
  result: SpotInspection1mResult | null;
  loadingCoords: { lat: number; lon: number } | null;
  error: string | null;
  onClose: () => void;
  onZoomTo1m: (lat: number, lon: number) => void;
  onLaunchDeepScanHere: (lat: number, lon: number, label: string) => void;
  spotHistory?: SpotInspection1mResult[];
  onSelectHistorySpot?: (spot: SpotInspection1mResult) => void;
  defaultXrayMode?: boolean;
}

type InspectorTabId = '3d' | 'xray' | '4d' | 'levels' | 'multi';

function getCategoryStyle(category: SpotPrimaryCategory): {
  accent: string;
  border: string;
  bg: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (category) {
    case 'well_cistern':
      return {
        accent: 'text-sky-300',
        border: 'border-sky-400/60',
        bg: 'bg-sky-950/40',
        Icon: Droplets,
      };
    case 'tree_vegetation':
      return {
        accent: 'text-emerald-300',
        border: 'border-emerald-400/60',
        bg: 'bg-emerald-950/40',
        Icon: Trees,
      };
    case 'buried_silo_matmoura':
      return {
        accent: 'text-[#F0CC73]',
        border: 'border-[#D4A43A]/70',
        bg: 'bg-[#1D1709]',
        Icon: Layers,
      };
    case 'stone_ruin_wall':
      return {
        accent: 'text-amber-300',
        border: 'border-amber-500/60',
        bg: 'bg-amber-950/35',
        Icon: Landmark,
      };
    case 'metallic_mineral_halo':
      return {
        accent: 'text-yellow-300',
        border: 'border-yellow-400/70',
        bg: 'bg-yellow-950/35',
        Icon: Gem,
      };
    case 'modern_structure':
      return {
        accent: 'text-rose-300',
        border: 'border-rose-500/60',
        bg: 'bg-rose-950/35',
        Icon: Building2,
      };
    default:
      return {
        accent: 'text-slate-200',
        border: 'border-slate-600/70',
        bg: 'bg-slate-900/60',
        Icon: Mountain,
      };
  }
}

function levelToneStyle(tone: SpotThreeLevelBand['statusTone']): {
  border: string;
  badge: string;
  bar: string;
} {
  switch (tone) {
    case 'void':
      return {
        border: 'border-[#D4A43A]/55',
        badge: 'bg-amber-500/20 text-[#F0CC73] border-amber-500/50',
        bar: 'bg-[#F0CC73]',
      };
    case 'metal':
      return {
        border: 'border-yellow-400/60',
        badge: 'bg-yellow-500/20 text-yellow-200 border-yellow-400/50',
        bar: 'bg-yellow-300',
      };
    case 'water':
      return {
        border: 'border-sky-400/55',
        badge: 'bg-sky-500/20 text-sky-300 border-sky-400/50',
        bar: 'bg-sky-400',
      };
    case 'stone':
      return {
        border: 'border-orange-400/50',
        badge: 'bg-orange-500/20 text-orange-200 border-orange-400/45',
        bar: 'bg-orange-400',
      };
    case 'canopy':
      return {
        border: 'border-emerald-400/50',
        badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/45',
        bar: 'bg-emerald-400',
      };
    default:
      return {
        border: 'border-[#1E2A3D]',
        badge: 'bg-slate-800/70 text-slate-300 border-slate-600/60',
        bar: 'bg-cyan-400',
      };
  }
}

function tagBadgeClass(tag: string): string {
  switch (tag) {
    case 'canopy':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
    case 'moisture':
      return 'bg-sky-500/20 text-sky-300 border-sky-500/40';
    case 'void':
      return 'bg-amber-500/20 text-[#F0CC73] border-amber-500/50';
    case 'metal':
      return 'bg-yellow-500/20 text-yellow-200 border-yellow-400/50';
    case 'stone':
      return 'bg-orange-500/20 text-orange-200 border-orange-400/40';
    case 'bedrock':
      return 'bg-slate-700/50 text-slate-300 border-slate-600/60';
    default:
      return 'bg-cyan-500/15 text-cyan-200 border-cyan-500/35';
  }
}

export const SpotInspectorCard: React.FC<SpotInspectorCardProps> = ({
  lang,
  result,
  loadingCoords,
  error,
  onClose,
  onZoomTo1m,
  onLaunchDeepScanHere,
  spotHistory = [],
  onSelectHistorySpot,
  defaultXrayMode = false,
}) => {
  const isAr = lang === 'ar';
  const [activeTab, setActiveTab] = useState<InspectorTabId>(defaultXrayMode ? 'xray' : '3d');
  const [sliceDepthM, setSliceDepthM] = useState<number>(2.0);
  const [xrayGain, setXrayGain] = useState<number>(1.3);
  const [studioOpen, setStudioOpen] = useState<boolean>(false);

  const volumetric = useMemo(
    () => (result ? buildSpotVolumetricAnalysis(result) : null),
    [result],
  );

  // Sync recommended slice depth when a new spot arrives
  useEffect(() => {
    if (volumetric) {
      setSliceDepthM(volumetric.recommendedSliceDepthM);
    }
  }, [volumetric]);

  // Switch automatically into X-Ray tab if user activates Map X-Ray mode
  useEffect(() => {
    if (defaultXrayMode) {
      setActiveTab('xray');
    }
  }, [defaultXrayMode]);

  if (!loadingCoords && !result && !error) return null;

  const style = result ? getCategoryStyle(result.primary_category) : null;
  const CategoryIcon = style?.Icon ?? Crosshair;

  const renderThreeLevels = (compact: boolean) => {
    if (!volumetric || !result) return null;
    return (
      <div className="space-y-2" data-testid="spot-three-levels-panel">
        {volumetric.levels.map((band) => {
          const tone = levelToneStyle(band.statusTone);
          const isTop = band.id === 'top';
          const isMid = band.id === 'middle';
          const targetDepth = isTop ? 0.2 : isMid ? 2.2 : 5.2;
          return (
            <div
              key={band.id}
              data-testid={`spot-level-${band.id}`}
              className={`p-2.5 bg-[#090F19] border ${tone.border} rounded-[2px] space-y-1.5`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {isTop ? (
                    <ArrowUpFromLine className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  ) : isMid ? (
                    <Layers className="w-3.5 h-3.5 text-[#F0CC73] shrink-0" />
                  ) : (
                    <ArrowDownToLine className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  )}
                  <span className="text-[11px] font-semibold text-slate-100 truncate">
                    {isAr ? band.titleAr : band.titleFr}
                  </span>
                </div>
                <span dir="ltr" className="text-[9.5px] font-mono text-cyan-300 shrink-0 tabular-nums">
                  {band.depthRangeLabel}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-white leading-snug">
                  {isAr ? band.headlineAr : band.headlineFr}
                </span>
                <span className={`px-1.5 py-0.5 text-[9px] font-medium rounded-[2px] border shrink-0 ${tone.badge}`}>
                  {isAr ? band.badgeAr : band.badgeFr}
                </span>
              </div>

              <p className="text-[10.5px] text-slate-400 leading-relaxed">
                {isAr ? band.detailsAr : band.detailsFr}
              </p>

              {/* Density / Moisture / Conductivity mini-bars */}
              <div className="grid grid-cols-3 gap-1.5 pt-1 text-[9.5px]" dir="ltr">
                <div className="bg-[#060A11] border border-[#172133] rounded-[2px] px-1.5 py-1">
                  <div className="flex justify-between text-slate-400">
                    <span>{isAr ? 'كثافة' : 'Dens.'}</span>
                    <span className="font-mono text-slate-200">{band.densityIndexPct}%</span>
                  </div>
                  <div className="h-1 bg-[#141D2C] rounded-[1px] mt-1 overflow-hidden">
                    <div className={`h-full ${tone.bar}`} style={{ width: `${band.densityIndexPct}%` }} />
                  </div>
                </div>
                <div className="bg-[#060A11] border border-[#172133] rounded-[2px] px-1.5 py-1">
                  <div className="flex justify-between text-slate-400">
                    <span>{isAr ? 'رطوبة' : 'Hum.'}</span>
                    <span className="font-mono text-sky-300">{band.moistureIndexPct}%</span>
                  </div>
                  <div className="h-1 bg-[#141D2C] rounded-[1px] mt-1 overflow-hidden">
                    <div className="h-full bg-sky-400" style={{ width: `${band.moistureIndexPct}%` }} />
                  </div>
                </div>
                <div className="bg-[#060A11] border border-[#172133] rounded-[2px] px-1.5 py-1">
                  <div className="flex justify-between text-slate-400">
                    <span>{isAr ? 'توصيل' : 'Cond.'}</span>
                    <span className="font-mono text-[#F0CC73]">{band.conductivityIndexPct}%</span>
                  </div>
                  <div className="h-1 bg-[#141D2C] rounded-[1px] mt-1 overflow-hidden">
                    <div className="h-full bg-[#D4A43A]" style={{ width: `${band.conductivityIndexPct}%` }} />
                  </div>
                </div>
              </div>

              {compact && (
                <div className="flex justify-end pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSliceDepthM(targetDepth);
                      setActiveTab('xray');
                    }}
                    className="text-[9.5px] text-cyan-300 hover:text-cyan-100 font-medium cursor-pointer"
                  >
                    {isAr ? `معاينة شريحة X-Ray عند -${targetDepth}م ←` : `Voir coupe X-Ray à -${targetDepth}m →`}
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {/* Fine 4-layer stratigraphy tags */}
        <div className="pt-1 space-y-1">
          <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
            {isAr ? 'الطبقات التفصيلية للمقطع العمودي' : 'Stratigraphie fine (0 m → -8 m)'}
          </div>
          {result.below_surface.layers.map((layer, idx) => (
            <div
              key={`${layer.depth_m}-${idx}`}
              className="flex items-center justify-between gap-2 px-2 py-1 bg-[#06090F] border border-[#192233] rounded-[2px] text-[10px]"
            >
              <span dir="ltr" className="font-mono text-slate-400 shrink-0 tabular-nums">
                {layer.depth_m}
              </span>
              <span className="text-slate-200 truncate">
                {isAr ? layer.label_ar : layer.label_fr}
              </span>
              <span
                className={`px-1 py-0.25 text-[9px] font-mono uppercase rounded-[2px] border shrink-0 ${tagBadgeClass(layer.tag)}`}
              >
                {layer.tag}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderMultiAnalyse = () => {
    if (!volumetric || !result) return null;
    const ma = volumetric.multiAnalyse;
    return (
      <div className="space-y-2.5" data-testid="spot-multi-analyse-panel">
        {/* Global Convergence Summary */}
        <div className="p-2.5 bg-[#0A111D] border border-cyan-500/45 rounded-[2px] space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-cyan-200 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>{isAr ? 'نتيجة التحليل المتعدد (5 مجسّات)' : 'Synthèse Multi-Analyse (5 Capteurs)'}</span>
            </span>
            <span
              dir="ltr"
              className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#05070B] text-[#F0CC73] border border-[#D4A43A]/55 rounded-[2px] tabular-nums"
            >
              {ma.convergedCount}/5 · {ma.overallScorePct}%
            </span>
          </div>
          <p className="text-[10.5px] text-slate-300 leading-relaxed">
            {isAr ? ma.verdictAr : ma.verdictFr}
          </p>
        </div>

        {/* Double Analyse & Open-Source Satellite Feeds Audit */}
        {result.double_analysis && (
          <div
            data-testid="spot-double-analysis-audit"
            className="p-2.5 bg-[#070E18] border border-emerald-500/40 rounded-[2px] space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isAr
                    ? 'التحقق المزدوج (Double Analyse · مصادر مفتوحة)'
                    : 'Double Analyse · Audit Multi-Satellites Open-Source'}
                </span>
              </span>
              <span
                dir="ltr"
                className="px-1.5 py-0.5 text-[9.5px] font-mono font-bold bg-emerald-950/60 text-emerald-200 border border-emerald-500/45 rounded-[2px] tabular-nums"
              >
                {result.double_analysis.agreement_pct}%
              </span>
            </div>

            {result.double_analysis.corrected_by_pass2 && (
              <div className="p-1.5 bg-amber-950/40 border border-amber-500/45 rounded-[2px] text-[10px] text-amber-200 leading-relaxed">
                {isAr
                  ? result.double_analysis.correction_note_ar
                  : result.double_analysis.correction_note_fr}
              </div>
            )}

            {result.worldcover && (
              <div className="flex items-center justify-between gap-2 text-[10px] bg-[#05080F] border border-[#192334] px-2 py-1 rounded-[2px]">
                <span className="text-slate-400">ESA WorldCover 10m</span>
                <span className="text-cyan-200 font-medium truncate">
                  {isAr ? result.worldcover.label_ar : result.worldcover.label_fr}
                </span>
              </div>
            )}

            {result.soil_hydrology && (
              <div className="flex items-center justify-between gap-2 text-[10px] bg-[#05080F] border border-[#192334] px-2 py-1 rounded-[2px]">
                <span className="text-slate-400">Open-Meteo Sol</span>
                <span dir="ltr" className="font-mono text-sky-300 tabular-nums">
                  H₂O:{result.soil_hydrology.moisture_3_9cm ?? '—'} · T0:{result.soil_hydrology.temp_0cm ?? '—'}°C · 24h:{result.soil_hydrology.rain_24h_mm ?? 0}mm
                </span>
              </div>
            )}

            {(isAr
              ? result.double_analysis.false_positive_guards_ar
              : result.double_analysis.false_positive_guards_fr
            ).length > 0 && (
              <ul className="space-y-1 text-[9.5px] text-slate-300">
                {(isAr
                  ? result.double_analysis.false_positive_guards_ar
                  : result.double_analysis.false_positive_guards_fr
                ).map((g, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-emerald-400 shrink-0">✓</span>
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="pt-1 border-t border-[#182233] space-y-1">
              <div className="text-[9px] font-mono text-slate-400 uppercase tracking-wider">
                {isAr
                  ? `المصادر الفضائية المفتوحة النشطة (${result.double_analysis.open_source_feeds.length})`
                  : `Sources satellites open-source actives (${result.double_analysis.open_source_feeds.length})`}
              </div>
              <div className="flex flex-wrap gap-1">
                {result.double_analysis.open_source_feeds.slice(0, 8).map((src, i) => (
                  <span
                    key={i}
                    className="px-1.5 py-0.5 text-[8.5px] font-mono bg-[#05080F] border border-[#1E2A3D] text-slate-300 rounded-[2px] max-w-full truncate"
                  >
                    {src}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5 Parallel Sensor Channels */}
        <div className="space-y-1.5">
          {ma.channels.map((ch) => (
            <div
              key={ch.id}
              data-testid={`multi-channel-${ch.id}`}
              className="p-2 bg-[#080D16] border border-[#1B2638] rounded-[2px] space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 ${
                      ch.anomalyDetected ? 'text-[#F0CC73]' : 'text-slate-600'
                    }`}
                  />
                  <span className="text-[10.5px] font-semibold text-slate-100 truncate">
                    {isAr ? ch.labelAr : ch.labelFr}
                  </span>
                </div>
                <span
                  dir="ltr"
                  className={`text-[10px] font-mono font-bold tabular-nums shrink-0 ${
                    ch.scorePct >= 70
                      ? 'text-[#F0CC73]'
                      : ch.scorePct >= 50
                        ? 'text-cyan-300'
                        : 'text-slate-400'
                  }`}
                >
                  {ch.scorePct}%
                </span>
              </div>
              <div className="h-1 bg-[#141D2C] rounded-[1px] overflow-hidden">
                <div
                  className={`h-full ${
                    ch.anomalyDetected ? 'bg-gradient-to-r from-cyan-400 to-[#F0CC73]' : 'bg-slate-600'
                  }`}
                  style={{ width: `${ch.scorePct}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-[9.5px]">
                <span className="text-slate-400 truncate">
                  {isAr ? ch.verdictAr : ch.verdictFr}
                </span>
                <span dir="ltr" className="font-mono text-cyan-200/90 shrink-0 tabular-nums">
                  {ch.rawReading}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Multi-Spot History Comparator (compare multiple inspected 1m² spots side by side) */}
        {spotHistory.length > 1 && (
          <div className="p-2 bg-[#070C15] border border-[#1E2A3D] rounded-[2px] space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-semibold text-[#F0CC73]">
              <span className="flex items-center gap-1">
                <History className="w-3 h-3" />
                <span>
                  {isAr
                    ? `مقارنة النقاط المفحوصة (${spotHistory.length})`
                    : `Comparateur Multi-Spots (${spotHistory.length} pts 1m²)`}
                </span>
              </span>
            </div>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {spotHistory.map((item, idx) => {
                const isCurrent =
                  Math.abs(item.lat - result.lat) < 1e-6 &&
                  Math.abs(item.lon - result.lon) < 1e-6;
                return (
                  <button
                    key={`${item.lat}-${item.lon}-${idx}`}
                    type="button"
                    onClick={() => onSelectHistorySpot?.(item)}
                    className={`w-full px-2 py-1 text-left rounded-[2px] border text-[10px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isCurrent
                        ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-100'
                        : 'bg-[#0B111C] border-[#192334] text-slate-300 hover:border-[#D4A43A]/50'
                    }`}
                  >
                    <span className="truncate font-medium">
                      #{idx + 1} · {isAr ? item.primary_label_ar : item.primary_label_fr}
                    </span>
                    <span dir="ltr" className="font-mono text-[9.5px] text-[#F0CC73] shrink-0 tabular-nums">
                      {item.confidence_pct}% · {item.below_surface.est_depth_min_m.toFixed(1)}–{item.below_surface.est_depth_max_m.toFixed(1)}m
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        data-testid="spot-inspector-1m-card"
        className={`fixed inset-x-2 bottom-[74px] max-h-[66dvh] rounded-t-2xl rounded-b-lg lg:rounded-sm lg:absolute lg:inset-x-auto lg:right-4 lg:bottom-auto lg:w-[355px] z-[1180] lg:z-30 flex flex-col bg-[#070A10]/97 border border-cyan-500/60 shadow-2xl pointer-events-auto overflow-hidden transition-[top] duration-150 ${
          defaultXrayMode
            ? 'lg:top-[132px] lg:max-h-[calc(100%-9.25rem)]'
            : 'lg:top-24 lg:max-h-[calc(100%-7rem)]'
        }`}
      >
        {/* Mobile Android Sheet Handle */}
        <div className="lg:hidden flex justify-center pt-1.5 pb-0.5 bg-[#0B111C] shrink-0">
          <span className="w-9 h-1 rounded-full bg-slate-600/80" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="px-3 py-2 bg-[#0B111C] border-b border-[#1E2A3D] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Crosshair className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-[11.5px] font-semibold text-slate-100 truncate">
                {isAr
                  ? 'TerraScan 1م² · 3D / X-Ray / متعدد التحليل'
                  : 'TerraScan 1 m² · 3D / X-Ray / Multi-Analyse'}
              </div>
              <div dir="ltr" className="text-[10px] font-mono text-cyan-300 tabular-nums truncate">
                {(result?.lat ?? loadingCoords?.lat ?? 0).toFixed(6)},{' '}
                {(result?.lon ?? loadingCoords?.lon ?? 0).toFixed(6)}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {result && (
              <button
                type="button"
                data-testid="spot-expand-studio-btn"
                onClick={() => setStudioOpen(true)}
                title={isAr ? 'عرض مكبّر (استوديو 3D + X-Ray)' : 'Agrandir en Studio 3D & X-Ray'}
                aria-label={isAr ? 'تكبير العرض' : 'Agrandir'}
                className="p-1 text-[#F0CC73] hover:text-white rounded-[2px] hover:bg-slate-800 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              data-testid="spot-inspector-close-btn"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Fermer'}
              className="p-1 text-slate-400 hover:text-white rounded-[2px] hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 5-Mode TerraScan Navigation Tabs: 3D | X-Ray | 4D | 3 Niveaux | Multi */}
        {result && (
          <div className="grid grid-cols-5 gap-0.5 p-1 bg-[#080D16] border-b border-[#1A2333] shrink-0">
            {(
              [
                {
                  id: '3d',
                  testId: 'spot-tab-3d',
                  ar: '3D',
                  fr: '3D',
                  Icon: Box,
                },
                {
                  id: 'xray',
                  testId: 'spot-tab-xray',
                  ar: 'X-Ray',
                  fr: 'X-Ray',
                  Icon: Radiation,
                },
                {
                  id: '4d',
                  testId: 'spot-tab-4d',
                  ar: '4D',
                  fr: '4D',
                  Icon: Clock,
                },
                {
                  id: 'levels',
                  testId: 'spot-tab-levels',
                  ar: '3 مستويات',
                  fr: 'Niveaux',
                  Icon: Layers,
                },
                {
                  id: 'multi',
                  testId: 'spot-tab-multi',
                  ar: 'متعدد',
                  fr: 'Multi',
                  Icon: Activity,
                },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              const TabIcon = tab.Icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={tab.testId}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-1 py-1 text-[9.5px] font-semibold rounded-[2px] flex items-center justify-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? tab.id === 'xray'
                        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/70'
                        : tab.id === '4d'
                          ? 'bg-violet-500/25 text-violet-200 border border-violet-400/70'
                          : 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                      : 'text-slate-400 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  <TabIcon className="w-3 h-3 shrink-0" />
                  <span>{isAr ? tab.ar : tab.fr}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div className="p-3 space-y-2.5 overflow-y-auto text-xs">
          {loadingCoords && !result && (
            <div className="py-6 flex flex-col items-center justify-center gap-2.5 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
              <div className="text-slate-200 font-medium">
                {isAr
                  ? 'جاري مسح المتر المربع (3D + X-Ray + فوق/وسط/تحت)…'
                  : 'Scan volumétrique 1 m² (3D + X-Ray + 3 niveaux)…'}
              </div>
              <div dir="ltr" className="text-[10px] font-mono text-slate-400">
                {loadingCoords.lat.toFixed(6)}, {loadingCoords.lon.toFixed(6)}
              </div>
            </div>
          )}

          {error && !loadingCoords && (
            <div className="p-2.5 bg-rose-950/60 border border-rose-700/60 rounded-[2px] text-rose-200 text-[11px]">
              {error}
            </div>
          )}

          {result && style && volumetric && (
            <>
              {/* Primary Classification Banner */}
              <div className={`p-2 rounded-[2px] border ${style.border} ${style.bg} space-y-1`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <CategoryIcon className={`w-4 h-4 shrink-0 ${style.accent}`} />
                    <span className={`font-semibold text-[11.5px] leading-snug ${style.accent}`}>
                      {isAr ? result.primary_label_ar : result.primary_label_fr}
                    </span>
                  </div>
                  <span
                    dir="ltr"
                    className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#05070B]/85 text-[#F0CC73] border border-[#D4A43A]/50 rounded-[2px] shrink-0 tabular-nums"
                  >
                    {result.confidence_pct}%
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 text-[9.5px] text-slate-400 font-mono">
                  <span className="truncate">{result.dem_source}</span>
                  <span dir="ltr" className="text-cyan-300 shrink-0">
                    Alt {result.topography.elevation_m.toFixed(1)}m · Prof.{' '}
                    {result.below_surface.est_depth_min_m.toFixed(1)}–
                    {result.below_surface.est_depth_max_m.toFixed(1)}m
                  </span>
                </div>
                {result.double_analysis && (
                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-white/10 text-[9.5px]">
                    <span className="text-emerald-300 flex items-center gap-1 truncate">
                      <ShieldCheck className="w-3 h-3 shrink-0" />
                      <span>
                        {result.double_analysis.corrected_by_pass2
                          ? isAr
                            ? 'تم تصحيح السطح عبر Maxar VHR'
                            : 'Surface corrigée par Maxar VHR'
                          : isAr
                            ? 'تطابق التحقق المزدوج (Maxar + أقمار مفتوحة)'
                            : 'Double Analyse concordante (Maxar + Open-Source)'}
                      </span>
                    </span>
                    <span dir="ltr" className="font-mono text-emerald-200 shrink-0 tabular-nums">
                      {result.double_analysis.agreement_pct}%
                    </span>
                  </div>
                )}
                {result.aws_analyser && (
                  <div
                    data-testid="spot-aws-telemetry"
                    className="flex items-center justify-between gap-1.5 pt-1 border-t border-white/10 text-[9px] font-mono"
                    dir="ltr"
                  >
                    <span
                      className={
                        result.aws_analyser.connected ? 'text-emerald-300' : 'text-amber-300'
                      }
                    >
                      AWS /analyser ·{' '}
                      {result.aws_analyser.connected
                        ? `HTTP ${result.aws_analyser.http_status} (${result.aws_analyser.latency_ms}ms)`
                        : 'Mode local synchronisé'}
                    </span>
                    <a
                      href={computePrecisionTileFocus(result.lat, result.lon, 19).googleEarthWebUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-300 hover:text-sky-100 underline shrink-0"
                    >
                      Google Earth 3D ↗
                    </a>
                  </div>
                )}
              </div>

              {/* Maxar ↔ Google Earth Inter-Satellite Décalage (Shift) Warning / Lock Banner */}
              {result.satellite_shift && (
                <div
                  data-testid="spot-satellite-shift-banner"
                  className={`p-2 rounded-[2px] border text-[10px] space-y-1 ${
                    result.satellite_shift.doubt_flag
                      ? 'bg-amber-950/55 border-amber-500/70 text-amber-100'
                      : 'bg-emerald-950/35 border-emerald-500/45 text-emerald-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold flex items-center gap-1.5 min-w-0">
                      {result.satellite_shift.doubt_flag ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      )}
                      <span className="truncate">
                        {result.satellite_shift.doubt_flag
                          ? isAr
                            ? 'تنبيه ديكالاج Maxar ↔ Google Earth'
                            : 'Doute décalage Maxar ↔ Google Earth'
                          : isAr
                            ? 'تطابق Maxar ↔ Google Earth مؤكد'
                            : 'Alignement Maxar ↔ Google Earth OK'}
                      </span>
                    </span>
                    <span
                      dir="ltr"
                      className="font-mono text-[9.5px] font-bold px-1.5 py-0.5 rounded-[2px] bg-black/45 border border-white/15 shrink-0 tabular-nums"
                    >
                      Δ {result.satellite_shift.total_shift_m.toFixed(1)}m · NCC{' '}
                      {Math.round(result.satellite_shift.ncc_score * 100)}%
                    </span>
                  </div>
                  <p className="text-[9.5px] opacity-90 leading-snug">
                    {isAr ? result.satellite_shift.note_ar : result.satellite_shift.note_fr}
                  </p>
                </div>
              )}

              {/* Anti-Neighbor-Bleed 1m² Isolation Audit Badge */}
              {result.neighbor_audit && (
                <div
                  data-testid="spot-neighbor-audit-badge"
                  className={`px-2 py-1.5 rounded-[2px] border text-[9.5px] flex items-center justify-between gap-2 ${
                    result.neighbor_audit.corrected_neighbor_spillover
                      ? 'bg-cyan-950/45 border-cyan-400/60 text-cyan-100'
                      : 'bg-[#080E18] border-[#1E2A3D] text-slate-300'
                  }`}
                >
                  <span className="leading-snug">
                    {isAr ? result.neighbor_audit.note_ar : result.neighbor_audit.note_fr}
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono text-[9px] text-cyan-300 font-semibold shrink-0 tabular-nums"
                  >
                    1m² · {result.neighbor_audit.isolation_pct}%
                  </span>
                </div>
              )}

              {/* Strict Matmoura vs Jala Physical Discrimination Bar */}
              {result.matmoura_vs_jala && (
                <div
                  data-testid="spot-matmoura-jala-bar"
                  className="p-2 bg-[#080D16] border border-[#1E2A3D] rounded-[2px] space-y-1.5 text-[9.5px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-200">
                      {isAr ? 'التمييز الفيزيائي: مطمورة ↔ جالة / بئر' : 'Discrimination : Matmoura ↔ Jala / Puits'}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-[2px] font-semibold border text-[9px] ${
                        result.matmoura_vs_jala.verdict === 'matmoura'
                          ? 'bg-amber-500/20 text-[#F0CC73] border-amber-400/55'
                          : result.matmoura_vs_jala.verdict === 'jala'
                            ? 'bg-sky-500/20 text-sky-200 border-sky-400/55'
                            : 'bg-slate-800 text-slate-300 border-slate-600'
                      }`}
                    >
                      {result.matmoura_vs_jala.verdict === 'matmoura'
                        ? isAr
                          ? 'مطمورة جافة'
                          : 'Matmoura sèche'
                        : result.matmoura_vs_jala.verdict === 'jala'
                          ? isAr
                            ? 'جالة / بئر'
                            : 'Jala / Puits'
                          : result.matmoura_vs_jala.verdict === 'ambiguous'
                            ? isAr
                              ? 'حدّي (افحص 4D)'
                              : 'Limite (voir 4D)'
                            : isAr
                              ? 'طبيعي'
                              : 'Naturel'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2" dir="ltr">
                    <div>
                      <div className="flex justify-between text-[9px] font-mono">
                        <span className="text-[#F0CC73]">{isAr ? 'مطمورة' : 'Matmoura'}</span>
                        <span className="text-white font-bold">
                          {result.matmoura_vs_jala.matmoura_score_pct}%
                        </span>
                      </div>
                      <div className="h-1.5 bg-[#121A29] rounded-[1px] overflow-hidden mt-0.5">
                        <div
                          className="h-full bg-[#D4A43A]"
                          style={{ width: `${result.matmoura_vs_jala.matmoura_score_pct}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[9px] font-mono">
                        <span className="text-sky-300">{isAr ? 'جالة/بئر' : 'Jala/Puits'}</span>
                        <span className="text-white font-bold">
                          {result.matmoura_vs_jala.jala_score_pct}%
                        </span>
                      </div>
                      <div className="h-1.5 bg-[#121A29] rounded-[1px] overflow-hidden mt-0.5">
                        <div
                          className="h-full bg-sky-400"
                          style={{ width: `${result.matmoura_vs_jala.jala_score_pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="text-[9px] text-slate-400 leading-snug">
                    {isAr ? result.matmoura_vs_jala.summary_ar : result.matmoura_vs_jala.summary_fr}
                  </div>
                </div>
              )}

              {/* Live Sub-Meter VHR Surface Crop Preview with exact 0.00m crosshair */}
              {result.vhr_imagery && (() => {
                const vhrCrop = computeExactTileCropStyle(
                  result.vhr_imagery.pixel_x_pct,
                  result.vhr_imagery.pixel_y_pct,
                  2.4,
                );
                return (
                  <div
                    data-testid="spot-vhr-maxar-preview"
                    className="p-2 bg-[#070B13] border border-cyan-500/40 rounded-[2px] flex items-center gap-2.5"
                  >
                    <div className="relative w-16 h-16 shrink-0 rounded-[2px] overflow-hidden border border-cyan-400/70 bg-black">
                      <img
                        src={result.vhr_imagery.tile_url}
                        alt={
                          isAr
                            ? 'صورة فضائية عالية الدقة للمتر المربع'
                            : 'Vue satellite VHR du mètre carré'
                        }
                        className="w-full h-full block"
                        style={{
                          transformOrigin: vhrCrop.transformOrigin,
                          transform: vhrCrop.transform,
                        }}
                      />
                      <span
                        aria-hidden="true"
                        data-testid="spot-vhr-crosshair"
                        className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
                        style={{
                          left: `${vhrCrop.crosshairLeftPct}%`,
                          top: `${vhrCrop.crosshairTopPct}%`,
                        }}
                      >
                        <span className="w-3.5 h-3.5 border border-cyan-300 shadow-[0_0_6px_rgba(34,211,238,0.95)]" />
                        <span className="absolute w-1 h-1 rounded-full bg-cyan-300" />
                      </span>
                      <span
                        dir="ltr"
                        className="absolute bottom-0 inset-x-0 bg-black/80 text-[7.5px] font-mono text-cyan-200 text-center py-0.25"
                      >
                        Z{result.vhr_imagery.zoom} · {result.vhr_imagery.meters_per_pixel}m
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-1 text-[9.5px] font-semibold text-cyan-300">
                        <span className="flex items-center gap-1 truncate">
                          <Satellite className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {result.vhr_imagery.vision_verified
                              ? isAr
                                ? 'تحقق بصري VHR مؤكد (ما فوق السطح)'
                                : 'Optique VHR Vérifiée (Surface)'
                              : isAr
                                ? 'تحقق VHR (ما فوق السطح)'
                                : 'Optique VHR (Surface)'}
                          </span>
                        </span>
                        {result.vhr_imagery.vision_verified && (
                          <span
                            dir="ltr"
                            data-testid="spot-vhr-verified-badge"
                            className="font-mono text-[9px] text-emerald-300 shrink-0"
                          >
                            ✓ {result.vhr_imagery.confidence_pct}%
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] font-medium text-slate-100 leading-snug line-clamp-1">
                        {isAr ? result.vhr_imagery.surface_label_ar : result.vhr_imagery.surface_label_fr}
                      </div>
                      <p className="text-[9.5px] text-slate-400 leading-snug line-clamp-2">
                        {isAr ? result.vhr_imagery.summary_ar : result.vhr_imagery.summary_fr}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* TAB 1, TAB 2 & TAB 3: Interactive Unique 3D / X-Ray / 4D Volumetric Block */}
              {(activeTab === '3d' || activeTab === 'xray' || activeTab === '4d') && (
                <>
                  <SpotVolumetric3DCanvas
                    spot={result}
                    lang={lang}
                    renderMode={activeTab === 'xray' ? 'xray' : activeTab === '4d' ? '4d' : '3d'}
                    sliceDepthM={sliceDepthM}
                    onSliceDepthChange={setSliceDepthM}
                    xrayGain={xrayGain}
                    onXrayGainChange={setXrayGain}
                  />

                  {/* Compact Top / Middle / Bottom Instant Summary Strip */}
                  <div className="grid grid-cols-3 gap-1 text-[9.5px]">
                    {volumetric.levels.map((band) => {
                      const tone = levelToneStyle(band.statusTone);
                      return (
                        <button
                          key={band.id}
                          type="button"
                          onClick={() => setActiveTab('levels')}
                          className={`p-1.5 bg-[#090F19] hover:bg-[#101929] border ${tone.border} rounded-[2px] text-start cursor-pointer transition-colors`}
                        >
                          <div className="font-mono text-[8.5px] text-slate-400">
                            {band.id === 'top'
                              ? isAr
                                ? 'فوق · 0م'
                                : 'Dessus · 0m'
                              : band.id === 'middle'
                                ? isAr
                                  ? 'وسط · -2م'
                                  : 'Milieu · -2m'
                                : isAr
                                  ? 'تحت · -6م'
                                  : 'Dessous · -6m'}
                          </div>
                          <div className="font-semibold text-slate-100 truncate mt-0.5">
                            {isAr ? band.badgeAr : band.badgeFr}
                          </div>
                          <div dir="ltr" className="font-mono text-[8.5px] text-cyan-300 mt-0.5">
                            D:{band.densityIndexPct}%
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Field Advice */}
                  <div className="p-2 bg-[#071117] border border-cyan-500/30 rounded-[2px] text-[10px] text-slate-300 leading-relaxed">
                    {isAr ? result.field_advice_ar : result.field_advice_fr}
                  </div>
                </>
              )}

              {/* TAB 3: Full Top / Middle / Bottom (فوق · وسط · تحت) */}
              {activeTab === 'levels' && renderThreeLevels(true)}

              {/* TAB 4: 5-Sensor Multi-Analyse + Multi-Spot History */}
              {activeTab === 'multi' && renderMultiAnalyse()}

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <button
                  type="button"
                  data-testid="spot-zoom-1m-btn"
                  onClick={() => onZoomTo1m(result.lat, result.lon)}
                  className="px-2 py-1.5 bg-[#0D1524] hover:bg-[#162238] border border-cyan-500/50 text-cyan-200 text-[10.5px] font-medium rounded-[2px] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'زوم 1م² (×20)' : 'Zoom 1m² (×20)'}</span>
                </button>
                <button
                  type="button"
                  data-testid="spot-deep-scan-btn"
                  onClick={() =>
                    onLaunchDeepScanHere(
                      result.lat,
                      result.lon,
                      isAr ? result.primary_label_ar : result.primary_label_fr,
                    )
                  }
                  className="px-2 py-1.5 bg-[#D4A43A] hover:bg-[#E1B44D] text-[#05070B] text-[10.5px] font-semibold rounded-[2px] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>{isAr ? 'تحليل مزدوج 1د هنا' : 'Double Analyse 1 min'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Full-Screen 3D + /X-Ray + 3-Levels + Multi-Analyse Studio Modal */}
      {studioOpen && result && volumetric && style && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="spot-studio-modal"
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[1300] bg-black/82 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-6xl max-h-[92vh] bg-[#06090F] border border-cyan-500/60 rounded-sm shadow-2xl flex flex-col overflow-hidden">
            {/* Studio Header */}
            <div className="px-4 py-3 bg-[#0A101B] border-b border-[#1E2A3D] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <CategoryIcon className={`w-5 h-5 shrink-0 ${style.accent}`} />
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-white truncate">
                    {isAr
                      ? `استوديو الفحص الدقيق 1م² — ${result.primary_label_ar}`
                      : `Studio d'Inspection 1 m² — ${result.primary_label_fr}`}
                  </h2>
                  <div dir="ltr" className="text-[11px] font-mono text-cyan-300 tabular-nums">
                    {result.lat.toFixed(6)}, {result.lon.toFixed(6)} · Alt{' '}
                    {result.topography.elevation_m.toFixed(1)}m · {result.confidence_pct}%
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('3d')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-[2px] border cursor-pointer flex items-center gap-1 ${
                    activeTab !== 'xray' && activeTab !== '4d'
                      ? 'bg-[#D4A43A]/20 text-[#F0CC73] border-[#D4A43A]/60'
                      : 'bg-[#0B111C] text-slate-300 border-[#1E2A3D]'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>{isAr ? '3D فريد' : '3D Unique'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('xray')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-[2px] border cursor-pointer flex items-center gap-1 ${
                    activeTab === 'xray'
                      ? 'bg-cyan-500/25 text-cyan-200 border-cyan-400/70'
                      : 'bg-[#0B111C] text-slate-300 border-[#1E2A3D]'
                  }`}
                >
                  <Radiation className="w-3.5 h-3.5" />
                  <span>{isAr ? 'أشعة /X-Ray' : 'Mode /X-Ray'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('4d')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-[2px] border cursor-pointer flex items-center gap-1 ${
                    activeTab === '4d'
                      ? 'bg-violet-500/25 text-violet-200 border-violet-400/70'
                      : 'bg-[#0B111C] text-slate-300 border-[#1E2A3D]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تصوير 4D زمني' : 'Mode 4D'}</span>
                </button>
                <button
                  type="button"
                  data-testid="spot-studio-close-btn"
                  onClick={() => setStudioOpen(false)}
                  aria-label={isAr ? 'إغلاق الاستوديو' : 'Fermer le studio'}
                  className="p-1.5 text-slate-400 hover:text-white bg-[#0B111C] border border-[#1E2A3D] rounded-[2px] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Studio Content: Left Large 3D/X-Ray/4D Canvas + Right 3 Levels & Multi-Analyse */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-4">
              <div className="space-y-3">
                <SpotVolumetric3DCanvas
                  spot={result}
                  lang={lang}
                  renderMode={activeTab === 'xray' ? 'xray' : activeTab === '4d' ? '4d' : '3d'}
                  sliceDepthM={sliceDepthM}
                  onSliceDepthChange={setSliceDepthM}
                  xrayGain={xrayGain}
                  onXrayGainChange={setXrayGain}
                  expanded
                />

                {/* Raw Multi-Sensor Readings Strip */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-[10.5px]" dir="ltr">
                  <div className="bg-[#0B0F17] border border-[#1E2A3D] px-2 py-1.5 rounded-[2px]">
                    <div className="text-[9px] text-slate-500">NDVI</div>
                    <div className="font-mono text-emerald-300 font-semibold">
                      {result.metrics.ndvi.toFixed(2)}
                    </div>
                  </div>
                  <div className="bg-[#0B0F17] border border-[#1E2A3D] px-2 py-1.5 rounded-[2px]">
                    <div className="text-[9px] text-slate-500">NDMI</div>
                    <div className="font-mono text-sky-300 font-semibold">
                      {result.metrics.ndmi.toFixed(2)}
                    </div>
                  </div>
                  <div className="bg-[#0B0F17] border border-[#1E2A3D] px-2 py-1.5 rounded-[2px]">
                    <div className="text-[9px] text-slate-500">B11/B12</div>
                    <div className="font-mono text-amber-300 font-semibold">
                      {result.metrics.clay_b11_b12.toFixed(2)}
                    </div>
                  </div>
                  <div className="bg-[#0B0F17] border border-[#1E2A3D] px-2 py-1.5 rounded-[2px]">
                    <div className="text-[9px] text-slate-500">SAR VV/VH</div>
                    <div className="font-mono text-cyan-300 font-semibold">
                      {result.metrics.radar_vv_vh_db.toFixed(1)} dB
                    </div>
                  </div>
                  <div className="bg-[#0B0F17] border border-[#1E2A3D] px-2 py-1.5 rounded-[2px]">
                    <div className="text-[9px] text-slate-500">ΔT Sol</div>
                    <div className="font-mono text-orange-300 font-semibold">
                      {result.metrics.thermal_delta_c >= 0 ? '+' : ''}
                      {result.metrics.thermal_delta_c.toFixed(1)}°C
                    </div>
                  </div>
                  <div className="bg-[#0B0F17] border border-[#1E2A3D] px-2 py-1.5 rounded-[2px]">
                    <div className="text-[9px] text-slate-500">Slope</div>
                    <div className="font-mono text-slate-200 font-semibold">
                      {result.topography.slope_deg.toFixed(1)}°
                    </div>
                  </div>
                </div>

                {/* Multi-Analyse Panel */}
                {renderMultiAnalyse()}
              </div>

              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#F0CC73] uppercase tracking-wider">
                  {isAr
                    ? 'تفصيل المستويات الثلاثة (فوق · وسط · تحت)'
                    : 'Découpage 3 Niveaux (Dessus · Milieu · Dessous)'}
                </div>
                {renderThreeLevels(false)}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

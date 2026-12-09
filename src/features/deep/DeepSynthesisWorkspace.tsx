import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Crosshair,
  Download,
  FastForward,
  Layers,
  MapPin,
  Radar,
  Satellite,
  ShieldCheck,
} from 'lucide-react';
import { PreciousMetalsDeepPanel } from '../../components/PreciousMetalsDeepPanel';
import { SubsurfaceProfileCard } from '../../components/SubsurfaceProfileCard';
import { triggerFileDownload } from '../../services/exportService';
import type { DocumentAnalysisResult } from '../../types/document';
import type {
  AnalysisResult,
  Language,
  MultiAiCrossReviewResult,
} from '../../types/geospatial';
import { buildDeepSiteSynthesis } from '../../utils/deepSynthesisEngine';
import { lookupMoroccoRegionalArchive } from '../../utils/fieldGuidanceEngine';
import type { AnalyzedSignReport } from '../../utils/signsEngine';

interface DeepSynthesisWorkspaceProps {
  lang: Language;
  analysisResult: AnalysisResult | null;
  documentResult: DocumentAnalysisResult | null;
  analyzedSigns: AnalyzedSignReport[];
  targetLabel: string | null;
  targetPoint: [number, number] | null;
  isBackendScanning: boolean;
  onRunDeepRescan: () => Promise<void>;
  multiAiReviews?: Record<string, MultiAiCrossReviewResult>;
  onMultiAiReviewCompleted?: (targetId: string, review: MultiAiCrossReviewResult) => void;
  onFocusCoordinate: (lat: number, lon: number, label: string) => void;
}

const DEEP_STAGES = [
  {
    ar: 'المرحلة 1/6: اقتناء بيانات الأقمار الخمسة + المرجع الصيفي لـ 3 سنين (<5% سحب)',
    fr: 'Étape 1/6 : Acquisition des 5 constellations + médiane estivale 3 ans (<5% nuages)',
  },
  {
    ar: 'المرحلة 2/6: تصحيح الإزاحة الفضائية (Anti-Décalage) وعزل الظلال والمنشآت الحديثة',
    fr: 'Étape 2/6 : Co-registration Anti-Décalage sub-pixel et rejet des faux positifs',
  },
  {
    ar: 'المرحلة 3/6: المسح المزدوج وبوابة التطابق الخماسي Z-Score (NDMI · NDVI · B11/12 · VV/VH · TPI)',
    fr: 'Étape 3/6 : Double-Passe et convergence stricte 5 indicateurs (Z-Score)',
  },
  {
    ar: 'المرحلة 4/6: التمييز الفيزيائي الدقيق للدفائن: الذهب (Au) والفضة (Ag) مقابل الحديد والبازلت',
    fr: 'Étape 4/6 : Discrimination physique caches Or (Au) & Argent (Ag) vs fer/basalte',
  },
  {
    ar: 'المرحلة 5/6: الإسقاط الهندسي ثلاثي الأبعاد والربط مع الوثائق والتقييدات وعلم الإشارات',
    fr: 'Étape 5/6 : Projection géométrique 3D et fusion manuscrits/signes rupestres',
  },
  {
    ar: 'المرحلة 6/6: المراجعة التكميلية بالذكاء الاصطناعي المتعدد (Gemini 4 · المراجع النقدي · DeepSeek · Duck.ai)',
    fr: 'Étape 6/6 : Contre-expertise multi-IA (Gemini 4 · Auditeur critique · DeepSeek · Duck.ai)',
  },
];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export const DeepSynthesisWorkspace: React.FC<DeepSynthesisWorkspaceProps> = ({
  lang,
  analysisResult,
  documentResult,
  analyzedSigns,
  targetLabel,
  targetPoint,
  isBackendScanning,
  onRunDeepRescan,
  multiAiReviews,
  onMultiAiReviewCompleted,
  onFocusCoordinate,
}) => {
  const isAr = lang === 'ar';
  const [durationMode, setDurationMode] = useState<'95s' | '120s' | '15s'>('95s');
  const [isDeepRunning, setIsDeepRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [backendDone, setBackendDone] = useState(false);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const targetDurationSec = durationMode === '120s' ? 120 : durationMode === '95s' ? 95 : 15;

  const synthesis = useMemo(
    () =>
      buildDeepSiteSynthesis({
        analysisResult,
        documentResult,
        analyzedSigns,
        targetLabel,
        targetPoint,
      }),
    [analysisResult, documentResult, analyzedSigns, targetLabel, targetPoint],
  );

  const regionalArchive = useMemo(
    () => lookupMoroccoRegionalArchive(synthesis.centerLat, synthesis.centerLon),
    [synthesis.centerLat, synthesis.centerLon],
  );

  const selectedTarget =
    synthesis.priorityTargets.find((t) => t.id === selectedTargetId) ||
    synthesis.priorityTargets[0] ||
    null;

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isDeepRunning) return;
    if (elapsedSec >= targetDurationSec && backendDone) {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsDeepRunning(false);
      setCompletedCycles((c) => c + 1);
    }
  }, [isDeepRunning, elapsedSec, targetDurationSec, backendDone]);

  const handleStartDeepAnalysis = async () => {
    if (isDeepRunning) return;
    setIsDeepRunning(true);
    setElapsedSec(0);
    setBackendDone(false);

    const startTime = Date.now();
    timerRef.current = window.setInterval(() => {
      const sec = Math.floor((Date.now() - startTime) / 1000);
      setElapsedSec(sec);
    }, 500);

    try {
      await onRunDeepRescan();
    } finally {
      setBackendDone(true);
    }
  };

  const handleAccelerateFinish = () => {
    if (!backendDone) return;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setElapsedSec(targetDurationSec);
    setIsDeepRunning(false);
    setCompletedCycles((c) => c + 1);
  };

  const handleExportDossier = () => {
    triggerFileDownload(
      JSON.stringify(
        {
          platform: 'AtlasSat Maroc — Deep Site Synthesis Dossier',
          ...synthesis,
        },
        null,
        2,
      ),
      `atlassat_deep_synthesis_${Date.now()}.json`,
      'application/json;charset=utf-8',
    );
  };

  const progressPct = isDeepRunning
    ? Math.min(99, Math.round((elapsedSec / targetDurationSec) * 100))
    : synthesis.hasSatelliteScan
      ? 100
      : 0;
  const currentStageIdx = Math.min(
    DEEP_STAGES.length - 1,
    Math.floor((progressPct / 100) * DEEP_STAGES.length),
  );
  const remainingSec = Math.max(0, targetDurationSec - elapsedSec);

  return (
    <section
      data-testid="deep-synthesis-workspace"
      aria-label={isAr ? 'التحليل المعمق والشامل للموقع' : 'Synthèse Profonde Multi-Preuves'}
      className="flex-1 flex flex-col min-h-0 bg-[#05070B] overflow-y-auto"
    >
      <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
        {/* Sovereign Command Banner + 2-Minute Deep Loop Trigger */}
        <div className="bg-[#0A0E15] border border-[#D4A43A]/45 rounded-sm p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#D4A43A]">
                <Radar className="w-5 h-5 shrink-0" aria-hidden="true" />
                <h1 className="font-display text-lg sm:text-xl font-semibold tracking-wide text-slate-50">
                  {isAr
                    ? 'غرفة التحليل المعمق والشامل للموقع (دمج جميع الأدلة)'
                    : 'Centre de Synthèse Profonde & Fusion Multi-Preuves'}
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-slate-400">
                {isAr ? (
                  <>
                    الموقع النشط: {synthesis.targetLabel}{' '}
                    <span dir="ltr" className="font-mono text-slate-300 tabular-nums">
                      ({synthesis.centerLat.toFixed(5)}, {synthesis.centerLon.toFixed(5)})
                    </span>{' '}
                    — يجمع الأقمار الخمسة + المسح المزدوج + المطابقة + الوثائق + علم الإشارات لتحقيق ضبط يتجاوز 80%.
                  </>
                ) : (
                  `Secteur actif : ${synthesis.targetLabel} (${synthesis.centerLat.toFixed(5)}, ${synthesis.centerLon.toFixed(5)}) — Fusionne les 5 satellites, double-passe, signature 8 bandes, manuscrits et signes rupestres.`
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div
                role="group"
                aria-label={isAr ? 'مدة التحليل المعمق' : 'Durée d’audit profond'}
                className="flex items-center bg-[#05070B] border border-[#1E2A3D] rounded-sm p-0.5 text-xs"
              >
                <button
                  type="button"
                  data-testid="deep-mode-95s"
                  aria-pressed={durationMode === '95s'}
                  disabled={isDeepRunning}
                  onClick={() => setDurationMode('95s')}
                  className={`px-2.5 py-1.5 rounded-[2px] font-medium cursor-pointer ${
                    durationMode === '95s'
                      ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {isAr ? 'دقيق (1د 35ث)' : 'Précis (1m 35s)'}
                </button>
                <button
                  type="button"
                  data-testid="deep-mode-120s"
                  aria-pressed={durationMode === '120s'}
                  disabled={isDeepRunning}
                  onClick={() => setDurationMode('120s')}
                  className={`px-2.5 py-1.5 rounded-[2px] font-medium cursor-pointer ${
                    durationMode === '120s'
                      ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {isAr ? 'معمق (2 دقيقتان)' : 'Profond (2 min)'}
                </button>
                <button
                  type="button"
                  data-testid="deep-mode-15s"
                  aria-pressed={durationMode === '15s'}
                  disabled={isDeepRunning}
                  onClick={() => setDurationMode('15s')}
                  className={`px-2.5 py-1.5 rounded-[2px] font-medium cursor-pointer ${
                    durationMode === '15s'
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/60'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {isAr ? 'تحقق سريع (15ث)' : 'Rapide (15 s)'}
                </button>
              </div>

              <button
                type="button"
                data-testid="start-deep-synthesis-btn"
                disabled={isDeepRunning || isBackendScanning}
                onClick={handleStartDeepAnalysis}
                className="px-4 py-2 bg-[#D4A43A] hover:bg-[#E5B84F] disabled:bg-slate-800 disabled:text-slate-400 text-[#05070B] font-semibold text-xs rounded-sm flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {isDeepRunning
                    ? isAr
                      ? `جارٍ التحليل المعمق (${formatClock(remainingSec)})`
                      : `Audit profond (${formatClock(remainingSec)})`
                    : isAr
                      ? 'إطلاق التحليل المعمق والمدقق'
                      : 'Lancer l’Audit Profond'}
                </span>
              </button>

              {synthesis.hasSatelliteScan && (
                <button
                  type="button"
                  data-testid="export-deep-dossier-btn"
                  onClick={handleExportDossier}
                  className="px-3 py-2 bg-[#05070B] hover:bg-[#131B2A] border border-[#1E2A3D] text-cyan-300 text-xs font-medium rounded-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'تصدير الملف' : 'Export JSON'}</span>
                </button>
              )}
            </div>
          </div>

          {/* 6-Stage Iterative Progress Bar (Visible while running) */}
          {isDeepRunning && (
            <div
              data-testid="deep-progress-panel"
              className="bg-[#05070B] border border-cyan-500/45 rounded-sm p-3.5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                  <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isAr
                      ? DEEP_STAGES[currentStageIdx].ar
                      : DEEP_STAGES[currentStageIdx].fr}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span dir="ltr" className="font-mono text-xs font-bold text-[#F0CC73] tabular-nums">
                    {progressPct}% · {formatClock(elapsedSec)} / {formatClock(targetDurationSec)}
                  </span>
                  {backendDone && (
                    <button
                      type="button"
                      data-testid="accelerate-deep-btn"
                      onClick={handleAccelerateFinish}
                      className="px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/60 text-emerald-200 rounded-sm text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <FastForward className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{isAr ? 'عرض التقرير الآن' : 'Afficher le dossier maintenant'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="h-2 bg-[#0F172A] rounded-[1px] overflow-hidden border border-[#1E2A3D]">
                <div
                  className="h-full bg-gradient-to-r from-[#D4A43A] via-cyan-400 to-emerald-400 transition-all duration-300"
                  style={{ width: `${Math.max(4, progressPct)}%` }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 text-[10.5px]">
                {DEEP_STAGES.map((st, idx) => {
                  const done = idx < currentStageIdx;
                  const active = idx === currentStageIdx;
                  return (
                    <div
                      key={idx}
                      className={`px-2 py-1.5 rounded-sm border flex items-center gap-1.5 ${
                        done
                          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                          : active
                            ? 'bg-cyan-500/10 border-cyan-500/50 text-cyan-200'
                            : 'bg-[#0A0E15] border-[#1A2333] text-slate-500'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{isAr ? st.ar : st.fr}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Top KPI Row: Overall Convergence Gauge + Evidence Inventory */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            data-testid="deep-convergence-card"
            className={`lg:col-span-5 bg-[#0A0E15] border rounded-sm p-4 space-y-3 ${
              synthesis.reachedHighPrecision80
                ? 'border-emerald-500/55'
                : 'border-[#D4A43A]/45'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {isAr ? 'مؤشر الضبط والتطابق الشامل' : 'Indice Global de Convergence'}
                </div>
                <div className="text-xs font-medium text-slate-200 mt-1">
                  {isAr ? synthesis.gradeAr : synthesis.gradeFr}
                </div>
              </div>
              <div
                dir="ltr"
                data-testid="deep-precision-score"
                className={`font-mono text-3xl font-bold tabular-nums ${
                  synthesis.reachedHighPrecision80
                    ? 'text-emerald-300'
                    : 'text-[#F0CC73]'
                }`}
              >
                {synthesis.overallPrecisionPct}%
              </div>
            </div>

            <div
              dir="ltr"
              className="h-2 bg-[#05070B] border border-[#1E2A3D] rounded-[1px] overflow-hidden relative"
            >
              <div
                className={`h-full transition-all duration-500 ${
                  synthesis.reachedHighPrecision80 ? 'bg-emerald-400' : 'bg-[#D4A43A]'
                }`}
                style={{ width: `${synthesis.overallPrecisionPct}%` }}
              />
              {/* 80% Reference Threshold Marker */}
              <div
                title="80%"
                className="absolute top-0 bottom-0 w-0.5 bg-white/85"
                style={{ left: '80%' }}
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[10.5px] pt-1">
              <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2 text-center">
                <div className="text-slate-400">{isAr ? 'أقمار حية' : 'Sat. Réels'}</div>
                <div dir="ltr" className="font-mono font-bold text-[#F0CC73] tabular-nums">
                  {synthesis.evidenceCounts.liveSatellites}/{synthesis.evidenceCounts.totalSatellites}
                </div>
              </div>
              <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2 text-center">
                <div className="text-slate-400">{isAr ? 'إشارات مدمجة' : 'Signes'}</div>
                <div dir="ltr" className="font-mono font-bold text-cyan-300 tabular-nums">
                  {synthesis.evidenceCounts.signs}
                </div>
              </div>
              <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2 text-center">
                <div className="text-slate-400">{isAr ? 'تشويش مرفوض' : 'Bruit Rejeté'}</div>
                <div dir="ltr" className="font-mono font-bold text-emerald-300 tabular-nums">
                  {synthesis.evidenceCounts.falsePositivesRejected} px
                </div>
              </div>
            </div>

            {completedCycles > 0 && (
              <div className="text-[10.5px] text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isAr
                    ? `اكتملت دورة التدقيق المعمق (#${completedCycles}) بنجاح.`
                    : `Cycle d’audit approfondi (#${completedCycles}) terminé.`}
                </span>
              </div>
            )}
          </div>

          {/* 5-Pillar Evidence Breakdown */}
          <div className="lg:col-span-7 bg-[#0A0E15] border border-[#1A2333] rounded-sm p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                <Satellite className="w-4 h-4 text-[#D4A43A]" aria-hidden="true" />
                <span>
                  {isAr
                    ? 'تفكيك محاور الثقة الخمسة (الشفافية الكاملة في الحساب)'
                    : 'Décomposition des 5 Piliers de Convergence'}
                </span>
              </h2>
            </div>

            <div className="space-y-2">
              {synthesis.pillars.map((p) => (
                <div
                  key={p.id}
                  data-testid={`pillar-${p.id}`}
                  className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-200">
                      {isAr ? p.labelAr : p.labelFr}{' '}
                      <span className="text-[10px] text-slate-500">({p.weightPct}%)</span>
                    </span>
                    <span
                      dir="ltr"
                      className={`font-mono font-bold tabular-nums ${
                        p.scorePct >= 80
                          ? 'text-emerald-300'
                          : p.scorePct >= 60
                            ? 'text-[#F0CC73]'
                            : 'text-slate-400'
                      }`}
                    >
                      {p.scorePct}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#0F172A] rounded-[1px] overflow-hidden">
                    <div
                      className={`h-full ${
                        p.scorePct >= 80
                          ? 'bg-emerald-400'
                          : p.scorePct >= 60
                            ? 'bg-[#D4A43A]'
                            : 'bg-cyan-500'
                      }`}
                      style={{ width: `${Math.max(3, p.scorePct)}%` }}
                    />
                  </div>
                  <p className="text-[10.5px] text-slate-400">
                    {isAr ? p.detailAr : p.detailFr}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Regional Historical Archive (Wasiya / Taqyid Context) & Day/Night Reflection Summary */}
        <div
          data-testid="deep-regional-archive-card"
          className="bg-[#0A0E15] border border-[#D4A43A]/35 rounded-sm p-4 grid grid-cols-1 lg:grid-cols-12 gap-4"
        >
          <div className="lg:col-span-8 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F0CC73]">
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isAr
                  ? `الأرشيف التاريخي ومصادر الوصايا والتقييدات: ${regionalArchive.regionAr}`
                  : `Archives Régionales, Wasiyas & Taqyids : ${regionalArchive.regionFr}`}
              </span>
            </div>
            <div className="text-[11px] text-cyan-300">
              {isAr ? regionalArchive.historicalPeriodsAr : regionalArchive.historicalPeriodsFr}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {isAr ? regionalArchive.archiveSummaryAr : regionalArchive.archiveSummaryFr}{' '}
              {isAr ? regionalArchive.knownTaqyidMotifsAr[0] : regionalArchive.knownTaqyidMotifsFr[0]}
            </p>
          </div>
          <div className="lg:col-span-4 grid grid-cols-2 gap-2 text-xs">
            <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5">
              <div className="text-[10px] text-slate-400">
                {isAr ? 'تباين ليل/نهار' : 'Contraste Jour/Nuit'}
              </div>
              <div dir="ltr" className="font-mono font-bold text-amber-300 text-base mt-0.5 tabular-nums">
                {typeof analysisResult?.filtering.day_night_thermal_contrast_c === 'number'
                  ? `Δ${analysisResult.filtering.day_night_thermal_contrast_c.toFixed(1)}°C`
                  : '—'}
              </div>
            </div>
            <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5">
              <div className="text-[10px] text-slate-400">
                {isAr ? 'ثبات الانعكاس التاريخي' : 'Stab. Historique'}
              </div>
              <div dir="ltr" className="font-mono font-bold text-cyan-300 text-base mt-0.5 tabular-nums">
                {typeof analysisResult?.filtering.historical_reflection_stability_pct === 'number'
                  ? `${analysisResult.filtering.historical_reflection_stability_pct.toFixed(1)}%`
                  : '—'}
              </div>
            </div>
            <div className="col-span-2 bg-[#05070B] border border-emerald-500/35 rounded-sm px-2.5 py-1.5 flex items-center justify-between">
              <span className="text-[10.5px] text-emerald-300">
                {isAr ? 'أهداف مؤكدة فوق 80%' : 'Cibles vérifiées ≥80%'}
              </span>
              <span dir="ltr" className="font-mono font-bold text-emerald-200 tabular-nums">
                {analysisResult?.filtering.high_confidence_targets_count ??
                  synthesis.priorityTargets.filter((t) => t.convergedScorePct >= 80).length}
              </span>
            </div>
          </div>
        </div>

        {/* Dedicated Deep Precious Metals (Gold Au / Silver Ag) & Multi-AI Cross-Review Panel */}
        {analysisResult?.caches?.targets?.[0]?.precious_metals && (
          <PreciousMetalsDeepPanel
            lang={lang}
            cache={analysisResult.caches.targets[0]}
            regionNameAr={analysisResult.caches.historical_context.region_name_ar}
            regionNameFr={analysisResult.caches.historical_context.region_name_fr}
            coregistration={analysisResult.filtering.coregistration}
            summerBaselineYears={analysisResult.filtering.multispectral_fusion?.summer_baseline_years}
            cachedReview={multiAiReviews?.[analysisResult.caches.targets[0].id] ?? null}
            onReviewCompleted={onMultiAiReviewCompleted}
          />
        )}

        {/* Cross-Validated Priority Targets + Embedded Subsurface Cross-Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 bg-[#0A0E15] border border-[#1A2333] rounded-sm p-4 space-y-3">
            <h2 className="text-xs font-semibold text-[#F0CC73] flex items-center gap-1.5">
              <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isAr
                  ? `الأهداف ذات الأولوية القصوى بعد الدمج (${synthesis.priorityTargets.length})`
                  : `Cibles Prioritaires Cross-Validées (${synthesis.priorityTargets.length})`}
              </span>
            </h2>

            {synthesis.priorityTargets.length === 0 ? (
              <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-4 text-xs text-slate-400 space-y-2">
                <p>
                  {isAr
                    ? 'لم يتم تشغيل مسح فضائي بعد. اضغط «إطلاق التحليل المعمق والمدقق» أعلاه لتشغيل الأقمار الخمسة والمسح المزدوج مباشرة.'
                    : 'Aucun scan satellitaire actif. Cliquez sur « Lancer l’Audit Profond » ci-dessus pour déclencher les 5 constellations.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {synthesis.priorityTargets.map((target) => {
                  const isSel = selectedTarget?.id === target.id;
                  return (
                    <div
                      key={target.id}
                      data-testid={`deep-target-${target.id}`}
                      className={`rounded-sm border p-3 space-y-2 transition-colors ${
                        isSel
                          ? 'bg-[#121824] border-[#D4A43A]/75'
                          : 'bg-[#05070B] border-[#1E2A3D] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedTargetId(target.id)}
                          className="text-start cursor-pointer min-w-0"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#F0CC73]">
                              {target.id}
                            </span>
                            <span className="text-xs font-semibold text-slate-100 truncate">
                              {isAr ? target.titleAr : target.titleFr}
                            </span>
                          </div>
                          <div dir="ltr" className="text-[10.5px] font-mono text-slate-400 mt-0.5 tabular-nums">
                            {target.lat.toFixed(6)}, {target.lon.toFixed(6)}
                          </div>
                        </button>
                        <span
                          dir="ltr"
                          className={`font-mono text-sm font-bold shrink-0 tabular-nums ${
                            target.convergedScorePct >= 80
                              ? 'text-emerald-300'
                              : 'text-[#F0CC73]'
                          }`}
                        >
                          {target.convergedScorePct}%
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {isAr ? target.verdictAr : target.verdictFr}
                      </p>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="text-[10px] text-cyan-300">
                          {target.nearestSignId
                            ? isAr
                              ? `أقرب إشارة: ${target.nearestSignId} (${target.nearestSignDistM} م)`
                              : `Signe proche : ${target.nearestSignId} (${target.nearestSignDistM} m)`
                            : isAr
                              ? 'تقييم فضائي مزدوج'
                              : 'Validation satellitaire double-passe'}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onFocusCoordinate(
                              target.lat,
                              target.lon,
                              `${target.id} · ${isAr ? target.titleAr : target.titleFr}`,
                            )
                          }
                          className="px-2.5 py-1 bg-[#0A0E15] hover:bg-[#1A2333] border border-[#D4A43A]/50 text-[#F0CC73] rounded-sm text-[10.5px] flex items-center gap-1 cursor-pointer"
                        >
                          <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{isAr ? 'تحديد على الخريطة' : 'Voir sur carte'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Selected Target Deep Subsurface Profile + Field Brief */}
          <div className="lg:col-span-6 space-y-4">
            {selectedTarget && (selectedTarget.morphology || selectedTarget.fieldBrief) ? (
              <SubsurfaceProfileCard
                lang={lang}
                targetId={selectedTarget.id}
                accent={
                  selectedTarget.sourceTrack === 'cavity'
                    ? 'gold'
                    : selectedTarget.sourceTrack === 'cache'
                      ? 'cyan'
                      : 'emerald'
                }
                morphology={selectedTarget.morphology}
                fieldBrief={selectedTarget.fieldBrief}
              />
            ) : (
              <div className="bg-[#0A0E15] border border-[#1A2333] rounded-sm p-4 text-xs text-slate-400">
                {isAr
                  ? 'سيظهر هنا المقطع التقريبي تحت الأرض والوصف الميداني المفصل لأولوية البحث فور اكتمال المسح.'
                  : 'La coupe souterraine estimée et le briefing terrain détaillé s’afficheront ici dès la fin du scan.'}
              </div>
            )}

            {/* False-Positive Audit & Field Action Plan */}
            <div className="bg-[#0A0E15] border border-[#1A2333] rounded-sm p-4 space-y-3">
              <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {isAr
                    ? 'تدقيق احتمالية الخطأ وخطة التحقق الميداني'
                    : 'Audit Anti-Erreur & Plan de Vérification Terrain'}
                </span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-slate-300 list-disc list-inside leading-relaxed">
                {(isAr ? synthesis.riskAuditAr : synthesis.riskAuditFr).map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
              <div className="pt-2 border-t border-[#1A2333] space-y-1.5">
                <div className="text-[11px] font-semibold text-emerald-300">
                  {isAr ? 'خطوات التدخل الميداني المرتبة:' : 'Protocole d’intervention ordonné :'}
                </div>
                <ol className="space-y-1 text-[11px] text-slate-300 list-decimal list-inside leading-relaxed">
                  {(isAr ? synthesis.actionPlanAr : synthesis.actionPlanFr).map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Cpu,
  ExternalLink,
  Gem,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { aiReviewApi } from '../services/apiClient';
import type {
  CacheTarget,
  CoregistrationTelemetry,
  Language,
  MultiAiCrossReviewResult,
} from '../types/geospatial';

interface PreciousMetalsDeepPanelProps {
  lang: Language;
  cache: CacheTarget;
  regionNameAr?: string;
  regionNameFr?: string;
  coregistration?: CoregistrationTelemetry;
  summerBaselineYears?: number[];
  cachedReview?: MultiAiCrossReviewResult | null;
  onReviewCompleted?: (targetId: string, review: MultiAiCrossReviewResult) => void;
}

type ScienceTabId = 'geophysics' | 'geochemistry' | 'geomorphology' | 'archaeology';

export const PreciousMetalsDeepPanel: React.FC<PreciousMetalsDeepPanelProps> = ({
  lang,
  cache,
  regionNameAr,
  regionNameFr,
  coregistration,
  summerBaselineYears,
  cachedReview = null,
  onReviewCompleted,
}) => {
  const isAr = lang === 'ar';
  const pm = cache.precious_metals;
  const [scienceTab, setScienceTab] = useState<ScienceTabId>('geophysics');
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [localReview, setLocalReview] = useState<MultiAiCrossReviewResult | null>(cachedReview);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const review = cachedReview ?? localReview;

  if (!pm) return null;

  const handleRunMultiAiReview = async () => {
    if (isReviewing) return;
    setIsReviewing(true);
    setReviewError(null);
    try {
      const conv5 = cache.field_brief?.multispectral_metrics?.convergence_5;
      const result = await aiReviewApi.reviewTarget({
        target_id: cache.id,
        target_kind: 'cache',
        lat: cache.lat,
        lon: cache.lon,
        region_name_ar: regionNameAr,
        region_name_fr: regionNameFr,
        subtype_ar: pm.label_ar,
        subtype_fr: pm.label_fr,
        confidence_pct: cache.anomaly_strength_pct,
        est_depth_min_m: cache.morphology?.est_depth_min_m,
        est_depth_max_m: cache.morphology?.est_depth_max_m,
        est_width_m: cache.morphology?.est_width_m,
        est_length_m: cache.morphology?.est_length_m,
        coregistration_residual_m: coregistration?.residual_shift_m,
        summer_baseline_years: summerBaselineYears,
        sensors: {
          ndvi: cache.sensors.ndvi,
          ndwi: cache.sensors.ndwi,
          ndmi: cache.sensors.ndmi,
          clay_carbonate: cache.sensors.clay_carbonate,
          ferric_oxide: cache.sensors.ferric_oxide,
          palsar_db: cache.sensors.palsar_db,
          sentinel1_db: cache.sensors.sentinel1_db,
          radar_vv_vh_db: cache.sensors.radar_vv_vh_db,
          thermal_delta_c: cache.sensors.thermal_delta_c,
          tpi_m: cache.sensors.tpi_m,
          slope_deg: cache.sensors.slope_deg,
          elevation_m: cache.sensors.elevation_m,
        },
        convergence_5: conv5
          ? {
              z_ndmi: conv5.z_ndmi,
              z_ndvi: conv5.z_ndvi,
              z_mineral_b11_b12: conv5.z_mineral_b11_b12,
              z_vv_vh: conv5.z_vv_vh,
              z_tpi: conv5.z_tpi,
              indicators_converged: conv5.indicators_converged,
              convergence_score_pct: conv5.convergence_score_pct,
              grade: conv5.grade,
            }
          : undefined,
        precious_metals: {
          dominant_class: pm.dominant_class,
          gold_score_pct: pm.gold_score_pct,
          silver_score_pct: pm.silver_score_pct,
          iron_false_positive_risk_pct: pm.iron_false_positive_risk_pct,
          estimated_error_margin_pct: pm.estimated_error_margin_pct,
        },
      });
      setLocalReview(result);
      onReviewCompleted?.(cache.id, result);
    } catch (err) {
      setReviewError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر الاتصال بخدمة المراجعة متعددة الذكاء الاصطناعي.'
            : 'Échec de la revue multi-IA.',
      );
    } finally {
      setIsReviewing(false);
    }
  };

  const handleCopyExternalPrompt = async () => {
    if (!review?.external_audit_prompt) return;
    try {
      await navigator.clipboard.writeText(review.external_audit_prompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      // Ignore clipboard permission denial
    }
  };

  const isRejectedIron = pm.dominant_class === 'iron_mineral_rejected';

  return (
    <div
      data-testid={`precious-metals-panel-${cache.id}`}
      className="bg-[#080C14] border border-[#D4A43A]/45 rounded-sm p-2.5 space-y-2.5"
    >
      {/* Header: Precious Metals Discrimination */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Gem className="w-3.5 h-3.5 text-[#F0CC73] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#F0CC73]">
              {isAr
                ? 'التحليل المعمق للدفائن: الذهب (Au) والفضة (Ag)'
                : 'Analyse Profonde Métaux Nobles : Or (Au) & Argent (Ag)'}
            </div>
            <div className="text-[10px] text-slate-300 leading-snug">
              {isAr ? pm.label_ar : pm.label_fr}
            </div>
          </div>
        </div>
        <div
          dir="ltr"
          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-[2px] border shrink-0 tabular-nums ${
            pm.estimated_error_margin_pct <= 2.5
              ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/45'
              : 'bg-amber-950/50 text-amber-200 border-amber-500/40'
          }`}
        >
          ±{pm.estimated_error_margin_pct.toFixed(1)}% {isAr ? 'هامش' : 'marge'}
        </div>
      </div>

      {/* Gold / Silver / Iron-Rejection Quantitative Gauges */}
      <div className="grid grid-cols-3 gap-1.5 text-[10px]">
        <div className="bg-[#110E07] border border-[#D4A43A]/45 rounded-[2px] p-1.5 space-y-1">
          <div className="flex items-center justify-between text-amber-200">
            <span>{isAr ? 'ذهب Au' : 'Or Au'}</span>
            <span dir="ltr" className="font-mono font-bold text-[#F0CC73] tabular-nums">
              {pm.gold_score_pct}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-[#1F1A0F] rounded-[1px] overflow-hidden">
            <div
              className="h-full bg-[#F5C451]"
              style={{ width: `${pm.gold_score_pct}%` }}
            />
          </div>
        </div>

        <div className="bg-[#09111B] border border-sky-400/40 rounded-[2px] p-1.5 space-y-1">
          <div className="flex items-center justify-between text-slate-200">
            <span>{isAr ? 'فضة Ag' : 'Argent Ag'}</span>
            <span dir="ltr" className="font-mono font-bold text-sky-300 tabular-nums">
              {pm.silver_score_pct}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-[#132030] rounded-[1px] overflow-hidden">
            <div
              className="h-full bg-sky-300"
              style={{ width: `${pm.silver_score_pct}%` }}
            />
          </div>
        </div>

        <div className="bg-[#0B0F17] border border-[#1E2A3D] rounded-[2px] p-1.5 space-y-1">
          <div className="flex items-center justify-between text-slate-300">
            <span>{isAr ? 'خطر حديد' : 'Risque Fer'}</span>
            <span
              dir="ltr"
              className={`font-mono font-bold tabular-nums ${
                pm.iron_false_positive_risk_pct >= 50
                  ? 'text-rose-300'
                  : pm.iron_false_positive_risk_pct >= 30
                    ? 'text-amber-300'
                    : 'text-emerald-300'
              }`}
            >
              {pm.iron_false_positive_risk_pct}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-[#1A2232] rounded-[1px] overflow-hidden">
            <div
              className={`h-full ${
                pm.iron_false_positive_risk_pct >= 50 ? 'bg-rose-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${pm.iron_false_positive_risk_pct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Container & Zero-Décalage Summary */}
      <div className="bg-[#05070B] border border-[#1A2333] rounded-[2px] p-2 space-y-1 text-[10px]">
        <div className="flex items-start justify-between gap-2">
          <span className="text-slate-500 shrink-0">
            {isAr ? 'فرضية الوعاء:' : 'Contenant :'}
          </span>
          <span className="text-slate-200 text-end">
            {isAr ? pm.container_hypothesis_ar : pm.container_hypothesis_fr}
          </span>
        </div>
        {coregistration && (
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#141D2B]">
            <span className="text-emerald-300 font-medium">
              {isAr ? 'تصحيح إزاحة الساتليت:' : 'Anti-Décalage :'}
            </span>
            <span dir="ltr" className="font-mono text-emerald-200 tabular-nums">
              ±{coregistration.residual_shift_m.toFixed(2)}m ({coregistration.alignment_score_pct}%)
            </span>
          </div>
        )}
      </div>

      {/* 4-Science Interdisciplinary Study Selector */}
      <div className="space-y-1.5">
        <div
          role="tablist"
          className="grid grid-cols-4 gap-1 bg-[#05070B] border border-[#1E2A3D] rounded-[2px] p-0.5 text-[9.5px]"
        >
          {(
            [
              { id: 'geophysics', ar: 'جيوفيزياء', fr: 'Géophys.' },
              { id: 'geochemistry', ar: 'جيوكيمياء', fr: 'Géochim.' },
              { id: 'geomorphology', ar: 'تضاريس', fr: 'Géomorph.' },
              { id: 'archaeology', ar: 'آثار وميدان', fr: 'Archéo/XP' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={scienceTab === tab.id}
              onClick={() => setScienceTab(tab.id)}
              className={`py-1 px-1 rounded-[2px] font-medium cursor-pointer truncate ${
                scienceTab === tab.id
                  ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {isAr ? tab.ar : tab.fr}
            </button>
          ))}
        </div>

        <div className="bg-[#05070B] border border-[#1A2333] rounded-[2px] p-2 text-[10.5px] text-slate-200 leading-relaxed space-y-1.5">
          {scienceTab === 'geophysics' && (
            <p>{isAr ? pm.four_sciences.geophysics_ar : pm.four_sciences.geophysics_fr}</p>
          )}
          {scienceTab === 'geochemistry' && (
            <p>{isAr ? pm.four_sciences.geochemistry_ar : pm.four_sciences.geochemistry_fr}</p>
          )}
          {scienceTab === 'geomorphology' && (
            <p>{isAr ? pm.four_sciences.geomorphology_ar : pm.four_sciences.geomorphology_fr}</p>
          )}
          {scienceTab === 'archaeology' && (
            <>
              <p>{isAr ? pm.four_sciences.archaeology_ar : pm.four_sciences.archaeology_fr}</p>
              <div className="pt-1.5 border-t border-[#1A2333] text-[#F0CC73] text-[10px]">
                {isAr ? pm.xtrem_gold_silver_protocol_ar : pm.xtrem_gold_silver_protocol_fr}
              </div>
            </>
          )}
        </div>
      </div>

      {isRejectedIron && (
        <div className="flex items-start gap-1.5 bg-rose-950/35 border border-rose-500/45 rounded-[2px] p-2 text-[10px] text-rose-200">
          <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
          <span>
            {isAr
              ? 'تنبيه علمي: هذه النقطة تُظهر هالة أكاسيد حديد/بازلت قوية — لا يُنصح بالحفر دون فحص IAR=5 لتجنب المعادن الطبيعية.'
              : 'Alerte : fort halo d’oxydes ferriques/basalte — ne pas creuser sans test IAR=5.'}
          </span>
        </div>
      )}

      {/* Complementary Multi-AI Scientific Cross-Review (Gemini 4 + Skeptic + DeepSeek + Duck.ai) */}
      <div className="pt-2 border-t border-[#1E2A3D] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold text-cyan-300 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isAr
                ? 'مراجعة تكميلية بالذكاء الاصطناعي (Gemini · DeepSeek · Duck.ai)'
                : 'Revue IA Complémentaire (Gemini · DeepSeek · Duck.ai)'}
            </span>
          </span>
        </div>

        <button
          type="button"
          data-testid={`run-multi-ai-review-btn-${cache.id}`}
          disabled={isReviewing}
          onClick={handleRunMultiAiReview}
          className="w-full py-1.5 px-3 text-[11px] font-semibold bg-[#D4A43A]/20 hover:bg-[#D4A43A]/30 disabled:opacity-60 text-[#F0CC73] border border-[#D4A43A]/60 rounded-[2px] flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          {isReviewing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>
                {isAr
                  ? 'جارٍ المراجعة العلمية المزدوجة (جيوفيزياء + مراجع نقدي)...'
                  : 'Revue scientifique croisée en cours...'}
              </span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>
                {review
                  ? isAr
                    ? 'إعادة تشغيل المراجعة متعددة الأنظمة'
                    : 'Relancer la revue multi-IA'
                  : isAr
                    ? 'إعادة التحليل والمراجعة بعدة أنظمة ذكاء اصطناعي'
                    : 'Lancer la contre-expertise multi-IA'}
              </span>
            </>
          )}
        </button>

        {reviewError && (
          <div className="text-[10px] text-rose-300 bg-rose-950/35 border border-rose-500/40 rounded-[2px] p-2">
            {reviewError}
          </div>
        )}

        {review && (
          <div
            data-testid={`multi-ai-review-result-${cache.id}`}
            className="space-y-2 pt-1"
          >
            {/* Consensus Banner */}
            <div className="bg-[#05070B] border border-emerald-500/40 rounded-[2px] p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="font-semibold text-emerald-300">
                  {isAr ? 'الخلاصة التوافقية متعددة الأنظمة' : 'Consensus Multi-Systèmes'}
                </span>
                <span dir="ltr" className="font-mono font-bold text-[#F0CC73] tabular-nums">
                  {review.consensus_confidence_pct}% · ±{review.estimated_error_margin_pct}%
                </span>
              </div>
              <p className="text-[10.5px] text-slate-200 leading-relaxed">
                {isAr ? review.consensus_verdict_ar : review.consensus_verdict_fr}
              </p>
              <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono text-slate-300 pt-1 border-t border-[#141D2B]" dir="ltr">
                <span className="text-[#F0CC73]">Au: {review.gold_assessment_pct}%</span>
                <span className="text-sky-300">Ag: {review.silver_assessment_pct}%</span>
                <span className="text-emerald-300">
                  {review.engines.filter((e) => e.status === 'live').length} LIVE AI
                </span>
              </div>
            </div>

            {/* Individual AI Engines */}
            <div className="space-y-1.5">
              {review.engines.map((eng) => (
                <div
                  key={eng.id}
                  className="bg-[#05070B] border border-[#1E2A3D] rounded-[2px] p-2 space-y-1 text-[10px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100">
                      {isAr ? eng.name_ar : eng.name_fr}
                    </span>
                    <span
                      dir="ltr"
                      className={`font-mono text-[9px] font-semibold shrink-0 ${
                        eng.status === 'live'
                          ? 'text-emerald-300'
                          : eng.status === 'unavailable'
                            ? 'text-slate-400'
                            : 'text-amber-300'
                      }`}
                    >
                      {eng.status === 'live'
                        ? `${eng.confidence_pct ?? review.consensus_confidence_pct}% · LIVE`
                        : eng.status === 'unavailable'
                          ? isAr
                            ? 'رصيد متوقف'
                            : 'Quota API'
                          : isAr
                            ? 'مراجعة تكميلية'
                            : 'Revue externe'}
                    </span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    {isAr ? eng.summary_ar : eng.summary_fr}
                  </p>
                  {(isAr ? eng.key_findings_ar : eng.key_findings_fr).length > 0 && (
                    <ul className="space-y-0.5 text-slate-300 text-[9.5px] list-disc list-inside">
                      {(isAr ? eng.key_findings_ar : eng.key_findings_fr).map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  )}
                  {(isAr ? eng.risk_flags_ar : eng.risk_flags_fr).length > 0 && (
                    <div className="text-[9.5px] text-amber-300 pt-0.5">
                      {(isAr ? eng.risk_flags_ar : eng.risk_flags_fr).join(' · ')}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* 1-Click Copy Packet + Direct Links to DeepSeek & Duck.ai */}
            <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-[2px] p-2 space-y-1.5">
              <div className="text-[9.5px] text-slate-400">
                {isAr
                  ? 'للمراجعة التكميلية الإضافية خارج المنصة (انسخ حزمة القياسات الحقيقية والصقها مباشرة):'
                  : 'Pour contre-expertise complémentaire externe (copiez le paquet télémétrique réel) :'}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid={`copy-ai-packet-btn-${cache.id}`}
                  onClick={handleCopyExternalPrompt}
                  className="px-2 py-1 text-[10px] font-medium bg-[#121A28] hover:bg-[#1B263B] text-slate-100 border border-[#2B3B54] rounded-[2px] flex items-center gap-1 cursor-pointer"
                >
                  {copiedPrompt ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-300">
                        {isAr ? 'تم نسخ حزمة البيانات' : 'Paquet copié'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-[#F0CC73]" />
                      <span>{isAr ? 'نسخ حزمة القياسات' : 'Copier paquet'}</span>
                    </>
                  )}
                </button>
                <a
                  href="https://chat.deepseek.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 text-[10px] font-medium bg-[#0E1624] hover:bg-[#162238] text-cyan-300 border border-cyan-500/40 rounded-[2px] inline-flex items-center gap-1"
                >
                  <span>DeepSeek</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href="https://duck.ai"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-1 text-[10px] font-medium bg-[#0E1624] hover:bg-[#162238] text-amber-200 border border-amber-500/40 rounded-[2px] inline-flex items-center gap-1"
                >
                  <span>Duck.ai</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

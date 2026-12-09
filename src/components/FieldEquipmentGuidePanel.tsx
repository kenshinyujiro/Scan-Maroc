import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Layers,
  Radio,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import type { Language } from '../types/geospatial';
import {
  ASYAKH_FIELD_STEPS,
  computeXpXtremHunterSettings,
  XTREM_HUNTER_WORKFLOW_STEPS,
  type SoilMineralizationLevel,
  type XtremTargetProfile,
} from '../utils/fieldGuidanceEngine';

interface FieldEquipmentGuidePanelProps {
  lang: Language;
}

export const FieldEquipmentGuidePanel: React.FC<FieldEquipmentGuidePanelProps> = ({ lang }) => {
  const isAr = lang === 'ar';
  const [guideTab, setGuideTab] = useState<'xtrem' | 'asyakh' | 'combined'>('xtrem');
  const [soil, setSoil] = useState<SoilMineralizationLevel>('moderate');
  const [targetProfile, setTargetProfile] = useState<XtremTargetProfile>('cavity_with_metal');
  const [estimatedDepthM, setEstimatedDepthM] = useState<number>(2.5);

  const settings = useMemo(
    () =>
      computeXpXtremHunterSettings({
        soil,
        targetProfile,
        estimatedDepthM,
      }),
    [soil, targetProfile, estimatedDepthM],
  );

  return (
    <div
      data-testid="field-equipment-guide-panel"
      className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#05070B]"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header & Sub-Mode Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#1A2333] pb-4">
          <div className="space-y-1">
            <h1 className="font-display text-lg sm:text-xl font-semibold text-slate-100">
              {isAr
                ? 'الدليل الميداني الاحترافي: XP Xtrem Hunter (من A إلى Z) + علوم الأسياخ خطوة بخطوة'
                : 'Protocole Terrain Expert : XP Xtrem Hunter (A→Z) & Méthodologie Baguettes (Asyakh)'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              {isAr
                ? 'الضبط الدقيق للأجهزة والتقنيات الميدانية حسب نوع التربة المغربية وعمق الهدف لتفادي الإشارات الكاذبة.'
                : 'Calibrage précis selon la minéralisation du sol marocain et la profondeur pour éliminer les faux positifs.'}
            </p>
          </div>

          <div
            role="tablist"
            className="grid grid-cols-3 gap-1 bg-[#0A0E15] border border-[#1E2A3D] rounded-sm p-1 shrink-0"
          >
            <button
              type="button"
              role="tab"
              data-testid="equip-tab-xtrem"
              aria-selected={guideTab === 'xtrem'}
              onClick={() => setGuideTab('xtrem')}
              className={`px-3 py-2 text-xs font-medium rounded-[2px] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                guideTab === 'xtrem'
                  ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>XP Xtrem Hunter</span>
            </button>
            <button
              type="button"
              role="tab"
              data-testid="equip-tab-asyakh"
              aria-selected={guideTab === 'asyakh'}
              onClick={() => setGuideTab('asyakh')}
              className={`px-3 py-2 text-xs font-medium rounded-[2px] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                guideTab === 'asyakh'
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/60'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'علوم الأسياخ' : 'Baguettes (Asyakh)'}</span>
            </button>
            <button
              type="button"
              role="tab"
              data-testid="equip-tab-combined"
              aria-selected={guideTab === 'combined'}
              onClick={() => setGuideTab('combined')}
              className={`px-3 py-2 text-xs font-medium rounded-[2px] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                guideTab === 'combined'
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/60'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'خطة الدمج الكاملة' : 'Plan Combiné'}</span>
            </button>
          </div>
        </div>

        {/* TAB 1: XP Xtrem Hunter (DEUS II FMF Two-Box) Interactive Settings Calculator + A→Z */}
        {guideTab === 'xtrem' && (
          <div data-testid="equip-panel-xtrem" className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Dynamic Soil / Target / Depth Configurator */}
              <div className="lg:col-span-5 bg-[#0A0E15] border border-[#D4A43A]/45 rounded-sm p-4 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F0CC73] border-b border-[#1A2333] pb-2">
                  <Sliders className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isAr
                      ? 'حاسبة ضبط XP Xtrem Hunter (DEUS II FMF)'
                      : 'Calculateur de Réglages XP Xtrem Hunter (DEUS II FMF)'}
                  </span>
                </div>

                {/* Soil Mineralization */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-medium text-slate-300">
                    {isAr ? '1. طبيعة تربة الموقع المغربي' : '1. Type & minéralisation du sol'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'low', ar: 'كلسية / عادية جافة', fr: 'Calcaire / Sec normal' },
                        { id: 'moderate', ar: 'طينية / حمراء متوسطة', fr: 'Argile / Terre rouge' },
                        { id: 'high_iron', ar: 'بازلت / حديد (الأطلس)', fr: 'Basalte / Ferreux (Atlas)' },
                        { id: 'wet_saline', ar: 'رطبة / سبخة مالحة', fr: 'Humide / Salin' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`xtrem-soil-${opt.id}`}
                        onClick={() => setSoil(opt.id)}
                        className={`px-2.5 py-2 text-[11px] font-medium rounded-sm border text-start cursor-pointer transition-colors ${
                          soil === opt.id
                            ? 'bg-[#D4A43A]/20 border-[#D4A43A]/70 text-[#F0CC73]'
                            : 'bg-[#05070B] border-[#1E2A3D] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {isAr ? opt.ar : opt.fr}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Target Profile */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-medium text-slate-300">
                    {isAr ? '2. نوع الهدف المستهدف' : '2. Profil de la cible recherchée'}
                  </label>
                  <div className="space-y-1.5">
                    {(
                      [
                        {
                          id: 'cavity_with_metal',
                          ar: 'معدن داخل فراغ / مطمورة / غرفة (الأسياخ + Xtrem Hunter)',
                          fr: 'Masse métallique dans cavité / matmoura (Asyakh + Xtrem)',
                        },
                        {
                          id: 'deep_metallic_cache',
                          ar: 'دفينة معدنية متوسطة إلى كبيرة (1.2 – 3.5 م)',
                          fr: 'Cache métallique moyenne à grande (1.2 – 3.5 m)',
                        },
                        {
                          id: 'large_chest_deep',
                          ar: 'صندوق / كتلة معدنية ضخمة عميقة (2.5 – 5 م)',
                          fr: 'Coffre / grosse masse très profonde (2.5 – 5 m)',
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`xtrem-target-${opt.id}`}
                        onClick={() => setTargetProfile(opt.id)}
                        className={`w-full px-2.5 py-2 text-[11px] font-medium rounded-sm border text-start cursor-pointer transition-colors ${
                          targetProfile === opt.id
                            ? 'bg-cyan-500/20 border-cyan-500/70 text-cyan-200'
                            : 'bg-[#05070B] border-[#1E2A3D] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {isAr ? opt.ar : opt.fr}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Estimated Depth Slider */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="xtrem-depth-slider" className="text-slate-300 font-medium">
                      {isAr ? '3. العمق التقديري من المسح الفضائي' : '3. Profondeur estimée (satellite)'}
                    </label>
                    <span dir="ltr" className="font-mono font-bold text-[#F0CC73] tabular-nums">
                      {estimatedDepthM.toFixed(1)} m
                    </span>
                  </div>
                  <input
                    id="xtrem-depth-slider"
                    type="range"
                    min={1.0}
                    max={5.0}
                    step={0.5}
                    value={estimatedDepthM}
                    onChange={(e) => setEstimatedDepthM(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>
              </div>

              {/* Right: Recommended Live DEUS II / Xtrem Hunter Parameters */}
              <div className="lg:col-span-7 bg-[#0A0E15] border border-[#1A2333] rounded-sm p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A2333] pb-2">
                  <h2 className="text-xs font-semibold text-slate-100">
                    {isAr
                      ? 'الإعدادات الموصى بها لجهاز XP Xtrem Hunter في هذا الموقع'
                      : 'Réglages Recommandés XP Xtrem Hunter pour ce Site'}
                  </h2>
                  <span dir="ltr" className="text-[11px] font-mono text-emerald-300">
                    FMF NON-MOTION · {settings.expectedDepthM}
                  </span>
                </div>

                {/* 4 Numeric Parameters */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="bg-[#05070B] border border-[#D4A43A]/45 rounded-sm p-2.5 text-center">
                    <div className="text-[10px] text-slate-400">
                      {isAr ? 'الحساسية (Sens)' : 'Sensibilité'}
                    </div>
                    <div
                      dir="ltr"
                      data-testid="xtrem-val-sensitivity"
                      className="text-2xl font-mono font-bold text-[#F0CC73] mt-0.5 tabular-nums"
                    >
                      {settings.sensitivity}
                    </div>
                  </div>
                  <div className="bg-[#05070B] border border-cyan-500/45 rounded-sm p-2.5 text-center">
                    <div className="text-[10px] text-slate-400">
                      {isAr ? 'الاستجابة (React)' : 'Réactivité'}
                    </div>
                    <div dir="ltr" className="text-2xl font-mono font-bold text-cyan-300 mt-0.5 tabular-nums">
                      {settings.reactivity}
                    </div>
                  </div>
                  <div className="bg-[#05070B] border border-emerald-500/45 rounded-sm p-2.5 text-center">
                    <div className="text-[10px] text-slate-400">
                      {isAr ? 'الضبط التلقائي (Autotune)' : 'Autotune'}
                    </div>
                    <div dir="ltr" className="text-2xl font-mono font-bold text-emerald-300 mt-0.5 tabular-nums">
                      {settings.autotune}
                    </div>
                  </div>
                  <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5 text-center">
                    <div className="text-[10px] text-slate-400">
                      {isAr ? 'العتبة الصوتية (Threshold)' : 'Seuil Audio'}
                    </div>
                    <div dir="ltr" className="text-2xl font-mono font-bold text-slate-100 mt-0.5 tabular-nums">
                      {settings.audioThreshold}
                    </div>
                  </div>
                </div>

                {/* Detailed Technical Parameters */}
                <div className="space-y-2 text-[11.5px]">
                  <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5 space-y-1">
                    <div className="text-[10.5px] font-semibold text-[#F0CC73]">
                      {isAr ? 'الموازنة الأرضية (Ground Balance)' : 'Effet de Sol (Ground Balance)'}
                    </div>
                    <p className="text-slate-200 leading-relaxed">
                      {isAr ? settings.groundBalanceModeAr : settings.groundBalanceModeFr}
                    </p>
                    <p className="text-slate-400 text-[11px]">
                      {isAr ? settings.groundOffsetNoteAr : settings.groundOffsetNoteFr}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5 space-y-1">
                      <div className="text-[10.5px] font-semibold text-cyan-300">
                        {isAr ? 'رفض الحديد (IAR)' : 'Rejet Ferreux (IAR)'}
                      </div>
                      <p className="text-slate-300 leading-relaxed text-[11px]">
                        {isAr ? settings.ironRejectionNoteAr : settings.ironRejectionNoteFr}
                      </p>
                    </div>
                    <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5 space-y-1">
                      <div className="text-[10.5px] font-semibold text-emerald-300">
                        {isAr ? 'ارتفاع الحمل المثالي عن التربة' : 'Hauteur de portage optimale'}
                      </div>
                      <p className="text-slate-200 font-medium text-[11px]">
                        {settings.coilHeightCm}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* A → Z Workflow + Sweep Protocol + Anti-Error Rules */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-[#0A0E15] border border-[#1A2333] rounded-sm p-4 space-y-3">
                <h3 className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isAr
                      ? 'بروتوكول المسح الميداني الصحيح بـ XP Xtrem Hunter (خطوة بخطوة)'
                      : 'Protocole de Balayage Terrain XP Xtrem Hunter (Étape par Étape)'}
                  </span>
                </h3>
                <ol className="space-y-2 text-xs text-slate-300 leading-relaxed">
                  {(isAr ? settings.sweepProtocolAr : settings.sweepProtocolFr).map((line, i) => (
                    <li
                      key={i}
                      className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5"
                    >
                      {line}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="space-y-4">
                <div className="bg-[#0A0E15] border border-amber-500/40 rounded-sm p-4 space-y-3">
                  <h3 className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {isAr
                        ? 'قواعد تجنب الأخطاء والإشارات الكاذبة (مهم جداً)'
                        : 'Règles Anti-Erreur & Rejet des Faux Positifs'}
                    </span>
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-300 leading-relaxed list-disc list-inside">
                    {(isAr ? settings.antiErrorRulesAr : settings.antiErrorRulesFr).map((rule, i) => (
                      <li key={i}>{rule}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-[#0A0E15] border border-[#1A2333] rounded-sm p-4 space-y-2.5">
                  <h3 className="text-xs font-semibold text-[#F0CC73]">
                    {isAr ? 'مراحل العمل الكاملة (A → E)' : 'Chaîne Opérationnelle (A → E)'}
                  </h3>
                  <div className="space-y-2">
                    {XTREM_HUNTER_WORKFLOW_STEPS.map((st) => (
                      <div
                        key={st.stage}
                        className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5 flex items-start gap-2.5"
                      >
                        <span className="font-mono font-bold text-xs px-1.5 py-0.5 bg-[#D4A43A]/20 border border-[#D4A43A]/55 text-[#F0CC73] rounded-[2px] shrink-0">
                          {st.stage}
                        </span>
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-slate-100">
                            {isAr ? st.titleAr : st.titleFr}
                          </div>
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            {isAr ? st.detailsAr : st.detailsFr}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: علوم الأسياخ خطوة بخطوة (L-Rods Voids & Doorway Tracing) */}
        {guideTab === 'asyakh' && (
          <div data-testid="equip-panel-asyakh" className="space-y-4">
            <div className="bg-[#0A0E15] border border-cyan-500/40 rounded-sm p-3.5 text-xs text-slate-300 leading-relaxed flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                {isAr
                  ? 'منهجية الأسياخ الميدانية المرتبة: تُستعمل الأسياخ كأداة ترسيم أولي لمحيط الفراغات والمطامير والمداخل (بالتقاطع مع إحداثيات الأقمار فوق 80%)، على أن يُحسم القرار النهائي دائماً عبر التأكيد الفيزيائي بجهاز XP Xtrem Hunter أو الرادار الأرضي GPR.'
                  : 'Protocole structuré des baguettes (L-Rods) : utilisé pour le repérage préliminaire des contours de vides et entrées en croisement avec le satellite (>80%), avec validation physique obligatoire au XP Xtrem Hunter ou GPR.'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ASYAKH_FIELD_STEPS.map((st) => (
                <div
                  key={st.step}
                  className="bg-[#0A0E15] border border-[#1A2333] rounded-sm p-4 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 bg-cyan-500/20 border border-cyan-500/50 text-cyan-200 rounded-[2px]">
                        {isAr ? `الخطوة ${st.step}` : `Étape ${st.step}`}
                      </span>
                      <h2 className="text-xs sm:text-sm font-semibold text-slate-100">
                        {isAr ? st.titleAr : st.titleFr}
                      </h2>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {isAr ? st.actionAr : st.actionFr}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#1A2333] text-[11px] text-emerald-300 flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>{isAr ? 'ضابط التحقق: ' : 'Contrôle : '}</strong>
                      {isAr ? st.verificationAr : st.verificationFr}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: Combined Satellite + Asyakh + XP Xtrem Hunter Master Plan */}
        {guideTab === 'combined' && (
          <div data-testid="equip-panel-combined" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="bg-[#0A0E15] border border-[#D4A43A]/45 rounded-sm p-4 space-y-2.5">
                <div className="font-mono text-xs font-bold text-[#F0CC73]">
                  01 · {isAr ? 'المرحلة الفضائية (قبل الخروج)' : 'Phase Satellite (Avant départ)'}
                </div>
                <ul className="space-y-1.5 text-xs text-slate-300 list-disc list-inside leading-relaxed">
                  <li>
                    {isAr
                      ? 'استعمل «الموجه الفضائي الذكي» لتشغيل الأقمار المناسبة لتربة الموقع (الكلسية/الجبلية/الصحراوية).'
                      : 'Appliquer le Conseiller Satellite selon le relief et le sol du secteur.'}
                  </li>
                  <li>
                    {isAr
                      ? 'فعّل فلتر «مؤكد >80% فقط» ومطابقة النوعية (آبار↔آبار، مطامير↔مطامير، توفري↔توفري).'
                      : 'Activer le filtre >80% et l’appariement par classe (Puits, Matmoura, Toufri).'}
                  </li>
                  <li>
                    {isAr
                      ? 'افتح «وضع كشف الأبواب والمداخل» واحفظ إحداثيات مركز الفراغ + إحداثيات الباب المتوقع وشبكة 1م×1م.'
                      : 'Relever le centroïde de la cavité, le GPS de la porte probable et la grille 1m×1m.'}
                  </li>
                </ul>
              </div>

              <div className="bg-[#0A0E15] border border-cyan-500/45 rounded-sm p-4 space-y-2.5">
                <div className="font-mono text-xs font-bold text-cyan-300">
                  02 · {isAr ? 'مرحلة الأسياخ (تحديد الفراغ والمدخل)' : 'Phase Baguettes (Vide & Porte)'}
                </div>
                <ul className="space-y-1.5 text-xs text-slate-300 list-disc list-inside leading-relaxed">
                  <li>
                    {isAr
                      ? 'انطلق من خارج مربع 10م×10م نحو مركز الإحداثيات الفضائية وارسم حدود الفراغ من الجهات الأربع.'
                      : 'Approcher depuis l’extérieur du carré 10m×10m et baliser les 4 bords du vide.'}
                  </li>
                  <li>
                    {isAr
                      ? 'تحقق أن الشكل هندسي مغلق (دائري لمطمورة/بئر، أو مستطيل لغرفة) وليس شقاً عشوائياً.'
                      : 'Confirmer une géométrie fermée régulière (cercle ou rectangle) vs fissure naturelle.'}
                  </li>
                  <li>
                    {isAr
                      ? 'در حول المحيط 360° وطابق موضع المدخل مع سهم «رادار الأبواب» في AtlasSat.'
                      : 'Faire un tour complet 360° et croiser l’accès détecté avec le vecteur porte AtlasSat.'}
                  </li>
                </ul>
              </div>

              <div className="bg-[#0A0E15] border border-emerald-500/45 rounded-sm p-4 space-y-2.5">
                <div className="font-mono text-xs font-bold text-emerald-300">
                  03 · {isAr ? 'مرحلة XP Xtrem Hunter (الحسم الفيزيائي)' : 'Phase XP Xtrem Hunter (Verdict)'}
                </div>
                <ul className="space-y-1.5 text-xs text-slate-300 list-disc list-inside leading-relaxed">
                  <li>
                    {isAr
                      ? 'اضبط الحساسية والتوازن الأرضي حسب جدول الحاسبة، وطهّر نفسك تماماً من المعادن.'
                      : 'Appliquer les réglages calculés (Sensibilité, Ground Balance, IAR) sans aucun métal sur soi.'}
                  </li>
                  <li>
                    {isAr
                      ? 'امسح فوق مركز الفراغ بخطوط متقاطعة (X ثم Y بزاوية 90°) وطبّق «اختبار الرفع +40 سم».'
                      : 'Balayer en croix X/Y à 90° sur la zone cible et exécuter le test d’élévation +40 cm.'}
                  </li>
                  <li>
                    {isAr
                      ? 'افحص أول 40 سم بقرص عادي لعزل الحديد السطحي؛ إذا تطابقت الأدلة الثلاثة فالثقة القصوى مؤكدة.'
                      : 'Purger les 40 premiers cm au disque classique ; la triple convergence confirme la cible.'}
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

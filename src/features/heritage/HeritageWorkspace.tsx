import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Calculator,
  Check,
  Compass,
  Copy,
  Flame,
  Grid3X3,
  HeartHandshake,
  Info,
  Droplets,
  Mountain,
  ShieldCheck,
  Sparkles,
  Wind,
} from 'lucide-react';
import {
  GeoAstronomicalJafrPanel,
  GhazaliTazkiyahPanel,
  WellnessRuqyahPanel,
} from './HeritageAdvancedPanels';
import { TRANSLATIONS } from '../../i18n/translations';
import type { Language } from '../../types/geospatial';
import {
  analyzeJafrText,
  buildFieldHeritagePlate,
  buildWafq3x3,
  buildWafq4x4,
  buildWafq5x5,
  computeClassicalManuscriptProfile,
  DAILY_HERITAGE_SCHEDULE,
  getTodayHeritageWeekday,
  HERITAGE_METHODS_LIBRARY,
  SHAMS_AL_MAARIF_SEVEN_DAY_TABLE,
  type AbjadSystem,
  type ElementKey,
  type HeritageWeekday,
} from '../../utils/heritageEngine';

interface HeritageWorkspaceProps {
  lang: Language;
  activeTargetLabel?: string | null;
  activeDocTitle?: string | null;
  activeLat?: number;
  activeLon?: number;
}

type HeritageSubTab = 'jafr' | 'wellness' | 'tazkiyah' | 'awrad' | 'shams_tables' | 'kachf';

export const HeritageWorkspace: React.FC<HeritageWorkspaceProps> = ({
  lang,
  activeTargetLabel,
  activeDocTitle,
  activeLat = 31.4167,
  activeLon = -7.8,
}) => {
  const t = TRANSLATIONS[lang];
  const isRtl = lang === 'ar';

  const [subTab, setSubTab] = useState<HeritageSubTab>('jafr');
  const [jafrInput, setJafrInput] = useState('أغمات');
  const [abjadSystem, setAbjadSystem] = useState<AbjadSystem>('maghribi');
  const [selectedDay, setSelectedDay] = useState<HeritageWeekday>(() =>
    getTodayHeritageWeekday(),
  );
  const [wafqOrder, setWafqOrder] = useState<3 | 4 | 5>(3);
  const [wafqAnchor, setWafqAnchor] = useState<'jafr' | 'day'>('jafr');
  const [copiedPlate, setCopiedPlate] = useState(false);

  const jafrResult = useMemo(
    () => analyzeJafrText(jafrInput, abjadSystem),
    [jafrInput, abjadSystem],
  );

  const dayEntry = useMemo(
    () =>
      DAILY_HERITAGE_SCHEDULE.find((d) => d.day === selectedDay) ??
      DAILY_HERITAGE_SCHEDULE[0],
    [selectedDay],
  );

  const manuscriptProfile = useMemo(
    () => computeClassicalManuscriptProfile(jafrResult, dayEntry),
    [jafrResult, dayEntry],
  );

  const wafqSeed =
    wafqAnchor === 'jafr' && jafrResult.totalJumal > 0
      ? jafrResult.totalJumal
      : dayEntry.defaultWafqSeed;

  const wafqGrid = useMemo(
    () =>
      wafqOrder === 5
        ? buildWafq5x5(wafqSeed)
        : wafqOrder === 4
          ? buildWafq4x4(wafqSeed)
          : buildWafq3x3(wafqSeed),
    [wafqOrder, wafqSeed],
  );

  const fieldPlate = useMemo(
    () => buildFieldHeritagePlate(jafrInput, abjadSystem, selectedDay, wafqOrder),
    [jafrInput, abjadSystem, selectedDay, wafqOrder],
  );

  const handleCopyFieldPlate = () => {
    const textToCopy = isRtl ? fieldPlate.copyTextAr : fieldPlate.copyTextFr;
    navigator.clipboard?.writeText(textToCopy).catch(() => {});
    setCopiedPlate(true);
    window.setTimeout(() => setCopiedPlate(false), 2000);
  };

  const elementMeta: Record<
    ElementKey,
    { label: string; colorClass: string; barClass: string; Icon: React.FC<{ className?: string }> }
  > = {
    fire: {
      label: t.elementFire,
      colorClass: 'text-amber-300',
      barClass: 'bg-amber-500',
      Icon: Flame,
    },
    earth: {
      label: t.elementEarth,
      colorClass: 'text-emerald-300',
      barClass: 'bg-emerald-500',
      Icon: Mountain,
    },
    air: {
      label: t.elementAir,
      colorClass: 'text-cyan-300',
      barClass: 'bg-cyan-500',
      Icon: Wind,
    },
    water: {
      label: t.elementWater,
      colorClass: 'text-sky-300',
      barClass: 'bg-sky-500',
      Icon: Droplets,
    },
  };

  const totalLettersCount = Math.max(1, jafrResult.letters.length);

  return (
    <section
      data-testid="heritage-workspace"
      aria-label={t.heritageTitle}
      className="flex-1 flex flex-col min-h-0 bg-[#05070B] overflow-y-auto"
    >
      <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
        {/* Header + Methodological Clarity Notice */}
        <div className="flex flex-col gap-4 border-b border-[#1A2333] pb-4">
          <div className="space-y-1">
            <h1 className="font-display text-lg sm:text-xl font-semibold tracking-wide text-slate-100 text-balance">
              {t.heritageTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl">{t.heritageSubtitle}</p>
          </div>

          <div
            role="tablist"
            aria-label={t.heritageTitle}
            className="w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 bg-[#0B0F17] border border-slate-800 rounded-lg p-1.5"
          >
            <button
              type="button"
              role="tab"
              data-testid="heritage-tab-jafr"
              aria-selected={subTab === 'jafr'}
              onClick={() => setSubTab('jafr')}
              className={`min-w-0 px-2.5 py-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                subTab === 'jafr'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Calculator className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{isRtl ? 'الجفر والفلك' : 'Jafr & Astro'}</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="heritage-tab-wellness"
              aria-selected={subTab === 'wellness'}
              onClick={() => setSubTab('wellness')}
              className={`min-w-0 px-2.5 py-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                subTab === 'wellness'
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/50'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <HeartHandshake className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{isRtl ? 'الرقية والعافية' : 'Ruqyah & Bien-Être'}</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="heritage-tab-tazkiyah"
              aria-selected={subTab === 'tazkiyah'}
              onClick={() => setSubTab('tazkiyah')}
              className={`min-w-0 px-2.5 py-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                subTab === 'tazkiyah'
                  ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{isRtl ? 'التزكية والغزالي' : 'Tazkiyah A→Z'}</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="heritage-tab-awrad"
              aria-selected={subTab === 'awrad'}
              onClick={() => setSubTab('awrad')}
              className={`min-w-0 px-2.5 py-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                subTab === 'awrad'
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{isRtl ? 'الأوراد والتربيع' : 'Awrad & Tarbi‘'}</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="heritage-tab-shams"
              aria-selected={subTab === 'shams_tables'}
              onClick={() => setSubTab('shams_tables')}
              className={`min-w-0 px-2.5 py-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                subTab === 'shams_tables'
                  ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{isRtl ? 'جداول تراثية' : 'Tables'}</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="heritage-tab-kachf"
              aria-selected={subTab === 'kachf'}
              onClick={() => setSubTab('kachf')}
              className={`min-w-0 px-2.5 py-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                subTab === 'kachf'
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/50'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{isRtl ? 'الكشف والغزالي' : 'Kachf & Al-Ghazali'}</span>
            </button>
          </div>
        </div>

        <div
          data-testid="heritage-disclaimer"
          className="bg-[#0B0F17] border border-amber-500/35 rounded-md p-3.5 flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed"
        >
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{t.heritageDisclaimer}</p>
        </div>

        {/* SUB-PANEL 1: Jafr & Letter-Value Study */}
        {subTab === 'jafr' && (
          <div
            role="tabpanel"
            data-testid="heritage-panel-jafr"
            className="grid grid-cols-1 lg:grid-cols-12 gap-5"
          >
            <div className="lg:col-span-5 bg-[#0B0F17] border border-slate-800 rounded-lg p-4 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="jafr-input" className="block text-xs font-medium text-slate-300">
                  {t.jafrInputLabel}
                </label>
                <input
                  id="jafr-input"
                  data-testid="jafr-text-input"
                  type="text"
                  dir="auto"
                  value={jafrInput}
                  onChange={(e) => setJafrInput(e.target.value)}
                  placeholder={t.jafrInputPlaceholder}
                  className="w-full bg-[#07090E] border border-slate-700/80 rounded-md px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                />
              </div>

              {(activeTargetLabel || activeDocTitle) && (
                <div className="flex flex-wrap gap-2">
                  {activeTargetLabel && (
                    <button
                      type="button"
                      onClick={() => setJafrInput(activeTargetLabel)}
                      className="px-2.5 py-1 bg-[#07090E] hover:bg-slate-800 border border-slate-700 rounded text-[11px] text-cyan-300 cursor-pointer"
                    >
                      {t.jafrLoadActiveTarget}: {activeTargetLabel}
                    </button>
                  )}
                  {activeDocTitle && (
                    <button
                      type="button"
                      onClick={() => setJafrInput(activeDocTitle)}
                      className="px-2.5 py-1 bg-[#07090E] hover:bg-slate-800 border border-slate-700 rounded text-[11px] text-amber-300 cursor-pointer"
                    >
                      {t.jafrLoadDocTitle}: {activeDocTitle}
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-slate-300">
                  {t.jafrSystemLabel}
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#07090E] border border-slate-800 rounded-md">
                  <button
                    type="button"
                    data-testid="jafr-sys-maghribi"
                    aria-pressed={abjadSystem === 'maghribi'}
                    onClick={() => setAbjadSystem('maghribi')}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                      abjadSystem === 'maghribi'
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {t.jafrMaghribi}
                  </button>
                  <button
                    type="button"
                    data-testid="jafr-sys-mashriqi"
                    aria-pressed={abjadSystem === 'mashriqi'}
                    onClick={() => setAbjadSystem('mashriqi')}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                      abjadSystem === 'mashriqi'
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {t.jafrMashriqi}
                  </button>
                </div>
              </div>

              {/* Quick sample Moroccan places */}
              <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-1.5">
                {['أغمات', 'وليلي', 'تلوات', 'تافيلالت', 'شمس'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setJafrInput(preset)}
                    className="px-2.5 py-1 bg-[#07090E] hover:bg-slate-800 border border-slate-800 rounded text-xs text-slate-300 cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              {jafrResult.hasLatinApprox && (
                <p className="text-[11px] text-slate-400">{t.jafrLatinNotice}</p>
              )}
            </div>

            <div className="lg:col-span-7 space-y-4">
              {/* Summary Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3.5">
                  <div className="text-[11px] text-slate-400">{t.jafrTotalLabel}</div>
                  <div
                    dir="ltr"
                    data-testid="jafr-total-value"
                    className="text-2xl font-mono font-semibold text-amber-300 mt-1 tabular-nums"
                  >
                    {jafrResult.totalJumal}
                  </div>
                </div>
                <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3.5">
                  <div className="text-[11px] text-slate-400">{t.jafrRootLabel}</div>
                  <div
                    dir="ltr"
                    data-testid="jafr-root-value"
                    className="text-2xl font-mono font-semibold text-cyan-300 mt-1 tabular-nums"
                  >
                    {jafrResult.digitalRoot}
                  </div>
                </div>
                <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3.5">
                  <div className="text-[11px] text-slate-400">{t.jafrDominantElementLabel}</div>
                  <div
                    className={`text-base font-semibold mt-2 flex items-center gap-1.5 ${elementMeta[jafrResult.dominantElement].colorClass}`}
                  >
                    {React.createElement(elementMeta[jafrResult.dominantElement].Icon, {
                      className: 'w-4 h-4 shrink-0',
                    })}
                    <span>{elementMeta[jafrResult.dominantElement].label}</span>
                  </div>
                </div>
              </div>

              {/* 4 Elements Distribution */}
              <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-4 space-y-3">
                <h2 className="text-xs font-semibold text-slate-200">
                  {t.jafrElementsBreakdown}
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(['fire', 'earth', 'air', 'water'] as ElementKey[]).map((elKey) => {
                    const meta = elementMeta[elKey];
                    const count = jafrResult.elementCounts[elKey];
                    const pct = Math.round((count / totalLettersCount) * 100);
                    return (
                      <div
                        key={elKey}
                        className="bg-[#07090E] border border-slate-800/80 rounded p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className={`font-medium ${meta.colorClass}`}>{meta.label}</span>
                          <span dir="ltr" className="font-mono text-slate-300 tabular-nums">
                            {count}
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${meta.barClass} rounded-full`}
                            style={{ width: `${jafrResult.letters.length > 0 ? pct : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Letter-by-letter Table */}
              <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-4 space-y-3">
                <h2 className="text-xs font-semibold text-slate-200">
                  {t.jafrLettersTableTitle} ({jafrResult.letters.length})
                </h2>

                {jafrResult.letters.length === 0 ? (
                  <p className="text-xs text-slate-400">{t.jafrEmptyNotice}</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {jafrResult.letters.map((item, idx) => {
                      const meta = elementMeta[item.element];
                      return (
                        <div
                          key={`${item.normalizedChar}-${idx}`}
                          className="min-w-[60px] bg-[#07090E] border border-slate-800 rounded px-2.5 py-2 text-center space-y-0.5"
                        >
                          <div className="text-base font-semibold text-slate-100">
                            {item.originalChar}
                          </div>
                          <div dir="ltr" className="text-xs font-mono text-amber-300 tabular-nums">
                            {item.value}
                          </div>
                          <div className={`text-[10px] ${meta.colorClass}`}>{meta.label}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Classical Manuscript Philology & Codicological Profile */}
              <div
                data-testid="classical-manuscript-profile"
                className="bg-[#0A0E15] border border-[#D4A43A]/40 rounded-sm p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A2333] pb-2">
                  <h2 className="text-xs font-semibold text-[#F0CC73]">
                    {isRtl
                      ? 'التفصيل الكوديكولوجي المتقدم (الجمل الصغير · النورانية · المنزلة · الاستنطاق التراثي)'
                      : 'Analyse Codicologique Avancée (Petit Jumal · Lettres · Mansions · Indexation)'}
                  </h2>
                  <span dir="ltr" className="text-[10.5px] font-mono text-cyan-300 tabular-nums">
                    {isRtl ? `المنزلة #${manuscriptProfile.lunarMansionIndex}` : `Mansion #${manuscriptProfile.lunarMansionIndex}`}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
                    <div className="text-[10px] text-slate-400">
                      {isRtl ? 'الجمل الصغير' : 'Petit Jumal'}
                    </div>
                    <div dir="ltr" className="font-mono font-semibold text-[#F0CC73] text-sm tabular-nums">
                      {manuscriptProfile.smallJumal}
                    </div>
                  </div>
                  <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
                    <div className="text-[10px] text-slate-400">
                      {isRtl ? 'نورانية / ظلمانية' : 'Lumineuses / Sombres'}
                    </div>
                    <div dir="ltr" className="font-mono font-semibold text-cyan-300 text-sm tabular-nums">
                      {manuscriptProfile.luminousCount} / {manuscriptProfile.darkCount} ({manuscriptProfile.luminousRatioPct}%)
                    </div>
                  </div>
                  <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
                    <div className="text-[10px] text-slate-400">
                      {isRtl ? 'المنزلة القمرية' : 'Mansion Lunaire'}
                    </div>
                    <div className="font-semibold text-slate-100 text-xs truncate">
                      {isRtl ? manuscriptProfile.lunarMansionAr : manuscriptProfile.lunarMansionFr}
                    </div>
                  </div>
                  <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
                    <div className="text-[10px] text-slate-400">
                      {isRtl ? 'الاستنطاق الحرفي' : 'Code Abjadique'}
                    </div>
                    <div className="font-mono font-semibold text-emerald-300 text-xs truncate">
                      {manuscriptProfile.symbolicRootCodeAr}
                    </div>
                  </div>
                </div>

                <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5 space-y-1.5 text-[11px] leading-relaxed">
                  <div className="text-[#F0CC73] font-medium">
                    {isRtl ? manuscriptProfile.recommendedKeyAr : manuscriptProfile.recommendedKeyFr}
                  </div>
                  <p className="text-slate-300">
                    {isRtl ? manuscriptProfile.symbolicRootExplainAr : manuscriptProfile.symbolicRootExplainFr}
                  </p>
                  <p className="text-slate-400 text-[10.5px]">
                    {isRtl ? manuscriptProfile.lunarNatureAr : manuscriptProfile.lunarNatureFr}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-400">
                    {isRtl
                      ? 'يمكنك فتح الوفق المقترح مباشرة وتطبيق جدول التحصين والبروتوكول الميداني:'
                      : 'Ouvrir directement le Wafq recommandé et le protocole de terrain :'}
                  </span>
                  <button
                    type="button"
                    data-testid="open-recommended-wafq-btn"
                    onClick={() => {
                      setWafqOrder(manuscriptProfile.recommendedOrder);
                      setWafqAnchor('jafr');
                      setSubTab('awrad');
                    }}
                    className="px-3 py-1.5 bg-[#D4A43A]/15 hover:bg-[#D4A43A]/25 border border-[#D4A43A]/60 text-[#F0CC73] rounded-sm text-xs font-medium cursor-pointer"
                  >
                    {isRtl
                      ? `فتح الوفق ${manuscriptProfile.recommendedOrder}×${manuscriptProfile.recommendedOrder} والأوراد`
                      : `Ouvrir Wafq ${manuscriptProfile.recommendedOrder}×${manuscriptProfile.recommendedOrder} & Protocoles`}
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-12">
              <GeoAstronomicalJafrPanel
                lang={lang}
                placeName={jafrInput}
                onChangePlaceName={setJafrInput}
                abjadSystem={abjadSystem}
                lat={activeLat}
                lon={activeLon}
              />
            </div>
          </div>
        )}

        {/* SUB-PANEL: Authentic Ruqyah, Well-Being & Classical Literary Name Study */}
        {subTab === 'wellness' && (
          <WellnessRuqyahPanel lang={lang} abjadSystem={abjadSystem} />
        )}

        {/* SUB-PANEL: Authentic Ghazalian Tazkiyah A-to-Z & Astronomical Timekeeper */}
        {subTab === 'tazkiyah' && (
          <GhazaliTazkiyahPanel
            lang={lang}
            abjadSystem={abjadSystem}
            lat={activeLat}
            lon={activeLon}
          />
        )}

        {/* SUB-PANEL 2: Daily Awrad, Tarbi' & Wafq */}
        {subTab === 'awrad' && (
          <div
            role="tabpanel"
            data-testid="heritage-panel-awrad"
            className="space-y-5"
          >
            {/* Day Selector */}
            <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3.5 space-y-2.5">
              <span className="block text-xs font-medium text-slate-400">
                {t.awradDaySelectLabel}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
                {DAILY_HERITAGE_SCHEDULE.map((d) => {
                  const active = d.day === selectedDay;
                  return (
                    <button
                      key={d.day}
                      type="button"
                      data-testid={`awrad-day-${d.day}`}
                      aria-pressed={active}
                      onClick={() => setSelectedDay(d.day)}
                      className={`px-2.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/60'
                          : 'bg-[#07090E] text-slate-300 hover:bg-slate-800 border border-slate-800'
                      }`}
                    >
                      {isRtl ? d.dayAr : d.dayFr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Awrad, Tarbi' & Rasd Concepts */}
              <div className="lg:col-span-7 space-y-4">
                <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                    <div>
                      <h2 className="text-sm font-semibold text-cyan-300">
                        {isRtl ? dayEntry.awradTitleAr : dayEntry.awradTitleFr}
                      </h2>
                      <p className="text-[11px] text-slate-400">
                        {isRtl ? dayEntry.attributionAr : dayEntry.attributionFr}
                      </p>
                    </div>
                    <span dir="ltr" className="text-xs font-mono text-amber-300 tabular-nums">
                      {t.awradRecitationLabel}: ×{dayEntry.recommendedRecitationCount}
                    </span>
                  </div>

                  <p className="text-sm text-slate-100 leading-relaxed">
                    {isRtl ? dayEntry.awradTextAr : dayEntry.awradTranslitFr}
                  </p>
                  {!isRtl && (
                    <p dir="rtl" className="text-xs text-slate-400 leading-relaxed pt-1 border-t border-slate-800/80">
                      {dayEntry.awradTextAr}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-4 space-y-1.5">
                    <h3 className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.awradTarbiTitle}</span>
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {isRtl ? dayEntry.tarbiConceptAr : dayEntry.tarbiConceptFr}
                    </p>
                  </div>

                  <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-4 space-y-1.5">
                    <h3 className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.awradRasdTitle}</span>
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {isRtl ? dayEntry.rasdNoteAr : dayEntry.rasdNoteFr}
                    </p>
                  </div>
                </div>
              </div>

              {/* Right: Wafq 3x3 / 4x4 / 5x5 Architectural Reference Plate */}
              <div className="lg:col-span-5 bg-[#0A0E15] border border-[#D4A43A]/40 rounded-sm p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-100">{t.awradWafqTitle}</h2>
                  <span dir="ltr" className="text-xs font-mono text-[#F0CC73] tabular-nums">
                    Σ = {wafqGrid.targetSum}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1 p-1 bg-[#05070B] border border-[#1E2A3D] rounded-sm">
                  <button
                    type="button"
                    data-testid="wafq-order-3"
                    aria-pressed={wafqOrder === 3}
                    onClick={() => setWafqOrder(3)}
                    className={`px-2 py-1.5 text-[11px] font-medium rounded-[2px] cursor-pointer ${
                      wafqOrder === 3
                        ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {t.wafqOrder3}
                  </button>
                  <button
                    type="button"
                    data-testid="wafq-order-4"
                    aria-pressed={wafqOrder === 4}
                    onClick={() => setWafqOrder(4)}
                    className={`px-2 py-1.5 text-[11px] font-medium rounded-[2px] cursor-pointer ${
                      wafqOrder === 4
                        ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {t.wafqOrder4}
                  </button>
                  <button
                    type="button"
                    data-testid="wafq-order-5"
                    aria-pressed={wafqOrder === 5}
                    onClick={() => setWafqOrder(5)}
                    className={`px-2 py-1.5 text-[11px] font-medium rounded-[2px] cursor-pointer ${
                      wafqOrder === 5
                        ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {isRtl ? 'المخمس (5×5)' : 'Mukhammas 5×5'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-400">{t.wafqAnchorSourceLabel}:</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setWafqAnchor('jafr')}
                      className={`px-2 py-1 rounded-sm text-[11px] cursor-pointer ${
                        wafqAnchor === 'jafr'
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                          : 'bg-[#05070B] text-slate-400 border border-[#1E2A3D]'
                      }`}
                    >
                      {t.wafqUseJafr} ({jafrResult.totalJumal})
                    </button>
                    <button
                      type="button"
                      onClick={() => setWafqAnchor('day')}
                      className={`px-2 py-1 rounded-sm text-[11px] cursor-pointer ${
                        wafqAnchor === 'day'
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                          : 'bg-[#05070B] text-slate-400 border border-[#1E2A3D]'
                      }`}
                    >
                      {t.wafqUseDayDefault} ({dayEntry.defaultWafqSeed})
                    </button>
                  </div>
                </div>

                <div
                  dir="ltr"
                  data-testid="wafq-matrix"
                  className={`grid gap-1 p-2 bg-[#05070B] border border-[#D4A43A]/35 rounded-sm ${
                    wafqGrid.order === 3
                      ? 'grid-cols-3'
                      : wafqGrid.order === 4
                        ? 'grid-cols-4'
                        : 'grid-cols-5'
                  }`}
                >
                  {wafqGrid.cells.flatMap((row, rIdx) =>
                    row.map((val, cIdx) => {
                      const isKey = val === wafqGrid.miftah;
                      const isSeal = val === wafqGrid.mughlaq;
                      const isQutb =
                        wafqGrid.qutb !== null &&
                        rIdx === Math.floor(wafqGrid.order / 2) &&
                        cIdx === Math.floor(wafqGrid.order / 2);
                      return (
                        <div
                          key={`${rIdx}-${cIdx}`}
                          className={`rounded-[2px] py-2.5 px-1 text-center font-mono font-semibold tabular-nums border ${
                            wafqGrid.order === 5 ? 'text-xs' : 'text-sm'
                          } ${
                            isKey
                              ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
                              : isSeal
                                ? 'bg-[#D4A43A]/20 border-[#D4A43A]/70 text-[#F0CC73]'
                                : isQutb
                                  ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                                  : 'bg-[#0A0E15] border-[#1E2A3D] text-slate-100'
                          }`}
                        >
                          {val}
                        </div>
                      );
                    }),
                  )}
                </div>

                {/* Wafq Mathematical Keys: Miftah, Mughlaq, Adl, Qutb */}
                <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
                  <div className="bg-[#05070B] border border-emerald-500/35 rounded-sm px-2 py-1">
                    <div className="text-emerald-400">{isRtl ? 'المفتاح' : 'Miftah (Clé)'}</div>
                    <div dir="ltr" className="font-mono font-semibold text-slate-100 tabular-nums">
                      {wafqGrid.miftah}
                    </div>
                  </div>
                  <div className="bg-[#05070B] border border-[#D4A43A]/45 rounded-sm px-2 py-1">
                    <div className="text-[#F0CC73]">{isRtl ? 'المغلاق' : 'Mughlaq'}</div>
                    <div dir="ltr" className="font-mono font-semibold text-slate-100 tabular-nums">
                      {wafqGrid.mughlaq}
                    </div>
                  </div>
                  <div className="bg-[#05070B] border border-cyan-500/35 rounded-sm px-2 py-1">
                    <div className="text-cyan-300">
                      {isRtl
                        ? wafqGrid.qutb !== null
                          ? 'العدل / القطب'
                          : 'العدل'
                        : wafqGrid.qutb !== null
                          ? '‘Adl / Qutb'
                          : '‘Adl'}
                    </div>
                    <div dir="ltr" className="font-mono font-semibold text-slate-100 tabular-nums">
                      {wafqGrid.adl}
                      {wafqGrid.qutb !== null ? ` · ${wafqGrid.qutb}` : ''}
                    </div>
                  </div>
                </div>

                <div className="text-[10.5px] font-mono text-slate-400 flex justify-between pt-1 tabular-nums">
                  <span>
                    {t.wafqMagicSumLabel}: <span dir="ltr">{wafqGrid.rowSums[0]}</span>
                  </span>
                  <span>
                    {isRtl ? 'الأقطار' : 'Diagonales'}:{' '}
                    <span dir="ltr">
                      {wafqGrid.diagonalSums[0]} / {wafqGrid.diagonalSums[1]}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {/* Dual-Column Classical Manuscript Reading vs Real Field Protocol */}
            <div
              data-testid="heritage-field-protocols"
              className="bg-[#0A0E15] border border-[#1A2333] rounded-sm p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A2333] pb-2">
                <h2 className="text-xs font-semibold text-[#F0CC73]">
                  {isRtl
                    ? 'جدول الضبط المنهجي: قراءة المخطوطات (صرف العمار · التربيع · تثبيت المعلم) ↔ البروتوكول الميداني العلمي'
                    : 'Tableau Méthodologique : Lecture des Manuscrits (Sarf · Tarbi‘ · Tathbit) ↔ Protocole Terrain Scientifique'}
                </h2>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                {manuscriptProfile.protocols.map((prot) => (
                  <div
                    key={prot.id}
                    className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-3 space-y-2"
                  >
                    <h3 className="text-xs font-semibold text-slate-100">
                      {isRtl ? prot.titleAr : prot.titleFr}
                    </h3>
                    <div className="space-y-1">
                      <div className="text-[10px] font-semibold text-[#D4A43A] uppercase">
                        {isRtl ? 'في المخطوطات والتراث' : 'Tradition manuscrite'}
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {isRtl ? prot.manuscriptReadingAr : prot.manuscriptReadingFr}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-[#1A2333] space-y-1">
                      <div className="text-[10px] font-semibold text-emerald-400 uppercase">
                        {isRtl ? 'التطبيق الميداني والعلمي' : 'Protocole terrain réel'}
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {isRtl ? prot.fieldProtocolAr : prot.fieldProtocolFr}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SUB-PANEL 3: Classical Shams al-Ma'arif / Al-Buni Tables & On-Site Field Plate */}
        {subTab === 'shams_tables' && (
          <div
            role="tabpanel"
            data-testid="heritage-panel-shams"
            className="space-y-5"
          >
            {/* Top: Ready-to-Use On-Site Field Plate linked to Place Name */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 bg-[#0A0E15] border border-[#D4A43A]/45 rounded-sm p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2 border-b border-[#1A2333] pb-2">
                  <h2 className="text-xs font-semibold text-[#F0CC73] flex items-center gap-1.5">
                    <Grid3X3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {isRtl
                        ? `لوحة الوفق الميدانية لموضع «${fieldPlate.placeName}»`
                        : `Planche Wafq Terrain — « ${fieldPlate.placeName} »`}
                    </span>
                  </h2>
                  <button
                    type="button"
                    data-testid="copy-heritage-plate-btn"
                    onClick={handleCopyFieldPlate}
                    className="px-2.5 py-1 bg-[#D4A43A]/15 hover:bg-[#D4A43A]/25 border border-[#D4A43A]/60 text-[#F0CC73] rounded-sm text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                  >
                    {copiedPlate ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>{isRtl ? 'تم النسخ' : 'Copié'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>{isRtl ? 'نسخ اللوحة' : 'Copier'}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
                    <div className="text-[10px] text-slate-400">
                      {isRtl ? 'حرف ساقط الفاتحة والذكر' : 'Lettre Sawakit & Nom'}
                    </div>
                    <div className="font-semibold text-[#F0CC73] mt-0.5">
                      {isRtl
                        ? `${fieldPlate.tableEntry.sawakitNameAr} · ${fieldPlate.tableEntry.divineNameAr}`
                        : `${fieldPlate.tableEntry.sawakitNameFr} · ${fieldPlate.tableEntry.divineNameFr}`}
                    </div>
                  </div>
                  <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
                    <div className="text-[10px] text-slate-400">
                      {isRtl ? 'الرمز المخطوطي والطبع' : 'Code manuscrit & Élément'}
                    </div>
                    <div className="font-mono font-semibold text-cyan-300 mt-0.5 text-[11px]">
                      {fieldPlate.tableEntry.manuscriptSealCode} ·{' '}
                      {isRtl ? fieldPlate.tableEntry.elementAr : fieldPlate.tableEntry.elementFr}
                    </div>
                  </div>
                </div>

                {/* Compact Wafq Order Switcher */}
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#05070B] border border-[#1E2A3D] rounded-sm">
                  {([3, 4, 5] as const).map((ord) => (
                    <button
                      key={ord}
                      type="button"
                      onClick={() => setWafqOrder(ord)}
                      className={`px-2 py-1 text-[11px] font-medium rounded-[2px] cursor-pointer ${
                        wafqOrder === ord
                          ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      {ord === 3
                        ? isRtl
                          ? 'مثلث 3×3'
                          : '3×3'
                        : ord === 4
                          ? isRtl
                            ? 'مربع 4×4'
                            : '4×4'
                          : isRtl
                            ? 'مخمس 5×5'
                            : '5×5'}
                    </button>
                  ))}
                </div>

                {/* Mathematical Wafq Plate */}
                <div
                  dir="ltr"
                  className={`grid gap-1 p-2 bg-[#05070B] border border-[#D4A43A]/40 rounded-sm ${
                    fieldPlate.wafq.order === 3
                      ? 'grid-cols-3'
                      : fieldPlate.wafq.order === 4
                        ? 'grid-cols-4'
                        : 'grid-cols-5'
                  }`}
                >
                  {fieldPlate.wafq.cells.flatMap((row, rIdx) =>
                    row.map((val, cIdx) => {
                      const isKey = val === fieldPlate.wafq.miftah;
                      const isSeal = val === fieldPlate.wafq.mughlaq;
                      return (
                        <div
                          key={`shams-${rIdx}-${cIdx}`}
                          className={`rounded-[2px] py-2 px-1 text-center font-mono font-semibold tabular-nums border ${
                            fieldPlate.wafq.order === 5 ? 'text-[11px]' : 'text-xs'
                          } ${
                            isKey
                              ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
                              : isSeal
                                ? 'bg-[#D4A43A]/20 border-[#D4A43A]/70 text-[#F0CC73]'
                                : 'bg-[#0A0E15] border-[#1E2A3D] text-slate-100'
                          }`}
                        >
                          {val}
                        </div>
                      );
                    }),
                  )}
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5">
                  {isRtl ? fieldPlate.tableEntry.fieldPrepAr : fieldPlate.tableEntry.fieldPrepFr}
                </p>
              </div>

              {/* Right: Complete 7-Day Classical Sawakit al-Fatiha & Wafq Correspondence Table */}
              <div className="lg:col-span-7 bg-[#0A0E15] border border-[#1A2333] rounded-sm p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A2333] pb-2">
                  <div>
                    <h2 className="text-xs font-semibold text-slate-100">
                      {isRtl
                        ? 'جدول السواقط السبعة والأوفاق الأسبوعية (التراث المخطوط لشمس المعارف والكراريس المغربية)'
                        : 'Table des 7 Lettres Sawakit & Awfaq Hebdomadaires (Tradition Manuscrite Al-Buni & Maghreb)'}
                    </h2>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {isRtl
                        ? 'اضغط على أي يوم لضبط الوفق والجدول الميداني للمكان المبحوث تلقائياً.'
                        : 'Cliquez sur un jour pour calibrer automatiquement le Wafq et la fiche du lieu étudié.'}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#1E2A3D] text-[10.5px] text-slate-400 text-start">
                        <th className="py-2 px-2 font-medium">{isRtl ? 'اليوم' : 'Jour'}</th>
                        <th className="py-2 px-2 font-medium">{isRtl ? 'الساقط' : 'Lettre'}</th>
                        <th className="py-2 px-2 font-medium">{isRtl ? 'الاسم / الذكر' : 'Nom'}</th>
                        <th className="py-2 px-2 font-medium">{isRtl ? 'الطبع' : 'Élément'}</th>
                        <th className="py-2 px-2 font-medium">{isRtl ? 'الوفق' : 'Wafq'}</th>
                        <th className="py-2 px-2 font-medium">{isRtl ? 'الرمز الكلاسيكي' : 'Code'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1A2333]">
                      {SHAMS_AL_MAARIF_SEVEN_DAY_TABLE.map((entry) => {
                        const isSelected = entry.day === selectedDay;
                        return (
                          <tr
                            key={entry.day}
                            onClick={() => {
                              setSelectedDay(entry.day);
                              setWafqOrder(entry.wafqOrder);
                            }}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[#D4A43A]/15 text-slate-100'
                                : 'hover:bg-[#0F1522] text-slate-300'
                            }`}
                          >
                            <td className="py-2 px-2 font-semibold whitespace-nowrap">
                              {isRtl ? entry.dayAr : entry.dayFr}
                              <span className="block text-[10px] text-slate-400 font-normal">
                                {isRtl ? entry.planetAr : entry.planetFr}
                              </span>
                            </td>
                            <td className="py-2 px-2 font-mono text-base font-bold text-[#F0CC73]">
                              {entry.sawakitLetter}
                            </td>
                            <td className="py-2 px-2 whitespace-nowrap text-cyan-300">
                              {isRtl ? entry.divineNameAr : entry.divineNameFr}
                            </td>
                            <td className="py-2 px-2 whitespace-nowrap">
                              {isRtl ? entry.elementAr : entry.elementFr}
                            </td>
                            <td className="py-2 px-2 font-mono whitespace-nowrap">
                              {entry.wafqOrder}×{entry.wafqOrder}
                            </td>
                            <td className="py-2 px-2 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                              {entry.manuscriptSealCode}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5 text-[11px] text-slate-400 leading-relaxed">
                  {isRtl
                    ? 'ضابط علمي ومنهجي: الجداول والأوفاق المعروضة هي جداول عددية وحرفية رياضية موثقة في تاريخ المخطوطات المغربية والمشرقية (مثل السواقط السبعة ومثلث الغزالي)، وتُستعمل للتوثيق التراثي والتربيع الهندسي المنضبط بالتوازي مع المسح الفضائي والأجهزة الجيوفيزيائية.'
                    : 'Cadre rigoureux : ces tables codicologiques (7 lettres Sawakit, carrés 3×3/4×4/5×5) relèvent de l’histoire mathématique des manuscrits maghrébins et accompagnent le relevé patrimonial en complément strict des capteurs satellitaires et géophysiques.'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUB-PANEL 4: Kachf, Rasd & Classical/Heritage Methods (Al-Ghazali & Field Bridge) */}
        {subTab === 'kachf' && (
          <div
            role="tabpanel"
            data-testid="heritage-panel-kachf"
            className="grid grid-cols-1 lg:grid-cols-3 gap-4"
          >
            {HERITAGE_METHODS_LIBRARY.map((section) => (
              <article
                key={section.id}
                data-testid={`heritage-method-${section.id}`}
                className="bg-[#0B0F17] border border-slate-800 rounded-lg p-5 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="text-[11px] text-amber-300 font-medium">
                    {isRtl ? section.scholarlyRefAr : section.scholarlyRefFr}
                  </div>
                  <h2 className="text-sm font-semibold text-slate-100 leading-snug">
                    {isRtl ? section.titleAr : section.titleFr}
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {isRtl ? section.bodyAr : section.bodyFr}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-800/80 space-y-1.5">
                  <div className="text-[11px] font-semibold text-cyan-300">
                    {t.kachfKeyPointsLabel}
                  </div>
                  <ul className="space-y-1.5 text-[11px] text-slate-400 leading-relaxed list-disc list-inside">
                    {(isRtl ? section.keyPointsAr : section.keyPointsFr).map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

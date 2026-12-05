import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Calculator,
  Compass,
  Flame,
  Info,
  Droplets,
  Mountain,
  ShieldCheck,
  Wind,
} from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import type { Language } from '../../types/geospatial';
import {
  analyzeJafrText,
  buildWafq3x3,
  buildWafq4x4,
  DAILY_HERITAGE_SCHEDULE,
  getTodayHeritageWeekday,
  HERITAGE_METHODS_LIBRARY,
  type AbjadSystem,
  type ElementKey,
  type HeritageWeekday,
} from '../../utils/heritageEngine';

interface HeritageWorkspaceProps {
  lang: Language;
  activeTargetLabel?: string | null;
  activeDocTitle?: string | null;
}

type HeritageSubTab = 'jafr' | 'awrad' | 'kachf';

export const HeritageWorkspace: React.FC<HeritageWorkspaceProps> = ({
  lang,
  activeTargetLabel,
  activeDocTitle,
}) => {
  const t = TRANSLATIONS[lang];
  const isRtl = lang === 'ar';

  const [subTab, setSubTab] = useState<HeritageSubTab>('jafr');
  const [jafrInput, setJafrInput] = useState('أغمات');
  const [abjadSystem, setAbjadSystem] = useState<AbjadSystem>('maghribi');
  const [selectedDay, setSelectedDay] = useState<HeritageWeekday>(() =>
    getTodayHeritageWeekday(),
  );
  const [wafqOrder, setWafqOrder] = useState<3 | 4>(3);
  const [wafqAnchor, setWafqAnchor] = useState<'jafr' | 'day'>('jafr');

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

  const wafqSeed =
    wafqAnchor === 'jafr' && jafrResult.totalJumal > 0
      ? jafrResult.totalJumal
      : dayEntry.defaultWafqSeed;

  const wafqGrid = useMemo(
    () => (wafqOrder === 3 ? buildWafq3x3(wafqSeed) : buildWafq4x4(wafqSeed)),
    [wafqOrder, wafqSeed],
  );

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
      className="flex-1 flex flex-col min-h-0 bg-[#07090E] overflow-y-auto"
    >
      <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
        {/* Header + Methodological Clarity Notice */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <h1 className="text-lg sm:text-xl font-semibold text-slate-100 text-balance">
              {t.heritageTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">{t.heritageSubtitle}</p>
          </div>

          <div
            role="tablist"
            aria-label={t.heritageTitle}
            className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 bg-[#0B0F17] border border-slate-800 rounded-lg p-1 shrink-0"
          >
            <button
              type="button"
              role="tab"
              data-testid="heritage-tab-jafr"
              aria-selected={subTab === 'jafr'}
              onClick={() => setSubTab('jafr')}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                subTab === 'jafr'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Calculator className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.heritageTabJafr}</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="heritage-tab-awrad"
              aria-selected={subTab === 'awrad'}
              onClick={() => setSubTab('awrad')}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                subTab === 'awrad'
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.heritageTabAwrad}</span>
            </button>

            <button
              type="button"
              role="tab"
              data-testid="heritage-tab-kachf"
              aria-selected={subTab === 'kachf'}
              onClick={() => setSubTab('kachf')}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                subTab === 'kachf'
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/50'
                  : 'text-slate-400 hover:text-slate-100 border border-transparent'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.heritageTabKachf}</span>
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
            </div>
          </div>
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

              {/* Right: Wafq 3x3 / 4x4 Interactive Reference Matrix */}
              <div className="lg:col-span-5 bg-[#0B0F17] border border-slate-800 rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-100">{t.awradWafqTitle}</h2>
                  <span dir="ltr" className="text-xs font-mono text-amber-300 tabular-nums">
                    Σ = {wafqGrid.targetSum}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#07090E] border border-slate-800 rounded-md">
                  <button
                    type="button"
                    data-testid="wafq-order-3"
                    aria-pressed={wafqOrder === 3}
                    onClick={() => setWafqOrder(3)}
                    className={`px-2 py-1.5 text-xs font-medium rounded cursor-pointer ${
                      wafqOrder === 3
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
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
                    className={`px-2 py-1.5 text-xs font-medium rounded cursor-pointer ${
                      wafqOrder === 4
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {t.wafqOrder4}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-400">{t.wafqAnchorSourceLabel}:</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setWafqAnchor('jafr')}
                      className={`px-2 py-1 rounded text-[11px] cursor-pointer ${
                        wafqAnchor === 'jafr'
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                          : 'bg-[#07090E] text-slate-400 border border-slate-800'
                      }`}
                    >
                      {t.wafqUseJafr} ({jafrResult.totalJumal})
                    </button>
                    <button
                      type="button"
                      onClick={() => setWafqAnchor('day')}
                      className={`px-2 py-1 rounded text-[11px] cursor-pointer ${
                        wafqAnchor === 'day'
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                          : 'bg-[#07090E] text-slate-400 border border-slate-800'
                      }`}
                    >
                      {t.wafqUseDayDefault} ({dayEntry.defaultWafqSeed})
                    </button>
                  </div>
                </div>

                <div
                  dir="ltr"
                  data-testid="wafq-matrix"
                  className={`grid gap-1.5 ${
                    wafqGrid.order === 3 ? 'grid-cols-3' : 'grid-cols-4'
                  }`}
                >
                  {wafqGrid.cells.flatMap((row, rIdx) =>
                    row.map((val, cIdx) => (
                      <div
                        key={`${rIdx}-${cIdx}`}
                        className="bg-[#07090E] border border-slate-800 rounded py-3 px-2 text-center font-mono text-sm font-semibold text-slate-100 tabular-nums"
                      >
                        {val}
                      </div>
                    )),
                  )}
                </div>

                <div dir="ltr" className="text-[11px] font-mono text-slate-400 flex justify-between pt-1 tabular-nums">
                  <span>{t.wafqMagicSumLabel}: {wafqGrid.rowSums[0]}</span>
                  <span>Diagonals: {wafqGrid.diagonalSums[0]} / {wafqGrid.diagonalSums[1]}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUB-PANEL 3: Kachf, Rasd & Classical/Heritage Methods (Al-Ghazali & Field Bridge) */}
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

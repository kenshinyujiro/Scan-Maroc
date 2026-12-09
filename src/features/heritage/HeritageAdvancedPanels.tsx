import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  HeartHandshake,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { Language } from '../../types/geospatial';
import { computeAstronomicalAlmanac } from '../../utils/astronomyCalendar';
import {
  buildGhazaliTazkiyahPlan,
  buildWellnessAndNameProfile,
  computeGeoAstronomicalJafr,
  type AbjadSystem,
  type GhazaliTazkiyahPlan,
} from '../../utils/heritageEngine';

interface GeoAstronomicalJafrPanelProps {
  lang: Language;
  placeName: string;
  onChangePlaceName: (v: string) => void;
  abjadSystem: AbjadSystem;
  lat: number;
  lon: number;
}

export const GeoAstronomicalJafrPanel: React.FC<GeoAstronomicalJafrPanelProps> = ({
  lang,
  placeName,
  onChangePlaceName,
  abjadSystem,
  lat,
  lon,
}) => {
  const isAr = lang === 'ar';
  const [dateStr, setDateStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeStr, setTimeStr] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });
  const [order, setOrder] = useState<3 | 4 | 5>(3);
  const [exactZeroRem, setExactZeroRem] = useState(true);
  const [copied, setCopied] = useState(false);

  const almanac = useMemo(
    () =>
      computeAstronomicalAlmanac({
        isoDate: dateStr,
        clockTime: timeStr,
        lat,
        lon,
      }),
    [dateStr, timeStr, lat, lon],
  );

  const geoJafr = useMemo(() => {
    const dayRulerSlot = almanac.planetaryHours[0];
    return computeGeoAstronomicalJafr({
      placeName,
      abjadSystem,
      lat,
      lon,
      weekdayAr: almanac.weekdayAr,
      weekdayFr: almanac.weekdayFr,
      hourPlanetAr: almanac.activePlanetaryHour.planetAr,
      hourPlanetFr: almanac.activePlanetaryHour.planetFr,
      hourPlanetAbjad: almanac.activePlanetaryHour.planetAbjad,
      dayPlanetAbjad: dayRulerSlot?.planetAbjad ?? 400,
      mansionIndex: almanac.lunarMansionIndex,
      mansionAr: almanac.lunarMansionAr,
      mansionFr: almanac.lunarMansionFr,
      zodiacIndex: almanac.zodiacIndex,
      zodiacAr: almanac.zodiacAr,
      zodiacFr: almanac.zodiacFr,
      order,
      alignToExactZeroRemainder: exactZeroRem,
    });
  }, [almanac, placeName, abjadSystem, lat, lon, order, exactZeroRem]);

  const handleCopy = () => {
    navigator.clipboard
      ?.writeText(isAr ? geoJafr.copyPlateAr : geoJafr.copyPlateFr)
      .catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      data-testid="geo-astronomical-jafr-panel"
      className="bg-[#0A0E15] border border-[#D4A43A]/45 rounded-sm p-4 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A2333] pb-2.5">
        <div>
          <h2 className="text-sm font-semibold text-[#F0CC73] flex items-center gap-1.5">
            <Moon className="w-4 h-4 shrink-0" />
            <span>
              {isAr
                ? 'الجدول الفلكي والوفق الرياضي الدقيق (المكان + الإحداثيات + اليوم والساعة والنجوم)'
                : 'Almanach Astronomique & Wafq Vérifié (Lieu + GPS + Jour, Heure & Mansions)'}
            </span>
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {isAr
              ? 'حساب فلكي ورياضي مضبوط 100% بدون أخطاء حسابية — للتوثيق الكوديكولوجي والتراثي (مستقل عن قياسات الأقمار).'
              : 'Calcul astronomique et arithmétique vérifié à 100 % — usage codicologique & patrimonial (distinct des mesures satellitaires).'}
          </p>
        </div>

        <button
          type="button"
          data-testid="copy-geo-jafr-plate-btn"
          onClick={handleCopy}
          className="px-2.5 py-1 bg-[#D4A43A]/15 hover:bg-[#D4A43A]/25 border border-[#D4A43A]/60 text-[#F0CC73] rounded-sm text-xs font-medium flex items-center gap-1 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? (isAr ? 'تم النسخ' : 'Copié') : isAr ? 'نسخ الجدول' : 'Copier'}</span>
        </button>
      </div>

      {/* Inputs Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <label className="space-y-1">
          <span className="text-[11px] text-slate-400">{isAr ? 'اسم المكان / الموضع' : 'Nom du lieu'}</span>
          <input
            type="text"
            dir="auto"
            value={placeName}
            onChange={(e) => onChangePlaceName(e.target.value)}
            className="w-full bg-[#05070B] border border-slate-700 rounded-sm px-2.5 py-1.5 text-slate-100"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-slate-400">{isAr ? 'التاريخ الميلادي' : 'Date'}</span>
          <input
            type="date"
            dir="ltr"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            className="w-full bg-[#05070B] border border-slate-700 rounded-sm px-2.5 py-1.5 text-slate-100 font-mono"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] text-slate-400">{isAr ? 'الساعة المحلية (المغرب)' : 'Heure locale'}</span>
          <input
            type="time"
            dir="ltr"
            value={timeStr}
            onChange={(e) => setTimeStr(e.target.value)}
            className="w-full bg-[#05070B] border border-slate-700 rounded-sm px-2.5 py-1.5 text-slate-100 font-mono"
          />
        </label>
        <div className="space-y-1">
          <span className="text-[11px] text-slate-400">{isAr ? 'إحداثيات الخريطة النشطة' : 'GPS actif (Carte)'}</span>
          <div
            dir="ltr"
            className="w-full bg-[#05070B] border border-cyan-500/40 rounded-sm px-2.5 py-1.5 text-cyan-300 font-mono text-[11px] tabular-nums"
          >
            {lat.toFixed(5)}, {lon.toFixed(5)}
          </div>
        </div>
      </div>

      {/* Live Astronomical Ephemeris Strip */}
      <div
        data-testid="astronomical-almanac-strip"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs"
      >
        <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
          <div className="text-[10px] text-slate-400">{isAr ? 'التاريخ الهجري' : 'Date Hijri'}</div>
          <div className="font-semibold text-slate-100 mt-0.5 text-[11.5px]">
            {isAr ? almanac.hijri.formattedAr : almanac.hijri.formattedFr}
          </div>
        </div>
        <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
          <div className="text-[10px] text-slate-400">{isAr ? 'اليوم والكوكب' : 'Jour & Astre'}</div>
          <div className="font-semibold text-[#F0CC73] mt-0.5 text-[11.5px]">
            {isAr ? `${almanac.weekdayAr} · ${almanac.dayRulerAr}` : `${almanac.weekdayFr} · ${almanac.dayRulerFr}`}
          </div>
        </div>
        <div className="bg-[#05070B] border border-cyan-500/40 rounded-sm p-2">
          <div className="text-[10px] text-cyan-300">{isAr ? 'الساعة الفلكية الآن' : 'Heure Planétaire'}</div>
          <div className="font-semibold text-white mt-0.5 text-[11.5px]">
            {isAr
              ? `${almanac.activePlanetaryHour.planetAr} (${almanac.activePlanetaryHour.startTime}–${almanac.activePlanetaryHour.endTime})`
              : `${almanac.activePlanetaryHour.planetFr} (${almanac.activePlanetaryHour.startTime}–${almanac.activePlanetaryHour.endTime})`}
          </div>
        </div>
        <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
          <div className="text-[10px] text-slate-400">{isAr ? 'المنزلة القمرية الحقيقية' : 'Mansion Lunaire'}</div>
          <div className="font-semibold text-emerald-300 mt-0.5 text-[11.5px]">
            #{almanac.lunarMansionIndex} · {isAr ? almanac.lunarMansionAr : almanac.lunarMansionFr}
          </div>
        </div>
        <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
          <div className="text-[10px] text-slate-400">{isAr ? 'البرج الشمسي والقمر' : 'Zodiaque & Lune'}</div>
          <div className="font-semibold text-amber-200 mt-0.5 text-[11.5px]">
            {isAr ? almanac.zodiacAr : almanac.zodiacFr} · {almanac.lunarIlluminationPct}%
          </div>
        </div>
        <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
          <div className="text-[10px] text-slate-400">{isAr ? 'الشروق / الغروب / القبلة' : 'Soleil & Qibla'}</div>
          <div dir="ltr" className="font-mono text-slate-200 mt-0.5 text-[10.5px] tabular-nums">
            {almanac.sunriseTime} / {almanac.sunsetTime} · {almanac.qiblaAzimuthDeg}°
          </div>
        </div>
      </div>

      {/* Combined Geo-Astronomical Wafq + Mathematical Verification */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#05070B] border border-[#D4A43A]/40 rounded-sm p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1">
              {([3, 4, 5] as const).map((ord) => (
                <button
                  key={ord}
                  type="button"
                  onClick={() => setOrder(ord)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-sm cursor-pointer ${
                    order === ord
                      ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                      : 'bg-[#0A0E15] text-slate-400 border border-[#1E2A3D]'
                  }`}
                >
                  {ord}×{ord}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-1.5 text-[10.5px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={exactZeroRem}
                onChange={(e) => setExactZeroRem(e.target.checked)}
                className="accent-emerald-400"
              />
              <span>{isAr ? 'ضبط تام بدون كسر (0 باقي)' : 'Alignement exact (0 reste)'}</span>
            </label>
          </div>

          <div
            dir="ltr"
            data-testid="geo-jafr-wafq-grid"
            className={`grid gap-1 p-2 bg-[#090D16] border border-[#1E2A3D] rounded-sm ${
              geoJafr.wafq.order === 3
                ? 'grid-cols-3'
                : geoJafr.wafq.order === 4
                  ? 'grid-cols-4'
                  : 'grid-cols-5'
            }`}
          >
            {geoJafr.wafq.cells.flatMap((row, r) =>
              row.map((val, c) => (
                <div
                  key={`geo-wafq-${r}-${c}`}
                  className={`py-2 px-1 text-center font-mono font-semibold tabular-nums rounded-[2px] border ${
                    geoJafr.wafq.order === 5 ? 'text-[11px]' : 'text-xs'
                  } ${
                    val === geoJafr.wafq.miftah
                      ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
                      : val === geoJafr.wafq.mughlaq
                        ? 'bg-[#D4A43A]/20 border-[#D4A43A]/65 text-[#F0CC73]'
                        : 'bg-[#05070B] border-[#1E2A3D] text-slate-100'
                  }`}
                >
                  {val}
                </div>
              )),
            )}
          </div>

          <div
            data-testid="geo-jafr-integrity-badge"
            className="p-2 bg-emerald-950/35 border border-emerald-500/45 rounded-sm flex items-start gap-2 text-[10.5px] text-emerald-200"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{isAr ? geoJafr.integrity.summaryAr : geoJafr.integrity.summaryFr}</span>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-3 space-y-2 text-xs">
            <div className="font-semibold text-slate-100">
              {isAr ? 'تفصيل المعادلة المركّبة (المكان + GPS + الفلك)' : 'Décomposition Arithmétique (Lieu + GPS + Éphémérides)'}
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center" dir="ltr">
              <div className="bg-[#0A0E15] border border-[#1E2A3D] p-1.5 rounded-sm">
                <div className="text-[9px] text-slate-400">{isAr ? 'الاسم' : 'Nom'}</div>
                <div className="font-mono text-amber-300 font-bold">{geoJafr.placeAbjad}</div>
              </div>
              <div className="bg-[#0A0E15] border border-[#1E2A3D] p-1.5 rounded-sm">
                <div className="text-[9px] text-slate-400">GPS</div>
                <div className="font-mono text-cyan-300 font-bold">{geoJafr.coordChecksum}</div>
              </div>
              <div className="bg-[#0A0E15] border border-[#1E2A3D] p-1.5 rounded-sm">
                <div className="text-[9px] text-slate-400">{isAr ? 'اليوم' : 'Jour'}</div>
                <div className="font-mono text-slate-200 font-bold">{geoJafr.dayPlanetAbjad}</div>
              </div>
              <div className="bg-[#0A0E15] border border-[#1E2A3D] p-1.5 rounded-sm">
                <div className="text-[9px] text-slate-400">{isAr ? 'الساعة' : 'Heure'}</div>
                <div className="font-mono text-slate-200 font-bold">{geoJafr.hourPlanetAbjad}</div>
              </div>
              <div className="bg-[#0A0E15] border border-[#1E2A3D] p-1.5 rounded-sm">
                <div className="text-[9px] text-slate-400">{isAr ? 'المنزلة' : 'Mansion'}</div>
                <div className="font-mono text-emerald-300 font-bold">{geoJafr.mansionIndex}</div>
              </div>
              <div className="bg-[#0A0E15] border border-[#D4A43A]/60 p-1.5 rounded-sm">
                <div className="text-[9px] text-[#F0CC73]">{isAr ? 'المجموع' : 'Total'}</div>
                <div className="font-mono text-[#F0CC73] font-bold">{geoJafr.combinedSum}</div>
              </div>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {isAr ? geoJafr.synthesisAr : geoJafr.synthesisFr}
            </p>
            <div className="text-[11px] font-mono text-emerald-300">
              {isAr ? 'الاستنطاق الحرفي التراثي:' : 'Code Abjad :'} {geoJafr.symbolicCodeAr}
            </div>
          </div>

          {/* Compact 24 Planetary Hours Reference */}
          <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-200">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                <span>
                  {isAr
                    ? 'الساعات الفلكية الـ24 (12 نهاراً · 12 ليلاً — محسوبة بالشروق والغروب الفعليين)'
                    : '24 Heures Planétaires (12 jour · 12 nuit — lever/coucher réels)'}
                </span>
              </span>
              <span dir="ltr" className="text-[10px] font-mono text-slate-400">
                {almanac.dayHourMinutes}m / {almanac.nightHourMinutes}m
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1 max-h-36 overflow-y-auto">
              {almanac.planetaryHours.map((slot) => (
                <div
                  key={slot.index}
                  className={`px-1.5 py-1 rounded-[2px] border text-[10px] ${
                    slot.isCurrent
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100 font-semibold'
                      : 'bg-[#0A0E15] border-[#1A2333] text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span>{slot.period === 'day' ? '☀' : '☾'}{slot.hourInPeriod}</span>
                    <span className="truncate">{isAr ? slot.planetAr : slot.planetFr}</span>
                  </div>
                  <div dir="ltr" className="font-mono text-[9px] text-slate-400 tabular-nums">
                    {slot.startTime}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface WellnessRuqyahPanelProps {
  lang: Language;
  abjadSystem: AbjadSystem;
}

export const WellnessRuqyahPanel: React.FC<WellnessRuqyahPanelProps> = ({
  lang,
  abjadSystem,
}) => {
  const isAr = lang === 'ar';
  const [personName, setPersonName] = useState('محمد');
  const [motherName, setMotherName] = useState('');

  const profile = useMemo(
    () =>
      buildWellnessAndNameProfile({
        personName,
        motherName,
        system: abjadSystem,
      }),
    [personName, motherName, abjadSystem],
  );

  return (
    <div
      role="tabpanel"
      data-testid="heritage-panel-wellness"
      className="space-y-4"
    >
      {/* Mandatory Medical & Scientific Reality Banner */}
      <div
        data-testid="wellness-medical-disclaimer"
        className="bg-amber-950/35 border border-amber-500/60 rounded-sm p-3.5 flex items-start gap-2.5 text-xs text-amber-100 leading-relaxed"
      >
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <p>{isAr ? profile.medicalNoticeAr : profile.medicalNoticeFr}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Name Abjad Study + Verified Ghazali 3x3 Plate */}
        <div className="lg:col-span-5 bg-[#0A0E15] border border-[#1E2A3D] rounded-sm p-4 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#F0CC73] flex items-center gap-1.5">
              <HeartHandshake className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'قراءة الاسم التراثية ومثلث الغزالي الرياضي'
                  : 'Étude Littéraire du Nom & Carré 3×3 d’Al-Ghazali'}
              </span>
            </h2>
            <p className="text-[11px] text-slate-400">
              {isAr
                ? 'حساب أبجدي ومثلث رياضي مضبوط 100% للثقافة والتوثيق — بدون تشخيص طبي أو وعود علاجية سحرية.'
                : 'Calcul abjadique et carré mathématique vérifié (patrimoine culturel uniquement, aucun diagnostic médical).'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="text-slate-300">{isAr ? 'الاسم الشخصي' : 'Prénom / Nom'}</span>
              <input
                type="text"
                dir="auto"
                data-testid="wellness-person-input"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder={isAr ? 'مثال: محمد' : 'Ex : Mohammed'}
                className="w-full bg-[#05070B] border border-slate-700 rounded-sm px-2.5 py-2 text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">{isAr ? 'اسم الأم (اختياري · تراثي)' : 'Nom maternel (optionnel)'}</span>
              <input
                type="text"
                dir="auto"
                data-testid="wellness-mother-input"
                value={motherName}
                onChange={(e) => setMotherName(e.target.value)}
                placeholder={isAr ? 'اختياري' : 'Optionnel'}
                className="w-full bg-[#05070B] border border-slate-700 rounded-sm px-2.5 py-2 text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center" dir="ltr">
            <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
              <div className="text-[10px] text-slate-400">{isAr ? 'الجمل الكبير' : 'Grand Jumal'}</div>
              <div data-testid="wellness-jumal-total" className="font-mono text-base font-bold text-[#F0CC73]">
                {profile.combinedJumal}
              </div>
            </div>
            <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
              <div className="text-[10px] text-slate-400">{isAr ? 'الجمل الصغير' : 'Petit Jumal'}</div>
              <div className="font-mono text-base font-bold text-cyan-300">{profile.smallJumal}</div>
            </div>
            <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
              <div className="text-[10px] text-slate-400">{isAr ? 'الجذر العددي' : 'Racine'}</div>
              <div className="font-mono text-base font-bold text-emerald-300">{profile.digitalRoot}</div>
            </div>
          </div>

          <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-3 space-y-1.5 text-xs">
            <div className="font-semibold text-cyan-300">
              {isAr ? profile.temperamentTitleAr : profile.temperamentTitleFr}
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {isAr ? profile.temperamentNoteAr : profile.temperamentNoteFr}
            </p>
          </div>

          {/* Verified 3x3 Ghazali Plate */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">
                {isAr ? 'مثلث الغزالي الرياضي المحقق (3×3)' : 'Muthallath Al-Ghazali Vérifié (3×3)'}
              </span>
              <span dir="ltr" className="font-mono text-[#F0CC73] text-[11px]">
                Σ = {profile.ghazaliWafq3x3.targetSum}
              </span>
            </div>
            <div
              dir="ltr"
              data-testid="wellness-ghazali-wafq"
              className="grid grid-cols-3 gap-1.5 p-2 bg-[#05070B] border border-[#D4A43A]/45 rounded-sm"
            >
              {profile.ghazaliWafq3x3.cells.flatMap((row, r) =>
                row.map((val, c) => (
                  <div
                    key={`well-wafq-${r}-${c}`}
                    className={`py-2 text-center font-mono font-semibold text-sm rounded-[2px] border ${
                      r === 1 && c === 1
                        ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                        : 'bg-[#0A0E15] border-[#1E2A3D] text-slate-100'
                    }`}
                  >
                    {val}
                  </div>
                )),
              )}
            </div>
            <div className="text-[10.5px] text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? profile.wafqIntegrity.summaryAr : profile.wafqIntegrity.summaryFr}</span>
            </div>
          </div>
        </div>

        {/* Right: Authentic Prophetic Ruqyah Shar'iyyah + Evidence-Based Health Guidance */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-[#0A0E15] border border-emerald-500/35 rounded-sm p-4 space-y-3">
            <h2 className="text-sm font-semibold text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'الرقية الشرعية المأثورة للسكينة والطمأنينة (مصادر صحيحة)'
                  : 'Ruqyah Shar‘iyyah Authentique & Invocations de Sérénité'}
              </span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {profile.ruqyahTexts.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-3 space-y-1.5"
                >
                  <div className="text-xs font-semibold text-[#F0CC73]">
                    {isAr ? item.titleAr : item.titleFr}
                  </div>
                  <p className="text-[11.5px] text-slate-200 leading-relaxed">
                    {isAr ? item.textAr : item.noteFr}
                  </p>
                  {!isAr && (
                    <p dir="rtl" className="text-[11px] text-slate-400 pt-1 border-t border-[#1A2333]">
                      {item.textAr}
                    </p>
                  )}
                  <div className="text-[10px] text-emerald-400/90">{item.sourceAr}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#0A0E15] border border-cyan-500/35 rounded-sm p-4 space-y-2.5">
            <h3 className="text-xs font-semibold text-cyan-300">
              {isAr
                ? 'التوجيه الصحي والعملي المبني على الدليل الطبي'
                : 'Recommandations Santé & Bien-Être Fondées sur les Faits'}
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
              {(isAr ? profile.evidenceBasedWellbeingAr : profile.evidenceBasedWellbeingFr).map(
                (tip, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-cyan-400 font-bold shrink-0">•</span>
                    <span>{tip}</span>
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

interface GhazaliTazkiyahPanelProps {
  lang: Language;
  abjadSystem: AbjadSystem;
  lat: number;
  lon: number;
}

export const GhazaliTazkiyahPanel: React.FC<GhazaliTazkiyahPanelProps> = ({
  lang,
  abjadSystem,
  lat,
  lon,
}) => {
  const isAr = lang === 'ar';
  const [practitionerName, setPractitionerName] = useState('أحمد');
  const [focusGoal, setFocusGoal] = useState<GhazaliTazkiyahPlan['focusGoal']>('serenity');
  const [dateStr, setDateStr] = useState(() => new Date().toISOString().slice(0, 10));

  const almanac = useMemo(
    () =>
      computeAstronomicalAlmanac({
        isoDate: dateStr,
        clockTime: '06:00',
        lat,
        lon,
      }),
    [dateStr, lat, lon],
  );

  const plan = useMemo(
    () =>
      buildGhazaliTazkiyahPlan({
        practitionerName,
        system: abjadSystem,
        focusGoal,
        times: {
          fajr: almanac.fajrApproxTime,
          sunrise: almanac.sunriseTime,
          noon: almanac.solarNoonTime,
          sunset: almanac.sunsetTime,
          isha: almanac.ishaApproxTime,
          lastThirdNight: almanac.lastThirdNightStart,
        },
      }),
    [practitionerName, abjadSystem, focusGoal, almanac],
  );

  return (
    <div
      role="tabpanel"
      data-testid="heritage-panel-tazkiyah"
      className="space-y-4"
    >
      {/* Top Planner Controls + Real Astronomical Prayer/Reflection Times */}
      <div className="bg-[#0A0E15] border border-[#D4A43A]/40 rounded-sm p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A2333] pb-2.5">
          <div>
            <h2 className="text-sm font-semibold text-[#F0CC73] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {isAr
                  ? 'برنامج التزكية وتطوير الروحانيات من الألف إلى الياء (منهج الإمام الغزالي الأصيل)'
                  : 'Parcours A→Z de Tazkiyah & Développement Spirituel (Méthode Authentique d’Al-Ghazali)'}
              </span>
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isAr
                ? 'مبني على إحياء علوم الدين وبداية الهداية، مربوط بأوقات الفجر والثلث الأخير من الليل والشروق والغروب الدقيقة.'
                : 'Fondé sur Ihya’ Ulum al-Din & Bidayat al-Hidaya, synchronisé sur les horaires astronomiques exacts.'}
            </p>
          </div>
          <span className="text-[11px] font-mono text-cyan-300">
            {isAr ? almanac.hijri.formattedAr : almanac.hijri.formattedFr}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-300">{isAr ? 'الاسم لتنظيم الورد والمفتاح العددي' : 'Nom du pratiquant'}</span>
            <input
              type="text"
              dir="auto"
              data-testid="tazkiyah-name-input"
              value={practitionerName}
              onChange={(e) => setPractitionerName(e.target.value)}
              className="w-full bg-[#05070B] border border-slate-700 rounded-sm px-2.5 py-2 text-slate-100"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-300">{isAr ? 'تاريخ التقويم الفلكي' : 'Date astronomique'}</span>
            <input
              type="date"
              dir="ltr"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="w-full bg-[#05070B] border border-slate-700 rounded-sm px-2.5 py-2 text-slate-100 font-mono"
            />
          </label>
          <div className="space-y-1">
            <span className="text-slate-300">{isAr ? 'محور التزكية اليومي' : 'Axe spirituel'}</span>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { id: 'serenity', ar: 'السكينة', fr: 'Sérénité' },
                  { id: 'knowledge', ar: 'العلم والفهم', fr: 'Savoir' },
                  { id: 'steadfastness', ar: 'الثبات', fr: 'Constance' },
                  { id: 'sincerity', ar: 'الإخلاص', fr: 'Sincérité' },
                ] as const
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setFocusGoal(g.id)}
                  className={`px-2 py-1 text-[11px] rounded-sm border cursor-pointer ${
                    focusGoal === g.id
                      ? 'bg-[#D4A43A]/20 border-[#D4A43A]/60 text-[#F0CC73] font-semibold'
                      : 'bg-[#05070B] border-[#1E2A3D] text-slate-400'
                  }`}
                >
                  {isAr ? g.ar : g.fr}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: 7-Stage A-to-Z Ghazali Roadmap */}
        <div className="lg:col-span-7 bg-[#0A0E15] border border-[#1E2A3D] rounded-sm p-4 space-y-3">
          <h3 className="text-xs font-semibold text-emerald-300 uppercase tracking-wider">
            {isAr ? 'المراحل السبع العملية لتطوير الروحانيات (من أ إلى ي)' : 'Les 7 Étapes Pratiques de A à Z (Tazkiyah)'}
          </h3>
          <div className="space-y-2">
            {plan.stages.map((st) => (
              <div
                key={st.step}
                className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100">
                    {isAr ? st.titleAr : st.titleFr}
                  </span>
                  <span className="text-[10px] text-[#F0CC73] shrink-0">
                    {isAr ? st.ghazaliRefAr : st.ghazaliRefFr}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-300 leading-relaxed">
                  {isAr ? st.practiceAr : st.practiceFr}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Daily Astronomical Wird Schedule + Personal Ghazali 3x3 Mathematical Keepsake */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#0A0E15] border border-cyan-500/35 rounded-sm p-4 space-y-2.5">
            <h3 className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isAr
                  ? 'الجدول اليومي للأوراد بالمواقيت الفلكية الدقيقة'
                  : 'Planning Quotidien des Awrad (Horaires Astronomiques)'}
              </span>
            </h3>
            <div className="space-y-2">
              {plan.dailySchedule.map((slot, idx) => (
                <div
                  key={idx}
                  className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100 text-[11px]">
                      {isAr ? slot.windowAr : slot.windowFr}
                    </span>
                    <span dir="ltr" className="font-mono text-[10.5px] text-cyan-300 shrink-0 tabular-nums">
                      {slot.exactTime}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {isAr ? slot.wirdAr : slot.wirdFr}
                  </p>
                  <div dir="ltr" className="text-[10px] font-mono text-[#F0CC73]">
                    {slot.countLabel}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Personal Ghazali 3x3 Mathematical Reference */}
          <div className="bg-[#0A0E15] border border-[#D4A43A]/40 rounded-sm p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#F0CC73]">
                {isAr
                  ? `المفتاح العددي التراثي (مثلث الغزالي) — ${plan.practitionerName}`
                  : `Clé Mathématique 3×3 (Al-Ghazali) — ${plan.practitionerName}`}
              </span>
              <span dir="ltr" className="font-mono text-[11px] text-cyan-300">
                Σ={plan.personalKeyWafq.targetSum}
              </span>
            </div>
            <div
              dir="ltr"
              data-testid="tazkiyah-ghazali-wafq"
              className="grid grid-cols-3 gap-1.5 p-2 bg-[#05070B] border border-[#1E2A3D] rounded-sm"
            >
              {plan.personalKeyWafq.cells.flatMap((row, r) =>
                row.map((val, c) => (
                  <div
                    key={`taz-${r}-${c}`}
                    className={`py-2 text-center font-mono text-xs font-semibold rounded-[2px] border ${
                      val === plan.personalKeyWafq.miftah
                        ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
                        : r === 1 && c === 1
                          ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                          : 'bg-[#0A0E15] border-[#1E2A3D] text-slate-100'
                    }`}
                  >
                    {val}
                  </div>
                )),
              )}
            </div>
            <div className="text-[10.5px] text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{isAr ? plan.wafqIntegrity.summaryAr : plan.wafqIntegrity.summaryFr}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Transparent Scholarly & Reality-Grounded Note on Mandal / Istinzal */}
      <div
        data-testid="tazkiyah-mandal-critique"
        className="bg-[#0B0F17] border border-slate-700/80 rounded-sm p-3.5 flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed"
      >
        <Compass className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <p>{isAr ? plan.historicalMandalCritiqueAr : plan.historicalMandalCritiqueFr}</p>
      </div>
    </div>
  );
};

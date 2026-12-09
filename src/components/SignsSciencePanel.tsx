import React, { useMemo, useState } from 'react';
import {
  Compass,
  Crosshair,
  MapPin,
  Radar,
  Ruler,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { Language } from '../types/geospatial';
import {
  analyzeObservedSign,
  SIGNS_CATALOG,
  type AnalyzedSignReport,
  type RockSurfacePlane,
  type SignAccompaniment,
  type SignCategoryId,
} from '../utils/signsEngine';

interface SignsSciencePanelProps {
  lang: Language;
  anchorLat: number;
  anchorLon: number;
  analyzedSigns: AnalyzedSignReport[];
  onAddSign: (report: AnalyzedSignReport) => void;
  onRemoveSign: (id: string) => void;
  onProjectSignToMap: (report: AnalyzedSignReport, triggerScan: boolean) => void;
}

function renderSignGlyph(id: SignCategoryId) {
  switch (id) {
    case 'cupule':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="2.5" fill="currentColor" />
        </svg>
      );
    case 'runnel':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <circle cx="6" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <line x1="9" y1="12" x2="21" y2="12" stroke="currentColor" strokeWidth="1.8" />
          <polyline points="17,8 21,12 17,16" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'square':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <rect x="5" y="5" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <rect x="9" y="9" width="6" height="6" fill="currentColor" fillOpacity="0.35" />
        </svg>
      );
    case 'triangle':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <polygon points="12,4 20,19 4,19" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'crescent':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <path
            d="M15.5 4.5A8 8 0 1 0 19.5 16.5A6.2 6.2 0 1 1 15.5 4.5Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          />
        </svg>
      );
    case 'arrow':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <line x1="4" y1="18" x2="19" y2="5" stroke="currentColor" strokeWidth="1.8" />
          <polyline points="11,5 19,5 19,13" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'footprint':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <ellipse cx="12" cy="14" rx="4.5" ry="6.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="9" cy="5.5" r="1.2" fill="currentColor" />
          <circle cx="12" cy="4.5" r="1.2" fill="currentColor" />
          <circle cx="15" cy="5.8" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'cross':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <line x1="12" y1="4" x2="12" y2="20" stroke="currentColor" strokeWidth="1.8" />
          <line x1="4" y1="11" x2="20" y2="11" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'zoomorphic':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <ellipse cx="12" cy="13" rx="6" ry="4.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="12" cy="6" r="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <line x1="6" y1="10" x2="3.5" y2="8" stroke="currentColor" strokeWidth="1.5" />
          <line x1="18" y1="10" x2="20.5" y2="8" stroke="currentColor" strokeWidth="1.5" />
          <line x1="7" y1="16.5" x2="5" y2="19" stroke="currentColor" strokeWidth="1.5" />
          <line x1="17" y1="16.5" x2="19" y2="19" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'survey_pin':
    default:
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <circle cx="12" cy="6" r="2.5" fill="currentColor" />
          <line x1="12" y1="8.5" x2="12" y2="20" stroke="currentColor" strokeWidth="2" />
          <line x1="7" y1="19.5" x2="17" y2="19.5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
  }
}

export const SignsSciencePanel: React.FC<SignsSciencePanelProps> = ({
  lang,
  anchorLat,
  anchorLon,
  analyzedSigns,
  onAddSign,
  onRemoveSign,
  onProjectSignToMap,
}) => {
  const isAr = lang === 'ar';

  const [signId, setSignId] = useState<SignCategoryId>('cupule');
  const [sizeCm, setSizeCm] = useState('12');
  const [depthCm, setDepthCm] = useState('4');
  const [azimuthDeg, setAzimuthDeg] = useState('65');
  const [rockPlane, setRockPlane] = useState<RockSurfacePlane>('horizontal_flat');
  const [accompaniment, setAccompaniment] = useState<SignAccompaniment>('runnel_outflow');
  const [latInput, setLatInput] = useState(anchorLat.toFixed(6));
  const [lonInput, setLonInput] = useState(anchorLon.toFixed(6));
  const [notes, setNotes] = useState('');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  const selectedCatalog = useMemo(
    () => SIGNS_CATALOG.find((s) => s.id === signId) ?? SIGNS_CATALOG[0],
    [signId],
  );

  const livePreview = useMemo(() => {
    const lat = Number.parseFloat(latInput);
    const lon = Number.parseFloat(lonInput);
    return analyzeObservedSign({
      signId,
      sizeCm: Number.parseFloat(sizeCm) || 10,
      depthCm: Number.parseFloat(depthCm) || 3,
      azimuthDeg: Number.parseFloat(azimuthDeg) || 0,
      rockPlane,
      accompaniment,
      anchorLat: Number.isFinite(lat) ? lat : anchorLat,
      anchorLon: Number.isFinite(lon) ? lon : anchorLon,
      notes: notes.trim() || undefined,
    });
  }, [signId, sizeCm, depthCm, azimuthDeg, rockPlane, accompaniment, latInput, lonInput, anchorLat, anchorLon, notes]);

  const activeReport =
    analyzedSigns.find((s) => s.id === selectedReportId) ||
    analyzedSigns[0] ||
    livePreview;

  const handleAnalyzeSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const lat = Number.parseFloat(latInput);
    const lon = Number.parseFloat(lonInput);
    const report = analyzeObservedSign({
      signId,
      sizeCm: Number.parseFloat(sizeCm) || 10,
      depthCm: Number.parseFloat(depthCm) || 3,
      azimuthDeg: Number.parseFloat(azimuthDeg) || 0,
      rockPlane,
      accompaniment,
      anchorLat: Number.isFinite(lat) ? lat : anchorLat,
      anchorLon: Number.isFinite(lon) ? lon : anchorLon,
      notes: notes.trim() || undefined,
    });
    onAddSign(report);
    setSelectedReportId(report.id);
  };

  const rad = ((activeReport.input.azimuthDeg - 90) * Math.PI) / 180;
  const vecX = 60 + Math.cos(rad) * 40;
  const vecY = 60 + Math.sin(rad) * 40;

  return (
    <div
      data-testid="signs-science-panel"
      className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden bg-[#05070B]"
    >
      {/* Left Form: Field Sign Measurement & Azimuth Input */}
      <form
        onSubmit={handleAnalyzeSubmit}
        className="w-full lg:w-[440px] shrink-0 bg-[#0A0E15] border-b lg:border-b-0 lg:border-e border-[#1A2333] p-4 sm:p-5 overflow-y-auto space-y-4"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#D4A43A]">
            <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold tracking-wide text-slate-100">
              {isAr ? 'مختبر علم الإشارات والرموز الصخرية' : 'Laboratoire des Signes & Gravures Rupestres'}
            </h2>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            {isAr
              ? 'أدخل مواصفات الإشارة المرصودة ميدانياً (النوع، القياس بالسنتيمتر، العمق، وزاوية البوصلة) لحساب الإسقاط الجغرافي وربطها مباشرة بالأقمار الصناعية والتحليل المعمق.'
              : 'Saisissez les mesures d’un signe rupestre (type, taille en cm, profondeur, azimut boussole) pour calculer sa projection GPS et le croiser avec les satellites.'}
          </p>
        </div>

        {/* 10 Sign Types Selector Grid */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium text-slate-300">
            {isAr ? 'نوع الإشارة الصخرية' : 'Type de signe observé'}
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {SIGNS_CATALOG.map((item) => {
              const active = item.id === signId;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`sign-type-${item.id}`}
                  aria-pressed={active}
                  onClick={() => setSignId(item.id)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-sm border text-start text-[11px] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D4A43A]/15 border-[#D4A43A]/70 text-[#F0CC73]'
                      : 'bg-[#05070B] border-[#1E2A3D] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span className="shrink-0">{renderSignGlyph(item.id)}</span>
                  <span className="truncate font-medium">
                    {isAr ? item.nameAr : item.nameFr}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dimensions & Compass Bearing */}
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <label htmlFor="sign-size-cm" className="block text-[10.5px] text-slate-400">
              {isAr ? 'القطر/الطول (سم)' : 'Taille (cm)'}
            </label>
            <input
              id="sign-size-cm"
              data-testid="sign-size-input"
              type="number"
              min="1"
              max="200"
              step="0.5"
              value={sizeCm}
              onChange={(e) => setSizeCm(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#05070B] border border-[#1E2A3D] rounded-sm text-xs font-mono text-slate-100 focus:outline-none focus:border-[#D4A43A]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="sign-depth-cm" className="block text-[10.5px] text-slate-400">
              {isAr ? 'العمق (سم)' : 'Profond. (cm)'}
            </label>
            <input
              id="sign-depth-cm"
              type="number"
              min="0.2"
              max="60"
              step="0.2"
              value={depthCm}
              onChange={(e) => setDepthCm(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#05070B] border border-[#1E2A3D] rounded-sm text-xs font-mono text-slate-100 focus:outline-none focus:border-[#D4A43A]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="sign-azimuth" className="block text-[10.5px] text-slate-400">
              {isAr ? 'الاتجاه (°)' : 'Azimut (°)'}
            </label>
            <input
              id="sign-azimuth"
              data-testid="sign-azimuth-input"
              type="number"
              min="0"
              max="359"
              value={azimuthDeg}
              onChange={(e) => setAzimuthDeg(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#05070B] border border-[#1E2A3D] rounded-sm text-xs font-mono text-[#F0CC73] focus:outline-none focus:border-[#D4A43A]"
            />
          </div>
        </div>

        {/* Rock Plane & Accompaniment */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label htmlFor="sign-plane" className="block text-[10.5px] text-slate-400">
              {isAr ? 'وضعية الصخرة الحاضنة' : 'Plan rocheux'}
            </label>
            <select
              id="sign-plane"
              value={rockPlane}
              onChange={(e) => setRockPlane(e.target.value as RockSurfacePlane)}
              className="w-full px-2.5 py-2 bg-[#05070B] border border-[#1E2A3D] rounded-sm text-xs text-slate-100 focus:outline-none focus:border-[#D4A43A]"
            >
              <option value="horizontal_flat">
                {isAr ? 'سماوية (أفقية مسطحة)' : 'Horizontale (dalle)'}
              </option>
              <option value="vertical_cliff">
                {isAr ? 'جانبية (جدار صخري عمودي)' : 'Verticale (paroi)'}
              </option>
              <option value="sloped_boulder">
                {isAr ? 'مائلة (صخرة منحدرة)' : 'Inclinée (bloc)'}
              </option>
              <option value="cave_wall">
                {isAr ? 'داخل مغارة / سقف صخري' : 'Paroi / voûte de grotte'}
              </option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="sign-acc" className="block text-[10.5px] text-slate-400">
              {isAr ? 'المرافق التوجيهي' : 'Indice associé'}
            </label>
            <select
              id="sign-acc"
              value={accompaniment}
              onChange={(e) => setAccompaniment(e.target.value as SignAccompaniment)}
              className="w-full px-2.5 py-2 bg-[#05070B] border border-[#1E2A3D] rounded-sm text-xs text-slate-100 focus:outline-none focus:border-[#D4A43A]"
            >
              <option value="runnel_outflow">
                {isAr ? 'سيال خارجي توجيهي' : 'Rigole directionnelle'}
              </option>
              <option value="small_dot_fingerprint">
                {isAr ? 'بصمة / جرن صغير مميز' : 'Point / cupule témoin'}
              </option>
              <option value="double_cupule">
                {isAr ? 'جرن مزدوج / مرافق' : 'Double cupule'}
              </option>
              <option value="water_source_near">
                {isAr ? 'قرب عين / بئر / وادٍ' : 'Proche source / oued'}
              </option>
              <option value="none">
                {isAr ? 'إشارة منفردة بدون مرافق' : 'Signe isolé'}
              </option>
            </select>
          </div>
        </div>

        {/* Anchor GPS Coordinates */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label htmlFor="sign-lat" className="block text-[10.5px] text-slate-400">
              {isAr ? 'خط عرض الإشارة (Lat)' : 'Latitude du signe'}
            </label>
            <input
              id="sign-lat"
              type="text"
              dir="ltr"
              value={latInput}
              onChange={(e) => setLatInput(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#05070B] border border-[#1E2A3D] rounded-sm text-xs font-mono text-slate-200 focus:outline-none focus:border-[#D4A43A]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="sign-lon" className="block text-[10.5px] text-slate-400">
              {isAr ? 'خط طول الإشارة (Lon)' : 'Longitude du signe'}
            </label>
            <input
              id="sign-lon"
              type="text"
              dir="ltr"
              value={lonInput}
              onChange={(e) => setLonInput(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-[#05070B] border border-[#1E2A3D] rounded-sm text-xs font-mono text-slate-200 focus:outline-none focus:border-[#D4A43A]"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="sign-notes" className="block text-[10.5px] text-slate-400">
            {isAr ? 'ملاحظات ميدانية (اختياري)' : 'Notes de terrain (optionnel)'}
          </label>
          <input
            id="sign-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              isAr
                ? 'مثال: صخرة جيرية شرق الوادي الجاف...'
                : 'Ex : dalle calcaire à l’est de l’oued sec...'
            }
            className="w-full px-2.5 py-1.5 bg-[#05070B] border border-[#1E2A3D] rounded-sm text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#D4A43A]"
          />
        </div>

        <button
          type="submit"
          data-testid="add-sign-btn"
          className="w-full py-2.5 px-4 bg-[#D4A43A] hover:bg-[#E5B84F] text-[#05070B] font-semibold text-xs rounded-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {isAr
              ? 'تسجيل الإشارة وحساب الإسقاط الميداني'
              : 'Enregistrer le signe et calculer la projection'}
          </span>
        </button>

        <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5 text-[10.5px] text-slate-400 leading-relaxed">
          <div className="text-[#F0CC73] font-medium mb-1">
            {isAr ? selectedCatalog.eraAr : selectedCatalog.eraFr}
          </div>
          <p>{isAr ? selectedCatalog.descriptionAr : selectedCatalog.descriptionFr}</p>
        </div>
      </form>

      {/* Right Workspace: Projection Compass, Saved Field Signs & Reference Atlas */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
        {/* Active Sign Projection & Compass Diagram */}
        <div
          data-testid="active-sign-report"
          className="bg-[#0A0E15] border border-[#D4A43A]/45 rounded-sm p-4 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1A2333] pb-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-[#F0CC73]">
                  {activeReport.id}
                </span>
                <h3 className="text-sm font-semibold text-slate-100">
                  {isAr ? activeReport.catalog.nameAr : activeReport.catalog.nameFr}
                </h3>
              </div>
              <p className="text-[11px] text-slate-400">
                {isAr ? activeReport.catalog.typologyAr : activeReport.catalog.typologyFr}
              </p>
            </div>
            <div className="text-end">
              <span dir="ltr" className="font-mono text-sm font-bold text-emerald-300 tabular-nums block">
                {activeReport.reliabilityPct}%
              </span>
              <span className="text-[10px] text-slate-400">
                {isAr ? 'مؤشر الضبط التوجيهي' : 'Indice de contrainte'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            {/* Tactical Compass SVG */}
            <div className="md:col-span-4 flex justify-center">
              <svg
                viewBox="0 0 120 120"
                className="w-32 h-32 bg-[#05070B] border border-[#1E2A3D] rounded-sm"
                role="img"
                aria-label={isAr ? 'بوصلة إسقاط الإشارة' : 'Boussole de projection'}
              >
                <circle cx="60" cy="60" r="46" fill="none" stroke="#1E2A3D" strokeWidth="1" />
                <circle cx="60" cy="60" r="24" fill="none" stroke="#1E2A3D" strokeWidth="0.8" strokeDasharray="2 2" />
                <line x1="60" y1="10" x2="60" y2="110" stroke="#1E2A3D" strokeWidth="0.7" />
                <line x1="10" y1="60" x2="110" y2="60" stroke="#1E2A3D" strokeWidth="0.7" />
                <text x="60" y="18" textAnchor="middle" fill="#D4A43A" fontSize="9" fontFamily="JetBrains Mono, monospace">N</text>
                <text x="105" y="63" textAnchor="middle" fill="#64748B" fontSize="8" fontFamily="JetBrains Mono, monospace">E</text>
                <text x="60" y="109" textAnchor="middle" fill="#64748B" fontSize="8" fontFamily="JetBrains Mono, monospace">S</text>
                <text x="15" y="63" textAnchor="middle" fill="#64748B" fontSize="8" fontFamily="JetBrains Mono, monospace">W</text>
                <line
                  x1="60"
                  y1="60"
                  x2={vecX.toFixed(1)}
                  y2={vecY.toFixed(1)}
                  stroke="#22D3EE"
                  strokeWidth="2"
                />
                <circle cx="60" cy="60" r="3" fill="#D4A43A" />
                <circle cx={vecX.toFixed(1)} cy={vecY.toFixed(1)} r="4" fill="#22D3EE" />
              </svg>
            </div>

            {/* Projection Metrics */}
            <div className="md:col-span-8 space-y-2.5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
                  <div className="text-[10px] text-slate-400">
                    {isAr ? 'نطاق المسافة المقدر' : 'Portée estimée'}
                  </div>
                  <div dir="ltr" className="font-mono font-semibold text-[#F0CC73] tabular-nums">
                    {activeReport.estDistanceMinM}–{activeReport.estDistanceMaxM} m
                  </div>
                </div>
                <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2">
                  <div className="text-[10px] text-slate-400">
                    {isAr ? 'السمت والجهة' : 'Azimut'}
                  </div>
                  <div className="font-mono font-semibold text-cyan-300 tabular-nums">
                    {activeReport.input.azimuthDeg}°{' '}
                    {isAr ? activeReport.cardinalAr : activeReport.cardinalFr}
                  </div>
                </div>
                <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2 col-span-2 sm:col-span-1">
                  <div className="text-[10px] text-slate-400">
                    {isAr ? 'الإحداثية المسقطة' : 'GPS Projeté'}
                  </div>
                  <div dir="ltr" className="font-mono text-[11px] font-semibold text-emerald-300 tabular-nums">
                    {activeReport.projectedLat.toFixed(5)}, {activeReport.projectedLon.toFixed(5)}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5">
                {isAr ? activeReport.analysisAr : activeReport.analysisFr}
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="project-sign-map-btn"
                  onClick={() => onProjectSignToMap(activeReport, false)}
                  className="flex-1 px-3 py-2 bg-[#05070B] hover:bg-[#131B2A] border border-[#D4A43A]/60 text-[#F0CC73] rounded-sm text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isAr ? 'إسقاط على الخريطة' : 'Projeter sur la carte'}</span>
                </button>
                <button
                  type="button"
                  data-testid="project-sign-scan-btn"
                  onClick={() => onProjectSignToMap(activeReport, true)}
                  className="flex-1 px-3 py-2 bg-cyan-500 hover:bg-cyan-400 text-[#05070B] rounded-sm text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Radar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isAr ? 'إسقاط ومسح فضائي فوري' : 'Projeter & Lancer le Scan'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Recorded Signs List (Shared with Deep Synthesis Workspace) */}
        <div className="bg-[#0A0E15] border border-[#1A2333] rounded-sm p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Ruler className="w-3.5 h-3.5 text-[#D4A43A]" aria-hidden="true" />
              <span>
                {isAr
                  ? `سجل الإشارات الميدانية المدمجة في التحليل (${analyzedSigns.length})`
                  : `Signes enregistrés pour la Synthèse Profonde (${analyzedSigns.length})`}
              </span>
            </h3>
          </div>

          {analyzedSigns.length === 0 ? (
            <p className="text-xs text-slate-400">
              {isAr
                ? 'لم تُسجّل بعد أي إشارة في سجل الموقع. اضغط «تسجيل الإشارة» لإدماجها تلقائياً في التحليل المعمق والشامل.'
                : 'Aucun signe enregistré pour le moment. Cliquez sur « Enregistrer » pour l’intégrer dans la Synthèse Profonde.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {analyzedSigns.map((sig) => (
                <div
                  key={sig.id}
                  data-testid={`saved-sign-${sig.id}`}
                  className={`p-3 rounded-sm border flex flex-col justify-between gap-2 ${
                    activeReport.id === sig.id
                      ? 'bg-[#121824] border-[#D4A43A]/70'
                      : 'bg-[#05070B] border-[#1E2A3D]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedReportId(sig.id)}
                      className="text-start cursor-pointer min-w-0"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-[#F0CC73]">
                          {sig.id}
                        </span>
                        <span className="text-xs font-semibold text-slate-100 truncate">
                          {isAr ? sig.catalog.nameAr : sig.catalog.nameFr}
                        </span>
                      </div>
                      <div dir="ltr" className="text-[10.5px] font-mono text-cyan-300 mt-0.5 tabular-nums">
                        {sig.input.sizeCm}cm · {sig.input.azimuthDeg}° → {sig.estDistanceMinM}–{sig.estDistanceMaxM}m ({sig.reliabilityPct}%)
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSign(sig.id)}
                      aria-label={isAr ? `حذف ${sig.id}` : `Supprimer ${sig.id}`}
                      className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Reference Guide */}
        <div className="bg-[#0A0E15] border border-[#1A2333] rounded-sm p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isAr
                ? 'قاعدة ذهبية في علم الإشارات الميداني والضبط القانوني'
                : 'Règle d’or méthodologique & cadre patrimonial'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            {isAr
              ? 'الإشارات الصخرية بالمغرب قد تكون فنّاً صخرياً أمازيغياً، أو حدود قبائل وطرق قوافل، أو معاصر ومعالم مائية قديمة. لا يجوز تكسير النقش الصخري أبداً؛ بل تُقاس زواياه وتُطابق عن بُعد مع 5 أقمار صناعية (PALSAR-2 · Sentinel-1/2 · Landsat · DEM) قبل أي معاينة قانونية.'
              : 'Au Maroc, les gravures rupestres relèvent souvent de l’art rupestre amazigh, de bornes foncières ou d’aménagements hydrauliques. Ne jamais altérer la roche : relevez les mesures et confrontez-les à distance aux 5 satellites.'}
          </p>
        </div>
      </div>
    </div>
  );
};

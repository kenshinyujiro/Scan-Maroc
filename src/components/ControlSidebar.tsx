import React, { useState } from 'react';
import {
  BookmarkPlus,
  Crosshair,
  Database,
  Fingerprint,
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  Play,
  RotateCcw,
  Satellite,
  Search,
  ShieldCheck,
  Sparkles,
  SquareDashedMousePointer,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteSignaturePreset,
  loadSignatureLibrary,
  saveSignaturePreset,
  type SavedSignaturePreset,
} from '../utils/signatureLibrary';
import { recommendSatellitesForSite } from '../utils/fieldGuidanceEngine';
import { TRANSLATIONS } from '../i18n/translations';
import { geocodeApi } from '../services/apiClient';
import type {
  BaseLayerType,
  BBox,
  GeocodeResult,
  Language,
  PrecisionMode,
  PresetZone,
  ReferenceMatchClass,
  ReferencePointInput,
  SatelliteConstellationId,
  SpectralLayerKey,
  ZoneSizePresetId,
} from '../types/geospatial';
import {
  computeBboxAreaKm2,
  formatCoord,
  formatSurfaceArea,
  LAYER_CONFIGS,
  LAYER_ORDER,
  MOROCCO_PRESETS,
  parseGpsCoordinates,
  SATELLITE_CONSTELLATIONS,
  validateBboxClient,
  ZONE_SIZE_OPTIONS,
} from '../utils/geo';

interface ControlSidebarProps {
  lang: Language;
  bbox: BBox;
  targetPoint: [number, number] | null;
  targetLabel: string | null;
  gpsInput: string;
  onGpsInputChange: (val: string) => void;
  onNavigateToPoint: (lat: number, lon: number, label: string) => void;
  zoneSizeId: ZoneSizePresetId;
  customWidthM: number;
  customHeightM: number;
  onZoneSizeChange: (sizeId: ZoneSizePresetId, widthM?: number, heightM?: number) => void;
  selectedPresetId: string;
  onSelectPreset: (preset: PresetZone) => void;
  isDrawingMode: boolean;
  onToggleDrawingMode: () => void;
  precisionMode: PrecisionMode;
  onPrecisionModeChange: (mode: PrecisionMode) => void;
  enabledSatellites: SatelliteConstellationId[];
  onToggleSatellite: (id: SatelliteConstellationId) => void;
  onApplySatelliteRecommendation?: (
    sats: SatelliteConstellationId[],
    mode: PrecisionMode,
    layer: SpectralLayerKey,
  ) => void;
  activeLayer: SpectralLayerKey;
  onLayerChange: (layer: SpectralLayerKey) => void;
  startDate: string;
  endDate: string;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  maxCloudCover: number;
  onMaxCloudCoverChange: (val: number) => void;
  overlayOpacity: number;
  onOverlayOpacityChange: (val: number) => void;
  baseLayer: BaseLayerType;
  onBaseLayerChange: (layer: BaseLayerType) => void;
  referencePointsText: string;
  onReferencePointsTextChange: (val: string) => void;
  parsedReferencePoints: ReferencePointInput[];
  useReferenceMatching: boolean;
  onUseReferenceMatchingChange: (enabled: boolean) => void;
  referenceMatchClass: ReferenceMatchClass;
  onReferenceMatchClassChange: (cls: ReferenceMatchClass) => void;
  onFitReferencePoints: () => void;
  onResetDefaultReferencePoints: () => void;
  isAnalyzing: boolean;
  analysisDurationSec?: 60 | 8;
  onAnalysisDurationChange?: (sec: 60 | 8) => void;
  onAnalyze: () => void;
  presetSelectRef?: React.RefObject<HTMLSelectElement | null>;
}

export const ControlSidebar: React.FC<ControlSidebarProps> = ({
  lang,
  bbox,
  targetPoint,
  targetLabel,
  gpsInput,
  onGpsInputChange,
  onNavigateToPoint,
  zoneSizeId,
  customWidthM,
  customHeightM,
  onZoneSizeChange,
  selectedPresetId,
  onSelectPreset,
  isDrawingMode,
  onToggleDrawingMode,
  precisionMode,
  onPrecisionModeChange,
  enabledSatellites,
  onToggleSatellite,
  onApplySatelliteRecommendation,
  activeLayer,
  onLayerChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  maxCloudCover,
  onMaxCloudCoverChange,
  overlayOpacity,
  onOverlayOpacityChange,
  baseLayer,
  onBaseLayerChange,
  referencePointsText,
  onReferencePointsTextChange,
  parsedReferencePoints,
  useReferenceMatching,
  onUseReferenceMatchingChange,
  referenceMatchClass,
  onReferenceMatchClassChange,
  onFitReferencePoints,
  onResetDefaultReferencePoints,
  isAnalyzing,
  analysisDurationSec = 60,
  onAnalysisDurationChange,
  onAnalyze,
  presetSelectRef,
}) => {
  const t = TRANSLATIONS[lang];
  const isRtl = lang === 'ar';

  const [placeQuery, setPlaceQuery] = useState('');
  const [isSearchingPlace, setIsSearchingPlace] = useState(false);
  const [placeResults, setPlaceResults] = useState<GeocodeResult[]>([]);
  const [placeError, setPlaceError] = useState<string | null>(null);

  const [gpsError, setGpsError] = useState<string | null>(null);

  const [signatureLibrary, setSignatureLibrary] = useState<SavedSignaturePreset[]>(() =>
    loadSignatureLibrary(),
  );
  const [selectedSigId, setSelectedSigId] = useState<string>('builtin-doukkala-7pt');
  const [isSavingSig, setIsSavingSig] = useState(false);
  const [newSigName, setNewSigName] = useState('');
  const [sigFeedback, setSigFeedback] = useState<string | null>(null);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [advisorApplied, setAdvisorApplied] = useState(false);

  const centerLat = targetPoint ? targetPoint[0] : (bbox[1] + bbox[3]) / 2;
  const centerLon = targetPoint ? targetPoint[1] : (bbox[0] + bbox[2]) / 2;
  const satAdvice = React.useMemo(
    () =>
      recommendSatellitesForSite({
        lat: centerLat,
        lon: centerLon,
        targetClass: referenceMatchClass,
      }),
    [centerLat, centerLon, referenceMatchClass],
  );

  const selectedSigPreset = signatureLibrary.find((p) => p.id === selectedSigId) ?? null;

  const handleSelectSignaturePreset = (id: string) => {
    setSelectedSigId(id);
    setSigFeedback(null);
    const found = signatureLibrary.find((p) => p.id === id);
    if (found) {
      onReferencePointsTextChange(found.pointsText);
    }
  };

  const handleSaveSignaturePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const { preset, library } = saveSignaturePreset(newSigName, referencePointsText);
    if (!preset) {
      setSigFeedback(
        lang === 'ar'
          ? 'أدخل اسماً وإحداثية واحدة صالحة على الأقل.'
          : 'Entrez un nom et au moins une coordonnée valide.',
      );
      return;
    }
    setSignatureLibrary(library);
    setSelectedSigId(preset.id);
    setNewSigName('');
    setIsSavingSig(false);
    setSigFeedback(
      lang === 'ar'
        ? `تم حفظ «${preset.name}» (${preset.pointsCount} نقاط) في المكتبة الدائمة.`
        : `« ${preset.name} » (${preset.pointsCount} pts) enregistré dans votre bibliothèque.`,
    );
  };

  const handleDeleteSignaturePreset = () => {
    if (!selectedSigPreset || selectedSigPreset.builtIn) return;
    const nextLib = deleteSignaturePreset(selectedSigPreset.id);
    setSignatureLibrary(nextLib);
    setSelectedSigId(nextLib[0]?.id ?? '');
    if (nextLib[0]) {
      onReferencePointsTextChange(nextLib[0].pointsText);
    }
    setSigFeedback(
      lang === 'ar' ? 'تم حذف البصمة المرجعية المخصصة.' : 'Signature personnalisée supprimée.',
    );
  };

  const areaKm2 = computeBboxAreaKm2(bbox);
  const bboxValidation = validateBboxClient(bbox, lang);
  const layerConfig = LAYER_CONFIGS[activeLayer];

  const handlePlaceSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = placeQuery.trim();
    if (trimmed.length < 2) {
      setPlaceError(t.searchMinChars);
      return;
    }
    setIsSearchingPlace(true);
    setPlaceError(null);
    try {
      const data = await geocodeApi.search(trimmed, lang);
      const list = data.results || [];
      setPlaceResults(list);
      if (list.length === 0) {
        setPlaceError(t.searchNoResults);
      }
    } catch (err) {
      setPlaceError(err instanceof Error ? err.message : t.searchNoResults);
    } finally {
      setIsSearchingPlace(false);
    }
  };

  const handleSelectPlace = (place: GeocodeResult) => {
    const shortName = place.display_name.split(',').slice(0, 2).join(', ');
    setPlaceQuery(shortName);
    setPlaceResults([]);
    setPlaceError(null);
    onNavigateToPoint(place.lat, place.lon, shortName);
  };

  const handleGoToGps = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseGpsCoordinates(gpsInput);
    if (!parsed) {
      setGpsError(t.gpsInvalid);
      return;
    }
    setGpsError(null);
    onNavigateToPoint(
      parsed.lat,
      parsed.lon,
      `${parsed.lat.toFixed(5)}, ${parsed.lon.toFixed(5)}`,
    );
  };

  return (
    <aside
      aria-label={t.searchSectionTitle}
      className={`w-full lg:w-[372px] shrink-0 bg-[#0A0E15] border-b lg:border-b-0 ${
        isRtl ? 'lg:border-l' : 'lg:border-r'
      } border-[#1A2333] flex flex-col lg:h-full overflow-y-auto`}
    >
      {/* Section 1: Place Search & GPS Coordinates */}
      <div className="p-4 border-b border-[#1A2333] space-y-3">
        <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
          {t.searchSectionTitle}
        </h2>

        <form onSubmit={handlePlaceSearch} className="relative">
          <label htmlFor="place-search-input" className="sr-only">
            {t.searchPlaceholder}
          </label>
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Search
                className={`w-3.5 h-3.5 text-slate-500 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                  isRtl ? 'right-2.5' : 'left-2.5'
                }`}
                aria-hidden="true"
              />
              <input
                id="place-search-input"
                type="text"
                value={placeQuery}
                onChange={(e) => {
                  setPlaceQuery(e.target.value);
                  if (placeError) setPlaceError(null);
                }}
                placeholder={t.searchPlaceholder}
                className={`w-full bg-[#131A26] border border-slate-700/80 rounded-md py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                  isRtl ? 'pr-8 pl-7' : 'pl-8 pr-7'
                }`}
              />
              {placeQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setPlaceQuery('');
                    setPlaceResults([]);
                    setPlaceError(null);
                  }}
                  aria-label="Clear search"
                  className={`absolute top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer ${
                    isRtl ? 'left-2' : 'right-2'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={isSearchingPlace}
              className="px-2.5 py-1.5 rounded-md bg-[#131A26] hover:bg-slate-800 border border-slate-700/80 text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              {isSearchingPlace ? '…' : t.searchButton}
            </button>
          </div>

          {placeError && <p className="text-[11px] text-amber-300 mt-1">{placeError}</p>}

          {placeResults.length > 0 && (
            <ul
              role="listbox"
              aria-label={t.searchSectionTitle}
              className="mt-1.5 bg-[#07090E] border border-slate-700 rounded-md divide-y divide-slate-800/80 max-h-44 overflow-y-auto"
            >
              {placeResults.map((place) => (
                <li key={place.place_id}>
                  <button
                    type="button"
                    onClick={() => handleSelectPlace(place)}
                    className="w-full text-start px-2.5 py-2 hover:bg-slate-800/70 transition-colors cursor-pointer flex items-start gap-2"
                  >
                    <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="text-[11px] text-slate-200 leading-snug line-clamp-2">
                      {place.display_name}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </form>

        <form onSubmit={handleGoToGps} className="space-y-1.5">
          <label htmlFor="gps-coords-input" className="block text-[11px] text-slate-400">
            {t.gpsLabel}
          </label>
          <div className="flex gap-1.5">
            <input
              id="gps-coords-input"
              type="text"
              dir="ltr"
              value={gpsInput}
              onChange={(e) => {
                onGpsInputChange(e.target.value);
                if (gpsError) setGpsError(null);
              }}
              placeholder={t.gpsPlaceholder}
              className="flex-1 bg-[#131A26] border border-slate-700/80 rounded-md px-2.5 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-xs font-medium text-cyan-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              {t.gpsGoButton}
            </button>
          </div>
          <p className="text-[10px] text-slate-500 leading-snug">{t.mapClickAutoFillHint}</p>
          {gpsError && <p className="text-[11px] text-amber-300">{gpsError}</p>}
        </form>

        {targetPoint && (
          <div className="text-[11px] text-slate-400 flex items-center justify-between pt-0.5 gap-2">
            <span className="truncate max-w-[175px]" title={targetLabel || undefined}>
              {t.targetLabelPrefix} :{' '}
              <span dir="auto" className="text-slate-200">
                {targetLabel}
              </span>
            </span>
            <span dir="ltr" className="font-mono text-cyan-300 shrink-0 tabular-nums">
              {targetPoint[0].toFixed(4)}, {targetPoint[1].toFixed(4)}
            </span>
          </div>
        )}
      </div>

      {/* Section 1B: Multi-Point Reference Set & Signature Matching */}
      <div className="p-4 border-b border-slate-800/80 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400 flex items-center gap-1.5">
            <Fingerprint className="w-3.5 h-3.5 text-purple-400 shrink-0" aria-hidden="true" />
            <span>{t.refPointsTitle}</span>
          </h2>
          <span
            dir="ltr"
            data-testid="ref-points-count"
            className="text-[11px] font-mono text-purple-300 tabular-nums shrink-0"
          >
            {parsedReferencePoints.length} {t.refPointsLoadedBadge}
          </span>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            data-testid="toggle-reference-matching"
            checked={useReferenceMatching}
            onChange={(e) => onUseReferenceMatchingChange(e.target.checked)}
            className="accent-purple-400 cursor-pointer"
          />
          <span>{t.refPointsToggleLabel}</span>
        </label>

        {useReferenceMatching && (
          <div className="space-y-2">
            {/* Typed Feature-to-Feature Multi-Physics Matching Mode (Thermal + Geophysical + EM · 2–3 m²) */}
            <div className="p-2 rounded-sm bg-[#070A10] border border-purple-500/35 space-y-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10.5px] font-semibold text-purple-200">
                  {lang === 'ar'
                    ? 'مطابقة فيزيائية (حراري + جيوفيزيائي + كهرومغناطيسي)'
                    : 'Appariement Multi-Physique (Therm. + Géoph. + EM)'}
                </span>
                <span dir="ltr" className="text-[9.5px] font-mono px-1.5 py-0.5 rounded-[2px] bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 shrink-0">
                  2–3 m²
                </span>
              </div>
              <div
                role="group"
                aria-label={lang === 'ar' ? 'نوع المطابقة' : 'Classe de correspondance'}
                className="grid grid-cols-2 gap-1"
              >
                {(
                  [
                    { id: 'all', ar: 'الكل (حراري+جيو+EM)', fr: 'Tous (Therm+Géo+EM)' },
                    { id: 'well', ar: 'جالة/بئر ↔ جالة/بئر', fr: 'Jala/Puits ↔ Jala' },
                    { id: 'matmoura', ar: 'مطمورة ↔ مطمورة', fr: 'Matmoura ↔ Matmoura' },
                    { id: 'toufri_jalat', ar: 'توفري/مغارة ↔ توفري', fr: 'Toufri ↔ Toufri' },
                  ] as const
                ).map((opt) => {
                  const active = referenceMatchClass === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`ref-class-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => onReferenceMatchClassChange(opt.id)}
                      className={`px-2 py-1 text-[10.5px] font-medium rounded-[2px] border cursor-pointer transition-colors ${
                        active
                          ? 'bg-purple-500/25 border-purple-400/70 text-purple-100'
                          : 'bg-[#05070B] border-[#1E2A3D] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {lang === 'ar' ? opt.ar : opt.fr}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Persistent Ground-Truth Signature Library */}
            <div className="p-2 rounded-sm bg-[#070A10] border border-[#1E2A3D] space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#F0CC73] flex items-center gap-1">
                  <Database className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'ar' ? 'مكتبة البصمات المحفوظة' : 'Bibliothèque de signatures'}
                  </span>
                </span>
                <button
                  type="button"
                  data-testid="open-save-signature-btn"
                  onClick={() => {
                    setIsSavingSig((v) => !v);
                    setSigFeedback(null);
                  }}
                  className="text-[10.5px] text-cyan-300 hover:text-cyan-200 flex items-center gap-1 cursor-pointer"
                >
                  <BookmarkPlus className="w-3 h-3 shrink-0" />
                  <span>{lang === 'ar' ? 'حفظ الحالية' : 'Sauver'}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  data-testid="signature-library-select"
                  aria-label={lang === 'ar' ? 'مكتبة البصمات المرجعية' : 'Bibliothèque de signatures'}
                  value={selectedSigId}
                  onChange={(e) => handleSelectSignaturePreset(e.target.value)}
                  className="flex-1 min-w-0 bg-[#131A26] border border-slate-700/80 rounded-sm px-2 py-1 text-[11px] text-slate-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A43A]"
                >
                  {signatureLibrary.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.builtIn ? '★ ' : '● '}
                      {preset.name} ({preset.pointsCount})
                    </option>
                  ))}
                </select>
                {selectedSigPreset && !selectedSigPreset.builtIn && (
                  <button
                    type="button"
                    data-testid="delete-signature-btn"
                    onClick={handleDeleteSignaturePreset}
                    title={lang === 'ar' ? 'حذف هذه البصمة' : 'Supprimer cette signature'}
                    className="p-1.5 rounded-sm bg-rose-950/50 hover:bg-rose-900/60 border border-rose-500/40 text-rose-300 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>

              {isSavingSig && (
                <form onSubmit={handleSaveSignaturePreset} className="flex items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    data-testid="signature-preset-name-input"
                    value={newSigName}
                    onChange={(e) => setNewSigName(e.target.value)}
                    placeholder={
                      lang === 'ar'
                        ? 'اسم البصمة (مثال: مطمورة الأطلس)...'
                        : 'Nom (ex: Matmoura Atlas)...'
                    }
                    className="flex-1 min-w-0 bg-[#131A26] border border-[#D4A43A]/50 rounded-sm px-2 py-1 text-[11px] text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A43A]"
                  />
                  <button
                    type="submit"
                    data-testid="confirm-save-signature-btn"
                    disabled={parsedReferencePoints.length === 0 || newSigName.trim().length === 0}
                    className="px-2 py-1 rounded-sm bg-[#D4A43A] hover:bg-[#E1B44D] disabled:opacity-40 text-[#05070B] text-[11px] font-semibold cursor-pointer shrink-0"
                  >
                    {lang === 'ar' ? 'حفظ' : 'OK'}
                  </button>
                </form>
              )}

              {sigFeedback && (
                <p
                  data-testid="signature-library-feedback"
                  className="text-[10.5px] text-emerald-300 leading-snug"
                >
                  {sigFeedback}
                </p>
              )}
            </div>

            <textarea
              id="reference-points-textarea"
              data-testid="reference-points-textarea"
              dir="ltr"
              rows={4}
              value={referencePointsText}
              onChange={(e) => onReferencePointsTextChange(e.target.value)}
              placeholder={t.refPointsPlaceholder}
              className="w-full bg-[#131A26] border border-slate-700/80 rounded-md px-2.5 py-1.5 text-[11px] font-mono text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 resize-y"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="fit-ref-points-btn"
                disabled={parsedReferencePoints.length === 0}
                onClick={onFitReferencePoints}
                className="flex-1 px-2 py-1.5 rounded bg-purple-500/15 hover:bg-purple-500/25 disabled:opacity-40 border border-purple-500/40 text-[11px] font-medium text-purple-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Maximize2 className="w-3 h-3 shrink-0" />
                <span>{t.refPointsFitAllBtn}</span>
              </button>
              <button
                type="button"
                data-testid="reset-ref-points-btn"
                onClick={onResetDefaultReferencePoints}
                className="px-2 py-1.5 rounded bg-[#131A26] hover:bg-slate-800 border border-slate-700/80 text-[11px] font-medium text-slate-300 flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>{t.refPointsResetBtn}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Zone Dimensions & Presets */}
      <div className="p-4 border-b border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
            {t.zoneSectionTitle}
          </h2>
          <span
            data-testid="zone-area-readout"
            className="text-[11px] font-mono text-cyan-300 tabular-nums"
          >
            {formatSurfaceArea(areaKm2, lang)}
          </span>
        </div>

        <div>
          <label htmlFor="zone-size-select" className="block text-[11px] text-slate-400 mb-1">
            {t.zoneDimensionsLabel}
          </label>
          <select
            id="zone-size-select"
            value={zoneSizeId}
            onChange={(e) => onZoneSizeChange(e.target.value as ZoneSizePresetId)}
            className="w-full bg-[#131A26] border border-slate-700/80 rounded-md px-2.5 py-1.5 text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
          >
            {zoneSizeId === 'drawn' && (
              <option value="drawn">{t.drawnManualOption}</option>
            )}
            {ZONE_SIZE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {lang === 'ar' ? opt.labelAr : opt.labelFr}
              </option>
            ))}
          </select>
        </div>

        {zoneSizeId === 'custom_meters' && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="custom-width-m" className="block text-[11px] text-slate-400 mb-0.5">
                {t.customWidthM}
              </label>
              <input
                id="custom-width-m"
                type="number"
                dir="ltr"
                min={60}
                max={25000}
                step={50}
                value={customWidthM}
                onChange={(e) =>
                  onZoneSizeChange(
                    'custom_meters',
                    Number(e.target.value) || 100,
                    customHeightM,
                  )
                }
                className="w-full bg-[#131A26] border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-500"
              />
            </div>
            <div>
              <label htmlFor="custom-height-m" className="block text-[11px] text-slate-400 mb-0.5">
                {t.customHeightM}
              </label>
              <input
                id="custom-height-m"
                type="number"
                dir="ltr"
                min={60}
                max={25000}
                step={50}
                value={customHeightM}
                onChange={(e) =>
                  onZoneSizeChange(
                    'custom_meters',
                    customWidthM,
                    Number(e.target.value) || 100,
                  )
                }
                className="w-full bg-[#131A26] border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-500"
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          <div className="flex-1">
            <label htmlFor="preset-zone-select" className="sr-only">
              {t.navStudyZones}
            </label>
            <select
              ref={presetSelectRef}
              id="preset-zone-select"
              value={selectedPresetId}
              onChange={(e) => {
                const found = MOROCCO_PRESETS.find((p) => p.id === e.target.value);
                if (found) onSelectPreset(found);
              }}
              className="w-full bg-[#131A26] border border-slate-700/80 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              {selectedPresetId === 'custom' && (
                <option value="custom">
                  {targetLabel || t.referenceSitePrefix}
                </option>
              )}
              {MOROCCO_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {t.referenceSitePrefix} : {lang === 'ar' ? preset.nameAr : preset.nameFr}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onToggleDrawingMode}
            aria-pressed={isDrawingMode}
            className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
              isDrawingMode
                ? 'bg-cyan-500/15 border-cyan-400 text-cyan-300'
                : 'bg-[#131A26] border-slate-700/80 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <SquareDashedMousePointer className="w-3.5 h-3.5 shrink-0" />
            <span>{isDrawingMode ? t.cancelDrawButton : t.drawRectButton}</span>
          </button>
        </div>

        {isDrawingMode && (
          <p className="text-xs text-cyan-300 bg-cyan-950/40 border border-cyan-800/60 rounded px-2.5 py-1.5">
            {t.drawHint}
          </p>
        )}

        <div dir="ltr" className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] font-mono text-slate-400 tabular-nums">
          <div className="flex justify-between">
            <span className="text-slate-500">W</span>
            <span>{formatCoord(bbox[0], 'lon', lang)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">E</span>
            <span>{formatCoord(bbox[2], 'lon', lang)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">S</span>
            <span>{formatCoord(bbox[1], 'lat', lang)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">N</span>
            <span>{formatCoord(bbox[3], 'lat', lang)}</span>
          </div>
        </div>

        {!bboxValidation.valid && (
          <p className="text-xs text-amber-300 bg-amber-950/40 border border-amber-800/60 rounded px-2.5 py-1.5">
            {bboxValidation.error}
          </p>
        )}
      </div>

      {/* Section 2.5: Multi-Satellite Constellations (5 Real Sensors) */}
      <div
        data-testid="satellite-constellations-panel"
        className="p-4 border-b border-[#1A2333] space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Satellite className="w-3.5 h-3.5 text-[#D4A43A] shrink-0" aria-hidden="true" />
            <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-300">
              {lang === 'ar' ? 'الأقمار الصناعية للرصد' : 'Constellations Satellitaires'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="toggle-sat-advisor-btn"
              onClick={() => setAdvisorOpen((v) => !v)}
              className="px-2 py-0.5 rounded-[2px] bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/45 text-[10px] font-medium text-cyan-200 flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{lang === 'ar' ? 'الموجه الذكي' : 'Conseiller'}</span>
            </button>
            <span
              dir="ltr"
              className="text-[11px] font-mono text-[#F0CC73] tabular-nums"
            >
              {enabledSatellites.length}/{SATELLITE_CONSTELLATIONS.length}
            </span>
          </div>
        </div>

        {/* Smart Satellite Orientation Advisor for Current Coordinates */}
        {advisorOpen && (
          <div
            data-testid="smart-satellite-advisor"
            className="bg-[#05070B] border border-cyan-500/45 rounded-sm p-2.5 space-y-2 text-[11px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-cyan-300">
                {lang === 'ar' ? satAdvice.terrainTypeAr : satAdvice.terrainTypeFr}
              </span>
            </div>
            <p className="text-[10.5px] text-slate-300 leading-relaxed">
              {lang === 'ar' ? satAdvice.rationaleAr : satAdvice.rationaleFr}
            </p>
            <div className="space-y-1">
              {satAdvice.satNotes.slice(0, 3).map((note) => (
                <div
                  key={note.id}
                  className="text-[10px] text-slate-300 bg-[#0A0E15] border border-[#1E2A3D] rounded-[2px] px-2 py-1"
                >
                  <span className="font-mono font-semibold text-[#F0CC73]">
                    {note.id.toUpperCase()}
                  </span>{' '}
                  · {lang === 'ar' ? note.reasonAr : note.reasonFr}
                </div>
              ))}
            </div>
            {onApplySatelliteRecommendation && (
              <button
                type="button"
                data-testid="apply-sat-advisor-btn"
                onClick={() => {
                  onApplySatelliteRecommendation(
                    satAdvice.recommendedSatellites,
                    satAdvice.recommendedPrecision,
                    satAdvice.primaryLayer,
                  );
                  setAdvisorApplied(true);
                  window.setTimeout(() => setAdvisorApplied(false), 2000);
                }}
                className="w-full py-1.5 px-2.5 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/60 text-cyan-200 rounded-sm text-[11px] font-semibold cursor-pointer"
              >
                {advisorApplied
                  ? lang === 'ar'
                    ? '✓ تم تطبيق الإعداد المثالي للموقع'
                    : '✓ Configuration optimale appliquée'
                  : lang === 'ar'
                    ? 'تطبيق الإعداد والأقمار المثالية لهذا الموقع'
                    : 'Appliquer les satellites optimaux pour ce site'}
              </button>
            )}
          </div>
        )}

        <div className="space-y-1.5">
          {SATELLITE_CONSTELLATIONS.map((sat) => {
            const active = enabledSatellites.includes(sat.id);
            return (
              <button
                key={sat.id}
                type="button"
                data-testid={`sat-toggle-${sat.id}`}
                onClick={() => onToggleSatellite(sat.id)}
                aria-pressed={active}
                className={`w-full text-start px-2.5 py-2 rounded-sm border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A] ${
                  active
                    ? 'bg-[#070A10] border-[#D4A43A]/55 text-slate-100'
                    : 'bg-[#05070B]/60 border-[#1A2333] text-slate-500 hover:text-slate-300 hover:border-[#26344B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-[1px] shrink-0 ${
                        active ? 'bg-[#D4A43A]' : 'bg-slate-700'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-[11.5px] font-semibold truncate">
                      {lang === 'ar' ? sat.nameAr : sat.nameFr}
                    </span>
                  </div>
                  <span
                    dir="ltr"
                    className={`text-[10px] font-mono shrink-0 ${
                      active ? 'text-cyan-300' : 'text-slate-600'
                    }`}
                  >
                    {sat.bandSpec}
                  </span>
                </div>
                <p
                  className={`mt-0.5 text-[10.5px] leading-snug ${
                    active ? 'text-slate-400' : 'text-slate-600'
                  }`}
                >
                  {lang === 'ar' ? sat.roleAr : sat.roleFr}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 3: Precision Mode (2-Pass Verification) */}
      <div className="p-4 border-b border-[#1A2333] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
            {t.precisionTitle}
          </h2>
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
        </div>

        <div
          role="group"
          aria-label={t.precisionTitle}
          className="grid grid-cols-3 gap-1 p-1 bg-[#05070B] border border-[#1E2A3D] rounded-sm"
        >
          {(['standard', 'high_precision', 'ultra_forensic'] as PrecisionMode[]).map((mode) => {
            const active = precisionMode === mode;
            const info = t.precisionOptions[mode];
            return (
              <button
                key={mode}
                type="button"
                data-testid={`precision-${mode}`}
                onClick={() => onPrecisionModeChange(mode)}
                aria-pressed={active}
                className={`px-2 py-1.5 text-[11px] font-medium rounded-[2px] transition-colors cursor-pointer truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A] ${
                  active
                    ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {info.label}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-400 leading-snug">
          {t.precisionOptions[precisionMode].desc}
        </p>
        <div
          dir="ltr"
          className="flex items-center justify-between text-[10px] font-mono text-slate-400 bg-[#05070B] border border-[#1A2333] px-2 py-1 rounded-sm"
        >
          <span>
            {precisionMode === 'ultra_forensic' ? 'GRID 128×128 (ULTRA)' : 'GRID 64×64'}
          </span>
          <span className="text-[#F0CC73]">OPENTOPO + S2 + S1 + OSM</span>
        </div>

        {/* Analysis Depth & 1-Minute Scientific Calibration Toggle */}
        {onAnalysisDurationChange && (
          <div className="pt-1 space-y-1.5">
            <div className="flex items-center justify-between text-[10.5px] text-slate-300">
              <span>
                {lang === 'ar' ? 'مدة وعمق التحليل العلمي' : 'Durée de calibration scientifique'}
              </span>
              <span dir="ltr" className="font-mono text-[#F0CC73]">
                {analysisDurationSec === 60 ? '60s · 6 Passes' : '8s · Express'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#05070B] border border-[#1E2A3D] rounded-sm">
              <button
                type="button"
                data-testid="duration-60s-btn"
                aria-pressed={analysisDurationSec === 60}
                onClick={() => onAnalysisDurationChange(60)}
                className={`px-2 py-1 text-[10.5px] font-semibold rounded-[2px] cursor-pointer transition-colors ${
                  analysisDurationSec === 60
                    ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {lang === 'ar' ? 'عميق (1 دقيقة · دقة قصوى)' : 'Profond (1 min · Max)'}
              </button>
              <button
                type="button"
                data-testid="duration-8s-btn"
                aria-pressed={analysisDurationSec === 8}
                onClick={() => onAnalysisDurationChange(8)}
                className={`px-2 py-1 text-[10.5px] font-medium rounded-[2px] cursor-pointer transition-colors ${
                  analysisDurationSec === 8
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {lang === 'ar' ? 'سريع (~8 ثواني)' : 'Rapide (~8s)'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Section 4: Multi-Sensor Layer Selector (8 layers) */}
      <div className="p-4 border-b border-slate-800/80 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
            {t.layerSectionTitle}
          </h2>
          <span className="text-[11px] text-cyan-300 font-mono">{t.multiSensorBadge}</span>
        </div>

        <div
          role="group"
          aria-label={t.layerSectionTitle}
          className="grid grid-cols-3 gap-1 p-1 bg-[#07090E] border border-slate-800 rounded-md"
        >
          {LAYER_ORDER.map((key) => {
            const cfg = LAYER_CONFIGS[key];
            const active = activeLayer === key;
            return (
              <button
                key={key}
                type="button"
                data-testid={`sidebar-layer-${key}`}
                onClick={() => onLayerChange(key)}
                aria-pressed={active}
                className={`px-2 py-1.5 text-[11px] font-medium rounded transition-colors cursor-pointer truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {lang === 'ar' ? cfg.shortLabelAr : cfg.shortLabelFr}
              </button>
            );
          })}
        </div>

        <div className="space-y-1 text-xs">
          <div className="text-slate-200 font-medium">
            {lang === 'ar' ? layerConfig.labelAr : layerConfig.labelFr}
          </div>
          <p dir="ltr" className="font-mono text-[11px] text-cyan-400/90 truncate" title={layerConfig.formula}>
            {layerConfig.formula}
          </p>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            {lang === 'ar' ? layerConfig.interpretationAr : layerConfig.interpretationFr}
          </p>
        </div>
      </div>

      {/* Section 5: Time Window & Clouds */}
      <div className="p-4 border-b border-slate-800/80 space-y-3">
        <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
          {t.timeFiltersTitle}
        </h2>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="start-date" className="block text-xs text-slate-400 mb-1">
              {t.startDateLabel}
            </label>
            <input
              id="start-date"
              type="date"
              dir="ltr"
              value={startDate}
              max={endDate}
              onChange={(e) => onStartDateChange(e.target.value)}
              style={{ colorScheme: 'dark' }}
              className="w-full bg-[#131A26] border border-slate-700/80 rounded-md px-2.5 py-1.5 text-xs font-mono text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            />
          </div>
          <div>
            <label htmlFor="end-date" className="block text-xs text-slate-400 mb-1">
              {t.endDateLabel}
            </label>
            <input
              id="end-date"
              type="date"
              dir="ltr"
              value={endDate}
              min={startDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              style={{ colorScheme: 'dark' }}
              className="w-full bg-[#131A26] border border-slate-700/80 rounded-md px-2.5 py-1.5 text-xs font-mono text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <label htmlFor="cloud-cover-slider" className="text-slate-300">
              {t.maxCloudLabel}
            </label>
            <span dir="ltr" className="font-mono text-cyan-300 tabular-nums">
              {maxCloudCover} %
            </span>
          </div>
          <input
            id="cloud-cover-slider"
            type="range"
            min={0}
            max={80}
            step={5}
            value={maxCloudCover}
            onChange={(e) => onMaxCloudCoverChange(Number(e.target.value))}
            className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
          />
        </div>
      </div>

      {/* Section 6: Basemap & Opacity */}
      <div className="p-4 border-b border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
            {t.basemapOpacityTitle}
          </h2>
          <Layers className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
        </div>

        <div
          role="group"
          aria-label={t.basemapOpacityTitle}
          className="grid grid-cols-2 gap-1 p-1 bg-[#07090E] border border-slate-800 rounded-md"
        >
          {(
            [
              { id: 'maxar_clarity', ar: 'Maxar VHR (0.3m)', fr: 'Maxar VHR (0.3m)' },
              { id: 'google_earth', ar: 'Google Earth VHR', fr: 'Google Earth VHR' },
              { id: 'topo', ar: 'طبوغرافيا DEM', fr: 'Topographie' },
              { id: 'hybrid', ar: 'هجين معالم', fr: 'Hybride' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onBaseLayerChange(item.id)}
              aria-pressed={baseLayer === item.id}
              className={`px-2 py-1.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                baseLayer === item.id
                  ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {lang === 'ar' ? item.ar : item.fr}
            </button>
          ))}
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <label htmlFor="opacity-slider" className="text-slate-300">
              {t.opacityLabel}
            </label>
            <span dir="ltr" className="font-mono text-cyan-300 tabular-nums">
              {overlayOpacity} %
            </span>
          </div>
          <input
            id="opacity-slider"
            type="range"
            min={0}
            max={100}
            step={5}
            value={overlayOpacity}
            onChange={(e) => onOverlayOpacityChange(Number(e.target.value))}
            className="w-full h-1.5 bg-slate-800 rounded-lg cursor-pointer"
          />
        </div>
      </div>

      {/* Primary CTA */}
      <div className="p-4 mt-auto bg-[#070A10] sticky bottom-0 border-t border-[#1A2333]">
        <button
          type="button"
          data-testid="analyze-btn"
          onClick={onAnalyze}
          disabled={isAnalyzing || !bboxValidation.valid}
          className="w-full py-2.5 px-4 rounded-sm bg-[#D4A43A] hover:bg-[#E1B44D] disabled:bg-[#131A26] disabled:text-slate-500 text-[#05070B] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap tracking-wide focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0CC73]"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              <span>{t.analyzingButton}</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
              <span>{t.analyzeButton}</span>
            </>
          )}
        </button>
        <p className="mt-2 text-[11px] text-slate-400 flex items-center justify-center gap-1.5 text-center">
          <Crosshair className="w-3 h-3 text-[#D4A43A] shrink-0" aria-hidden="true" />
          <span>
            {lang === 'ar'
              ? `${enabledSatellites.length} أقمار · S2 · PALSAR-2 · S1 · Landsat-9 · DEM`
              : `${enabledSatellites.length} satellites · S2 · PALSAR-2 · S1 · Landsat-9 · DEM`}
          </span>
        </p>
      </div>
    </aside>
  );
};

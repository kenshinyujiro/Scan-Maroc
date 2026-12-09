import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Box,
  Compass,
  ExternalLink,
  Globe2,
  Library,
  Loader2,
  MapPin,
  Radar,
  Search,
  Sparkles,
} from 'lucide-react';
import { openSourceArchiveApi } from '../services/apiClient';
import type { MoroccoCandidateZone } from '../types/document';
import type { Language } from '../types/geospatial';
import type {
  OpenSourceArchiveSearchResult,
  OpenSourceLocatedPlace,
} from '../types/openSourceArchive';

interface OpenSourceArchivesPanelProps {
  lang: Language;
  initialQuery?: string;
  initialRegionHint?: string;
  onViewCandidateOnMap: (candidate: MoroccoCandidateZone, triggerScan: boolean) => void;
  onInspectPlace1m?: (lat: number, lon: number, label: string) => void;
}

const ARCHIVE_EXAMPLES: Array<{
  id: string;
  labelAr: string;
  labelFr: string;
  query: string;
  regionHint: string;
  era: string;
}> = [
  {
    id: 'aghmat',
    labelAr: 'تقييدة أغمات · عين وواد أوريكة',
    labelFr: 'Taqyid Aghmat · Source & Oued Ourika',
    query: 'تقييدة قديمة تذكر قصبة أغمات وعين مائية قديمة شرق واد أوريكة قرب أسوار المدينة المرابطية',
    regionHint: 'حوز مراكش',
    era: 'المرابطون / الموحدون',
  },
  {
    id: 'doukkala',
    labelAr: 'أرشيف دكالة · قصبة ومطامير قديمة',
    labelFr: 'Archive Doukkala · Kasbah & Matmouras',
    query: 'وثيقة قديمة في قبيلة دكالة تذكر بئر قديم ومطامير حجرية قرب أزمور ومازغان',
    regionHint: 'دكالة / الجديدة',
    era: 'السعديون / القرن 17-19',
  },
  {
    id: 'sijilmassa',
    labelAr: 'تقييدة سجلماسة · قصر ووادي زيز',
    labelFr: 'Taqyid Sijilmassa · Ksar & Oued Ziz',
    query: 'تقييدة من أرشيف تافيلالت تذكر أطلال سجلماسة وقنوات الخطارات قرب وادي زيز والريصاني',
    regionHint: 'تافيلالت / الريصاني',
    era: 'العصر الوسيط',
  },
];

function toCandidateZone(place: OpenSourceLocatedPlace): MoroccoCandidateZone {
  return {
    id: place.id,
    rank: place.rank,
    name_fr: place.name_fr,
    name_ar: place.name_ar,
    region_fr: place.region_fr,
    region_ar: place.region_ar,
    lat: place.lat,
    lon: place.lon,
    suggested_radius_m: place.suggested_radius_m,
    relevance_pct: place.confidence_pct,
    source_kind: place.source_providers.includes('osm_nominatim')
      ? 'nominatim_verified'
      : 'text_inferred_approx',
    matched_clues_fr: place.matched_clues_fr,
    matched_clues_ar: place.matched_clues_ar,
    reasoning_fr: place.reasoning_fr,
    reasoning_ar: place.reasoning_ar,
  };
}

export const OpenSourceArchivesPanel: React.FC<OpenSourceArchivesPanelProps> = ({
  lang,
  initialQuery = '',
  initialRegionHint = '',
  onViewCandidateOnMap,
  onInspectPlace1m,
}) => {
  const isAr = lang === 'ar';
  const [query, setQuery] = useState(initialQuery);
  const [regionHint, setRegionHint] = useState(initialRegionHint);
  const [historicalEra, setHistoricalEra] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<OpenSourceArchiveSearchResult | null>(null);

  useEffect(() => {
    if (initialQuery && !query) {
      setQuery(initialQuery);
    }
  }, [initialQuery, query]);

  useEffect(() => {
    if (initialRegionHint && !regionHint) {
      setRegionHint(initialRegionHint);
    }
  }, [initialRegionHint, regionHint]);

  const executeSearch = async (
    qOverride?: string,
    regionOverride?: string,
    eraOverride?: string,
  ) => {
    const activeQ = (qOverride ?? query).trim();
    if (activeQ.length < 3) {
      setErrorMsg(
        isAr
          ? 'أدخل معلومة أو اسماً من التقييدة أو الوثيقة القديمة للبحث في الأرشيفات المفتوحة.'
          : 'Saisissez une information ou un extrait du taqyid (au moins 3 caractères).',
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await openSourceArchiveApi.search({
        query: activeQ,
        regionHint: (regionOverride ?? regionHint).trim() || undefined,
        historicalEra: (eraOverride ?? historicalEra).trim() || undefined,
        uiLang: lang,
      });
      setResult(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذّر الاتصال بمحرك الأرشيفات المفتوحة.'
            : 'Erreur lors de la recherche dans les archives open-source.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="opensource-archives-panel"
      className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden bg-[#05070B]"
    >
      {/* Left Query & Archive Filters Panel */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void executeSearch();
        }}
        className="w-full lg:w-[430px] shrink-0 bg-[#0A0E15] border-b lg:border-b-0 lg:border-e border-[#1A2333] p-4 sm:p-5 overflow-y-auto space-y-4"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-cyan-300">
            <Library className="w-4 h-4 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold tracking-wide text-slate-100">
              {isAr
                ? 'الوضع المفتوح المصدر · البحث التلقائي في التقييدات والأرشيفات القديمة'
                : 'Mode Open-Source · Auto-Localisation Taqyids & Archives Anciennes'}
            </h2>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            {isAr
              ? 'أدخل أي معلومة من تقييدة أو وثيقة قديمة (اسم عين، واد، قصبة، قبيلة، زاوية، دوار) ليقوم النظام آلياً بالبحث في الأرشيفات المفتوحة القديمة (Archive.org، ويكيبيديا، ويكيداتا، OpenStreetMap والمخطوطات التاريخية) وتحديد الموقع الجغرافي بالمغرب.'
              : 'Saisissez un indice issu d’un taqyid ou d’un vieux manuscrit (source, oued, kasbah, tribu, zaouïa) : le moteur interroge automatiquement les archives historiques open-source (Internet Archive, Wikipédia, Wikidata, OpenStreetMap & chroniques anciennes) pour localiser le site au Maroc.'}
          </p>
        </div>

        {/* Quick Examples */}
        <div className="space-y-1.5">
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
            {isAr ? 'أمثلة سريعة للاختبار' : 'Exemples rapides de recherche'}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ARCHIVE_EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                type="button"
                data-testid={`opensource-example-${ex.id}`}
                onClick={() => {
                  setQuery(ex.query);
                  setRegionHint(ex.regionHint);
                  setHistoricalEra(ex.era);
                }}
                className="px-2 py-1 text-[11px] bg-[#0D1522] hover:bg-[#152236] border border-[#1E2A3D] hover:border-cyan-500/50 text-cyan-200 rounded-sm cursor-pointer transition-colors"
              >
                {isAr ? ex.labelAr : ex.labelFr}
              </button>
            ))}
          </div>
        </div>

        {/* Main Taqyid / Archive Clue Input */}
        <div className="space-y-1.5">
          <label
            htmlFor="opensource-query-textarea"
            className="block text-[11px] font-medium text-slate-300"
          >
            {isAr
              ? 'معلومة التقييدة أو نص الوثيقة القديمة (بالعربية، الدارجة أو الفرنسية)'
              : 'Information du Taqyid / Document ancien (Arabe, Darija ou Français)'}
          </label>
          <textarea
            id="opensource-query-textarea"
            data-testid="opensource-query-input"
            rows={5}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr
                ? 'مثال: عين قديمة قرب قصبة قبيلة دكالة أو وادي أوريكة بأغمات، ثلاثون خطوة شرق البئر...'
                : 'Ex : Kasbah ancienne près de l’oued Ourika à Aghmat, source d’eau et ruines de tribu...'
            }
            className="w-full bg-[#05070B] border border-[#223047] rounded-sm px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus-visible:outline-none focus-visible:border-cyan-400 resize-y"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label
              htmlFor="opensource-region-input"
              className="block text-[11px] font-medium text-slate-300"
            >
              {isAr ? 'الجهة / القبيلة (اختياري)' : 'Région / Tribu (optionnel)'}
            </label>
            <input
              id="opensource-region-input"
              type="text"
              value={regionHint}
              onChange={(e) => setRegionHint(e.target.value)}
              placeholder={isAr ? 'مثال: سوس، دكالة، الأطلس' : 'Ex : Souss, Doukkala, Atlas'}
              className="w-full bg-[#05070B] border border-[#223047] rounded-sm px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus-visible:outline-none focus-visible:border-cyan-400"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="opensource-era-input"
              className="block text-[11px] font-medium text-slate-300"
            >
              {isAr ? 'الحقبة التاريخية (اختياري)' : 'Époque estimée (optionnel)'}
            </label>
            <input
              id="opensource-era-input"
              type="text"
              value={historicalEra}
              onChange={(e) => setHistoricalEra(e.target.value)}
              placeholder={isAr ? 'مرابطي، سعدي، استعماري…' : 'Almoravide, Saadien, 19e…'}
              className="w-full bg-[#05070B] border border-[#223047] rounded-sm px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus-visible:outline-none focus-visible:border-cyan-400"
            />
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-2.5 bg-rose-950/60 border border-rose-800/80 rounded-sm text-xs text-rose-200 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="submit"
          data-testid="opensource-search-submit-btn"
          disabled={loading}
          className="w-full py-2.5 px-4 bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 text-[#05070B] font-bold text-xs rounded-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>
                {isAr
                  ? 'جاري البحث التلقائي في الأرشيفات القديمة والخرائط…'
                  : 'Recherche dans les archives anciennes & géolocalisation…'}
              </span>
            </>
          ) : (
            <>
              <Search className="w-4 h-4" />
              <span>
                {isAr
                  ? 'ابحث تلقائياً في الأرشيفات المفتوحة وحدّد الموقع'
                  : 'Localiser dans les Archives Open-Source'}
              </span>
            </>
          )}
        </button>

        {/* Open-Source Sources Legend */}
        <div className="p-3 bg-[#060910] border border-[#1A2333] rounded-sm space-y-1.5 text-[11px] text-slate-400">
          <div className="font-semibold text-slate-200 flex items-center gap-1.5">
            <Globe2 className="w-3.5 h-3.5 text-[#D4A43A]" />
            <span>
              {isAr ? 'مصادر الأرشيف المفتوحة المستعملة آلياً' : 'Sources Open-Source interrogées en direct'}
            </span>
          </div>
          <ul className="space-y-1 list-disc list-inside text-[10.5px]">
            <li>Internet Archive (Archives Marocaines, Hespéris, livres anciens)</li>
            <li>Wikipédia (AR & FR) + Wikidata Patrimoine géolocalisé</li>
            <li>OpenStreetMap Gazetteer Maroc (sources, kasbahs, oueds, douars)</li>
            <li>Recoupement Web & Chroniques anciennes (Al-Bakri, Al-Idrisi, Gallica)</li>
          </ul>
        </div>
      </form>

      {/* Right Results Column */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
        {!result && !loading && (
          <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3">
            <div className="w-12 h-12 rounded-sm bg-[#0B121D] border border-cyan-500/40 flex items-center justify-center">
              <Library className="w-6 h-6 text-cyan-300" />
            </div>
            <h3 className="text-sm font-semibold text-slate-100">
              {isAr
                ? 'محرك البحث المفتوح المصدر في الأرشيفات القديمة والتقييدات'
                : 'Moteur Open-Source · Archives Anciennes & Taqyids'}
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isAr
                ? 'اكتب أي اسم مكان أو قبيلة أو عين أو قصبة من التقييدة على اليمين (أو اختر مثالاً) للبحث التلقائي في الكتب والأرشيفات الرقمية المفتوحة واستخراج الإحداثيات المغربية الدقيقة.'
                : 'Saisissez un indice de taqyid à gauche (ou choisissez un exemple) pour interroger simultanément Internet Archive, Wikipédia, Wikidata, OpenStreetMap et les chroniques historiques du Maroc.'}
            </p>
          </div>
        )}

        {loading && (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-7 h-7 animate-spin text-cyan-400" />
            <div className="text-sm font-medium text-slate-100">
              {isAr
                ? 'جاري تمشيط Archive.org وويكيبيديا وOpenStreetMap والأرشيفات التاريخية…'
                : 'Exploration en direct : Archive.org, Wikipédia, Wikidata, OSM & chroniques…'}
            </div>
          </div>
        )}

        {result && !loading && (
          <>
            {/* Live Provider Telemetry Strip */}
            <div className="flex flex-wrap items-center gap-1.5">
              {result.providers_queried.map((p) => (
                <span
                  key={p.provider}
                  className={`px-2 py-1 text-[10.5px] font-mono rounded-sm border ${
                    p.hits > 0
                      ? 'bg-emerald-950/45 border-emerald-500/45 text-emerald-200'
                      : 'bg-[#0A0E15] border-[#1E2A3D] text-slate-400'
                  }`}
                >
                  {p.label}: <strong>{p.hits}</strong>
                </span>
              ))}
            </div>

            {/* Historical Synthesis Banner */}
            <div
              data-testid="opensource-synthesis-box"
              className="p-3.5 bg-[#0A101B] border border-cyan-500/40 rounded-sm space-y-2"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-200">
                <Sparkles className="w-4 h-4 text-[#F0CC73] shrink-0" />
                <span>
                  {isAr ? 'الخلاصة الأرشيفية والتاريخية' : 'Synthèse Archivistique & Géographique'}
                </span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                {isAr ? result.synthesis_ar : result.synthesis_fr}
              </p>
              {result.extracted_toponyms.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 pt-1">
                  <span className="text-[10px] text-slate-400">
                    {isAr ? 'المعالم المستخرجة:' : 'Toponymes extraits :'}
                  </span>
                  {result.extracted_toponyms.map((top) => (
                    <span
                      key={top}
                      className="px-1.5 py-0.5 text-[10px] bg-[#141108] border border-[#D4A43A]/45 text-[#F0CC73] rounded-[2px]"
                    >
                      {top}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Auto-Located GPS Candidate Zones */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F0CC73] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? `المواقع المحدّدة تلقائياً في المغرب (${result.located_places.length})`
                      : `Sites Localisés Automatiquement au Maroc (${result.located_places.length})`}
                  </span>
                </h3>
              </div>

              {result.located_places.length === 0 ? (
                <div className="p-4 bg-[#0A0E15] border border-[#1E2A3D] rounded-sm text-xs text-slate-400">
                  {isAr
                    ? 'لم يتم العثور على إحداثيات دقيقة لهذا النص؛ أضف اسم إقليم أو قبيلة أو واد مغربي.'
                    : 'Aucune coordonnée précise trouvée pour ce texte ; précisez une province, tribu ou oued marocain.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                  {result.located_places.map((place) => {
                    const cand = toCandidateZone(place);
                    return (
                      <div
                        key={place.id}
                        data-testid={`opensource-place-${place.id}`}
                        className="p-3.5 bg-[#0A0E15] border border-[#1E2A3D] hover:border-[#D4A43A]/55 rounded-sm space-y-2.5 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/50 rounded-[2px]">
                                {place.id}
                              </span>
                              <span className="text-xs font-semibold text-slate-100 truncate">
                                {isAr ? place.name_ar : place.name_fr}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {isAr ? place.region_ar : place.region_fr}
                            </div>
                          </div>
                          <span
                            dir="ltr"
                            className="px-2 py-0.5 text-[11px] font-mono font-bold bg-emerald-950/60 text-emerald-300 border border-emerald-500/45 rounded-[2px] shrink-0"
                          >
                            {place.confidence_pct}%
                          </span>
                        </div>

                        <div
                          dir="ltr"
                          className="text-[11px] font-mono text-cyan-300 bg-[#05070B] border border-[#182232] px-2 py-1 rounded-[2px] flex items-center justify-between gap-2"
                        >
                          <span>
                            {place.lat.toFixed(6)}, {place.lon.toFixed(6)}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            ±{place.suggested_radius_m}m
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          {isAr ? place.reasoning_ar : place.reasoning_fr}
                        </p>

                        {place.historical_variants.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {place.historical_variants.map((v) => (
                              <span
                                key={v}
                                className="px-1.5 py-0.5 text-[10px] bg-[#0D131F] border border-[#1E2A3D] text-slate-300 rounded-[2px]"
                              >
                                {v}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            data-testid={`opensource-view-map-${place.id}`}
                            onClick={() => onViewCandidateOnMap(cand, false)}
                            className="px-2.5 py-1.5 text-[11px] font-medium bg-[#0E1624] hover:bg-[#17243A] text-slate-100 border border-[#243652] rounded-sm flex items-center gap-1 cursor-pointer"
                          >
                            <Compass className="w-3.5 h-3.5 text-[#F0CC73]" />
                            <span>{isAr ? 'عرض على الخريطة' : 'Voir sur Carte'}</span>
                          </button>

                          {onInspectPlace1m && (
                            <button
                              type="button"
                              data-testid={`opensource-inspect-3d-${place.id}`}
                              onClick={() =>
                                onInspectPlace1m(
                                  place.lat,
                                  place.lon,
                                  isAr ? place.name_ar : place.name_fr,
                                )
                              }
                              className="px-2.5 py-1.5 text-[11px] font-medium bg-cyan-950/60 hover:bg-cyan-900/60 text-cyan-200 border border-cyan-500/50 rounded-sm flex items-center gap-1 cursor-pointer"
                            >
                              <Box className="w-3.5 h-3.5" />
                              <span>{isAr ? 'فحص 1م² · 3D/X-Ray' : '1m² · 3D / X-Ray'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onViewCandidateOnMap(cand, true)}
                            className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#D4A43A] hover:bg-[#E1B44D] text-[#05070B] rounded-sm flex items-center gap-1 cursor-pointer"
                          >
                            <Radar className="w-3.5 h-3.5" />
                            <span>{isAr ? 'مسح ساتليت' : 'Scan Satellite'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Real Open-Source Historical Archives & Old Books */}
            <div className="space-y-2.5 pt-2 border-t border-[#1A2333]">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>
                  {isAr
                    ? `الأرشيفات والكتب التاريخية المفتوحة المصدر (${result.archive_records.length})`
                    : `Archives Historiques, Livres Anciens & Sources Open-Source (${result.archive_records.length})`}
                </span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {result.archive_records.map((rec) => (
                  <a
                    key={rec.id}
                    href={rec.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-3 bg-[#090D14] hover:bg-[#0E1522] border border-[#1A2333] hover:border-cyan-500/45 rounded-sm space-y-1 transition-colors group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100 group-hover:text-cyan-200 line-clamp-2">
                        {rec.title}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-cyan-300 shrink-0 mt-0.5" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#F0CC73]">
                      <span>{rec.provider_label}</span>
                      {rec.year && <span className="font-mono text-slate-400">· {rec.year}</span>}
                      {rec.author_or_collection && (
                        <span className="text-slate-400 truncate max-w-[180px]">
                          · {rec.author_or_collection}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-3">
                      {rec.snippet}
                    </p>
                  </a>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

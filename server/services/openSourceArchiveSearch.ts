import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type {
  OpenSourceArchiveItem,
  OpenSourceArchiveProvider,
  OpenSourceArchiveSearchRequest,
  OpenSourceArchiveSearchResult,
  OpenSourceLocatedPlace,
} from '../../src/types/openSourceArchive.ts';
import {
  deduplicateArchiveRecords,
  extractOpenSourceQueries,
  isInsideMoroccoGeo,
  mergeAndRankLocatedPlaces,
} from '../../src/utils/openSourceArchives.ts';

const FETCH_HEADERS = {
  'User-Agent': 'AtlasSatMaroc/3.0 (opensource-historical-archives-morocco)',
  Accept: 'application/json',
};

function stripHtml(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function queryArchiveOrg(query: string): Promise<OpenSourceArchiveItem[]> {
  try {
    const clean = query.replace(/["'()]/g, ' ').trim();
    if (clean.length < 2) return [];
    const q = `(${clean}) AND (Maroc OR Morocco OR Maghreb OR المغرب OR "Archives Marocaines" OR Hesperis)`;
    const url = new URL('https://archive.org/advancedsearch.php');
    url.searchParams.set('q', q);
    url.searchParams.set('fl[]', 'identifier');
    url.searchParams.append('fl[]', 'title');
    url.searchParams.append('fl[]', 'creator');
    url.searchParams.append('fl[]', 'year');
    url.searchParams.append('fl[]', 'description');
    url.searchParams.set('rows', '6');
    url.searchParams.set('page', '1');
    url.searchParams.set('output', 'json');

    const res = await fetch(url.toString(), {
      headers: FETCH_HEADERS,
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      response?: {
        docs?: Array<{
          identifier?: string;
          title?: string | string[];
          creator?: string | string[];
          year?: string | number;
          description?: string | string[];
        }>;
      };
    };
    const docs = data.response?.docs ?? [];
    return docs
      .filter((d) => d.identifier && d.title)
      .map((d, idx) => {
        const title = Array.isArray(d.title) ? d.title[0] : String(d.title);
        const creator = Array.isArray(d.creator) ? d.creator[0] : d.creator ?? null;
        const descRaw = Array.isArray(d.description) ? d.description[0] : d.description ?? '';
        return {
          id: `arc-${idx}-${d.identifier}`,
          provider: 'archive_org' as const,
          provider_label: 'Internet Archive (Livres & Archives Anciennes)',
          title: stripHtml(title).slice(0, 140),
          snippet:
            stripHtml(String(descRaw || '')).slice(0, 240) ||
            'Archive historique numérisée libre d’accès (monographie / chronique du Maroc).',
          url: `https://archive.org/details/${encodeURIComponent(String(d.identifier))}`,
          year: d.year ? String(d.year) : null,
          author_or_collection: creator ? stripHtml(String(creator)).slice(0, 90) : 'Archive.org',
        };
      });
  } catch {
    return [];
  }
}

async function queryWikipedia(
  wikiLang: 'ar' | 'fr',
  query: string,
): Promise<{
  records: OpenSourceArchiveItem[];
  geoPlaces: Array<Omit<OpenSourceLocatedPlace, 'id' | 'rank'>>;
}> {
  const provider: OpenSourceArchiveProvider =
    wikiLang === 'ar' ? 'wikipedia_ar' : 'wikipedia_fr';
  try {
    const searchUrl = new URL(`https://${wikiLang}.wikipedia.org/w/api.php`);
    searchUrl.searchParams.set('action', 'query');
    searchUrl.searchParams.set('generator', 'search');
    searchUrl.searchParams.set('gsrsearch', `${query} ${wikiLang === 'ar' ? 'المغرب' : 'Maroc'}`);
    searchUrl.searchParams.set('gsrlimit', '5');
    searchUrl.searchParams.set('prop', 'coordinates|extracts|info');
    searchUrl.searchParams.set('inprop', 'url');
    searchUrl.searchParams.set('exintro', '1');
    searchUrl.searchParams.set('explaintext', '1');
    searchUrl.searchParams.set('exchars', '240');
    searchUrl.searchParams.set('format', 'json');

    const res = await fetch(searchUrl.toString(), {
      headers: FETCH_HEADERS,
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return { records: [], geoPlaces: [] };

    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid?: number;
            title?: string;
            fullurl?: string;
            extract?: string;
            coordinates?: Array<{ lat: number; lon: number }>;
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages ?? {});
    const records: OpenSourceArchiveItem[] = [];
    const geoPlaces: Array<Omit<OpenSourceLocatedPlace, 'id' | 'rank'>> = [];

    const SPORTS_NOISE_RX = /\b(football|fc|stade|olympique|club sportif|championnat)\b|نادي|ملعب|كرة القدم|الدوري المغربي/i;
    for (const p of pages) {
      if (!p.title) continue;
      if (SPORTS_NOISE_RX.test(`${p.title} ${p.extract || ''}`)) continue;
      const coord = p.coordinates?.[0];
      const hasValidCoord = coord && isInsideMoroccoGeo(coord.lat, coord.lon);
      const url =
        p.fullurl ||
        `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/\s+/g, '_'))}`;
      const snippet = stripHtml(p.extract || '').slice(0, 240);

      records.push({
        id: `wiki-${wikiLang}-${p.pageid ?? p.title}`,
        provider,
        provider_label: wikiLang === 'ar' ? 'ويكيبيديا العربية (موسوعة مفتوحة)' : 'Wikipédia FR (Archive Open-Source)',
        title: p.title,
        snippet: snippet || (wikiLang === 'ar' ? 'مقال تاريخي وجغرافي مفتوح المصدر.' : 'Notice historique et géographique open-source.'),
        url,
        lat: hasValidCoord ? coord.lat : null,
        lon: hasValidCoord ? coord.lon : null,
      });

      if (hasValidCoord) {
        geoPlaces.push({
          name_fr: p.title,
          name_ar: p.title,
          region_fr: 'Maroc (Localisation Wikipédia Open-Source)',
          region_ar: 'المغرب (إحداثيات ويكيبيديا المفتوحة)',
          lat: coord.lat,
          lon: coord.lon,
          suggested_radius_m: 650,
          confidence_pct: 79,
          source_providers: [provider],
          historical_variants: [p.title],
          matched_clues_fr: [p.title],
          matched_clues_ar: [p.title],
          reasoning_fr: snippet || `Article historique géolocalisé sur Wikipédia (${p.title}).`,
          reasoning_ar: snippet || `مقال تاريخي مُحدّد الإحداثيات في ويكيبيديا (${p.title}).`,
          reference_url: url,
        });
      }
    }

    return { records, geoPlaces };
  } catch {
    return { records: [], geoPlaces: [] };
  }
}

async function queryWikidata(query: string): Promise<OpenSourceArchiveItem[]> {
  try {
    const url = new URL('https://www.wikidata.org/w/api.php');
    url.searchParams.set('action', 'wbsearchentities');
    url.searchParams.set('search', query.slice(0, 60));
    url.searchParams.set('language', 'fr');
    url.searchParams.set('uselang', 'fr');
    url.searchParams.set('limit', '4');
    url.searchParams.set('format', 'json');

    const res = await fetch(url.toString(), {
      headers: FETCH_HEADERS,
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      search?: Array<{
        id?: string;
        label?: string;
        description?: string;
        concepturi?: string;
      }>;
    };
    return (data.search ?? [])
      .filter((item) => item.id && item.label)
      .map((item) => ({
        id: `wd-${item.id}`,
        provider: 'wikidata' as const,
        provider_label: 'Wikidata (Base Patrimoine Open-Source)',
        title: `${item.label} (${item.id})`,
        snippet: item.description || 'Entité patrimoniale / toponyme structuré Wikidata.',
        url: item.concepturi || `https://www.wikidata.org/wiki/${item.id}`,
      }));
  } catch {
    return [];
  }
}

async function queryNominatimMorocco(
  queries: string[],
): Promise<{
  records: OpenSourceArchiveItem[];
  places: Array<Omit<OpenSourceLocatedPlace, 'id' | 'rank'>>;
}> {
  const records: OpenSourceArchiveItem[] = [];
  const places: Array<Omit<OpenSourceLocatedPlace, 'id' | 'rank'>> = [];

  for (const q of queries.slice(0, 3)) {
    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('format', 'json');
      url.searchParams.set('q', q);
      url.searchParams.set('countrycodes', 'ma');
      url.searchParams.set('limit', '3');
      url.searchParams.set('accept-language', 'fr,ar');

      const res = await fetch(url.toString(), {
        headers: FETCH_HEADERS,
        signal: AbortSignal.timeout(2500),
      });
      if (!res.ok) continue;
      const rows = (await res.json()) as Array<{
        place_id?: number;
        lat?: string;
        lon?: string;
        display_name?: string;
        type?: string;
      }>;

      for (const row of rows.slice(0, 2)) {
        const lat = Number(row.lat);
        const lon = Number(row.lon);
        if (!isInsideMoroccoGeo(lat, lon)) continue;
        const displayName = row.display_name || q;
        const shortName = displayName.split(',')[0]?.trim() || q;
        const region = displayName.split(',').slice(1, 3).join(', ').trim() || 'Maroc';
        const osmUrl = `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=15/${lat.toFixed(5)}/${lon.toFixed(5)}`;

        records.push({
          id: `osm-${row.place_id ?? `${lat}-${lon}`}`,
          provider: 'osm_nominatim',
          provider_label: 'OpenStreetMap Gazetteer (Maroc)',
          title: shortName,
          snippet: displayName,
          url: osmUrl,
          lat,
          lon,
        });

        places.push({
          name_fr: shortName,
          name_ar: shortName,
          region_fr: region,
          region_ar: region,
          lat,
          lon,
          suggested_radius_m: 500,
          confidence_pct: 82,
          source_providers: ['osm_nominatim'],
          historical_variants: [q],
          matched_clues_fr: [`Correspondance toponymique : ${q}`],
          matched_clues_ar: [`تطابق طوبونيمي مباشر: ${q}`],
          reasoning_fr: `Lieu géolocalisé au Maroc via OpenStreetMap : ${displayName}.`,
          reasoning_ar: `موقع مُحدّد الإحداثيات في المغرب عبر OpenStreetMap: ${displayName}.`,
          reference_url: osmUrl,
        });
      }
    } catch {
      // Ignore individual timeout
    }
  }

  return { records, places };
}

interface GeminiArchiveJsonBlock {
  synthesis_ar?: string;
  synthesis_fr?: string;
  places?: Array<{
    name_fr?: string;
    name_ar?: string;
    region_fr?: string;
    region_ar?: string;
    lat?: number;
    lon?: number;
    suggested_radius_m?: number;
    confidence_pct?: number;
    historical_variants?: string[];
    matched_clues_fr?: string[];
    matched_clues_ar?: string[];
    reasoning_fr?: string;
    reasoning_ar?: string;
  }>;
}

function extractJsonBlock(text: string): GeminiArchiveJsonBlock | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as GeminiArchiveJsonBlock;
  } catch {
    return null;
  }
}

async function queryGeminiGroundedArchives(
  req: OpenSourceArchiveSearchRequest,
  archiveSnippets: OpenSourceArchiveItem[],
): Promise<{
  synthesisAr: string | null;
  synthesisFr: string | null;
  places: Array<Omit<OpenSourceLocatedPlace, 'id' | 'rank'>>;
  webCitations: OpenSourceArchiveItem[];
  live: boolean;
}> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return { synthesisAr: null, synthesisFr: null, places: [], webCitations: [], live: false };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const existingArchiveSummary = archiveSnippets
      .slice(0, 8)
      .map((a) => `- [${a.provider_label}] ${a.title} (${a.year ?? 'n/d'}): ${a.snippet}`)
      .join('\n');

    const prompt = [
      'Tu es un historien-géographe spécialiste du Maroc, de la toponymie maghrébine ancienne, des taqyids (التقييدات والوثائق التاريخية المغربية) et des archives historiques open-source (Archives Marocaines, Hespéris, Gallica BnF, Al-Bakri, Al-Idrisi, Ibn Khaldun, cartes topographiques anciennes).',
      '',
      `Information / Taqyid saisi par le chercheur : """${req.query.trim()}"""`,
      req.regionHint ? `Indice de région : ${req.regionHint.trim()}` : '',
      req.historicalEra ? `Période historique estimée : ${req.historicalEra.trim()}` : '',
      existingArchiveSummary
        ? `\nExtraits déjà trouvés dans Archive.org / Wikipédia / OSM :\n${existingArchiveSummary}`
        : '',
      '',
      'Utilise Google Search pour recouper ce taqyid / cette information avec les archives historiques anciennes du Maroc (toponymes anciens, tribus, sources/aïn, kasbahs, zaouïas, oueds, ruines, orthographes coloniales et arabes).',
      'Retourne UNIQUEMENT un bloc JSON valide (entre ```json et ```) avec la structure exacte :',
      '{',
      '  "synthesis_ar": "خلاصة بحث تاريخي وأرشيفي معمّق بالعربية توضح أصل المكان المذكور في التقييدة والوثائق القديمة التي ذكرته",',
      '  "synthesis_fr": "Synthèse historique et archivistique précise en français expliquant où se situe probablement le lieu décrit dans le taqyid et quelles archives anciennes le mentionnent",',
      '  "places": [',
      '    {',
      '      "name_fr": "Nom historique / actuel en français",',
      '      "name_ar": "الاسم التاريخي / الحالي بالعربية",',
      '      "region_fr": "Région / Province du Maroc",',
      '      "region_ar": "الجهة / الإقليم بالمغرب",',
      '      "lat": 31.4167,',
      '      "lon": -7.7500,',
      '      "suggested_radius_m": 600,',
      '      "confidence_pct": 84,',
      '      "historical_variants": ["variante ancienne 1", "الاسم القديم"],',
      '      "matched_clues_fr": ["indice recoupé 1", "indice recoupé 2"],',
      '      "matched_clues_ar": ["دليل متطابق 1", "دليل متطابق 2"],',
      '      "reasoning_fr": "Explication archivistique et géographique précise",',
      '      "reasoning_ar": "تعليل تاريخي وجغرافي دقيق للموقع"',
      '    }',
      '  ]',
      '}',
      'Règles : propose 2 à 5 lieux candidats réels situés STRICTEMENT au Maroc (lat 21..36, lon -17..-1) avec coordonnées GPS réelles.',
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const parsed = extractJsonBlock(response.text ?? '');
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const webCitations: OpenSourceArchiveItem[] = [];
    for (let i = 0; i < chunks.length; i++) {
      const web = (chunks[i] as { web?: { uri?: string; title?: string } })?.web;
      if (web?.uri) {
        webCitations.push({
          id: `web-${i}`,
          provider: 'web_grounding',
          provider_label: 'Archives Web & Bibliothèques Numériques (Search)',
          title: web.title || web.uri,
          snippet: 'Source historique / géographique open-source recoupée automatiquement.',
          url: web.uri,
        });
      }
    }

    const places: Array<Omit<OpenSourceLocatedPlace, 'id' | 'rank'>> = [];
    for (const p of parsed?.places ?? []) {
      const lat = Number(p.lat);
      const lon = Number(p.lon);
      if (!isInsideMoroccoGeo(lat, lon)) continue;
      places.push({
        name_fr: String(p.name_fr || p.name_ar || 'Site historique'),
        name_ar: String(p.name_ar || p.name_fr || 'موقع تاريخي'),
        region_fr: String(p.region_fr || 'Maroc'),
        region_ar: String(p.region_ar || 'المغرب'),
        lat,
        lon,
        suggested_radius_m: Math.max(200, Math.min(2500, Number(p.suggested_radius_m) || 600)),
        confidence_pct: Math.max(45, Math.min(95, Math.round(Number(p.confidence_pct) || 76))),
        source_providers: ['web_grounding'],
        historical_variants: Array.isArray(p.historical_variants)
          ? p.historical_variants.map(String).slice(0, 5)
          : [],
        matched_clues_fr: Array.isArray(p.matched_clues_fr)
          ? p.matched_clues_fr.map(String).slice(0, 4)
          : [],
        matched_clues_ar: Array.isArray(p.matched_clues_ar)
          ? p.matched_clues_ar.map(String).slice(0, 4)
          : [],
        reasoning_fr: String(p.reasoning_fr || ''),
        reasoning_ar: String(p.reasoning_ar || ''),
        reference_url: webCitations[0]?.url ?? null,
      });
    }

    return {
      synthesisAr: parsed?.synthesis_ar || null,
      synthesisFr: parsed?.synthesis_fr || null,
      places,
      webCitations,
      live: true,
    };
  } catch {
    return { synthesisAr: null, synthesisFr: null, places: [], webCitations: [], live: false };
  }
}

export async function searchOpenSourceTaqyidArchives(
  req: OpenSourceArchiveSearchRequest,
): Promise<OpenSourceArchiveSearchResult> {
  const cleanQuery = req.query.trim();
  const extracted = extractOpenSourceQueries(cleanQuery, req.regionHint || '');

  const primarySearchTerm =
    extracted.toponyms[0] || extracted.keywords.slice(0, 3).join(' ') || cleanQuery.slice(0, 60);

  // Build crisp bilingual terms so French/Latin archives (Archive.org, Wikipedia FR, Wikidata)
  // AND Arabic archives (Wikipedia AR) both receive clean, high-recall toponyms
  const firstBuiltin = extracted.builtinMatches[0];
  const latinToponym = extracted.toponyms.find((t) => /[A-Za-z]/.test(t));
  const arToponym = extracted.toponyms.find((t) => /[\u0600-\u06FF]/.test(t));

  const cleanArTerm =
    firstBuiltin?.nameAr.split('(')[0].replace(/التاريخية|الأثرية|قبائل/g, '').trim() ||
    (arToponym ? arToponym.split(/\s+/).slice(0, 2).join(' ') : primarySearchTerm);

  const cleanLatinTerm =
    firstBuiltin?.nameFr.split('(')[0].split('/')[0].trim() ||
    firstBuiltin?.variants.find((v) => /[A-Za-z]/.test(v)) ||
    latinToponym ||
    primarySearchTerm;

  const nominatimList = Array.from(
    new Set([cleanLatinTerm, ...extracted.nominatimQueries].filter((q) => q.length >= 2)),
  ).slice(0, 4);

  // Stage 1: Query all open-source public historical archives & gazetteers in parallel
  const [arcRes, wikiArRes, wikiFrRes, wdRes, nomRes] = await Promise.allSettled([
    queryArchiveOrg(cleanLatinTerm),
    queryWikipedia('ar', cleanArTerm),
    queryWikipedia('fr', cleanLatinTerm),
    queryWikidata(cleanLatinTerm),
    queryNominatimMorocco(nominatimList),
  ]);

  const archiveItems: OpenSourceArchiveItem[] = [];
  const rawPlaces: Array<Omit<OpenSourceLocatedPlace, 'id' | 'rank'>> = [];

  const arcHits = arcRes.status === 'fulfilled' ? arcRes.value : [];
  archiveItems.push(...arcHits);

  const wikiArHits = wikiArRes.status === 'fulfilled' ? wikiArRes.value : { records: [], geoPlaces: [] };
  archiveItems.push(...wikiArHits.records);
  rawPlaces.push(...wikiArHits.geoPlaces);

  const wikiFrHits = wikiFrRes.status === 'fulfilled' ? wikiFrRes.value : { records: [], geoPlaces: [] };
  archiveItems.push(...wikiFrHits.records);
  rawPlaces.push(...wikiFrHits.geoPlaces);

  const wdHits = wdRes.status === 'fulfilled' ? wdRes.value : [];
  archiveItems.push(...wdHits);

  const nomHits = nomRes.status === 'fulfilled' ? nomRes.value : { records: [], places: [] };
  archiveItems.push(...nomHits.records);
  rawPlaces.push(...nomHits.places);

  // Include matched historical Moroccan gazetteer benchmarks
  for (const m of extracted.builtinMatches) {
    rawPlaces.push({
      name_fr: m.nameFr,
      name_ar: m.nameAr,
      region_fr: m.regionFr,
      region_ar: m.regionAr,
      lat: m.lat,
      lon: m.lon,
      suggested_radius_m: 650,
      confidence_pct: 84,
      source_providers: ['wikidata'],
      historical_variants: m.variants,
      matched_clues_fr: [`Toponyme historique reconnu : ${m.nameFr}`],
      matched_clues_ar: [`تطابق مع معلم تاريخي مغربي معروف: ${m.nameAr}`],
      reasoning_fr: `Site historique marocain attesté dans les chroniques anciennes et archives patrimoniales (${m.variants.join(', ')}).`,
      reasoning_ar: `موقع تاريخي مغربي موثّق في المصادر والكتب الأرشيفية القديمة (${m.variants.join('، ')}).`,
      reference_url: null,
    });
  }

  // Stage 2: Cross-reference & synthesize with live Google Search Grounding (old archives & chronicles)
  const grounded = await queryGeminiGroundedArchives(req, archiveItems);
  archiveItems.push(...grounded.webCitations);
  rawPlaces.push(...grounded.places);

  const dedupedArchives = deduplicateArchiveRecords(archiveItems);
  const locatedPlaces = mergeAndRankLocatedPlaces(rawPlaces);

  const defaultSynthFr =
    locatedPlaces.length > 0
      ? `Recoupement open-source terminé sur ${dedupedArchives.length} archive(s) (Internet Archive, Wikipédia, Wikidata, OpenStreetMap${grounded.live ? ' & Recherche Web' : ''}). ${locatedPlaces.length} zone(s) géographique(s) candidate(s) localisée(s) au Maroc — zone prioritaire : ${locatedPlaces[0].name_fr} (${locatedPlaces[0].lat.toFixed(4)}, ${locatedPlaces[0].lon.toFixed(4)}).`
      : `Recherche open-source exécutée sur les archives anciennes (${dedupedArchives.length} référence(s)). Ajoutez un nom de tribu, d’oued, de source (Aïn) ou de province marocaine pour affiner la géolocalisation GPS.`;

  const defaultSynthAr =
    locatedPlaces.length > 0
      ? `اكتمل التقاطع المفتوح المصدر عبر ${dedupedArchives.length} مرجعاً أرشيفياً (Archive.org، ويكيبيديا، ويكيداتا، OpenStreetMap${grounded.live ? ' والبحث المباشر في الأرشيفات القديمة' : ''}). تم تحديد ${locatedPlaces.length} موقع(مواقع) مرشّحة بالمغرب — أبرزها: ${locatedPlaces[0].name_ar} (${locatedPlaces[0].lat.toFixed(4)}, ${locatedPlaces[0].lon.toFixed(4)}).`
      : `تم فحص الأرشيفات المفتوحة (${dedupedArchives.length} مرجع). أضف اسم قبيلة أو واد أو عين مائية أو إقليم مغربي لتضييق الموقع الجغرافي بدقة أكبر.`;

  return {
    query: cleanQuery,
    extracted_keywords: extracted.keywords,
    extracted_toponyms: extracted.toponyms,
    synthesis_ar: grounded.synthesisAr || defaultSynthAr,
    synthesis_fr: grounded.synthesisFr || defaultSynthFr,
    located_places: locatedPlaces,
    archive_records: dedupedArchives,
    providers_queried: [
      {
        provider: 'archive_org',
        label: 'Internet Archive (Anciens Livres)',
        hits: arcHits.length,
        live: arcRes.status === 'fulfilled',
      },
      {
        provider: 'wikipedia_ar',
        label: 'Wikipedia AR',
        hits: wikiArHits.records.length,
        live: wikiArRes.status === 'fulfilled',
      },
      {
        provider: 'wikipedia_fr',
        label: 'Wikipédia FR',
        hits: wikiFrHits.records.length,
        live: wikiFrRes.status === 'fulfilled',
      },
      {
        provider: 'wikidata',
        label: 'Wikidata Heritage',
        hits: wdHits.length,
        live: wdRes.status === 'fulfilled',
      },
      {
        provider: 'osm_nominatim',
        label: 'OpenStreetMap Maroc',
        hits: nomHits.records.length,
        live: nomRes.status === 'fulfilled',
      },
      {
        provider: 'web_grounding',
        label: 'Archives Web & Chroniques',
        hits: grounded.webCitations.length,
        live: grounded.live,
      },
    ],
    searched_at_iso: new Date().toISOString(),
  };
}

/**
 * Pure utility functions for the Open-Source Historical Archives & Taqyid Auto-Locator.
 * Extracts Moroccan historical toponyms, springs, tribes, kasbahs, zawiyas, and landmarks
 * from Darija / Arabic / French taqyid notes, builds clean queries for open-source archives
 * (Archive.org, Wikipedia AR/FR, Wikidata, OSM Nominatim), and deduplicates GPS candidates.
 */

import type {
  OpenSourceArchiveItem,
  OpenSourceArchiveProvider,
  OpenSourceLocatedPlace,
} from '../types/openSourceArchive.ts';

const MOROCCO_BOUNDS = {
  minLat: 20.5,
  maxLat: 36.2,
  minLon: -17.5,
  maxLon: -0.8,
};

export function isInsideMoroccoGeo(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= MOROCCO_BOUNDS.minLat &&
    lat <= MOROCCO_BOUNDS.maxLat &&
    lon >= MOROCCO_BOUNDS.minLon &&
    lon <= MOROCCO_BOUNDS.maxLon
  );
}

const ARABIC_STOPWORDS = new Set([
  'في',
  'من',
  'إلى',
  'على',
  'عن',
  'مع',
  'عند',
  'قرب',
  'تحت',
  'فوق',
  'وسط',
  'بين',
  'الذي',
  'التي',
  'هذا',
  'هذه',
  'هناك',
  'حيث',
  'كان',
  'كانت',
  'بها',
  'فيه',
  'جهة',
  'ناحية',
  'نحو',
  'شرق',
  'غرب',
  'شمال',
  'جنوب',
  'الشرق',
  'الغرب',
  'الشمال',
  'الجنوب',
  'خطوة',
  'خطوات',
  'ذراع',
  'شبر',
  'قامة',
  'متر',
  'تقييدة',
  'وثيقة',
  'كنز',
  'دفين',
  'مال',
  'علامة',
  'إشارة',
  'قديمة',
  'قديم',
  'كبير',
  'كبيرة',
  'صغير',
  'صغيرة',
]);

const FRENCH_STOPWORDS = new Set([
  'dans',
  'avec',
  'pour',
  'près',
  'pres',
  'sous',
  'vers',
  'chez',
  'entre',
  'cette',
  'cest',
  'une',
  'des',
  'les',
  'aux',
  'du',
  'de',
  'la',
  'le',
  'et',
  'ou',
  'sur',
  'par',
  'pas',
  'nord',
  'sud',
  'est',
  'ouest',
  'ancien',
  'ancienne',
  'vieux',
  'vieille',
  'taqyid',
  'taqyida',
  'document',
  'manuscrit',
  'archive',
  'archives',
  'maroc',
  'morocco',
  'grand',
  'grande',
  'petit',
  'petite',
  'zone',
  'lieu',
  'place',
]);

const HISTORICAL_PREFIX_REGEX_AR =
  /(?:قصبة|زاوية|عين|وادي|واد|جبل|سيدي|مولاي|أولاد|اولاد|آيت|ايت|بني|قبيلة|خربة|دوار|قلعة|حصن|برج|باب|ضريح|مسجد|دار|تيزي|تافوغالت|أغمات|وليلي|سجلماسة|شالة|تارودانت|مكناس|فاس|مراكش|دكالة|الشاوية|عبدة|سوس|درعة|تافيلالت|الريف|الأطلس|الاطلس)\s+[\u0600-\u06FF]{2,22}(?:\s+[\u0600-\u06FF]{2,18})?/g;

const HISTORICAL_PREFIX_REGEX_LATIN =
  /\b(?:Kasbah|Kasba|Qasba|Zaouia|Zawiya|A[iï]n|Oued|Wadi|Jebel|Jbel|Djebel|Sidi|Moulay|Oulad|Ouled|A[iï]t|Beni|Bni|Kherba|Douar|Ksar|Borj|Bab|Tizi|Aghmat|Volubilis|Sijilmassa|Chellah|Taroudant|Doukkala|Chaouia|Abda|Souss|Draa|Tafilalet|Taza|Oujda|Tanger|T[eé]touan|Marrakech|F[eè]s|Mekn[eè]s|Azrou|Khenifra|Ouarzazate|Tiznit|Essaouira|Safi|El Jadida)(?:\s+[A-Za-zÀ-ÿ'-]{2,22}){0,2}/gi;

const KNOWN_MOROCCAN_HISTORICAL_REFS: Array<{
  patterns: RegExp[];
  nameFr: string;
  nameAr: string;
  regionFr: string;
  regionAr: string;
  lat: number;
  lon: number;
  variants: string[];
}> = [
  {
    patterns: [/أغمات|اغمات|aghmat/i],
    nameFr: 'Aghmat (Cité médiévale Almoravide)',
    nameAr: 'أغمات التاريخية (حوز مراكش)',
    regionFr: 'Marrakech-Safi · Vallée de l’Ourika',
    regionAr: 'مراكش-آسفي · وادي أوريكة',
    lat: 31.4167,
    lon: -7.75,
    variants: ['Aghmat Ourika', 'أغمات وريكة', 'Aghmat Aylan'],
  },
  {
    patterns: [/سجلماسة|سجلماسه|sijilmassa|rissani|الريصاني/i],
    nameFr: 'Sijilmassa (Rissani · Tafilalet)',
    nameAr: 'سجلماسة التاريخية (الريصاني · تافيلالت)',
    regionFr: 'Drâa-Tafilalet · Oued Ziz',
    regionAr: 'درعة-تافيلالت · وادي زيز',
    lat: 31.2816,
    lon: -4.2775,
    variants: ['Sijilmasa', 'Tafilalet', 'تافيلالت', 'الريصاني'],
  },
  {
    patterns: [/وليلي|volubilis|واليلي/i],
    nameFr: 'Volubilis / Walili (Cité antique)',
    nameAr: 'وليلي الأثرية (قرب زرهون)',
    regionFr: 'Fès-Meknès · Djebel Zerhoun',
    regionAr: 'فاس-مكناس · جبل زرهون',
    lat: 34.0731,
    lon: -5.5547,
    variants: ['Walili', 'Oualili', 'جبل زرهون'],
  },
  {
    patterns: [/دكالة|دكاله|doukkala|مازغان|mazagan|الجديدة|el\s*jadida/i],
    nameFr: 'Plaine historique des Doukkala (Mazagan / Azemmour)',
    nameAr: 'قبائل دكالة التاريخية (الجديدة / أزمور)',
    regionFr: 'Casablanca-Settat · Doukkala',
    regionAr: 'الدار البيضاء-سطات · دكالة',
    lat: 32.9426,
    lon: -8.4502,
    variants: ['Doukkala', 'Mazagan', 'أزمور', 'سيدي بنور'],
  },
  {
    patterns: [/سوس|تارودانت|taroudant|souss|ايليغ|إيليغ|iligh/i],
    nameFr: 'Souss historique (Taroudant / Iligh)',
    nameAr: 'سوس الأقصى التاريخي (تارودانت / إيليغ)',
    regionFr: 'Souss-Massa',
    regionAr: 'سوس-ماسة',
    lat: 30.4703,
    lon: -8.8769,
    variants: ['Souss El Aqsa', 'Tazeroualt', 'تازروالت', 'إيليغ'],
  },
  {
    patterns: [/تازة|تازه|taza|غياثة|ghiyata/i],
    nameFr: 'Couloir historique de Taza & Ghiyata',
    nameAr: 'ممر تازة التاريخي وقبائل غياثة',
    regionFr: 'Fès-Meknès · Taza',
    regionAr: 'فاس-مكناس · تازة',
    lat: 34.2133,
    lon: -4.0103,
    variants: ['Taza', 'Bab El Qobour', 'تازة العليا'],
  },
  {
    patterns: [/شالة|شاله|chellah|سلا القديمة|sala\s*colonia/i],
    nameFr: 'Chellah / Sala Colonia (Nécropole Mérinide)',
    nameAr: 'شالة الأثرية (الرباط)',
    regionFr: 'Rabat-Salé-Kénitra',
    regionAr: 'الرباط-سلا-القنيطرة',
    lat: 34.0067,
    lon: -6.8206,
    variants: ['Chellah', 'Sala Colonia', 'شالة المرينية'],
  },
  {
    patterns: [/ليكسوس|lixus|العرائش|larache/i],
    nameFr: 'Lixus antique (Oued Loukkos · Larache)',
    nameAr: 'ليكسوس الأثرية (وادي اللوكوس · العرائش)',
    regionFr: 'Tanger-Tétouan-Al Hoceïma',
    regionAr: 'طنجة-تطوان-الحسيمة',
    lat: 35.1997,
    lon: -6.1097,
    variants: ['Lixus', 'Tchemmich', 'تشوميش'],
  },
  {
    patterns: [/تينمل|tinmel|tinmal|نفيس|nfis/i],
    nameFr: 'Tinmel (Berceau Almohade · Oued Nfis)',
    nameAr: 'تينمل التاريخية (وادي نفيس · الأطلس الكبير)',
    regionFr: 'Marrakech-Safi · Haut Atlas',
    regionAr: 'مراكش-آسفي · الأطلس الكبير',
    lat: 30.9858,
    lon: -8.2286,
    variants: ['Tinmal', 'تينمل الموحدية', 'Oued Nfis'],
  },
  {
    patterns: [/تادلة|تادله|tadla|قصبة تادلة|kasba\s*tadla/i],
    nameFr: 'Kasba Tadla (Oum Er-Rbia · Tadla historique)',
    nameAr: 'قصبة تادلة التاريخية (أم الربيع)',
    regionFr: 'Béni Mellal-Khénifra · Tadla',
    regionAr: 'بني ملال-خنيفرة · تادلة',
    lat: 32.5978,
    lon: -6.2683,
    variants: ['Kasba Tadla', 'Tadla', 'قصبة تادلة الإسماعيلية'],
  },
];

export interface ExtractedTaqyidQueries {
  toponyms: string[];
  keywords: string[];
  archiveQueries: string[];
  nominatimQueries: string[];
  builtinMatches: Array<{
    nameFr: string;
    nameAr: string;
    regionFr: string;
    regionAr: string;
    lat: number;
    lon: number;
    variants: string[];
  }>;
}

/**
 * Extracts Moroccan historical toponyms, tribal names, landmarks, and clean search queries
 * from any raw taqyid / archival note in Darija, Arabic, or French.
 */
export function extractOpenSourceQueries(
  rawQuery: string,
  regionHint = '',
): ExtractedTaqyidQueries {
  const combined = `${rawQuery.trim()} ${regionHint.trim()}`.trim();
  const toponymsSet = new Set<string>();
  const keywordsSet = new Set<string>();

  const arMatches = combined.match(HISTORICAL_PREFIX_REGEX_AR) ?? [];
  for (const m of arMatches) {
    const clean = m.trim().replace(/[،,.;:!?()[\]«»"']/g, '').trim();
    if (clean.length >= 4) toponymsSet.add(clean);
  }

  const latinMatches = combined.match(HISTORICAL_PREFIX_REGEX_LATIN) ?? [];
  for (const m of latinMatches) {
    const clean = m.trim().replace(/[،,.;:!?()[\]«»"']/g, '').trim();
    if (clean.length >= 3) toponymsSet.add(clean);
  }

  if (regionHint.trim().length >= 3) {
    toponymsSet.add(regionHint.trim());
  }

  const tokens = combined
    .replace(/[،,.;:!?()[\]«»"'/\\]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3);

  for (const tok of tokens) {
    const lower = tok.toLowerCase();
    if (ARABIC_STOPWORDS.has(tok) || FRENCH_STOPWORDS.has(lower)) continue;
    if (/^\d+$/.test(tok)) continue;
    keywordsSet.add(tok);
    if (keywordsSet.size >= 14) break;
  }

  const builtinMatches = KNOWN_MOROCCAN_HISTORICAL_REFS.filter((ref) =>
    ref.patterns.some((rx) => rx.test(combined)),
  ).map(({ nameFr, nameAr, regionFr, regionAr, lat, lon, variants }) => ({
    nameFr,
    nameAr,
    regionFr,
    regionAr,
    lat,
    lon,
    variants,
  }));

  const toponyms = Array.from(toponymsSet).slice(0, 8);
  const keywords = Array.from(keywordsSet).slice(0, 12);

  // Build targeted Archive.org / Wikipedia / Nominatim query candidates
  const archiveQueries: string[] = [];
  if (toponyms.length > 0) {
    archiveQueries.push(`${toponyms[0]} Maroc`);
    if (toponyms.length > 1) {
      archiveQueries.push(`${toponyms[0]} ${toponyms[1]}`);
    }
  }
  if (keywords.length > 0) {
    archiveQueries.push(`${keywords.slice(0, 4).join(' ')} Maroc`);
  }
  if (archiveQueries.length === 0 && combined.length >= 3) {
    archiveQueries.push(`${combined.slice(0, 60)} Maroc`);
  }

  const nominatimQueries = Array.from(
    new Set([
      ...toponyms,
      ...builtinMatches.map((m) => m.variants[0] || m.nameFr),
      ...(regionHint.trim() ? [regionHint.trim()] : []),
      ...(toponyms.length === 0 && keywords.length > 0 ? [keywords.slice(0, 3).join(' ')] : []),
    ]),
  ).slice(0, 5);

  return {
    toponyms,
    keywords,
    archiveQueries: Array.from(new Set(archiveQueries)).slice(0, 3),
    nominatimQueries,
    builtinMatches,
  };
}

/**
 * Deduplicates and ranks located Moroccan places coming from multiple open-source providers
 * (Nominatim, Wikipedia Geo, Gemini Search Grounding, Builtin Historical Gazetteer).
 */
export function mergeAndRankLocatedPlaces(
  rawPlaces: Array<Omit<OpenSourceLocatedPlace, 'id' | 'rank'>>,
): OpenSourceLocatedPlace[] {
  const merged: Array<Omit<OpenSourceLocatedPlace, 'id' | 'rank'>> = [];

  for (const candidate of rawPlaces) {
    if (!isInsideMoroccoGeo(candidate.lat, candidate.lon)) continue;
    const existing = merged.find(
      (item) =>
        Math.abs(item.lat - candidate.lat) < 0.035 &&
        Math.abs(item.lon - candidate.lon) < 0.035,
    );
    if (existing) {
      existing.confidence_pct = Math.min(
        98,
        Math.max(existing.confidence_pct, candidate.confidence_pct) + 4,
      );
      existing.source_providers = Array.from(
        new Set<OpenSourceArchiveProvider>([
          ...existing.source_providers,
          ...candidate.source_providers,
        ]),
      );
      existing.historical_variants = Array.from(
        new Set([...existing.historical_variants, ...candidate.historical_variants]),
      ).slice(0, 6);
      existing.matched_clues_fr = Array.from(
        new Set([...existing.matched_clues_fr, ...candidate.matched_clues_fr]),
      ).slice(0, 5);
      existing.matched_clues_ar = Array.from(
        new Set([...existing.matched_clues_ar, ...candidate.matched_clues_ar]),
      ).slice(0, 5);
      if (!existing.reference_url && candidate.reference_url) {
        existing.reference_url = candidate.reference_url;
      }
    } else {
      merged.push({ ...candidate });
    }
  }

  merged.sort((a, b) => {
    const provDiff = b.source_providers.length - a.source_providers.length;
    if (Math.abs(b.confidence_pct - a.confidence_pct) >= 6) {
      return b.confidence_pct - a.confidence_pct;
    }
    return provDiff !== 0 ? provDiff : b.confidence_pct - a.confidence_pct;
  });

  return merged.slice(0, 8).map((item, idx) => ({
    ...item,
    id: `OS-${idx + 1}`,
    rank: idx + 1,
    lat: Math.round(item.lat * 1_000_000) / 1_000_000,
    lon: Math.round(item.lon * 1_000_000) / 1_000_000,
  }));
}

/**
 * Deduplicates archive records by normalized URL or title.
 */
export function deduplicateArchiveRecords(
  items: OpenSourceArchiveItem[],
): OpenSourceArchiveItem[] {
  const seen = new Set<string>();
  const out: OpenSourceArchiveItem[] = [];
  for (const item of items) {
    const key = (item.url || item.title).trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out.slice(0, 18);
}

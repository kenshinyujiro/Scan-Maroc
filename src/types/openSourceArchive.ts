export type OpenSourceArchiveProvider =
  | 'archive_org'
  | 'wikipedia_ar'
  | 'wikipedia_fr'
  | 'wikidata'
  | 'osm_nominatim'
  | 'web_grounding';

export interface OpenSourceArchiveSearchRequest {
  query: string;
  regionHint?: string;
  historicalEra?: string;
  uiLang?: 'fr' | 'ar';
}

export interface OpenSourceArchiveItem {
  id: string;
  provider: OpenSourceArchiveProvider;
  provider_label: string;
  title: string;
  snippet: string;
  url: string;
  year?: string | null;
  author_or_collection?: string | null;
  lat?: number | null;
  lon?: number | null;
}

export interface OpenSourceLocatedPlace {
  id: string; // "OS-1", "OS-2", ...
  rank: number;
  name_fr: string;
  name_ar: string;
  region_fr: string;
  region_ar: string;
  lat: number;
  lon: number;
  suggested_radius_m: number;
  confidence_pct: number;
  source_providers: OpenSourceArchiveProvider[];
  historical_variants: string[];
  matched_clues_fr: string[];
  matched_clues_ar: string[];
  reasoning_fr: string;
  reasoning_ar: string;
  reference_url?: string | null;
}

export interface OpenSourceArchiveSearchResult {
  query: string;
  extracted_keywords: string[];
  extracted_toponyms: string[];
  synthesis_ar: string;
  synthesis_fr: string;
  located_places: OpenSourceLocatedPlace[];
  archive_records: OpenSourceArchiveItem[];
  providers_queried: Array<{
    provider: OpenSourceArchiveProvider;
    label: string;
    hits: number;
    live: boolean;
  }>;
  searched_at_iso: string;
}

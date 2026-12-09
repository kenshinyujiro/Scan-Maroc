export type DocumentLanguageOption =
  | 'auto'
  | 'ar'
  | 'darija'
  | 'fr'
  | 'en'
  | 'ber'
  | 'es'
  | 'other';

export interface AnalyzeDocumentRequest {
  title?: string;
  text?: string;
  language?: DocumentLanguageOption;
  regionHint?: string;
  imageBase64?: string;
  imageMimeType?: string;
  uiLang?: 'fr' | 'ar';
}

export interface DocumentLandmark {
  term_original: string;
  category_fr: string;
  category_ar: string;
  details_fr: string;
  details_ar: string;
  normalized_query: string;
}

export interface DocumentDirectionMeasurement {
  expression_original: string;
  direction_fr: string;
  direction_ar: string;
  historical_unit: string;
  numeric_value: number | null;
  estimated_meters_min: number | null;
  estimated_meters_max: number | null;
  conversion_note_fr: string;
  conversion_note_ar: string;
}

export interface DocumentClueSymbol {
  symbol_or_clue: string;
  type_fr: string;
  type_ar: string;
  significance_fr: string;
  significance_ar: string;
}

export interface MoroccoCandidateZone {
  id: string; // "DOC-1", "DOC-2", ...
  rank: number;
  name_fr: string;
  name_ar: string;
  region_fr: string;
  region_ar: string;
  lat: number;
  lon: number;
  suggested_radius_m: number;
  relevance_pct: number;
  source_kind: 'nominatim_verified' | 'text_inferred_approx';
  matched_clues_fr: string[];
  matched_clues_ar: string[];
  reasoning_fr: string;
  reasoning_ar: string;
  geocoded_display_name?: string;
}

export interface DocumentAnalysisResult {
  title: string;
  detected_language_fr: string;
  detected_language_ar: string;
  extracted_transcription: string;
  translation_ar: string;
  translation_fr: string;
  landmarks: DocumentLandmark[];
  directions_and_measurements: DocumentDirectionMeasurement[];
  clues_and_symbols: DocumentClueSymbol[];
  summary_ar: string;
  summary_fr: string;
  candidates: MoroccoCandidateZone[];
  disclaimer_fr: string;
  disclaimer_ar: string;
  aws_analyser?: import('./geospatial').AwsAnalyserTelemetry;
}

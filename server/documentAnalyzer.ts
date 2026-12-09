import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AnalyzeDocumentRequest,
  DocumentAnalysisResult,
  MoroccoCandidateZone,
} from '../src/types/document.ts';
import {
  deduplicateMoroccoCandidates,
  estimateHistoricalUnitMeters,
  isInsideMoroccoBounds,
} from '../src/utils/documentAnalysis.ts';

interface GeminiDocumentExtraction {
  detected_language_fr: string;
  detected_language_ar: string;
  extracted_transcription: string;
  translation_ar: string;
  translation_fr: string;
  landmarks: Array<{
    term_original: string;
    category_fr: string;
    category_ar: string;
    details_fr: string;
    details_ar: string;
    normalized_query: string;
  }>;
  directions_and_measurements: Array<{
    expression_original: string;
    direction_fr: string;
    direction_ar: string;
    historical_unit: string;
    numeric_value: number;
    estimated_meters_min: number;
    estimated_meters_max: number;
    conversion_note_fr: string;
    conversion_note_ar: string;
  }>;
  clues_and_symbols: Array<{
    symbol_or_clue: string;
    type_fr: string;
    type_ar: string;
    significance_fr: string;
    significance_ar: string;
  }>;
  summary_ar: string;
  summary_fr: string;
  candidate_queries: Array<{
    name_fr: string;
    name_ar: string;
    region_fr: string;
    region_ar: string;
    geocode_query: string;
    approx_lat: number;
    approx_lon: number;
    suggested_radius_m: number;
    relevance_pct: number;
    matched_clues_fr: string[];
    matched_clues_ar: string[];
    reasoning_fr: string;
    reasoning_ar: string;
  }>;
}

const nominatimCache = new Map<
  string,
  { ts: number; hit: { lat: number; lon: number; display_name: string } | null }
>();

async function geocodeMoroccoQuery(
  query: string,
): Promise<{ lat: number; lon: number; display_name: string } | null> {
  const clean = query.trim();
  if (clean.length < 2) return null;

  const key = clean.toLowerCase();
  const cached = nominatimCache.get(key);
  if (cached && Date.now() - cached.ts < 15 * 60 * 1000) {
    return cached.hit;
  }

  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('format', 'json');
    url.searchParams.set('q', clean);
    url.searchParams.set('countrycodes', 'ma');
    url.searchParams.set('limit', '3');
    url.searchParams.set('accept-language', 'fr,ar');

    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'AtlasSatMaroc/2.0 (morocco-document-research)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(1600),
    });

    if (!res.ok) {
      return null;
    }

    const items = (await res.json()) as Array<{
      lat: string;
      lon: string;
      display_name: string;
    }>;

    for (const item of items) {
      const lat = Number.parseFloat(item.lat);
      const lon = Number.parseFloat(item.lon);
      if (isInsideMoroccoBounds(lat, lon)) {
        const hit = {
          lat: Math.round(lat * 1000000) / 1000000,
          lon: Math.round(lon * 1000000) / 1000000,
          display_name: item.display_name,
        };
        nominatimCache.set(key, { ts: Date.now(), hit });
        return hit;
      }
    }

    nominatimCache.set(key, { ts: Date.now(), hit: null });
    return null;
  } catch {
    return null;
  }
}

const EXTRACTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    detected_language_fr: { type: Type.STRING },
    detected_language_ar: { type: Type.STRING },
    extracted_transcription: { type: Type.STRING },
    translation_ar: { type: Type.STRING },
    translation_fr: { type: Type.STRING },
    landmarks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term_original: { type: Type.STRING },
          category_fr: { type: Type.STRING },
          category_ar: { type: Type.STRING },
          details_fr: { type: Type.STRING },
          details_ar: { type: Type.STRING },
          normalized_query: { type: Type.STRING },
        },
        required: [
          'term_original',
          'category_fr',
          'category_ar',
          'details_fr',
          'details_ar',
          'normalized_query',
        ],
      },
    },
    directions_and_measurements: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          expression_original: { type: Type.STRING },
          direction_fr: { type: Type.STRING },
          direction_ar: { type: Type.STRING },
          historical_unit: { type: Type.STRING },
          numeric_value: { type: Type.NUMBER },
          estimated_meters_min: { type: Type.NUMBER },
          estimated_meters_max: { type: Type.NUMBER },
          conversion_note_fr: { type: Type.STRING },
          conversion_note_ar: { type: Type.STRING },
        },
        required: [
          'expression_original',
          'direction_fr',
          'direction_ar',
          'historical_unit',
          'numeric_value',
          'estimated_meters_min',
          'estimated_meters_max',
          'conversion_note_fr',
          'conversion_note_ar',
        ],
      },
    },
    clues_and_symbols: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          symbol_or_clue: { type: Type.STRING },
          type_fr: { type: Type.STRING },
          type_ar: { type: Type.STRING },
          significance_fr: { type: Type.STRING },
          significance_ar: { type: Type.STRING },
        },
        required: [
          'symbol_or_clue',
          'type_fr',
          'type_ar',
          'significance_fr',
          'significance_ar',
        ],
      },
    },
    summary_ar: { type: Type.STRING },
    summary_fr: { type: Type.STRING },
    candidate_queries: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name_fr: { type: Type.STRING },
          name_ar: { type: Type.STRING },
          region_fr: { type: Type.STRING },
          region_ar: { type: Type.STRING },
          geocode_query: { type: Type.STRING },
          approx_lat: { type: Type.NUMBER },
          approx_lon: { type: Type.NUMBER },
          suggested_radius_m: { type: Type.NUMBER },
          relevance_pct: { type: Type.NUMBER },
          matched_clues_fr: { type: Type.ARRAY, items: { type: Type.STRING } },
          matched_clues_ar: { type: Type.ARRAY, items: { type: Type.STRING } },
          reasoning_fr: { type: Type.STRING },
          reasoning_ar: { type: Type.STRING },
        },
        required: [
          'name_fr',
          'name_ar',
          'region_fr',
          'region_ar',
          'geocode_query',
          'approx_lat',
          'approx_lon',
          'suggested_radius_m',
          'relevance_pct',
          'matched_clues_fr',
          'matched_clues_ar',
          'reasoning_fr',
          'reasoning_ar',
        ],
      },
    },
  },
  required: [
    'detected_language_fr',
    'detected_language_ar',
    'extracted_transcription',
    'translation_ar',
    'translation_fr',
    'landmarks',
    'directions_and_measurements',
    'clues_and_symbols',
    'summary_ar',
    'summary_fr',
    'candidate_queries',
  ],
};

export async function analyzeDocumentWithGemini(
  payload: AnalyzeDocumentRequest,
): Promise<DocumentAnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'Clé GEMINI_API_KEY manquante pour l’analyse documentaire multilingue.',
    );
    (err as Error & { statusCode?: number }).statusCode = 500;
    throw err;
  }

  const rawText = (payload.text || '').trim();
  const hasImage = Boolean(payload.imageBase64 && payload.imageMimeType);

  if (rawText.length < 5 && !hasImage) {
    const err = new Error(
      'Veuillez saisir un texte (minimum 5 caractères) ou charger une image/document lisible.',
    );
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const systemInstruction = `You are a scholarly Moroccan historical manuscript, toponymy, and terrain-note (taqyid) philologist and geospatial analyst.
Analyze pasted texts, oral transcriptions, historical notes ("taqyid"), or document images in ANY language (Classical Arabic, Moroccan Darija, Arabizi, French, English, Amazigh/Tamazight, Spanish, etc.).

Rules:
1. Never claim certainty or guaranteed treasure location. Frame every spatial deduction strictly as an analytical research lead requiring archaeological/geophysical ground verification.
2. Provide BOTH complete, faithful Arabic translation ("translation_ar") and complete French translation ("translation_fr") regardless of source language.
3. Extract:
   - Landmarks & terrain clues ("landmarks"): mountains, valleys, wadis, springs, wells, rocks, passes, ruins, caravan routes, old trees, ribats, zawiyas. Include "normalized_query" suitable for OpenStreetMap Morocco search.
   - Directions, bearings & historical units ("directions_and_measurements"): convert steps/خطوات (~0.75m), cubits/أذرع (~0.50m), fathoms/باعات/قامات (~1.75m), leagues/فراسخ (~5500m), qibla in Morocco (~92°-98° ESE), sunrise/sunset, etc. Use numeric_value=-1 and estimated_meters_min=0/max=0 if no numeric distance is present.
   - Clues & symbols ("clues_and_symbols"): inscriptions, carved stones, depressions, slabs, ash/mortar clues — strictly presented as textual analysis.
   - Morocco candidate zones ("candidate_queries"): Propose 2 to 6 plausible locations strictly inside Morocco (lat 20.8 to 35.9, lon -17.1 to -1.0) matching the toponyms, tribal/regional names, mountain/wadi clues, and optional region hint. Use real Moroccan place names in "geocode_query" (e.g., "Aghmat, Maroc" or "Wadi Ourika, Maroc") so Nominatim can verify coordinates.`;

  const languageNote =
    payload.language && payload.language !== 'auto'
      ? `Declared source language: ${payload.language}`
      : 'Source language: Auto-detect';
  const regionNote = payload.regionHint?.trim()
    ? `User Morocco region hint: ${payload.regionHint.trim()}`
    : 'User Morocco region hint: None provided';
  const titleNote = payload.title?.trim()
    ? `Document title: ${payload.title.trim()}`
    : 'Document title: Untitled note';

  const promptText = `${titleNote}
${languageNote}
${regionNote}

${rawText ? `Source text / excerpt:\n"""\n${rawText}\n"""` : 'Transcribe and analyze the attached document/manuscript image.'}`;

  const contents = hasImage
    ? {
        parts: [
          {
            inlineData: {
              mimeType: payload.imageMimeType!,
              data: payload.imageBase64!,
            },
          },
          { text: promptText },
        ],
      }
    : promptText;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: EXTRACTION_SCHEMA,
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.LOW,
      },
    },
  });

  const jsonText = (response.text ?? '').trim();
  if (!jsonText) {
    throw new Error('Réponse vide du moteur d’analyse textuelle.');
  }

  let parsed: GeminiDocumentExtraction;
  try {
    parsed = JSON.parse(jsonText) as GeminiDocumentExtraction;
  } catch {
    throw new Error('Le format JSON retourné par l’analyse textuelle est invalide.');
  }

  // Refine measurements using deterministic historical unit estimator when useful
  const refinedMeasurements = (parsed.directions_and_measurements || []).map((m) => {
    const numVal = m.numeric_value > 0 ? m.numeric_value : null;
    const est = estimateHistoricalUnitMeters(
      `${m.expression_original} ${m.historical_unit}`,
      numVal,
    );
    return {
      expression_original: m.expression_original,
      direction_fr: m.direction_fr,
      direction_ar: m.direction_ar,
      historical_unit: m.historical_unit || (est ? est.unitFr : '—'),
      numeric_value: numVal,
      estimated_meters_min:
        m.estimated_meters_min > 0
          ? m.estimated_meters_min
          : est?.minMeters ?? null,
      estimated_meters_max:
        m.estimated_meters_max > 0
          ? m.estimated_meters_max
          : est?.maxMeters ?? null,
      conversion_note_fr: m.conversion_note_fr,
      conversion_note_ar: m.conversion_note_ar,
    };
  });

  // Verify top-5 candidate queries against OpenStreetMap Nominatim (Morocco only) in parallel with crisp 1.6s timeout
  const rawCandidates = (parsed.candidate_queries || []).slice(0, 5);
  const geocodedCandidates: MoroccoCandidateZone[] = await Promise.all(
    rawCandidates.map(async (cand, idx) => {
      const primaryQuery =
        cand.geocode_query?.trim() || `${cand.name_fr}, Maroc`;
      const geoHit = await geocodeMoroccoQuery(primaryQuery);

      const fallbackInside = isInsideMoroccoBounds(cand.approx_lat, cand.approx_lon);
      const lat = geoHit
        ? geoHit.lat
        : fallbackInside
          ? Math.round(cand.approx_lat * 1000000) / 1000000
          : 31.7917;
      const lon = geoHit
        ? geoHit.lon
        : fallbackInside
          ? Math.round(cand.approx_lon * 1000000) / 1000000
          : -7.0926;

      return {
        id: `DOC-${idx + 1}`,
        rank: idx + 1,
        name_fr: cand.name_fr,
        name_ar: cand.name_ar,
        region_fr: cand.region_fr,
        region_ar: cand.region_ar,
        lat,
        lon,
        suggested_radius_m: Math.max(
          200,
          Math.min(2000, Math.round(cand.suggested_radius_m || 500)),
        ),
        relevance_pct: Math.max(
          15,
          Math.min(95, Math.round(cand.relevance_pct || 60)),
        ),
        source_kind: geoHit ? 'nominatim_verified' : 'text_inferred_approx',
        matched_clues_fr: cand.matched_clues_fr || [],
        matched_clues_ar: cand.matched_clues_ar || [],
        reasoning_fr: cand.reasoning_fr,
        reasoning_ar: cand.reasoning_ar,
        geocoded_display_name: geoHit?.display_name,
      };
    }),
  );

  // If no candidate returned, fallback to regionHint Nominatim search
  if (geocodedCandidates.length === 0 && payload.regionHint?.trim()) {
    const hintHit = await geocodeMoroccoQuery(`${payload.regionHint.trim()}, Maroc`);
    if (hintHit) {
      geocodedCandidates.push({
        id: 'DOC-1',
        rank: 1,
        name_fr: payload.regionHint.trim(),
        name_ar: payload.regionHint.trim(),
        region_fr: payload.regionHint.trim(),
        region_ar: payload.regionHint.trim(),
        lat: hintHit.lat,
        lon: hintHit.lon,
        suggested_radius_m: 1000,
        relevance_pct: 55,
        source_kind: 'nominatim_verified',
        matched_clues_fr: [payload.regionHint.trim()],
        matched_clues_ar: [payload.regionHint.trim()],
        reasoning_fr: 'Correspondance géographique basée sur l’indice régional fourni.',
        reasoning_ar: 'مطابقة جغرافية مبنية على مؤشر المنطقة المحدد.',
        geocoded_display_name: hintHit.display_name,
      });
    }
  }

  const finalCandidates = deduplicateMoroccoCandidates(geocodedCandidates);

  return {
    title:
      payload.title?.trim() ||
      (payload.uiLang === 'ar' ? 'تحليل وثيقة / تقييد' : 'Analyse de document / taqyid'),
    detected_language_fr: parsed.detected_language_fr || 'Langue détectée',
    detected_language_ar: parsed.detected_language_ar || 'اللغة المكتشفة',
    extracted_transcription: parsed.extracted_transcription || rawText,
    translation_ar: parsed.translation_ar || '',
    translation_fr: parsed.translation_fr || '',
    landmarks: parsed.landmarks || [],
    directions_and_measurements: refinedMeasurements,
    clues_and_symbols: parsed.clues_and_symbols || [],
    summary_ar: parsed.summary_ar || '',
    summary_fr: parsed.summary_fr || '',
    candidates: finalCandidates,
    disclaimer_fr:
      'Avertissement de recherche : Les repères extraits et coordonnées approximatives au Maroc constituent des pistes d’interprétation textuelle pour l’étude et la télédétection multi-capteurs ; ils ne garantissent aucune localisation physique sans prospection autorisée sur le terrain.',
    disclaimer_ar:
      'تنبيه بحثي: المعالم المستخلصة والإحداثيات التقريبية داخل المغرب تمثل مؤشرات تحليلية نصية أولية للدراسة والمسح الفضائي، ولا تُعد إثباتاً مؤكداً لموقع ميداني دون تحقق علمي وقانوني على أرض الواقع.',
  };
}

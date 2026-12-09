import type { BBox } from '../types/geospatial.ts';
import type { MoroccoCandidateZone } from '../types/document.ts';
import { metersToBbox } from './geo.ts';

/** Rough bounding limits covering Morocco */
export const MOROCCO_BOUNDS = {
  minLat: 20.7,
  maxLat: 36.1,
  minLon: -17.3,
  maxLon: -0.9,
} as const;

export function isInsideMoroccoBounds(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= MOROCCO_BOUNDS.minLat &&
    lat <= MOROCCO_BOUNDS.maxLat &&
    lon >= MOROCCO_BOUNDS.minLon &&
    lon <= MOROCCO_BOUNDS.maxLon
  );
}

export interface HistoricalUnitRange {
  unitFr: string;
  unitAr: string;
  minMetersPerUnit: number;
  maxMetersPerUnit: number;
}

const HISTORICAL_UNIT_TABLE: Array<{
  patterns: RegExp[];
  unitFr: string;
  unitAr: string;
  minM: number;
  maxM: number;
}> = [
  {
    patterns: [/خطوة/i, /خطوات/i, /khatwa/i, /\bpas\b/i, /\bpaces?\b/i, /\bsteps?\b/i],
    unitFr: 'Pas (Khatwa)',
    unitAr: 'خطوة',
    minM: 0.7,
    maxM: 0.85,
  },
  {
    patterns: [/ذراع/i, /أذرع/i, /ذراعا/i, /coud[eé]e/i, /cubit/i, /draa/i],
    unitFr: 'Coudée (Dhirâa)',
    unitAr: 'ذراع',
    minM: 0.46,
    maxM: 0.56,
  },
  {
    patterns: [/باع/i, /باعات/i, /قامة/i, /قامات/i, /brasse/i, /fathom/i, /qama/i],
    unitFr: 'Brasse / Qâma (Bâa)',
    unitAr: 'باع / قامة',
    minM: 1.65,
    maxM: 1.9,
  },
  {
    patterns: [/شبر/i, /أشبار/i, /empan/i, /handspan/i, /chber/i],
    unitFr: 'Empan (Chber)',
    unitAr: 'شبر',
    minM: 0.2,
    maxM: 0.25,
  },
  {
    patterns: [/فرسخ/i, /فراسخ/i, /farsakh/i, /lieue/i, /league/i],
    unitFr: 'Lieue (Farsakh)',
    unitAr: 'فرسخ',
    minM: 5000,
    maxM: 6000,
  },
  {
    patterns: [/ميل/i, /أميال/i, /\bmile/i, /\bmille/i],
    unitFr: 'Mille historique',
    unitAr: 'ميل',
    minM: 1600,
    maxM: 2000,
  },
];

export function estimateHistoricalUnitMeters(
  unitOrExpression: string,
  numericValue: number | null,
): {
  minMeters: number | null;
  maxMeters: number | null;
  unitFr: string;
  unitAr: string;
} | null {
  const clean = unitOrExpression.trim();
  if (!clean) return null;

  for (const entry of HISTORICAL_UNIT_TABLE) {
    if (entry.patterns.some((re) => re.test(clean))) {
      if (numericValue !== null && Number.isFinite(numericValue) && numericValue > 0) {
        return {
          minMeters: Math.round(numericValue * entry.minM * 10) / 10,
          maxMeters: Math.round(numericValue * entry.maxM * 10) / 10,
          unitFr: entry.unitFr,
          unitAr: entry.unitAr,
        };
      }
      return {
        minMeters: null,
        maxMeters: null,
        unitFr: entry.unitFr,
        unitAr: entry.unitAr,
      };
    }
  }
  return null;
}

export function buildCandidateSearchBbox(candidate: MoroccoCandidateZone): BBox {
  const radius = Math.max(125, Math.min(2500, candidate.suggested_radius_m || 400));
  const sideM = Math.round(radius * 2);
  return metersToBbox(candidate.lat, candidate.lon, sideM, sideM);
}

export function deduplicateMoroccoCandidates(
  candidates: MoroccoCandidateZone[],
  minSeparationDeg = 0.015,
): MoroccoCandidateZone[] {
  const kept: MoroccoCandidateZone[] = [];
  const sorted = [...candidates]
    .filter((c) => isInsideMoroccoBounds(c.lat, c.lon))
    .sort((a, b) => {
      if (a.source_kind !== b.source_kind) {
        return a.source_kind === 'nominatim_verified' ? -1 : 1;
      }
      return b.relevance_pct - a.relevance_pct;
    });

  for (const cand of sorted) {
    const duplicate = kept.some(
      (existing) =>
        Math.abs(existing.lat - cand.lat) < minSeparationDeg &&
        Math.abs(existing.lon - cand.lon) < minSeparationDeg,
    );
    if (!duplicate) {
      kept.push(cand);
    }
    if (kept.length >= 8) break;
  }

  return kept.map((c, idx) => ({
    ...c,
    id: `DOC-${idx + 1}`,
    rank: idx + 1,
  }));
}

export interface DocumentSamplePreset {
  id: string;
  labelFr: string;
  labelAr: string;
  title: string;
  language: 'ar' | 'fr' | 'darija';
  regionHint: string;
  text: string;
}

export const DOCUMENT_SAMPLE_PRESETS: DocumentSamplePreset[] = [
  {
    id: 'taqyid-haouz',
    labelFr: 'Exemple Taqyid · Haouz / Aghmat',
    labelAr: 'نموذج تقييد · الحوز / أغمات',
    title: 'تقييد قديم حول وادي أوريكة وأغمات',
    language: 'ar',
    regionHint: 'الحوز - أغمات - مراكش',
    text:
      'تقييد منقول: إذا خرجت من رباط أغمات متجهاً نحو مطلع الشمس، تسير مع مجرى وادي أوريكة حتى تلقى صخرة بيضاء كبيرة عند منعرج الساقية القديمة وبجانبها شجرة خروب معمرة. قِس أربعين خطوة نحو القبلة تجد حوضاً مبلطاً بالآجر وعتبة حجرية منقوشة عليها علامة هلال، وبأسفلها سرداب مغلق بثلاث بلاطات.',
  },
  {
    id: 'note-rif-fr',
    labelFr: 'Note de terrain · Volubilis / Zerhoun',
    labelAr: 'مذكرة ميدانية · وليلي / زرهون',
    title: 'Carnet de terrain : Aïn Zerhoun & Volubilis',
    language: 'fr',
    regionHint: 'Meknès - Moulay Idriss Zerhoun',
    text:
      'Extrait de carnet ancien : En montant depuis la source d’Aïn Zerhoun vers les ruines de Volubilis, suivre l’ancien chemin muletier plein Nord sur environ 300 pas jusqu’à un affleurement de calcaire taillé face au couchant. À 12 coudées sous l’olivier isolé, une dalle circulaire couvre une ancienne citerne ou matmoura comblée de terre cendreuse.',
  },
];

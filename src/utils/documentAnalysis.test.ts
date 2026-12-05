import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCandidateSearchBbox,
  deduplicateMoroccoCandidates,
  estimateHistoricalUnitMeters,
  isInsideMoroccoBounds,
} from './documentAnalysis';
import type { MoroccoCandidateZone } from '../types/document';

test('estimateHistoricalUnitMeters converts Moroccan/Arabic historical units accurately', () => {
  const steps = estimateHistoricalUnitMeters('40 خطوة', 40);
  assert.ok(steps);
  assert.equal(steps.unitAr, 'خطوة');
  assert.ok(steps.minMeters !== null && steps.minMeters >= 26 && steps.minMeters <= 30);
  assert.ok(steps.maxMeters !== null && steps.maxMeters >= 32 && steps.maxMeters <= 36);

  const cubits = estimateHistoricalUnitMeters('12 coudées', 12);
  assert.ok(cubits);
  assert.ok(cubits.minMeters !== null && cubits.minMeters > 5 && cubits.maxMeters! < 7.5);

  const leagues = estimateHistoricalUnitMeters('2 فرسخ', 2);
  assert.ok(leagues);
  assert.equal(leagues.minMeters, 10000);
});

test('isInsideMoroccoBounds validates Morocco vs out-of-country coordinates', () => {
  assert.equal(isInsideMoroccoBounds(31.4215, -7.8015), true); // Aghmat
  assert.equal(isInsideMoroccoBounds(34.0725, -5.5545), true); // Volubilis
  assert.equal(isInsideMoroccoBounds(48.8566, 2.3522), false); // Paris
  assert.equal(isInsideMoroccoBounds(30.0444, 31.2357), false); // Cairo
});

test('deduplicateMoroccoCandidates filters outside Morocco, prioritizes verified, and numbers DOC-1..N', () => {
  const raw: MoroccoCandidateZone[] = [
    {
      id: 'tmp1',
      rank: 1,
      name_fr: 'Aghmat approx',
      name_ar: 'أغمات تقريبي',
      region_fr: 'Haouz',
      region_ar: 'الحوز',
      lat: 31.42,
      lon: -7.8,
      suggested_radius_m: 400,
      relevance_pct: 80,
      source_kind: 'text_inferred_approx',
      matched_clues_fr: ['Aghmat'],
      matched_clues_ar: ['أغمات'],
      reasoning_fr: 'approx',
      reasoning_ar: 'تقريبي',
    },
    {
      id: 'tmp2',
      rank: 2,
      name_fr: 'Aghmat vérifié',
      name_ar: 'أغمات موثق',
      region_fr: 'Haouz',
      region_ar: 'الحوز',
      lat: 31.422,
      lon: -7.801,
      suggested_radius_m: 500,
      relevance_pct: 75,
      source_kind: 'nominatim_verified',
      matched_clues_fr: ['Aghmat'],
      matched_clues_ar: ['أغمات'],
      reasoning_fr: 'verified',
      reasoning_ar: 'موثق',
    },
    {
      id: 'tmp3',
      rank: 3,
      name_fr: 'Outside Europe',
      name_ar: 'خارج المغرب',
      region_fr: 'Outside',
      region_ar: 'خارج',
      lat: 40.4168,
      lon: -3.7038,
      suggested_radius_m: 500,
      relevance_pct: 99,
      source_kind: 'nominatim_verified',
      matched_clues_fr: [],
      matched_clues_ar: [],
      reasoning_fr: 'outside',
      reasoning_ar: 'خارج',
    },
  ];

  const clean = deduplicateMoroccoCandidates(raw);
  assert.equal(clean.length, 1);
  assert.equal(clean[0].id, 'DOC-1');
  assert.equal(clean[0].name_fr, 'Aghmat vérifié');

  const bbox = buildCandidateSearchBbox(clean[0]);
  assert.equal(bbox.length, 4);
  assert.ok(bbox[2] > bbox[0] && bbox[3] > bbox[1]);
});

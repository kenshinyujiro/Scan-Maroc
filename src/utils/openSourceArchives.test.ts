import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deduplicateArchiveRecords,
  extractOpenSourceQueries,
  isInsideMoroccoGeo,
  mergeAndRankLocatedPlaces,
} from './openSourceArchives.ts';

test('extractOpenSourceQueries parses Arabic & French Moroccan taqyid toponyms', () => {
  const res = extractOpenSourceQueries(
    'تقييدة قديمة تذكر عين الصفراء قرب قصبة تادلة وقبيلة دكالة، ثلاثون خطوة شرق الواد عند أغمات',
    'حوز مراكش',
  );
  assert.ok(res.toponyms.some((t) => t.includes('عين الصفراء')));
  assert.ok(res.toponyms.some((t) => t.includes('قصبة تادلة')));
  assert.ok(res.builtinMatches.some((m) => m.nameFr.includes('Aghmat')));
  assert.ok(res.builtinMatches.some((m) => m.nameFr.includes('Kasba Tadla')));
  assert.ok(res.archiveQueries.length >= 1);
  assert.ok(res.nominatimQueries.length >= 1);
});

test('mergeAndRankLocatedPlaces filters non-Morocco coords and merges nearby duplicates', () => {
  const merged = mergeAndRankLocatedPlaces([
    {
      name_fr: 'Outside Morocco',
      name_ar: 'خارج المغرب',
      region_fr: 'Europe',
      region_ar: 'أوروبا',
      lat: 48.8566,
      lon: 2.3522,
      suggested_radius_m: 500,
      confidence_pct: 99,
      source_providers: ['osm_nominatim'],
      historical_variants: [],
      matched_clues_fr: [],
      matched_clues_ar: [],
      reasoning_fr: '',
      reasoning_ar: '',
    },
    {
      name_fr: 'Aghmat',
      name_ar: 'أغمات',
      region_fr: 'Marrakech-Safi',
      region_ar: 'مراكش-آسفي',
      lat: 31.4167,
      lon: -7.75,
      suggested_radius_m: 600,
      confidence_pct: 80,
      source_providers: ['wikipedia_fr'],
      historical_variants: ['Aghmat Ourika'],
      matched_clues_fr: ['Citation chronique'],
      matched_clues_ar: ['إشارة تاريخية'],
      reasoning_fr: 'Archive Wikipedia',
      reasoning_ar: 'أرشيف ويكيبيديا',
    },
    {
      name_fr: 'Aghmat Centre',
      name_ar: 'أغمات المركز',
      region_fr: 'Marrakech-Safi',
      region_ar: 'مراكش-آسفي',
      lat: 31.418,
      lon: -7.752,
      suggested_radius_m: 400,
      confidence_pct: 78,
      source_providers: ['osm_nominatim'],
      historical_variants: ['أغمات وريكة'],
      matched_clues_fr: ['Toponyme OSM'],
      matched_clues_ar: ['تحديد خرائطي OSM'],
      reasoning_fr: 'OSM',
      reasoning_ar: 'خرائط',
    },
  ]);

  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, 'OS-1');
  assert.equal(merged[0].confidence_pct, 84);
  assert.equal(merged[0].source_providers.length, 2);
  assert.equal(isInsideMoroccoGeo(31.4167, -7.75), true);
  assert.equal(isInsideMoroccoGeo(48.8566, 2.3522), false);
});

test('deduplicateArchiveRecords removes duplicate URLs cleanly', () => {
  const deduped = deduplicateArchiveRecords([
    {
      id: '1',
      provider: 'archive_org',
      provider_label: 'Archive.org',
      title: 'Archives Marocaines',
      snippet: 'Volume 1',
      url: 'https://archive.org/details/archivesmarocaines',
    },
    {
      id: '2',
      provider: 'archive_org',
      provider_label: 'Archive.org',
      title: 'Archives Marocaines (dup)',
      snippet: 'Volume 1',
      url: 'https://archive.org/details/archivesmarocaines',
    },
  ]);
  assert.equal(deduped.length, 1);
});

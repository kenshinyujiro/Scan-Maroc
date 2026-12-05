import type { AnalysisResult, SpectralLayerKey } from '../types/geospatial';

function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildAnalysisExportPayload(result: AnalysisResult) {
  const layerStats = Object.fromEntries(
    Object.entries(result.layers).map(([k, v]) => [
      k,
      {
        stats: v.stats,
        anomalies: v.anomalies,
      },
    ]),
  );

  return {
    exported_at: new Date().toISOString(),
    platform: 'AtlasSat Maroc',
    scene: result.scene,
    bbox: result.bbox,
    precision_mode: result.precision_mode,
    filtering: result.filtering,
    cavities: result.cavities,
    caches: result.caches,
    signature_match: result.signature_match,
    layer_analytics: layerStats,
    disclaimers: {
      fr: result.disclaimer_fr,
      ar: result.disclaimer_ar,
    },
  };
}

export function buildAnalysisCsv(result: AnalysisResult): string {
  const rows: string[][] = [
    [
      'category',
      'id',
      'subtype_fr',
      'subtype_ar',
      'lat',
      'lon',
      'score_or_confidence_pct',
      'elevation_m',
      'distance_m',
      'bearing_deg',
      'ndvi',
      'ndwi',
      'swir1_nir',
      'swir2_swir1',
      'palsar_db',
      'geophys_index',
      'thermal_delta_c',
      'thermal_inertia',
      'notes_fr',
      'notes_ar',
    ],
  ];

  for (const cav of result.cavities.targets) {
    rows.push([
      'CAVITY_MATMOURA_GALLERY',
      cav.id,
      cav.subtype_fr,
      cav.subtype_ar,
      cav.lat.toFixed(6),
      cav.lon.toFixed(6),
      String(cav.confidence_pct),
      cav.elevation_m.toFixed(1),
      cav.distance_m.toFixed(1),
      cav.bearing_deg.toFixed(1),
      cav.sensors.ndvi.toFixed(4),
      cav.sensors.ndwi.toFixed(4),
      cav.sensors.swir1_nir.toFixed(4),
      cav.sensors.swir2_swir1.toFixed(4),
      cav.sensors.palsar_db.toFixed(2),
      cav.sensors.geophys_index.toFixed(4),
      cav.sensors.thermal_delta_c.toFixed(2),
      cav.sensors.thermal_inertia.toFixed(4),
      cav.interpretation_fr,
      cav.interpretation_ar,
    ]);
  }

  for (const cache of result.caches.targets) {
    rows.push([
      'CACHE_TREASURE_INDICATOR',
      cache.id,
      cache.subtype_fr,
      cache.subtype_ar,
      cache.lat.toFixed(6),
      cache.lon.toFixed(6),
      String(cache.anomaly_strength_pct),
      cache.sensors.elevation_m.toFixed(1),
      '',
      '',
      cache.sensors.ndvi.toFixed(4),
      cache.sensors.ndwi.toFixed(4),
      cache.sensors.swir1_nir.toFixed(4),
      cache.sensors.swir2_swir1.toFixed(4),
      cache.sensors.palsar_db.toFixed(2),
      cache.sensors.geophys_index.toFixed(4),
      cache.sensors.thermal_delta_c.toFixed(2),
      cache.sensors.thermal_inertia.toFixed(4),
      cache.interpretation_fr,
      cache.interpretation_ar,
    ]);
  }

  for (const match of result.signature_match?.matches ?? []) {
    rows.push([
      'REFERENCE_SIGNATURE_MATCH',
      match.id,
      `Similar to ${match.closest_ref_id}`,
      `مشابه لـ ${match.closest_ref_id}`,
      match.lat.toFixed(6),
      match.lon.toFixed(6),
      match.similarity_pct.toFixed(1),
      '',
      match.closest_ref_distance_m.toFixed(1),
      '',
      match.sensors.ndvi.toFixed(4),
      match.sensors.ndwi.toFixed(4),
      match.sensors.swir1_nir.toFixed(4),
      match.sensors.swir2_swir1.toFixed(4),
      match.sensors.palsar_db.toFixed(2),
      match.sensors.geophys_index.toFixed(4),
      match.sensors.thermal_delta_c.toFixed(2),
      match.sensors.thermal_inertia.toFixed(4),
      match.explanation_fr,
      match.explanation_ar,
    ]);
  }

  // Append Layer Statistical Summary section
  rows.push([]);
  rows.push(['LAYER_STATS', 'layer', 'min', 'mean', 'max', 'std', 'valid_pixels', 'coverage_pct']);
  (Object.keys(result.layers) as SpectralLayerKey[]).forEach((layerKey) => {
    const st = result.layers[layerKey]?.stats;
    if (!st) return;
    rows.push([
      'LAYER_STATS',
      layerKey,
      st.min.toFixed(4),
      st.mean.toFixed(4),
      st.max.toFixed(4),
      st.std.toFixed(4),
      String(st.valid_pixels),
      st.valid_coverage_pct.toFixed(2),
    ]);
  });

  return '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

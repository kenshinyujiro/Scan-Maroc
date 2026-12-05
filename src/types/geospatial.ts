export type Language = 'fr' | 'ar';

export type PrecisionMode = 'standard' | 'high_precision' | 'ultra_forensic';

export type SpectralLayerKey =
  | 'anomaly'
  | 'ndvi'
  | 'ndwi'
  | 'swir1_nir'
  | 'swir2_swir1'
  | 'palsar'
  | 'geophysical'
  | 'thermal'
  | 'similarity';

export type BaseLayerType = 'satellite' | 'osm';

/** [west, south, east, north] in EPSG:4326 */
export type BBox = [number, number, number, number];

export type ZoneSizePresetId = '100m' | '250m' | '500m' | '1000m' | 'custom_meters' | 'drawn';

export interface ZoneSizeOption {
  id: Exclude<ZoneSizePresetId, 'drawn'>;
  labelFr: string;
  labelAr: string;
  widthM: number;
  heightM: number;
}

export interface LayerConfig {
  id: SpectralLayerKey;
  shortLabelFr: string;
  shortLabelAr: string;
  labelFr: string;
  labelAr: string;
  formula: string;
  interpretationFr: string;
  interpretationAr: string;
  stops: Array<{ value: number; color: string }>;
}

export interface PresetZone {
  id: string;
  nameFr: string;
  nameAr: string;
  regionFr: string;
  regionAr: string;
  recommendedLayer: SpectralLayerKey;
  bbox: BBox;
  center: [number, number];
  zoom: number;
}

export interface GeocodeResult {
  place_id: number;
  display_name: string;
  lat: number;
  lon: number;
  type: string;
}

export interface AnalysisStats {
  min: number;
  mean: number;
  max: number;
  std: number;
  p10: number;
  p50: number;
  p90: number;
  valid_pixels: number;
  total_pixels: number;
  valid_coverage_pct: number;
}

export interface AnomalySummary {
  positive_pct: number;
  negative_pct: number;
  total_anomaly_pct: number;
  threshold_sigma: number;
}

export interface HistogramBin {
  bin_start: number;
  bin_end: number;
  count: number;
  pct: number;
}

export interface ColormapMeta {
  cmap: string;
  vmin: number;
  vmax: number;
  label: string;
  formula: string;
  unit: string;
  stops: Array<{ value: number; color: string }>;
}

export interface LayerResult {
  overlay_base64: string;
  stats: AnalysisStats;
  anomalies: AnomalySummary;
  histogram: HistogramBin[];
  colormap: ColormapMeta;
}

export interface MultiSensorReading {
  ndvi: number;
  ndwi: number;
  swir1_nir: number;
  swir2_swir1: number;
  palsar_db: number;
  palsar_roughness: number;
  elevation_m: number;
  slope_deg: number;
  curvature: number;
  geophys_index: number;
  thermal_delta_c: number;
  thermal_inertia: number;
}

export interface ReliefPatch3D {
  rows: number;
  cols: number;
  elevation: number[][];
  anomaly: number[][];
  thermal: number[][];
  palsar: number[][];
  center_row: number;
  center_col: number;
}

export interface CavityTarget {
  id: string; // "C-1", "C-2", ...
  rank: number;
  lat: number;
  lon: number;
  bounds: [[number, number], [number, number]];
  subtype_fr: string;
  subtype_ar: string;
  confidence_pct: number;
  z_score: number;
  elevation_m: number;
  distance_m: number;
  bearing_deg: number;
  bearing_cardinal_fr: string;
  bearing_cardinal_ar: string;
  sensors: MultiSensorReading;
  interpretation_fr: string;
  interpretation_ar: string;
  relief_3d: ReliefPatch3D;
}

export interface CacheTarget {
  id: string; // "T-1", "T-2", ...
  rank: number;
  lat: number;
  lon: number;
  bounds: [[number, number], [number, number]];
  offset_x_m: number;
  offset_y_m: number;
  anomaly_strength_pct: number;
  signal_clarity_pct: number;
  z_score: number;
  temporal_persistence_pct: number;
  subtype_fr: string;
  subtype_ar: string;
  sensors: MultiSensorReading;
  interpretation_fr: string;
  interpretation_ar: string;
}

export interface HistoricalContext {
  region_name_fr: string;
  region_name_ar: string;
  comparison_scene_id: string | null;
  comparison_date: string | null;
  delta_ndvi_mean: number;
  delta_swir_mean: number;
  temporal_stability_pct: number;
  settlement_context_fr: string;
  settlement_context_ar: string;
  route_context_fr: string;
  route_context_ar: string;
  notes_fr: string;
  notes_ar: string;
}

export interface FilteringTelemetry {
  precision_mode: PrecisionMode;
  z_threshold_used: number;
  pass1_duration_s: number;
  pass2_duration_s: number;
  cloud_filtered_pct: number;
  slope_filtered_pct: number;
  water_filtered_pct: number;
  speckle_removed_pct: number;
  pass1_raw_candidates: number;
  pass2_confirmed_cavities: number;
  pass2_confirmed_caches: number;
  dem_source: string;
  palsar_mode: string;
}

export interface SceneMetadata {
  id: string;
  datetime: string | null;
  cloud_cover: number;
  platform: string;
  constellation: string;
  mgrs_tile: string;
  sun_elevation: number | null;
  sun_azimuth: number | null;
  bbox: BBox | null;
  thumbnail: string | null;
  crs?: string;
  dimensions?: { width: number; height: number };
  bands_used?: string[];
}

export interface Pass1Response {
  scan_id: string;
  scene: SceneMetadata;
  candidate_scenes: SceneMetadata[];
  filtering_pass1: {
    cloud_filtered_pct: number;
    slope_filtered_pct: number;
    water_filtered_pct: number;
    speckle_removed_pct: number;
    pass1_raw_candidates: number;
    dem_source: string;
    palsar_mode: string;
    duration_s: number;
  };
}

export interface ReferencePointInput {
  lat: number;
  lon: number;
  label?: string;
}

export interface ReferencePointProfile {
  id: string;
  lat: number;
  lon: number;
  in_scan_bbox: boolean;
  elevation_m: number;
  sensors: MultiSensorReading;
}

export interface SignatureMatchTarget {
  id: string;
  rank: number;
  lat: number;
  lon: number;
  bounds: [[number, number], [number, number]];
  similarity_pct: number;
  closest_ref_id: string;
  closest_ref_distance_m: number;
  distance_m: number;
  bearing_deg: number;
  bearing_cardinal_fr: string;
  bearing_cardinal_ar: string;
  elevation_m: number;
  sensors: {
    ndvi: number;
    ndwi: number;
    swir1_nir: number;
    swir2_swir1: number;
    palsar_db: number;
    geophys_index: number;
    thermal_delta_c: number;
    thermal_inertia: number;
  };
  explanation_fr: string;
  explanation_ar: string;
}

export interface SignatureMatchResult {
  active: boolean;
  reference_profiles: ReferencePointProfile[];
  composite_signature: {
    count: number;
    in_bbox_count: number;
    external_count: number;
    features: Record<string, { mean: number; std: number }>;
  } | null;
  matches: SignatureMatchTarget[];
  note_fr: string;
  note_ar: string;
}

export interface SurferGrid3D {
  rows: number;
  cols: number;
  bounds: [[number, number], [number, number]];
  elevation: number[][];
  anomaly: number[][];
  ndvi: number[][];
  ndwi: number[][];
  swir1_nir: number[][];
  thermal: number[][];
  geophysical: number[][];
  palsar: number[][];
  similarity: number[][];
}

export interface AnalysisResult {
  bbox: BBox;
  bounds: [[number, number], [number, number]];
  precision_mode: PrecisionMode;
  layers: Record<SpectralLayerKey, LayerResult>;
  filtering: FilteringTelemetry;
  cavities: {
    summary_fr: string;
    summary_ar: string;
    affected_pct: number;
    targets: CavityTarget[];
  };
  caches: {
    summary_fr: string;
    summary_ar: string;
    affected_pct: number;
    targets: CacheTarget[];
    historical_context: HistoricalContext;
  };
  signature_match?: SignatureMatchResult | null;
  surfer_grid_3d?: SurferGrid3D;
  disclaimer_fr: string;
  disclaimer_ar: string;
  scene: SceneMetadata;
  candidate_scenes: SceneMetadata[];
}

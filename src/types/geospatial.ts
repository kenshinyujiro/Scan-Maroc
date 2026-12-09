export type Language = 'fr' | 'ar';

export type PrecisionMode = 'standard' | 'high_precision' | 'ultra_forensic';
export type ReferenceMatchClass = 'all' | 'well' | 'matmoura' | 'toufri_jalat';

export type SatelliteConstellationId =
  | 'sentinel2'
  | 'alos_palsar'
  | 'sentinel1_sar'
  | 'landsat_thermal'
  | 'cop_dem';

export interface SatelliteSourceStatus {
  id: SatelliteConstellationId;
  name_fr: string;
  name_ar: string;
  agency: string;
  band_spec: string;
  role_fr: string;
  role_ar: string;
  enabled: boolean;
  live_acquired: boolean;
  scene_id: string | null;
  datetime: string | null;
  source_detail: string;
}

export type SpectralLayerKey =
  | 'anomaly'
  | 'ndvi'
  | 'ndwi'
  | 'swir1_nir'
  | 'swir2_swir1'
  | 'clay_carbonate'
  | 'palsar'
  | 'sentinel1_sar'
  | 'ferric_oxide'
  | 'geophysical'
  | 'thermal'
  | 'similarity';

export type BaseLayerType =
  | 'maxar_clarity'
  | 'google_earth'
  | 'satellite'
  | 'hybrid'
  | 'topo'
  | 'osm';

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
  sentinel1_db?: number;
  radar_vv_vh_db?: number;
  tpi_m?: number;
  ferric_oxide?: number;
  clay_carbonate?: number;
  lst_celsius?: number;
  bsi?: number;
  ndmi?: number;
  savi?: number;
  ndbi?: number;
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

export type SubsurfaceShapeKind =
  | 'circular_cavity'
  | 'linear_gallery'
  | 'rectangular_chamber'
  | 'compact_deposit'
  | 'layered_backfill';

export interface SubsurfaceMorphology {
  shape_kind: SubsurfaceShapeKind;
  shape_label_fr: string;
  shape_label_ar: string;
  est_depth_min_m: number;
  est_depth_max_m: number;
  est_width_m: number;
  est_length_m: number;
  orientation_deg: number;
  multi_sensor_consensus: number; // 1..5 satellites agreeing
  pass2_stability_pct: number;
  /** 11 normalized cross-section samples: surface elevation offset & subsurface anomaly envelope */
  cross_section_surface: number[];
  cross_section_subsurface: number[];
}

export interface FiveIndicatorConvergence {
  z_ndmi: number;
  z_ndvi: number;
  z_mineral_b11_b12: number;
  z_vv_vh: number;
  z_tpi: number;
  tpi_m: number;
  vv_vh_db: number;
  indicators_converged: number; // 0..5
  strict_high_probability: boolean;
  convergence_score_pct: number;
  grade: 'A+' | 'A' | 'B';
}

export interface MultispectralTargetMetrics {
  bsi: number;
  ndmi: number;
  savi: number;
  ndbi: number;
  clay_carbonate: number;
  ferric_oxide: number;
  domains_agreeing: number;
  spectral_coherence_pct: number;
  convergence_5?: FiveIndicatorConvergence;
}

export interface SoilStratigraphyLayer {
  depth_range_m: string;
  material_ar: string;
  material_fr: string;
  density_tag: 'low' | 'medium' | 'high' | 'void';
}

export interface MultispectralFusionSummary {
  bands_fused_count: number;
  spectral_coherence_pct: number;
  bsi_mean: number;
  ndmi_mean: number;
  savi_mean: number;
  clay_mean: number;
  ferric_mean: number;
  vv_vh_mean_db?: number;
  noise_suppression_gain_pct: number;
  summer_baseline_live?: boolean;
  summer_baseline_years?: number[];
  summer_cloud_max_pct?: number;
  strict_convergent_targets?: number;
  dominant_soil_signature_ar: string;
  dominant_soil_signature_fr: string;
}

export interface SiteFieldBrief {
  terrain_class_fr: string;
  terrain_class_ar: string;
  slope_aspect_fr: string;
  slope_aspect_ar: string;
  vegetation_fr: string;
  vegetation_ar: string;
  soil_moisture_fr: string;
  soil_moisture_ar: string;
  mineral_halo_fr: string;
  mineral_halo_ar: string;
  ground_temp_c: number;
  on_site_summary_fr: string;
  on_site_summary_ar: string;
  mineralization_level?: 'low' | 'moderate' | 'high';
  mineralization_label_ar?: string;
  mineralization_label_fr?: string;
  best_scan_window_ar?: string;
  best_scan_window_fr?: string;
  xtrem_quick_preset_ar?: string;
  xtrem_quick_preset_fr?: string;
  false_positive_risk_ar?: string;
  false_positive_risk_fr?: string;
  multispectral_metrics?: MultispectralTargetMetrics;
  soil_layers?: SoilStratigraphyLayer[];
  verification_steps_ar?: string[];
  verification_steps_fr?: string[];
}

export interface SubPixelPrecisionInfo {
  effective_res_m: number;
  centroid_shift_m: number;
  uncertainty_radius_m: number;
  stacked_epochs: number;
  subpixel_offset_row: number;
  subpixel_offset_col: number;
  aerial_fusion_ready: boolean;
  /** Number of independent co-registered passes fused for this exact point */
  multi_pass_count?: number;
  /** RMS positional dispersion across stacked passes (target <= 1.0 m) */
  multi_pass_rms_m?: number;
  /** True when multi-pass alignment is locked within <= 1 m² */
  locked_1m_precision?: boolean;
  /** Exact 1m × 1m ground square bounding box [[s,w],[n,e]] */
  footprint_1m_bounds?: [[number, number], [number, number]];
}

export interface CopernicusApiStatus {
  connected: boolean;
  provider: 'cdse' | 'sentinel-hub';
  sentinel2_live: boolean;
  sentinel1_live: boolean;
}

export interface AwsAnalyserTelemetry {
  endpoint: string;
  method: 'POST';
  action: 'pass1' | 'pass2' | 'inspect_spot_1m' | 'analyze_document' | 'custom_analysis';
  connected: boolean;
  http_status: number | null;
  lambda_status_code: number | null;
  request_id: string | null;
  latency_ms: number;
  mode: 'aws_full_response' | 'aws_connected_enriched' | 'local_fallback';
  response_preview: string | null;
  error?: string | null;
}

export interface EntranceSectorReading {
  azimuth_deg: number;
  cardinal_fr: string;
  cardinal_ar: string;
  score_pct: number;
}

export interface EntranceAnalysis {
  door_lat: number;
  door_lon: number;
  door_azimuth_deg: number;
  door_cardinal_fr: string;
  door_cardinal_ar: string;
  door_distance_m: number;
  seal_thickness_m: number;
  confidence_pct: number;
  entry_type_fr: string;
  entry_type_ar: string;
  guidance_fr: string;
  guidance_ar: string;
  sectors: EntranceSectorReading[];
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
  morphology?: SubsurfaceMorphology;
  field_brief?: SiteFieldBrief;
  subpixel?: SubPixelPrecisionInfo;
  entrance_analysis?: EntranceAnalysis;
  matmoura_vs_jala?: MatmouraVsJalaReport;
}

export interface InterSatelliteShiftReport {
  checked: boolean;
  /** 'aligned' <= 1.2m | 'compensated' 1.2–4.0m | 'doubt_warning' > 4.0m or low correlation */
  status: 'aligned' | 'compensated' | 'doubt_warning';
  doubt_flag: boolean;
  shift_east_m: number;
  shift_north_m: number;
  total_shift_m: number;
  ncc_score: number;
  reference_provider?: string;
  compared_provider?: string;
  compensated?: boolean;
  note_ar: string;
  note_fr: string;
  warning_ar?: string;
  warning_fr?: string;
}

export interface NeighborBleedAudit {
  bleed_detected: boolean;
  corrected_neighbor_spillover: boolean;
  isolation_pct: number;
  neighbor_direction_ar: string | null;
  neighbor_direction_fr: string | null;
  note_ar: string;
  note_fr: string;
}

export interface MatmouraVsJalaReport {
  verdict: 'matmoura' | 'jala' | 'ambiguous' | 'neither';
  matmoura_score_pct: number;
  jala_score_pct: number;
  separation_pct: number;
  thermal_axis_ar: string;
  thermal_axis_fr: string;
  geophys_axis_ar: string;
  geophys_axis_fr: string;
  em_axis_ar: string;
  em_axis_fr: string;
  summary_ar: string;
  summary_fr: string;
}

export interface CoregistrationTelemetry {
  applied: boolean;
  sensor_shift_dx_m: number;
  sensor_shift_dy_m: number;
  sar_layover_comp_m: number;
  residual_shift_m: number;
  alignment_score_pct: number;
  crs_reference: string;
  method_ar: string;
  method_fr: string;
  /** Number of temporal passes stacked & co-registered in this scan */
  multi_pass_scans_count?: number;
  /** True when Mercator & exact pixel-center COG resampling were applied */
  exact_pixel_center_lock?: boolean;
}

export interface PreciousMetalSignature {
  dominant_class: 'gold_au' | 'silver_ag' | 'mixed_au_ag' | 'bronze_copper' | 'iron_mineral_rejected';
  label_ar: string;
  label_fr: string;
  gold_score_pct: number;
  silver_score_pct: number;
  iron_false_positive_risk_pct: number;
  estimated_error_margin_pct: number;
  conductivity_tier_ar: string;
  conductivity_tier_fr: string;
  container_hypothesis_ar: string;
  container_hypothesis_fr: string;
  four_sciences: {
    geophysics_ar: string;
    geophysics_fr: string;
    geochemistry_ar: string;
    geochemistry_fr: string;
    geomorphology_ar: string;
    geomorphology_fr: string;
    archaeology_ar: string;
    archaeology_fr: string;
  };
  xtrem_gold_silver_protocol_ar: string;
  xtrem_gold_silver_protocol_fr: string;
}

export interface MultiAiEngineVerdict {
  id: 'gemini_geo' | 'gemini_skeptic' | 'physics_auditor' | 'deepseek' | 'duck_ai_packet';
  name_ar: string;
  name_fr: string;
  status: 'live' | 'external_handoff' | 'unavailable';
  role_ar: string;
  role_fr: string;
  summary_ar: string;
  summary_fr: string;
  confidence_pct?: number;
  key_findings_ar: string[];
  key_findings_fr: string[];
  risk_flags_ar: string[];
  risk_flags_fr: string[];
  external_url?: string;
}

export interface MultiAiCrossReviewResult {
  reviewed_at: string;
  target_id: string;
  consensus_verdict_ar: string;
  consensus_verdict_fr: string;
  consensus_confidence_pct: number;
  estimated_error_margin_pct: number;
  gold_assessment_pct: number;
  silver_assessment_pct: number;
  engines: MultiAiEngineVerdict[];
  excavation_readiness_ar: string;
  excavation_readiness_fr: string;
  external_audit_prompt: string;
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
  morphology?: SubsurfaceMorphology;
  field_brief?: SiteFieldBrief;
  subpixel?: SubPixelPrecisionInfo;
  precious_metals?: PreciousMetalSignature;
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
  false_positives_rejected?: number;
  double_scan_agreement_pct?: number;
  raster_grid_size?: number;
  sentinel1_orbit_mode?: 'dual_asc_desc' | 'single_orbit' | 'derived';
  osm_filter_active?: boolean;
  modern_masked_pct?: number;
  modern_buildings_count?: number;
  modern_roads_count?: number;
  modern_utilities_count?: number;
  seasonal_changes_filtered_pct?: number;
  historical_comparison_live?: boolean;
  super_res_dates_stacked?: number;
  effective_ground_res_m?: number;
  day_night_thermal_contrast_c?: number;
  historical_reflection_stability_pct?: number;
  reference_match_class?: ReferenceMatchClass;
  high_confidence_targets_count?: number;
  copernicus_api?: CopernicusApiStatus;
  aws_analyser?: AwsAnalyserTelemetry;
  multispectral_fusion?: MultispectralFusionSummary;
  coregistration?: CoregistrationTelemetry;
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
    raster_grid_size?: number;
    sentinel1_orbit_mode?: 'dual_asc_desc' | 'single_orbit' | 'derived';
    osm_filter_active?: boolean;
    modern_masked_pct?: number;
    copernicus_api?: CopernicusApiStatus;
  };
  satellites?: SatelliteSourceStatus[];
  aws_analyser?: AwsAnalyserTelemetry;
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
  band_matches?: Array<{ sensor: string; similarity_pct: number }>;
  /** Exact 2.0–3.0 m² precision measurement footprint for this matched spot */
  footprint_area_m2?: number;
  /** Multi-physics matching breakdown (Thermal + Geophysical + Electromagnetic) */
  physics_scores?: {
    thermal_pct: number;
    geophysical_pct: number;
    electromagnetic_pct: number;
    spectral_pct: number;
  };
  structure_verdict?: 'matmoura' | 'jala' | 'toufri' | 'mixed';
  matmoura_vs_jala?: MatmouraVsJalaReport;
  field_brief?: SiteFieldBrief;
  subpixel?: SubPixelPrecisionInfo;
}

export interface SignatureMatchResult {
  active: boolean;
  reference_match_class?: ReferenceMatchClass;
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
  sentinel1_sar?: number[][];
  ferric_oxide?: number[][];
  clay_carbonate?: number[][];
  similarity: number[][];
  field_1m?: number[][];
}

export interface AnalysisResult {
  bbox: BBox;
  bounds: [[number, number], [number, number]];
  precision_mode: PrecisionMode;
  layers: Record<SpectralLayerKey, LayerResult>;
  filtering: FilteringTelemetry;
  satellites?: SatelliteSourceStatus[];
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
  aws_analyser?: AwsAnalyserTelemetry;
}

export type SpotPrimaryCategory =
  | 'well_cistern'
  | 'tree_vegetation'
  | 'buried_silo_matmoura'
  | 'stone_ruin_wall'
  | 'metallic_mineral_halo'
  | 'modern_structure'
  | 'bare_soil_rock';

export interface SpotVerticalLayer {
  depth_m: string;
  label_ar: string;
  label_fr: string;
  tag: 'surface' | 'canopy' | 'moisture' | 'void' | 'metal' | 'stone' | 'soil' | 'bedrock';
}

export interface SpotInspection1mResult {
  lat: number;
  lon: number;
  square_meter_bounds: [[number, number], [number, number]];
  primary_category: SpotPrimaryCategory;
  primary_label_ar: string;
  primary_label_fr: string;
  confidence_pct: number;
  from_active_scan: boolean;
  dem_source: string;
  optical_source: string;
  sar_source: string;
  topography: {
    elevation_m: number;
    slope_deg: number;
    tpi_m: number;
    curvature: number;
    relief_label_ar: string;
    relief_label_fr: string;
  };
  above_surface: {
    cover_type: 'canopy' | 'stone_rim' | 'disturbed_soil' | 'cropmark' | 'modern' | 'bare_ground';
    headline_ar: string;
    headline_fr: string;
    details_ar: string;
    details_fr: string;
    est_height_m: string;
    osm_context_ar: string | null;
    osm_context_fr: string | null;
  };
  below_surface: {
    anomaly_kind:
      | 'well_shaft'
      | 'cavity_matmoura'
      | 'stone_foundation'
      | 'mineral_halo'
      | 'root_zone'
      | 'natural_bedrock';
    headline_ar: string;
    headline_fr: string;
    details_ar: string;
    details_fr: string;
    est_depth_min_m: number;
    est_depth_max_m: number;
    layers: SpotVerticalLayer[];
  };
  metrics: {
    ndvi: number;
    ndmi: number;
    ndwi: number;
    bsi: number;
    clay_b11_b12: number;
    ferric_oxide: number;
    radar_vv_vh_db: number;
    sar_db: number;
    thermal_delta_c: number;
    lst_celsius: number;
  };
  field_advice_ar: string;
  field_advice_fr: string;
  /** Live Maxar/Airbus VHR optical tile + Pass-2 surface vision check */
  vhr_imagery?: {
    tile_url: string;
    zoom: number;
    meters_per_pixel: number;
    pixel_x_pct: number;
    pixel_y_pct: number;
    provider_label: string;
    vision_verified: boolean;
    surface_class:
      | 'tree_canopy'
      | 'building_roof'
      | 'road_paved'
      | 'water_or_well_rim'
      | 'stone_ruin_wall'
      | 'cropland_field'
      | 'bare_soil_rock'
      | 'uncertain';
    surface_label_ar: string;
    surface_label_fr: string;
    summary_ar: string;
    summary_fr: string;
    confidence_pct: number;
  };
  /** Real ESA WorldCover 10m open-source land-cover class */
  worldcover?: {
    code: number;
    class_key: string;
    label_ar: string;
    label_fr: string;
    source: string;
  } | null;
  /** Real Open-Meteo soil moisture & soil temperature profile for rainfall false-positive filtering */
  soil_hydrology?: {
    moisture_0_1cm: number | null;
    moisture_3_9cm: number | null;
    moisture_9_27cm: number | null;
    temp_0cm: number | null;
    temp_6cm: number | null;
    temp_18cm: number | null;
    rain_24h_mm: number | null;
    is_wet_season_soil: boolean;
    source: string;
  } | null;
  /** 2-Pass Double Analyse cross-sensor verification & false-positive audit */
  double_analysis?: {
    mode: 'double_pass_deep' | 'standard_pass';
    pass1_category: SpotPrimaryCategory;
    pass2_category: SpotPrimaryCategory;
    agreement_pct: number;
    corrected_by_pass2: boolean;
    correction_note_ar: string | null;
    correction_note_fr: string | null;
    open_source_feeds: string[];
    false_positive_guards_ar: string[];
    false_positive_guards_fr: string[];
  };
  /** Live AWS /analyser telemetry for this 1m² spot inspection */
  aws_analyser?: AwsAnalyserTelemetry;
  /** Maxar Clarity vs Google Earth inter-satellite orthorectification shift check */
  satellite_shift?: InterSatelliteShiftReport;
  /** Center 1m² vs adjacent N/S/E/W neighbor isolation audit (prevents showing neighbor's reading) */
  neighbor_audit?: NeighborBleedAudit;
  /** Strict physical discrimination between dry Matmoura and wet/cool Jala (Well/Cistern) */
  matmoura_vs_jala?: MatmouraVsJalaReport;
  /** Real local 3x3 relative elevation offsets (m) around this exact spot for unique 3D terrain geometry */
  local_relief_3x3?: number[] | number[][];
}



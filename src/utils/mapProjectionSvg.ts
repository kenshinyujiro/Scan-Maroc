import type {
  CacheTarget,
  CavityTarget,
  Language,
  SignatureMatchTarget,
  SubsurfaceShapeKind,
} from '../types/geospatial';

export interface ActiveMapTargetDescriptor {
  id: string;
  kind: 'cavity' | 'cache' | 'signature';
  lat: number;
  lon: number;
  titleAr: string;
  titleFr: string;
  confidencePct: number;
  estWidthM: number;
  estLengthM: number;
  estDepthMinM: number;
  estDepthMaxM: number;
  orientationDeg: number;
  shapeKind: SubsurfaceShapeKind;
  doorAzimuthDeg?: number;
  goldScorePct?: number;
  silverScorePct?: number;
  ironRiskPct?: number;
  errorMarginPct?: number;
  dominantMetalClass?: string;
  elevationM?: number;
  palsarDb?: number;
  vvVhDb?: number;
  tpiM?: number;
}

export function buildActiveTargetDescriptor(
  cavity: CavityTarget | null,
  cache: CacheTarget | null,
  match: SignatureMatchTarget | null,
  activeTrack: 'cavities' | 'caches' | 'signature',
): ActiveMapTargetDescriptor | null {
  if (activeTrack === 'caches' && cache) {
    return {
      id: cache.id,
      kind: 'cache',
      lat: cache.lat,
      lon: cache.lon,
      titleAr: cache.precious_metals?.label_ar || cache.subtype_ar,
      titleFr: cache.precious_metals?.label_fr || cache.subtype_fr,
      confidencePct: cache.anomaly_strength_pct,
      estWidthM: cache.morphology?.est_width_m ?? 2.4,
      estLengthM: cache.morphology?.est_length_m ?? 3.2,
      estDepthMinM: cache.morphology?.est_depth_min_m ?? 1.4,
      estDepthMaxM: cache.morphology?.est_depth_max_m ?? 2.8,
      orientationDeg: cache.morphology?.orientation_deg ?? 35,
      shapeKind: cache.morphology?.shape_kind ?? 'compact_deposit',
      goldScorePct: cache.precious_metals?.gold_score_pct,
      silverScorePct: cache.precious_metals?.silver_score_pct,
      ironRiskPct: cache.precious_metals?.iron_false_positive_risk_pct,
      errorMarginPct: cache.precious_metals?.estimated_error_margin_pct,
      dominantMetalClass: cache.precious_metals?.dominant_class,
      elevationM: cache.sensors.elevation_m,
      palsarDb: cache.sensors.palsar_db,
      vvVhDb: cache.sensors.radar_vv_vh_db,
      tpiM: cache.sensors.tpi_m,
    };
  }
  if (activeTrack === 'cavities' && cavity) {
    return {
      id: cavity.id,
      kind: 'cavity',
      lat: cavity.lat,
      lon: cavity.lon,
      titleAr: cavity.morphology?.shape_label_ar || cavity.subtype_ar,
      titleFr: cavity.morphology?.shape_label_fr || cavity.subtype_fr,
      confidencePct: cavity.confidence_pct,
      estWidthM: cavity.morphology?.est_width_m ?? 3.2,
      estLengthM: cavity.morphology?.est_length_m ?? 5.4,
      estDepthMinM: cavity.morphology?.est_depth_min_m ?? 1.6,
      estDepthMaxM: cavity.morphology?.est_depth_max_m ?? 3.4,
      orientationDeg: cavity.morphology?.orientation_deg ?? 25,
      shapeKind: cavity.morphology?.shape_kind ?? 'rectangular_chamber',
      doorAzimuthDeg: cavity.entrance_analysis?.door_azimuth_deg,
      elevationM: cavity.elevation_m,
      palsarDb: cavity.sensors.palsar_db,
      vvVhDb: cavity.sensors.radar_vv_vh_db,
      tpiM: cavity.sensors.tpi_m,
    };
  }
  if (activeTrack === 'signature' && match) {
    return {
      id: match.id,
      kind: 'signature',
      lat: match.lat,
      lon: match.lon,
      titleAr: `تطابق بصمة (${match.closest_ref_id})`,
      titleFr: `Empreinte (${match.closest_ref_id})`,
      confidencePct: Math.round(match.similarity_pct),
      estWidthM: 2.8,
      estLengthM: 4.0,
      estDepthMinM: 1.5,
      estDepthMaxM: 3.0,
      orientationDeg: Math.round(match.bearing_deg) % 180,
      shapeKind: 'circular_cavity',
      elevationM: match.elevation_m,
      palsarDb: match.sensors.palsar_db,
    };
  }
  if (cavity) {
    return buildActiveTargetDescriptor(cavity, null, null, 'cavities');
  }
  if (cache) {
    return buildActiveTargetDescriptor(null, cache, null, 'caches');
  }
  return null;
}

/**
 * Computes real-world WGS84 bounding box around (lat, lon) covering a square projection footprint
 * of spanM meters (scaled to contain the full structure + calipers + compass markings).
 */
export function computeProjectionBounds(
  lat: number,
  lon: number,
  widthM: number,
  lengthM: number,
): { bounds: [[number, number], [number, number]]; spanM: number } {
  const maxDim = Math.max(widthM, lengthM, 3.6);
  // Make the projection footprint bold and clearly legible directly over high-zoom satellite imagery
  const spanM = Math.max(36, maxDim * 5.6);
  const halfM = spanM / 2;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dLat = halfM / 111320;
  const dLon = halfM / (111320 * cosLat);
  return {
    bounds: [
      [lat - dLat, lon - dLon],
      [lat + dLat, lon + dLon],
    ],
    spanM,
  };
}

/**
 * Generates an inline SVGElement for Leaflet L.svgOverlay representing a true-to-scale
 * realistic top-down subsurface structure blueprint & geophysical contour directly on the ground.
 */
export function createGeoreferencedProjectionSvg(
  target: ActiveMapTargetDescriptor,
  spanM: number,
  lang: Language,
): SVGSVGElement {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('xmlns', svgNS);
  svg.setAttribute('viewBox', '0 0 400 400');

  const isGold =
    target.kind === 'cache' &&
    (target.dominantMetalClass === 'gold_au' || target.dominantMetalClass === 'mixed_au_ag');
  const isSilver = target.kind === 'cache' && target.dominantMetalClass === 'silver_ag';
  const primaryStroke = isGold
    ? '#F5C451'
    : isSilver
      ? '#E2E8F0'
      : target.kind === 'cavity'
        ? '#F59E0B'
        : '#10B981';
  const secondaryStroke = isGold ? '#FEF08A' : isSilver ? '#38BDF8' : '#22D3EE';

  // Convert real meters to SVG viewBox units (400px == spanM meters)
  const pxPerM = 400 / Math.max(10, spanM);
  const wPx = Math.max(36, Math.min(180, target.estWidthM * pxPerM));
  const lPx = Math.max(42, Math.min(220, target.estLengthM * pxPerM));
  const rot = target.orientationDeg || 0;

  const isCircular = target.shapeKind === 'circular_cavity';

  let shapeMarkup = '';
  if (target.kind === 'cache') {
    // Realistic buried cache: outer disturbed excavation pit + inner stone/clay container + metallic core hotspot
    const rx = Math.max(22, wPx * 0.56);
    const ry = Math.max(26, lPx * 0.56);
    shapeMarkup = `
      <!-- Outer disturbed backfill halo -->
      <ellipse cx="200" cy="200" rx="${rx + 26}" ry="${ry + 26}" fill="url(#metalGlow)" stroke="${primaryStroke}" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.88" />
      <!-- Inner compacted stone / lime-mortar casing -->
      <rect x="${200 - rx}" y="${200 - ry}" width="${rx * 2}" height="${ry * 2}" rx="8" fill="rgba(7,10,16,0.58)" stroke="${primaryStroke}" stroke-width="2.6" />
      <!-- Stone/wall bevel inner border -->
      <rect x="${200 - rx + 7}" y="${200 - ry + 7}" width="${Math.max(10, rx * 2 - 14)}" height="${Math.max(10, ry * 2 - 14)}" rx="4" fill="url(#coreMetal)" stroke="${secondaryStroke}" stroke-width="1.3" stroke-dasharray="3 2" />
      <!-- Concentrated Gold/Silver metallic core deposit -->
      <ellipse cx="200" cy="200" rx="${Math.max(11, rx * 0.42)}" ry="${Math.max(11, ry * 0.42)}" fill="${isGold ? 'rgba(245,196,81,0.55)' : 'rgba(226,232,240,0.48)'}" stroke="${secondaryStroke}" stroke-width="2.2" />
      <circle cx="200" cy="200" r="6" fill="${secondaryStroke}" />
    `;
  } else if (isCircular) {
    const r = Math.max(28, Math.min(82, (wPx + lPx) * 0.34));
    shapeMarkup = `
      <circle cx="200" cy="200" r="${r + 24}" fill="url(#cavityGlow)" stroke="${primaryStroke}" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.85" />
      <circle cx="200" cy="200" r="${r}" fill="rgba(7,10,16,0.62)" stroke="${primaryStroke}" stroke-width="3" />
      <circle cx="200" cy="200" r="${Math.max(14, r - 10)}" fill="none" stroke="${secondaryStroke}" stroke-width="1.4" stroke-dasharray="4 3" />
      <circle cx="200" cy="200" r="${Math.max(6, r * 0.32)}" fill="rgba(245,158,11,0.3)" stroke="${primaryStroke}" stroke-width="1.5" />
    `;
  } else {
    // Vaulted chamber / corridor / tunnel architectural floorplan
    const halfW = Math.max(24, wPx * 0.55);
    const halfL = Math.max(36, lPx * 0.58);
    shapeMarkup = `
      <rect x="${200 - halfW - 18}" y="${200 - halfL - 18}" width="${(halfW + 18) * 2}" height="${(halfL + 18) * 2}" rx="12" fill="url(#cavityGlow)" stroke="${primaryStroke}" stroke-width="1.3" stroke-dasharray="6 4" opacity="0.85" />
      <!-- Thick ancient stone vault walls -->
      <rect x="${200 - halfW}" y="${200 - halfL}" width="${halfW * 2}" height="${halfL * 2}" rx="4" fill="rgba(7,10,16,0.62)" stroke="${primaryStroke}" stroke-width="3.2" />
      <!-- Interior chamber ribs / arch supports -->
      <rect x="${200 - halfW + 9}" y="${200 - halfL + 9}" width="${Math.max(10, halfW * 2 - 18)}" height="${Math.max(10, halfL * 2 - 18)}" rx="2" fill="rgba(245,158,11,0.12)" stroke="${secondaryStroke}" stroke-width="1.2" />
      <line x1="${200 - halfW + 9}" y1="200" x2="${200 + halfW - 9}" y2="200" stroke="${primaryStroke}" stroke-width="1" stroke-dasharray="3 3" opacity="0.7" />
      <line x1="200" y1="${200 - halfL + 9}" x2="200" y2="${200 + halfL - 9}" stroke="${primaryStroke}" stroke-width="1" stroke-dasharray="3 3" opacity="0.7" />
    `;
  }

  // Optional entrance corridor arrow when cavity entrance azimuth exists
  let entranceMarkup = '';
  if (typeof target.doorAzimuthDeg === 'number') {
    const rad = ((target.doorAzimuthDeg - 90) * Math.PI) / 180;
    const x1 = 200 + Math.cos(rad) * 58;
    const y1 = 200 + Math.sin(rad) * 58;
    const x2 = 200 + Math.cos(rad) * 145;
    const y2 = 200 + Math.sin(rad) * 145;
    entranceMarkup = `
      <g>
        <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#34D399" stroke-width="3" stroke-dasharray="6 3" />
        <circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="8" fill="#065F46" stroke="#34D399" stroke-width="2.2" />
        <text x="${x2.toFixed(1)}" y="${(y2 - 14).toFixed(1)}" text-anchor="middle" fill="#6EE7B7" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">${lang === 'ar' ? 'مدخل' : 'ENTRÉE'}</text>
      </g>
    `;
  }

  const dimLabel = `${target.estWidthM.toFixed(1)}×${target.estLengthM.toFixed(1)}m`;
  const depthLabel = `${target.estDepthMinM.toFixed(1)}–${target.estDepthMaxM.toFixed(1)}m`;
  const metalTag =
    target.kind === 'cache' && typeof target.goldScorePct === 'number'
      ? `Au ${target.goldScorePct}% · Ag ${target.silverScorePct ?? 0}%`
      : `${target.id} · ${target.confidencePct}%`;

  svg.innerHTML = `
    <defs>
      <radialGradient id="metalGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${primaryStroke}" stop-opacity="0.42" />
        <stop offset="65%" stop-color="${primaryStroke}" stop-opacity="0.14" />
        <stop offset="100%" stop-color="${primaryStroke}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="coreMetal" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${secondaryStroke}" stop-opacity="0.45" />
        <stop offset="100%" stop-color="${primaryStroke}" stop-opacity="0.1" />
      </radialGradient>
      <radialGradient id="cavityGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${primaryStroke}" stop-opacity="0.34" />
        <stop offset="70%" stop-color="${secondaryStroke}" stop-opacity="0.1" />
        <stop offset="100%" stop-color="${primaryStroke}" stop-opacity="0" />
      </radialGradient>
    </defs>

    <!-- Geodetic calibration ring & cardinal ticks -->
    <circle cx="200" cy="200" r="172" fill="none" stroke="rgba(212,164,58,0.45)" stroke-width="1.2" stroke-dasharray="4 6" />
    <line x1="200" y1="18" x2="200" y2="38" stroke="#F0CC73" stroke-width="2" />
    <text x="200" y="14" text-anchor="middle" fill="#F0CC73" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">N</text>
    <line x1="200" y1="362" x2="200" y2="382" stroke="rgba(240,204,115,0.5)" stroke-width="1.5" />
    <line x1="18" y1="200" x2="38" y2="200" stroke="rgba(240,204,115,0.5)" stroke-width="1.5" />
    <line x1="362" y1="200" x2="382" y2="200" stroke="rgba(240,204,115,0.5)" stroke-width="1.5" />

    <!-- Rotated true-to-scale subsurface structure projection -->
    <g transform="rotate(${rot} 200 200)">
      ${shapeMarkup}
    </g>

    ${entranceMarkup}

    <!-- Pinpoint drill / excavation crosshair -->
    <line x1="182" y1="200" x2="218" y2="200" stroke="#FFFFFF" stroke-width="1.4" opacity="0.9" />
    <line x1="200" y1="182" x2="200" y2="218" stroke="#FFFFFF" stroke-width="1.4" opacity="0.9" />

    <!-- Crisp geometric annotation tags projected around the target -->
    <rect x="112" y="328" width="176" height="40" rx="4" fill="rgba(5,7,11,0.88)" stroke="${primaryStroke}" stroke-width="1.4" />
    <text x="200" y="345" text-anchor="middle" fill="#F8FAFC" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="700">${target.id} · ${dimLabel} · ${depthLabel}</text>
    <text x="200" y="361" text-anchor="middle" fill="${primaryStroke}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700">${metalTag}</text>
  `;

  return svg;
}

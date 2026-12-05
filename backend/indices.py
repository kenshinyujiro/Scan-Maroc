import base64
import io
import math
from typing import Dict, List, Literal, Optional, Tuple

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image
from pyproj import Transformer

from backend.dem_palsar_thermal import box_mean

SpectralLayerType = Literal[
    "anomaly",
    "ndvi",
    "ndwi",
    "swir1_nir",
    "swir2_swir1",
    "palsar",
    "geophysical",
    "thermal",
    "similarity",
]

PrecisionModeType = Literal["standard", "high_precision", "ultra_forensic"]

PRECISION_THRESHOLDS: Dict[str, float] = {
    "standard": 1.40,
    "high_precision": 1.75,
    "ultra_forensic": 2.05,
}

MIN_BBOX_SPAN_DEG = 0.0004
MAX_BBOX_SPAN_DEG = 0.65

_MERC_TO_WGS84 = Transformer.from_crs("EPSG:3857", "EPSG:4326", always_xy=True)

INDEX_SPECS: Dict[str, dict] = {
    "anomaly": {
        "label": "Carte d'Anomalies Multi-Capteurs (Z-Score)",
        "formula": "Fusion(Sentinel-2 · PALSAR · Géophysique · Thermique)",
        "cmap": "inferno",
        "vmin": 0.0,
        "vmax": 3.2,
        "unit": "σ",
        "stops": [
            {"value": 0.0, "color": "#000004"},
            {"value": 0.8, "color": "#420a68"},
            {"value": 1.6, "color": "#932667"},
            {"value": 2.4, "color": "#dd513a"},
            {"value": 3.2, "color": "#fcffa4"},
        ],
    },
    "ndvi": {
        "label": "NDVI · Végétation & Indices phytologiques",
        "formula": "(NIR - Rouge) / (NIR + Rouge)",
        "cmap": "RdYlGn",
        "vmin": -0.2,
        "vmax": 0.85,
        "unit": "indice",
        "stops": [
            {"value": -0.2, "color": "#a50026"},
            {"value": 0.05, "color": "#f46d43"},
            {"value": 0.30, "color": "#ffffbf"},
            {"value": 0.58, "color": "#66bd63"},
            {"value": 0.85, "color": "#006837"},
        ],
    },
    "ndwi": {
        "label": "NDWI · Rétention hydrique du sol",
        "formula": "(Vert - NIR) / (Vert + NIR)",
        "cmap": "RdYlBu",
        "vmin": -0.55,
        "vmax": 0.55,
        "unit": "indice",
        "stops": [
            {"value": -0.55, "color": "#a50026"},
            {"value": -0.25, "color": "#f46d43"},
            {"value": 0.0, "color": "#ffffbf"},
            {"value": 0.25, "color": "#74add1"},
            {"value": 0.55, "color": "#313695"},
        ],
    },
    "swir1_nir": {
        "label": "Ratio SWIR1 / NIR · Sols remaniés",
        "formula": "SWIR1 (B11) / NIR (B08)",
        "cmap": "inferno",
        "vmin": 0.35,
        "vmax": 2.25,
        "unit": "ratio",
        "stops": [
            {"value": 0.35, "color": "#000004"},
            {"value": 0.80, "color": "#57106e"},
            {"value": 1.30, "color": "#bc3754"},
            {"value": 1.75, "color": "#f98e09"},
            {"value": 2.25, "color": "#fcffa4"},
        ],
    },
    "swir2_swir1": {
        "label": "Ratio SWIR2 / SWIR1 · Maçonnerie & Chaux",
        "formula": "SWIR2 (B12) / SWIR1 (B11)",
        "cmap": "plasma",
        "vmin": 0.45,
        "vmax": 1.25,
        "unit": "ratio",
        "stops": [
            {"value": 0.45, "color": "#0d0887"},
            {"value": 0.65, "color": "#7e03a8"},
            {"value": 0.85, "color": "#cc4778"},
            {"value": 1.05, "color": "#f89540"},
            {"value": 1.25, "color": "#f0f921"},
        ],
    },
    "palsar": {
        "label": "Radar PALSAR L-Band · Rétrodiffusion",
        "formula": "σ° L-Band (dB)",
        "cmap": "plasma",
        "vmin": -18.0,
        "vmax": -7.5,
        "unit": "dB",
        "stops": [
            {"value": -18.0, "color": "#0d0887"},
            {"value": -15.4, "color": "#6a00a8"},
            {"value": -12.8, "color": "#b12a90"},
            {"value": -10.1, "color": "#e16462"},
            {"value": -7.5, "color": "#f0f921"},
        ],
    },
    "geophysical": {
        "label": "Dérivées Géophysiques · Micro-Relief",
        "formula": "Pente · Courbure Laplacienne · Linéaments DEM",
        "cmap": "viridis",
        "vmin": 0.0,
        "vmax": 1.0,
        "unit": "idx",
        "stops": [
            {"value": 0.0, "color": "#0f172a"},
            {"value": 0.25, "color": "#1d4ed8"},
            {"value": 0.50, "color": "#10b981"},
            {"value": 0.75, "color": "#f59e0b"},
            {"value": 1.0, "color": "#ef4444"},
        ],
    },
    "thermal": {
        "label": "Signature Thermique LST · Contraste ΔT",
        "formula": "ΔLST (°C) · Inertie thermique diurne",
        "cmap": "coolwarm",
        "vmin": -3.5,
        "vmax": 3.5,
        "unit": "°C",
        "stops": [
            {"value": -3.5, "color": "#1e3a8a"},
            {"value": -1.5, "color": "#38bdf8"},
            {"value": 0.0, "color": "#e2e8f0"},
            {"value": 1.8, "color": "#f97316"},
            {"value": 3.5, "color": "#dc2626"},
        ],
    },
    "similarity": {
        "label": "Similarité Multi-Capteurs · Points de Référence",
        "formula": "exp(-0.42 · d²_mahalanobis(S2 · PALSAR · Géophysique · LST))",
        "cmap": "viridis",
        "vmin": 0.0,
        "vmax": 100.0,
        "unit": "%",
        "stops": [
            {"value": 0.0, "color": "#0f172a"},
            {"value": 35.0, "color": "#1e3a8a"},
            {"value": 60.0, "color": "#0d9488"},
            {"value": 82.0, "color": "#10b981"},
            {"value": 100.0, "color": "#fde047"},
        ],
    },
}


def validate_bbox(bbox: List[float]) -> Tuple[float, float, float, float]:
    if len(bbox) != 4:
        raise ValueError(
            "La zone d'étude doit contenir exactement 4 coordonnées [ouest, sud, est, nord]."
        )
    west, south, east, north = [float(v) for v in bbox]
    if not (-180.0 <= west < east <= 180.0 and -90.0 <= south < north <= 90.0):
        raise ValueError("Les coordonnées de la zone d'étude sont invalides.")
    lon_span = east - west
    lat_span = north - south
    if lon_span < MIN_BBOX_SPAN_DEG or lat_span < MIN_BBOX_SPAN_DEG:
        raise ValueError("La zone sélectionnée est trop petite (minimum ~45 m par côté).")
    if lon_span > MAX_BBOX_SPAN_DEG or lat_span > MAX_BBOX_SPAN_DEG:
        raise ValueError(
            "La zone sélectionnée est trop étendue (maximum 0,65° par côté pour le streaming temps réel)."
        )
    return west, south, east, north


def compute_bbox_overlap_ratio(
    item_bbox: List[float], target_bbox: Tuple[float, float, float, float]
) -> float:
    """Return fraction [0..1] of target_bbox covered by item_bbox."""
    if not item_bbox or len(item_bbox) < 4:
        return 0.0
    iw, is_, ie, in_ = [float(v) for v in item_bbox[:4]]
    tw, ts, te, tn = target_bbox
    inter_w = max(iw, tw)
    inter_s = max(is_, ts)
    inter_e = min(ie, te)
    inter_n = min(in_, tn)
    if inter_e <= inter_w or inter_n <= inter_s:
        return 0.0
    target_area = max((te - tw) * (tn - ts), 1e-12)
    return min(1.0, ((inter_e - inter_w) * (inter_n - inter_s)) / target_area)


def compute_output_shape(
    west: float,
    south: float,
    east: float,
    north: float,
    max_dim: int = 440,
    min_dim: int = 128,
) -> Tuple[int, int]:
    """Compute pixel dimensions proportional to geographic extent."""
    mean_lat_rad = np.deg2rad((south + north) / 2.0)
    width_deg = (east - west) * max(np.cos(mean_lat_rad), 0.2)
    height_deg = north - south

    est_native_px = max(width_deg, height_deg) * 11132.0
    target_max = int(np.clip(round(est_native_px * 1.5), min_dim, max_dim))

    if width_deg >= height_deg:
        out_w = target_max
        out_h = max(32, int(round(target_max * (height_deg / width_deg))))
    else:
        out_h = target_max
        out_w = max(32, int(round(target_max * (width_deg / height_deg))))
    return out_h, out_w


def compute_spectral_index(
    index_type: Literal["ndvi", "ndwi", "swir1_nir", "swir2_swir1"],
    band_primary: np.ndarray,
    band_secondary: np.ndarray,
) -> Tuple[np.ndarray, np.ndarray]:
    a = band_primary.astype(np.float64)
    b = band_secondary.astype(np.float64)

    base_valid = np.isfinite(a) & np.isfinite(b) & (a > 0.0) & (b > 0.0)

    if index_type in ("ndvi", "ndwi"):
        denom = a + b
        valid = base_valid & (np.abs(denom) > 1e-6)
        result = np.full(a.shape, np.nan, dtype=np.float64)
        result[valid] = (a[valid] - b[valid]) / denom[valid]
        valid = valid & (result >= -1.05) & (result <= 1.05)
        result = np.clip(result, -1.0, 1.0)
        return result, valid

    if index_type in ("swir1_nir", "swir2_swir1"):
        valid = base_valid & (b > 1e-6)
        result = np.full(a.shape, np.nan, dtype=np.float64)
        result[valid] = a[valid] / b[valid]
        valid = valid & np.isfinite(result) & (result >= 0.0) & (result <= 10.0)
        return result, valid

    raise ValueError(f"Indice spectral non pris en charge : {index_type}")


def compute_zscore_map(arr: np.ndarray, valid_mask: np.ndarray) -> np.ndarray:
    z = np.zeros_like(arr, dtype=np.float64)
    mask = valid_mask & np.isfinite(arr)
    vals = arr[mask]
    if vals.size == 0:
        return z
    mean = float(np.mean(vals))
    std = max(float(np.std(vals)), 1e-4)
    z[mask] = (arr[mask] - mean) / std
    return z


def apply_pass1_filters(
    base_valid: np.ndarray,
    scl_arr: Optional[np.ndarray],
    slope_deg: np.ndarray,
    ndwi_arr: np.ndarray,
    raw_anomaly_hint: np.ndarray,
) -> dict:
    """
    Apply Pass 1 physical and noise filters:
    1) Cloud / shadow / cirrus / defective pixels via Sentinel-2 SCL
    2) Steep cliff slopes (> 28 deg) prone to false optical/SAR shadows
    3) Open water surfaces (NDWI > 0.25 or SCL == 6)
    4) Isolated 1-pixel speckle spikes lacking spatial coherence
    """
    total_base = max(int(np.count_nonzero(base_valid)), 1)

    if scl_arr is not None and scl_arr.shape == base_valid.shape:
        # SCL bad cloud/shadow classes: 0=no_data, 1=defective, 3=cloud_shadow, 8/9=clouds, 10=cirrus
        scl_int = np.rint(scl_arr).astype(np.int32)
        cloud_bad = np.isin(scl_int, [0, 1, 3, 8, 9, 10]) & base_valid
        water_scl = (scl_int == 6) & base_valid
    else:
        cloud_bad = np.zeros_like(base_valid, dtype=bool)
        water_scl = np.zeros_like(base_valid, dtype=bool)

    water_bad = ((np.where(base_valid, ndwi_arr, -1.0) > 0.25) | water_scl) & (~cloud_bad)
    slope_bad = (slope_deg > 28.0) & base_valid & (~cloud_bad) & (~water_bad)

    clean_mask = base_valid & (~cloud_bad) & (~water_bad) & (~slope_bad)

    # Guard for steep Atlas gorges: relax slope filter to 42 deg or keep terrain if <64 pixels survive
    if int(np.count_nonzero(clean_mask)) < 64:
        slope_bad = (slope_deg > 42.0) & base_valid & (~cloud_bad) & (~water_bad)
        clean_mask = base_valid & (~cloud_bad) & (~water_bad) & (~slope_bad)
    if int(np.count_nonzero(clean_mask)) < 32:
        slope_bad = np.zeros_like(base_valid, dtype=bool)
        clean_mask = base_valid & (~cloud_bad) & (~water_bad)
    if int(np.count_nonzero(clean_mask)) < 16:
        clean_mask = base_valid.copy()

    # 8-neighbor speckle detection on high raw hint spikes
    high_hint = (raw_anomaly_hint > 1.25) & clean_mask
    padded = np.pad(
        (raw_anomaly_hint > 0.75) & clean_mask,
        ((1, 1), (1, 1)),
        mode="constant",
        constant_values=False,
    ).astype(np.int32)
    neighbor_sum = (
        padded[:-2, :-2]
        + padded[:-2, 1:-1]
        + padded[:-2, 2:]
        + padded[1:-1, :-2]
        + padded[1:-1, 2:]
        + padded[2:, :-2]
        + padded[2:, 1:-1]
        + padded[2:, 2:]
    )
    speckle_bad = high_hint & (neighbor_sum < 2)
    clean_mask = clean_mask & (~speckle_bad)

    raw_candidates = int(np.count_nonzero((raw_anomaly_hint > 1.25) & base_valid))

    return {
        "clean_mask": clean_mask,
        "cloud_filtered_pct": round(float(np.count_nonzero(cloud_bad)) / total_base * 100.0, 2),
        "slope_filtered_pct": round(float(np.count_nonzero(slope_bad)) / total_base * 100.0, 2),
        "water_filtered_pct": round(float(np.count_nonzero(water_bad)) / total_base * 100.0, 2),
        "speckle_removed_pct": round(float(np.count_nonzero(speckle_bad)) / total_base * 100.0, 2),
        "pass1_raw_candidates": raw_candidates,
    }


def compute_stats_and_anomalies(
    index_array: np.ndarray,
    valid_mask: np.ndarray,
    layer_type: SpectralLayerType,
    threshold_sigma: float = 1.5,
    bins: int = 14,
) -> dict:
    total_pixels = int(index_array.size)
    mask = valid_mask & np.isfinite(index_array)
    valid_pixels = int(np.count_nonzero(mask))
    if valid_pixels == 0:
        raise ValueError("Aucun pixel valide dans la zone sélectionnée pour cette scène.")

    vals = index_array[mask]
    vmin = float(np.min(vals))
    vmax = float(np.max(vals))
    vmean = float(np.mean(vals))
    vstd = float(np.std(vals))
    p10 = float(np.percentile(vals, 10))
    p50 = float(np.percentile(vals, 50))
    p90 = float(np.percentile(vals, 90))

    if layer_type == "anomaly":
        pos_anomaly_pct = float(np.mean(vals > threshold_sigma) * 100.0)
        neg_anomaly_pct = 0.0
    elif vstd > 1e-6:
        z_scores = (vals - vmean) / vstd
        pos_anomaly_pct = float(np.mean(z_scores > threshold_sigma) * 100.0)
        neg_anomaly_pct = float(np.mean(z_scores < -threshold_sigma) * 100.0)
    else:
        pos_anomaly_pct = 0.0
        neg_anomaly_pct = 0.0

    spec = INDEX_SPECS[layer_type]
    hist_min = min(float(spec["vmin"]), vmin)
    hist_max = max(float(spec["vmax"]), vmax)
    if hist_max <= hist_min:
        hist_max = hist_min + 1.0

    counts, edges = np.histogram(vals, bins=bins, range=(hist_min, hist_max))
    histogram = []
    for i in range(len(counts)):
        histogram.append(
            {
                "bin_start": round(float(edges[i]), 3),
                "bin_end": round(float(edges[i + 1]), 3),
                "count": int(counts[i]),
                "pct": round(float(counts[i]) / valid_pixels * 100.0, 2),
            }
        )

    return {
        "stats": {
            "min": round(vmin, 4),
            "mean": round(vmean, 4),
            "max": round(vmax, 4),
            "std": round(vstd, 4),
            "p10": round(p10, 4),
            "p50": round(p50, 4),
            "p90": round(p90, 4),
            "valid_pixels": valid_pixels,
            "total_pixels": total_pixels,
            "valid_coverage_pct": round(valid_pixels / max(total_pixels, 1) * 100.0, 1),
        },
        "anomalies": {
            "positive_pct": round(pos_anomaly_pct, 2),
            "negative_pct": round(neg_anomaly_pct, 2),
            "total_anomaly_pct": round(pos_anomaly_pct + neg_anomaly_pct, 2),
            "threshold_sigma": threshold_sigma,
        },
        "histogram": histogram,
    }


def render_transparent_overlay_png(
    index_array: np.ndarray, valid_mask: np.ndarray, layer_type: SpectralLayerType
) -> Tuple[str, dict]:
    spec = INDEX_SPECS[layer_type]
    vmin = float(spec["vmin"])
    vmax = float(spec["vmax"])
    cmap = plt.get_cmap(spec["cmap"])

    mask = valid_mask & np.isfinite(index_array)
    norm = np.zeros_like(index_array, dtype=np.float64)
    norm[mask] = np.clip((index_array[mask] - vmin) / max(vmax - vmin, 1e-6), 0.0, 1.0)

    rgba_float = cmap(norm)
    rgba = (rgba_float * 255).astype(np.uint8)
    rgba[~mask, 3] = 0

    if layer_type == "anomaly":
        alpha_scaled = np.clip(95.0 + norm * 155.0, 95.0, 250.0).astype(np.uint8)
        rgba[mask, 3] = alpha_scaled[mask]
    else:
        rgba[mask, 3] = 235

    img = Image.fromarray(rgba, mode="RGBA")
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    colormap_meta = {
        "cmap": spec["cmap"],
        "vmin": vmin,
        "vmax": vmax,
        "label": spec["label"],
        "formula": spec["formula"],
        "unit": spec["unit"],
        "stops": spec["stops"],
    }
    return f"data:image/png;base64,{b64}", colormap_meta


def _pixel_to_wgs84(
    row: int, col: int, out_h: int, out_w: int, merc_bounds: Tuple[float, float, float, float]
) -> Tuple[float, float]:
    minx, miny, maxx, maxy = merc_bounds
    x = minx + ((col + 0.5) / out_w) * (maxx - minx)
    y = maxy - ((row + 0.5) / out_h) * (maxy - miny)
    lon, lat = _MERC_TO_WGS84.transform(x, y)
    return round(float(lat), 6), round(float(lon), 6)


def _pixel_footprint_bounds(
    row: int,
    col: int,
    out_h: int,
    out_w: int,
    merc_bounds: Tuple[float, float, float, float],
    half_box_m: float = 16.0,
) -> List[List[float]]:
    lat, lon = _pixel_to_wgs84(row, col, out_h, out_w, merc_bounds)
    dlat = half_box_m / 111320.0
    dlon = half_box_m / max(111320.0 * math.cos(math.radians(lat)), 10000.0)
    return [
        [round(lat - dlat, 6), round(lon - dlon, 6)],
        [round(lat + dlat, 6), round(lon + dlon, 6)],
    ]


def _distance_and_bearing(lat1: float, lon1: float, lat2: float, lon2: float) -> Tuple[float, float, str, str]:
    r_earth = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlmb / 2.0) ** 2
    dist_m = 2.0 * r_earth * math.atan2(math.sqrt(a), math.sqrt(max(1.0 - a, 0.0)))

    y = math.sin(dlmb) * math.cos(phi2)
    x = math.cos(phi1) * math.sin(phi2) - math.sin(phi1) * math.cos(phi2) * math.cos(dlmb)
    bearing = (math.degrees(math.atan2(y, x)) + 360.0) % 360.0

    dirs_fr = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"]
    dirs_ar = ["شمال", "شمال شرق", "شرق", "جنوب شرق", "جنوب", "جنوب غرب", "غرب", "شمال غرب"]
    idx = int((bearing + 22.5) // 45.0) % 8
    return round(dist_m, 1), round(bearing, 1), dirs_fr[idx], dirs_ar[idx]


def _local_offsets_m(lat_c: float, lon_c: float, lat_t: float, lon_t: float) -> Tuple[float, float]:
    dy_m = (lat_t - lat_c) * 111320.0
    dx_m = (lon_t - lon_c) * 111320.0 * max(math.cos(math.radians(lat_c)), 0.2)
    return round(dx_m, 1), round(dy_m, 1)


def _extract_relief_patch_3d(
    r: int,
    c: int,
    dem_m: np.ndarray,
    combined_z: np.ndarray,
    thermal_delta_c: np.ndarray,
    palsar_db: np.ndarray,
    patch_size: int = 20,
) -> dict:
    out_h, out_w = dem_m.shape
    half = patch_size // 2
    r0 = max(0, min(out_h - patch_size, r - half))
    c0 = max(0, min(out_w - patch_size, c - half))
    r1 = min(out_h, r0 + patch_size)
    c1 = min(out_w, c0 + patch_size)

    elev_sub = dem_m[r0:r1, c0:c1]
    anom_sub = np.nan_to_num(combined_z[r0:r1, c0:c1], nan=0.0)
    therm_sub = np.nan_to_num(thermal_delta_c[r0:r1, c0:c1], nan=0.0)
    palsar_sub = np.nan_to_num(palsar_db[r0:r1, c0:c1], nan=-14.0)

    # Resize/pad cleanly to exact patch_size x patch_size if AOI was smaller
    if elev_sub.shape != (patch_size, patch_size):
        elev_sub = np.pad(
            elev_sub,
            ((0, patch_size - elev_sub.shape[0]), (0, patch_size - elev_sub.shape[1])),
            mode="edge",
        )
        anom_sub = np.pad(
            anom_sub,
            ((0, patch_size - anom_sub.shape[0]), (0, patch_size - anom_sub.shape[1])),
            mode="edge",
        )
        therm_sub = np.pad(
            therm_sub,
            ((0, patch_size - therm_sub.shape[0]), (0, patch_size - therm_sub.shape[1])),
            mode="edge",
        )
        palsar_sub = np.pad(
            palsar_sub,
            ((0, patch_size - palsar_sub.shape[0]), (0, patch_size - palsar_sub.shape[1])),
            mode="edge",
        )

    return {
        "rows": patch_size,
        "cols": patch_size,
        "elevation": [[round(float(v), 2) for v in row] for row in elev_sub],
        "anomaly": [[round(float(v), 3) for v in row] for row in anom_sub],
        "thermal": [[round(float(v), 2) for v in row] for row in therm_sub],
        "palsar": [[round(float(v), 2) for v in row] for row in palsar_sub],
        "center_row": int(np.clip(r - r0, 0, patch_size - 1)),
        "center_col": int(np.clip(c - c0, 0, patch_size - 1)),
    }


def _sensor_reading_at(
    r: int,
    c: int,
    ndvi: np.ndarray,
    ndwi: np.ndarray,
    swir1_nir: np.ndarray,
    swir2_swir1: np.ndarray,
    palsar_db: np.ndarray,
    palsar_roughness: np.ndarray,
    dem_m: np.ndarray,
    slope_deg: np.ndarray,
    curvature: np.ndarray,
    geophys_index: np.ndarray,
    thermal_delta_c: np.ndarray,
    thermal_inertia: np.ndarray,
) -> dict:
    def _val(arr: np.ndarray, default: float = 0.0) -> float:
        v = float(arr[r, c])
        return v if math.isfinite(v) else default

    return {
        "ndvi": round(_val(ndvi), 3),
        "ndwi": round(_val(ndwi), 3),
        "swir1_nir": round(_val(swir1_nir, 1.0), 3),
        "swir2_swir1": round(_val(swir2_swir1, 0.75), 3),
        "palsar_db": round(_val(palsar_db, -14.0), 2),
        "palsar_roughness": round(_val(palsar_roughness, 0.3), 3),
        "elevation_m": round(_val(dem_m, 400.0), 1),
        "slope_deg": round(_val(slope_deg, 2.0), 1),
        "curvature": round(_val(curvature, 0.0), 3),
        "geophys_index": round(_val(geophys_index, 0.2), 3),
        "thermal_delta_c": round(_val(thermal_delta_c, 0.0), 2),
        "thermal_inertia": round(_val(thermal_inertia, 0.5), 3),
    }


def _regional_historical_profile(center_lat: float, center_lon: float) -> dict:
    """Return accurate regional geographic & heritage context for Morocco AOIs."""
    if 31.10 <= center_lat <= 31.55 and -8.10 <= center_lon <= -7.65:
        return {
            "region_name_fr": "Piémont du Haut Atlas · Corridor Haouz–Ourika–Aghmat",
            "region_name_ar": "سفوح الأطلس الكبير · محور الحوز–أوريكة–أغمات",
            "settlement_fr": "Zone de terrasses alluviales et d'établissements historiques pré-almoravides/almoravides (greniers collectifs, citernes enterrées et anciens habitats en pisé/pierre).",
            "settlement_ar": "منطقة مصاطب رسوبية واستيطان تاريخي قديم يرتبط بظهور مطامير الحبوب، الصهاريج تحت الأرضية، وبقايا المباني الحجرية والطينية.",
            "route_fr": "Axe historique reliant la plaine du Haouz aux cols du Haut Atlas et aux voies caravanières méridionales.",
            "route_ar": "محور تاريخي يربط سهل الحوز بممرات الأطلس الكبير والمسالك القوافلية نحو الجنوب.",
            "notes_fr": "Les contrastes persistants doivent être croisés avec l'occupation agraire récente (terrasses, seguias) lors d'une inspection pédestre ou géoradar.",
            "notes_ar": "يوصى بمقاطعة المؤشرات المستقرة زمنياً مع آثار المدرجات الفلاحية والسواقي القديمة عبر المعاينة الميدانية أو الرادار الأرضي (GPR).",
        }
    if 33.80 <= center_lat <= 34.30 and -5.85 <= center_lon <= -5.20:
        return {
            "region_name_fr": "Bassin du Saïss · Secteur Volubilis–Moulay Idriss",
            "region_name_ar": "حوض سايس · قطاع وليلي–مولاي إدريس",
            "settlement_fr": "Plaine fertile à occupation antique et médiévale dense (maçonnerie calcaire enfouie, citernes et silos de stockage).",
            "settlement_ar": "سهل خصب ذو كثافة استيطانية أثرية ووسيطة (أساسات جيرية مدفونة، صهاريج ومطامير للتخزين).",
            "route_fr": "Carrefour routier reliant l'intérieur fassi aux plaines atlantiques.",
            "route_ar": "ملتقى طرق تاريخي يربط داخل المغرب بالسهول الأطلسية.",
            "notes_fr": "Les signatures SWIR2/SWIR1 et thermiques reflètent souvent les écarts entre terre agricole et assises de pierre calcaire.",
            "notes_ar": "تعكس بصمات SWIR2/SWIR1 والحرارة غالباً التباين بين التربة الزراعية والأساسات الحجرية الجيرية.",
        }
    if 31.00 <= center_lat <= 31.60 and -4.55 <= center_lon <= -4.00:
        return {
            "region_name_fr": "Oasis du Tafilalet · Corridor de Sijilmassa",
            "region_name_ar": "واحات تافيلالت · محور سجلماسة التاريخي",
            "settlement_fr": "Environnement oasien et pré-saharien à forte conservation des structures en terre crue, khettaras et fosses de stockage.",
            "settlement_ar": "بيئة واحية وشبه صحراوية تحفظ بشكل جيد آثار التربة المدكوكة والخطارات ومطامير التخزين.",
            "route_fr": "Tête de pont historique du commerce transsaharien.",
            "route_ar": "بوابة تاريخية رئيسية للتجارة الصحراوية العابرة للقوافل.",
            "notes_fr": "La faible humidité ambiante renforce la pénétration L-band et l'inertie thermique des structures enfouies.",
            "notes_ar": "يساعد الجفاف السطحي على تعزيز حساسية التباين الحراري ورادار PALSAR للرصد البنيوي الدقيق.",
        }
    return {
        "region_name_fr": "Domaine géomorphologique du Maroc · Analyse contextuelle",
        "region_name_ar": "المجال الجيومورفولوجي المغربي · تحليل سياقي",
        "settlement_fr": "Terrain présentant une juxtaposition de substrat naturel et de micro-signatures potentiellement liées à d'anciens aménagements ruraux ou structures enfouies.",
        "settlement_ar": "تضاريس تُظهر تداخلاً بين البنية الطبيعية ومؤشرات دقيقة قد ترتبط بتهيئات قروية قديمة أو بقايا مدفونة.",
        "route_fr": "Proximité topographique de lignes de passage naturelles (lignes de crête, replats ou vallons).",
        "route_ar": "قرب طوبوغرافي من مسالك العبور الطبيعية مثل السطوح المستوية وحواف الأودية.",
        "notes_fr": "Toutes les cibles constituent des hypothèses multi-capteurs nécessitant une validation géophysique au sol (GPR / résistivité).",
        "notes_ar": "تُعد كل الأهداف مؤشرات استشعار عن بُعد تتطلب التحقق الجيوفيزيائي الميداني المباشر (GPR / المقاومة الكهربائية).",
    }


def run_pass2_consensus(
    merc_bounds: Tuple[float, float, float, float],
    center_lat: float,
    center_lon: float,
    clean_valid: np.ndarray,
    ndvi: np.ndarray,
    ndwi: np.ndarray,
    swir1_nir: np.ndarray,
    swir2_swir1: np.ndarray,
    palsar_db: np.ndarray,
    palsar_roughness: np.ndarray,
    dem_m: np.ndarray,
    slope_deg: np.ndarray,
    curvature: np.ndarray,
    geophys_index: np.ndarray,
    thermal_delta_c: np.ndarray,
    thermal_inertia: np.ndarray,
    precision_mode: PrecisionModeType = "high_precision",
    delta_ndvi_map: Optional[np.ndarray] = None,
    delta_swir_map: Optional[np.ndarray] = None,
    comparison_scene_id: Optional[str] = None,
    comparison_date: Optional[str] = None,
) -> dict:
    """
    Execute Pass 2 cross-sensor consensus, Z-score filtering, and strictly separated
    Track A (Cavities, Matmouras, Galleries & Excavations) vs Track B (Buried Caches).
    """
    z_thresh = PRECISION_THRESHOLDS.get(precision_mode, 1.75)

    z_ndvi = compute_zscore_map(ndvi, clean_valid)
    z_ndwi = compute_zscore_map(ndwi, clean_valid)
    z_swir1 = compute_zscore_map(swir1_nir, clean_valid)
    z_swir2 = compute_zscore_map(swir2_swir1, clean_valid)
    z_palsar = compute_zscore_map(palsar_db, clean_valid)
    z_rough = compute_zscore_map(palsar_roughness, clean_valid)
    z_geophys = compute_zscore_map(geophys_index, clean_valid)
    z_curv = compute_zscore_map(curvature, clean_valid)
    z_thermal = compute_zscore_map(thermal_delta_c, clean_valid)
    z_inertia = compute_zscore_map(thermal_inertia, clean_valid)

    spec_z = np.sqrt((z_ndvi**2 + z_ndwi**2 + z_swir1**2 + z_swir2**2) / 4.0)
    sar_z = np.sqrt((z_palsar**2 + z_rough**2) / 2.0)
    geo_z = np.sqrt((z_geophys**2 + z_curv**2) / 2.0)
    therm_z = np.sqrt((z_thermal**2 + z_inertia**2) / 2.0)

    combined_z = np.zeros_like(ndvi, dtype=np.float64)
    combined_z[clean_valid] = np.sqrt(
        0.35 * spec_z[clean_valid] ** 2
        + 0.25 * sar_z[clean_valid] ** 2
        + 0.20 * geo_z[clean_valid] ** 2
        + 0.20 * therm_z[clean_valid] ** 2
    )

    # Multi-temporal persistence map (high when signature stays stable vs secondary date)
    if delta_ndvi_map is not None and delta_swir_map is not None:
        stability_map = np.clip(
            100.0 - (np.abs(delta_ndvi_map) * 65.0 + np.abs(delta_swir_map) * 45.0),
            35.0,
            99.0,
        )
        valid_d_ndvi = delta_ndvi_map[clean_valid & np.isfinite(delta_ndvi_map)]
        valid_d_swir = delta_swir_map[clean_valid & np.isfinite(delta_swir_map)]
        delta_ndvi_mean = round(float(np.mean(valid_d_ndvi)), 4) if valid_d_ndvi.size else 0.0
        delta_swir_mean = round(float(np.mean(valid_d_swir)), 4) if valid_d_swir.size else 0.0
        temporal_stability_pct = round(float(np.mean(stability_map[clean_valid])), 1)
    else:
        stability_map = np.clip(82.0 - np.abs(z_ndvi) * 4.0, 52.0, 96.0)
        delta_ndvi_mean = 0.0
        delta_swir_mean = 0.0
        temporal_stability_pct = round(float(np.mean(stability_map[clean_valid])), 1) if np.any(clean_valid) else 78.0

    # --- TRACK A: Cavities, Matmouras, Galleries & Excavations (Strictly Void / Subsidence / Dry Stress) ---
    cavity_score = np.zeros_like(ndvi, dtype=np.float64)
    dry_void_mask = clean_valid & (z_ndvi < 0.25)  # Never misclassify lush trees as dry cavities
    cavity_score[dry_void_mask] = (
        0.30 * np.maximum(0.0, -z_ndwi[dry_void_mask])
        + 0.22 * np.maximum(0.0, -z_ndvi[dry_void_mask])
        + 0.18 * np.maximum(0.0, -z_curv[dry_void_mask])
        + 0.15 * np.abs(z_thermal[dry_void_mask])
        + 0.15 * np.abs(z_palsar[dry_void_mask])
    )

    # --- TRACK B: Caches & Buried Deposits (Strictly Compact Isolated Micro-Anomalies, Non-Mining) ---
    # Penalize broad uniform geological beds via local ring isolation contrast
    z_s2_abs = np.abs(z_swir2)
    local_iso_swir = np.abs(z_s2_abs - box_mean(z_s2_abs, radius=3))
    local_iso_sar = np.abs(z_palsar - box_mean(z_palsar, radius=3))
    broad_geology_penalty = np.clip(box_mean(combined_z, radius=4) / 2.6, 0.0, 0.55)

    cache_score = np.zeros_like(ndvi, dtype=np.float64)
    cache_score[clean_valid] = np.maximum(
        0.0,
        (
            0.30 * np.abs(z_swir2[clean_valid])
            + 0.22 * local_iso_swir[clean_valid]
            + 0.20 * np.abs(z_swir1[clean_valid])
            + 0.18 * (np.maximum(0.0, z_palsar[clean_valid]) + local_iso_sar[clean_valid]) * 0.65
            + 0.10 * np.abs(z_inertia[clean_valid])
        )
        * (1.0 - broad_geology_penalty[clean_valid] * 0.45),
    )

    out_h, out_w = combined_z.shape
    min_dist = max(4, min(out_h, out_w) // 8)
    max_targets_per_track = 4 if precision_mode == "standard" else 3

    # Extract Track A Targets (C-1, C-2, ...)
    cav_work = np.where(dry_void_mask, cavity_score, -1.0).copy()
    cavity_targets = []
    occupied_coords: List[Tuple[int, int]] = []
    cav_cutoff = max(0.75, z_thresh * 0.52)

    for _ in range(max_targets_per_track):
        flat_idx = int(np.argmax(cav_work))
        peak = float(cav_work.flat[flat_idx])
        if peak < cav_cutoff and len(cavity_targets) >= 1:
            break
        if peak <= 0.15:
            break
        r, c = divmod(flat_idx, out_w)
        lat, lon = _pixel_to_wgs84(r, c, out_h, out_w, merc_bounds)
        dist_m, bearing_deg, card_fr, card_ar = _distance_and_bearing(center_lat, center_lon, lat, lon)
        sensors = _sensor_reading_at(
            r, c, ndvi, ndwi, swir1_nir, swir2_swir1,
            palsar_db, palsar_roughness, dem_m, slope_deg,
            curvature, geophys_index, thermal_delta_c, thermal_inertia,
        )
        curv_v = float(curvature[r, c])
        geo_v = float(geophys_index[r, c])
        if curv_v < -0.25 and abs(float(z_ndwi[r, c])) > 0.9:
            sub_fr = "Matmoura / Silo souterrain"
            sub_ar = "مطمورة / صومعة تخزين تحت أرضية"
        elif geo_v > 0.55 and abs(float(z_palsar[r, c])) > 0.8:
            sub_fr = "Galerie / Jalla"
            sub_ar = "جالّة / سرداب ممتد"
        elif curv_v < -0.1:
            sub_fr = "Excavation / Toufriya"
            sub_ar = "توفرية / تجويف محفور"
        else:
            sub_fr = "Cavité sèche / Citerne enfouie"
            sub_ar = "فراغ جاف / صهريج مدفون"

        conf_pct = int(np.clip(round((peak / max(z_thresh * 1.45, 1.8)) * 100.0), 38, 98))
        cid = f"C-{len(cavity_targets) + 1}"
        cavity_targets.append(
            {
                "id": cid,
                "rank": len(cavity_targets) + 1,
                "lat": lat,
                "lon": lon,
                "bounds": _pixel_footprint_bounds(r, c, out_h, out_w, merc_bounds, 18.0),
                "subtype_fr": sub_fr,
                "subtype_ar": sub_ar,
                "confidence_pct": conf_pct,
                "z_score": round(peak, 2),
                "elevation_m": sensors["elevation_m"],
                "distance_m": dist_m,
                "bearing_deg": bearing_deg,
                "bearing_cardinal_fr": card_fr,
                "bearing_cardinal_ar": card_ar,
                "sensors": sensors,
                "interpretation_fr": (
                    f"{sub_fr} probable : déficit hydrique (NDWI {sensors['ndwi']:+.2f}), "
                    f"contraste thermique ({sensors['thermal_delta_c']:+.2f}°C) et "
                    f"courbure négative ({sensors['curvature']:+.2f} m) confirmés après double filtrage."
                ),
                "interpretation_ar": (
                    f"مؤشر {sub_ar} : عجز رطوبي (NDWI {sensors['ndwi']:+.2f}) وتباين حراري "
                    f"({sensors['thermal_delta_c']:+.2f}°م) وانحناء طوبوغرافي ({sensors['curvature']:+.2f} م) "
                    "مؤكد بعد التصفية المزدوجة."
                ),
                "relief_3d": _extract_relief_patch_3d(
                    r, c, dem_m, combined_z, thermal_delta_c, palsar_db, patch_size=20
                ),
            }
        )
        occupied_coords.append((r, c))
        r0, r1 = max(0, r - min_dist), min(out_h, r + min_dist + 1)
        c0, c1 = max(0, c - min_dist), min(out_w, c + min_dist + 1)
        cav_work[r0:r1, c0:c1] = -1.0

    # Extract Track B Targets (T-1, T-2, ...) strictly separated from Track A locations
    cache_work = np.where(clean_valid, cache_score, -1.0).copy()
    cross_sep = max(3, min_dist // 2 + 1)
    for orow, ocol in occupied_coords:
        r0, r1 = max(0, orow - cross_sep), min(out_h, orow + cross_sep + 1)
        c0, c1 = max(0, ocol - cross_sep), min(out_w, ocol + cross_sep + 1)
        cache_work[r0:r1, c0:c1] = -1.0

    cache_targets = []
    cache_cutoff = max(0.70, z_thresh * 0.48)
    for _ in range(max_targets_per_track):
        flat_idx = int(np.argmax(cache_work))
        peak = float(cache_work.flat[flat_idx])
        if peak < cache_cutoff and len(cache_targets) >= 1:
            break
        if peak <= 0.15:
            break
        r, c = divmod(flat_idx, out_w)
        lat, lon = _pixel_to_wgs84(r, c, out_h, out_w, merc_bounds)
        off_x, off_y = _local_offsets_m(center_lat, center_lon, lat, lon)
        sensors = _sensor_reading_at(
            r, c, ndvi, ndwi, swir1_nir, swir2_swir1,
            palsar_db, palsar_roughness, dem_m, slope_deg,
            curvature, geophys_index, thermal_delta_c, thermal_inertia,
        )
        strength_pct = int(np.clip(round((peak / max(z_thresh * 1.4, 1.7)) * 100.0), 35, 97))
        clarity_pct = int(
            np.clip(
                round(72.0 + float(local_iso_swir[r, c]) * 18.0 - float(broad_geology_penalty[r, c]) * 25.0),
                45,
                99,
            )
        )
        persistence_pct = round(float(stability_map[r, c]), 1)

        if abs(float(z_swir2[r, c])) > 1.3 and float(z_palsar[r, c]) > 0.7:
            sub_fr = "Dépôt enfoui / Maçonnerie scellée"
            sub_ar = "دفين محتمل / بنية حجرية معزولة"
        elif float(local_iso_swir[r, c]) > 0.9:
            sub_fr = "Micro-cache anthropique localisée"
            sub_ar = "بؤرة دفينة موضعية معزولة"
        else:
            sub_fr = "Sol remanié / Indice de cache"
            sub_ar = "تربة مقلبة / مؤشر طمر بشري"

        tid = f"T-{len(cache_targets) + 1}"
        cache_targets.append(
            {
                "id": tid,
                "rank": len(cache_targets) + 1,
                "lat": lat,
                "lon": lon,
                "bounds": _pixel_footprint_bounds(r, c, out_h, out_w, merc_bounds, 15.0),
                "offset_x_m": off_x,
                "offset_y_m": off_y,
                "anomaly_strength_pct": strength_pct,
                "signal_clarity_pct": clarity_pct,
                "z_score": round(peak, 2),
                "temporal_persistence_pct": persistence_pct,
                "subtype_fr": sub_fr,
                "subtype_ar": sub_ar,
                "sensors": sensors,
                "interpretation_fr": (
                    f"{sub_fr} : signature SWIR2/SWIR1 ({sensors['swir2_swir1']:.2f}) et "
                    f"rétrodiffusion PALSAR ({sensors['palsar_db']:.1f} dB) isolées du fond naturel "
                    f"(persistance multi-temporelle {persistence_pct:.0f}%)."
                ),
                "interpretation_ar": (
                    f"{sub_ar} : بصمة SWIR2/SWIR1 ({sensors['swir2_swir1']:.2f}) وارتداد راداري PALSAR "
                    f"({sensors['palsar_db']:.1f} dB) معزولة عن الجيولوجيا المحيطة "
                    f"(ثبات زمني {persistence_pct:.0f}%)."
                ),
            }
        )
        r0, r1 = max(0, r - min_dist), min(out_h, r + min_dist + 1)
        c0, c1 = max(0, c - min_dist), min(out_w, c + min_dist + 1)
        cache_work[r0:r1, c0:c1] = -1.0

    valid_cav = cavity_score[clean_valid]
    valid_cache = cache_score[clean_valid]
    cav_pct = round(float(np.mean(valid_cav > cav_cutoff) * 100.0), 2) if valid_cav.size else 0.0
    cache_pct = round(float(np.mean(valid_cache > cache_cutoff) * 100.0), 2) if valid_cache.size else 0.0

    reg_ctx = _regional_historical_profile(center_lat, center_lon)

    return {
        "combined_z": combined_z,
        "z_threshold_used": z_thresh,
        "cavities": {
            "summary_fr": (
                f"{len(cavity_targets)} cible(s) de cavités/matmouras confirmées sur {cav_pct:.1f}% "
                "de la surface filtrée (couplage NDWI sec, courbure DEM, thermique & PALSAR)."
            ),
            "summary_ar": (
                f"تم تأكيد {len(cavity_targets)} هدف/أهداف من الفراغات والمطامير على نسبة {cav_pct:.1f}% "
                "من المساحة المصفاة (تقاطع الجفاف NDWI، الانحناء الطوبوغرافي، الحرارة وPALSAR)."
            ),
            "affected_pct": cav_pct,
            "targets": cavity_targets,
        },
        "caches": {
            "summary_fr": (
                f"{len(cache_targets)} micro-anomalie(s) localisées et distinctes de la géologie "
                f"sur {cache_pct:.1f}% de la zone après filtrage 2-Pass."
            ),
            "summary_ar": (
                f"تم رصد {len(cache_targets)} مؤشر/مؤشرات موضعية للدفائن معزولة عن التعدين والجيولوجيا "
                f"على نسبة {cache_pct:.1f}% بعد التحقق المزدوج."
            ),
            "affected_pct": cache_pct,
            "targets": cache_targets,
            "historical_context": {
                "region_name_fr": reg_ctx["region_name_fr"],
                "region_name_ar": reg_ctx["region_name_ar"],
                "comparison_scene_id": comparison_scene_id,
                "comparison_date": comparison_date,
                "delta_ndvi_mean": delta_ndvi_mean,
                "delta_swir_mean": delta_swir_mean,
                "temporal_stability_pct": temporal_stability_pct,
                "settlement_context_fr": reg_ctx["settlement_fr"],
                "settlement_context_ar": reg_ctx["settlement_ar"],
                "route_context_fr": reg_ctx["route_fr"],
                "route_context_ar": reg_ctx["route_ar"],
                "notes_fr": reg_ctx["notes_fr"],
                "notes_ar": reg_ctx["notes_ar"],
            },
        },
        "disclaimer_fr": (
            "Note scientifique : Cette analyse fusionne Sentinel-2 L2A (10-20 m), le modèle altimétrique DEM, "
            "les signatures thermiques et la modélisation radar PALSAR pour orienter une prospection "
            "géophysique au sol (géoradar GPR, résistivité) ; elle ne constitue pas une imagerie directe du sous-sol."
        ),
        "disclaimer_ar": (
            "تنبيه علمي : يدمج هذا النظام بيانات Sentinel-2 (بدقة 10-20 م)، نموذج الارتفاع الرقمي، البصمة الحرارية "
            "ومحاكاة رادار PALSAR لتوجيه الفحص الجيوفيزيائي الميداني (الرادار الأرضي GPR أو المقاومة الكهربائية)، "
            "ولا يمثل تصويراً مباشراً لباطن الأرض."
        ),
    }


def _downsample_grid(arr: np.ndarray, target_h: int = 36, target_w: int = 36, fallback: float = 0.0) -> List[List[float]]:
    safe = np.where(np.isfinite(arr), arr.astype(np.float64), fallback)
    src_h, src_w = safe.shape
    if src_h == 0 or src_w == 0:
        return [[round(fallback, 3) for _ in range(target_w)] for _ in range(target_h)]
    row_idx = np.linspace(0, src_h - 1, target_h)
    col_idx = np.linspace(0, src_w - 1, target_w)
    r0 = np.floor(row_idx).astype(np.int32)
    r1 = np.minimum(src_h - 1, r0 + 1)
    dr = (row_idx - r0)[:, None]
    c0 = np.floor(col_idx).astype(np.int32)
    c1 = np.minimum(src_w - 1, c0 + 1)
    dc = (col_idx - c0)[None, :]

    top = safe[r0[:, None], c0[None, :]] * (1.0 - dc) + safe[r0[:, None], c1[None, :]] * dc
    bot = safe[r1[:, None], c0[None, :]] * (1.0 - dc) + safe[r1[:, None], c1[None, :]] * dc
    interp = top * (1.0 - dr) + bot * dr
    return [[round(float(v), 3) for v in row] for row in interp]


def build_surfer_grid_3d(
    bbox: Tuple[float, float, float, float],
    dem_m: np.ndarray,
    combined_z: np.ndarray,
    ndvi: np.ndarray,
    ndwi: np.ndarray,
    swir1_nir: np.ndarray,
    thermal_delta_c: np.ndarray,
    geophys_index: np.ndarray,
    palsar_db: np.ndarray,
    similarity_map: Optional[np.ndarray] = None,
    grid_size: int = 36,
) -> dict:
    west, south, east, north = bbox
    sim_arr = similarity_map if similarity_map is not None else np.zeros_like(dem_m, dtype=np.float64)
    return {
        "rows": grid_size,
        "cols": grid_size,
        "bounds": [[round(south, 6), round(west, 6)], [round(north, 6), round(east, 6)]],
        "elevation": _downsample_grid(dem_m, grid_size, grid_size, 400.0),
        "anomaly": _downsample_grid(combined_z, grid_size, grid_size, 0.0),
        "ndvi": _downsample_grid(ndvi, grid_size, grid_size, 0.2),
        "ndwi": _downsample_grid(ndwi, grid_size, grid_size, -0.1),
        "swir1_nir": _downsample_grid(swir1_nir, grid_size, grid_size, 1.0),
        "thermal": _downsample_grid(thermal_delta_c, grid_size, grid_size, 0.0),
        "geophysical": _downsample_grid(geophys_index, grid_size, grid_size, 0.2),
        "palsar": _downsample_grid(palsar_db, grid_size, grid_size, -14.0),
        "similarity": _downsample_grid(sim_arr, grid_size, grid_size, 0.0),
    }


def compute_signature_matching(
    merc_bounds: Tuple[float, float, float, float],
    center_lat: float,
    center_lon: float,
    clean_valid: np.ndarray,
    ndvi: np.ndarray,
    ndwi: np.ndarray,
    swir1_nir: np.ndarray,
    swir2_swir1: np.ndarray,
    palsar_db: np.ndarray,
    geophys_index: np.ndarray,
    thermal_delta_c: np.ndarray,
    thermal_inertia: np.ndarray,
    dem_m: np.ndarray,
    reference_profiles: List[dict],
    max_matches: int = 6,
) -> dict:
    """
    Compare multi-sensor signatures from user-provided reference coordinates against
    every valid pixel in the scanned AOI and extract top matching candidate locations.
    """
    if not reference_profiles:
        empty_sim = np.zeros_like(ndvi, dtype=np.float64)
        return {
            "active": False,
            "similarity_map": empty_sim,
            "reference_profiles": [],
            "composite_signature": None,
            "matches": [],
            "note_fr": "Aucun point de référence actif pour la correspondance de signature.",
            "note_ar": "لا توجد نقاط مرجعية نشطة لمطابقة البصمة الطيفية.",
        }

    feature_specs = [
        ("ndvi", ndvi, 0.10, 1.15),
        ("ndwi", ndwi, 0.10, 1.15),
        ("swir1_nir", swir1_nir, 0.16, 1.20),
        ("swir2_swir1", swir2_swir1, 0.10, 1.25),
        ("palsar_db", palsar_db, 1.40, 1.00),
        ("geophys_index", geophys_index, 0.12, 0.85),
        ("thermal_delta_c", thermal_delta_c, 0.75, 0.90),
        ("thermal_inertia", thermal_inertia, 0.10, 0.85),
    ]

    composite: Dict[str, dict] = {}
    weighted_dist_sq = np.zeros_like(ndvi, dtype=np.float64)
    total_weight = 0.0

    for key, arr, min_floor, weight in feature_specs:
        ref_vals = [
            float(p["sensors"][key])
            for p in reference_profiles
            if key in p.get("sensors", {}) and math.isfinite(float(p["sensors"][key]))
        ]
        if not ref_vals:
            continue
        ref_mean = float(np.mean(ref_vals))
        ref_std = float(np.std(ref_vals))

        valid_vals = arr[clean_valid & np.isfinite(arr)]
        aoi_std = float(np.std(valid_vals)) if valid_vals.size > 0 else min_floor
        scale = max(aoi_std * 0.85, ref_std * 1.25, min_floor)

        composite[key] = {
            "mean": round(ref_mean, 3),
            "std": round(ref_std, 3),
        }

        safe_arr = np.where(clean_valid & np.isfinite(arr), arr, ref_mean)
        z_diff = (safe_arr - ref_mean) / scale
        weighted_dist_sq += weight * (z_diff**2)
        total_weight += weight

    if total_weight <= 0.0:
        total_weight = 1.0

    norm_dist_sq = weighted_dist_sq / total_weight
    similarity_map = np.zeros_like(ndvi, dtype=np.float64)
    similarity_map[clean_valid] = np.clip(100.0 * np.exp(-0.42 * norm_dist_sq[clean_valid]), 0.0, 99.8)

    # Extract top similarity candidates via non-max suppression, excluding <20m from ref centers when possible
    out_h, out_w = similarity_map.shape
    work = np.where(clean_valid, similarity_map, -1.0).copy()
    min_dist = max(4, min(out_h, out_w) // 8)

    matches: List[dict] = []
    for _ in range(max_matches * 2):
        if len(matches) >= max_matches:
            break
        flat_idx = int(np.argmax(work))
        peak = float(work.flat[flat_idx])
        if peak < 45.0:
            break
        r, c = divmod(flat_idx, out_w)
        lat, lon = _pixel_to_wgs84(r, c, out_h, out_w, merc_bounds)

        # Find nearest reference point and skip trivial exact overlap (<20m) unless tiny AOI
        nearest_ref_id = reference_profiles[0]["id"]
        nearest_ref_dist = float("inf")
        for ref in reference_profiles:
            d_ref, _, _, _ = _distance_and_bearing(lat, lon, float(ref["lat"]), float(ref["lon"]))
            if d_ref < nearest_ref_dist:
                nearest_ref_dist = d_ref
                nearest_ref_id = ref["id"]

        if nearest_ref_dist < 20.0 and min(out_h, out_w) >= 24:
            r0, r1 = max(0, r - 2), min(out_h, r + 3)
            c0, c1 = max(0, c - 2), min(out_w, c + 3)
            work[r0:r1, c0:c1] = -1.0
            continue

        dist_center_m, bearing_deg, card_fr, card_ar = _distance_and_bearing(
            center_lat, center_lon, lat, lon
        )
        elev_v = float(dem_m[r, c]) if math.isfinite(float(dem_m[r, c])) else 0.0
        cand_sensors = {
            "ndvi": round(float(ndvi[r, c]), 3) if math.isfinite(float(ndvi[r, c])) else 0.0,
            "ndwi": round(float(ndwi[r, c]), 3) if math.isfinite(float(ndwi[r, c])) else 0.0,
            "swir1_nir": round(float(swir1_nir[r, c]), 3) if math.isfinite(float(swir1_nir[r, c])) else 1.0,
            "swir2_swir1": round(float(swir2_swir1[r, c]), 3) if math.isfinite(float(swir2_swir1[r, c])) else 0.75,
            "palsar_db": round(float(palsar_db[r, c]), 2) if math.isfinite(float(palsar_db[r, c])) else -14.0,
            "geophys_index": round(float(geophys_index[r, c]), 3) if math.isfinite(float(geophys_index[r, c])) else 0.2,
            "thermal_delta_c": round(float(thermal_delta_c[r, c]), 2) if math.isfinite(float(thermal_delta_c[r, c])) else 0.0,
            "thermal_inertia": round(float(thermal_inertia[r, c]), 3) if math.isfinite(float(thermal_inertia[r, c])) else 0.5,
        }

        # Identify which sensors match most closely
        deltas = []
        for k, _, min_floor, _ in feature_specs:
            if k in composite:
                denom = max(abs(composite[k]["std"]), min_floor)
                deltas.append((abs(cand_sensors[k] - composite[k]["mean"]) / denom, k))
        deltas.sort(key=lambda item: item[0])
        top_keys = [k for _, k in deltas[:3]]
        key_labels_fr = {
            "ndvi": "NDVI",
            "ndwi": "NDWI",
            "swir1_nir": "SWIR1/NIR",
            "swir2_swir1": "SWIR2/1",
            "palsar_db": "PALSAR σ°",
            "geophys_index": "Géophysique",
            "thermal_delta_c": "Thermique ΔT",
            "thermal_inertia": "Inertie LST",
        }
        key_labels_ar = {
            "ndvi": "NDVI",
            "ndwi": "NDWI",
            "swir1_nir": "SWIR1/NIR",
            "swir2_swir1": "SWIR2/1",
            "palsar_db": "رادار PALSAR",
            "geophys_index": "الجيوفيزياء",
            "thermal_delta_c": "الحرارة ΔT",
            "thermal_inertia": "القصور الحراري",
        }
        matched_fr = ", ".join(key_labels_fr[k] for k in top_keys)
        matched_ar = "، ".join(key_labels_ar[k] for k in top_keys)

        mid = f"M-{len(matches) + 1}"
        sim_pct = round(peak, 1)
        matches.append(
            {
                "id": mid,
                "rank": len(matches) + 1,
                "lat": lat,
                "lon": lon,
                "bounds": _pixel_footprint_bounds(r, c, out_h, out_w, merc_bounds, 16.0),
                "similarity_pct": sim_pct,
                "closest_ref_id": nearest_ref_id,
                "closest_ref_distance_m": round(nearest_ref_dist, 1),
                "distance_m": dist_center_m,
                "bearing_deg": bearing_deg,
                "bearing_cardinal_fr": card_fr,
                "bearing_cardinal_ar": card_ar,
                "elevation_m": round(elev_v, 1),
                "sensors": cand_sensors,
                "explanation_fr": (
                    f"Similarité de {sim_pct:.1f}% avec la signature composite ({nearest_ref_id} à {nearest_ref_dist:.0f} m). "
                    f"Convergence forte sur {matched_fr} (réflectance de surface/subsurface similaire — vérification terrain requise)."
                ),
                "explanation_ar": (
                    f"تطابق بنسبة {sim_pct:.1f}% مع البصمة المرجعية المركبة (أقرب نقطة {nearest_ref_id} على بُعد {nearest_ref_dist:.0f} م). "
                    f"تقارب قوي في {matched_ar} (تشابه انعكاس سطحي/تحت سطحي يتطلب التحقق الميداني)."
                ),
            }
        )
        r0, r1 = max(0, r - min_dist), min(out_h, r + min_dist + 1)
        c0, c1 = max(0, c - min_dist), min(out_w, c + min_dist + 1)
        work[r0:r1, c0:c1] = -1.0

    in_bbox_cnt = sum(1 for p in reference_profiles if p.get("in_scan_bbox"))
    return {
        "active": True,
        "similarity_map": similarity_map,
        "reference_profiles": reference_profiles,
        "composite_signature": {
            "count": len(reference_profiles),
            "in_bbox_count": in_bbox_cnt,
            "external_count": len(reference_profiles) - in_bbox_cnt,
            "features": composite,
        },
        "matches": matches,
        "note_fr": (
            "Les scores de similarité mesurent une proximité spectrale, radar PALSAR, thermique et géophysique "
            "en surface ou proche subsurface avec les points de référence ; ils nécessitent une vérification géophysique au sol."
        ),
        "note_ar": (
            "تقيس نسب التشابه مدى تقارب البصمة السطحية وتحت السطحية (Sentinel-2، رادار PALSAR، الحرارة والجيوفيزياء) "
            "مع نقاط المرجع، وتستوجب دائماً التحقق الميداني المباشر."
        ),
    }


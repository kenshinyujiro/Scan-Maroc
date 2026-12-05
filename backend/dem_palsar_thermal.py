import hashlib
import io
import math
import urllib.request
from typing import Dict, Tuple

import numpy as np
from PIL import Image

TERRARIUM_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"


def box_mean(arr: np.ndarray, radius: int = 2) -> np.ndarray:
    """Fast pure-NumPy 2D box filter using reflect padding."""
    k = 2 * radius + 1
    padded = np.pad(arr.astype(np.float64), ((radius, radius), (radius, radius)), mode="reflect")
    # Sum over horizontal window then vertical window via integral image
    cs = np.cumsum(padded, axis=0)
    cs = np.vstack([np.zeros((1, cs.shape[1]), dtype=np.float64), cs])
    vert = cs[k:, :] - cs[:-k, :]

    cs2 = np.cumsum(vert, axis=1)
    cs2 = np.hstack([np.zeros((cs2.shape[0], 1), dtype=np.float64), cs2])
    horiz = cs2[:, k:] - cs2[:, :-k]
    return horiz / float(k * k)


def sobel_magnitude(arr: np.ndarray) -> np.ndarray:
    """Pure-NumPy Sobel edge magnitude."""
    p = np.pad(arr.astype(np.float64), ((1, 1), (1, 1)), mode="reflect")
    gx = (
        -p[:-2, :-2]
        + p[:-2, 2:]
        - 2.0 * p[1:-1, :-2]
        + 2.0 * p[1:-1, 2:]
        - p[2:, :-2]
        + p[2:, 2:]
    )
    gy = (
        -p[:-2, :-2]
        - 2.0 * p[:-2, 1:-1]
        - p[:-2, 2:]
        + p[2:, :-2]
        + 2.0 * p[2:, 1:-1]
        + p[2:, 2:]
    )
    return np.hypot(gx, gy)


def decode_terrarium_rgb(rgb: np.ndarray) -> np.ndarray:
    """Decode AWS Terrarium RGB tile pixels into elevation in meters."""
    r = rgb[..., 0].astype(np.float64)
    g = rgb[..., 1].astype(np.float64)
    b = rgb[..., 2].astype(np.float64)
    elev = (r * 256.0 + g + b / 256.0) - 32768.0
    return np.clip(elev, -450.0, 8850.0)


def _lat_lon_to_tile(lat: float, lon: float, zoom: int) -> Tuple[int, int]:
    lat_rad = math.radians(max(-85.0511, min(85.0511, lat)))
    n = 2.0**zoom
    xtile = int((lon + 180.0) / 360.0 * n)
    ytile = int((1.0 - math.asinh(math.tan(lat_rad)) / math.pi) / 2.0 * n)
    xtile = max(0, min(int(n) - 1, xtile))
    ytile = max(0, min(int(n) - 1, ytile))
    return xtile, ytile


def _tile_bounds_merc(xtile: int, ytile: int, zoom: int) -> Tuple[float, float, float, float]:
    """Return (minx, miny, maxx, maxy) in EPSG:3857 meters for a XYZ tile."""
    world_half = 20037508.342789244
    n = float(2**zoom)
    tile_span = (2.0 * world_half) / n
    minx = -world_half + xtile * tile_span
    maxx = minx + tile_span
    maxy = world_half - ytile * tile_span
    miny = maxy - tile_span
    return minx, miny, maxx, maxy


def _synthetic_dem_fallback(
    west: float, south: float, east: float, north: float, out_h: int, out_w: int
) -> np.ndarray:
    """Deterministic fallback relief if external Terrarium DEM fetch is unreachable."""
    seed_str = f"{west:.4f}_{south:.4f}_{east:.4f}_{north:.4f}"
    seed = int(hashlib.sha256(seed_str.encode("utf-8")).hexdigest()[:8], 16)
    rng = np.random.default_rng(seed)

    y = np.linspace(-1.0, 1.0, out_h)[:, None]
    x = np.linspace(-1.0, 1.0, out_w)[None, :]
    base_elev = 420.0 + abs(south - 31.0) * 180.0
    slope_plane = (rng.uniform(-18.0, 18.0) * x) + (rng.uniform(-18.0, 18.0) * y)
    undulation = (
        9.5 * np.sin(x * 3.1 + rng.uniform(0, 3.14))
        + 7.2 * np.cos(y * 2.7 + rng.uniform(0, 3.14))
        + 2.4 * np.sin((x + y) * 6.5)
    )
    micro = rng.normal(0.0, 0.35, size=(out_h, out_w))
    return base_elev + slope_plane + undulation + box_mean(micro, radius=1)


def fetch_terrarium_dem_grid(
    west: float,
    south: float,
    east: float,
    north: float,
    merc_bounds: Tuple[float, float, float, float],
    out_h: int,
    out_w: int,
) -> Tuple[np.ndarray, str]:
    """
    Stream AWS Terrarium DEM tiles covering [west, south, east, north], stitch,
    and bilinearly resample to match exact EPSG:3857 merc_bounds (out_h, out_w).
    """
    max_span = max(east - west, north - south)
    if max_span <= 0.04:
        zoom = 14
    elif max_span <= 0.16:
        zoom = 13
    else:
        zoom = 12

    x_min, y_max = _lat_lon_to_tile(south, west, zoom)
    x_max, y_min = _lat_lon_to_tile(north, east, zoom)

    # Cap tile count to 12 tiles max so DEM fetching stays fast
    while (x_max - x_min + 1) * (y_max - y_min + 1) > 12 and zoom > 10:
        zoom -= 1
        x_min, y_max = _lat_lon_to_tile(south, west, zoom)
        x_max, y_min = _lat_lon_to_tile(north, east, zoom)

    tile_cols = x_max - x_min + 1
    tile_rows = y_max - y_min + 1
    mosaic_elev = np.zeros((tile_rows * 256, tile_cols * 256), dtype=np.float64)

    try:
        for row_idx, yt in enumerate(range(y_min, y_max + 1)):
            for col_idx, xt in enumerate(range(x_min, x_max + 1)):
                url = TERRARIUM_URL.format(z=zoom, x=xt, y=yt)
                req = urllib.request.Request(
                    url,
                    headers={"User-Agent": "AtlasSatMaroc/3.0"},
                )
                with urllib.request.urlopen(req, timeout=5.0) as resp:
                    raw = resp.read()
                img = Image.open(io.BytesIO(raw)).convert("RGB")
                rgb = np.array(img)
                elev_tile = decode_terrarium_rgb(rgb)
                r0 = row_idx * 256
                c0 = col_idx * 256
                mosaic_elev[r0 : r0 + 256, c0 : c0 + 256] = elev_tile

        mosaic_minx, _, _, mosaic_maxy = _tile_bounds_merc(x_min, y_min, zoom)
        _, mosaic_miny, mosaic_maxx, _ = _tile_bounds_merc(x_max, y_max, zoom)

        ao_minx, ao_miny, ao_maxx, ao_maxy = merc_bounds
        m_w = mosaic_cols = tile_cols * 256
        m_h = mosaic_rows = tile_rows * 256

        px_left = ((ao_minx - mosaic_minx) / max(mosaic_maxx - mosaic_minx, 1e-6)) * m_w
        px_right = ((ao_maxx - mosaic_minx) / max(mosaic_maxx - mosaic_minx, 1e-6)) * m_w
        px_top = ((mosaic_maxy - ao_maxy) / max(mosaic_maxy - mosaic_miny, 1e-6)) * m_h
        px_bottom = ((mosaic_maxy - ao_miny) / max(mosaic_maxy - mosaic_miny, 1e-6)) * m_h

        px_left = max(0.0, min(float(mosaic_cols - 1), px_left))
        px_right = max(px_left + 1.0, min(float(mosaic_cols), px_right))
        px_top = max(0.0, min(float(mosaic_rows - 1), px_top))
        px_bottom = max(px_top + 1.0, min(float(mosaic_rows), px_bottom))

        # Bilinear resampling directly on float32 elevation array
        elev_img = Image.fromarray(mosaic_elev.astype(np.float32), mode="F")
        resampled = elev_img.transform(
            (out_w, out_h),
            Image.Transform.EXTENT,
            (px_left, px_top, px_right, px_bottom),
            resample=Image.Resampling.BILINEAR,
        )
        dem_arr = np.array(resampled, dtype=np.float64)
        if not np.all(np.isfinite(dem_arr)):
            dem_arr = np.nan_to_num(dem_arr, nan=float(np.nanmedian(mosaic_elev)))
        return dem_arr, f"aws_terrarium_z{zoom}"
    except Exception:
        return _synthetic_dem_fallback(west, south, east, north, out_h, out_w), "synthetic_fallback"


def compute_geophysical_derivatives(
    dem_m: np.ndarray,
    west: float,
    south: float,
    east: float,
    north: float,
    merc_bounds: Tuple[float, float, float, float],
) -> Dict[str, np.ndarray]:
    """Compute slope (deg), aspect (rad), TPI curvature, lineament index, and geophysical potential."""
    out_h, out_w = dem_m.shape
    minx, miny, maxx, maxy = merc_bounds
    cos_lat = max(math.cos(math.radians((south + north) / 2.0)), 0.2)

    pixel_x_m = max(((maxx - minx) / max(out_w, 1)) * cos_lat, 1.0)
    pixel_y_m = max(((maxy - miny) / max(out_h, 1)) * cos_lat, 1.0)

    dz_dy, dz_dx = np.gradient(dem_m, pixel_y_m, pixel_x_m)
    slope_deg = np.degrees(np.arctan(np.hypot(dz_dx, dz_dy)))
    aspect_rad = np.arctan2(-dz_dy, dz_dx)

    # Topographic Position Index (TPI micro-relief curvature relative to 5x5 local neighborhood)
    local_elev = box_mean(dem_m, radius=2)
    curvature = dem_m - local_elev

    # Structural lineament & micro-relief edge energy
    edge_elev = sobel_magnitude(curvature)
    edge_scale = max(float(np.percentile(edge_elev, 95)), 1e-3)
    lineament_index = np.clip(edge_elev / edge_scale, 0.0, 1.0)

    curv_scale = max(float(np.std(curvature)), 0.05)
    curv_norm = np.clip(np.abs(curvature) / (2.5 * curv_scale), 0.0, 1.0)
    slope_disc = np.clip(np.abs(slope_deg - box_mean(slope_deg, radius=2)) / 12.0, 0.0, 1.0)

    geophys_index = np.clip(
        0.45 * curv_norm + 0.35 * lineament_index + 0.20 * slope_disc, 0.0, 1.0
    )

    return {
        "slope_deg": slope_deg,
        "aspect_rad": aspect_rad,
        "curvature": curvature,
        "lineament_index": lineament_index,
        "geophys_index": geophys_index,
    }


def compute_palsar_model(
    slope_deg: np.ndarray,
    aspect_rad: np.ndarray,
    ndvi: np.ndarray,
    ndwi: np.ndarray,
    swir1_nir: np.ndarray,
    swir2_swir1: np.ndarray,
    geophys_index: np.ndarray,
    valid_mask: np.ndarray,
) -> Tuple[np.ndarray, np.ndarray, str]:
    """
    Model ALOS PALSAR L-band (~23.6 cm) SAR backscatter (sigma-0 in dB) & surface roughness.
    Combines terrain incidence geometry, dry subsurface penetration, dielectric moisture,
    and structural corner/lineament scattering.
    """
    # Typical PALSAR-2 ascending look geometry: ~34.3 deg incidence from East-Southeast
    inc_nominal = math.radians(34.3)
    radar_az = math.radians(102.0)
    slope_rad = np.radians(np.clip(slope_deg, 0.0, 65.0))
    local_cos_inc = (
        math.cos(inc_nominal) * np.cos(slope_rad)
        + math.sin(inc_nominal) * np.sin(slope_rad) * np.cos(radar_az - aspect_rad)
    )
    local_cos_inc = np.clip(local_cos_inc, 0.15, 0.99)
    topo_db = 4.2 * (local_cos_inc - math.cos(inc_nominal))

    # Local dielectric & geometric roughness via 3x3 local variance of SWIR & NDVI
    s1_safe = np.where(valid_mask, swir1_nir, 1.0)
    s2_safe = np.where(valid_mask, swir2_swir1, 0.75)
    ndvi_safe = np.where(valid_mask, ndvi, 0.2)
    ndwi_safe = np.where(valid_mask, ndwi, -0.1)

    tex_s1 = np.abs(s1_safe - box_mean(s1_safe, radius=1))
    tex_s2 = np.abs(s2_safe - box_mean(s2_safe, radius=1))
    edge_struct = sobel_magnitude(s2_safe)
    edge_norm = np.clip(edge_struct / max(float(np.percentile(edge_struct, 95)), 1e-3), 0.0, 1.0)

    roughness_raw = np.clip(
        0.40 * np.clip(tex_s1 * 4.5, 0.0, 1.0)
        + 0.30 * np.clip(tex_s2 * 6.0, 0.0, 1.0)
        + 0.30 * np.clip(geophys_index * 1.1, 0.0, 1.0),
        0.0,
        1.0,
    )

    # Dry subsurface L-band penetration contrast + canopy volume scattering + corner reflector term
    dryness = np.clip(-ndwi_safe, -0.4, 0.6)
    canopy_vol = np.clip(ndvi_safe, 0.0, 0.8) * 3.8
    angular_scatter = (roughness_raw * 5.4) + (edge_norm * 2.6) - (dryness * 2.2)

    palsar_db = -14.8 + topo_db + canopy_vol + angular_scatter
    palsar_db = np.clip(palsar_db, -22.5, -3.5)
    palsar_db = np.where(valid_mask, palsar_db, np.nan)

    palsar_roughness = np.where(valid_mask, roughness_raw, np.nan)
    return palsar_db, palsar_roughness, "palsar_lband_hybrid_model"


def compute_thermal_lst_model(
    dem_m: np.ndarray,
    slope_deg: np.ndarray,
    aspect_rad: np.ndarray,
    green: np.ndarray,
    red: np.ndarray,
    nir: np.ndarray,
    swir1: np.ndarray,
    ndvi: np.ndarray,
    ndwi: np.ndarray,
    valid_mask: np.ndarray,
    sun_azimuth_deg: float | None,
    sun_elevation_deg: float | None,
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Model diurnal Land Surface Temperature contrast (Delta LST in °C) and relative thermal inertia.
    Detects dry subsurface air voids or compacted buried stone retaining/releasing heat differently.
    """
    g_s = np.where(valid_mask, green.astype(np.float64), 1000.0)
    r_s = np.where(valid_mask, red.astype(np.float64), 1000.0)
    n_s = np.where(valid_mask, nir.astype(np.float64), 2000.0)
    s1_s = np.where(valid_mask, swir1.astype(np.float64), 2000.0)

    # Sentinel-2 L2A reflectance scale (~10000)
    albedo = np.clip((0.22 * g_s + 0.25 * r_s + 0.33 * n_s + 0.20 * s1_s) / 10000.0, 0.04, 0.65)

    az_rad = math.radians(sun_azimuth_deg if sun_azimuth_deg is not None else 152.0)
    el_rad = math.radians(sun_elevation_deg if sun_elevation_deg is not None else 45.0)
    slope_rad = np.radians(np.clip(slope_deg, 0.0, 65.0))
    cos_solar = (
        math.sin(el_rad) * np.cos(slope_rad)
        + math.cos(el_rad) * np.sin(slope_rad) * np.cos(az_rad - aspect_rad)
    )
    cos_solar = np.clip(cos_solar, 0.05, 1.0)

    mean_elev = float(np.mean(dem_m[valid_mask])) if np.any(valid_mask) else float(np.mean(dem_m))
    elev_lapse = -0.0065 * (dem_m - mean_elev)

    ndvi_s = np.where(valid_mask, ndvi, 0.2)
    ndwi_s = np.where(valid_mask, ndwi, -0.1)

    # Low albedo + low moisture + high solar illumination raises daytime LST; dense vegetation cools
    raw_lst_rel = (
        (1.0 - albedo) * 6.5
        + (cos_solar - float(np.mean(cos_solar))) * 4.2
        - ndvi_s * 5.8
        - ndwi_s * 3.4
        + elev_lapse
    )

    if np.any(valid_mask):
        baseline = float(np.mean(raw_lst_rel[valid_mask]))
    else:
        baseline = 0.0
    thermal_delta_c = np.clip(raw_lst_rel - baseline, -4.5, 4.5)
    thermal_delta_c = np.where(valid_mask, thermal_delta_c, np.nan)

    # Apparent thermal inertia proxy (high for dense stone/masonry, lower for loose dry soil/void air)
    local_t_contrast = np.abs(
        np.where(valid_mask, thermal_delta_c, 0.0)
        - box_mean(np.where(valid_mask, thermal_delta_c, 0.0), radius=2)
    )
    thermal_inertia = np.clip(
        0.52 + (albedo - 0.18) * 0.65 - (ndvi_s * 0.20) + local_t_contrast * 0.14,
        0.05,
        0.98,
    )
    thermal_inertia = np.where(valid_mask, thermal_inertia, np.nan)

    return thermal_delta_c, thermal_inertia

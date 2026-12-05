import os
import time
import uuid
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import numpy as np
from pydantic import BaseModel, Field
from pyproj import Transformer
from pystac_client import Client
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds as transform_from_bounds
from rasterio.vrt import WarpedVRT
from rasterio.warp import transform_bounds

from backend.dem_palsar_thermal import (
    compute_geophysical_derivatives,
    compute_palsar_model,
    compute_thermal_lst_model,
    fetch_terrarium_dem_grid,
)
from backend.indices import (
    PrecisionModeType,
    _sensor_reading_at,
    apply_pass1_filters,
    build_surfer_grid_3d,
    compute_bbox_overlap_ratio,
    compute_output_shape,
    compute_signature_matching,
    compute_spectral_index,
    compute_stats_and_anomalies,
    compute_zscore_map,
    render_transparent_overlay_png,
    run_pass2_consensus,
    validate_bbox,
)

_WGS84_TO_MERC = Transformer.from_crs("EPSG:4326", "EPSG:3857", always_xy=True)

STAC_URL = "https://earth-search.aws.element84.com/v1"
COLLECTION_ID = "sentinel-2-l2a"

GDAL_ENV = {
    "GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR",
    "CPL_VSIL_CURL_ALLOWED_EXTENSIONS": ".tif,.TIF",
    "GDAL_HTTP_TIMEOUT": "30",
    "GDAL_HTTP_MAX_RETRY": "2",
    "VSI_CACHE": "TRUE",
    "VSI_CACHE_SIZE": "67108864",
}

SCAN_SESSIONS: Dict[str, Dict[str, Any]] = {}
SESSION_TTL_SEC = 900.0
MAX_SESSIONS = 16

app = FastAPI(title="AtlasSat Maroc Multi-Sensor API", version="3.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ReferencePointInput(BaseModel):
    lat: float = Field(..., ge=-89.9, le=89.9)
    lon: float = Field(..., ge=-179.9, le=179.9)
    label: Optional[str] = None


class AnalyzePass1Request(BaseModel):
    bbox: List[float] = Field(..., min_length=4, max_length=4)
    start_date: str
    end_date: str
    max_cloud_cover: float = Field(default=20.0, ge=0.0, le=100.0)
    precision_mode: PrecisionModeType = "high_precision"
    scene_id: Optional[str] = None
    reference_points: Optional[List[ReferencePointInput]] = None


class AnalyzePass2Request(BaseModel):
    scan_id: str
    precision_mode: Optional[PrecisionModeType] = None


def _prune_sessions() -> None:
    now = time.time()
    expired = [k for k, v in SCAN_SESSIONS.items() if now - v.get("created_at", 0.0) > SESSION_TTL_SEC]
    for k in expired:
        SCAN_SESSIONS.pop(k, None)
    while len(SCAN_SESSIONS) >= MAX_SESSIONS:
        oldest_key = min(SCAN_SESSIONS, key=lambda k: SCAN_SESSIONS[k].get("created_at", 0.0))
        SCAN_SESSIONS.pop(oldest_key, None)


def _extract_scene_summary(item) -> dict:
    props = item.properties or {}
    mgrs_code = props.get("grid:code") or ""
    if not mgrs_code and "mgrs:utm_zone" in props:
        mgrs_code = f"{props.get('mgrs:utm_zone', '')}{props.get('mgrs:latitude_band', '')}{props.get('mgrs:grid_square', '')}"

    return {
        "id": item.id,
        "datetime": props.get("datetime"),
        "cloud_cover": round(float(props.get("eo:cloud_cover", 0.0)), 2),
        "platform": props.get("platform") or "sentinel-2",
        "constellation": props.get("constellation") or "sentinel-2",
        "mgrs_tile": mgrs_code or (item.id.split("_")[1] if "_" in item.id else "N/A"),
        "sun_elevation": round(float(props.get("view:sun_elevation", 0.0)), 1)
        if props.get("view:sun_elevation") is not None
        else None,
        "sun_azimuth": round(float(props.get("view:sun_azimuth", 0.0)), 1)
        if props.get("view:sun_azimuth") is not None
        else None,
        "bbox": item.bbox,
        "thumbnail": item.assets["thumbnail"].href if "thumbnail" in item.assets else None,
    }


def _read_warped_band_window(
    asset_href: str,
    merc_bounds: tuple,
    out_h: int,
    out_w: int,
    resampling_mode: Resampling = Resampling.bilinear,
) -> tuple:
    dst_transform = transform_from_bounds(*merc_bounds, width=out_w, height=out_h)
    with rasterio.open(asset_href) as src:
        src_epsg = str(src.crs) if src.crs else None
        src_nd = src.nodata if src.nodata is not None else 0
        with WarpedVRT(
            src,
            crs="EPSG:3857",
            transform=dst_transform,
            width=out_w,
            height=out_h,
            resampling=resampling_mode,
            src_nodata=src_nd,
            nodata=0,
        ) as vrt:
            arr = vrt.read(1)
            return arr, src_epsg


def _sample_external_reference_point(
    lat: float,
    lon: float,
    selected_item,
    sun_azimuth: Optional[float],
    sun_elevation: Optional[float],
) -> Optional[dict]:
    """Sample a compact 9x9 window (~90m) around an external reference coordinate from selected_item."""
    dlat = 45.0 / 111320.0
    dlon = 45.0 / max(111320.0 * abs(float(np.cos(np.deg2rad(lat)))), 10000.0)
    rw, rs, re, rn = lon - dlon, lat - dlat, lon + dlon, lat + dlat
    merc_pt_bounds = transform_bounds("EPSG:4326", "EPSG:3857", rw, rs, re, rn)
    win_sz = 9
    try:
        with rasterio.Env(**GDAL_ENV):
            g_arr, _ = _read_warped_band_window(selected_item.assets["green"].href, merc_pt_bounds, win_sz, win_sz)
            r_arr, _ = _read_warped_band_window(selected_item.assets["red"].href, merc_pt_bounds, win_sz, win_sz)
            n_arr, _ = _read_warped_band_window(selected_item.assets["nir"].href, merc_pt_bounds, win_sz, win_sz)
            s1_arr, _ = _read_warped_band_window(selected_item.assets["swir16"].href, merc_pt_bounds, win_sz, win_sz)
            s2_arr, _ = _read_warped_band_window(selected_item.assets["swir22"].href, merc_pt_bounds, win_sz, win_sz)

        ndvi_p, v1 = compute_spectral_index("ndvi", n_arr, r_arr)
        ndwi_p, v2 = compute_spectral_index("ndwi", g_arr, n_arr)
        s1n_p, v3 = compute_spectral_index("swir1_nir", s1_arr, n_arr)
        s21_p, v4 = compute_spectral_index("swir2_swir1", s2_arr, s1_arr)
        v_all = v1 & v2 & v3 & v4
        if int(np.count_nonzero(v_all)) == 0:
            return None

        dem_p, _ = fetch_terrarium_dem_grid(rw, rs, re, rn, merc_pt_bounds, win_sz, win_sz)
        geo_p = compute_geophysical_derivatives(dem_p, rw, rs, re, rn, merc_pt_bounds)
        pal_p, pal_r_p, _ = compute_palsar_model(
            geo_p["slope_deg"],
            geo_p["aspect_rad"],
            ndvi_p,
            ndwi_p,
            s1n_p,
            s21_p,
            geo_p["geophys_index"],
            v_all,
        )
        thm_dc, thm_in = compute_thermal_lst_model(
            dem_p,
            geo_p["slope_deg"],
            geo_p["aspect_rad"],
            g_arr,
            r_arr,
            n_arr,
            s1_arr,
            ndvi_p,
            ndwi_p,
            v_all,
            sun_azimuth,
            sun_elevation,
        )
        cr = cc = win_sz // 2
        if not v_all[cr, cc]:
            ys, xs = np.where(v_all)
            cr, cc = int(ys[0]), int(xs[0])
        return _sensor_reading_at(
            cr, cc,
            ndvi_p, ndwi_p, s1n_p, s21_p,
            pal_p, pal_r_p, dem_p,
            geo_p["slope_deg"], geo_p["curvature"], geo_p["geophys_index"],
            thm_dc, thm_in,
        )
    except Exception:
        return None


def _execute_pass1(req: AnalyzePass1Request) -> tuple[dict, dict]:
    t0 = time.perf_counter()
    try:
        west, south, east, north = validate_bbox(req.bbox)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if req.start_date > req.end_date:
        raise HTTPException(
            status_code=400,
            detail="La date de début doit être antérieure ou égale à la date de fin.",
        )

    datetime_range = f"{req.start_date}T00:00:00Z/{req.end_date}T23:59:59Z"

    try:
        catalog = Client.open(STAC_URL)
        search = catalog.search(
            collections=[COLLECTION_ID],
            bbox=[west, south, east, north],
            datetime=datetime_range,
            query={"eo:cloud_cover": {"lte": req.max_cloud_cover}},
            max_items=12,
        )
        items = list(search.items())
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Erreur lors de la requête STAC Element84 : {str(exc)}",
        )

    if not items:
        raise HTTPException(
            status_code=404,
            detail=(
                f"Aucune scène Sentinel-2 L2A trouvée entre le {req.start_date} et le {req.end_date} "
                f"avec ≤ {req.max_cloud_cover:.0f}% de couverture nuageuse pour cette zone."
            ),
        )

    items.sort(
        key=lambda it: (
            -round(compute_bbox_overlap_ratio(it.bbox, (west, south, east, north)), 1),
            float((it.properties or {}).get("eo:cloud_cover", 100.0)),
            -(
                int("".join(filter(str.isdigit, str((it.properties or {}).get("datetime", "0"))[:10])) or 0)
            ),
        )
    )

    selected_item = items[0]
    if req.scene_id:
        for it in items:
            if it.id == req.scene_id:
                selected_item = it
                break

    required_bands = ("green", "red", "nir", "swir16", "swir22")
    missing = [b for b in required_bands if b not in selected_item.assets]
    if missing:
        raise HTTPException(
            status_code=422,
            detail=f"Bandes Sentinel-2 requises absentes ({', '.join(missing)}) pour {selected_item.id}.",
        )

    out_h, out_w = compute_output_shape(west, south, east, north)
    merc_bounds = transform_bounds("EPSG:4326", "EPSG:3857", west, south, east, north)

    try:
        with rasterio.Env(**GDAL_ENV):
            green_arr, src_crs = _read_warped_band_window(
                selected_item.assets["green"].href, merc_bounds, out_h, out_w
            )
            red_arr, _ = _read_warped_band_window(
                selected_item.assets["red"].href, merc_bounds, out_h, out_w
            )
            nir_arr, _ = _read_warped_band_window(
                selected_item.assets["nir"].href, merc_bounds, out_h, out_w
            )
            swir1_arr, _ = _read_warped_band_window(
                selected_item.assets["swir16"].href, merc_bounds, out_h, out_w
            )
            swir2_arr, _ = _read_warped_band_window(
                selected_item.assets["swir22"].href, merc_bounds, out_h, out_w
            )
            scl_arr = None
            if "scl" in selected_item.assets:
                scl_arr, _ = _read_warped_band_window(
                    selected_item.assets["scl"].href,
                    merc_bounds,
                    out_h,
                    out_w,
                    resampling_mode=Resampling.nearest,
                )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Échec du streaming COG Sentinel-2 ({selected_item.id}) : {str(exc)}",
        )

    try:
        ndvi_arr, valid_ndvi = compute_spectral_index("ndvi", nir_arr, red_arr)
        ndwi_arr, valid_ndwi = compute_spectral_index("ndwi", green_arr, nir_arr)
        swir1_nir_arr, valid_swir1 = compute_spectral_index("swir1_nir", swir1_arr, nir_arr)
        swir2_swir1_arr, valid_swir2 = compute_spectral_index("swir2_swir1", swir2_arr, swir1_arr)

        base_valid = valid_ndvi & valid_ndwi & valid_swir1 & valid_swir2
        if int(base_valid.sum()) == 0:
            raise ValueError("Aucun pixel multi-spectral valide dans la zone sélectionnée.")

        dem_m, dem_source = fetch_terrarium_dem_grid(
            west, south, east, north, merc_bounds, out_h, out_w
        )
        geo = compute_geophysical_derivatives(dem_m, west, south, east, north, merc_bounds)

        scene_meta = _extract_scene_summary(selected_item)
        scene_meta["crs"] = src_crs or "UTM"
        scene_meta["dimensions"] = {"width": out_w, "height": out_h}
        scene_meta["bands_used"] = list(required_bands) + (["scl"] if scl_arr is not None else [])

        palsar_db, palsar_roughness, palsar_mode = compute_palsar_model(
            geo["slope_deg"],
            geo["aspect_rad"],
            ndvi_arr,
            ndwi_arr,
            swir1_nir_arr,
            swir2_swir1_arr,
            geo["geophys_index"],
            base_valid,
        )

        thermal_delta_c, thermal_inertia = compute_thermal_lst_model(
            dem_m,
            geo["slope_deg"],
            geo["aspect_rad"],
            green_arr,
            red_arr,
            nir_arr,
            swir1_arr,
            ndvi_arr,
            ndwi_arr,
            base_valid,
            scene_meta.get("sun_azimuth"),
            scene_meta.get("sun_elevation"),
        )

        raw_hint = np.sqrt(
            (
                compute_zscore_map(ndvi_arr, base_valid) ** 2
                + compute_zscore_map(ndwi_arr, base_valid) ** 2
                + compute_zscore_map(swir1_nir_arr, base_valid) ** 2
                + compute_zscore_map(swir2_swir1_arr, base_valid) ** 2
            )
            / 4.0
        )

        filt = apply_pass1_filters(base_valid, scl_arr, geo["slope_deg"], ndwi_arr, raw_hint)
        if int(np.count_nonzero(filt["clean_mask"])) == 0:
            raise ValueError("Tous les pixels ont été masqués par le filtrage nuages/eau.")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    # Extract multi-sensor profiles at any user-supplied reference points
    reference_profiles: List[dict] = []
    if req.reference_points:
        minx, miny, maxx, maxy = merc_bounds
        for idx, pt in enumerate(req.reference_points[:20]):
            rid = pt.label.strip() if pt.label and pt.label.strip() else f"R-{idx + 1}"
            in_bbox = (west <= pt.lon <= east) and (south <= pt.lat <= north)
            sensors_pt = None
            if in_bbox:
                px, py = _WGS84_TO_MERC.transform(pt.lon, pt.lat)
                col_f = ((px - minx) / max(maxx - minx, 1e-6)) * out_w
                row_f = ((maxy - py) / max(maxy - miny, 1e-6)) * out_h
                rr = int(np.clip(round(row_f - 0.5), 0, out_h - 1))
                cc = int(np.clip(round(col_f - 0.5), 0, out_w - 1))
                if not base_valid[rr, cc]:
                    ys, xs = np.where(base_valid)
                    if ys.size > 0:
                        nearest = int(np.argmin((ys - rr) ** 2 + (xs - cc) ** 2))
                        rr, cc = int(ys[nearest]), int(xs[nearest])
                if base_valid[rr, cc]:
                    sensors_pt = _sensor_reading_at(
                        rr, cc,
                        ndvi_arr, ndwi_arr, swir1_nir_arr, swir2_swir1_arr,
                        palsar_db, palsar_roughness, dem_m,
                        geo["slope_deg"], geo["curvature"], geo["geophys_index"],
                        thermal_delta_c, thermal_inertia,
                    )
            else:
                sensors_pt = _sample_external_reference_point(
                    pt.lat,
                    pt.lon,
                    selected_item,
                    scene_meta.get("sun_azimuth"),
                    scene_meta.get("sun_elevation"),
                )

            if sensors_pt is not None:
                reference_profiles.append(
                    {
                        "id": rid,
                        "lat": round(pt.lat, 7),
                        "lon": round(pt.lon, 7),
                        "in_scan_bbox": in_bbox,
                        "elevation_m": sensors_pt["elevation_m"],
                        "sensors": sensors_pt,
                    }
                )

    duration_s = round(time.perf_counter() - t0, 2)
    candidate_scenes = [_extract_scene_summary(it) for it in items[:8]]

    # Find secondary comparison item (different date, >= 0.7 overlap) for Pass 2 multi-temporal check
    comparison_item = None
    sel_date = str(scene_meta.get("datetime") or "")[:10]
    for it in items:
        it_date = str((it.properties or {}).get("datetime", ""))[:10]
        if it.id != selected_item.id and it_date != sel_date:
            if compute_bbox_overlap_ratio(it.bbox, (west, south, east, north)) >= 0.7:
                comparison_item = it
                break

    scan_id = str(uuid.uuid4())
    session_state = {
        "created_at": time.time(),
        "bbox": (west, south, east, north),
        "merc_bounds": merc_bounds,
        "out_h": out_h,
        "out_w": out_w,
        "precision_mode": req.precision_mode,
        "scene_meta": scene_meta,
        "candidate_scenes": candidate_scenes,
        "comparison_item": comparison_item,
        "reference_profiles": reference_profiles,
        "clean_valid": filt["clean_mask"],
        "ndvi": ndvi_arr,
        "ndwi": ndwi_arr,
        "swir1_nir": swir1_nir_arr,
        "swir2_swir1": swir2_swir1_arr,
        "valid_ndvi": valid_ndvi & filt["clean_mask"],
        "valid_ndwi": valid_ndwi & filt["clean_mask"],
        "valid_swir1": valid_swir1 & filt["clean_mask"],
        "valid_swir2": valid_swir2 & filt["clean_mask"],
        "dem_m": dem_m,
        "slope_deg": geo["slope_deg"],
        "curvature": geo["curvature"],
        "geophys_index": geo["geophys_index"],
        "palsar_db": palsar_db,
        "palsar_roughness": palsar_roughness,
        "thermal_delta_c": thermal_delta_c,
        "thermal_inertia": thermal_inertia,
        "filtering_pass1": {
            "cloud_filtered_pct": filt["cloud_filtered_pct"],
            "slope_filtered_pct": filt["slope_filtered_pct"],
            "water_filtered_pct": filt["water_filtered_pct"],
            "speckle_removed_pct": filt["speckle_removed_pct"],
            "pass1_raw_candidates": filt["pass1_raw_candidates"],
            "dem_source": dem_source,
            "palsar_mode": palsar_mode,
            "duration_s": duration_s,
        },
    }

    pass1_resp = {
        "scan_id": scan_id,
        "scene": scene_meta,
        "candidate_scenes": candidate_scenes,
        "filtering_pass1": session_state["filtering_pass1"],
    }
    return session_state, pass1_resp


def _execute_pass2(session: dict, precision_override: Optional[PrecisionModeType] = None) -> dict:
    t0 = time.perf_counter()
    precision_mode: PrecisionModeType = precision_override or session["precision_mode"]
    west, south, east, north = session["bbox"]
    center_lat = (south + north) / 2.0
    center_lon = (west + east) / 2.0
    merc_bounds = session["merc_bounds"]
    out_h, out_w = session["out_h"], session["out_w"]

    delta_ndvi_map = None
    delta_swir_map = None
    comp_scene_id = None
    comp_date = None

    comp_item = session.get("comparison_item")
    if comp_item is not None and all(b in comp_item.assets for b in ("red", "nir", "swir16")):
        try:
            with rasterio.Env(**GDAL_ENV):
                c_red, _ = _read_warped_band_window(
                    comp_item.assets["red"].href, merc_bounds, out_h, out_w
                )
                c_nir, _ = _read_warped_band_window(
                    comp_item.assets["nir"].href, merc_bounds, out_h, out_w
                )
                c_swir1, _ = _read_warped_band_window(
                    comp_item.assets["swir16"].href, merc_bounds, out_h, out_w
                )
            c_ndvi, c_v_ndvi = compute_spectral_index("ndvi", c_nir, c_red)
            c_s1n, c_v_s1n = compute_spectral_index("swir1_nir", c_swir1, c_nir)
            both_v = session["clean_valid"] & c_v_ndvi & c_v_s1n
            if int(np.count_nonzero(both_v)) > 20:
                delta_ndvi_map = np.where(both_v, session["ndvi"] - c_ndvi, 0.0)
                delta_swir_map = np.where(both_v, session["swir1_nir"] - c_s1n, 0.0)
                comp_scene_id = comp_item.id
                comp_date = str((comp_item.properties or {}).get("datetime", ""))[:10]
        except Exception:
            delta_ndvi_map = None
            delta_swir_map = None

    clean_valid = session["clean_valid"]
    consensus = run_pass2_consensus(
        merc_bounds=merc_bounds,
        center_lat=center_lat,
        center_lon=center_lon,
        clean_valid=clean_valid,
        ndvi=session["ndvi"],
        ndwi=session["ndwi"],
        swir1_nir=session["swir1_nir"],
        swir2_swir1=session["swir2_swir1"],
        palsar_db=session["palsar_db"],
        palsar_roughness=session["palsar_roughness"],
        dem_m=session["dem_m"],
        slope_deg=session["slope_deg"],
        curvature=session["curvature"],
        geophys_index=session["geophys_index"],
        thermal_delta_c=session["thermal_delta_c"],
        thermal_inertia=session["thermal_inertia"],
        precision_mode=precision_mode,
        delta_ndvi_map=delta_ndvi_map,
        delta_swir_map=delta_swir_map,
        comparison_scene_id=comp_scene_id,
        comparison_date=comp_date,
    )

    combined_z = consensus["combined_z"]
    z_thresh = consensus["z_threshold_used"]

    sig_match = compute_signature_matching(
        merc_bounds=merc_bounds,
        center_lat=center_lat,
        center_lon=center_lon,
        clean_valid=clean_valid,
        ndvi=session["ndvi"],
        ndwi=session["ndwi"],
        swir1_nir=session["swir1_nir"],
        swir2_swir1=session["swir2_swir1"],
        palsar_db=session["palsar_db"],
        geophys_index=session["geophys_index"],
        thermal_delta_c=session["thermal_delta_c"],
        thermal_inertia=session["thermal_inertia"],
        dem_m=session["dem_m"],
        reference_profiles=session.get("reference_profiles", []),
    )
    similarity_map = sig_match.pop("similarity_map")

    surfer_grid = build_surfer_grid_3d(
        bbox=(west, south, east, north),
        dem_m=session["dem_m"],
        combined_z=combined_z,
        ndvi=session["ndvi"],
        ndwi=session["ndwi"],
        swir1_nir=session["swir1_nir"],
        thermal_delta_c=session["thermal_delta_c"],
        geophys_index=session["geophys_index"],
        palsar_db=session["palsar_db"],
        similarity_map=similarity_map,
        grid_size=36,
    )

    layer_specs = [
        ("anomaly", combined_z, clean_valid),
        ("ndvi", session["ndvi"], session["valid_ndvi"]),
        ("ndwi", session["ndwi"], session["valid_ndwi"]),
        ("swir1_nir", session["swir1_nir"], session["valid_swir1"]),
        ("swir2_swir1", session["swir2_swir1"], session["valid_swir2"]),
        ("palsar", session["palsar_db"], clean_valid),
        ("geophysical", session["geophys_index"], clean_valid),
        ("thermal", session["thermal_delta_c"], clean_valid),
        ("similarity", similarity_map, clean_valid),
    ]

    layers = {}
    for layer_key, arr, mask in layer_specs:
        analytics = compute_stats_and_anomalies(arr, mask, layer_key, threshold_sigma=z_thresh)
        overlay_b64, colormap_meta = render_transparent_overlay_png(arr, mask, layer_key)
        layers[layer_key] = {
            "overlay_base64": overlay_b64,
            "stats": analytics["stats"],
            "anomalies": analytics["anomalies"],
            "histogram": analytics["histogram"],
            "colormap": colormap_meta,
        }

    p1 = session["filtering_pass1"]
    pass2_duration_s = round(time.perf_counter() - t0, 2)

    return {
        "bbox": [west, south, east, north],
        "bounds": [[south, west], [north, east]],
        "precision_mode": precision_mode,
        "layers": layers,
        "filtering": {
            "precision_mode": precision_mode,
            "z_threshold_used": z_thresh,
            "pass1_duration_s": p1["duration_s"],
            "pass2_duration_s": pass2_duration_s,
            "cloud_filtered_pct": p1["cloud_filtered_pct"],
            "slope_filtered_pct": p1["slope_filtered_pct"],
            "water_filtered_pct": p1["water_filtered_pct"],
            "speckle_removed_pct": p1["speckle_removed_pct"],
            "pass1_raw_candidates": p1["pass1_raw_candidates"],
            "pass2_confirmed_cavities": len(consensus["cavities"]["targets"]),
            "pass2_confirmed_caches": len(consensus["caches"]["targets"]),
            "dem_source": p1["dem_source"],
            "palsar_mode": p1["palsar_mode"],
        },
        "cavities": consensus["cavities"],
        "caches": consensus["caches"],
        "signature_match": sig_match,
        "surfer_grid_3d": surfer_grid,
        "disclaimer_fr": consensus["disclaimer_fr"],
        "disclaimer_ar": consensus["disclaimer_ar"],
        "scene": session["scene_meta"],
        "candidate_scenes": session["candidate_scenes"],
    }


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "stac_endpoint": STAC_URL,
        "collection": COLLECTION_ID,
        "version": "3.0.0",
    }


@app.post("/api/analyze/pass1")
def analyze_pass1(req: AnalyzePass1Request):
    _prune_sessions()
    session_state, pass1_resp = _execute_pass1(req)
    SCAN_SESSIONS[pass1_resp["scan_id"]] = session_state
    return pass1_resp


@app.post("/api/analyze/pass2")
def analyze_pass2(req: AnalyzePass2Request):
    _prune_sessions()
    session = SCAN_SESSIONS.get(req.scan_id)
    if session is None:
        raise HTTPException(
            status_code=404,
            detail="Session Pass 1 expirée ou introuvable. Relancez le scan.",
        )
    try:
        return _execute_pass2(session, req.precision_mode)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@app.post("/api/analyze")
def analyze_zone(req: AnalyzePass1Request):
    session_state, _ = _execute_pass1(req)
    try:
        return _execute_pass2(session_state, req.precision_mode)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PYTHON_PORT", "8001"))
    uvicorn.run(app, host="127.0.0.1", port=port)

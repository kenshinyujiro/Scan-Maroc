import base64
import io
import unittest
import numpy as np
from PIL import Image
from rasterio.warp import transform_bounds

from backend.dem_palsar_thermal import (
    compute_geophysical_derivatives,
    compute_palsar_model,
    compute_thermal_lst_model,
    decode_terrarium_rgb,
)
from backend.indices import (
    PRECISION_THRESHOLDS,
    apply_pass1_filters,
    build_surfer_grid_3d,
    compute_bbox_overlap_ratio,
    compute_output_shape,
    compute_signature_matching,
    compute_spectral_index,
    compute_stats_and_anomalies,
    render_transparent_overlay_png,
    run_pass2_consensus,
    validate_bbox,
)


class TestMultiSensorIndices(unittest.TestCase):
    def test_validate_bbox_and_overlap(self):
        self.assertEqual(
            validate_bbox([-7.8705, 31.2095, -7.8695, 31.2105]),
            (-7.8705, 31.2095, -7.8695, 31.2105),
        )
        with self.assertRaises(ValueError):
            validate_bbox([-7.80, 31.17, -7.92, 31.25])
        with self.assertRaises(ValueError):
            validate_bbox([-8.5, 31.0, -7.0, 32.0])

        target = (-7.935, 31.165, -7.805, 31.255)
        self.assertAlmostEqual(
            compute_bbox_overlap_ratio([-8.5, 30.5, -7.0, 32.0], target), 1.0, places=4
        )

    def test_terrarium_decode_and_output_shape(self):
        # 128*256 + 0 + 0/256 - 32768 = 0.0 m; 130*256 + 100 - 32768 = 612.0 m
        rgb = np.array([[[128, 0, 0], [130, 100, 128]]], dtype=np.uint8)
        elev = decode_terrarium_rgb(rgb)
        self.assertAlmostEqual(float(elev[0, 0]), 0.0, places=3)
        self.assertAlmostEqual(float(elev[0, 1]), 612.5, places=3)

        h, w = compute_output_shape(-7.8705, 31.2095, -7.8695, 31.2105)
        self.assertGreaterEqual(max(h, w), 128)
        self.assertLessEqual(max(h, w), 440)

    def test_pass1_filtering_and_8_layer_png(self):
        h, w = 40, 40
        valid = np.ones((h, w), dtype=bool)
        scl = np.full((h, w), 4, dtype=np.int32)  # vegetation/soil valid
        scl[0:4, 0:4] = 9  # high cloud
        slope = np.full((h, w), 5.0, dtype=np.float64)
        slope[5:8, 5:8] = 35.0  # steep slope > 28 deg
        ndwi = np.full((h, w), -0.1, dtype=np.float64)
        ndwi[10:12, 10:12] = 0.45  # open water
        raw_hint = np.full((h, w), 0.3, dtype=np.float64)
        raw_hint[20, 20] = 2.4  # isolated 1-pixel speckle spike

        filt = apply_pass1_filters(valid, scl, slope, ndwi, raw_hint)
        self.assertGreater(filt["cloud_filtered_pct"], 0.0)
        self.assertGreater(filt["slope_filtered_pct"], 0.0)
        self.assertGreater(filt["water_filtered_pct"], 0.0)
        self.assertGreater(filt["speckle_removed_pct"], 0.0)
        self.assertFalse(bool(filt["clean_mask"][0, 0]))
        self.assertFalse(bool(filt["clean_mask"][6, 6]))
        self.assertFalse(bool(filt["clean_mask"][10, 10]))
        self.assertFalse(bool(filt["clean_mask"][20, 20]))

        green = np.full((h, w), 2000, dtype=np.uint16)
        red = np.full((h, w), 1000, dtype=np.uint16)
        nir = np.full((h, w), 4000, dtype=np.uint16)
        swir1 = np.full((h, w), 2400, dtype=np.uint16)
        swir2 = np.full((h, w), 1800, dtype=np.uint16)
        ndvi, _ = compute_spectral_index("ndvi", nir, red)
        self.assertAlmostEqual(float(ndvi[10, 10]), 0.6, places=4)

        for layer in (
            "anomaly",
            "ndvi",
            "ndwi",
            "swir1_nir",
            "swir2_swir1",
            "palsar",
            "geophysical",
            "thermal",
            "similarity",
        ):
            arr = np.full((h, w), 0.5, dtype=np.float64)
            data_url, meta = render_transparent_overlay_png(arr, filt["clean_mask"], layer)
            raw = base64.b64decode(data_url.split(",", 1)[1])
            rgba = np.array(Image.open(io.BytesIO(raw)))
            self.assertEqual(rgba.shape, (h, w, 4))
            self.assertIn("cmap", meta)

    def test_pass2_strict_track_separation_and_3d_patch(self):
        h, w = 48, 48
        west, south, east, north = -7.875, 31.205, -7.865, 31.215
        merc_bounds = transform_bounds("EPSG:4326", "EPSG:3857", west, south, east, north)

        valid = np.ones((h, w), dtype=bool)
        green = np.full((h, w), 1600, dtype=np.float64)
        red = np.full((h, w), 1200, dtype=np.float64)
        nir = np.full((h, w), 2600, dtype=np.float64)
        swir1 = np.full((h, w), 2200, dtype=np.float64)
        swir2 = np.full((h, w), 1650, dtype=np.float64)

        dem_m = np.full((h, w), 510.0, dtype=np.float64)
        # Cavity micro-depression at (12, 12)
        dem_m[11:14, 11:14] -= 2.2
        ndvi = np.full((h, w), 0.35, dtype=np.float64)
        ndwi = np.full((h, w), -0.10, dtype=np.float64)
        swir1_nir = np.full((h, w), 1.05, dtype=np.float64)
        swir2_swir1 = np.full((h, w), 0.72, dtype=np.float64)

        # Cavity target signature (dry NDWI, low NDVI, thermal contrast)
        ndwi[11:14, 11:14] = -0.48
        ndvi[11:14, 11:14] = 0.04
        swir1_nir[11:14, 11:14] = 1.48

        # Compact buried cache target at (36, 36)
        swir1_nir[35:38, 35:38] = 2.05
        swir2_swir1[35:38, 35:38] = 1.24

        # Lush green tree at (24, 24) must NOT appear as a dry cavity
        ndvi[24, 24] = 0.86
        ndwi[24, 24] = -0.72

        geo = compute_geophysical_derivatives(dem_m, west, south, east, north, merc_bounds)
        palsar_db, palsar_rough, _ = compute_palsar_model(
            geo["slope_deg"], geo["aspect_rad"], ndvi, ndwi, swir1_nir, swir2_swir1, geo["geophys_index"], valid
        )
        thermal_dc, thermal_in = compute_thermal_lst_model(
            dem_m, geo["slope_deg"], geo["aspect_rad"], green, red, nir, swir1, ndvi, ndwi, valid, 150.0, 45.0
        )

        self.assertLess(PRECISION_THRESHOLDS["standard"], PRECISION_THRESHOLDS["ultra_forensic"])

        res = run_pass2_consensus(
            merc_bounds=merc_bounds,
            center_lat=31.21,
            center_lon=-7.87,
            clean_valid=valid,
            ndvi=ndvi,
            ndwi=ndwi,
            swir1_nir=swir1_nir,
            swir2_swir1=swir2_swir1,
            palsar_db=palsar_db,
            palsar_roughness=palsar_rough,
            dem_m=dem_m,
            slope_deg=geo["slope_deg"],
            curvature=geo["curvature"],
            geophys_index=geo["geophys_index"],
            thermal_delta_c=thermal_dc,
            thermal_inertia=thermal_in,
            precision_mode="high_precision",
        )

        cavities = res["cavities"]["targets"]
        caches = res["caches"]["targets"]
        self.assertGreaterEqual(len(cavities), 1)
        self.assertGreaterEqual(len(caches), 1)
        self.assertTrue(cavities[0]["id"].startswith("C-"))
        self.assertTrue(caches[0]["id"].startswith("T-"))

        # Strict separation: C-* and T-* should not share exact same spot
        self.assertGreater(
            abs(cavities[0]["lat"] - caches[0]["lat"]) + abs(cavities[0]["lon"] - caches[0]["lon"]),
            0.0005,
        )

        # Track A 3D patch shape check
        patch = cavities[0]["relief_3d"]
        self.assertEqual(patch["rows"], 20)
        self.assertEqual(patch["cols"], 20)
        self.assertEqual(len(patch["elevation"]), 20)
        self.assertEqual(len(patch["thermal"]), 20)
        self.assertEqual(len(patch["palsar"]), 20)

        # Tree must never be flagged as dry cavity
        for c_t in cavities:
            self.assertLess(c_t["sensors"]["ndvi"], 0.65)

        analytics = compute_stats_and_anomalies(res["combined_z"], valid, "anomaly")
        self.assertGreater(analytics["stats"]["max"], 1.0)

    def test_signature_matching_and_surfer_grid(self):
        h, w = 48, 48
        west, south, east, north = -8.455, 32.938, -8.444, 32.946
        merc_bounds = transform_bounds("EPSG:4326", "EPSG:3857", west, south, east, north)
        valid = np.ones((h, w), dtype=bool)
        ndvi = np.full((h, w), 0.25, dtype=np.float64)
        ndwi = np.full((h, w), -0.15, dtype=np.float64)
        swir1_nir = np.full((h, w), 1.15, dtype=np.float64)
        swir2_swir1 = np.full((h, w), 0.78, dtype=np.float64)
        palsar_db = np.full((h, w), -13.2, dtype=np.float64)
        geophys_index = np.full((h, w), 0.35, dtype=np.float64)
        thermal_dc = np.full((h, w), 0.6, dtype=np.float64)
        thermal_in = np.full((h, w), 0.58, dtype=np.float64)
        dem_m = np.full((h, w), 210.0, dtype=np.float64)

        # Create a matching target patch at (38, 38) with identical reference signature
        ndvi[36:40, 36:40] = 0.08
        ndwi[36:40, 36:40] = -0.44
        swir1_nir[36:40, 36:40] = 1.72
        swir2_swir1[36:40, 36:40] = 1.08
        palsar_db[36:40, 36:40] = -9.4
        geophys_index[36:40, 36:40] = 0.72
        thermal_dc[36:40, 36:40] = 2.1
        thermal_in[36:40, 36:40] = 0.78

        ref_profiles = [
            {
                "id": "R-1",
                "lat": 32.9426529,
                "lon": -8.4502090,
                "in_scan_bbox": True,
                "elevation_m": 211.0,
                "sensors": {
                    "ndvi": 0.08,
                    "ndwi": -0.44,
                    "swir1_nir": 1.72,
                    "swir2_swir1": 1.08,
                    "palsar_db": -9.4,
                    "geophys_index": 0.72,
                    "thermal_delta_c": 2.1,
                    "thermal_inertia": 0.78,
                },
            }
        ]

        sig = compute_signature_matching(
            merc_bounds=merc_bounds,
            center_lat=32.942,
            center_lon=-8.4495,
            clean_valid=valid,
            ndvi=ndvi,
            ndwi=ndwi,
            swir1_nir=swir1_nir,
            swir2_swir1=swir2_swir1,
            palsar_db=palsar_db,
            geophys_index=geophys_index,
            thermal_delta_c=thermal_dc,
            thermal_inertia=thermal_in,
            dem_m=dem_m,
            reference_profiles=ref_profiles,
        )
        self.assertTrue(sig["active"])
        self.assertEqual(sig["composite_signature"]["count"], 1)
        self.assertGreaterEqual(len(sig["matches"]), 1)
        self.assertGreater(sig["matches"][0]["similarity_pct"], 85.0)
        self.assertTrue(sig["matches"][0]["id"].startswith("M-"))

        surfer = build_surfer_grid_3d(
            bbox=(west, south, east, north),
            dem_m=dem_m,
            combined_z=np.ones((h, w)) * 1.2,
            ndvi=ndvi,
            ndwi=ndwi,
            swir1_nir=swir1_nir,
            thermal_delta_c=thermal_dc,
            geophys_index=geophys_index,
            palsar_db=palsar_db,
            similarity_map=sig["similarity_map"],
            grid_size=36,
        )
        self.assertEqual(surfer["rows"], 36)
        self.assertEqual(surfer["cols"], 36)
        self.assertEqual(len(surfer["elevation"]), 36)
        self.assertEqual(len(surfer["similarity"]), 36)
        self.assertEqual(len(surfer["ndvi"][0]), 36)


if __name__ == "__main__":
    unittest.main()

import assert from 'node:assert/strict';
import test from 'node:test';
import { SentinelHubAuthClient } from '../../src/services/sentinelHub.ts';
import {
  buildOpenTopographyDemUrls,
  calibrateAlosPalsarDnToDb,
  calibrateLandsatLwir11ToCelsius,
  calibrateSentinel1LinearToDb,
  computeLandsatFerricOxideRatio,
  fuseDualOrbitSar,
  rasterizeOsmModernMask,
} from './realSatelliteData.ts';
import { SentinelFallbackEngine } from './sentinelFallbackEngine.ts';

test('calibrateAlosPalsarDnToDb follows JAXA 10*log10(DN^2) - 83.0 formula', () => {
  const db = calibrateAlosPalsarDnToDb(2506);
  assert.ok(db !== null);
  assert.ok(Math.abs(db - -15.02) < 0.05, `Expected ~ -15.02 dB, got ${db}`);
  assert.equal(calibrateAlosPalsarDnToDb(0), null);
  assert.equal(calibrateAlosPalsarDnToDb(-5), null);
});

test('calibrateSentinel1LinearToDb converts linear gamma0 to dB and rejects nodata', () => {
  const db = calibrateSentinel1LinearToDb(0.1);
  assert.ok(db !== null);
  assert.ok(Math.abs(db - -10.0) < 0.01);
  assert.equal(calibrateSentinel1LinearToDb(-32768), null);
  assert.equal(calibrateSentinel1LinearToDb(0), null);
});

test('calibrateLandsatLwir11ToCelsius converts USGS C2 L2 Band 10 DN to °C', () => {
  // DN=42000 -> 42000 * 0.00341802 + 149 - 273.15 = +19.41°C
  const tempC = calibrateLandsatLwir11ToCelsius(42000);
  assert.ok(tempC !== null);
  assert.ok(Math.abs(tempC - 19.41) < 0.05, `Expected ~19.41°C, got ${tempC}`);
  assert.equal(calibrateLandsatLwir11ToCelsius(0), null);
});

test('computeLandsatFerricOxideRatio computes Red/Blue surface reflectance ratio', () => {
  // Red DN=20000 -> SR=0.35; Blue DN=14000 -> SR=0.185; ratio ~ 1.89
  const ratio = computeLandsatFerricOxideRatio(20000, 14000);
  assert.ok(ratio !== null);
  assert.ok(Math.abs(ratio - 1.89) < 0.05, `Expected ~1.89, got ${ratio}`);
  assert.equal(computeLandsatFerricOxideRatio(0, 14000), null);
});

test('fuseDualOrbitSar eliminates radar shadows using opposite orbit and averages balanced passes', () => {
  // Pixel 0: asc in deep mountain shadow (-25 dB), desc illuminated (-9 dB) -> picks desc (-9)
  // Pixel 1: both illuminated (-10 dB and -12 dB) -> averages to -11 dB
  // Pixel 2: asc null nodata, desc -14 -> recovers -14
  // Pixel 3: both null -> filled with median of valid fused pixels (-11)
  const asc: Array<number | null> = [-25, -10, null, null];
  const desc: Array<number | null> = [-9, -12, -14, null];
  const fused = fuseDualOrbitSar(asc, desc, -13);
  assert.equal(fused[0], -9);
  assert.equal(fused[1], -11);
  assert.equal(fused[2], -14);
  assert.equal(fused[3], -11);
});

test('rasterizeOsmModernMask stamps buildings, roads, and power utilities with metric buffers', () => {
  const bbox: [number, number, number, number] = [-7.88, 31.2, -7.86, 31.22];
  const res = rasterizeOsmModernMask(
    [
      {
        type: 'way',
        tags: { building: 'yes' },
        geometry: [
          { lat: 31.21, lon: -7.87 },
          { lat: 31.2102, lon: -7.8698 },
          { lat: 31.2102, lon: -7.8702 },
        ],
      },
      {
        type: 'way',
        tags: { highway: 'secondary' },
        geometry: [
          { lat: 31.202, lon: -7.878 },
          { lat: 31.218, lon: -7.862 },
        ],
      },
      {
        type: 'node',
        lat: 31.215,
        lon: -7.875,
        tags: { power: 'tower' },
      },
    ],
    bbox,
    64,
    64,
    true,
  );
  assert.equal(res.liveFetched, true);
  assert.equal(res.buildingCount, 1);
  assert.equal(res.roadCount, 1);
  assert.equal(res.utilityCount, 1);
  assert.ok(res.maskedPixelPct > 0);
  assert.equal(res.mask.length, 64 * 64);
});

test('SentinelFallbackEngine outputs all 12 layers, 9-band signature match, and 128x128 ultra grid', async () => {
  const client = new SentinelHubAuthClient({
    env: {
      SENTINEL_HUB_PROVIDER: '',
      SENTINEL_HUB_CLIENT_ID: '',
      SENTINEL_HUB_CLIENT_SECRET: '',
    },
  });
  const engine = new SentinelFallbackEngine(client, { disableRemoteFetch: true });

  const pass1 = await engine.runPass1({
    bbox: [-7.88, 31.2, -7.86, 31.22],
    precision_mode: 'ultra_forensic',
    satellites: ['sentinel2', 'alos_palsar', 'landsat_thermal'],
    reference_points: [
      { lat: 31.21, lon: -7.87, label: 'R-1' },
      { lat: 31.212, lon: -7.868, label: 'R-2' },
    ],
  });

  assert.ok(pass1.scan_id.startsWith('scan_'));
  assert.equal(pass1.satellites?.length, 5);
  assert.equal(pass1.satellites?.find((s) => s.id === 'alos_palsar')?.enabled, true);
  assert.equal(pass1.satellites?.find((s) => s.id === 'sentinel1_sar')?.enabled, false);
  assert.equal(pass1.filtering_pass1.raster_grid_size, 128);

  const pass2 = engine.runPass2(pass1.scan_id, 'ultra_forensic');
  assert.ok(pass2 !== null);
  assert.equal(pass2.filtering.raster_grid_size, 128);
  assert.equal(pass2.layers.clay_carbonate.stats.total_pixels, 128 * 128);
  assert.ok(pass2.layers.clay_carbonate.overlay_base64.startsWith('data:image/png;base64,'));
  assert.ok(pass2.layers.sentinel1_sar.overlay_base64.startsWith('data:image/png;base64,'));
  assert.ok(pass2.layers.ferric_oxide.overlay_base64.startsWith('data:image/png;base64,'));
  assert.ok(pass2.layers.palsar.overlay_base64.startsWith('data:image/png;base64,'));
  assert.ok(pass2.surfer_grid_3d?.clay_carbonate?.length === 28);
  assert.ok(pass2.surfer_grid_3d?.sentinel1_sar?.length === 28);
  assert.ok(pass2.surfer_grid_3d?.ferric_oxide?.length === 28);
  assert.ok(pass2.cavities.targets.length > 0);
  assert.ok(pass2.caches.targets.length > 0);
  assert.equal(typeof pass2.caches.targets[0].sensors.clay_carbonate, 'number');
  assert.equal(typeof pass2.caches.targets[0].sensors.sentinel1_db, 'number');
  assert.equal(typeof pass2.caches.targets[0].sensors.ferric_oxide, 'number');
  assert.equal(typeof pass2.caches.targets[0].sensors.lst_celsius, 'number');

  // Double-scan telemetry, subsurface morphology, on-site field brief & 9-band signature matching
  assert.equal(typeof pass2.filtering.false_positives_rejected, 'number');
  assert.equal(typeof pass2.filtering.double_scan_agreement_pct, 'number');
  assert.ok((pass2.filtering.double_scan_agreement_pct ?? 0) > 0);
  assert.ok(pass2.cavities.targets[0].morphology);
  assert.equal(pass2.cavities.targets[0].morphology?.cross_section_surface.length, 11);
  assert.ok(pass2.cavities.targets[0].field_brief?.on_site_summary_ar);
  assert.ok(pass2.caches.targets[0].morphology);
  assert.ok(pass2.caches.targets[0].field_brief?.on_site_summary_fr);
  assert.ok((pass2.signature_match?.matches?.length ?? 0) > 0);
  assert.equal(pass2.signature_match?.matches?.[0]?.band_matches?.length, 9);
  assert.ok(pass2.signature_match?.matches?.[0]?.field_brief?.on_site_summary_ar);
  assert.equal('vhr_bridge' in pass2.filtering, false);
});

test('buildOpenTopographyDemUrls builds keyless COP30 and SRTM GL1 S3 URLs and guards tile seams', () => {
  const morocco = buildOpenTopographyDemUrls([-7.88, 31.2, -7.86, 31.22]);
  assert.ok(morocco !== null);
  assert.equal(morocco.tileCode, 'N31W008');
  assert.equal(
    morocco.cop30Url,
    'https://opentopography.s3.sdsc.edu/raster/COP30/COP30_hh/Copernicus_DSM_10_N31_00_W008_00_DEM.tif',
  );
  assert.equal(
    morocco.srtmGl1Url,
    'https://opentopography.s3.sdsc.edu/raster/SRTM_GL1/SRTM_GL1_srtm/N31W008.tif',
  );

  // Southern + Eastern hemisphere check
  const southEast = buildOpenTopographyDemUrls([12.1, -3.4, 12.2, -3.3]);
  assert.ok(southEast !== null);
  assert.equal(southEast.tileCode, 'S04E012');

  // Crossing a 1-degree seam returns null so multi-tile fallbacks handle it cleanly
  assert.equal(buildOpenTopographyDemUrls([-8.05, 31.2, -7.95, 31.22]), null);
});

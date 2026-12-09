import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeExact1mSquareBounds,
  computeExactTileCropStyle,
  computePrecisionTileFocus,
} from './vhrTiles.ts';
import {
  computeMultiPassConsensus,
  mercatorOverlayRowToLinearLatRow,
  resampleSourceWindowToExactBbox,
} from './coregistrationEngine.ts';

describe('vhrTiles exact Maxar / Google Earth / Topo tile math', () => {
  it('computes valid Z19 Maxar Clarity, Google Earth, Topo URLs and sub-pixel focus', () => {
    const focus = computePrecisionTileFocus(34.0726, -5.5547, 19);
    assert.equal(focus.zoom, 19);
    assert.ok(focus.maxarClarityUrl.includes('clarity.maptiles.arcgis.com'));
    assert.ok(focus.googleEarthTileUrl.includes('mt1.google.com/vt/lyrs=s'));
    assert.ok(focus.topoTileUrl.includes('World_Topo_Map'));
    assert.ok(focus.googleEarthWebUrl.includes('earth.google.com/web/@34.072600,-5.554700'));
    assert.ok(focus.pixelXPct >= 0 && focus.pixelXPct <= 100);
    assert.ok(focus.pixelYPct >= 0 && focus.pixelYPct <= 100);
    assert.ok(focus.metersPerPixel > 0.15 && focus.metersPerPixel < 0.4);
  });

  it('computes an exact 1m x 1m ground square around any Moroccan coordinate', () => {
    const lat = 31.6295;
    const lon = -7.9811;
    const [[s, w], [n, e]] = computeExact1mSquareBounds(lat, lon);
    const heightM = (n - s) * 111_320;
    const widthM = (e - w) * 111_320 * Math.cos((lat * Math.PI) / 180);
    assert.ok(Math.abs(heightM - 1.0) < 0.05, `Expected ~1.0m height, got ${heightM}`);
    assert.ok(Math.abs(widthM - 1.0) < 0.05, `Expected ~1.0m width, got ${widthM}`);
  });

  it('centers interior pixels and clamps edge pixels with 0.00m crosshair décalage', () => {
    const center = computeExactTileCropStyle(50, 50, 2.4);
    assert.equal(center.transformOrigin, '0 0');
    assert.equal(center.crosshairLeftPct, 50);
    assert.equal(center.crosshairTopPct, 50);

    // Near left-edge pixel (0.9%, 69.9%) must NOT leave black margin (tx clamped to 0%)
    // and crosshair must sit exactly at 0 + 2.4 * 0.9 = 2.16% instead of 50%!
    const nearEdge = computeExactTileCropStyle(0.9, 69.9, 2.4);
    assert.ok(nearEdge.transform.startsWith('translate(0%'), `Expected tx=0%, got ${nearEdge.transform}`);
    assert.ok(Math.abs(nearEdge.crosshairLeftPct - 2.16) < 0.05);
    assert.equal(nearEdge.crosshairTopPct, 50);

    // Near right-edge pixel (98%, 99%) must clamp tx/ty to -140% and position crosshair accurately
    const bottomRight = computeExactTileCropStyle(98, 99, 2.4);
    assert.ok(bottomRight.transform.includes('translate(-140%, -140%)'));
    assert.ok(Math.abs(bottomRight.crosshairLeftPct - 95.2) < 0.05);
    assert.ok(Math.abs(bottomRight.crosshairTopPct - 97.6) < 0.05);
  });
});

describe('coregistrationEngine anti-décalage resampling, Mercator projection & multi-pass consensus', () => {
  it('resamples exact pixel centers without integer-window stretch shift', () => {
    // 4x4 linear ramp where value = lon * 100
    const originX = -6.0;
    const originY = 34.04;
    const resX = 0.01;
    const resY = -0.01;
    const src = new Float64Array(16);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const centerLon = originX + (c + 0.5) * resX;
        src[r * 4 + c] = centerLon * 100;
      }
    }
    // Exact sub-window inside pixels [1..3]
    const bbox: [number, number, number, number] = [-5.99, 34.01, -5.97, 34.03];
    const out = resampleSourceWindowToExactBbox({
      sourceValues: src,
      winWidth: 4,
      winHeight: 4,
      pxLeft: 0,
      pxTop: 0,
      originX,
      originY,
      resX,
      resY,
      bbox,
      outRows: 2,
      outCols: 2,
    });
    // Pixel (0,0) center lon = -5.985 -> expected value -598.5
    assert.ok(Math.abs(out[0] - -598.5) < 1e-4, `Expected -598.5, got ${out[0]}`);
    // Pixel (0,1) center lon = -5.975 -> expected value -597.5
    assert.ok(Math.abs(out[1] - -597.5) < 1e-4, `Expected -597.5, got ${out[1]}`);
  });

  it('maps Web Mercator overlay rows monotonically from north to south', () => {
    const rTop = mercatorOverlayRowToLinearLatRow(0, 64, 33.9, 34.1);
    const rMid = mercatorOverlayRowToLinearLatRow(32, 64, 33.9, 34.1);
    const rBot = mercatorOverlayRowToLinearLatRow(63, 64, 33.9, 34.1);
    assert.ok(rTop < rMid && rMid < rBot);
    assert.ok(rTop >= 0 && rBot <= 63);
  });

  it('locks multi-pass consensus within <= 1m² when passes agree', () => {
    const baseLat = 34.0726;
    const baseLon = -5.5547;
    // Four passes within ~0.4m of each other
    const dLat = 0.35 / 111_320;
    const dLon = 0.35 / (111_320 * Math.cos((baseLat * Math.PI) / 180));
    const res = computeMultiPassConsensus([
      { lat: baseLat, lon: baseLon, weight: 2.0 },
      { lat: baseLat + dLat, lon: baseLon, weight: 1.0 },
      { lat: baseLat - dLat, lon: baseLon + dLon, weight: 1.0 },
      { lat: baseLat, lon: baseLon - dLon, weight: 1.0 },
    ]);
    assert.equal(res.passesCount, 4);
    assert.equal(res.withinOneSquareMeter, true);
    assert.ok(res.rmsDriftM <= 1.0, `Expected RMS <= 1.0m, got ${res.rmsDriftM}`);
    assert.ok(res.confidenceBoostPct >= 4);
  });
});

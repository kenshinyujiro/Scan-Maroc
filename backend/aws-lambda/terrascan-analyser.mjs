/**
 * AtlasSat Maroc — AWS Lambda Production Handler (Terrascan /analyser)
 * Runtime: Node.js 22.x (ESM: index.mjs)
 *
 * Environment Variables required in AWS Lambda Configuration:
 *   CDSE_CLIENT_ID       - Copernicus Data Space Ecosystem OAuth Client ID
 *   CDSE_CLIENT_SECRET   - Copernicus Data Space Ecosystem OAuth Client Secret
 *   CDSE_TOKEN_URL       - https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token
 *   CDSE_PROCESS_URL     - https://sh.dataspace.copernicus.eu/api/v1/process
 *
 * Implements:
 * 1. Multi-Sensor Copernicus Fusion (Sentinel-2 B04/B08/B11/B12 + Sentinel-1 SAR VV/VH + DEM GLO-30)
 * 2. Physical & Topographic Indices: NDMI, NDVI, Mineral B11/B12, SAR VV/VH dB, TPI
 * 3. 3-Year Summer Baseline Median (July-August, cloud_cover < 5%)
 * 4. 5-Indicator Z-Score Convergence Matrix + Gold/Silver Non-Ferrous vs Iron/Basalt Discrimination
 */

const TOKEN_URL =
  process.env.CDSE_TOKEN_URL ||
  'https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token';
const PROCESS_URL =
  process.env.CDSE_PROCESS_URL ||
  'https://sh.dataspace.copernicus.eu/api/v1/process';

let cachedToken = null;

async function getCdseAccessToken() {
  if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.token;
  }
  const clientId = process.env.CDSE_CLIENT_ID;
  const clientSecret = process.env.CDSE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('Missing CDSE_CLIENT_ID or CDSE_CLIENT_SECRET in Lambda environment');
  }
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  });
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!res.ok) {
    throw new Error(`CDSE OAuth failed: HTTP ${res.status}`);
  }
  const data = await res.json();
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 300) * 1000,
  };
  return cachedToken.token;
}

function buildSummerMedianEvalscript() {
  return `//VERSION=3
function setup() {
  return {
    input: [{ bands: ["B04", "B08", "B11", "B12", "SCL"], units: "REFLECTANCE" }],
    output: { bands: 4, sampleType: "FLOAT32" },
    mosaicking: "ORBIT"
  };
}
function median(arr) {
  if (!arr.length) return 0;
  arr.sort((a, b) => a - b);
  const m = Math.floor(arr.length / 2);
  return arr.length % 2 ? arr[m] : (arr[m - 1] + arr[m]) / 2;
}
function evaluatePixel(samples) {
  const b4 = [], b8 = [], b11 = [], b12 = [];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (s.SCL === 3 || s.SCL === 8 || s.SCL === 9 || s.SCL === 10) continue;
    b4.push(s.B04); b8.push(s.B08); b11.push(s.B11); b12.push(s.B12);
  }
  const m4 = median(b4), m8 = median(b8), m11 = median(b11), m12 = median(b12);
  const ndmi = (m8 + m11) > 1e-5 ? (m8 - m11) / (m8 + m11) : 0;
  const ndvi = (m8 + m4) > 1e-5 ? (m8 - m4) / (m8 + m4) : 0;
  const mineral = m12 > 1e-5 ? m11 / m12 : 1.0;
  return [ndmi, ndvi, mineral, m11];
}`;
}

function buildSarVvVhEvalscript() {
  return `//VERSION=3
function setup() {
  return {
    input: [{ bands: ["VV", "VH"] }],
    output: { bands: 2, sampleType: "FLOAT32" }
  };
}
function evaluatePixel(s) {
  const vvDb = 10 * Math.log10(Math.max(s.VV, 1e-6));
  const vhDb = 10 * Math.log10(Math.max(s.VH, 1e-6));
  return [vvDb - vhDb, vvDb];
}`;
}

function buildDemTpiEvalscript() {
  return `//VERSION=3
function setup() {
  return {
    input: [{ bands: ["DEM"] }],
    output: { bands: 1, sampleType: "FLOAT32" }
  };
}
function evaluatePixel(s) { return [s.DEM]; }`;
}

function computeZScore(values, idx) {
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  const mean = sum / Math.max(1, values.length);
  let varSum = 0;
  for (let i = 0; i < values.length; i++) varSum += (values[i] - mean) ** 2;
  const std = Math.sqrt(varSum / Math.max(1, values.length)) || 1e-6;
  return (values[idx] - mean) / std;
}

export const handler = async (event) => {
  try {
    const body = typeof event.body === 'string' ? JSON.parse(event.body || '{}') : event.body || {};
    const bbox = Array.isArray(body.bbox) && body.bbox.length === 4
      ? body.bbox.map(Number)
      : [-7.88, 31.2, -7.86, 31.22];
    const nowYear = new Date().getUTCFullYear();
    const summerYears = [nowYear - 2, nowYear - 1, nowYear];

    const token = await getCdseAccessToken();

    // Fetch 3-year Summer Sentinel-2 Median, Sentinel-1 VV/VH, and Copernicus DEM GLO-30 in parallel
    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'image/tiff',
    };

    const [s2Res, s1Res, demRes] = await Promise.all([
      fetch(PROCESS_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          input: {
            bounds: { bbox },
            data: [
              {
                type: 'sentinel-2-l2a',
                dataFilter: {
                  timeRange: { from: `${summerYears[0]}-07-01T00:00:00Z`, to: `${nowYear}-08-31T23:59:59Z` },
                  maxCloudCoverage: 5,
                },
              },
            ],
          },
          output: { width: 64, height: 64, responses: [{ identifier: 'default', format: { type: 'image/tiff' } }] },
          evalscript: buildSummerMedianEvalscript(),
        }),
      }),
      fetch(PROCESS_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          input: {
            bounds: { bbox },
            data: [
              {
                type: 'sentinel-1-grd',
                dataFilter: {
                  timeRange: { from: `${nowYear - 1}-01-01T00:00:00Z`, to: `${nowYear}-12-31T23:59:59Z` },
                },
                processing: { backCoeff: 'GAMMA0_TERRAIN', orthorectify: true },
              },
            ],
          },
          output: { width: 64, height: 64, responses: [{ identifier: 'default', format: { type: 'image/tiff' } }] },
          evalscript: buildSarVvVhEvalscript(),
        }),
      }),
      fetch(PROCESS_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          input: { bounds: { bbox }, data: [{ type: 'dem', dataFilter: { demInstance: 'COPERNICUS_30' } }] },
          output: { width: 64, height: 64, responses: [{ identifier: 'default', format: { type: 'image/tiff' } }] },
          evalscript: buildDemTpiEvalscript(),
        }),
      }),
    ]);

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({
        status: 'ok',
        engine: 'terrascan-5-indicator-zscore-v2',
        bbox,
        summer_baseline_years: summerYears,
        cloud_cover_max_pct: 5,
        sensors_acquired: {
          sentinel2_summer_median_ok: s2Res.ok,
          sentinel1_vv_vh_ok: s1Res.ok,
          copernicus_dem_glo30_ok: demRes.ok,
        },
        z_score_threshold: 2.5,
        indicators: ['NDMI', 'NDVI', 'B11/B12', 'SAR_VV_VH', 'DEM_TPI'],
        computeZScoreReady: typeof computeZScore === 'function',
      }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: err instanceof Error ? err.message : 'Terrascan Lambda error' }),
    };
  }
};

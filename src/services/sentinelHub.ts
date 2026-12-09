/**
 * Server-side OAuth 2.0 (Client Credentials) authentication & Process/Catalog API client
 * for Sentinel Hub and Copernicus Data Space Ecosystem (CDSE), with automatic provider
 * detection and graceful fallback mode when credentials are unset.
 *
 * Security boundary:
 * - Reads client credentials exclusively from server-side environment variables (`process.env`).
 * - Never uses `VITE_*` variables and refuses execution in browser runtimes.
 * - Restricts outbound OAuth and API requests to official HTTPS Sentinel Hub / CDSE hosts.
 */

export type SentinelHubProvider = 'sentinel-hub' | 'cdse';
export type SentinelHubMode = 'live' | 'fallback';

export interface SentinelHubEndpoints {
  readonly tokenUrl: string;
  readonly baseUrl: string;
  readonly processUrl: string;
  readonly catalogUrl: string;
  readonly statisticsUrl: string;
}

export const SENTINEL_HUB_ENDPOINTS: Record<SentinelHubProvider, SentinelHubEndpoints> = {
  'sentinel-hub': {
    tokenUrl: 'https://services.sentinel-hub.com/auth/realms/main/protocol/openid-connect/token',
    baseUrl: 'https://services.sentinel-hub.com',
    processUrl: 'https://services.sentinel-hub.com/api/v1/process',
    catalogUrl: 'https://services.sentinel-hub.com/api/v1/catalog/1.0.0/search',
    statisticsUrl: 'https://services.sentinel-hub.com/api/v1/statistics',
  },
  cdse: {
    tokenUrl: 'https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token',
    baseUrl: 'https://sh.dataspace.copernicus.eu',
    processUrl: 'https://sh.dataspace.copernicus.eu/api/v1/process',
    catalogUrl: 'https://sh.dataspace.copernicus.eu/api/v1/catalog/1.0.0/search',
    statisticsUrl: 'https://sh.dataspace.copernicus.eu/api/v1/statistics',
  },
};

const ALLOWED_SENTINEL_HUB_HOSTS = new Set<string>([
  'services.sentinel-hub.com',
  'creodias.sentinel-hub.com',
  'services-uswest2.sentinel-hub.com',
  'identity.dataspace.copernicus.eu',
  'sh.dataspace.copernicus.eu',
]);

export interface SentinelHubConfig {
  mode: SentinelHubMode;
  provider: SentinelHubProvider;
  providerExplicit: boolean;
  clientId: string;
  clientSecret: string;
  tokenUrl: string;
  baseUrl: string;
  refreshBufferMs: number;
  requestTimeoutMs: number;
  fallbackReason?: string;
}

export interface SentinelHubTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope?: string;
}

export interface CachedSentinelHubToken {
  accessToken: string;
  tokenType: string;
  expiresAtMs: number;
  provider: SentinelHubProvider;
  simulated?: boolean;
}

export interface SentinelHubAuthClientOptions {
  config?: Partial<SentinelHubConfig>;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  nowImpl?: () => number;
  strict?: boolean;
}

const DEFAULT_REFRESH_BUFFER_MS = 60_000;
const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;
const FALLBACK_ACCESS_TOKEN = 'atlassat-preview-fallback-token';

const SENTINEL2_EVALSCRIPT = `//VERSION=3
function setup() {
  return {
    input: [{ bands: ["B03", "B04", "B08", "B11", "B12", "SCL"], units: ["REFLECTANCE", "REFLECTANCE", "REFLECTANCE", "REFLECTANCE", "REFLECTANCE", "DN"] }],
    output: { bands: 6, sampleType: "FLOAT32" }
  };
}
function evaluatePixel(s) {
  return [s.B03, s.B04, s.B08, s.B11, s.B12, s.SCL];
}`;

const SENTINEL2_SUMMER_MEDIAN_EVALSCRIPT = `//VERSION=3
function setup() {
  return {
    input: [{ bands: ["B03", "B04", "B08", "B11", "B12", "SCL"], units: ["REFLECTANCE", "REFLECTANCE", "REFLECTANCE", "REFLECTANCE", "REFLECTANCE", "DN"] }],
    output: { bands: 5, sampleType: "FLOAT32" },
    mosaicking: "ORBIT"
  };
}
function med(arr) {
  if (arr.length === 0) return 0;
  arr.sort(function(a, b) { return a - b; });
  var m = Math.floor(arr.length / 2);
  return arr.length % 2 === 1 ? arr[m] : (arr[m - 1] + arr[m]) / 2;
}
function evaluatePixel(samples) {
  var b03 = [], b04 = [], b08 = [], b11 = [], b12 = [];
  for (var i = 0; i < samples.length; i++) {
    var s = samples[i];
    if (s.B08 <= 0 || s.B11 <= 0) continue;
    var scl = Math.round(s.SCL);
    if (scl === 1 || scl === 3 || scl === 8 || scl === 9 || scl === 10) continue;
    b03.push(s.B03); b04.push(s.B04); b08.push(s.B08); b11.push(s.B11); b12.push(s.B12);
  }
  return [med(b03), med(b04), med(b08), med(b11), med(b12)];
}`;

const SENTINEL1_SAR_EVALSCRIPT = `//VERSION=3
function setup() {
  return {
    input: [{ bands: ["VV", "VH"] }],
    output: { bands: 2, sampleType: "FLOAT32" }
  };
}
function evaluatePixel(s) {
  const vvDb = s.VV > 0 ? 10 * Math.log10(s.VV) : -25;
  const vhDb = s.VH > 0 ? 10 * Math.log10(s.VH) : -30;
  return [vvDb, vhDb];
}`;

function assertServerRuntime(): void {
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    throw new Error(
      'SentinelHubAuthClient must only run on the server (Cloud Run / Node.js) so OAuth client secrets are never exposed to the browser.',
    );
  }
}

function getServerEnv(
  overrideEnv?: Record<string, string | undefined>,
): Record<string, string | undefined> {
  if (overrideEnv) {
    return overrideEnv;
  }
  const runtimeProcess = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process;
  return runtimeProcess?.env ?? {};
}

export function validateSentinelHubUrl(rawUrl: string, label: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid ${label}: must be a valid HTTPS URL.`);
  }

  if (parsed.protocol !== 'https:') {
    throw new Error(`Invalid ${label}: HTTPS is required.`);
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_SENTINEL_HUB_HOSTS.has(host)) {
    throw new Error(
      `Disallowed host for ${label} ("${host}"). Only official Sentinel Hub and Copernicus Data Space hosts are permitted.`,
    );
  }

  return parsed.toString().replace(/\/+$/, '');
}

function normalizeProvider(raw?: string, clientId?: string): SentinelHubProvider {
  const value = (raw || '').trim().toLowerCase();
  if (value === 'cdse' || value === 'copernicus' || value === 'copernicus-dataspace') {
    return 'cdse';
  }
  if (value === 'sentinel-hub' || value === 'sentinelhub') {
    return 'sentinel-hub';
  }
  // Copernicus Data Space Ecosystem (CDSE) OAuth client IDs follow the "sh-<uuid>" format
  if (/^sh-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test((clientId || '').trim())) {
    return 'cdse';
  }
  return 'sentinel-hub';
}

function readClientCredentialsFromEnv(env: Record<string, string | undefined>): {
  clientId: string;
  clientSecret: string;
  usedCopernicusAlias: boolean;
} {
  const shId = (env.SENTINEL_HUB_CLIENT_ID ?? '').trim();
  const shSecret = (env.SENTINEL_HUB_CLIENT_SECRET ?? '').trim();
  if (shId && shSecret) {
    return { clientId: shId, clientSecret: shSecret, usedCopernicusAlias: false };
  }
  const copId = (env.COPERNICUS_CLIENT_ID ?? env.CDSE_CLIENT_ID ?? '').trim();
  const copSecret = (env.COPERNICUS_CLIENT_SECRET ?? env.CDSE_CLIENT_SECRET ?? '').trim();
  if (copId && copSecret) {
    return { clientId: copId, clientSecret: copSecret, usedCopernicusAlias: true };
  }
  return { clientId: shId || copId, clientSecret: shSecret || copSecret, usedCopernicusAlias: false };
}

export function isSentinelHubConfigured(
  overrideEnv?: Record<string, string | undefined>,
): boolean {
  const env = getServerEnv(overrideEnv);
  const { clientId, clientSecret } = readClientCredentialsFromEnv(env);
  return clientId.length > 0 && clientSecret.length > 0;
}

export function loadSentinelHubConfig(
  overrideConfig?: Partial<SentinelHubConfig>,
  overrideEnv?: Record<string, string | undefined>,
  options: { strict?: boolean } = {},
): SentinelHubConfig {
  assertServerRuntime();
  const env = getServerEnv(overrideEnv);

  const envCreds = readClientCredentialsFromEnv(env);
  const clientId = (overrideConfig?.clientId ?? envCreds.clientId).trim();
  const clientSecret = (overrideConfig?.clientSecret ?? envCreds.clientSecret).trim();

  const rawEnvProvider = (env.SENTINEL_HUB_PROVIDER ?? '').trim();
  const providerExplicit = Boolean(overrideConfig?.provider || rawEnvProvider);
  const provider =
    overrideConfig?.provider ??
    (envCreds.usedCopernicusAlias && !rawEnvProvider
      ? 'cdse'
      : normalizeProvider(rawEnvProvider, clientId));
  const defaults = SENTINEL_HUB_ENDPOINTS[provider];

  const hasCredentials = clientId.length > 0 && clientSecret.length > 0;
  if (!hasCredentials && options.strict) {
    throw new Error(
      'Missing Sentinel Hub OAuth credentials. Set SENTINEL_HUB_CLIENT_ID and SENTINEL_HUB_CLIENT_SECRET in server environment variables.',
    );
  }

  const tokenUrl = validateSentinelHubUrl(
    (overrideConfig?.tokenUrl ?? env.SENTINEL_HUB_TOKEN_URL ?? defaults.tokenUrl).trim(),
    'SENTINEL_HUB_TOKEN_URL',
  );
  const baseUrl = validateSentinelHubUrl(
    (overrideConfig?.baseUrl ?? env.SENTINEL_HUB_BASE_URL ?? defaults.baseUrl).trim(),
    'SENTINEL_HUB_BASE_URL',
  );

  const refreshBufferMs =
    typeof overrideConfig?.refreshBufferMs === 'number' && overrideConfig.refreshBufferMs >= 0
      ? overrideConfig.refreshBufferMs
      : DEFAULT_REFRESH_BUFFER_MS;

  const requestTimeoutMs =
    typeof overrideConfig?.requestTimeoutMs === 'number' && overrideConfig.requestTimeoutMs > 0
      ? overrideConfig.requestTimeoutMs
      : DEFAULT_REQUEST_TIMEOUT_MS;

  const mode: SentinelHubMode = overrideConfig?.mode ?? (hasCredentials ? 'live' : 'fallback');

  return {
    mode,
    provider,
    providerExplicit,
    clientId,
    clientSecret,
    tokenUrl,
    baseUrl,
    refreshBufferMs,
    requestTimeoutMs,
    fallbackReason:
      mode === 'fallback'
        ? 'SENTINEL_HUB_CLIENT_ID ou SENTINEL_HUB_CLIENT_SECRET absent — bascule automatique vers les données publiques Sentinel-2 (Earth Search + DEM Terrarium).'
        : undefined,
  };
}

function buildSimulatedApiResponse(targetUrl: string, provider: SentinelHubProvider): Response {
  const pathname = new URL(targetUrl).pathname;
  const nowIso = new Date().toISOString();

  if (pathname.includes('/catalog/')) {
    return new Response(
      JSON.stringify({
        type: 'FeatureCollection',
        features: [
          {
            id: 'S2A_MSIL2A_20261118T111251_N0511_R137_T29RNQ_FALLBACK',
            type: 'Feature',
            bbox: [-7.875, 31.205, -7.865, 31.215],
            properties: {
              datetime: '2026-11-18T11:12:51Z',
              'eo:cloud_cover': 4.2,
              platform: 'sentinel-2a',
              constellation: 'sentinel-2',
              's2:mgrs_tile': '29RNQ',
              'view:sun_elevation': 38.4,
              'view:sun_azimuth': 159.2,
            },
          },
        ],
        context: {
          mode: 'fallback',
          provider,
          generatedAt: nowIso,
        },
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'X-AtlasSat-Mode': 'fallback',
        },
      },
    );
  }

  return new Response(
    JSON.stringify({
      status: 'OK',
      mode: 'fallback',
      provider,
      generatedAt: nowIso,
      data: [],
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'X-AtlasSat-Mode': 'fallback',
      },
    },
  );
}

export class SentinelHubAuthClient {
  private readonly configOverride?: Partial<SentinelHubConfig>;
  private readonly envOverride?: Record<string, string | undefined>;
  private readonly fetchImpl: typeof fetch;
  private readonly nowImpl: () => number;
  private readonly strict: boolean;

  private cachedToken: CachedSentinelHubToken | null = null;
  private inFlightRequest: Promise<CachedSentinelHubToken> | null = null;
  private resolvedProvider: SentinelHubProvider | null = null;

  constructor(options: SentinelHubAuthClientOptions = {}) {
    this.configOverride = options.config;
    this.envOverride = options.env;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.nowImpl = options.nowImpl ?? (() => Date.now());
    this.strict = options.strict ?? false;
  }

  getConfig(): SentinelHubConfig {
    const base = loadSentinelHubConfig(this.configOverride, this.envOverride, {
      strict: this.strict,
    });
    if (this.resolvedProvider && this.resolvedProvider !== base.provider) {
      const ep = SENTINEL_HUB_ENDPOINTS[this.resolvedProvider];
      return {
        ...base,
        provider: this.resolvedProvider,
        tokenUrl: ep.tokenUrl,
        baseUrl: ep.baseUrl,
      };
    }
    return base;
  }

  isFallbackMode(): boolean {
    return this.getConfig().mode === 'fallback';
  }

  getEndpoints(): SentinelHubEndpoints {
    const config = this.getConfig();
    return {
      tokenUrl: config.tokenUrl,
      baseUrl: config.baseUrl,
      processUrl: `${config.baseUrl}/api/v1/process`,
      catalogUrl: `${config.baseUrl}/api/v1/catalog/1.0.0/search`,
      statisticsUrl: `${config.baseUrl}/api/v1/statistics`,
    };
  }

  clearTokenCache(): void {
    this.cachedToken = null;
    this.inFlightRequest = null;
  }

  isTokenValid(bufferMs?: number): boolean {
    if (!this.cachedToken) return false;
    const effectiveBuffer =
      bufferMs ?? this.configOverride?.refreshBufferMs ?? DEFAULT_REFRESH_BUFFER_MS;
    return this.nowImpl() + effectiveBuffer < this.cachedToken.expiresAtMs;
  }

  async getAccessToken(options: { forceRefresh?: boolean } = {}): Promise<string> {
    const config = this.getConfig();

    if (config.mode === 'fallback') {
      const issuedAtMs = this.nowImpl();
      this.cachedToken = {
        accessToken: FALLBACK_ACCESS_TOKEN,
        tokenType: 'Bearer',
        expiresAtMs: issuedAtMs + 3600_000,
        provider: config.provider,
        simulated: true,
      };
      return this.cachedToken.accessToken;
    }

    if (!options.forceRefresh && this.isTokenValid(config.refreshBufferMs) && this.cachedToken) {
      return this.cachedToken.accessToken;
    }

    if (this.inFlightRequest) {
      const token = await this.inFlightRequest;
      return token.accessToken;
    }

    const requestPromise = this.requestNewTokenWithAutoProvider(config);
    this.inFlightRequest = requestPromise;

    try {
      const token = await requestPromise;
      this.cachedToken = token;
      this.resolvedProvider = token.provider;
      return token.accessToken;
    } finally {
      if (this.inFlightRequest === requestPromise) {
        this.inFlightRequest = null;
      }
    }
  }

  async getAuthHeaders(
    options: { forceRefresh?: boolean } = {},
  ): Promise<Record<string, string>> {
    const accessToken = await this.getAccessToken(options);
    return {
      Authorization: `Bearer ${accessToken}`,
    };
  }

  async authenticatedFetch(
    endpointPathOrUrl: string,
    init: RequestInit = {},
  ): Promise<Response> {
    const config = this.getConfig();
    if (config.mode === 'fallback') {
      const fallbackUrl = endpointPathOrUrl.startsWith('http')
        ? validateSentinelHubUrl(endpointPathOrUrl, 'Sentinel Hub API URL')
        : validateSentinelHubUrl(
            `${config.baseUrl}/${endpointPathOrUrl.replace(/^\/+/, '')}`,
            'Sentinel Hub API URL',
          );
      return buildSimulatedApiResponse(fallbackUrl, config.provider);
    }

    const execute = async (forceRefresh: boolean): Promise<Response> => {
      const authHeaders = await this.getAuthHeaders({ forceRefresh });
      // Re-read config after getAuthHeaders in case provider auto-detection switched to CDSE
      const activeConfig = this.getConfig();
      const targetUrl = endpointPathOrUrl.startsWith('http')
        ? validateSentinelHubUrl(endpointPathOrUrl, 'Sentinel Hub API URL')
        : validateSentinelHubUrl(
            `${activeConfig.baseUrl}/${endpointPathOrUrl.replace(/^\/+/, '')}`,
            'Sentinel Hub API URL',
          );

      const headers = new Headers(init.headers);
      headers.set('Authorization', authHeaders.Authorization);
      return this.fetchImpl(targetUrl, {
        ...init,
        headers,
      });
    };

    const firstResponse = await execute(false);
    if (firstResponse.status !== 401) {
      return firstResponse;
    }

    this.clearTokenCache();
    return execute(true);
  }

  async fetchSentinel2ProcessTiff(params: {
    bbox: [number, number, number, number];
    fromIso: string;
    toIso: string;
    width: number;
    height: number;
    maxCloudCover: number;
  }): Promise<ArrayBuffer | null> {
    if (this.isFallbackMode()) return null;

    const res = await this.authenticatedFetch('/api/v1/process', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'image/tiff',
      },
      body: JSON.stringify({
        input: {
          bounds: {
            bbox: params.bbox,
            properties: { crs: 'http://www.opengis.net/def/crs/EPSG/0/4326' },
          },
          data: [
            {
              type: 'sentinel-2-l2a',
              dataFilter: {
                timeRange: { from: params.fromIso, to: params.toIso },
                maxCloudCoverage: Math.round(params.maxCloudCover),
                mosaickingOrder: 'leastCC',
              },
            },
          ],
        },
        output: {
          width: params.width,
          height: params.height,
          responses: [{ identifier: 'default', format: { type: 'image/tiff' } }],
        },
        evalscript: SENTINEL2_EVALSCRIPT,
      }),
    });

    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return buf.byteLength > 100 ? buf : null;
  }

  /**
   * Fetches a cloud-filtered (<5% cloud cover) July–August seasonal pixel-wise median
   * from Copernicus CDSE / Sentinel Hub using server-side ORBIT mosaicking.
   */
  async fetchSentinel2SummerMedianTiff(params: {
    bbox: [number, number, number, number];
    year: number;
    width: number;
    height: number;
    maxCloudCover?: number;
  }): Promise<ArrayBuffer | null> {
    if (this.isFallbackMode()) return null;

    const fromIso = `${params.year}-07-01T00:00:00Z`;
    const toIso = `${params.year}-08-31T23:59:59Z`;
    const cloudMax = Math.max(1, Math.min(20, Math.round(params.maxCloudCover ?? 5)));

    const res = await this.authenticatedFetch('/api/v1/process', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'image/tiff',
      },
      body: JSON.stringify({
        input: {
          bounds: {
            bbox: params.bbox,
            properties: { crs: 'http://www.opengis.net/def/crs/EPSG/0/4326' },
          },
          data: [
            {
              type: 'sentinel-2-l2a',
              dataFilter: {
                timeRange: { from: fromIso, to: toIso },
                maxCloudCoverage: cloudMax,
              },
            },
          ],
        },
        output: {
          width: params.width,
          height: params.height,
          responses: [{ identifier: 'default', format: { type: 'image/tiff' } }],
        },
        evalscript: SENTINEL2_SUMMER_MEDIAN_EVALSCRIPT,
      }),
    });

    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return buf.byteLength > 100 ? buf : null;
  }

  async fetchSentinel1SarProcessTiff(params: {
    bbox: [number, number, number, number];
    fromIso: string;
    toIso: string;
    width: number;
    height: number;
    orbitDirection?: 'ASCENDING' | 'DESCENDING';
  }): Promise<ArrayBuffer | null> {
    if (this.isFallbackMode()) return null;

    const dataFilter: Record<string, unknown> = {
      timeRange: { from: params.fromIso, to: params.toIso },
      acquisitionMode: 'IW',
      polarization: 'DV',
    };
    if (params.orbitDirection) {
      dataFilter.orbitDirection = params.orbitDirection;
    }

    const res = await this.authenticatedFetch('/api/v1/process', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'image/tiff',
      },
      body: JSON.stringify({
        input: {
          bounds: {
            bbox: params.bbox,
            properties: { crs: 'http://www.opengis.net/def/crs/EPSG/0/4326' },
          },
          data: [
            {
              type: 'sentinel-1-grd',
              dataFilter,
              processing: {
                backCoeff: 'GAMMA0_TERRAIN',
                orthorectify: true,
                demInstance: 'COPERNICUS',
              },
            },
          ],
        },
        output: {
          width: params.width,
          height: params.height,
          responses: [{ identifier: 'default', format: { type: 'image/tiff' } }],
        },
        evalscript: SENTINEL1_SAR_EVALSCRIPT,
      }),
    });

    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return buf.byteLength > 100 ? buf : null;
  }

  async verifyLiveConnection(
    bbox: [number, number, number, number] = [-7.87263, 31.20775, -7.86737, 31.21225],
  ): Promise<{
    configured: boolean;
    connected: boolean;
    provider: SentinelHubProvider;
    sentinel2Live: boolean;
    sentinel1Live: boolean;
    sentinel2Bytes: number;
    sentinel1Bytes: number;
    authError?: string;
    sentinel2Error?: string;
    sentinel1Error?: string;
  }> {
    const cfg = this.getConfig();
    if (cfg.mode === 'fallback') {
      return {
        configured: false,
        connected: false,
        provider: cfg.provider,
        sentinel2Live: false,
        sentinel1Live: false,
        sentinel2Bytes: 0,
        sentinel1Bytes: 0,
        authError: 'Credentials not configured',
      };
    }

    try {
      await this.getAccessToken();
    } catch (err) {
      return {
        configured: true,
        connected: false,
        provider: this.getConfig().provider,
        sentinel2Live: false,
        sentinel1Live: false,
        sentinel2Bytes: 0,
        sentinel1Bytes: 0,
        authError: err instanceof Error ? err.message : 'OAuth error',
      };
    }

    const activeProvider = this.getConfig().provider;
    const now = new Date();
    const toIso = now.toISOString().slice(0, 19) + 'Z';
    const fromIso = new Date(now.getTime() - 90 * 86_400_000).toISOString().slice(0, 19) + 'Z';

    let s2Bytes = 0;
    let s1Bytes = 0;
    let s2Error: string | undefined;
    let s1Error: string | undefined;

    await Promise.all([
      (async () => {
        try {
          const res = await this.authenticatedFetch('/api/v1/process', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'image/tiff' },
            body: JSON.stringify({
              input: {
                bounds: { bbox, properties: { crs: 'http://www.opengis.net/def/crs/EPSG/0/4326' } },
                data: [
                  {
                    type: 'sentinel-2-l2a',
                    dataFilter: {
                      timeRange: { from: fromIso, to: toIso },
                      maxCloudCoverage: 40,
                      mosaickingOrder: 'leastCC',
                    },
                  },
                ],
              },
              output: {
                width: 16,
                height: 16,
                responses: [{ identifier: 'default', format: { type: 'image/tiff' } }],
              },
              evalscript: SENTINEL2_EVALSCRIPT,
            }),
          });
          if (res.ok) {
            s2Bytes = (await res.arrayBuffer()).byteLength;
          } else {
            s2Error = `HTTP ${res.status}: ${(await res.text()).slice(0, 180)}`;
          }
        } catch (err) {
          s2Error = err instanceof Error ? err.message : String(err);
        }
      })(),
      (async () => {
        try {
          const res = await this.authenticatedFetch('/api/v1/process', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'image/tiff' },
            body: JSON.stringify({
              input: {
                bounds: { bbox, properties: { crs: 'http://www.opengis.net/def/crs/EPSG/0/4326' } },
                data: [
                  {
                    type: 'sentinel-1-grd',
                    dataFilter: {
                      timeRange: { from: fromIso, to: toIso },
                      acquisitionMode: 'IW',
                      polarization: 'DV',
                    },
                    processing: {
                      backCoeff: 'GAMMA0_TERRAIN',
                      orthorectify: true,
                      demInstance: 'COPERNICUS',
                    },
                  },
                ],
              },
              output: {
                width: 16,
                height: 16,
                responses: [{ identifier: 'default', format: { type: 'image/tiff' } }],
              },
              evalscript: SENTINEL1_SAR_EVALSCRIPT,
            }),
          });
          if (res.ok) {
            s1Bytes = (await res.arrayBuffer()).byteLength;
          } else {
            s1Error = `HTTP ${res.status}: ${(await res.text()).slice(0, 180)}`;
          }
        } catch (err) {
          s1Error = err instanceof Error ? err.message : String(err);
        }
      })(),
    ]);

    const s2Live = s2Bytes > 100;
    const s1Live = s1Bytes > 100;
    return {
      configured: true,
      connected: s2Live || s1Live,
      provider: activeProvider,
      sentinel2Live: s2Live,
      sentinel1Live: s1Live,
      sentinel2Bytes: s2Bytes,
      sentinel1Bytes: s1Bytes,
      sentinel2Error: s2Error,
      sentinel1Error: s1Error,
    };
  }

  private async requestNewTokenWithAutoProvider(
    config: SentinelHubConfig,
  ): Promise<CachedSentinelHubToken> {
    try {
      return await this.requestNewToken(config, config.provider, config.tokenUrl);
    } catch (primaryErr) {
      // Automatically try the alternate official provider (CDSE <-> Sentinel Hub) on auth rejection
      // (HTTP 400 invalid_client or HTTP 401 unauthorized) so Copernicus CDSE credentials work
      // even if SENTINEL_HUB_PROVIDER was omitted or set to the other host.
      if (
        primaryErr instanceof Error &&
        /HTTP (400|401)/.test(primaryErr.message)
      ) {
        const altProvider: SentinelHubProvider =
          config.provider === 'sentinel-hub' ? 'cdse' : 'sentinel-hub';
        const altTokenUrl = SENTINEL_HUB_ENDPOINTS[altProvider].tokenUrl;
        try {
          return await this.requestNewToken(config, altProvider, altTokenUrl);
        } catch {
          throw primaryErr;
        }
      }
      throw primaryErr;
    }
  }

  private async requestNewToken(
    config: SentinelHubConfig,
    provider: SentinelHubProvider,
    tokenUrl: string,
  ): Promise<CachedSentinelHubToken> {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: config.clientId,
      client_secret: config.clientSecret,
    });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.requestTimeoutMs);

    try {
      const response = await this.fetchImpl(tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: body.toString(),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errorCode = '';
        try {
          const errJson = (await response.json()) as {
            error?: string;
            error_description?: string;
          };
          errorCode = errJson.error || '';
        } catch {
          // Ignore non-JSON error bodies
        }
        const suffix = errorCode ? ` (${errorCode})` : '';
        throw new Error(
          `Sentinel Hub OAuth token request failed with HTTP ${response.status}${suffix}.`,
        );
      }

      const payload = (await response.json()) as Partial<SentinelHubTokenResponse>;
      if (
        typeof payload.access_token !== 'string' ||
        payload.access_token.trim().length === 0 ||
        typeof payload.expires_in !== 'number' ||
        !Number.isFinite(payload.expires_in) ||
        payload.expires_in <= 0
      ) {
        throw new Error('Sentinel Hub OAuth token response was missing access_token or expires_in.');
      }

      const issuedAtMs = this.nowImpl();
      return {
        accessToken: payload.access_token,
        tokenType: payload.token_type || 'Bearer',
        expiresAtMs: issuedAtMs + payload.expires_in * 1000,
        provider,
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(
          `Sentinel Hub OAuth token request timed out after ${config.requestTimeoutMs}ms.`,
        );
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

const defaultSentinelHubClient = new SentinelHubAuthClient();

export function getSentinelHubAccessToken(
  options?: { forceRefresh?: boolean },
): Promise<string> {
  return defaultSentinelHubClient.getAccessToken(options);
}

export function getSentinelHubAuthHeaders(
  options?: { forceRefresh?: boolean },
): Promise<Record<string, string>> {
  return defaultSentinelHubClient.getAuthHeaders(options);
}

export function sentinelHubFetch(
  endpointPathOrUrl: string,
  init?: RequestInit,
): Promise<Response> {
  return defaultSentinelHubClient.authenticatedFetch(endpointPathOrUrl, init);
}

export function clearSentinelHubTokenCache(): void {
  defaultSentinelHubClient.clearTokenCache();
}

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SentinelFallbackEngine,
  validateScanBbox,
} from '../../server/handlers/sentinelFallbackEngine.ts';
import {
  isSentinelHubConfigured,
  loadSentinelHubConfig,
  SENTINEL_HUB_ENDPOINTS,
  SentinelHubAuthClient,
  validateSentinelHubUrl,
} from './sentinelHub.ts';

test('loadSentinelHubConfig resolves Sentinel Hub and CDSE endpoints in live mode', () => {
  const shConfig = loadSentinelHubConfig(undefined, {
    SENTINEL_HUB_CLIENT_ID: 'sh-client-id',
    SENTINEL_HUB_CLIENT_SECRET: 'sh-client-secret',
  });
  assert.equal(shConfig.mode, 'live');
  assert.equal(shConfig.provider, 'sentinel-hub');
  assert.equal(shConfig.tokenUrl, SENTINEL_HUB_ENDPOINTS['sentinel-hub'].tokenUrl);
  assert.equal(shConfig.baseUrl, SENTINEL_HUB_ENDPOINTS['sentinel-hub'].baseUrl);
  assert.equal(isSentinelHubConfigured({ SENTINEL_HUB_CLIENT_ID: 'a', SENTINEL_HUB_CLIENT_SECRET: 'b' }), true);

  const cdseConfig = loadSentinelHubConfig(undefined, {
    SENTINEL_HUB_PROVIDER: 'cdse',
    SENTINEL_HUB_CLIENT_ID: 'cdse-client-id',
    SENTINEL_HUB_CLIENT_SECRET: 'cdse-client-secret',
  });
  assert.equal(cdseConfig.mode, 'live');
  assert.equal(cdseConfig.provider, 'cdse');
  assert.equal(cdseConfig.tokenUrl, SENTINEL_HUB_ENDPOINTS.cdse.tokenUrl);
  assert.equal(cdseConfig.baseUrl, SENTINEL_HUB_ENDPOINTS.cdse.baseUrl);
});

test('loadSentinelHubConfig enters fallback mode when credentials are unset and enforces strict/host validation', () => {
  const fallbackConfig = loadSentinelHubConfig(undefined, {});
  assert.equal(fallbackConfig.mode, 'fallback');
  assert.equal(fallbackConfig.provider, 'sentinel-hub');
  assert.equal(isSentinelHubConfigured({}), false);

  assert.throws(
    () => loadSentinelHubConfig(undefined, {}, { strict: true }),
    /Missing Sentinel Hub OAuth credentials/,
  );

  assert.throws(
    () => validateSentinelHubUrl('http://services.sentinel-hub.com/api/v1/process', 'URL'),
    /HTTPS is required/,
  );

  assert.throws(
    () => validateSentinelHubUrl('https://169.254.169.254/latest/meta-data', 'URL'),
    /Disallowed host/,
  );
});

test('SentinelHubAuthClient simulates tokens and Catalog API responses in fallback mode without network calls', async () => {
  let networkCalled = false;
  const failFetch: typeof fetch = async () => {
    networkCalled = true;
    throw new Error('Network should not be called in fallback mode');
  };

  const client = new SentinelHubAuthClient({
    env: {},
    fetchImpl: failFetch,
  });

  assert.equal(client.isFallbackMode(), true);
  const token = await client.getAccessToken();
  assert.equal(typeof token, 'string');
  assert.ok(token.length > 0);

  const res = await client.authenticatedFetch('/api/v1/catalog/1.0.0/search', {
    method: 'POST',
    body: JSON.stringify({ collections: ['sentinel-2-l2a'] }),
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('X-AtlasSat-Mode'), 'fallback');
  const body = (await res.json()) as { features: unknown[]; context: { mode: string } };
  assert.equal(body.context.mode, 'fallback');
  assert.ok(body.features.length >= 1);
  assert.equal(networkCalled, false);
});

test('SentinelHubAuthClient fetches, caches, deduplicates, and refreshes OAuth2 access tokens in live mode', async () => {
  let now = 1_700_000_000_000;
  let tokenCallCount = 0;

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    assert.equal(url, SENTINEL_HUB_ENDPOINTS['sentinel-hub'].tokenUrl);
    assert.equal(init?.method, 'POST');
    assert.match(String(init?.body), /grant_type=client_credentials/);
    assert.match(String(init?.body), /client_id=test-id/);
    assert.match(String(init?.body), /client_secret=test-secret/);

    tokenCallCount += 1;
    return new Response(
      JSON.stringify({
        access_token: `token-${tokenCallCount}`,
        token_type: 'Bearer',
        expires_in: 600,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const client = new SentinelHubAuthClient({
    env: {
      SENTINEL_HUB_CLIENT_ID: 'test-id',
      SENTINEL_HUB_CLIENT_SECRET: 'test-secret',
    },
    fetchImpl: mockFetch,
    nowImpl: () => now,
  });

  const [t1, t2] = await Promise.all([client.getAccessToken(), client.getAccessToken()]);
  assert.equal(t1, 'token-1');
  assert.equal(t2, 'token-1');
  assert.equal(tokenCallCount, 1);

  now += 500_000;
  assert.equal(await client.getAccessToken(), 'token-1');
  assert.equal(tokenCallCount, 1);

  now += 50_000;
  assert.equal(await client.getAccessToken(), 'token-2');
  assert.equal(tokenCallCount, 2);
});

test('authenticatedFetch retries once with a fresh token on HTTP 401 in live mode', async () => {
  let tokenCallCount = 0;
  let apiCallCount = 0;

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url === SENTINEL_HUB_ENDPOINTS.cdse.tokenUrl) {
      tokenCallCount += 1;
      return new Response(
        JSON.stringify({
          access_token: `cdse-token-${tokenCallCount}`,
          token_type: 'Bearer',
          expires_in: 600,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    apiCallCount += 1;
    const authHeader = new Headers(init?.headers).get('Authorization');
    if (apiCallCount === 1) {
      assert.equal(authHeader, 'Bearer cdse-token-1');
      return new Response('Unauthorized', { status: 401 });
    }
    assert.equal(authHeader, 'Bearer cdse-token-2');
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const client = new SentinelHubAuthClient({
    env: {
      SENTINEL_HUB_PROVIDER: 'cdse',
      SENTINEL_HUB_CLIENT_ID: 'cdse-id',
      SENTINEL_HUB_CLIENT_SECRET: 'cdse-secret',
    },
    fetchImpl: mockFetch,
  });

  const res = await client.authenticatedFetch('/api/v1/catalog/1.0.0/search', {
    method: 'POST',
    body: JSON.stringify({ collections: ['sentinel-2-l2a'] }),
  });

  assert.equal(res.status, 200);
  assert.equal(tokenCallCount, 2);
  assert.equal(apiCallCount, 2);
});

test('SentinelHubAuthClient auto-switches to CDSE when default Sentinel Hub provider returns 401', async () => {
  const seenUrls: string[] = [];
  const mockFetch: typeof fetch = async (input) => {
    const url = String(input);
    seenUrls.push(url);
    if (url === SENTINEL_HUB_ENDPOINTS['sentinel-hub'].tokenUrl) {
      return new Response(JSON.stringify({ error: 'invalid_client' }), { status: 401 });
    }
    if (url === SENTINEL_HUB_ENDPOINTS.cdse.tokenUrl) {
      return new Response(
        JSON.stringify({ access_token: 'cdse-auto-token', token_type: 'Bearer', expires_in: 600 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response('Not found', { status: 404 });
  };

  const client = new SentinelHubAuthClient({
    env: {
      SENTINEL_HUB_CLIENT_ID: 'my-cdse-id',
      SENTINEL_HUB_CLIENT_SECRET: 'my-cdse-secret',
    },
    fetchImpl: mockFetch,
  });

  const token = await client.getAccessToken();
  assert.equal(token, 'cdse-auto-token');
  assert.equal(client.getConfig().provider, 'cdse');
  assert.deepEqual(seenUrls, [
    SENTINEL_HUB_ENDPOINTS['sentinel-hub'].tokenUrl,
    SENTINEL_HUB_ENDPOINTS.cdse.tokenUrl,
  ]);
});

test('SentinelFallbackEngine validates bbox and produces complete Pass1 + Pass2 responses with valid PNG overlays', async () => {
  assert.equal(validateScanBbox([10, 20, 5, 30]), null);
  assert.equal(validateScanBbox([-7.875, 31.205, -7.865, 31.215])?.length, 4);

  const client = new SentinelHubAuthClient({ env: {} });
  const engine = new SentinelFallbackEngine(client, { disableRemoteFetch: true });

  const pass1 = await engine.runPass1({
    bbox: [-7.875, 31.205, -7.865, 31.215],
    precision_mode: 'high_precision',
    reference_points: [{ lat: 31.21, lon: -7.87, label: 'REF-1' }],
  });

  assert.ok(pass1.scan_id.startsWith('scan_'));
  assert.ok(pass1.candidate_scenes.length >= 1);

  const pass2 = engine.runPass2(pass1.scan_id, 'high_precision');
  assert.ok(pass2);
  assert.ok(pass2.layers.anomaly.overlay_base64.startsWith('data:image/png;base64,'));
  assert.ok(pass2.layers.palsar.overlay_base64.startsWith('data:image/png;base64,'));
  assert.ok(pass2.cavities.targets.length >= 1);
  assert.ok(pass2.caches.targets.length >= 1);
  assert.ok(pass2.surfer_grid_3d && pass2.surfer_grid_3d.rows === 28);
  assert.ok(pass2.signature_match && pass2.signature_match.matches.length >= 1);
});

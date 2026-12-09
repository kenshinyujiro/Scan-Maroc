import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import { createAuthHandlers } from './server/auth.ts';
import { loadServerConfig } from './server/config.ts';
import { createDocumentAnalyzeHandler } from './server/handlers/documentHandler.ts';
import { createGeocodeHandler } from './server/handlers/geocodeHandler.ts';
import { createGeospatialProxyHandler } from './server/handlers/scanProxyHandler.ts';
import { SentinelFallbackEngine } from './server/handlers/sentinelFallbackEngine.ts';
import { postToAwsAnalyser } from './server/services/awsAnalyserClient.ts';
import {
  runMultiAiCrossReview,
  type MultiAiReviewRequestPayload,
} from './server/services/multiAiReviewService.ts';
import { searchOpenSourceTaqyidArchives } from './server/services/openSourceArchiveSearch.ts';
import { ArtifactStore } from './server/storage/artifactStore.ts';
import { SentinelHubAuthClient } from './src/services/sentinelHub.ts';

async function bootstrap(): Promise<void> {
  const config = loadServerConfig();
  const artifactStore = new ArtifactStore(config);
  const auth = createAuthHandlers(config);
  const handleGeocode = createGeocodeHandler();
  const handleAnalyzeDocument = createDocumentAnalyzeHandler(config);
  const sentinelHubClient = new SentinelHubAuthClient({ config: config.sentinelHub });
  const fallbackEngine = new SentinelFallbackEngine(sentinelHubClient, {
    openTopographyApiKey: config.openTopographyApiKey,
  });
  const proxyToGeospatial = createGeospatialProxyHandler(config, fallbackEngine);

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  // Public health endpoint (Cloud Run / ALB / API Gateway readiness)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      architecture: 'modular-cloud-ready',
      mode: config.isProduction ? 'production' : 'development',
      geospatialBackend: config.geospatialApiUrl
        ? 'external'
        : config.sentinelHub.mode === 'live'
          ? 'aws-analyser+sentinel-hub-live'
          : 'aws-analyser+fallback',
      awsAnalyserEndpoint: config.awsAnalyserUrl,
      sentinelHubMode: config.sentinelHub.mode,
      sentinelHubProvider: config.sentinelHub.provider,
      openTopographyApiConfigured: Boolean(config.openTopographyApiKey),
      publicImagerySources: ['esri-world-imagery', 'sentinel-2-l2a', 'opentopography-dem'],
      region: config.awsRegion,
      storage: artifactStore.describeTarget('health-probe').storageDriver,
    });
  });

  // Authentication Gate Endpoints
  app.post('/api/auth/login', auth.login);
  app.post('/api/auth/logout', auth.logout);
  app.get('/api/auth/session', auth.session);

  // Protected Domain APIs (API Gateway / Lambda / Cloud Run boundary)
  app.get('/api/copernicus/status', auth.requireAuth, async (_req, res) => {
    try {
      const status = await sentinelHubClient.verifyLiveConnection();
      res.status(200).json(status);
    } catch (err) {
      res.status(200).json({
        configured: !sentinelHubClient.isFallbackMode(),
        connected: false,
        provider: sentinelHubClient.getConfig().provider,
        sentinel2Live: false,
        sentinel1Live: false,
        sentinel2Bytes: 0,
        sentinel1Bytes: 0,
        authError: err instanceof Error ? err.message : 'Verification error',
      });
    }
  });

  // Direct authenticated POST relay to the user's AWS API Gateway /analyser endpoint
  app.post('/api/analyser', auth.requireAuth, async (req, res) => {
    const payload =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    const dispatch = await postToAwsAnalyser({
      url: config.awsAnalyserUrl,
      apiKey: config.awsAnalyserApiKey,
      action: 'custom_analysis',
      payload,
    });
    if (dispatch.meta.request_id) {
      res.setHeader('X-AtlasSat-AWS-Request-Id', dispatch.meta.request_id);
    }
    res.status(dispatch.meta.connected ? 200 : 502).json({
      ok: dispatch.meta.connected,
      aws_analyser: dispatch.meta,
      data: dispatch.parsedBody,
    });
  });

  app.get('/api/geocode', auth.requireAuth, handleGeocode);
  app.post('/api/analyze-document', auth.requireAuth, handleAnalyzeDocument);

  // Open-Source Historical Archives & Taqyid Auto-Locator (Archive.org + Wikipedia + Wikidata + OSM + Grounded Web Search)
  app.post('/api/opensource-archives/search', auth.requireAuth, async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const query = typeof body.query === 'string' ? body.query.trim().slice(0, 1200) : '';
    const regionHint = typeof body.regionHint === 'string' ? body.regionHint.trim().slice(0, 160) : '';
    const historicalEra = typeof body.historicalEra === 'string' ? body.historicalEra.trim().slice(0, 120) : '';
    const uiLang = body.uiLang === 'ar' ? 'ar' : 'fr';

    if (query.length < 3) {
      res.status(400).json({
        detail:
          uiLang === 'ar'
            ? 'يرجى إدخال معلومة أو مقطع من التقييدة (3 أحرف على الأقل).'
            : 'Veuillez saisir un extrait de taqyid ou un indice (au moins 3 caractères).',
      });
      return;
    }

    try {
      const result = await searchOpenSourceTaqyidArchives({
        query,
        regionHint: regionHint || undefined,
        historicalEra: historicalEra || undefined,
        uiLang,
      });
      res.status(200).json(result);
    } catch (err) {
      res.status(502).json({
        detail:
          err instanceof Error
            ? err.message
            : 'Erreur lors de la recherche dans les archives open-source.',
      });
    }
  });

  // Complementary Multi-AI Scientific Cross-Review (Gemini 4 Geo + Adversarial Skeptic + optional DeepSeek API)
  app.post('/api/ai/multi-review', auth.requireAuth, async (req, res) => {
    const body = (req.body ?? {}) as Partial<MultiAiReviewRequestPayload>;
    const lat = Number(body.lat);
    const lon = Number(body.lon);
    const targetId = typeof body.target_id === 'string' ? body.target_id.trim().slice(0, 32) : '';
    if (!targetId || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      res.status(400).json({ detail: 'Paramètres cibles invalides pour la revue IA multi-systèmes.' });
      return;
    }

    try {
      const review = await runMultiAiCrossReview({
        ...body,
        target_id: targetId,
        target_kind:
          body.target_kind === 'cavity' || body.target_kind === 'signature'
            ? body.target_kind
            : 'cache',
        lat,
        lon,
      });
      res.status(200).json(review);
    } catch (err) {
      const status =
        typeof (err as { statusCode?: number }).statusCode === 'number'
          ? (err as { statusCode: number }).statusCode
          : 500;
      res.status(status).json({
        detail: err instanceof Error ? err.message : 'Erreur lors de la revue IA multi-systèmes.',
      });
    }
  });

  // High-precision 1 m² Spot Inspector (double-click on map -> OpenTopography DEM + Sentinel + OSM)
  app.post('/api/inspect-spot', auth.requireAuth, async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const lat = Number(body.lat);
    const lon = Number(body.lon);
    const rawScanId = typeof body.scan_id === 'string' ? body.scan_id.trim() : '';
    const scanId = /^[a-zA-Z0-9_-]{4,64}$/.test(rawScanId) ? rawScanId : undefined;
    const deepVerify = body.deep_verify !== false;

    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) {
      res.status(400).json({
        detail: 'Coordonnées GPS invalides pour l’inspection 1m².',
      });
      return;
    }

    try {
      const [inspection, awsDispatch] = await Promise.all([
        fallbackEngine.inspectSpot1m(lat, lon, scanId, { deepVerify }),
        postToAwsAnalyser({
          url: config.awsAnalyserUrl,
          apiKey: config.awsAnalyserApiKey,
          action: 'inspect_spot_1m',
          payload: {
            lat,
            lon,
            scan_id: scanId ?? null,
            deep_verify: deepVerify,
            target_precision_m: 1.0,
            exact_pixel_center_lock: true,
          },
          timeoutMs: 6500,
        }),
      ]);
      res.setHeader(
        'X-AtlasSat-AWS-Analyser',
        awsDispatch.meta.connected ? 'connected' : 'fallback',
      );
      if (awsDispatch.meta.request_id) {
        res.setHeader('X-AtlasSat-AWS-Request-Id', awsDispatch.meta.request_id);
      }
      res.status(200).json({
        ...inspection,
        aws_analyser: awsDispatch.meta,
      });
    } catch (err) {
      res.status(502).json({
        detail:
          err instanceof Error
            ? err.message
            : 'Erreur lors de l’inspection 1m² du point sélectionné.',
      });
    }
  });

  app.all('/api/*', auth.requireAuth, proxyToGeospatial);

  if (!config.isProduction) {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    // In preview proxy environments where HMR WebSockets are disabled/unreachable,
    // Vite 8's built-in /@vite/client still attempts `new WebSocket(...:24678)` and
    // throws `Error: WebSocket closed without opened.`. Serve a clean, zero-WebSocket
    // client shim that preserves CSS injection and module hot-context exports.
    const noWsViteClientShim = [
      'const sheetsMap = new Map();',
      'export function updateStyle(id, content) {',
      '  let style = sheetsMap.get(id);',
      '  if (!style) {',
      '    style = document.createElement("style");',
      '    style.setAttribute("type", "text/css");',
      '    style.setAttribute("data-vite-dev-id", id);',
      '    style.textContent = content;',
      '    document.head.appendChild(style);',
      '    sheetsMap.set(id, style);',
      '  } else {',
      '    style.textContent = content;',
      '  }',
      '}',
      'export function removeStyle(id) {',
      '  const style = sheetsMap.get(id);',
      '  if (style) {',
      '    document.head.removeChild(style);',
      '    sheetsMap.delete(id);',
      '  }',
      '}',
      'export function createHotContext() {',
      '  const noop = () => {};',
      '  return {',
      '    data: {},',
      '    accept: noop,',
      '    acceptExports: noop,',
      '    dispose: noop,',
      '    prune: noop,',
      '    invalidate: noop,',
      '    on: noop,',
      '    off: noop,',
      '    send: noop,',
      '  };',
      '}',
      'export function injectQuery(url, queryToInject) {',
      '  if (typeof url !== "string" || (!url.startsWith(".") && !url.startsWith("/"))) return url;',
      '  const [base, hash = ""] = url.split("#");',
      '  const sep = base.includes("?") ? "&" : "?";',
      '  return `${base}${sep}${queryToInject}${hash ? "#" + hash : ""}`;',
      '}',
      'export class ErrorOverlay {}',
    ].join('\n');

    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(noWsViteClientShim);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const noCacheFiles = new Set([
      '/index.html',
      '/sw.js',
      '/registerSW.js',
      '/manifest.webmanifest',
      '/version.json',
    ]);
    app.use(
      express.static(distDir, {
        etag: true,
        setHeaders: (res, filePath) => {
          const rel = `/${path.relative(distDir, filePath).replace(/\\/g, '/')}`;
          if (noCacheFiles.has(rel) || rel.endsWith('.html') || rel.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          } else if (rel.startsWith('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(
      `[AtlasSat] Serveur Node.js actif sur http://0.0.0.0:${config.port} (mode=${config.isProduction ? 'production' : 'development'}, sentinelHub=${config.sentinelHub.mode}:${config.sentinelHub.provider})`,
    );
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[AtlasSat] Échec du démarrage :', err);
  process.exit(1);
});

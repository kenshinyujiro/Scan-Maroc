import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createAuthHandlers } from './server/auth';
import { loadServerConfig } from './server/config';
import { handleAnalyzeDocument } from './server/handlers/documentHandler';
import { createGeocodeHandler } from './server/handlers/geocodeHandler';
import { PythonEngineManager } from './server/handlers/scanProxyHandler';
import { ArtifactStore } from './server/storage/artifactStore';

async function bootstrap(): Promise<void> {
  const config = loadServerConfig();
  const pythonEngine = new PythonEngineManager(config);
  const artifactStore = new ArtifactStore(config);
  const auth = createAuthHandlers(config);
  const handleGeocode = createGeocodeHandler();
  const proxyToPython = pythonEngine.createProxyHandler();

  pythonEngine.start();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  // Public health endpoint (ALB / API Gateway readiness)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      architecture: 'modular-aws-ready',
      region: config.awsRegion,
      storage: artifactStore.describeTarget('health-probe').storageDriver,
    });
  });

  // Authentication Gate Endpoints
  app.post('/api/auth/login', auth.login);
  app.post('/api/auth/logout', auth.logout);
  app.get('/api/auth/session', auth.session);

  // Protected Domain APIs (API Gateway / Lambda boundary)
  app.get('/api/geocode', auth.requireAuth, handleGeocode);
  app.post('/api/analyze-document', auth.requireAuth, handleAnalyzeDocument);
  app.all('/api/*', auth.requireAuth, proxyToPython);

  if (!config.isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(Number(process.env.PORT) || 3000, '0.0.0.0', () => {
    console.log(`[AtlasSat] Serveur actif sur http://0.0.0.0:${Number(process.env.PORT) || 3000}`);
  });

  await pythonEngine.waitForReady(12000);

  const shutdown = () => {
    pythonEngine.stop();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[AtlasSat] Échec du démarrage :', err);
  process.exit(1);
});

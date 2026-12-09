import type { Request, Response } from 'express';
import type { PrecisionMode } from '../../src/types/geospatial.ts';
import type { ServerConfig } from '../config.ts';
import {
  isFullPass1Response,
  isFullPass2Response,
  postToAwsAnalyser,
} from '../services/awsAnalyserClient.ts';
import {
  type SentinelFallbackEngine,
  validateScanBbox,
} from './sentinelFallbackEngine.ts';

function isValidPrecisionMode(value: unknown): value is PrecisionMode {
  return (
    value === 'standard' ||
    value === 'high_precision' ||
    value === 'ultra_forensic'
  );
}

async function handleWithAwsAndFallbackEngine(
  req: Request,
  res: Response,
  config: ServerConfig,
  fallbackEngine: SentinelFallbackEngine,
): Promise<boolean> {
  const cleanPath = req.path.replace(/\/+$/, '');

  if (req.method === 'POST' && cleanPath === '/api/analyze/pass1') {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const bbox = validateScanBbox(body.bbox);
    if (!bbox) {
      res.status(400).json({
        detail:
          'Coordonnées de zone (bbox) invalides. Veuillez sélectionner une zone valide sur la carte.',
      });
      return true;
    }

    const allowedSatellites = new Set([
      'sentinel2',
      'alos_palsar',
      'sentinel1_sar',
      'landsat_thermal',
      'cop_dem',
    ]);
    const satellites = Array.isArray(body.satellites)
      ? body.satellites.filter(
          (s): s is import('../../src/types/geospatial.ts').SatelliteConstellationId =>
            typeof s === 'string' && allowedSatellites.has(s),
        )
      : undefined;

    const allowedMatchClasses = new Set(['all', 'well', 'matmoura', 'toufri_jalat']);
    const referenceMatchClass =
      typeof body.reference_match_class === 'string' &&
      allowedMatchClasses.has(body.reference_match_class)
        ? (body.reference_match_class as import('../../src/types/geospatial.ts').ReferenceMatchClass)
        : 'all';

    const scanParams = {
      bbox,
      start_date: typeof body.start_date === 'string' ? body.start_date : undefined,
      end_date: typeof body.end_date === 'string' ? body.end_date : undefined,
      max_cloud_cover:
        typeof body.max_cloud_cover === 'number' ? body.max_cloud_cover : undefined,
      precision_mode: isValidPrecisionMode(body.precision_mode)
        ? body.precision_mode
        : 'high_precision',
      scene_id: typeof body.scene_id === 'string' ? body.scene_id : undefined,
      reference_points: Array.isArray(body.reference_points)
        ? body.reference_points
        : undefined,
      reference_match_class: referenceMatchClass,
      satellites: satellites && satellites.length > 0 ? satellites : undefined,
    } as const;

    const centerLat = Number(((bbox[1] + bbox[3]) / 2).toFixed(6));
    const centerLon = Number(((bbox[0] + bbox[2]) / 2).toFixed(6));

    // Send POST to the configured AWS /analyser API in parallel with our Sentinel/DEM engine
    const [awsDispatch, localResult] = await Promise.all([
      postToAwsAnalyser({
        url: config.awsAnalyserUrl,
        apiKey: config.awsAnalyserApiKey,
        action: 'pass1',
        payload: {
          ...scanParams,
          lat: centerLat,
          lon: centerLon,
          summer_baseline: {
            months: '07-08',
            years: 3,
            max_cloud_cover: 5,
            aggregation: 'median',
          },
          multi_pass_stacking: 3,
          target_precision_m: 1.0,
          exact_pixel_center_lock: true,
          basemap_reference: ['Maxar Clarity VHR', 'Google Earth VHR', 'Copernicus Sentinel-2', 'OpenTopography DEM'],
          convergence_indicators: ['NDMI', 'NDVI', 'B11_B12', 'VV_VH_DB', 'DEM_TPI'],
        },
      }),
      fallbackEngine.runPass1({ ...scanParams }),
    ]);

    res.setHeader('X-AtlasSat-Sentinel-Mode', config.sentinelHub.mode);
    res.setHeader(
      'X-AtlasSat-AWS-Analyser',
      awsDispatch.meta.connected ? 'connected' : 'fallback',
    );
    if (awsDispatch.meta.request_id) {
      res.setHeader('X-AtlasSat-AWS-Request-Id', awsDispatch.meta.request_id);
    }

    if (awsDispatch.meta.connected && isFullPass1Response(awsDispatch.parsedBody)) {
      res.status(200).json({
        ...awsDispatch.parsedBody,
        aws_analyser: {
          ...awsDispatch.meta,
          mode: 'aws_full_response',
        },
      });
      return true;
    }

    res.status(200).json({
      ...localResult,
      aws_analyser: awsDispatch.meta,
    });
    return true;
  }

  if (req.method === 'POST' && cleanPath === '/api/analyze/pass2') {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const scanId = typeof body.scan_id === 'string' ? body.scan_id.trim() : '';
    if (!scanId || scanId.length > 64) {
      res.status(400).json({
        detail: 'Identifiant de scan (scan_id) manquant ou invalide.',
      });
      return true;
    }

    const precisionMode = isValidPrecisionMode(body.precision_mode)
      ? body.precision_mode
      : undefined;

    const sessionCtx = fallbackEngine.getSessionContext(scanId);

    // Dispatch Pass 2 analysis request via POST to AWS /analyser with full bbox & multi-pass lock
    const awsDispatch = await postToAwsAnalyser({
      url: config.awsAnalyserUrl,
      apiKey: config.awsAnalyserApiKey,
      action: 'pass2',
      payload: {
        scan_id: scanId,
        precision_mode: precisionMode ?? 'high_precision',
        bbox: sessionCtx?.bbox ?? null,
        lat: sessionCtx?.centerLat ?? null,
        lon: sessionCtx?.centerLon ?? null,
        scene_id: sessionCtx?.sceneId ?? null,
        multi_pass_scans_count: sessionCtx?.stackedPassesCount ?? 3,
        target_precision_m: 1.0,
        exact_pixel_center_lock: true,
      },
    });

    res.setHeader('X-AtlasSat-Sentinel-Mode', config.sentinelHub.mode);
    res.setHeader(
      'X-AtlasSat-AWS-Analyser',
      awsDispatch.meta.connected ? 'connected' : 'fallback',
    );
    if (awsDispatch.meta.request_id) {
      res.setHeader('X-AtlasSat-AWS-Request-Id', awsDispatch.meta.request_id);
    }

    if (awsDispatch.meta.connected && isFullPass2Response(awsDispatch.parsedBody)) {
      const fullMeta = {
        ...awsDispatch.meta,
        mode: 'aws_full_response' as const,
      };
      res.status(200).json({
        ...awsDispatch.parsedBody,
        filtering: {
          ...awsDispatch.parsedBody.filtering,
          aws_analyser: fullMeta,
        },
        aws_analyser: fullMeta,
      });
      return true;
    }

    const analysis = fallbackEngine.runPass2(scanId, precisionMode);
    if (!analysis) {
      res.status(404).json({
        detail: 'Session de scan introuvable ou expirée. Veuillez relancer l’analyse.',
      });
      return true;
    }

    res.status(200).json({
      ...analysis,
      filtering: {
        ...analysis.filtering,
        aws_analyser: awsDispatch.meta,
      },
      aws_analyser: awsDispatch.meta,
    });
    return true;
  }

  return false;
}

export function createGeospatialProxyHandler(
  config: ServerConfig,
  fallbackEngine: SentinelFallbackEngine,
) {
  return async (req: Request, res: Response): Promise<void> => {
    // When no separate legacy geospatialApiUrl is configured, route directly through AWS /analyser + Sentinel/DEM engine
    if (!config.geospatialApiUrl) {
      const handled = await handleWithAwsAndFallbackEngine(
        req,
        res,
        config,
        fallbackEngine,
      );
      if (!handled) {
        res.status(404).json({
          detail: `Route API introuvable : ${req.method} ${req.path}`,
        });
      }
      return;
    }

    const targetUrl = `${config.geospatialApiUrl}${req.originalUrl}`;
    const controller = new AbortController();
    const timeoutMs = 2500;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers: Record<string, string> = {};
      if (req.headers['content-type']) {
        headers['content-type'] = String(req.headers['content-type']);
      }

      const fetchOptions: RequestInit = {
        method: req.method,
        headers,
        signal: controller.signal,
      };

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        fetchOptions.body = JSON.stringify(req.body ?? {});
      }

      const upstream = await fetch(targetUrl, fetchOptions);
      if (upstream.status >= 500) {
        throw new Error(`External upstream HTTP ${upstream.status}`);
      }

      const text = await upstream.text();
      res.status(upstream.status);
      res.setHeader(
        'Content-Type',
        upstream.headers.get('content-type') || 'application/json',
      );
      res.send(text);
    } catch (err) {
      const handled = await handleWithAwsAndFallbackEngine(
        req,
        res,
        config,
        fallbackEngine,
      );
      if (handled) {
        return;
      }

      const message = err instanceof Error ? err.message : 'Erreur inconnue';
      res.status(502).json({
        detail: `Le moteur géospatial est indisponible : ${message}`,
      });
    } finally {
      clearTimeout(timer);
    }
  };
}

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  loadSentinelHubConfig,
  type SentinelHubConfig,
} from '../src/services/sentinelHub.ts';
import {
  DEFAULT_AWS_ANALYSER_URL,
  normalizeAwsAnalyserUrl,
} from './services/awsAnalyserClient.ts';

export interface ServerConfig {
  port: number;
  geospatialApiUrl: string;
  awsAnalyserUrl: string;
  awsAnalyserApiKey: string;
  openTopographyApiKey: string;
  sentinelHub: SentinelHubConfig;
  isProduction: boolean;
  awsRegion: string;
  s3ExportBucket: string;
  apiGatewayBasePath: string;
  sessionSecret: string;
  sessionTtlSec: number;
  adminEmail: string;
  adminPasscodeOverride: string;
  defaultScryptDigest: string;
}

const RUNTIME_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

export function loadServerConfig(): ServerConfig {
  const parsedPort = Number.parseInt(process.env.PORT ?? '', 10);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3000;

  const distIndexPath = path.resolve(process.cwd(), 'dist/index.html');
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && fs.existsSync(distIndexPath));

  const geospatialApiUrl = (process.env.GEOSPATIAL_API_URL || '')
    .trim()
    .replace(/\/+$/, '');

  const awsAnalyserUrl = normalizeAwsAnalyserUrl(
    process.env.AWS_ANALYSER_API_URL || DEFAULT_AWS_ANALYSER_URL,
  );
  const awsAnalyserApiKey = (process.env.AWS_ANALYSER_API_KEY || '').trim();
  const openTopographyApiKey = (process.env.OPENTOPOGRAPHY_API_KEY || '').trim();

  const sentinelHub = loadSentinelHubConfig();

  return {
    port,
    geospatialApiUrl,
    awsAnalyserUrl,
    awsAnalyserApiKey,
    openTopographyApiKey,
    sentinelHub,
    isProduction,
    awsRegion: process.env.AWS_REGION || 'eu-north-1',
    s3ExportBucket: process.env.S3_EXPORT_BUCKET || '',
    apiGatewayBasePath: process.env.API_GATEWAY_BASE_PATH || '/api',
    sessionSecret: process.env.AUTH_SESSION_SECRET || RUNTIME_SESSION_SECRET,
    sessionTtlSec: 60 * 60 * 24, // 24 hours
    adminEmail: (process.env.ATLASSAT_OPERATOR_EMAIL || 'scanmaroc@atlas.ma').trim().toLowerCase(),
    adminPasscodeOverride: process.env.ATLASSAT_OPERATOR_PASSCODE || '',
    // Irreversible scrypt digest for initial institutional account (overridden by ATLASSAT_OPERATOR_PASSCODE when set)
    defaultScryptDigest:
      'atlassat_atlas_ma_v2_salt:2854af523af91a04fbfa89efb8c89d28e5a7527bdc30cde5a83eb3ac00542fb7a15423e4fbb89ec36d4e22de54fbf5baadd099f9896db765aae76e2c5f7cc2aa',
  };
}

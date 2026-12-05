import crypto from 'node:crypto';
import path from 'node:path';

export interface ServerConfig {
  port: number;
  pythonPort: number;
  pythonOrigin: string;
  venvPython: string;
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
  const port = Number(process.env.PORT || 3000);
  const pythonPort = Number(process.env.PYTHON_PORT || 8001);
  return {
    port,
    pythonPort,
    pythonOrigin: `http://127.0.0.1:${pythonPort}`,
    venvPython: path.resolve(process.cwd(), '.venv/bin/python'),
    isProduction: process.env.NODE_ENV === 'production',
    awsRegion: process.env.AWS_REGION || 'eu-west-3',
    s3ExportBucket: process.env.S3_EXPORT_BUCKET || '',
    apiGatewayBasePath: process.env.API_GATEWAY_BASE_PATH || '/api',
    sessionSecret: process.env.AUTH_SESSION_SECRET || RUNTIME_SESSION_SECRET,
    sessionTtlSec: 60 * 60 * 24, // 24 hours
    adminEmail: (process.env.AUTH_ADMIN_EMAIL || 'scanmaroc@far.ma').trim().toLowerCase(),
    adminPasscodeOverride: process.env.AUTH_ADMIN_PASSCODE || '',
    // Irreversible scrypt digest for initial institutional account (overridden by AUTH_ADMIN_PASSCODE when set)
    defaultScryptDigest:
      'atlassat_far_ma_v1_salt:4514da95e2c3f34997b3bbc5a4241b43205158bf8626938824ff50ac82a6f3cb380af19c4531d2baf24a798d397927068ce76c41162ed27b680999bec91b001a',
  };
}

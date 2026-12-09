import type { AnalysisResult, AwsAnalyserTelemetry, Pass1Response } from '../../src/types/geospatial.ts';
import type { DocumentAnalysisResult } from '../../src/types/document.ts';

export const DEFAULT_AWS_ANALYSER_URL =
  'https://1p2j7fxtj1.execute-api.eu-north-1.amazonaws.com/Prod/analyser';

export type AwsAnalyserAction =
  | 'pass1'
  | 'pass2'
  | 'inspect_spot_1m'
  | 'analyze_document'
  | 'custom_analysis';

export interface AwsAnalyserDispatchResult {
  meta: AwsAnalyserTelemetry;
  parsedBody: unknown;
}

const PRIVATE_OR_LOOPBACK_HOST_PATTERNS: RegExp[] = [
  /^localhost$/i,
  /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^192\.168\.\d{1,3}\.\d{1,3}$/,
  /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/,
  /^169\.254\.\d{1,3}\.\d{1,3}$/,
  /^0\.0\.0\.0$/,
  /^\[?::1\]?$/,
  /\.local$/i,
  /\.internal$/i,
];

/**
 * Validates and normalizes the AWS Analyser URL so that:
 * 1. Only public HTTPS hosts are permitted (blocks loopback/private/metadata SSRF targets).
 * 2. If a base stage URL like ".../Prod" is provided without "/analyser", "/analyser" is appended.
 */
export function normalizeAwsAnalyserUrl(rawUrl?: string | null): string {
  const trimmed = (rawUrl || DEFAULT_AWS_ANALYSER_URL).trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('AWS Analyser URL invalide.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('AWS Analyser URL doit utiliser le protocole HTTPS.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (PRIVATE_OR_LOOPBACK_HOST_PATTERNS.some((re) => re.test(hostname))) {
    throw new Error('AWS Analyser URL bloquée : hôte privé ou local interdit.');
  }

  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  parsed.pathname = cleanPath.endsWith('/analyser') ? cleanPath : `${cleanPath}/analyser`;
  parsed.search = '';
  parsed.hash = '';
  return parsed.toString();
}

function tryJsonParse(value: string): { ok: true; data: unknown } | { ok: false } {
  try {
    return { ok: true, data: JSON.parse(value) };
  } catch {
    return { ok: false };
  }
}

/**
 * Unwraps AWS API Gateway / Lambda non-proxy envelopes such as:
 *   {"statusCode": 200, "body": "\"Hello from Lambda!\""}
 *   {"statusCode": 200, "body": "{\"scan_id\":\"...\"}"}
 * as well as direct JSON objects returned by Lambda proxy integrations.
 */
export function unwrapLambdaResponse(rawText: string, httpStatus: number): {
  lambdaStatusCode: number;
  parsedBody: unknown;
  preview: string | null;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { lambdaStatusCode: httpStatus, parsedBody: null, preview: null };
  }

  const first = tryJsonParse(trimmed);
  if (!first.ok) {
    return {
      lambdaStatusCode: httpStatus,
      parsedBody: trimmed,
      preview: trimmed.slice(0, 180),
    };
  }

  let lambdaStatusCode = httpStatus;
  let body: unknown = first.data;

  if (
    body !== null &&
    typeof body === 'object' &&
    !Array.isArray(body) &&
    'statusCode' in body &&
    'body' in body
  ) {
    const envelope = body as { statusCode?: unknown; body?: unknown };
    if (typeof envelope.statusCode === 'number' && Number.isFinite(envelope.statusCode)) {
      lambdaStatusCode = envelope.statusCode;
    }
    body = envelope.body;
    // Unwrap up to 2 JSON-encoded string layers (common in default Python/Node Lambda templates)
    for (let depth = 0; depth < 2 && typeof body === 'string'; depth++) {
      const inner = tryJsonParse(body);
      if (!inner.ok) break;
      body = inner.data;
    }
  }

  let preview: string | null = null;
  if (typeof body === 'string') {
    preview = body.slice(0, 180);
  } else if (body !== null && body !== undefined) {
    try {
      preview = JSON.stringify(body).slice(0, 180);
    } catch {
      preview = null;
    }
  }

  return { lambdaStatusCode, parsedBody: body, preview };
}

export function isFullPass1Response(data: unknown): data is Pass1Response {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.scan_id === 'string' &&
    obj.scan_id.length > 0 &&
    typeof obj.scene === 'object' &&
    obj.scene !== null &&
    typeof obj.filtering_pass1 === 'object' &&
    obj.filtering_pass1 !== null
  );
}

export function isFullPass2Response(data: unknown): data is AnalysisResult {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const obj = data as Record<string, unknown>;
  const cavities = obj.cavities as Record<string, unknown> | undefined;
  const caches = obj.caches as Record<string, unknown> | undefined;
  return (
    Array.isArray(obj.bbox) &&
    obj.bbox.length === 4 &&
    typeof obj.layers === 'object' &&
    obj.layers !== null &&
    typeof obj.filtering === 'object' &&
    obj.filtering !== null &&
    typeof cavities === 'object' &&
    cavities !== null &&
    Array.isArray(cavities.targets) &&
    typeof caches === 'object' &&
    caches !== null &&
    Array.isArray(caches.targets)
  );
}

export function isFullDocumentResponse(data: unknown): data is DocumentAnalysisResult {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.extracted_transcription === 'string' &&
    typeof obj.summary_ar === 'string' &&
    typeof obj.summary_fr === 'string' &&
    Array.isArray(obj.candidates)
  );
}

export async function postToAwsAnalyser(params: {
  url: string;
  apiKey?: string;
  action: AwsAnalyserAction;
  payload: Record<string, unknown>;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): Promise<AwsAnalyserDispatchResult> {
  const endpoint = normalizeAwsAnalyserUrl(params.url);
  const timeoutMs = params.timeoutMs ?? 8000;
  const fetchFn = params.fetchImpl ?? fetch;
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  // Strip overly large raw image blobs (>4MB) from AWS envelope to stay well under API Gateway limits
  const safePayload: Record<string, unknown> = { ...params.payload };
  if (
    typeof safePayload.imageBase64 === 'string' &&
    safePayload.imageBase64.length > 4_000_000
  ) {
    safePayload.imageBase64Omitted = true;
    safePayload.imageBase64Length = safePayload.imageBase64.length;
    delete safePayload.imageBase64;
  }

  const requestBody = {
    source: 'AtlasSat-Maroc',
    action: params.action,
    timestamp: new Date().toISOString(),
    ...safePayload,
  };

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (params.apiKey && params.apiKey.trim()) {
      headers['x-api-key'] = params.apiKey.trim();
    }

    const response = await fetchFn(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    const latencyMs = Date.now() - startedAt;
    const rawText = await response.text();
    const requestId =
      response.headers.get('x-amzn-requestid') ||
      response.headers.get('x-amz-apigw-id') ||
      null;

    const { lambdaStatusCode, parsedBody, preview } = unwrapLambdaResponse(
      rawText,
      response.status,
    );

    const isSuccess = response.ok && lambdaStatusCode >= 200 && lambdaStatusCode < 300;
    return {
      parsedBody,
      meta: {
        endpoint,
        method: 'POST',
        action: params.action,
        connected: isSuccess,
        http_status: response.status,
        lambda_status_code: lambdaStatusCode,
        request_id: requestId,
        latency_ms: latencyMs,
        mode: isSuccess ? 'aws_connected_enriched' : 'local_fallback',
        response_preview: preview,
        error: isSuccess ? null : `HTTP ${response.status} (Lambda ${lambdaStatusCode})`,
      },
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const msg =
      err instanceof Error
        ? err.name === 'AbortError'
          ? `Timeout (${timeoutMs}ms)`
          : err.message
        : 'AWS Analyser unreachable';
    return {
      parsedBody: null,
      meta: {
        endpoint,
        method: 'POST',
        action: params.action,
        connected: false,
        http_status: null,
        lambda_status_code: null,
        request_id: null,
        latency_ms: latencyMs,
        mode: 'local_fallback',
        response_preview: null,
        error: msg,
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_AWS_ANALYSER_URL,
  isFullDocumentResponse,
  isFullPass1Response,
  isFullPass2Response,
  normalizeAwsAnalyserUrl,
  postToAwsAnalyser,
  unwrapLambdaResponse,
} from './awsAnalyserClient.ts';

test('normalizeAwsAnalyserUrl appends /analyser when given stage base URL and preserves full URL', () => {
  assert.equal(
    normalizeAwsAnalyserUrl('https://1p2j7fxtj1.execute-api.eu-north-1.amazonaws.com/Prod'),
    DEFAULT_AWS_ANALYSER_URL,
  );
  assert.equal(
    normalizeAwsAnalyserUrl('https://1p2j7fxtj1.execute-api.eu-north-1.amazonaws.com/Prod/analyser/'),
    DEFAULT_AWS_ANALYSER_URL,
  );
  assert.equal(normalizeAwsAnalyserUrl(), DEFAULT_AWS_ANALYSER_URL);
});

test('normalizeAwsAnalyserUrl blocks non-HTTPS and private/metadata SSRF hosts', () => {
  assert.throws(() => normalizeAwsAnalyserUrl('http://1p2j7fxtj1.execute-api.eu-north-1.amazonaws.com/Prod'));
  assert.throws(() => normalizeAwsAnalyserUrl('https://127.0.0.1/analyser'));
  assert.throws(() => normalizeAwsAnalyserUrl('https://169.254.169.254/latest/meta-data'));
  assert.throws(() => normalizeAwsAnalyserUrl('https://localhost:3000/analyser'));
  assert.throws(() => normalizeAwsAnalyserUrl('https://10.0.0.5/analyser'));
});

test('unwrapLambdaResponse decodes double-encoded Lambda string body cleanly', () => {
  const raw = JSON.stringify({ statusCode: 200, body: '"Hello from Lambda!"' });
  const result = unwrapLambdaResponse(raw, 200);
  assert.equal(result.lambdaStatusCode, 200);
  assert.equal(result.parsedBody, 'Hello from Lambda!');
  assert.equal(result.preview, 'Hello from Lambda!');
});

test('unwrapLambdaResponse decodes JSON object body inside Lambda proxy envelope', () => {
  const raw = JSON.stringify({
    statusCode: 200,
    body: JSON.stringify({ scan_id: 'aws-123', ok: true }),
  });
  const result = unwrapLambdaResponse(raw, 200);
  assert.equal(result.lambdaStatusCode, 200);
  assert.deepEqual(result.parsedBody, { scan_id: 'aws-123', ok: true });
});

test('postToAwsAnalyser sends POST JSON with action and returns connected metadata', async () => {
  let capturedMethod = '';
  let capturedUrl = '';
  let capturedBody: Record<string, unknown> = {};

  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedMethod = init?.method || '';
    capturedBody = JSON.parse(String(init?.body || '{}'));
    return new Response(
      JSON.stringify({ statusCode: 200, body: '"Hello from Lambda!"' }),
      {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'x-amzn-requestid': 'req-test-001',
        },
      },
    );
  }) as typeof fetch;

  const res = await postToAwsAnalyser({
    url: 'https://1p2j7fxtj1.execute-api.eu-north-1.amazonaws.com/Prod',
    action: 'pass1',
    payload: { bbox: [-7.875, 31.205, -7.865, 31.215], precision_mode: 'high_precision' },
    fetchImpl: mockFetch,
  });

  assert.equal(capturedMethod, 'POST');
  assert.equal(capturedUrl, DEFAULT_AWS_ANALYSER_URL);
  assert.equal(capturedBody.action, 'pass1');
  assert.equal(capturedBody.source, 'AtlasSat-Maroc');
  assert.equal(res.meta.connected, true);
  assert.equal(res.meta.http_status, 200);
  assert.equal(res.meta.request_id, 'req-test-001');
  assert.equal(res.meta.response_preview, 'Hello from Lambda!');
  assert.equal(isFullPass1Response(res.parsedBody), false);
  assert.equal(isFullPass2Response(res.parsedBody), false);
  assert.equal(isFullDocumentResponse(res.parsedBody), false);
});

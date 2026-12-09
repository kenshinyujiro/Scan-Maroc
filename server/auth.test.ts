import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCookieHeader,
  signSessionToken,
  verifyOperatorCredentials,
  verifySessionToken,
  type AuthSessionUser,
} from './auth';
import { loadServerConfig } from './config';

test('verifyOperatorCredentials validates exact institutional credentials and rejects wrong inputs', () => {
  const cfg = loadServerConfig();
  assert.equal(verifyOperatorCredentials('scanmaroc@atlas.ma', 'Marocatlas2026@', cfg), true);
  assert.equal(verifyOperatorCredentials('  SCANMAROC@ATLAS.MA ', 'Marocatlas2026@', cfg), true);
  assert.equal(verifyOperatorCredentials('scanmaroc@atlas.ma', 'wrongpass', cfg), false);
  assert.equal(verifyOperatorCredentials('scanmaroc@far.ma', 'Maroc2026@', cfg), false);
  assert.equal(verifyOperatorCredentials('other@atlas.ma', 'Marocatlas2026@', cfg), false);
});

test('signSessionToken and verifySessionToken enforce signature integrity and expiry', () => {
  const secret = 'test_hmac_secret_value';
  const now = 1_700_000_000_000;
  const user: AuthSessionUser = {
    email: 'scanmaroc@atlas.ma',
    role: 'operator',
    displayNameFr: 'Opérateur AtlasSat Maroc',
    displayNameAr: 'مشغّل أطلس سات المغرب',
    issuedAt: now,
    expiresAt: now + 60_000,
  };

  const token = signSessionToken(user, secret);
  assert.equal(verifySessionToken(token, secret, now + 1000)?.email, 'scanmaroc@atlas.ma');
  assert.equal(verifySessionToken(token, 'wrong_secret', now + 1000), null);
  assert.equal(verifySessionToken(token + 'x', secret, now + 1000), null);
  assert.equal(verifySessionToken(token, secret, now + 70_000), null);
});

test('parseCookieHeader extracts cookies safely', () => {
  const parsed = parseCookieHeader('foo=bar; atlassat_session=abc.123%3D; theme=dark');
  assert.equal(parsed.foo, 'bar');
  assert.equal(parsed.atlassat_session, 'abc.123=');
});

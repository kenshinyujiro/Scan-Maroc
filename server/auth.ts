import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { ServerConfig } from './config.ts';

export const SESSION_COOKIE_NAME = 'atlassat_session';

export interface AuthSessionUser {
  email: string;
  role: 'operator';
  displayNameFr: string;
  displayNameAr: string;
  issuedAt: number;
  expiresAt: number;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthSessionUser;
}

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyScryptPassword(password: string, saltAndHash: string): boolean {
  const [salt, expectedHex] = saltAndHash.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyOperatorCredentials(
  emailInput: string,
  passwordInput: string,
  config: ServerConfig,
): boolean {
  const normalizedEmail = emailInput.trim().toLowerCase();
  if (!normalizedEmail || !passwordInput) return false;
  if (!timingSafeEqualString(normalizedEmail, config.adminEmail)) return false;

  if (config.adminPasscodeOverride.trim().length > 0) {
    return timingSafeEqualString(passwordInput, config.adminPasscodeOverride);
  }

  return verifyScryptPassword(passwordInput, config.defaultScryptDigest);
}

export function signSessionToken(user: AuthSessionUser, secret: string): string {
  const payload = Buffer.from(JSON.stringify(user), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string,
  secret: string,
  nowMs = Date.now(),
): AuthSessionUser | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  if (!timingSafeEqualString(sigB64, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as AuthSessionUser;
    if (!parsed || typeof parsed.email !== 'string' || typeof parsed.expiresAt !== 'number') {
      return null;
    }
    if (nowMs >= parsed.expiresAt) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookieHeader(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function extractSessionTokenFromRequest(req: Request): {
  token: string | null;
  via: 'bearer' | 'cookie' | 'none';
} {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) {
      return { token: bearerToken, via: 'bearer' };
    }
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    return { token: cookieToken, via: 'cookie' };
  }
  return { token: null, via: 'none' };
}

function isSameOriginOrCustomHeader(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'AtlasSat') {
    return true;
  }
  const origin = req.headers.origin;
  const hostHeader = req.headers['x-forwarded-host'] || req.headers.host;
  if (typeof origin === 'string' && typeof hostHeader === 'string') {
    try {
      const originHost = new URL(origin).host;
      const expectedHost = hostHeader.split(',')[0].trim();
      return originHost === expectedHost;
    } catch {
      return false;
    }
  }
  return false;
}

function buildCookieString(value: string, maxAgeSec: number): string {
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
    `Max-Age=${maxAgeSec}`,
  ].join('; ');
}

export function createAuthHandlers(config: ServerConfig) {
  const login = (req: Request, res: Response): void => {
    const body = (req.body || {}) as { email?: unknown; password?: unknown };
    const email = typeof body.email === 'string' ? body.email : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!verifyOperatorCredentials(email, password, config)) {
      res.status(401).json({
        detail: 'Identifiants invalides. Vérifiez l’adresse e-mail et le mot de passe.',
        detail_ar: 'بيانات الدخول غير صحيحة. يرجى التحقق من البريد الإلكتروني وكلمة المرور.',
      });
      return;
    }

    const now = Date.now();
    const user: AuthSessionUser = {
      email: config.adminEmail,
      role: 'operator',
      displayNameFr: 'Opérateur AtlasSat Maroc',
      displayNameAr: 'مشغّل أطلس سات المغرب',
      issuedAt: now,
      expiresAt: now + config.sessionTtlSec * 1000,
    };

    const token = signSessionToken(user, config.sessionSecret);
    res.setHeader('Set-Cookie', buildCookieString(token, config.sessionTtlSec));
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      authenticated: true,
      token,
      user,
    });
  };

  const logout = (req: Request, res: Response): void => {
    const { via } = extractSessionTokenFromRequest(req);
    if (via === 'cookie' && !isSameOriginOrCustomHeader(req)) {
      res.status(403).json({ detail: 'Requête non autorisée.' });
      return;
    }
    res.setHeader('Set-Cookie', buildCookieString('', 0));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ authenticated: false });
  };

  const session = (req: Request, res: Response): void => {
    const { token } = extractSessionTokenFromRequest(req);
    res.setHeader('Cache-Control', 'no-store');
    if (!token) {
      res.json({ authenticated: false, user: null });
      return;
    }
    const user = verifySessionToken(token, config.sessionSecret);
    if (!user) {
      res.setHeader('Set-Cookie', buildCookieString('', 0));
      res.json({ authenticated: false, user: null });
      return;
    }
    res.json({ authenticated: true, token, user });
  };

  const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const { token, via } = extractSessionTokenFromRequest(req);
    if (!token) {
      res.status(401).json({
        detail: 'Authentification requise pour accéder au moteur géospatial.',
        detail_ar: 'يرجى تسجيل الدخول للوصول إلى المحرك الجغرافي الفضائي.',
      });
      return;
    }
    if (
      via === 'cookie' &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
      !isSameOriginOrCustomHeader(req)
    ) {
      res.status(403).json({ detail: 'En-tête d’origine requis.' });
      return;
    }
    const user = verifySessionToken(token, config.sessionSecret);
    if (!user) {
      res.status(401).json({
        detail: 'Session expirée. Veuillez vous reconnecter.',
        detail_ar: 'انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول.',
      });
      return;
    }
    req.authUser = user;
    next();
  };

  return { login, logout, session, requireAuth };
}

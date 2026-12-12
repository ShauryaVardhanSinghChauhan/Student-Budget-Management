import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Request, Response, NextFunction } from 'express';

const SESSION_COOKIE_NAME = 'sbm_session';

function resolveSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }

  const candidates = [
    path.resolve(process.cwd(), '.data', '.session-secret'),
    path.join(os.tmpdir(), 'student-budget-manager', '.session-secret'),
  ];

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const existing = fs.readFileSync(candidate, 'utf8').trim();
        if (existing.length >= 32) return existing;
      }
      const generated = crypto.randomBytes(32).toString('hex');
      fs.mkdirSync(path.dirname(candidate), { recursive: true });
      fs.writeFileSync(candidate, generated, { encoding: 'utf8', mode: 0o600 });
      return generated;
    } catch {
      // Try next writable location
    }
  }

  return crypto.randomBytes(32).toString('hex');
}

// Never hardcode secrets; read SESSION_SECRET from env or persist a generated CSPRNG key locally.
const SESSION_SECRET = resolveSessionSecret();

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  hostel?: string;
}

export interface AuthRequest extends Request {
  authUser?: AuthUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

interface TokenPayload {
  sub: string;
  email: string;
  name: string;
  hostel?: string;
  exp: number;
}

export function signSessionToken(user: AuthUser, ttlSeconds = 60 * 60 * 24 * 7): string {
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    hostel: user.hostel,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): AuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.sub || !parsed.email || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      id: parsed.sub,
      email: parsed.email,
      name: parsed.name,
      hostel: parsed.hostel,
    };
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) map[key] = decodeURIComponent(val);
  }
  return map;
}

function isHttpsRequest(req?: Request): boolean {
  if (req) {
    if (req.secure) return true;
    const forwardedProto = req.headers['x-forwarded-proto'];
    if (typeof forwardedProto === 'string') {
      const firstProto = forwardedProto.split(',')[0]?.trim().toLowerCase();
      if (firstProto === 'https') return true;
      if (firstProto === 'http') return false;
    }
    const origin = req.headers.origin;
    if (typeof origin === 'string') {
      if (origin.startsWith('https://')) return true;
      if (origin.startsWith('http://')) return false;
    }
    const referer = req.headers.referer;
    if (typeof referer === 'string') {
      if (referer.startsWith('https://')) return true;
      if (referer.startsWith('http://')) return false;
    }
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
    if (host.startsWith('localhost') || host.startsWith('127.0.0.1')) {
      return false;
    }
  }
  return (
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.APP_URL?.startsWith('https://'))
  );
}

export function setSessionCookie(res: Response, token: string, req?: Request): void {
  const isProdOrHttps = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${60 * 60 * 24 * 7}`,
    isProdOrHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(res: Response, req?: Request): void {
  const isProdOrHttps = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isProdOrHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  let usedCookie = false;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice('Bearer '.length).trim();
  } else {
    const cookies = parseCookieHeader(req.headers.cookie);
    if (cookies[SESSION_COOKIE_NAME]) {
      token = cookies[SESSION_COOKIE_NAME];
      usedCookie = true;
    }
  }

  if (!token) {
    res.status(401).json({ data: null, error: 'Authentication required. Please sign in.' });
    return;
  }

  // CSRF defense on cookie-authenticated state-changing requests
  if (usedCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
    const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
    let originMatchesHost = false;
    if (origin && host) {
      try {
        originMatchesHost = new URL(origin).host === host;
      } catch {
        originMatchesHost = false;
      }
    }
    if (!hasCustomHeader && !originMatchesHost) {
      res.status(403).json({ data: null, error: 'Cross-site request blocked.' });
      return;
    }
  }

  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({ data: null, error: 'Invalid or expired session. Please sign in again.' });
    return;
  }

  req.authUser = user;
  next();
}

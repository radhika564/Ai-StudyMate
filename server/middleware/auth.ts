import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { dbStore, type UserRecord } from '../services/store.ts';
import { verifySessionToken } from '../utils/crypto.ts';

export const SESSION_COOKIE_NAME = 'studymate_session';

export interface AuthenticatedRequest extends Request {
  user?: UserRecord;
}

function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) result[key] = val;
  }
  return result;
}

export function setSessionCookie(req: Request, res: Response, token: string) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${7 * 24 * 60 * 60}`,
  ];
  if (isHttps) {
    attrs.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    // Localhost HTTP preview compatibility inside automated browsers
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req: Request, res: Response) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    attrs.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

async function resolveRequestUser(req: AuthenticatedRequest): Promise<{ user: UserRecord | null; usedCookie: boolean }> {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  let usedCookie = false;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookieHeader(req.headers.cookie);
    if (cookies[SESSION_COOKIE_NAME]) {
      token = cookies[SESSION_COOKIE_NAME];
      usedCookie = true;
    }
  }

  if (!token) return { user: null, usedCookie };
  const payload = verifySessionToken(token);
  if (!payload) return { user: null, usedCookie };
  const user = await dbStore.findUserById(payload.userId);
  return { user, usedCookie };
}

export async function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  try {
    const { user } = await resolveRequestUser(req);
    if (user) req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { user, usedCookie } = await resolveRequestUser(req);

    if (!user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    // CSRF protection when session cookie is used on state-changing requests
    if (usedCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
      const customHeader = req.headers['x-requested-with'];
      const origin = req.headers.origin;
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      let originValid = false;
      if (origin && host) {
        try {
          originValid = new URL(origin).host === String(host);
        } catch {
          originValid = false;
        }
      }
      if (customHeader !== 'AI-StudyMate' && !originValid) {
        return res.status(403).json({ error: 'Request origin verification failed.' });
      }
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI request rate limit reached. Please wait a moment.' },
});

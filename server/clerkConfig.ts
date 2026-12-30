import crypto from 'crypto';
import { clerkMiddleware, createClerkClient, getAuth, verifyToken } from '@clerk/express';
import type { NextFunction, Request, Response } from 'express';

const CLERK_PUB_KEY_REGEX = /^pk_(test|live)_[A-Za-z0-9+/=_-]+$/;
const CLERK_SEC_KEY_REGEX = /^sk_(test|live)_[A-Za-z0-9+/=_-]+$/;

function cleanEnv(raw: string | undefined): string {
  const trimmed = String(raw || '').trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function getClerkPublishableKey(): string {
  const fromEnv =
    cleanEnv(process.env.CLERK_PUBLISHABLE_KEY) ||
    cleanEnv(process.env.VITE_CLERK_PUBLISHABLE_KEY) ||
    cleanEnv(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  if (fromEnv && CLERK_PUB_KEY_REGEX.test(fromEnv)) {
    return fromEnv;
  }
  return '';
}

export function getClerkSecretKey(): string {
  const fromEnv = cleanEnv(process.env.CLERK_SECRET_KEY);
  if (fromEnv && CLERK_SEC_KEY_REGEX.test(fromEnv)) {
    return fromEnv;
  }
  return '';
}

export function isClerkBackendConfigured(): boolean {
  return Boolean(getClerkPublishableKey() && getClerkSecretKey());
}

export function getClerkPublicConfig(): {
  enabled: boolean;
  publishableKey: string;
  secretKeyConfigured: boolean;
} {
  const publishableKey = getClerkPublishableKey();
  return {
    enabled: Boolean(publishableKey),
    publishableKey,
    secretKeyConfigured: Boolean(getClerkSecretKey()),
  };
}

let cachedMiddleware: ReturnType<typeof clerkMiddleware> | null = null;
let cachedMiddlewareKeyFingerprint = '';

export function createSafeClerkMiddleware() {
  return (req: Request, res: Response, next: NextFunction): void => {
    const publishableKey = getClerkPublishableKey();
    const secretKey = getClerkSecretKey();
    if (!publishableKey || !secretKey) {
      next();
      return;
    }
    const fingerprint = crypto
      .createHash('sha256')
      .update(`${publishableKey}:${secretKey}`)
      .digest('hex')
      .slice(0, 12);

    if (!cachedMiddleware || cachedMiddlewareKeyFingerprint !== fingerprint) {
      cachedMiddleware = clerkMiddleware({ publishableKey, secretKey });
      cachedMiddlewareKeyFingerprint = fingerprint;
    }

    try {
      cachedMiddleware(req, res, (err?: unknown) => {
        // Do not crash public API routes if Clerk receives an expired/malformed token
        if (err) {
          next();
          return;
        }
        next();
      });
    } catch {
      next();
    }
  };
}

function timingSafeEmailMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = crypto.createHash('sha256').update(a.trim().toLowerCase()).digest();
  const bufB = crypto.createHash('sha256').update(b.trim().toLowerCase()).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractBearerToken(req: Request): string {
  const authHeader = String(req.headers.authorization || '').trim();
  if (!authHeader.toLowerCase().startsWith('bearer ')) return '';
  return authHeader.slice(7).trim();
}

export function hasBearerAuthorization(req: Request): boolean {
  return extractBearerToken(req).length > 0;
}

export interface ClerkAdminCheckResult {
  ok: boolean;
  reason?: 'not_configured' | 'no_token' | 'invalid_token' | 'forbidden';
  userId?: string;
  email?: string;
  message?: string;
}

// Short in-memory cache so burst dashboard requests do not hammer Clerk Users API
const verifiedUserCache = new Map<
  string,
  { email: string; verified: boolean; isRoleAdmin: boolean; expiresAt: number }
>();

export async function resolveVerifiedClerkAdmin(
  req: Request,
  configuredAdminEmail: string
): Promise<ClerkAdminCheckResult> {
  const secretKey = getClerkSecretKey();
  const bearer = extractBearerToken(req);

  let userId = '';
  if (bearer) {
    if (!secretKey) {
      return {
        ok: false,
        reason: 'not_configured',
        message:
          'CLERK_SECRET_KEY is not configured on the server yet. Add CLERK_SECRET_KEY to your Vercel Environment Variables / AI Studio Secrets and redeploy.',
      };
    }
    try {
      const payload = await verifyToken(bearer, { secretKey });
      userId = typeof payload?.sub === 'string' ? payload.sub : '';
    } catch {
      return {
        ok: false,
        reason: 'invalid_token',
        message: 'Your Clerk session expired or could not be verified. Please sign in again.',
      };
    }
  } else if (secretKey) {
    try {
      const auth = getAuth(req);
      if (auth?.userId) {
        userId = auth.userId;
      }
    } catch {
      // clerkMiddleware did not populate auth
    }
  }

  if (!userId) {
    return { ok: false, reason: 'no_token' };
  }

  if (!secretKey) {
    return {
      ok: false,
      reason: 'not_configured',
      message: 'CLERK_SECRET_KEY is required on the server to verify Clerk sign-in.',
    };
  }

  try {
    const now = Date.now();
    let cached = verifiedUserCache.get(userId);
    if (!cached || cached.expiresAt <= now) {
      const clerkClient = createClerkClient({ secretKey });
      const user = await clerkClient.users.getUser(userId);
      const primary =
        user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId) ||
        user.emailAddresses[0];
      const email = String(primary?.emailAddress || '').trim().toLowerCase();
      const verified = primary?.verification?.status === 'verified';
      const metaRole = (user.publicMetadata as { role?: unknown } | undefined)?.role;
      cached = {
        email,
        verified,
        isRoleAdmin: metaRole === 'admin',
        expiresAt: now + 60_000, // 60s cache
      };
      verifiedUserCache.set(userId, cached);
    }

    const emailAllowed = Boolean(
      configuredAdminEmail &&
        cached.verified &&
        cached.email &&
        timingSafeEmailMatch(cached.email, configuredAdminEmail)
    );

    if (cached.isRoleAdmin || emailAllowed) {
      return { ok: true, userId, email: cached.email };
    }

    return {
      ok: false,
      reason: 'forbidden',
      userId,
      email: cached.email,
      message: cached.email
        ? `Signed in as ${cached.email}, which is not authorized as an administrator.`
        : 'This Clerk account is not authorized to access the Admin Dashboard.',
    };
  } catch {
    return {
      ok: false,
      reason: 'invalid_token',
      message: 'Unable to verify your Clerk account with the server right now.',
    };
  }
}

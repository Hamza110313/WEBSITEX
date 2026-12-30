import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import {
  hasBearerAuthorization,
  isClerkBackendConfigured,
  resolveVerifiedClerkAdmin,
} from './clerkConfig.js';

const SESSION_COOKIE_NAME = 'kova_admin_sid';
const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes inactive auto-expiration
const ABSOLUTE_TIMEOUT_MS = 8 * 60 * 60 * 1000; // 8 hours max lifetime
const SLIDING_REFRESH_THRESHOLD_MS = 60 * 1000; // Re-sign cookie at most once per minute
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEY_LEN = 64;

const IS_VERCEL = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
const DATA_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'kova-atelier-data')
  : path.resolve(process.cwd(), 'data');
const AUTH_STATE_FILE = path.join(DATA_DIR, 'admin-auth.json');
const REVOKED_SESSIONS_FILE = path.join(DATA_DIR, 'admin-revoked-sessions.json');

const BCRYPT_HASH_REGEX = /^\$2[aby]\$(0[4-9]|[12][0-9]|3[01])\$[./A-Za-z0-9]{53}$/;
const HEX_REGEX = /^[a-f0-9]+$/i;

export type EnvPasswordStatus = 'missing' | 'valid_scrypt' | 'valid_bcrypt' | 'invalid_format';
export type CredentialSource = 'env' | 'setup' | 'misconfigured' | 'unconfigured';
export type CredentialMode = 'password' | 'hash' | 'setup';

interface PersistedAuthState {
  email: string;
  passwordHash: string;
  setupCompletedAt: number;
  updatedAt: number;
}

interface SignedSessionPayload {
  e: string; // administrator email (lowercase)
  iat: number; // issued at (ms)
  act: number; // last active at (ms)
  exp: number; // absolute expiry (ms)
  jti: string; // unique session id for revocation
  v: string; // credential fingerprint (invalidates cookies on password rotation)
}

export interface AdminSessionRecord {
  idHash: string;
  jti: string;
  email: string;
  createdAt: number;
  lastActiveAt: number;
  expiresAt: number;
}

interface RateLimitBucket {
  failures: number;
  firstFailureAt: number;
  lockedUntil: number;
}

export interface AuthenticatedAdminRequest extends Request {
  adminSession?: {
    email: string;
    sessionIdHash: string;
    createdAt: number;
    lastActiveAt: number;
    expiresAt: number;
  };
}

export function logAuthEvent(
  event: string,
  meta?: Record<string, string | number | boolean>
): void {
  const safeMeta = meta ? ` ${JSON.stringify(meta)}` : '';
  console.info(`[kova-auth] ${event}${safeMeta}`);
}

function isValidScryptHash(rawHash: string): boolean {
  if (!rawHash.startsWith('scrypt$')) return false;
  const parts = rawHash.split('$');
  if (parts.length !== 6) return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = parts[4];
  const expectedHex = parts[5];
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p)) return false;
  if (N < 1024 || N > 131072 || r < 1 || r > 32 || p < 1 || p > 8) return false;
  if (!salt || salt.length < 8) return false;
  if (!expectedHex || expectedHex.length < 32 || expectedHex.length % 2 !== 0) return false;
  return HEX_REGEX.test(expectedHex);
}

function isValidBcryptHash(rawHash: string): boolean {
  return BCRYPT_HASH_REGEX.test(rawHash);
}

function isSupportedHash(rawHash: string): boolean {
  return isValidScryptHash(rawHash) || isValidBcryptHash(rawHash);
}

function stripOuterQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function getRawEnvPlainPassword(): string {
  return stripOuterQuotes(process.env.ADMIN_PASSWORD || '');
}

function isEnvPlainPasswordConfigured(): boolean {
  return getRawEnvPlainPassword().length > 0;
}

function getRawEnvPasswordHash(): string {
  const unquoted = stripOuterQuotes(process.env.ADMIN_PASSWORD_HASH || '');
  // Handle common shell/dotenv escaping where literal "$" was pasted as "\$"
  return unquoted.replace(/\\\$/g, '$');
}

function getRawEnvAdminEmail(): string {
  return stripOuterQuotes(process.env.ADMIN_EMAIL || '').toLowerCase();
}

export function getEnvPasswordStatus(): EnvPasswordStatus {
  const rawHash = getRawEnvPasswordHash();
  if (!rawHash) return 'missing';
  if (isValidScryptHash(rawHash)) return 'valid_scrypt';
  if (isValidBcryptHash(rawHash)) return 'valid_bcrypt';
  return 'invalid_format';
}

export function isEnvPasswordConfigured(): boolean {
  if (isEnvPlainPasswordConfigured()) return true;
  const status = getEnvPasswordStatus();
  return status === 'valid_scrypt' || status === 'valid_bcrypt';
}

export type AuthDiagnosticCode =
  | 'MISSING_ADMIN_EMAIL'
  | 'MISSING_ADMIN_PASSWORD'
  | 'MISSING_ADMIN_PASSWORD_HASH'
  | 'MALFORMED_PASSWORD_HASH'
  | 'WRONG_CREDENTIALS';

export function getAuthConfigDiagnostic(): {
  code: Exclude<AuthDiagnosticCode, 'WRONG_CREDENTIALS'>;
  message: string;
} | null {
  const envEmail = getRawEnvAdminEmail();
  const targetEnv = IS_VERCEL
    ? 'Vercel Environment Variables'
    : 'your Secrets / Environment Variables';

  // Primary simple mode: server-side ADMIN_EMAIL + ADMIN_PASSWORD (no hash or AUTH_SECRET required)
  if (isEnvPlainPasswordConfigured()) {
    if (!envEmail) {
      return {
        code: 'MISSING_ADMIN_EMAIL',
        message: `ADMIN_EMAIL is missing in ${targetEnv}. Set it${IS_VERCEL ? ' and redeploy.' : ' and try again.'}`,
      };
    }
    return null;
  }

  const status = getEnvPasswordStatus();
  if (status === 'invalid_format') {
    return {
      code: 'MALFORMED_PASSWORD_HASH',
      message: `ADMIN_PASSWORD_HASH in ${targetEnv} is plain text or malformed. Rename it to ADMIN_PASSWORD (no hash or AUTH_SECRET needed)${IS_VERCEL ? ', then redeploy.' : '.'}`,
    };
  }
  if ((status === 'valid_scrypt' || status === 'valid_bcrypt') && !envEmail) {
    return {
      code: 'MISSING_ADMIN_EMAIL',
      message: `ADMIN_EMAIL is missing in ${targetEnv}. Set it${IS_VERCEL ? ' and redeploy.' : ' and try again.'}`,
    };
  }
  if (IS_VERCEL && status === 'missing' && !readPersistedAuthState()) {
    return {
      code: 'MISSING_ADMIN_PASSWORD',
      message:
        'Set ADMIN_EMAIL and ADMIN_PASSWORD in Vercel Environment Variables (no hash or AUTH_SECRET needed), then redeploy.',
    };
  }
  return null;
}

export function getAuthConfigError(): string | null {
  return getAuthConfigDiagnostic()?.message ?? null;
}

// Ephemeral fallback secret used only when no server credential or AUTH_SECRET is set
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getAuthSecret(): string {
  const fromEnv = stripOuterQuotes(process.env.AUTH_SECRET || '');
  if (fromEnv.length >= 16) return fromEnv;

  // Automatically derive a deterministic HMAC signing key from the active server-only
  // credential (ADMIN_PASSWORD or validated ADMIN_PASSWORD_HASH) so AUTH_SECRET is optional
  // and signed HTTP-only cookies work reliably across stateless serverless cold starts.
  const plainPassword = getRawEnvPlainPassword();
  if (plainPassword) {
    return crypto
      .createHmac('sha256', plainPassword)
      .update('kova-atelier-admin-session-v1')
      .digest('hex');
  }

  const status = getEnvPasswordStatus();
  if (status === 'valid_scrypt' || status === 'valid_bcrypt') {
    const envHash = getRawEnvPasswordHash();
    return crypto
      .createHmac('sha256', envHash)
      .update('kova-atelier-admin-session-v1')
      .digest('hex');
  }

  return EPHEMERAL_SECRET;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDataDir();
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

function readPersistedAuthState(): PersistedAuthState | null {
  try {
    if (!fs.existsSync(AUTH_STATE_FILE)) return null;
    const raw = fs.readFileSync(AUTH_STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedAuthState>;
    if (
      typeof parsed.passwordHash === 'string' &&
      isSupportedHash(parsed.passwordHash) &&
      typeof parsed.email === 'string' &&
      parsed.email.trim()
    ) {
      return {
        email: parsed.email.trim().toLowerCase(),
        passwordHash: parsed.passwordHash,
        setupCompletedAt: Number(parsed.setupCompletedAt || Date.now()),
        updatedAt: Number(parsed.updatedAt || Date.now()),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function getConfiguredAdminEmail(): string {
  const fromEnv = getRawEnvAdminEmail();
  if (fromEnv) return fromEnv;
  if (!isEnvPlainPasswordConfigured() && getEnvPasswordStatus() === 'missing') {
    return readPersistedAuthState()?.email || '';
  }
  return '';
}

export function getActiveCredentialSource(): CredentialSource {
  if (isEnvPlainPasswordConfigured()) {
    return getRawEnvAdminEmail() ? 'env' : 'misconfigured';
  }
  const status = getEnvPasswordStatus();
  if (status === 'invalid_format') return 'misconfigured';
  if (status === 'valid_scrypt' || status === 'valid_bcrypt') {
    return getRawEnvAdminEmail() ? 'env' : 'misconfigured';
  }
  if (readPersistedAuthState()) return 'setup';
  return 'unconfigured';
}

export function getActiveCredentialMode(): CredentialMode | null {
  const source = getActiveCredentialSource();
  if (source === 'env') {
    return isEnvPlainPasswordConfigured() ? 'password' : 'hash';
  }
  if (source === 'setup') return 'setup';
  return null;
}

export function needsInitialSetup(): boolean {
  return getActiveCredentialSource() === 'unconfigured' && !getAuthConfigError();
}

function getActiveStoredHash(): string {
  const source = getActiveCredentialSource();
  if (source === 'env') {
    if (isEnvPlainPasswordConfigured()) {
      return '';
    }
    return getRawEnvPasswordHash();
  }
  if (source === 'setup') {
    return readPersistedAuthState()?.passwordHash || '';
  }
  return '';
}

function getActiveCredentialFingerprintSource(): string {
  const source = getActiveCredentialSource();
  if (source === 'env') {
    const plain = getRawEnvPlainPassword();
    if (plain) return `env-pw:${plain}`;
    return `env-hash:${getRawEnvPasswordHash()}`;
  }
  if (source === 'setup') {
    return `setup:${readPersistedAuthState()?.passwordHash || ''}`;
  }
  return '';
}

function getCredentialFingerprint(material: string): string {
  if (!material) return '';
  return crypto.createHash('sha256').update(material).digest('hex').slice(0, 12);
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto
    .scryptSync(password, salt, SCRYPT_KEY_LEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P })
    .toString('hex');
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived}`;
}

export function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  if (!storedHash || !password) return false;
  if (!isValidScryptHash(storedHash)) return false;
  const parts = storedHash.split('$');
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = parts[4];
  const expectedHex = parts[5];
  try {
    const expected = Buffer.from(expectedHex, 'hex');
    const derived = crypto.scryptSync(password, salt, expected.length, { N, r, p });
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  if (!storedHash || !password) return false;
  if (isValidScryptHash(storedHash)) {
    return verifyPasswordScrypt(password, storedHash);
  }
  if (isValidBcryptHash(storedHash)) {
    try {
      // Normalize PHP-style $2y$ prefix to $2b$ for bcryptjs compatibility
      const normalized = storedHash.startsWith('$2y$')
        ? `$2b$${storedHash.slice(4)}`
        : storedHash;
      return bcrypt.compareSync(password, normalized);
    } catch {
      return false;
    }
  }
  // Never fall back to plain-text comparison
  return false;
}

function timingSafeEmailEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = crypto.createHash('sha256').update(a.trim().toLowerCase()).digest();
  const bufB = crypto.createHash('sha256').update(b.trim().toLowerCase()).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function timingSafePasswordEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = crypto.createHash('sha256').update(a).digest();
  const bufB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', getAuthSecret()).update(payloadB64).digest('base64url');
}

function verifySignature(payloadB64: string, signatureB64: string): boolean {
  if (!payloadB64 || !signatureB64) return false;
  const expected = signPayload(payloadB64);
  const a = Buffer.from(signatureB64, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function hashSessionId(jti: string): string {
  return crypto.createHmac('sha256', getAuthSecret()).update(jti).digest('hex');
}

function encodeSessionToken(payload: SignedSessionPayload): string {
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = signPayload(payloadB64);
  return `${payloadB64}.${sigB64}`;
}

function decodeAndVerifySessionToken(token: string): SignedSessionPayload | null {
  if (!token || token.length < 32 || token.length > 1024) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || token.indexOf('.', dotIdx + 1) !== -1) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (!verifySignature(payloadB64, sigB64)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as Partial<SignedSessionPayload>;
    if (
      typeof parsed.e !== 'string' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.act !== 'number' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.v !== 'string'
    ) {
      return null;
    }
    return parsed as SignedSessionPayload;
  } catch {
    return null;
  }
}

// Revoked session jti store (keeps logout effective immediately in-memory & on writable disk)
let revokedCache: Map<string, number> | null = null;

function loadRevokedSessions(): Map<string, number> {
  if (revokedCache) return revokedCache;
  const map = new Map<string, number>();
  try {
    if (fs.existsSync(REVOKED_SESSIONS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(REVOKED_SESSIONS_FILE, 'utf8')) as {
        jti: string;
        exp: number;
      }[];
      if (Array.isArray(parsed)) {
        const now = Date.now();
        for (const item of parsed) {
          if (item && typeof item.jti === 'string' && typeof item.exp === 'number' && item.exp > now) {
            map.set(item.jti, item.exp);
          }
        }
      }
    }
  } catch {
    // Ignore unreadable revocation cache
  }
  revokedCache = map;
  return map;
}

function persistRevokedSessions(): void {
  const map = loadRevokedSessions();
  const now = Date.now();
  const entries: { jti: string; exp: number }[] = [];
  for (const [jti, exp] of map.entries()) {
    if (exp <= now) {
      map.delete(jti);
    } else {
      entries.push({ jti, exp });
    }
  }
  try {
    writeJsonAtomic(REVOKED_SESSIONS_FILE, entries.slice(-500));
  } catch {
    // Read-only filesystem safe fallback: keep revocations in memory
  }
}

export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

// Rate limiter / brute-force protection
const loginBuckets = new Map<string, RateLimitBucket>();

function getBucketKey(ip: string, email: string): string {
  return `${ip}::${email.trim().toLowerCase().slice(0, 120)}`;
}

export function checkLoginRateLimit(
  ip: string,
  email: string
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  for (const [key, b] of loginBuckets.entries()) {
    if (b.lockedUntil < now && now - b.firstFailureAt > LOCKOUT_WINDOW_MS) {
      loginBuckets.delete(key);
    }
  }
  const ipKey = `ip::${ip}`;
  const comboKey = getBucketKey(ip, email);

  for (const key of [comboKey, ipKey]) {
    const bucket = loginBuckets.get(key);
    if (bucket && bucket.lockedUntil > now) {
      return { allowed: false, retryAfterSec: Math.ceil((bucket.lockedUntil - now) / 1000) };
    }
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordLoginFailure(
  ip: string,
  email: string
): { locked: boolean; retryAfterSec: number; remaining: number } {
  const now = Date.now();
  const comboKey = getBucketKey(ip, email);
  const ipKey = `ip::${ip}`;

  let maxFailures = 0;
  let lockedUntil = 0;

  for (const [key, limit] of [
    [comboKey, MAX_FAILED_ATTEMPTS],
    [ipKey, MAX_FAILED_ATTEMPTS * 3],
  ] as const) {
    const prev = loginBuckets.get(key);
    const expired = !prev || now - prev.firstFailureAt > LOCKOUT_WINDOW_MS;
    const next: RateLimitBucket = expired
      ? { failures: 1, firstFailureAt: now, lockedUntil: 0 }
      : { ...prev, failures: prev.failures + 1 };
    if (next.failures >= limit) {
      next.lockedUntil = now + LOCKOUT_WINDOW_MS;
    }
    loginBuckets.set(key, next);
    if (key === comboKey) {
      maxFailures = next.failures;
      lockedUntil = next.lockedUntil;
    } else if (next.lockedUntil > lockedUntil) {
      lockedUntil = next.lockedUntil;
    }
  }

  if (lockedUntil > now) {
    return {
      locked: true,
      retryAfterSec: Math.ceil((lockedUntil - now) / 1000),
      remaining: 0,
    };
  }
  return {
    locked: false,
    retryAfterSec: 0,
    remaining: Math.max(0, MAX_FAILED_ATTEMPTS - maxFailures),
  };
}

export function clearLoginFailures(ip: string, email: string): void {
  loginBuckets.delete(getBucketKey(ip, email));
}

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string' || password.length < 10) {
    return 'Password must be at least 10 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include both letters and numbers.';
  }
  return null;
}

export function setupInitialAdminPassword(
  emailInput: string,
  password: string
): { ok: boolean; error?: string; status?: number } {
  const configError = getAuthConfigError();
  if (configError) {
    return { ok: false, status: 503, error: configError };
  }
  if (getActiveCredentialSource() !== 'unconfigured') {
    return {
      ok: false,
      status: 403,
      error: 'Admin password has already been configured. Please sign in normally.',
    };
  }
  const cleanEmail = (emailInput || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return {
      ok: false,
      status: 400,
      error: 'Please enter a valid administrator email address.',
    };
  }
  const expectedEmail = getConfiguredAdminEmail();
  if (expectedEmail && !timingSafeEmailEqual(cleanEmail, expectedEmail)) {
    return {
      ok: false,
      status: 403,
      error: 'Only the configured administrator email can complete initial setup.',
    };
  }
  const targetEmail = expectedEmail || cleanEmail;
  const strengthError = validatePasswordStrength(password);
  if (strengthError) {
    return { ok: false, status: 400, error: strengthError };
  }
  const hash = hashPasswordScrypt(password);
  const state: PersistedAuthState = {
    email: targetEmail,
    passwordHash: hash,
    setupCompletedAt: Date.now(),
    updatedAt: Date.now(),
  };
  try {
    writeJsonAtomic(AUTH_STATE_FILE, state);
  } catch {
    return {
      ok: false,
      status: 503,
      error:
        'Server storage is read-only. Please configure ADMIN_EMAIL and ADMIN_PASSWORD_HASH environment variables and redeploy.',
    };
  }
  return { ok: true };
}

export function verifyAdminCredentials(
  emailInput: string,
  password: string
): {
  ok: boolean;
  email?: string;
  configError?: string;
  code?: AuthDiagnosticCode;
} {
  const diag = getAuthConfigDiagnostic();
  if (diag) {
    return { ok: false, configError: diag.message, code: diag.code };
  }
  const expectedEmail = getConfiguredAdminEmail();
  const source = getActiveCredentialSource();
  if (source !== 'env' && source !== 'setup') {
    return { ok: false, code: 'MISSING_ADMIN_PASSWORD' };
  }

  const emailMatch = timingSafeEmailEqual(emailInput || '', expectedEmail);

  // Simple server-side ADMIN_EMAIL + ADMIN_PASSWORD mode (constant-time SHA-256 comparison)
  if (source === 'env' && isEnvPlainPasswordConfigured()) {
    const passwordMatch = timingSafePasswordEqual(password || '', getRawEnvPlainPassword());
    if (emailMatch && passwordMatch) {
      return { ok: true, email: expectedEmail };
    }
    return { ok: false, code: 'WRONG_CREDENTIALS' };
  }

  const storedHash = getActiveStoredHash();
  if (!expectedEmail || !isSupportedHash(storedHash)) {
    return { ok: false, code: 'MALFORMED_PASSWORD_HASH' };
  }

  const passwordMatch = verifyPasswordHash(password || '', storedHash);

  if (emailMatch && passwordMatch) {
    return { ok: true, email: expectedEmail };
  }
  return { ok: false, code: 'WRONG_CREDENTIALS' };
}

export function updateStoredAdminPassword(
  currentPassword: string,
  newPassword: string
): { ok: boolean; error?: string; status?: number } {
  const source = getActiveCredentialSource();
  if (source === 'env') {
    const envVar = isEnvPlainPasswordConfigured() ? 'ADMIN_PASSWORD' : 'ADMIN_PASSWORD_HASH';
    return {
      ok: false,
      status: 400,
      error: `${envVar} is managed by a server environment variable. Update it in your hosting Environment Variables and redeploy.`,
    };
  }
  if (source === 'misconfigured') {
    return {
      ok: false,
      status: 503,
      error: getAuthConfigError() || 'Server authentication is misconfigured.',
    };
  }
  const current = readPersistedAuthState();
  if (!current) {
    return { ok: false, status: 400, error: 'Admin password is not initialized.' };
  }
  if (!verifyPasswordHash(currentPassword, current.passwordHash)) {
    return { ok: false, status: 401, error: 'Current password is incorrect.' };
  }
  const strengthError = validatePasswordStrength(newPassword);
  if (strengthError) {
    return { ok: false, status: 400, error: strengthError };
  }
  try {
    writeJsonAtomic(AUTH_STATE_FILE, {
      ...current,
      passwordHash: hashPasswordScrypt(newPassword),
      updatedAt: Date.now(),
    });
  } catch {
    return { ok: false, status: 503, error: 'Unable to persist updated password on this host.' };
  }
  return { ok: true };
}

export function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function isRequestSecure(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return req.secure || proto === 'https' || IS_VERCEL;
}

function buildCookieHeader(req: Request, value: string, maxAgeSec: number): string {
  const secure = isRequestSecure(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (secure) {
    if (IS_VERCEL) {
      attrs.push('SameSite=Lax', 'Secure');
    } else {
      // Cross-origin HTTPS preview iframe (e.g. AI Studio) requires Partitioned SameSite=None
      attrs.push('SameSite=None', 'Secure', 'Partitioned');
    }
  } else {
    attrs.push('SameSite=Lax');
  }
  return attrs.join('; ');
}

export function createSessionCookie(req: Request, res: Response, email: string): AdminSessionRecord {
  const now = Date.now();
  const jti = crypto.randomBytes(16).toString('base64url');
  const fingerprintSource = getActiveCredentialFingerprintSource();
  const payload: SignedSessionPayload = {
    e: email.trim().toLowerCase(),
    iat: now,
    act: now,
    exp: now + ABSOLUTE_TIMEOUT_MS,
    jti,
    v: getCredentialFingerprint(fingerprintSource),
  };

  const token = encodeSessionToken(payload);
  res.setHeader(
    'Set-Cookie',
    buildCookieHeader(req, token, Math.floor(ABSOLUTE_TIMEOUT_MS / 1000))
  );

  return {
    idHash: hashSessionId(jti),
    jti,
    email: payload.e,
    createdAt: payload.iat,
    lastActiveAt: payload.act,
    expiresAt: payload.exp,
  };
}

export function clearSessionCookie(req: Request, res: Response): void {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  if (token) {
    const payload = decodeAndVerifySessionToken(token);
    if (payload) {
      const revoked = loadRevokedSessions();
      revoked.set(payload.jti, payload.exp);
      persistRevokedSessions();
    }
  }
  res.setHeader('Set-Cookie', buildCookieHeader(req, '', 0));
}

export function getActiveSession(
  req: Request,
  touch = true,
  res?: Response
): AdminSessionRecord | null {
  if (getAuthConfigError()) return null;
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  const payload = decodeAndVerifySessionToken(token);
  if (!payload) return null;

  const now = Date.now();
  if (payload.exp <= now || now - payload.act >= IDLE_TIMEOUT_MS) {
    return null;
  }

  const revoked = loadRevokedSessions();
  if (revoked.has(payload.jti)) {
    return null;
  }

  const expectedEmail = getConfiguredAdminEmail();
  const fingerprintSource = getActiveCredentialFingerprintSource();
  const expectedFingerprint = getCredentialFingerprint(fingerprintSource);
  if (
    !expectedEmail ||
    !expectedFingerprint ||
    !timingSafeEmailEqual(payload.e, expectedEmail) ||
    payload.v !== expectedFingerprint
  ) {
    return null;
  }

  let activeAt = payload.act;
  if (touch && res && now - payload.act >= SLIDING_REFRESH_THRESHOLD_MS) {
    activeAt = now;
    const refreshed: SignedSessionPayload = {
      ...payload,
      act: activeAt,
    };
    const remainingSec = Math.max(1, Math.floor((payload.exp - now) / 1000));
    res.setHeader('Set-Cookie', buildCookieHeader(req, encodeSessionToken(refreshed), remainingSec));
  }

  return {
    idHash: hashSessionId(payload.jti),
    jti: payload.jti,
    email: payload.e,
    createdAt: payload.iat,
    lastActiveAt: activeAt,
    expiresAt: payload.exp,
  };
}

export function revokeOtherSessions(_keepIdHash: string): void {
  // Rotating the stored password hash automatically updates getCredentialFingerprint(),
  // which immediately invalidates all cookies issued before the password change.
}

function normalizeHost(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.includes('://')) {
    try {
      return new URL(trimmed).host.toLowerCase();
    } catch {
      return '';
    }
  }
  return trimmed.split('/')[0];
}

export function verifyCsrfOrigin(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const originHeader = String(req.headers.origin || '').trim();
  const refererHeader = String(req.headers.referer || '').trim();
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();

  let requestOriginHost = '';
  const sourceUrl = originHeader || refererHeader;
  if (sourceUrl) {
    try {
      requestOriginHost = new URL(sourceUrl).host.toLowerCase();
    } catch {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
  }

  const allowedHosts = new Set<string>();
  if (hostHeader) allowedHosts.add(hostHeader);

  for (const candidate of [
    process.env.APP_URL,
    process.env.VERCEL_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    if (candidate && candidate !== 'MY_APP_URL') {
      const normalized = normalizeHost(candidate);
      if (normalized) allowedHosts.add(normalized);
    }
  }

  if (requestOriginHost) {
    if (allowedHosts.has(requestOriginHost)) {
      next();
      return;
    }
    logAuthEvent('csrf_origin_rejected', { originHost: requestOriginHost });
    res.status(403).json({ error: 'Cross-origin request rejected.' });
    return;
  }

  if (req.headers['x-requested-with'] === 'kova-admin') {
    next();
    return;
  }

  const secFetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    res.status(403).json({ error: 'Cross-site request blocked.' });
    return;
  }

  next();
}

export function requireAdminAuth(
  req: AuthenticatedAdminRequest,
  res: Response,
  next: NextFunction
): void {
  const handleCheck = async () => {
    if (hasBearerAuthorization(req) || isClerkBackendConfigured()) {
      const clerkCheck = await resolveVerifiedClerkAdmin(req, getConfiguredAdminEmail());
      if (clerkCheck.ok && clerkCheck.email) {
        const now = Date.now();
        req.adminSession = {
          email: clerkCheck.email,
          sessionIdHash: `clerk:${clerkCheck.userId || 'user'}`,
          createdAt: now,
          lastActiveAt: now,
          expiresAt: now + ABSOLUTE_TIMEOUT_MS,
        };
        next();
        return;
      }
      if (clerkCheck.reason === 'forbidden') {
        res.status(403).json({
          error:
            clerkCheck.message ||
            'Your Clerk account is not authorized to access the Admin Dashboard.',
        });
        return;
      }
    }

    const session = getActiveSession(req, true, res);
    if (!session) {
      res.status(401).json({ error: 'Administrator authentication required. Please sign in.' });
      return;
    }
    req.adminSession = {
      email: session.email,
      sessionIdHash: session.idHash,
      createdAt: session.createdAt,
      lastActiveAt: session.lastActiveAt,
      expiresAt: session.expiresAt,
    };
    next();
  };

  void handleCheck().catch(next);
}

export function getSessionMeta(): { idleTimeoutMinutes: number; absoluteTimeoutHours: number } {
  return {
    idleTimeoutMinutes: Math.round(IDLE_TIMEOUT_MS / 60000),
    absoluteTimeoutHours: Math.round(ABSOLUTE_TIMEOUT_MS / 3600000),
  };
}

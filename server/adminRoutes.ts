import crypto from 'crypto';
import express, { type Request, type Response, type Router } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  BannerPlacement,
  BannerRecord,
  CategoryRecord,
  CouponRecord,
  OrderPaymentStatus,
  OrderStatus,
  Product,
  ShopTheLookOutfit,
  StoreConfig,
} from '../src/types/store';
import {
  type AuthenticatedAdminRequest,
  checkLoginRateLimit,
  clearLoginFailures,
  clearSessionCookie,
  createSessionCookie,
  getActiveCredentialMode,
  getActiveCredentialSource,
  getActiveSession,
  getAuthConfigDiagnostic,
  getAuthConfigError,
  getClientIp,
  getConfiguredAdminEmail,
  getSessionMeta,
  logAuthEvent,
  needsInitialSetup,
  recordLoginFailure,
  requireAdminAuth,
  revokeOtherSessions,
  setupInitialAdminPassword,
  updateStoredAdminPassword,
  verifyAdminCredentials,
  verifyCsrfOrigin,
} from './adminAuth.js';
import {
  hasBearerAuthorization,
  isClerkBackendConfigured,
  resolveVerifiedClerkAdmin,
} from './clerkConfig.js';
import {
  appendAuditLog,
  buildPublicCmsSnapshot,
  getStoreState,
  persistStoreState,
  sanitizeDepartment,
  sanitizeSafeUrl,
  sanitizeSlugId,
} from './adminStore.js';

const IS_VERCEL = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
const UPLOAD_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'kova-uploads')
  : path.resolve(process.cwd(), 'public', 'assets', 'uploads');
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const VALID_ORDER_STATUSES: OrderStatus[] = [
  'confirmed',
  'packing',
  'shipped',
  'delivered',
  'cancelled',
];
const VALID_PAYMENT_STATUSES: OrderPaymentStatus[] = ['pending', 'paid', 'refunded', 'failed'];
const VALID_PLACEMENTS: BannerPlacement[] = [
  'home_top',
  'home_mid',
  'department_promo',
  'announcement',
];

function detectImageFormat(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // JPEG signature: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // WebP signature: RIFF....WEBP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  // AVIF signature: ....ftypavif / ftypavis
  if (buf.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buf.toString('ascii', 8, 12);
    if (brand === 'avif' || brand === 'avis' || brand === 'mif1') {
      return { ext: 'avif', mime: 'image/avif' };
    }
  }
  return null;
}

// Simple public rate limiter for guest contact/order bridge
const publicWriteHits = new Map<string, { count: number; resetAt: number }>();
function allowPublicWrite(ip: string, bucket: string, limit = 20, windowMs = 60_000): boolean {
  const key = `${bucket}::${ip}`;
  const now = Date.now();
  const prev = publicWriteHits.get(key);
  if (!prev || prev.resetAt <= now) {
    publicWriteHits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (prev.count >= limit) return false;
  prev.count += 1;
  return true;
}

function sanitizeProductInput(raw: Record<string, unknown>, existingId?: string): Product | null {
  const name = String(raw.name || '').trim().slice(0, 120);
  if (name.length < 2) return null;
  const id = sanitizeSlugId(existingId || String(raw.id || name), 'prod');
  const sku = String(raw.sku || `KV-${Date.now().toString(36).toUpperCase()}`)
    .trim()
    .slice(0, 40);
  const price = Math.min(100000, Math.max(1, Number(raw.price || 0)));
  if (!Number.isFinite(price)) return null;
  const discountPercent = Math.min(85, Math.max(0, Number(raw.discountPercent || 0)));
  const stock = Math.min(10000, Math.max(0, Math.round(Number(raw.stock || 0))));
  const sizes = Array.isArray(raw.sizes)
    ? raw.sizes.map((s) => String(s || '').trim().slice(0, 16)).filter(Boolean).slice(0, 8)
    : ['M'];
  const colors = Array.isArray(raw.colors)
    ? raw.colors.map((c) => String(c || '').trim().slice(0, 32)).filter(Boolean).slice(0, 8)
    : ['Black'];

  const fallbackImg = '/src/assets/images/men_heavy_tee_1794914189727.jpg';
  const rawGallery = Array.isArray(raw.galleryUrls) ? raw.galleryUrls : [];
  const cleanedGallery = rawGallery
    .map((u) => sanitizeSafeUrl(u, true))
    .filter(Boolean)
    .slice(0, 6);
  const imageUrl = sanitizeSafeUrl(raw.imageUrl, true) || cleanedGallery[0] || fallbackImg;
  const hoverImageUrl = sanitizeSafeUrl(raw.hoverImageUrl, true) || cleanedGallery[1] || imageUrl;
  const galleryUrls =
    cleanedGallery.length >= 2 ? cleanedGallery : [imageUrl, hoverImageUrl, imageUrl];

  return {
    id,
    sku: sku || `KV-${id.slice(0, 6).toUpperCase()}`,
    name,
    department: sanitizeDepartment(raw.department),
    category: String(raw.category || 'Apparel').trim().slice(0, 48) || 'Apparel',
    price,
    discountPercent: Number.isFinite(discountPercent) ? discountPercent : 0,
    stock: Number.isFinite(stock) ? stock : 0,
    sizes: sizes.length > 0 ? sizes : ['M'],
    colors: colors.length > 0 ? colors : ['Black'],
    description: String(raw.description || 'Tailored atelier garment.').trim().slice(0, 600),
    fabric: String(raw.fabric || 'Organic Cotton').trim().slice(0, 120),
    imageUrl,
    hoverImageUrl,
    galleryUrls,
    isNewArrival: Boolean(raw.isNewArrival),
    isTrending: Boolean(raw.isTrending),
    isBestSeller: Boolean(raw.isBestSeller),
    status: raw.status === 'archived' ? 'archived' : 'active',
    updatedAtMs: Date.now(),
  };
}

export function createStoreAndAdminRouter(): {
  publicRouter: Router;
  adminRouter: Router;
  uploadsMiddleware: express.RequestHandler;
} {
  const publicRouter = express.Router();
  const adminRouter = express.Router();

  // Serve validated uploaded images safely in both dev & production
  const uploadsMiddleware: express.RequestHandler = (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    const rawName = path.basename(decodeURIComponent(req.path));
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|avif)$/i.test(rawName)) {
      res.status(404).end();
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, rawName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=2592000');
    res.sendFile(resolved);
  };

  // --- PUBLIC STOREFRONT ENDPOINTS ---
  publicRouter.get('/public', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-cache, max-age=0, must-revalidate');
    res.json(buildPublicCmsSnapshot());
  });

  publicRouter.post('/orders', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!allowPublicWrite(ip, 'order', 25, 60_000)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }
    const body = req.body ?? {};
    const id = sanitizeSlugId(String(body.id || ''), 'ord');
    const orderNumber = String(body.orderNumber || '').trim().slice(0, 32);
    const items = Array.isArray(body.items) ? body.items.slice(0, 30) : [];
    if (!orderNumber || items.length === 0) {
      res.status(400).json({ error: 'Invalid order payload.' });
      return;
    }

    const state = getStoreState();
    const couponCode = String(body.promoCodeApplied || '').trim().toUpperCase();
    if (couponCode) {
      const coupon = state.coupons.find((c) => c.active && c.code.toUpperCase() === couponCode);
      if (coupon) {
        coupon.usageCount += 1;
        coupon.updatedAtMs = Date.now();
      }
    }

    state.orders[id] = {
      id,
      orderNumber,
      customerUid: String(body.customerUid || 'guest-browser').slice(0, 128),
      customerName: String(body.customerName || 'Guest Customer').trim().slice(0, 80),
      customerEmail: String(body.customerEmail || '').trim().slice(0, 120),
      customerPhone: String(body.customerPhone || '').trim().slice(0, 32),
      address: String(body.address || '').trim().slice(0, 200),
      city: String(body.city || '').trim().slice(0, 80),
      postalCode: String(body.postalCode || '').trim().slice(0, 24),
      paymentMethod:
        body.paymentMethod === 'Cash on Delivery' || body.paymentMethod === 'Bank Transfer'
          ? body.paymentMethod
          : 'Card',
      paymentStatus: body.paymentMethod === 'Cash on Delivery' ? 'pending' : 'paid',
      shippingNotes: '',
      items: items.map((item: Record<string, unknown>) => ({
        productId: String(item.productId || '').slice(0, 64),
        name: String(item.name || '').slice(0, 120),
        department: sanitizeDepartment(item.department),
        size: String(item.size || 'M').slice(0, 16),
        color: String(item.color || 'Black').slice(0, 32),
        quantity: Math.min(99, Math.max(1, Math.round(Number(item.quantity || 1)))),
        unitPrice: Math.max(0, Number(item.unitPrice || 0)),
        imageUrl: sanitizeSafeUrl(item.imageUrl, true),
      })),
      subtotal: Math.max(0, Number(body.subtotal || 0)),
      discountTotal: Math.max(0, Number(body.discountTotal || 0)),
      shippingFee: Math.max(0, Number(body.shippingFee || 0)),
      total: Math.max(0, Number(body.total || 0)),
      status: 'confirmed',
      trackingCode: String(body.trackingCode || `KOVA-EXP-${orderNumber.replace(/\D/g, '')}`).slice(
        0,
        48
      ),
      createdAtMs: Number(body.createdAtMs || Date.now()),
      updatedAtMs: Date.now(),
    };
    persistStoreState(state);
    res.status(201).json({ ok: true, id });
  });

  publicRouter.post('/contact', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!allowPublicWrite(ip, 'contact', 15, 60_000)) {
      res.status(429).json({ error: 'Too many messages sent. Please wait a minute.' });
      return;
    }
    const body = req.body ?? {};
    const name = String(body.name || '').trim().slice(0, 80);
    const email = String(body.email || '').trim().slice(0, 120);
    const message = String(body.message || '').trim().slice(0, 800);
    if (!name || !email.includes('@') || message.length < 4) {
      res.status(400).json({ error: 'Valid name, email, and message are required.' });
      return;
    }
    const state = getStoreState();
    const record = {
      id: sanitizeSlugId(String(body.id || `msg-${Date.now().toString(36)}`), 'msg'),
      senderUid: String(body.senderUid || 'guest-browser').slice(0, 128),
      name,
      email,
      subject: String(body.subject || 'General Inquiry').trim().slice(0, 120),
      message,
      createdAtMs: Date.now(),
    };
    state.contactMessages = [record, ...state.contactMessages].slice(0, 200);
    persistStoreState(state);
    res.status(201).json({ ok: true, id: record.id });
  });

  publicRouter.post('/reviews', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!allowPublicWrite(ip, 'review', 20, 60_000)) {
      res.status(429).json({ error: 'Rate limit exceeded.' });
      return;
    }
    const body = req.body ?? {};
    const comment = String(body.comment || '').trim().slice(0, 400);
    const productId = sanitizeSlugId(String(body.productId || ''), 'prod');
    if (comment.length < 2) {
      res.status(400).json({ error: 'Invalid review.' });
      return;
    }
    const state = getStoreState();
    const id = sanitizeSlugId(String(body.id || `rev-${Date.now().toString(36)}`), 'rev');
    state.reviews = [
      {
        id,
        productId,
        authorUid: String(body.authorUid || 'guest').slice(0, 128),
        authorName: String(body.authorName || 'Customer').trim().slice(0, 80),
        rating: Math.min(5, Math.max(1, Math.round(Number(body.rating || 5)))),
        comment,
        createdAtMs: Date.now(),
      },
      ...state.reviews.filter((r) => r.id !== id),
    ].slice(0, 300);
    persistStoreState(state);
    res.status(201).json({ ok: true, id });
  });

  // --- ADMIN AUTHENTICATION ENDPOINTS ---
  adminRouter.use(verifyCsrfOrigin);

  adminRouter.get('/auth/session', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const handleSession = async () => {
      try {
        const meta = getSessionMeta();
        const diag = getAuthConfigDiagnostic();
        const clerkConfigured = isClerkBackendConfigured();
        const base = {
          needsSetup: needsInitialSetup(),
          adminEmail: getConfiguredAdminEmail(),
          credentialSource: getActiveCredentialSource(),
          credentialMode: getActiveCredentialMode(),
          clerkConfigured,
          configError: diag?.message ?? null,
          configCode: diag?.code ?? null,
          idleTimeoutMinutes: meta.idleTimeoutMinutes,
          absoluteTimeoutHours: meta.absoluteTimeoutHours,
        };

        // 1. Verify Clerk Bearer token / session when present
        if (hasBearerAuthorization(req) || clerkConfigured) {
          const clerkCheck = await resolveVerifiedClerkAdmin(req, base.adminEmail);
          if (clerkCheck.ok && clerkCheck.email) {
            const now = Date.now();
            res.json({
              ...base,
              authenticated: true,
              authProvider: 'clerk',
              adminEmail: clerkCheck.email,
              configError: null,
              configCode: null,
              session: {
                email: clerkCheck.email,
                createdAt: now,
                lastActiveAt: now,
                expiresAt: now + meta.absoluteTimeoutHours * 3600 * 1000,
              },
            });
            return;
          }
          if (clerkCheck.reason === 'forbidden') {
            res.json({
              ...base,
              authenticated: false,
              clerkForbidden: true,
              clerkError: clerkCheck.message || 'This Clerk account is not authorized as an admin.',
            });
            return;
          }
          if (clerkCheck.reason === 'not_configured' && hasBearerAuthorization(req)) {
            res.json({
              ...base,
              authenticated: false,
              clerkError:
                clerkCheck.message ||
                'Add CLERK_SECRET_KEY to your server environment variables to verify Clerk login.',
            });
            return;
          }
        }

        // 2. Fallback to signed Express cookie session (ADMIN_EMAIL + ADMIN_PASSWORD)
        const session = getActiveSession(req, true, res);
        if (!session) {
          res.json({ authenticated: false, ...base });
          return;
        }
        res.json({
          authenticated: true,
          authProvider: base.credentialSource,
          ...base,
          session: {
            email: session.email,
            createdAt: session.createdAt,
            lastActiveAt: session.lastActiveAt,
            expiresAt: session.expiresAt,
          },
        });
      } catch (err) {
        logAuthEvent('session_error', {
          name: err instanceof Error ? err.name : 'Error',
        });
        res.status(500).json({ error: 'Unable to check administrator session right now.' });
      }
    };
    void handleSession();
  });

  adminRouter.post('/auth/setup', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const email = String(req.body?.email || '').trim();
      const password = String(req.body?.password || '');
      const result = setupInitialAdminPassword(email, password);
      if (!result.ok) {
        logAuthEvent('setup_rejected', { status: result.status || 400 });
        res.status(result.status || 400).json({ error: result.error || 'Setup failed.' });
        return;
      }
      const adminEmail = getConfiguredAdminEmail() || email.toLowerCase();
      const session = createSessionCookie(req, res, adminEmail);
      appendAuditLog(
        adminEmail,
        'ADMIN_SETUP',
        'auth',
        adminEmail,
        'Completed initial administrator password setup.'
      );
      logAuthEvent('setup_completed', { source: getActiveCredentialSource() });
      res.status(201).json({
        authenticated: true,
        adminEmail,
        credentialSource: getActiveCredentialSource(),
        credentialMode: getActiveCredentialMode(),
        configError: null,
        session: {
          email: session.email,
          createdAt: session.createdAt,
          lastActiveAt: session.lastActiveAt,
          expiresAt: session.expiresAt,
        },
      });
    } catch (err) {
      logAuthEvent('setup_error', {
        name: err instanceof Error ? err.name : 'Error',
      });
      res.status(500).json({ error: 'Unable to complete initial setup right now.' });
    }
  });

  adminRouter.post('/auth/login', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const ip = getClientIp(req);
      const email = String(req.body?.email || '').trim();
      const password = String(req.body?.password || '');

      if (!email && !password) {
        res.status(400).json({ error: 'Please enter both administrator email and password.' });
        return;
      }
      if (!email) {
        res.status(400).json({ error: 'Please enter your administrator email address.' });
        return;
      }
      if (!password) {
        res.status(400).json({ error: 'Please enter your password.' });
        return;
      }

      const diag = getAuthConfigDiagnostic();
      if (diag) {
        logAuthEvent('login_config_error', { source: getActiveCredentialSource(), code: diag.code });
        res.status(503).json({
          error: diag.message,
          configError: diag.message,
          configCode: diag.code,
        });
        return;
      }

      if (needsInitialSetup()) {
        res.status(409).json({
          error: 'Initial admin password setup has not been completed yet.',
          needsSetup: true,
        });
        return;
      }

      const rateCheck = checkLoginRateLimit(ip, email);
      if (!rateCheck.allowed) {
        logAuthEvent('login_rate_limited', { ip, retryAfterSec: rateCheck.retryAfterSec });
        res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
        res.status(429).json({
          error: `Too many failed login attempts. Please wait ${Math.ceil(rateCheck.retryAfterSec / 60)} minute(s) before trying again.`,
          retryAfterSec: rateCheck.retryAfterSec,
        });
        return;
      }

      const verified = verifyAdminCredentials(email, password);
      if (verified.configError) {
        logAuthEvent('login_config_error', {
          source: getActiveCredentialSource(),
          code: verified.code || 'UNKNOWN',
        });
        res.status(503).json({
          error: verified.configError,
          configError: verified.configError,
          configCode: verified.code ?? null,
        });
        return;
      }
      if (!verified.ok || !verified.email) {
        const fail = recordLoginFailure(ip, email);
        logAuthEvent('login_failed', {
          ip,
          code: verified.code || 'WRONG_CREDENTIALS',
          locked: fail.locked,
          remaining: fail.remaining,
        });
        if (fail.locked) {
          res.setHeader('Retry-After', String(fail.retryAfterSec));
          res.status(429).json({
            error: `Account temporarily locked after repeated failed attempts. Try again in ${Math.ceil(fail.retryAfterSec / 60)} minute(s).`,
            retryAfterSec: fail.retryAfterSec,
          });
          return;
        }
        res.status(401).json({
          error: 'Invalid administrator email or password.',
          code: 'WRONG_CREDENTIALS',
        });
        return;
      }

      clearLoginFailures(ip, email);
      const session = createSessionCookie(req, res, verified.email);
      try {
        appendAuditLog(
          verified.email,
          'ADMIN_LOGIN',
          'auth',
          verified.email,
          `Administrator signed in from ${ip}.`
        );
      } catch {
        // Audit log write failure should never block valid admin sign-in
      }
      logAuthEvent('login_succeeded', { source: getActiveCredentialSource(), ip });
      const meta = getSessionMeta();
      res.json({
        authenticated: true,
        adminEmail: verified.email,
        credentialSource: getActiveCredentialSource(),
        credentialMode: getActiveCredentialMode(),
        configError: null,
        idleTimeoutMinutes: meta.idleTimeoutMinutes,
        absoluteTimeoutHours: meta.absoluteTimeoutHours,
        session: {
          email: session.email,
          createdAt: session.createdAt,
          lastActiveAt: session.lastActiveAt,
          expiresAt: session.expiresAt,
        },
      });
    } catch (err) {
      logAuthEvent('login_error', {
        name: err instanceof Error ? err.name : 'Error',
      });
      res.status(500).json({ error: 'Unable to process sign-in right now. Please try again.' });
    }
  });

  adminRouter.post('/auth/logout', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const session = getActiveSession(req, false);
      if (session) {
        try {
          appendAuditLog(
            session.email,
            'ADMIN_LOGOUT',
            'auth',
            session.email,
            'Administrator signed out.'
          );
        } catch {
          // Ignore audit log persistence errors during logout
        }
        logAuthEvent('logout_completed', { source: getActiveCredentialSource() });
      }
      clearSessionCookie(req, res);
      res.json({ ok: true, authenticated: false });
    } catch (err) {
      logAuthEvent('logout_error', {
        name: err instanceof Error ? err.name : 'Error',
      });
      res.status(500).json({ error: 'Unable to sign out right now.' });
    }
  });

  // --- ALL ROUTES BELOW REQUIRE VALID ADMIN SESSION COOKIE ---
  adminRouter.use(requireAdminAuth);

  adminRouter.post('/auth/change-password', (req: AuthenticatedAdminRequest, res: Response) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    const result = updateStoredAdminPassword(currentPassword, newPassword);
    if (!result.ok) {
      res.status(result.status || 400).json({ error: result.error || 'Unable to change password.' });
      return;
    }
    if (req.adminSession) {
      revokeOtherSessions(req.adminSession.sessionIdHash);
      appendAuditLog(
        req.adminSession.email,
        'PASSWORD_CHANGED',
        'auth',
        req.adminSession.email,
        'Administrator password updated and other sessions revoked.'
      );
    }
    res.json({ ok: true });
  });

  adminRouter.get('/bootstrap', (_req: AuthenticatedAdminRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const state = getStoreState();
    res.json({
      configOverrides: state.configOverrides,
      homepage: state.homepage,
      siteContent: state.siteContent,
      categories: [...state.categories].sort((a, b) => a.sortOrder - b.sortOrder),
      banners: [...state.banners].sort((a, b) => a.sortOrder - b.sortOrder),
      shopTheLook: [...state.shopTheLook].sort((a, b) => a.sortOrder - b.sortOrder),
      coupons: state.coupons,
      productOverrides: Object.values(state.productOverrides),
      deletedProductIds: state.deletedProductIds,
      orders: Object.values(state.orders).sort((a, b) => b.createdAtMs - a.createdAtMs),
      customers: Object.values(state.customers),
      contactMessages: state.contactMessages,
      reviews: state.reviews.filter((r) => !state.deletedReviewIds.includes(r.id)),
      deletedReviewIds: state.deletedReviewIds,
      auditLogs: state.auditLogs,
    });
  });

  // --- SECURE IMAGE UPLOAD ---
  adminRouter.post(
    '/upload',
    express.json({ limit: '8mb' }),
    (req: AuthenticatedAdminRequest, res: Response) => {
      try {
        const dataUrl = String(req.body?.dataUrl || '').trim();
        const match = /^data:(image\/(?:png|jpeg|jpg|webp|avif));base64,([A-Za-z0-9+/=]+)$/.exec(
          dataUrl
        );
        if (!match) {
          res.status(400).json({
            error: 'Invalid image format. Only PNG, JPEG, WebP, and AVIF files are allowed.',
          });
          return;
        }
        const buffer = Buffer.from(match[2], 'base64');
        if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
          res.status(400).json({ error: 'Image size must be between 1 byte and 5 MB.' });
          return;
        }
        const detected = detectImageFormat(buffer);
        if (!detected) {
          res.status(400).json({
            error: 'File content did not match a valid PNG, JPEG, WebP, or AVIF image.',
          });
          return;
        }
        if (!fs.existsSync(UPLOAD_DIR)) {
          fs.mkdirSync(UPLOAD_DIR, { recursive: true });
        }
        const safeName = `kova-${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}.${detected.ext}`;
        const dest = path.resolve(UPLOAD_DIR, safeName);
        if (!dest.startsWith(UPLOAD_DIR + path.sep)) {
          res.status(400).json({ error: 'Invalid upload destination.' });
          return;
        }
        fs.writeFileSync(dest, buffer);
        const url = `/assets/uploads/${safeName}`;
        appendAuditLog(
          req.adminSession!.email,
          'IMAGE_UPLOADED',
          'media',
          safeName,
          `Uploaded ${detected.mime} (${Math.round(buffer.length / 1024)} KB).`
        );
        res.status(201).json({ ok: true, url, mime: detected.mime, sizeBytes: buffer.length });
      } catch {
        res.status(503).json({
          error: IS_VERCEL
            ? 'Image uploads require writable storage or a direct image URL on Vercel serverless hosting.'
            : 'Failed to store uploaded image.',
        });
      }
    }
  );

  // --- PRODUCTS CRUD ---
  adminRouter.post('/products', (req: AuthenticatedAdminRequest, res: Response) => {
    const clean = sanitizeProductInput(req.body ?? {});
    if (!clean) {
      res.status(400).json({ error: 'Product name and valid price are required.' });
      return;
    }
    const state = getStoreState();
    state.productOverrides[clean.id] = clean;
    state.deletedProductIds = state.deletedProductIds.filter((id) => id !== clean.id);
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'PRODUCT_CREATED',
      'product',
      clean.id,
      `Created product "${clean.name}" (${clean.sku}).`
    );
    res.status(201).json({ ok: true, product: clean });
  });

  adminRouter.put('/products/:id', (req: AuthenticatedAdminRequest, res: Response) => {
    const clean = sanitizeProductInput(req.body ?? {}, req.params.id);
    if (!clean) {
      res.status(400).json({ error: 'Valid product fields are required.' });
      return;
    }
    const state = getStoreState();
    state.productOverrides[clean.id] = clean;
    state.deletedProductIds = state.deletedProductIds.filter((id) => id !== clean.id);
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'PRODUCT_UPDATED',
      'product',
      clean.id,
      `Updated product "${clean.name}" (stock: ${clean.stock}, price: PKR ${clean.price}).`
    );
    res.json({ ok: true, product: clean });
  });

  adminRouter.delete('/products/:id', (req: AuthenticatedAdminRequest, res: Response) => {
    const id = sanitizeSlugId(req.params.id, 'prod');
    const state = getStoreState();
    const prevName = state.productOverrides[id]?.name || id;
    delete state.productOverrides[id];
    if (!state.deletedProductIds.includes(id)) {
      state.deletedProductIds.push(id);
    }
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'PRODUCT_DELETED',
      'product',
      id,
      `Deleted product "${prevName}".`
    );
    res.json({ ok: true, id });
  });

  adminRouter.patch('/inventory/bulk', (req: AuthenticatedAdminRequest, res: Response) => {
    const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];
    if (updates.length === 0) {
      res.status(400).json({ error: 'No inventory updates provided.' });
      return;
    }
    const state = getStoreState();
    let changed = 0;
    for (const item of updates.slice(0, 100)) {
      const id = sanitizeSlugId(String(item?.id || ''), 'prod');
      const stock = Math.min(10000, Math.max(0, Math.round(Number(item?.stock ?? 0))));
      if (!Number.isFinite(stock)) continue;
      if (state.productOverrides[id]) {
        state.productOverrides[id] = {
          ...state.productOverrides[id],
          stock,
          updatedAtMs: Date.now(),
        };
        changed += 1;
      } else if (item?.snapshot && typeof item.snapshot === 'object') {
        const clean = sanitizeProductInput({ ...item.snapshot, stock }, id);
        if (clean) {
          state.productOverrides[id] = clean;
          changed += 1;
        }
      }
    }
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'INVENTORY_BULK_UPDATE',
      'inventory',
      'bulk',
      `Updated stock levels for ${changed} product(s).`
    );
    res.json({ ok: true, updatedCount: changed });
  });

  // --- CATEGORIES CRUD ---
  adminRouter.post('/categories', (req: AuthenticatedAdminRequest, res: Response) => {
    const body = req.body ?? {};
    const name = String(body.name || '').trim().slice(0, 48);
    if (name.length < 2) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const department = sanitizeDepartment(body.department);
    const id = sanitizeSlugId(String(body.id || `cat-${department}-${name}`), 'cat');
    const state = getStoreState();
    const record: CategoryRecord = {
      id,
      name,
      department,
      slug: sanitizeSlugId(String(body.slug || `${department}-${name}`), 'cat'),
      description: String(body.description || '').trim().slice(0, 240),
      imageUrl: sanitizeSafeUrl(body.imageUrl, true),
      visible: body.visible !== false,
      sortOrder: Number.isFinite(Number(body.sortOrder))
        ? Number(body.sortOrder)
        : state.categories.length + 1,
      updatedAtMs: Date.now(),
    };
    state.categories = [...state.categories.filter((c) => c.id !== id), record];
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'CATEGORY_CREATED',
      'category',
      id,
      `Created category "${name}" under ${department}.`
    );
    res.status(201).json({ ok: true, category: record });
  });

  adminRouter.put('/categories/:id', (req: AuthenticatedAdminRequest, res: Response) => {
    const id = sanitizeSlugId(req.params.id, 'cat');
    const body = req.body ?? {};
    const state = getStoreState();
    const prev = state.categories.find((c) => c.id === id);
    const name = String(body.name ?? prev?.name ?? '').trim().slice(0, 48);
    if (name.length < 2) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const department = body.department ? sanitizeDepartment(body.department) : prev?.department || 'Men';
    const record: CategoryRecord = {
      id,
      name,
      department,
      slug: sanitizeSlugId(String(body.slug ?? prev?.slug ?? `${department}-${name}`), 'cat'),
      description: String(body.description ?? prev?.description ?? '').trim().slice(0, 240),
      imageUrl:
        body.imageUrl !== undefined ? sanitizeSafeUrl(body.imageUrl, true) : prev?.imageUrl || '',
      visible: body.visible !== undefined ? Boolean(body.visible) : prev?.visible ?? true,
      sortOrder: Number.isFinite(Number(body.sortOrder))
        ? Number(body.sortOrder)
        : prev?.sortOrder ?? state.categories.length + 1,
      updatedAtMs: Date.now(),
    };
    state.categories = [...state.categories.filter((c) => c.id !== id), record];
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'CATEGORY_UPDATED',
      'category',
      id,
      `Updated category "${name}".`
    );
    res.json({ ok: true, category: record });
  });

  adminRouter.delete('/categories/:id', (req: AuthenticatedAdminRequest, res: Response) => {
    const id = sanitizeSlugId(req.params.id, 'cat');
    const state = getStoreState();
    const prev = state.categories.find((c) => c.id === id);
    state.categories = state.categories.filter((c) => c.id !== id);
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'CATEGORY_DELETED',
      'category',
      id,
      `Deleted category "${prev?.name || id}".`
    );
    res.json({ ok: true, id });
  });

  // --- ORDERS ---
  adminRouter.get('/orders', (_req: AuthenticatedAdminRequest, res: Response) => {
    const state = getStoreState();
    res.json({
      orders: Object.values(state.orders).sort((a, b) => b.createdAtMs - a.createdAtMs),
    });
  });

  adminRouter.patch('/orders/:id', (req: AuthenticatedAdminRequest, res: Response) => {
    const id = sanitizeSlugId(req.params.id, 'ord');
    const body = req.body ?? {};
    const statusCandidate = String(body.status || '');
    const status: OrderStatus = VALID_ORDER_STATUSES.includes(statusCandidate as OrderStatus)
      ? (statusCandidate as OrderStatus)
      : 'confirmed';
    const paymentCandidate = String(body.paymentStatus || '');
    const paymentStatus: OrderPaymentStatus | undefined = VALID_PAYMENT_STATUSES.includes(
      paymentCandidate as OrderPaymentStatus
    )
      ? (paymentCandidate as OrderPaymentStatus)
      : undefined;
    const trackingCode = String(body.trackingCode || '').trim().slice(0, 48);
    const shippingNotes = String(body.shippingNotes || '').trim().slice(0, 240);

    const state = getStoreState();
    const existing = state.orders[id];
    const baseOrder = existing || body.snapshot;
    if (!baseOrder || typeof baseOrder !== 'object') {
      res.status(404).json({ error: 'Order record not found.' });
      return;
    }

    const updated = {
      ...baseOrder,
      id,
      status,
      trackingCode: trackingCode || baseOrder.trackingCode || 'KOVA-EXP-PENDING',
      paymentStatus: paymentStatus || baseOrder.paymentStatus || 'pending',
      shippingNotes: shippingNotes || baseOrder.shippingNotes || '',
      updatedAtMs: Date.now(),
    };
    state.orders[id] = updated;
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'ORDER_UPDATED',
      'order',
      id,
      `Order ${updated.orderNumber || id} -> status "${status}", payment "${updated.paymentStatus}".`
    );
    res.json({ ok: true, order: updated });
  });

  // --- CUSTOMERS ---
  adminRouter.patch('/customers/:uid', (req: AuthenticatedAdminRequest, res: Response) => {
    const uid = sanitizeSlugId(req.params.uid, 'cust');
    const body = req.body ?? {};
    const state = getStoreState();
    const prev = state.customers[uid];
    const updated = {
      uid,
      displayName: String(body.displayName ?? prev?.displayName ?? 'Customer').trim().slice(0, 80),
      email: String(body.email ?? prev?.email ?? '').trim().slice(0, 120),
      phone: String(body.phone ?? prev?.phone ?? '').trim().slice(0, 32),
      address: String(body.address ?? prev?.address ?? '').trim().slice(0, 200),
      city: String(body.city ?? prev?.city ?? '').trim().slice(0, 80),
      postalCode: String(body.postalCode ?? prev?.postalCode ?? '').trim().slice(0, 24),
      role: body.role === 'admin' ? ('admin' as const) : ('customer' as const),
      wishlistIds: Array.isArray(prev?.wishlistIds) ? prev.wishlistIds : [],
      accountStatus: body.accountStatus === 'suspended' ? ('suspended' as const) : ('active' as const),
    };
    state.customers[uid] = updated;
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'CUSTOMER_UPDATED',
      'customer',
      uid,
      `Updated customer "${updated.displayName}" (role: ${updated.role}).`
    );
    res.json({ ok: true, customer: updated });
  });

  // --- HOMEPAGE ---
  adminRouter.put('/homepage', (req: AuthenticatedAdminRequest, res: Response) => {
    const body = req.body ?? {};
    const state = getStoreState();
    const prev = state.homepage;
    state.homepage = {
      heroEyebrow: String(body.heroEyebrow ?? prev.heroEyebrow).trim().slice(0, 100),
      heroTitle: String(body.heroTitle ?? prev.heroTitle).trim().slice(0, 140),
      heroSubtitle: String(body.heroSubtitle ?? prev.heroSubtitle).trim().slice(0, 360),
      heroImageUrl:
        body.heroImageUrl !== undefined
          ? sanitizeSafeUrl(body.heroImageUrl, true) || prev.heroImageUrl
          : prev.heroImageUrl,
      heroCtaLabel: String(body.heroCtaLabel ?? prev.heroCtaLabel).trim().slice(0, 48),
      heroSecondaryCtaLabel: String(body.heroSecondaryCtaLabel ?? prev.heroSecondaryCtaLabel)
        .trim()
        .slice(0, 60),
      showPromoVideo:
        body.showPromoVideo !== undefined ? Boolean(body.showPromoVideo) : prev.showPromoVideo,
      promoVideoPosterUrl:
        body.promoVideoPosterUrl !== undefined
          ? sanitizeSafeUrl(body.promoVideoPosterUrl, true) || prev.promoVideoPosterUrl
          : prev.promoVideoPosterUrl,
      showFeaturedCollections:
        body.showFeaturedCollections !== undefined
          ? Boolean(body.showFeaturedCollections)
          : prev.showFeaturedCollections,
      showEditorialLookbook:
        body.showEditorialLookbook !== undefined
          ? Boolean(body.showEditorialLookbook)
          : prev.showEditorialLookbook,
      showShopTheLook:
        body.showShopTheLook !== undefined ? Boolean(body.showShopTheLook) : prev.showShopTheLook,
      announcementEnabled:
        body.announcementEnabled !== undefined
          ? Boolean(body.announcementEnabled)
          : prev.announcementEnabled,
      announcementText: String(body.announcementText ?? prev.announcementText).trim().slice(0, 180),
      featuredProductIds: Array.isArray(body.featuredProductIds)
        ? body.featuredProductIds.map(String).slice(0, 12)
        : prev.featuredProductIds,
      trendingProductIds: Array.isArray(body.trendingProductIds)
        ? body.trendingProductIds.map(String).slice(0, 12)
        : prev.trendingProductIds,
      updatedAtMs: Date.now(),
    };
    state.configOverrides.announcementText = state.homepage.announcementEnabled
      ? state.homepage.announcementText
      : '';
    state.configOverrides.featuredSeasonTitle = state.homepage.heroTitle;
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'HOMEPAGE_UPDATED',
      'homepage',
      'home',
      `Updated homepage hero and section configuration.`
    );
    res.json({ ok: true, homepage: state.homepage });
  });

  // --- BANNERS CRUD ---
  adminRouter.post('/banners', (req: AuthenticatedAdminRequest, res: Response) => {
    const body = req.body ?? {};
    const title = String(body.title || '').trim().slice(0, 100);
    if (!title) {
      res.status(400).json({ error: 'Banner title is required.' });
      return;
    }
    const placement = VALID_PLACEMENTS.includes(body.placement)
      ? (body.placement as BannerPlacement)
      : 'home_mid';
    const state = getStoreState();
    const id = sanitizeSlugId(String(body.id || `banner-${Date.now().toString(36)}`), 'banner');
    const record: BannerRecord = {
      id,
      title,
      subtitle: String(body.subtitle || '').trim().slice(0, 240),
      ctaLabel: String(body.ctaLabel || 'Explore Now').trim().slice(0, 40),
      ctaLink: sanitizeSafeUrl(body.ctaLink, false) || '/#catalog-anchor',
      imageUrl: sanitizeSafeUrl(body.imageUrl, true),
      placement,
      active: body.active !== false,
      sortOrder: Number.isFinite(Number(body.sortOrder))
        ? Number(body.sortOrder)
        : state.banners.length + 1,
      updatedAtMs: Date.now(),
    };
    state.banners = [...state.banners.filter((b) => b.id !== id), record];
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'BANNER_CREATED',
      'banner',
      id,
      `Created banner "${title}" (${placement}).`
    );
    res.status(201).json({ ok: true, banner: record });
  });

  adminRouter.put('/banners/:id', (req: AuthenticatedAdminRequest, res: Response) => {
    const id = sanitizeSlugId(req.params.id, 'banner');
    const body = req.body ?? {};
    const state = getStoreState();
    const prev = state.banners.find((b) => b.id === id);
    if (!prev) {
      res.status(404).json({ error: 'Banner not found.' });
      return;
    }
    const placement = VALID_PLACEMENTS.includes(body.placement)
      ? (body.placement as BannerPlacement)
      : prev.placement;
    const record: BannerRecord = {
      ...prev,
      title: String(body.title ?? prev.title).trim().slice(0, 100),
      subtitle: String(body.subtitle ?? prev.subtitle).trim().slice(0, 240),
      ctaLabel: String(body.ctaLabel ?? prev.ctaLabel).trim().slice(0, 40),
      ctaLink:
        body.ctaLink !== undefined
          ? sanitizeSafeUrl(body.ctaLink, false) || prev.ctaLink
          : prev.ctaLink,
      imageUrl:
        body.imageUrl !== undefined ? sanitizeSafeUrl(body.imageUrl, true) : prev.imageUrl,
      placement,
      active: body.active !== undefined ? Boolean(body.active) : prev.active,
      sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : prev.sortOrder,
      updatedAtMs: Date.now(),
    };
    state.banners = state.banners.map((b) => (b.id === id ? record : b));
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'BANNER_UPDATED',
      'banner',
      id,
      `Updated banner "${record.title}".`
    );
    res.json({ ok: true, banner: record });
  });

  adminRouter.delete('/banners/:id', (req: AuthenticatedAdminRequest, res: Response) => {
    const id = sanitizeSlugId(req.params.id, 'banner');
    const state = getStoreState();
    const prev = state.banners.find((b) => b.id === id);
    state.banners = state.banners.filter((b) => b.id !== id);
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'BANNER_DELETED',
      'banner',
      id,
      `Deleted banner "${prev?.title || id}".`
    );
    res.json({ ok: true, id });
  });

  // --- SHOP THE LOOK CRUD ---
  adminRouter.post('/shop-the-look', (req: AuthenticatedAdminRequest, res: Response) => {
    const body = req.body ?? {};
    const title = String(body.title || '').trim().slice(0, 100);
    if (!title) {
      res.status(400).json({ error: 'Outfit title is required.' });
      return;
    }
    const state = getStoreState();
    const id = sanitizeSlugId(String(body.id || `look-${Date.now().toString(36)}`), 'look');
    const record: ShopTheLookOutfit = {
      id,
      title,
      subtitle: String(body.subtitle || '').trim().slice(0, 120),
      description: String(body.description || '').trim().slice(0, 320),
      department: sanitizeDepartment(body.department),
      imageUrl: sanitizeSafeUrl(body.imageUrl, true),
      productIds: Array.isArray(body.productIds)
        ? Array.from(
            new Set<string>(body.productIds.map((p: unknown) => String(p).trim()).filter(Boolean))
          ).slice(0, 12)
        : [],
      active: body.active !== false,
      sortOrder: Number.isFinite(Number(body.sortOrder))
        ? Number(body.sortOrder)
        : state.shopTheLook.length + 1,
      updatedAtMs: Date.now(),
    };
    state.shopTheLook = [...state.shopTheLook.filter((l) => l.id !== id), record];
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'LOOK_CREATED',
      'shop_the_look',
      id,
      `Created outfit "${title}" with ${record.productIds.length} product(s).`
    );
    res.status(201).json({ ok: true, outfit: record });
  });

  adminRouter.put('/shop-the-look/:id', (req: AuthenticatedAdminRequest, res: Response) => {
    const id = sanitizeSlugId(req.params.id, 'look');
    const body = req.body ?? {};
    const state = getStoreState();
    const prev = state.shopTheLook.find((l) => l.id === id);
    if (!prev) {
      res.status(404).json({ error: 'Outfit not found.' });
      return;
    }
    const record: ShopTheLookOutfit = {
      ...prev,
      title: String(body.title ?? prev.title).trim().slice(0, 100),
      subtitle: String(body.subtitle ?? prev.subtitle).trim().slice(0, 120),
      description: String(body.description ?? prev.description).trim().slice(0, 320),
      department: body.department ? sanitizeDepartment(body.department) : prev.department,
      imageUrl:
        body.imageUrl !== undefined ? sanitizeSafeUrl(body.imageUrl, true) : prev.imageUrl,
      productIds: Array.isArray(body.productIds)
        ? Array.from(
            new Set<string>(body.productIds.map((p: unknown) => String(p).trim()).filter(Boolean))
          ).slice(0, 12)
        : prev.productIds,
      active: body.active !== undefined ? Boolean(body.active) : prev.active,
      sortOrder: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : prev.sortOrder,
      updatedAtMs: Date.now(),
    };
    state.shopTheLook = state.shopTheLook.map((l) => (l.id === id ? record : l));
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'LOOK_UPDATED',
      'shop_the_look',
      id,
      `Updated outfit "${record.title}" (${record.productIds.length} products).`
    );
    res.json({ ok: true, outfit: record });
  });

  adminRouter.delete('/shop-the-look/:id', (req: AuthenticatedAdminRequest, res: Response) => {
    const id = sanitizeSlugId(req.params.id, 'look');
    const state = getStoreState();
    const prev = state.shopTheLook.find((l) => l.id === id);
    state.shopTheLook = state.shopTheLook.filter((l) => l.id !== id);
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'LOOK_DELETED',
      'shop_the_look',
      id,
      `Deleted outfit "${prev?.title || id}".`
    );
    res.json({ ok: true, id });
  });

  // --- REVIEWS MODERATION ---
  adminRouter.delete(
    '/reviews/:productId/:reviewId',
    (req: AuthenticatedAdminRequest, res: Response) => {
      const reviewId = sanitizeSlugId(req.params.reviewId, 'rev');
      const state = getStoreState();
      state.reviews = state.reviews.filter((r) => r.id !== reviewId);
      if (!state.deletedReviewIds.includes(reviewId)) {
        state.deletedReviewIds.push(reviewId);
      }
      persistStoreState(state);
      appendAuditLog(
        req.adminSession!.email,
        'REVIEW_DELETED',
        'review',
        reviewId,
        `Moderated/removed review ${reviewId} on product ${req.params.productId}.`
      );
      res.json({ ok: true, id: reviewId });
    }
  );

  // --- COUPONS CRUD ---
  adminRouter.post('/coupons', (req: AuthenticatedAdminRequest, res: Response) => {
    const body = req.body ?? {};
    const code = String(body.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 24);
    if (code.length < 3) {
      res.status(400).json({ error: 'Coupon code must be at least 3 alphanumeric characters.' });
      return;
    }
    const discountType = body.discountType === 'fixed' ? 'fixed' : 'percent';
    const rawVal = Number(body.discountValue || 0);
    const discountValue =
      discountType === 'percent' ? Math.min(85, Math.max(1, rawVal)) : Math.max(1, rawVal);
    const state = getStoreState();
    const id = sanitizeSlugId(String(body.id || `coupon-${code.toLowerCase()}`), 'coupon');
    const record: CouponRecord = {
      id,
      code,
      description: String(body.description || '').trim().slice(0, 180),
      discountType,
      discountValue,
      minOrderAmount: Math.max(0, Number(body.minOrderAmount || 0)),
      usageLimit: Math.max(0, Math.round(Number(body.usageLimit || 0))),
      usageCount: Math.max(0, Math.round(Number(body.usageCount || 0))),
      expiresAt: String(body.expiresAt || '').trim().slice(0, 10),
      active: body.active !== false,
      updatedAtMs: Date.now(),
    };
    state.coupons = [...state.coupons.filter((c) => c.id !== id && c.code !== code), record];
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'COUPON_CREATED',
      'coupon',
      id,
      `Created coupon ${code} (${discountType === 'percent' ? `${discountValue}%` : `PKR ${discountValue}`}).`
    );
    res.status(201).json({ ok: true, coupon: record });
  });

  adminRouter.put('/coupons/:id', (req: AuthenticatedAdminRequest, res: Response) => {
    const id = sanitizeSlugId(req.params.id, 'coupon');
    const body = req.body ?? {};
    const state = getStoreState();
    const prev = state.coupons.find((c) => c.id === id);
    if (!prev) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    const discountType =
      body.discountType === 'fixed' || body.discountType === 'percent'
        ? body.discountType
        : prev.discountType;
    const rawVal = body.discountValue !== undefined ? Number(body.discountValue) : prev.discountValue;
    const record: CouponRecord = {
      ...prev,
      code: String(body.code ?? prev.code)
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 24),
      description: String(body.description ?? prev.description).trim().slice(0, 180),
      discountType,
      discountValue:
        discountType === 'percent' ? Math.min(85, Math.max(1, rawVal)) : Math.max(1, rawVal),
      minOrderAmount: Math.max(0, Number(body.minOrderAmount ?? prev.minOrderAmount)),
      usageLimit: Math.max(0, Math.round(Number(body.usageLimit ?? prev.usageLimit))),
      expiresAt: String(body.expiresAt ?? prev.expiresAt).trim().slice(0, 10),
      active: body.active !== undefined ? Boolean(body.active) : prev.active,
      updatedAtMs: Date.now(),
    };
    state.coupons = state.coupons.map((c) => (c.id === id ? record : c));
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'COUPON_UPDATED',
      'coupon',
      id,
      `Updated coupon ${record.code} (active: ${record.active}).`
    );
    res.json({ ok: true, coupon: record });
  });

  adminRouter.delete('/coupons/:id', (req: AuthenticatedAdminRequest, res: Response) => {
    const id = sanitizeSlugId(req.params.id, 'coupon');
    const state = getStoreState();
    const prev = state.coupons.find((c) => c.id === id);
    state.coupons = state.coupons.filter((c) => c.id !== id);
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'COUPON_DELETED',
      'coupon',
      id,
      `Deleted coupon ${prev?.code || id}.`
    );
    res.json({ ok: true, id });
  });

  // --- WEBSITE CONTENT ---
  adminRouter.put('/content', (req: AuthenticatedAdminRequest, res: Response) => {
    const body = req.body ?? {};
    const state = getStoreState();
    const prev = state.siteContent;
    state.siteContent = {
      logoUrl: body.logoUrl !== undefined ? sanitizeSafeUrl(body.logoUrl, true) : prev.logoUrl,
      siteName: String(body.siteName ?? prev.siteName).trim().slice(0, 60) || 'KOVA Atelier',
      aboutTitle: String(body.aboutTitle ?? prev.aboutTitle).trim().slice(0, 180),
      aboutBody: String(body.aboutBody ?? prev.aboutBody).trim().slice(0, 2000),
      contactEmail: String(body.contactEmail ?? prev.contactEmail).trim().slice(0, 120),
      contactPhone: String(body.contactPhone ?? prev.contactPhone).trim().slice(0, 40),
      contactAddress: String(body.contactAddress ?? prev.contactAddress).trim().slice(0, 200),
      contactHours: String(body.contactHours ?? prev.contactHours).trim().slice(0, 80),
      footerTagline: String(body.footerTagline ?? prev.footerTagline).trim().slice(0, 320),
      footerCopyright: String(body.footerCopyright ?? prev.footerCopyright).trim().slice(0, 140),
      instagramUrl:
        body.instagramUrl !== undefined ? sanitizeSafeUrl(body.instagramUrl, false) : prev.instagramUrl,
      facebookUrl:
        body.facebookUrl !== undefined ? sanitizeSafeUrl(body.facebookUrl, false) : prev.facebookUrl,
      tiktokUrl:
        body.tiktokUrl !== undefined ? sanitizeSafeUrl(body.tiktokUrl, false) : prev.tiktokUrl,
      privacyPolicy: String(body.privacyPolicy ?? prev.privacyPolicy).trim().slice(0, 5000),
      termsAndConditions: String(body.termsAndConditions ?? prev.termsAndConditions)
        .trim()
        .slice(0, 5000),
      updatedAtMs: Date.now(),
    };
    state.configOverrides.siteName = state.siteContent.siteName;
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'CONTENT_UPDATED',
      'content',
      'site-content',
      'Updated website content, footer, contact details, or policies.'
    );
    res.json({ ok: true, siteContent: state.siteContent });
  });

  // --- STORE SETTINGS ---
  adminRouter.put('/settings', (req: AuthenticatedAdminRequest, res: Response) => {
    const body = req.body ?? {};
    const state = getStoreState();
    const validModes = ['balanced', 'budget-first', 'trending-first', 'new-arrivals'];
    const patch: Partial<StoreConfig> = {};
    if (body.siteName !== undefined) patch.siteName = String(body.siteName).trim().slice(0, 60);
    if (body.announcementText !== undefined) {
      patch.announcementText = String(body.announcementText).trim().slice(0, 180);
      state.homepage.announcementText = patch.announcementText;
    }
    if (body.featuredSeasonTitle !== undefined) {
      patch.featuredSeasonTitle = String(body.featuredSeasonTitle).trim().slice(0, 120);
      state.homepage.heroTitle = patch.featuredSeasonTitle;
    }
    if (body.globalDiscountPercent !== undefined) {
      patch.globalDiscountPercent = Math.min(80, Math.max(0, Number(body.globalDiscountPercent || 0)));
    }
    if (body.promoCode !== undefined) {
      patch.promoCode = String(body.promoCode).trim().toUpperCase().slice(0, 24);
    }
    if (body.promoCodePercent !== undefined) {
      patch.promoCodePercent = Math.min(80, Math.max(0, Number(body.promoCodePercent || 0)));
    }
    if (body.freeShippingThreshold !== undefined) {
      patch.freeShippingThreshold = Math.max(0, Number(body.freeShippingThreshold || 0));
    }
    if (body.shippingFee !== undefined) {
      patch.shippingFee = Math.max(0, Number(body.shippingFee || 0));
    }
    if (body.whatsappNumber !== undefined) {
      patch.whatsappNumber = String(body.whatsappNumber).trim().slice(0, 24);
    }
    if (body.aiAssistantEnabled !== undefined) {
      patch.aiAssistantEnabled = Boolean(body.aiAssistantEnabled);
    }
    if (body.aiRecommendationMode !== undefined && validModes.includes(body.aiRecommendationMode)) {
      patch.aiRecommendationMode = body.aiRecommendationMode;
    }
    if (body.aiWelcomeMessage !== undefined) {
      patch.aiWelcomeMessage = String(body.aiWelcomeMessage).trim().slice(0, 240);
    }
    state.configOverrides = { ...state.configOverrides, ...patch };
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'SETTINGS_UPDATED',
      'settings',
      'kova-main',
      'Updated global store, shipping, discount, or AI stylist settings.'
    );
    res.json({ ok: true, configOverrides: state.configOverrides });
  });

  // --- AUDIT LOGS ---
  adminRouter.get('/audit-logs', (_req: AuthenticatedAdminRequest, res: Response) => {
    const state = getStoreState();
    res.json({ auditLogs: state.auditLogs });
  });

  adminRouter.post('/audit-logs', (req: AuthenticatedAdminRequest, res: Response) => {
    const entry = appendAuditLog(
      req.adminSession!.email,
      String(req.body?.action || 'ADMIN_ACTION'),
      String(req.body?.entityType || 'system'),
      String(req.body?.entityId || '-'),
      String(req.body?.summary || 'Admin action recorded.')
    );
    res.status(201).json({ ok: true, entry });
  });

  // --- CONTACT MESSAGE DELETE ---
  adminRouter.delete('/messages/:id', (req: AuthenticatedAdminRequest, res: Response) => {
    const id = sanitizeSlugId(req.params.id, 'msg');
    const state = getStoreState();
    state.contactMessages = state.contactMessages.filter((m) => m.id !== id);
    persistStoreState(state);
    appendAuditLog(
      req.adminSession!.email,
      'MESSAGE_DELETED',
      'contact',
      id,
      `Deleted customer inquiry ${id}.`
    );
    res.json({ ok: true, id });
  });

  return { publicRouter, adminRouter, uploadsMiddleware };
}

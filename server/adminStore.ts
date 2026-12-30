import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  AuditLogRecord,
  BannerRecord,
  CategoryRecord,
  ContactMessageRecord,
  CouponRecord,
  Department,
  HomepageConfig,
  Order,
  Product,
  ProductReview,
  ShopTheLookOutfit,
  SiteContentConfig,
  StoreConfig,
  UserAccount,
} from '../src/types/store';

const IS_VERCEL = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
const DATA_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'kova-atelier-data')
  : path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'kova-store.json');
const MAX_AUDIT_LOGS = 400;

export interface ServerStoreState {
  configOverrides: Partial<StoreConfig>;
  homepage: HomepageConfig;
  siteContent: SiteContentConfig;
  categories: CategoryRecord[];
  banners: BannerRecord[];
  shopTheLook: ShopTheLookOutfit[];
  coupons: CouponRecord[];
  productOverrides: Record<string, Product>;
  deletedProductIds: string[];
  orders: Record<string, Order>;
  customers: Record<string, UserAccount & { accountStatus?: 'active' | 'suspended' }>;
  contactMessages: ContactMessageRecord[];
  reviews: ProductReview[];
  deletedReviewIds: string[];
  auditLogs: AuditLogRecord[];
}

const DEFAULT_HOMEPAGE: HomepageConfig = {
  heroEyebrow: 'KOVA Atelier · Men, Women & Teens',
  heroTitle: 'Autumn / Winter Architectural Collection',
  heroSubtitle:
    'Architectural tailoring crafted in double-faced virgin wool, washed silk, and organic Supima cotton—engineered for enduring daily wear across every generation.',
  heroImageUrl: '/assets/aistudio/image_7c715dd5.png',
  heroCtaLabel: 'Shop Collection',
  heroSecondaryCtaLabel: 'Explore Models & Lookbook',
  showPromoVideo: true,
  promoVideoPosterUrl: '/assets/opt/kova-promo-poster.webp',
  showFeaturedCollections: true,
  showEditorialLookbook: true,
  showShopTheLook: true,
  announcementEnabled: true,
  announcementText:
    'Autumn / Winter Tailoring · Flat 25% Off Every Product · Extra 15% with Code KOVA15',
  featuredProductIds: [],
  trendingProductIds: [],
  updatedAtMs: Date.now(),
};

const DEFAULT_SITE_CONTENT: SiteContentConfig = {
  logoUrl: '',
  siteName: 'KOVA Atelier',
  aboutTitle: 'Architectural tailoring built for everyday longevity across generations.',
  aboutBody:
    'Founded as an independent family wardrobe house, KOVA Atelier crafts garments for Men, Women, and Teens from traceable European flax linen, GOTS-certified organic cotton, mulberry silk, and virgin merino wool.',
  contactEmail: 'concierge@kova-atelier.com',
  contactPhone: '+1 (415) 890-4420',
  contactAddress: '440 Sutter Street, San Francisco · London · Dubai',
  contactHours: 'Mon–Sat 9:00–19:00',
  footerTagline:
    'Modern architectural clothing for Men, Women, and Teens—crafted from organic cotton, virgin merino wool, and Belgian linen.',
  footerCopyright: 'KOVA Atelier. All rights reserved.',
  instagramUrl: '',
  facebookUrl: '',
  tiktokUrl: '',
  privacyPolicy:
    'We collect only the order, contact, and account details needed to fulfill your purchases and support inquiries. Customer records are protected with encrypted transit and strict access controls, and we never sell personal information to third parties.',
  termsAndConditions:
    'Orders ship within 1–3 business days after confirmation. Unused items with original tags may be returned or exchanged within 30 days of delivery. Promotional codes cannot be combined unless stated otherwise.',
  updatedAtMs: Date.now(),
};

const DEFAULT_CATEGORIES: CategoryRecord[] = [
  { id: 'cat-men-jackets', name: 'Jackets', department: 'Men', slug: 'men-jackets', description: 'Tailored coats, wool overshirts, and insulated winter layers.', imageUrl: '/src/assets/images/model_men_overcoat_1794916344618.jpg', visible: true, sortOrder: 1, updatedAtMs: Date.now() },
  { id: 'cat-men-sweaters', name: 'Sweaters', department: 'Men', slug: 'men-sweaters', description: 'Merino knitwear and structured winter pullovers.', imageUrl: '/src/assets/images/model_men_overcoat_1794916344618.jpg', visible: true, sortOrder: 2, updatedAtMs: Date.now() },
  { id: 'cat-men-hoodies', name: 'Hoodies', department: 'Men', slug: 'men-hoodies', description: 'Heavyweight fleece and thermal zip layers.', imageUrl: '/src/assets/images/model_men_overcoat_1794916344618.jpg', visible: true, sortOrder: 3, updatedAtMs: Date.now() },
  { id: 'cat-men-trousers', name: 'Trousers', department: 'Men', slug: 'men-trousers', description: 'Selvedge denim and architectural wool trousers.', imageUrl: '/src/assets/images/model_men_overcoat_1794916344618.jpg', visible: true, sortOrder: 4, updatedAtMs: Date.now() },
  { id: 'cat-women-jackets', name: 'Jackets', department: 'Women', slug: 'women-jackets', description: 'Trench coats, sculpted blazers, and winter outerwear.', imageUrl: '/src/assets/images/model_women_trench_1794916345013.jpg', visible: true, sortOrder: 5, updatedAtMs: Date.now() },
  { id: 'cat-women-dresses', name: 'Dresses', department: 'Women', slug: 'women-dresses', description: 'Washed silk, midi, and evening tailoring.', imageUrl: '/src/assets/images/women_midi_dress_1795263008827.jpg', visible: true, sortOrder: 6, updatedAtMs: Date.now() },
  { id: 'cat-women-skirts', name: 'Skirts', department: 'Women', slug: 'women-skirts', description: 'Pleated wool and fluid drape skirts.', imageUrl: '/src/assets/images/model_women_skirt_1794916346916.jpg', visible: true, sortOrder: 7, updatedAtMs: Date.now() },
  { id: 'cat-kids-jackets', name: 'Jackets', department: 'Kids', slug: 'teens-jackets', description: 'Warm everyday outerwear crafted for teens.', imageUrl: '/assets/aistudio/image_2ad85211.png', visible: true, sortOrder: 8, updatedAtMs: Date.now() },
  { id: 'cat-kids-hoodies', name: 'Hoodies', department: 'Kids', slug: 'teens-hoodies', description: 'Soft heavyweight fleece essentials.', imageUrl: '/assets/aistudio/image_2ad85211.png', visible: true, sortOrder: 9, updatedAtMs: Date.now() },
  { id: 'cat-beauty-lips', name: 'Lips', department: 'Beauty', slug: 'beauty-lips', description: 'Velvet matte lipsticks and satin tints.', imageUrl: '/src/assets/images/hero_beauty_makeup_atelier_1796193550299.jpg', visible: true, sortOrder: 10, updatedAtMs: Date.now() },
  { id: 'cat-beauty-complexion', name: 'Complexion', department: 'Beauty', slug: 'beauty-complexion', description: 'Breathable silk foundations and concealers.', imageUrl: '/src/assets/images/hero_beauty_makeup_atelier_1796193550299.jpg', visible: true, sortOrder: 11, updatedAtMs: Date.now() },
];

const DEFAULT_COUPONS: CouponRecord[] = [
  {
    id: 'coupon-kova15',
    code: 'KOVA15',
    description: 'Extra 15% off Autumn / Winter Atelier orders',
    discountType: 'percent',
    discountValue: 15,
    minOrderAmount: 0,
    usageLimit: 0,
    usageCount: 0,
    expiresAt: '',
    active: true,
    updatedAtMs: Date.now(),
  },
];

function buildDefaultState(): ServerStoreState {
  return {
    configOverrides: {},
    homepage: { ...DEFAULT_HOMEPAGE },
    siteContent: { ...DEFAULT_SITE_CONTENT },
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    banners: [],
    shopTheLook: [],
    coupons: DEFAULT_COUPONS.map((c) => ({ ...c })),
    productOverrides: {},
    deletedProductIds: [],
    orders: {},
    customers: {},
    contactMessages: [],
    reviews: [],
    deletedReviewIds: [],
    auditLogs: [],
  };
}

let cachedState: ServerStoreState | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

export function getStoreState(): ServerStoreState {
  if (cachedState) return cachedState;
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) as Partial<ServerStoreState>;
      const defaults = buildDefaultState();
      cachedState = {
        ...defaults,
        ...raw,
        homepage: { ...defaults.homepage, ...(raw.homepage || {}) },
        siteContent: { ...defaults.siteContent, ...(raw.siteContent || {}) },
        categories: Array.isArray(raw.categories) ? raw.categories : defaults.categories,
        banners: Array.isArray(raw.banners) ? raw.banners : [],
        shopTheLook: Array.isArray(raw.shopTheLook) ? raw.shopTheLook : [],
        coupons: Array.isArray(raw.coupons) ? raw.coupons : defaults.coupons,
        productOverrides: raw.productOverrides && typeof raw.productOverrides === 'object' ? raw.productOverrides : {},
        deletedProductIds: Array.isArray(raw.deletedProductIds) ? raw.deletedProductIds : [],
        orders: raw.orders && typeof raw.orders === 'object' ? raw.orders : {},
        customers: raw.customers && typeof raw.customers === 'object' ? raw.customers : {},
        contactMessages: Array.isArray(raw.contactMessages) ? raw.contactMessages : [],
        reviews: Array.isArray(raw.reviews) ? raw.reviews : [],
        deletedReviewIds: Array.isArray(raw.deletedReviewIds) ? raw.deletedReviewIds : [],
        auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
      };
      return cachedState;
    }
  } catch {
    // Fall back to clean defaults if store file cannot be parsed
  }
  cachedState = buildDefaultState();
  return cachedState;
}

export function persistStoreState(state: ServerStoreState): void {
  cachedState = state;
  try {
    ensureDataDir();
    const tmpPath = `${STORE_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, STORE_FILE);
  } catch {
    // On read-only serverless filesystems, keep state updated in memory for this invocation
  }
}

export function appendAuditLog(
  adminEmail: string,
  action: string,
  entityType: string,
  entityId: string,
  summary: string
): AuditLogRecord {
  const state = getStoreState();
  const entry: AuditLogRecord = {
    id: `log-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
    adminEmail: adminEmail.slice(0, 120),
    action: action.slice(0, 48),
    entityType: entityType.slice(0, 48),
    entityId: entityId.slice(0, 80),
    summary: summary.slice(0, 260),
    createdAtMs: Date.now(),
  };
  state.auditLogs = [entry, ...state.auditLogs].slice(0, MAX_AUDIT_LOGS);
  persistStoreState(state);
  return entry;
}

export function sanitizeSlugId(raw: string, prefix: string): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
  return cleaned.length >= 2 ? cleaned : `${prefix}-${Date.now().toString(36)}`;
}

export function sanitizeSafeUrl(raw: unknown, allowDataImage = false): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s.slice(0, 500);
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|avif);base64,[A-Za-z0-9+/=]+$/.test(s)) {
    return s.slice(0, 150000);
  }
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return s.slice(0, 600);
    }
  } catch {
    return '';
  }
  return '';
}

export function sanitizeDepartment(raw: unknown): Department {
  if (raw === 'Women' || raw === 'Kids' || raw === 'Beauty') return raw;
  return 'Men';
}

export function buildPublicCmsSnapshot() {
  const state = getStoreState();
  const nowStr = new Date().toISOString().slice(0, 10);
  return {
    configOverrides: state.configOverrides,
    homepage: state.homepage,
    siteContent: state.siteContent,
    categories: state.categories
      .filter((c) => c.visible)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    banners: state.banners
      .filter((b) => b.active)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    shopTheLook: state.shopTheLook
      .filter((s) => s.active)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    activeCoupons: state.coupons
      .filter((c) => c.active && (!c.expiresAt || c.expiresAt >= nowStr))
      .map((c) => ({
        id: c.id,
        code: c.code,
        description: c.description,
        discountType: c.discountType,
        discountValue: c.discountValue,
        minOrderAmount: c.minOrderAmount,
        expiresAt: c.expiresAt,
      })),
    productOverrides: Object.values(state.productOverrides),
    deletedProductIds: state.deletedProductIds,
    deletedReviewIds: state.deletedReviewIds,
  };
}

export type Department = 'Men' | 'Women' | 'Kids' | 'Beauty';

export type StoreView =
  | 'home'
  | 'men'
  | 'women'
  | 'kids'
  | 'beauty'
  | 'contact'
  | 'auth'
  | 'admin';

export type PaymentMethod = 'Card' | 'Cash on Delivery' | 'Bank Transfer';

export type OrderStatus =
  | 'confirmed'
  | 'packing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type AiRecommendationMode =
  | 'balanced'
  | 'budget-first'
  | 'trending-first'
  | 'new-arrivals';

export interface UserAccount {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  role: 'admin' | 'customer';
  wishlistIds: string[];
}

export interface StoreConfig {
  id: string;
  siteName: string;
  announcementText: string;
  featuredSeasonTitle: string;
  globalDiscountPercent: number;
  promoCode: string;
  promoCodePercent: number;
  freeShippingThreshold: number;
  shippingFee: number;
  whatsappNumber: string;
  aiAssistantEnabled: boolean;
  aiRecommendationMode: AiRecommendationMode;
  aiWelcomeMessage: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  department: Department;
  category: string;
  price: number;
  discountPercent: number;
  stock: number;
  sizes: string[];
  colors: string[];
  description: string;
  fabric: string;
  imageUrl: string;
  hoverImageUrl: string;
  galleryUrls: string[];
  isNewArrival: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  status: 'active' | 'archived';
  updatedAtMs?: number;
}

export interface ProductReview {
  id: string;
  productId: string;
  authorUid: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAtMs: number;
}

export interface CartItem {
  key: string;
  product: Product;
  size: string;
  color: string;
  quantity: number;
}

export interface OrderLineItem {
  productId: string;
  name: string;
  department: Department;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  imageUrl: string;
}

export type OrderPaymentStatus = 'pending' | 'paid' | 'refunded' | 'failed';

export interface Order {
  id: string;
  orderNumber: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: string;
  city: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  paymentStatus?: OrderPaymentStatus;
  shippingNotes?: string;
  items: OrderLineItem[];
  subtotal: number;
  discountTotal: number;
  shippingFee: number;
  total: number;
  status: OrderStatus;
  trackingCode: string;
  createdAtMs: number;
  updatedAtMs?: number;
}

export interface ContactMessageRecord {
  id: string;
  senderUid: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAtMs: number;
}

export interface AiBudgetRecommendation {
  productId: string;
  selectedSize: string;
  selectedColor: string;
  reason: string;
  salePrice: number;
}

export interface AiBudgetResponse {
  stylistNote: string;
  totalCost: number;
  remainingBudget: number;
  recommendations: AiBudgetRecommendation[];
}

export interface AiChatRecommendation {
  productId: string;
  suggestedSize: string;
  suggestedColor: string;
  badgeReason: string;
}

export interface AiShoppingPreferences {
  department?: string;
  category?: string;
  color?: string;
  size?: string;
  maxBudget?: number;
  style?: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  followUpQuestion?: string;
  quickReplies?: string[];
  compareMode?: boolean;
  recommendations?: AiChatRecommendation[];
  createdAtMs: number;
}

export interface AiAnalyticsEvent {
  id: string;
  actorUid: string;
  eventType: 'search' | 'product_click' | 'add_to_cart';
  queryText: string;
  productId: string;
  productName: string;
  amountUsd: number;
  createdAtMs: number;
}

export interface CategoryRecord {
  id: string;
  name: string;
  department: Department;
  slug: string;
  description: string;
  imageUrl: string;
  visible: boolean;
  sortOrder: number;
  updatedAtMs: number;
}

export type BannerPlacement = 'home_top' | 'home_mid' | 'department_promo' | 'announcement';

export interface BannerRecord {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaLink: string;
  imageUrl: string;
  placement: BannerPlacement;
  active: boolean;
  sortOrder: number;
  updatedAtMs: number;
}

export interface ShopTheLookOutfit {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  department: Department;
  imageUrl: string;
  productIds: string[];
  active: boolean;
  sortOrder: number;
  updatedAtMs: number;
}

export type CouponDiscountType = 'percent' | 'fixed';

export interface CouponRecord {
  id: string;
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderAmount: number;
  usageLimit: number;
  usageCount: number;
  expiresAt: string;
  active: boolean;
  updatedAtMs: number;
}

export interface HomepageConfig {
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroCtaLabel: string;
  heroSecondaryCtaLabel: string;
  showPromoVideo: boolean;
  promoVideoPosterUrl: string;
  showFeaturedCollections: boolean;
  showEditorialLookbook: boolean;
  showShopTheLook: boolean;
  announcementEnabled: boolean;
  announcementText: string;
  featuredProductIds: string[];
  trendingProductIds: string[];
  updatedAtMs: number;
}

export interface SiteContentConfig {
  logoUrl: string;
  siteName: string;
  aboutTitle: string;
  aboutBody: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  contactHours: string;
  footerTagline: string;
  footerCopyright: string;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  privacyPolicy: string;
  termsAndConditions: string;
  updatedAtMs: number;
}

export interface AuditLogRecord {
  id: string;
  adminEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAtMs: number;
}

export interface PublicCmsSnapshot {
  configOverrides: Partial<StoreConfig>;
  homepage: HomepageConfig;
  siteContent: SiteContentConfig;
  categories: CategoryRecord[];
  banners: BannerRecord[];
  shopTheLook: ShopTheLookOutfit[];
  activeCoupons: Pick<
    CouponRecord,
    'id' | 'code' | 'description' | 'discountType' | 'discountValue' | 'minOrderAmount' | 'expiresAt'
  >[];
  productOverrides: Product[];
  deletedProductIds: string[];
  deletedReviewIds: string[];
}

export interface AdminSessionInfo {
  authenticated: boolean;
  needsSetup: boolean;
  adminEmail: string;
  credentialSource?: 'env' | 'setup' | 'misconfigured' | 'unconfigured';
  credentialMode?: 'password' | 'hash' | 'setup' | null;
  authProvider?: 'clerk' | 'env' | 'setup' | null;
  clerkConfigured?: boolean;
  clerkForbidden?: boolean;
  clerkError?: string | null;
  configError?: string | null;
  configCode?: string | null;
  idleTimeoutMinutes?: number;
  absoluteTimeoutHours?: number;
  session?: {
    email: string;
    createdAt: number;
    lastActiveAt: number;
    expiresAt: number;
  };
}


import { Department, Product, StoreConfig } from '../types/store';

export const BOOTSTRAPPED_ADMIN_EMAIL = 's.hamza1734@gmail.com';
export const STORE_CONFIG_ID = 'kova-main';

export const HERO_CAMPAIGN_IMAGE =
  '/src/assets/images/hero_atelier_campaign_1794914189259.jpg';

export const BEAUTY_HERO_IMAGE =
  '/src/assets/images/hero_beauty_makeup_atelier_1796193550299.jpg';

export const DEPARTMENT_CATEGORIES: Record<Department, string[]> = {
  Men: [
    'Jackets',
    'Sweaters',
    'Hoodies',
    'Trousers',
    'Winter Accessories',
    'Winter Shoes',
    'Shirts',
  ],
  Women: [
    'Jackets',
    'Hoodies',
    'Dresses',
    'Tops',
    'Shirts',
    'Jeans',
    'Trousers',
    'Skirts',
    'Shoes',
  ],
  Kids: [
    'Jackets',
    'Hoodies',
    'Boys Clothing',
    'Girls Clothing',
    'Baby Clothes',
    'Shoes',
    'Accessories',
  ],
  Beauty: [
    'Lips',
    'Complexion',
    'Eyes',
    'Cheeks',
    'Brushes & Tools',
    'Curated Sets',
  ],
};

export const COLOR_HEX_MAP: Record<string, string> = {
  Black: '#18181B',
  Charcoal: '#3F3F46',
  Ivory: '#F5F4F0',
  Sand: '#D6CFC2',
  Camel: '#B08968',
  Navy: '#1E3A5F',
  Indigo: '#31476B',
  Forest: '#1B4332',
  Emerald: '#115E42',
  Espresso: '#4A3525',
  Cognac: '#9A5B32',
  Oat: '#DDD6CA',
  Sage: '#7C8C7E',
  Rosewood: '#8D494E',
  Crimson: '#9E1B24',
  'Nude Mauve': '#B98C88',
  Porcelain: '#F4E7DA',
  'Warm Honey': '#D3A47A',
  'Golden Bronze': '#A66F46',
  Champagne: '#E5CFAF',
  'Terracotta Rose': '#B55B54',
};

export const INITIAL_STORE_CONFIG: StoreConfig = {
  id: STORE_CONFIG_ID,
  siteName: 'KOVA Atelier',
  announcementText:
    'Autumn / Winter Tailoring · Flat 25% Off Every Product · Extra 15% with Code KOVA15',
  featuredSeasonTitle: 'Autumn / Winter Architectural Collection',
  globalDiscountPercent: 25,
  promoCode: 'KOVA15',
  promoCodePercent: 15,
  freeShippingThreshold: 12000,
  shippingFee: 350,
  whatsappNumber: '+1 (415) 890-4420',
  aiAssistantEnabled: true,
  aiRecommendationMode: 'balanced',
  aiWelcomeMessage:
    'Welcome to KOVA Atelier. Enjoy 25% off every piece in PKR—ask me to search outfits, shoes, accessories, or Beauty & Makeup by color, size, or PKR budget.',
};

export const REMOVED_LEGACY_MEN_IDS = new Set([
  'men-french-terry-hoodie',
  'men-wool-overshirt',
  'men-heavy-tee',
  'men-selvedge-trousers',
  'men-tailored-jacket-set',
  'men-suede-loafers',
  'men-down-puffer-jacket',
  'men-sherpa-cord-jacket',
  'men-thermal-zip-hoodie',
  'men-alpine-cashmere-hoodie',
  'men-sage-olive-topcoat',
  'men-cream-cable-turtleneck',
  'men-midnight-navy-greatcoat',
  'men-herringbone-tweed-car-coat',
  'men-camel-double-breasted-overcoat',
  'men-snuff-suede-chelsea-boots',
  'men-win-ear-warmers',
  'women-camel-melton-coat',
  'women-teddy-boucle-shearling',
  'women-brushed-wool-scarf-beanie',
  'women-burgundy-merino-cardigan',
  'women-cocoon-down-puffer',
  'women-wool-peacoat-jacket',
  'women-oversized-plush-hoodie',
  'women-chunky-ribbed-turtleneck',
  'women-flannel-wide-trousers',
  'women-ivory-atelier-hoodie',
  'women-cognac-handbag',
  'women-parfum-accessory',
]);

export const SIZE_GUIDE_ROWS = [
  { size: 'XS', chest: '34–36"', waist: '27–29"', hip: '34–36"' },
  { size: 'S', chest: '36–38"', waist: '29–31"', hip: '36–38"' },
  { size: 'M', chest: '38–40"', waist: '31–33"', hip: '38–40"' },
  { size: 'L', chest: '40–43"', waist: '34–36"', hip: '41–43"' },
  { size: 'XL', chest: '43–46"', waist: '37–39"', hip: '44–46"' },
  { size: 'XXL', chest: '46–49"', waist: '40–42"', hip: '47–49"' },
];

export function getEffectivePrice(product: Product, globalDiscountPercent = 0): number {
  const effectiveDiscount = Math.min(85, Math.max(product.discountPercent, globalDiscountPercent));
  if (effectiveDiscount <= 0) return product.price;
  return Math.round(product.price * (1 - effectiveDiscount / 100));
}

export function getEffectiveDiscountPercent(
  product: Product,
  globalDiscountPercent = 0
): number {
  return Math.min(85, Math.max(product.discountPercent, globalDiscountPercent));
}

export function formatPkr(amount: number): string {
  return `PKR ${Math.round(amount).toLocaleString('en-US')}`;
}

export function formatDepartmentLabel(department: Department): string {
  return department === 'Kids' ? 'Teens' : department;
}

export const formatUsd = formatPkr;

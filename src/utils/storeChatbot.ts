import {
  formatDepartmentLabel,
  formatPkr,
  getEffectiveDiscountPercent,
  getEffectivePrice,
} from '../data/catalog';
import {
  AiChatRecommendation,
  AiShoppingPreferences,
  Department,
  Product,
  ProductReview,
  StoreConfig,
} from '../types/store';

export interface StoreChatbotResult {
  reply: string;
  followUpQuestion?: string;
  quickReplies: string[];
  compareMode: boolean;
  updatedPreferences: AiShoppingPreferences;
  recommendedProducts: AiChatRecommendation[];
}

interface QueryChatbotParams {
  userMessage: string;
  products: Product[];
  reviews: ProductReview[];
  config: StoreConfig;
  preferences: AiShoppingPreferences;
  lastRecommendedIds?: string[];
}

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'but', 'by', 'can', 'could',
  'do', 'does', 'for', 'from', 'get', 'give', 'got', 'have', 'here', 'how', 'i',
  'if', 'in', 'into', 'is', 'it', 'its', 'just', 'like', 'look', 'looking', 'make',
  'me', 'more', 'most', 'my', 'need', 'needs', 'of', 'on', 'one', 'or', 'our',
  'please', 'recommend', 'search', 'see', 'show', 'some', 'something', 'suggest',
  'tell', 'than', 'that', 'the', 'their', 'them', 'there', 'these', 'they', 'this',
  'those', 'to', 'want', 'what', 'which', 'with', 'would', 'you', 'your',
]);

const DEPARTMENT_KEYWORDS: { department: Department; keywords: string[] }[] = [
  {
    department: 'Beauty',
    keywords: [
      'beauty', 'makeup', 'cosmetic', 'cosmetics', 'lipstick', 'lipsticks', 'lip', 'lips',
      'foundation', 'concealer', 'eyeshadow', 'palette', 'mascara', 'eyeliner', 'liner',
      'blush', 'luminizer', 'highlighter', 'bronzer', 'cheek', 'cheeks', 'brush', 'brushes',
      'complexion', 'serum', 'hydrating mist', 'vanity', 'shade', 'shades', 'skincare',
    ],
  },
  {
    department: 'Kids',
    keywords: [
      'kid', 'kids', 'teen', 'teens', 'child', 'children', 'baby', 'toddler', 'boy', 'boys',
      'girl', 'girls', 'youth', 'junior', 'year-old', 'year old', 'years old', 'snowsuit', 'romper',
    ],
  },
  {
    department: 'Women',
    keywords: [
      'women', 'woman', 'womens', "women's", 'female', 'lady', 'ladies', 'her', 'wife',
      'girlfriend', 'bridal', 'lehriya', 'dress', 'dresses', 'skirt', 'skirts', 'handbag',
      'handbags', 'purse', 'tote', 'trench', 'midi', 'charmeuse',
    ],
  },
  {
    department: 'Men',
    keywords: [
      'men', 'man', 'mens', "men's", 'male', 'gentleman', 'gents', 'him', 'husband',
      'boyfriend', 'menswear', 'poplin', 'overshirt', 'selvedge', 'chino', 'chinos',
    ],
  },
];

const CATEGORY_ALIASES: { category: string; keywords: string[]; deptHint?: Department }[] = [
  { category: 'Lips', keywords: ['lip', 'lips', 'lipstick', 'lipsticks', 'matte lip'], deptHint: 'Beauty' },
  { category: 'Complexion', keywords: ['complexion', 'foundation', 'concealer', 'serum foundation'], deptHint: 'Beauty' },
  { category: 'Eyes', keywords: ['eye', 'eyes', 'eyeshadow', 'palette', 'mascara', 'eyeliner', 'liner'], deptHint: 'Beauty' },
  { category: 'Cheeks', keywords: ['cheek', 'cheeks', 'blush', 'luminizer', 'highlighter'], deptHint: 'Beauty' },
  { category: 'Brushes & Tools', keywords: ['brush', 'brushes', 'tools', 'hydrating mist'], deptHint: 'Beauty' },
  { category: 'Curated Sets', keywords: ['makeup kit', 'makeup set', 'vanity', 'curated set'], deptHint: 'Beauty' },
  { category: 'Dresses', keywords: ['dress', 'dresses', 'gown', 'midi', 'party dress', 'evening dress'], deptHint: 'Women' },
  { category: 'Skirts', keywords: ['skirt', 'skirts', 'charmeuse'], deptHint: 'Women' },
  { category: 'Handbags', keywords: ['handbag', 'handbags', 'bag', 'bags', 'purse', 'shoulder bag'], deptHint: 'Women' },
  { category: 'Tops', keywords: ['top', 'tops'], deptHint: 'Women' },
  { category: 'Jeans', keywords: ['jean', 'jeans'], deptHint: 'Women' },
  { category: 'Shirts', keywords: ['shirt', 'shirts', 'tee', 't-shirt', 'poplin', 'overshirt', 'polo'] },
  { category: 'Sweaters', keywords: ['sweater', 'sweaters', 'knit', 'knits', 'knitwear', 'turtleneck', 'cardigan', 'pullover', 'v-neck'] },
  { category: 'Hoodies', keywords: ['hoodie', 'hoodies', 'sweatshirt', 'zip hoodie', 'half-zip', 'sherpa'] },
  { category: 'Jackets', keywords: ['jacket', 'jackets', 'coat', 'coats', 'overcoat', 'trench', 'puffer', 'parka', 'blazer', 'bomber', 'outerwear'] },
  { category: 'Trousers', keywords: ['trouser', 'trousers', 'pant', 'pants', 'bottoms', 'flannel trouser'] },
  { category: 'Shoes', keywords: ['shoe', 'shoes', 'sneaker', 'sneakers', 'boot', 'boots', 'footwear', 'trainer', 'trainers'] },
  { category: 'Winter Shoes', keywords: ['winter shoe', 'winter shoes', 'winter boot', 'leather boot'] },
  { category: 'Accessories', keywords: ['accessory', 'accessories', 'perfume', 'fragrance', 'extrait', 'scarf', 'beanie', 'hat'] },
  { category: 'Winter Accessories', keywords: ['winter accessories', 'scarf', 'beanie', 'gloves'] },
  { category: 'Boys Clothing', keywords: ['boy', 'boys'], deptHint: 'Kids' },
  { category: 'Girls Clothing', keywords: ['girl', 'girls'], deptHint: 'Kids' },
  { category: 'Baby Clothes', keywords: ['baby', 'toddler', 'romper', 'snowsuit'], deptHint: 'Kids' },
];

const COLOR_ALIASES: { canonical: string; aliases: string[] }[] = [
  { canonical: 'Black', aliases: ['black', 'obsidian', 'jet', 'dark'] },
  { canonical: 'Charcoal', aliases: ['charcoal', 'grey', 'gray', 'slate'] },
  { canonical: 'Ivory', aliases: ['ivory', 'white', 'cream', 'off-white'] },
  { canonical: 'Sand', aliases: ['sand', 'beige', 'tan', 'stone'] },
  { canonical: 'Camel', aliases: ['camel', 'khaki', 'caramel'] },
  { canonical: 'Navy', aliases: ['navy', 'blue', 'midnight'] },
  { canonical: 'Indigo', aliases: ['indigo', 'denim'] },
  { canonical: 'Forest', aliases: ['forest', 'dark green'] },
  { canonical: 'Emerald', aliases: ['emerald', 'green'] },
  { canonical: 'Espresso', aliases: ['espresso', 'brown', 'chocolate'] },
  { canonical: 'Cognac', aliases: ['cognac', 'rust', 'saddle'] },
  { canonical: 'Oat', aliases: ['oat', 'oatmeal'] },
  { canonical: 'Sage', aliases: ['sage', 'olive', 'mint'] },
  { canonical: 'Rosewood', aliases: ['rosewood', 'berry', 'plum'] },
  { canonical: 'Crimson', aliases: ['crimson', 'red', 'scarlet'] },
  { canonical: 'Nude Mauve', aliases: ['nude mauve', 'mauve', 'nude', 'pink', 'rose'] },
  { canonical: 'Porcelain', aliases: ['porcelain', 'fair', 'light shade'] },
  { canonical: 'Warm Honey', aliases: ['warm honey', 'honey', 'medium shade'] },
  { canonical: 'Golden Bronze', aliases: ['golden bronze', 'bronze', 'gold'] },
  { canonical: 'Champagne', aliases: ['champagne', 'shimmer', 'pearl'] },
  { canonical: 'Terracotta Rose', aliases: ['terracotta rose', 'terracotta', 'peach', 'coral'] },
];

const STYLE_KEYWORDS = [
  'party', 'evening', 'formal', 'wedding', 'festive', 'casual', 'everyday', 'office',
  'work', 'winter', 'warm', 'warmest', 'summer', 'breathable', 'comfortable', 'soft',
  'cotton', 'organic', 'silk', 'satin', 'wool', 'merino', 'cashmere', 'linen', 'leather',
  'suede', 'denim', 'sherpa', 'fleece', 'matte', 'luminous', 'mineral', 'vegan',
];

const SHOPPING_INTENT_WORDS = new Set([
  'buy', 'shop', 'shopping', 'store', 'kova', 'atelier', 'catalog', 'catalogue', 'product',
  'products', 'item', 'items', 'piece', 'pieces', 'outfit', 'outfits', 'clothes', 'clothing',
  'apparel', 'wear', 'style', 'stylist', 'fashion', 'collection', 'department', 'category',
  'price', 'prices', 'cost', 'budget', 'under', 'below', 'less', 'over', 'above', 'cheaper',
  'cheapest', 'affordable', 'expensive', 'pkr', 'rs', 'rupees', 'discount', 'sale', 'off',
  'promo', 'code', 'coupon', 'stock', 'available', 'availability', 'size', 'sizes', 'color',
  'colors', 'colour', 'shade', 'shades', 'fabric', 'material', 'trend', 'trending', 'new',
  'latest', 'arrival', 'arrivals', 'best', 'seller', 'sellers', 'rated', 'review', 'reviews',
  'shipping', 'delivery', 'free', 'track', 'tracking', 'order', 'payment', 'cod', 'cash',
  'whatsapp', 'contact', 'support', 'compare', 'comparison', 'difference', 'versus', 'vs',
  'matching', 'match', 'pair', 'gift', 'all', 'everything', 'another', 'other', 'different',
]);

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s.-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !STOPWORDS.has(tok));
}

function includesWholePhrase(haystack: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|\\b)${escaped}(\\b|$)`, 'i').test(haystack);
}

function extractBudget(raw: string): { maxBudget?: number; minBudget?: number; sortOrder?: 'asc' | 'desc' } {
  const lower = raw.toLowerCase();

  const parseAmount = (numStr: string, hasK?: string): number | undefined => {
    const cleaned = Number(numStr.replace(/,/g, ''));
    if (!Number.isFinite(cleaned) || cleaned <= 0) return undefined;
    return hasK ? cleaned * 1000 : cleaned;
  };

  let maxBudget: number | undefined;
  let minBudget: number | undefined;

  const underMatch = lower.match(
    /(?:under|below|less\s+than|max|maximum|upto|up\s+to|within|budget(?:\s+of)?)\s*(?:pkr|rs\.?)?\s*([\d,]+(?:\.\d+)?)\s*(k)?\b/i
  );
  if (underMatch) {
    maxBudget = parseAmount(underMatch[1], underMatch[2]);
  }

  const aboveMatch = lower.match(
    /(?:above|over|more\s+than|min|minimum|at\s+least)\s*(?:pkr|rs\.?)?\s*([\d,]+(?:\.\d+)?)\s*(k)?\b/i
  );
  if (aboveMatch) {
    minBudget = parseAmount(aboveMatch[1], aboveMatch[2]);
  }

  if (maxBudget === undefined && minBudget === undefined) {
    const currencyMatch = lower.match(/(?:pkr|rs\.?)\s*([\d,]+(?:\.\d+)?)\s*(k)?\b/i);
    if (currencyMatch) {
      maxBudget = parseAmount(currencyMatch[1], currencyMatch[2]);
    } else {
      const kMatch = lower.match(/\b(\d{1,3})\s*k\b/i);
      if (kMatch) {
        maxBudget = parseAmount(kMatch[1], 'k');
      }
    }
  }

  let sortOrder: 'asc' | 'desc' | undefined;
  if (/\b(cheapest|lowest|budget|affordable|inexpensive|cheaper)\b/i.test(lower)) {
    sortOrder = 'asc';
  } else if (/\b(expensive|highest|premium|luxury)\b/i.test(lower)) {
    sortOrder = 'desc';
  }

  return { maxBudget, minBudget, sortOrder };
}

function extractSize(raw: string, products: Product[]): string | undefined {
  const lower = raw.toLowerCase();
  const knownSizes = new Set<string>();
  for (const p of products) {
    for (const s of p.sizes) knownSizes.add(s);
  }

  const wordAliases: [RegExp, string][] = [
    [/\bextra\s+small\b/i, 'XS'],
    [/\bsmall\b/i, 'S'],
    [/\bmedium\b/i, 'M'],
    [/\bextra\s+large\b/i, 'XL'],
    [/\blarge\b/i, 'L'],
  ];
  for (const [pattern, size] of wordAliases) {
    if (pattern.test(lower)) return size;
  }

  const ageMatch = lower.match(/\b(\d{1,2})\s*(?:-|\s)?(?:year|yr)s?(?:\s|-)?old\b/i);
  if (ageMatch) {
    const age = Number(ageMatch[1]);
    if (age <= 2) return '2T';
    if (age <= 4) return '4Y';
    if (age <= 6) return '6Y';
    if (age <= 8) return '8Y';
    if (age <= 10) return '10Y';
    if (age <= 12) return '12Y';
    return '14Y';
  }

  const sizeTokens = raw.toUpperCase().match(/\b(XXL|XL|XS|S|M|L|2T|3T|4Y|6Y|8Y|10Y|12Y|14Y|36|37|38|39|40|41|42|43|44|45)\b/g);
  if (sizeTokens) {
    for (const tok of sizeTokens) {
      if (knownSizes.has(tok) || ['XS', 'S', 'M', 'L', 'XL', 'XXL'].includes(tok)) {
        return tok;
      }
    }
  }
  return undefined;
}

function extractColor(raw: string, products: Product[]): string | undefined {
  const lower = normalizeText(raw);
  const dynamicColors = new Set<string>();
  for (const p of products) {
    for (const c of p.colors) dynamicColors.add(c);
  }

  for (const col of dynamicColors) {
    if (includesWholePhrase(lower, col.toLowerCase())) {
      return col;
    }
  }

  for (const entry of COLOR_ALIASES) {
    for (const alias of entry.aliases) {
      if (includesWholePhrase(lower, alias)) {
        return entry.canonical;
      }
    }
  }
  return undefined;
}

function buildQuickReplies(
  products: Product[],
  prefs: AiShoppingPreferences,
  matched: Product[]
): string[] {
  const chips: string[] = [];

  if (matched.length >= 2) {
    chips.push('Compare these items');
  }

  if (!prefs.maxBudget) {
    chips.push('Filter under PKR 10,000');
  } else if (prefs.maxBudget > 6000) {
    chips.push('Show options under PKR 6,000');
  }

  if (prefs.department !== 'Beauty') {
    chips.push('Explore Beauty & Makeup');
  } else {
    chips.push('Show lipsticks & blush');
  }

  if (!prefs.color) {
    const firstColor = matched[0]?.colors[0] || 'Black';
    chips.push(`Show in ${firstColor}`);
  }

  if (chips.length < 3 && products.length > 0) {
    chips.push('Show trending pieces');
  }

  return Array.from(new Set(chips)).slice(0, 4);
}

export function queryStoreDatabaseChatbot({
  userMessage,
  products,
  reviews,
  config,
  preferences,
  lastRecommendedIds = [],
}: QueryChatbotParams): StoreChatbotResult {
  const raw = userMessage.trim();
  const normalized = normalizeText(raw);
  const tokens = tokenize(raw);

  const ratingStats = new Map<string, { sum: number; count: number }>();
  for (const r of reviews) {
    const prev = ratingStats.get(r.productId) ?? { sum: 0, count: 0 };
    ratingStats.set(r.productId, { sum: prev.sum + r.rating, count: prev.count + 1 });
  }

  // 1. Reset / Clear Preferences
  if (/^(reset|clear|start over|new search|clear filters)$/i.test(normalized) || /\b(reset chat|clear filters|all products|show everything)\b/i.test(normalized)) {
    const showcase = products
      .filter((p) => p.stock > 0 && (p.isTrending || p.isBestSeller || p.isNewArrival))
      .slice(0, 3);
    const picked = showcase.length > 0 ? showcase : products.slice(0, 3);
    return {
      reply: `I've cleared your search filters. Here are ${picked.length} popular in-stock pieces from KOVA Atelier's live catalog (${products.length} total items across Men, Women, Teens, and Beauty).`,
      followUpQuestion: 'What department, occasion, or PKR budget are you shopping for?',
      quickReplies: [
        'Show me black shirts for men.',
        'I need a party dress for women under PKR 12,000.',
        'Show me velvet lipstick or makeup.',
        'Find comfortable clothes for a 5-year-old boy.',
      ],
      compareMode: false,
      updatedPreferences: {},
      recommendedProducts: picked.map((p) => ({
        productId: p.id,
        suggestedSize: p.sizes[0] || 'M',
        suggestedColor: p.colors[0] || 'Black',
        badgeReason: `${formatDepartmentLabel(p.department)} · ${p.category} · ${formatPkr(
          getEffectivePrice(p, config.globalDiscountPercent)
        )}`,
      })),
    };
  }

  // 2. Greeting Intent
  if (/^(hi|hello|hey|salam|assalam|good morning|good evening|help|start)$/i.test(normalized)) {
    const deptCounts = {
      Men: products.filter((p) => p.department === 'Men').length,
      Women: products.filter((p) => p.department === 'Women').length,
      Kids: products.filter((p) => p.department === 'Kids').length,
      Beauty: products.filter((p) => p.department === 'Beauty').length,
    };
    return {
      reply: `Welcome to KOVA Atelier. I search directly across our live catalog of ${products.length} products—Men (${deptCounts.Men}), Women (${deptCounts.Women}), Teens (${deptCounts.Kids}), and Beauty & Makeup (${deptCounts.Beauty})—with ${config.globalDiscountPercent}% off storewide.`,
      followUpQuestion: 'Tell me what piece, color, size, or PKR budget you are looking for.',
      quickReplies: [
        'Show me black shirts for men.',
        'I need a party dress for women under PKR 12,000.',
        'Show me Beauty & Makeup',
        'What is the promo code?',
      ],
      compareMode: false,
      updatedPreferences: preferences,
      recommendedProducts: [],
    };
  }

  // 3. Parse Search Facets
  const isCompareIntent = /\b(compare|comparison|side by side|difference|versus|vs)\b/i.test(normalized);

  let detectedDept: Department | undefined;
  for (const entry of DEPARTMENT_KEYWORDS) {
    if (entry.keywords.some((kw) => includesWholePhrase(normalized, kw))) {
      detectedDept = entry.department;
      break;
    }
  }

  let detectedCategory: string | undefined;
  let categoryDeptHint: Department | undefined;
  for (const entry of CATEGORY_ALIASES) {
    if (entry.keywords.some((kw) => includesWholePhrase(normalized, kw))) {
      detectedCategory = entry.category;
      categoryDeptHint = entry.deptHint;
      break;
    }
  }
  if (!detectedDept && categoryDeptHint) {
    detectedDept = categoryDeptHint;
  }

  const { maxBudget, minBudget, sortOrder } = extractBudget(raw);
  const detectedColor = extractColor(raw, products);
  const detectedSize = extractSize(raw, products);
  const detectedStyles = STYLE_KEYWORDS.filter((kw) => includesWholePhrase(normalized, kw));

  const wantsTrending = /\b(trend|trending|popular|hot)\b/i.test(normalized);
  const wantsBestSeller = /\b(best\s*seller|bestseller|top\s*rated|favorite|favourite)\b/i.test(normalized);
  const wantsNewArrival = /\b(new|latest|arrival|arrivals|fresh|season)\b/i.test(normalized);

  const isStoreInfoQuery =
    /\b(promo|promo\s*code|coupon|discount|shipping|delivery|free\s*shipping|track|tracking|order|whatsapp|contact|payment|cod|cash on delivery|return|exchange|size guide|department|departments)\b/i.test(
      normalized
    );

  // Check if message contains ANY catalog token or shopping intent
  const catalogVocabulary = new Set<string>();
  for (const p of products) {
    for (const t of tokenize(`${p.name} ${p.category} ${p.department} ${p.fabric} ${p.description} ${p.sku} ${p.colors.join(' ')}`)) {
      catalogVocabulary.add(t);
    }
  }
  const matchedCatalogTokens = tokens.filter((t) => catalogVocabulary.has(t));
  const hasAnyFacet =
    Boolean(detectedDept) ||
    Boolean(detectedCategory) ||
    Boolean(detectedColor) ||
    Boolean(detectedSize) ||
    maxBudget !== undefined ||
    minBudget !== undefined ||
    sortOrder !== undefined ||
    detectedStyles.length > 0 ||
    wantsTrending ||
    wantsBestSeller ||
    wantsNewArrival ||
    isCompareIntent ||
    isStoreInfoQuery ||
    matchedCatalogTokens.length > 0 ||
    tokens.some((t) => SHOPPING_INTENT_WORDS.has(t));

  // 4. Strict Website-Database Boundary Guardrail
  if (!hasAnyFacet) {
    return {
      reply:
        'I work strictly within the KOVA Atelier website database, so I can only help you search our live products, check PKR prices, sizes, shades, stock, promo codes, and shipping details across Men, Women, Teens, and Beauty & Makeup.',
      followUpQuestion: 'Would you like to search for a specific item or browse by budget?',
      quickReplies: [
        'Show trending pieces',
        'I need a party dress for women under PKR 12,000.',
        'Show me Beauty & Makeup',
        'Free shipping & promo code',
      ],
      compareMode: false,
      updatedPreferences: preferences,
      recommendedProducts: [],
    };
  }

  // 5. Handle Direct Store Policy / Catalog Summary Questions (when not requesting specific products)
  const hasProductFacet =
    Boolean(detectedDept) ||
    Boolean(detectedCategory) ||
    Boolean(detectedColor) ||
    Boolean(detectedSize) ||
    maxBudget !== undefined ||
    minBudget !== undefined ||
    matchedCatalogTokens.length > 0 ||
    wantsTrending ||
    wantsBestSeller ||
    wantsNewArrival;

  if (isStoreInfoQuery && !hasProductFacet && !isCompareIntent) {
    const infoLines: string[] = [];
    if (/\b(promo|code|coupon|discount|sale|off)\b/i.test(normalized)) {
      infoLines.push(
        `Every piece currently has ${config.globalDiscountPercent}% off, and you can apply promo code ${config.promoCode} at checkout for an extra ${config.promoCodePercent}% savings.`
      );
    }
    if (/\b(shipping|delivery|free|cod|cash|payment|track|order)\b/i.test(normalized)) {
      infoLines.push(
        `Orders over ${formatPkr(config.freeShippingThreshold)} qualify for free shipping; standard shipping below that is ${formatPkr(config.shippingFee)}. We accept Card, Cash on Delivery, and Bank Transfer, and you can track any order from the Order Tracking dialog.`
      );
    }
    if (/\b(whatsapp|contact|support)\b/i.test(normalized)) {
      infoLines.push(
        `You can reach KOVA Atelier concierge directly on WhatsApp at ${config.whatsappNumber} or via the Contact Us page.`
      );
    }
    if (/\b(department|departments|size guide|catalog)\b/i.test(normalized) || infoLines.length === 0) {
      infoLines.push(
        `Our live store catalog carries ${products.length} pieces across Men, Women, Teens, and Beauty & Makeup in sizes XS–XXL (plus teen sizes 2T–14Y and curated beauty editions).`
      );
    }

    return {
      reply: infoLines.join(' '),
      quickReplies: [
        'Show trending pieces',
        'Filter under PKR 10,000',
        'Show me Beauty & Makeup',
        'Show me black shirts for men.',
      ],
      compareMode: false,
      updatedPreferences: preferences,
      recommendedProducts: [],
    };
  }

  // 6. Merge Preferences (carry over relevant filters unless explicitly switched)
  const switchedDept = detectedDept && preferences.department && detectedDept !== preferences.department;
  const nextPrefs: AiShoppingPreferences = {
    department: detectedDept || (isCompareIntent ? preferences.department : preferences.department),
    category: detectedCategory || (switchedDept ? undefined : preferences.category),
    color: detectedColor || preferences.color,
    size: detectedSize || preferences.size,
    maxBudget: maxBudget ?? preferences.maxBudget,
    style: detectedStyles[0] || (switchedDept ? undefined : preferences.style),
  };

  // If user asks solely to compare previously recommended items without new search criteria
  if (isCompareIntent && !hasProductFacet && lastRecommendedIds.length > 0) {
    const compareItems = lastRecommendedIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p))
      .slice(0, 4);

    if (compareItems.length > 0) {
      return {
        reply: `Here is a side-by-side comparison of ${compareItems.length} pieces from the KOVA catalog—prices, stock levels, and ratings are shown below.`,
        quickReplies: buildQuickReplies(products, nextPrefs, compareItems),
        compareMode: true,
        updatedPreferences: nextPrefs,
        recommendedProducts: compareItems.map((p) => ({
          productId: p.id,
          suggestedSize:
            nextPrefs.size && p.sizes.includes(nextPrefs.size) ? nextPrefs.size : p.sizes[0] || 'M',
          suggestedColor:
            nextPrefs.color && p.colors.includes(nextPrefs.color)
              ? nextPrefs.color
              : p.colors[0] || 'Black',
          badgeReason: `${formatPkr(getEffectivePrice(p, config.globalDiscountPercent))} · ${
            p.stock
          } in stock`,
        })),
      };
    }
  }

  // 7. Score & Rank Live Catalog Products
  const savedDept: Department | undefined =
    preferences.department === 'Men' ||
    preferences.department === 'Women' ||
    preferences.department === 'Kids' ||
    preferences.department === 'Beauty'
      ? preferences.department
      : undefined;
  const activeDeptFilter: Department | undefined =
    detectedDept ?? (matchedCatalogTokens.length > 0 && !switchedDept ? undefined : savedDept);
  const activeCatFilter = detectedCategory ?? (switchedDept || matchedCatalogTokens.length > 0 ? undefined : preferences.category);
  const activeBudgetCap = maxBudget ?? preferences.maxBudget;
  const activeColorFilter = detectedColor ?? preferences.color;
  const activeSizeFilter = detectedSize ?? preferences.size;

  const scoreProduct = (p: Product, ignoreBudget = false, ignoreColor = false): number => {
    const salePrice = getEffectivePrice(p, config.globalDiscountPercent);

    if (activeDeptFilter && p.department !== activeDeptFilter) return -1;
    if (!ignoreBudget && activeBudgetCap !== undefined && salePrice > activeBudgetCap) return -1;
    if (!ignoreBudget && minBudget !== undefined && salePrice < minBudget) return -1;

    let score = 0;

    // Stock priority
    if (p.stock > 0) score += 20;
    else score -= 40;

    // Category match
    if (activeCatFilter) {
      if (p.category.toLowerCase() === activeCatFilter.toLowerCase()) {
        score += 45;
      } else if (
        activeCatFilter === 'Boys Clothing' &&
        p.department === 'Kids' &&
        /boy|denim|linen|pullover|hoodie|jacket|sneaker/i.test(p.name + p.description)
      ) {
        score += 30;
      } else if (
        activeCatFilter === 'Girls Clothing' &&
        p.department === 'Kids' &&
        /girl|sherpa|teddy|turtleneck|coat|fleece/i.test(p.name + p.description)
      ) {
        score += 30;
      } else if (
        activeCatFilter === 'Shirts' &&
        ['Shirts', 'Tops'].includes(p.category)
      ) {
        score += 20;
      } else if (
        activeCatFilter === 'Jackets' &&
        p.category === 'Jackets'
      ) {
        score += 45;
      } else if (
        activeCatFilter === 'Sweaters' &&
        ['Sweaters', 'Hoodies'].includes(p.category)
      ) {
        score += 22;
      } else if (
        activeCatFilter === 'Shoes' &&
        ['Shoes', 'Winter Shoes'].includes(p.category)
      ) {
        score += 40;
      }
    }

    // Exact SKU or full name match
    if (p.sku && normalized.includes(p.sku.toLowerCase())) {
      score += 120;
    }

    // Color / Shade match
    if (!ignoreColor && activeColorFilter) {
      const hasColor = p.colors.some((c) => c.toLowerCase() === activeColorFilter.toLowerCase());
      if (hasColor) {
        score += 36;
      } else if (detectedColor) {
        // If user explicitly requested a color in this turn, penalize non-matching colors
        score -= 22;
      }
    }

    // Size match
    if (activeSizeFilter) {
      if (p.sizes.some((s) => s.toLowerCase() === activeSizeFilter.toLowerCase())) {
        score += 18;
      } else if (detectedSize) {
        score -= 8;
      }
    }

    // Direct token matches in product fields
    const searchable = normalizeText(
      `${p.name} ${p.category} ${formatDepartmentLabel(p.department)} ${p.fabric} ${p.description} ${p.colors.join(' ')}`
    );
    let tokenHits = 0;
    for (const tok of tokens) {
      if (searchable.includes(tok)) {
        tokenHits += 1;
        score += p.name.toLowerCase().includes(tok) ? 18 : 10;
      }
    }

    // Style & occasion keyword boosts
    for (const st of detectedStyles) {
      if (searchable.includes(st)) score += 16;
    }

    // Store merchandising mode & flags
    if (wantsTrending || config.aiRecommendationMode === 'trending-first') {
      if (p.isTrending) score += 18;
      if (p.isBestSeller) score += 10;
    }
    if (wantsBestSeller && p.isBestSeller) score += 20;
    if (wantsNewArrival || config.aiRecommendationMode === 'new-arrivals') {
      if (p.isNewArrival) score += 18;
    }
    if (config.aiRecommendationMode === 'budget-first') {
      score += Math.max(0, 15 - Math.floor(salePrice / 2000));
    }

    // Rating signal
    const stat = ratingStats.get(p.id);
    if (stat && stat.count > 0) {
      score += (stat.sum / stat.count) * 2;
    }

    // Require some signal when user entered meaningful product tokens without broad flags
    if (
      !activeDeptFilter &&
      !activeCatFilter &&
      !activeColorFilter &&
      activeBudgetCap === undefined &&
      !wantsTrending &&
      !wantsBestSeller &&
      !wantsNewArrival &&
      tokenHits === 0
    ) {
      return -1;
    }

    return score;
  };

  let scored = products
    .map((p) => ({ product: p, score: scoreProduct(p, false, false), price: getEffectivePrice(p, config.globalDiscountPercent) }))
    .filter((entry) => entry.score > 0);

  let relaxedNote = '';

  // Fallback 1: relax color if exact combo had 0 results
  if (scored.length === 0 && activeColorFilter) {
    scored = products
      .map((p) => ({ product: p, score: scoreProduct(p, false, true), price: getEffectivePrice(p, config.globalDiscountPercent) }))
      .filter((entry) => entry.score > 0);
    if (scored.length > 0) {
      relaxedNote = `No exact match in ${activeColorFilter} was found under those filters, so here are the closest in-stock alternatives in other colors/shades.`;
    }
  }

  // Fallback 2: relax budget slightly to show nearest options
  if (scored.length === 0 && activeBudgetCap !== undefined) {
    const budgetRelaxed = products
      .map((p) => ({ product: p, score: scoreProduct(p, true, false), price: getEffectivePrice(p, config.globalDiscountPercent) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => a.price - b.price);
    if (budgetRelaxed.length > 0) {
      scored = budgetRelaxed;
      relaxedNote = `No in-stock items matched under ${formatPkr(activeBudgetCap)}, so here are the closest priced options in the store starting at ${formatPkr(budgetRelaxed[0].price)}.`;
    }
  }

  // Fallback 3: broad department/catalog match if category was too narrow
  if (scored.length === 0 && activeDeptFilter) {
    scored = products
      .filter((p) => p.department === activeDeptFilter && p.stock > 0)
      .map((p) => ({ product: p, score: 10, price: getEffectivePrice(p, config.globalDiscountPercent) }));
    if (scored.length > 0) {
      relaxedNote = `Here are top in-stock picks from our ${formatDepartmentLabel(activeDeptFilter)} collection matching closest to your request.`;
    }
  }

  // Sort results
  scored.sort((a, b) => {
    if (sortOrder === 'asc') return a.price - b.price || b.score - a.score;
    if (sortOrder === 'desc') return b.price - a.price || b.score - a.score;
    if (config.aiRecommendationMode === 'budget-first' && Math.abs(b.score - a.score) < 8) {
      return a.price - b.price;
    }
    return b.score - a.score || a.price - b.price;
  });

  // Deduplicate by imageUrl when possible so cards look distinct
  const picked: Product[] = [];
  const seenImages = new Set<string>();
  for (const entry of scored) {
    if (picked.length >= 4) break;
    if (!seenImages.has(entry.product.imageUrl)) {
      seenImages.add(entry.product.imageUrl);
      picked.push(entry.product);
    }
  }
  if (picked.length === 0 && scored.length > 0) {
    picked.push(scored[0].product);
  }

  if (picked.length === 0) {
    return {
      reply:
        'I searched the entire KOVA Atelier database and found no matching items for that combination. Try broadening your category, color, or PKR budget—or reset filters to browse all departments.',
      quickReplies: [
        'Reset filters',
        'Show trending pieces',
        'Browse Beauty & Makeup',
        'Filter under PKR 15,000',
      ],
      compareMode: false,
      updatedPreferences: nextPrefs,
      recommendedProducts: [],
    };
  }

  const recommendations: AiChatRecommendation[] = picked.map((p) => {
    const salePrice = getEffectivePrice(p, config.globalDiscountPercent);
    const discountPct = getEffectiveDiscountPercent(p, config.globalDiscountPercent);
    const chosenSize =
      activeSizeFilter && p.sizes.includes(activeSizeFilter)
        ? activeSizeFilter
        : p.sizes[1] || p.sizes[0] || 'M';
    const chosenColor =
      activeColorFilter &&
      p.colors.find((c) => c.toLowerCase() === activeColorFilter.toLowerCase()) ||
      p.colors[0] ||
      'Black';

    const notes: string[] = [
      `${formatPkr(salePrice)}${discountPct > 0 ? ` (${discountPct}% off)` : ''}`,
      p.fabric || p.category,
    ];
    if (p.stock <= 18 && p.stock > 0) {
      notes.push(`Only ${p.stock} left`);
    } else if (p.isTrending) {
      notes.push('Trending now');
    } else if (p.isNewArrival) {
      notes.push('New arrival');
    }

    return {
      productId: p.id,
      suggestedSize: chosenSize,
      suggestedColor: chosenColor,
      badgeReason: notes.join(' · '),
    };
  });

  // Build crisp grounded reply
  const summaryParts: string[] = [];
  if (nextPrefs.department) summaryParts.push(formatDepartmentLabel(nextPrefs.department as Department));
  if (nextPrefs.category) summaryParts.push(nextPrefs.category);
  if (nextPrefs.color) summaryParts.push(nextPrefs.color);
  if (nextPrefs.maxBudget && !relaxedNote) summaryParts.push(`under ${formatPkr(nextPrefs.maxBudget)}`);

  const headerReply = relaxedNote
    ? relaxedNote
    : `Found ${picked.length} matching in-stock ${
        picked.length === 1 ? 'piece' : 'pieces'
      } in KOVA Atelier's catalog${
        summaryParts.length > 0 ? ` (${summaryParts.join(' · ')})` : ''
      }. You can preview details, switch sizes/shades, or add straight to your bag below.`;

  return {
    reply: headerReply,
    followUpQuestion:
      picked.length >= 2 && !isCompareIntent
        ? 'Would you like to narrow by price, shade/color, or compare these side-by-side?'
        : undefined,
    quickReplies: buildQuickReplies(products, nextPrefs, picked),
    compareMode: isCompareIntent,
    updatedPreferences: nextPrefs,
    recommendedProducts: recommendations,
  };
}

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  Maximize2,
  Minimize2,
  RotateCcw,
  Scale,
  Send,
  ShoppingBag,
  Sparkles,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import {
  formatDepartmentLabel,
  formatPkr,
  getEffectiveDiscountPercent,
  getEffectivePrice,
} from '../data/catalog';
import {
  AiChatMessage,
  AiChatRecommendation,
  AiShoppingPreferences,
  Product,
} from '../types/store';
import { queryStoreDatabaseChatbot } from '../utils/storeChatbot';
import { ResilientImage } from './ResilientImage';

interface AiShoppingAssistantPanelProps {
  onClose: () => void;
  onInspectProduct: (product: Product) => void;
  onOpenCartAfterAdd?: () => void;
  onBuyNow?: (product: Product, size: string, color: string) => void;
}

const STARTER_PROMPTS = [
  'I need a party dress for women under PKR 12,000.',
  'Show me black shirts for men.',
  'Show me velvet lipstick or makeup.',
  'Find comfortable clothes for a 5-year-old boy.',
  'Show me the latest fashion trends.',
];

interface ChatProductCardProps {
  rec: AiChatRecommendation;
  product: Product;
  globalDiscountPercent: number;
  avgRating: number | null;
  onViewProduct: (product: Product) => void;
  onAddProduct: (product: Product, size: string, color: string, price: number) => void;
  onBuyProduct?: (product: Product, size: string, color: string, price: number) => void;
}

function ChatProductCard({
  rec,
  product,
  globalDiscountPercent,
  avgRating,
  onViewProduct,
  onAddProduct,
  onBuyProduct,
}: ChatProductCardProps) {
  const [size, setSize] = useState(
    product.sizes.includes(rec.suggestedSize) ? rec.suggestedSize : product.sizes[0] || 'M'
  );
  const [color, setColor] = useState(
    product.colors.includes(rec.suggestedColor) ? rec.suggestedColor : product.colors[0] || 'Black'
  );
  const [justAdded, setJustAdded] = useState(false);

  const salePrice = getEffectivePrice(product, globalDiscountPercent);
  const discountPct = getEffectiveDiscountPercent(product, globalDiscountPercent);
  const coverImage = product.galleryUrls[0] || product.imageUrl;

  const handleAdd = () => {
    onAddProduct(product, size, color, salePrice);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  return (
    <div className="bg-white border border-[#E5E4E0] rounded-lg overflow-hidden flex flex-col">
      <div className="grid grid-cols-12 gap-3 p-3">
        <button
          type="button"
          onClick={() => onViewProduct(product)}
          className="col-span-4 aspect-[4/3] rounded-md overflow-hidden bg-[#F3F2EF] border border-[#E5E4E0] cursor-pointer block"
          aria-label={`View ${product.name}`}
        >
          <ResilientImage
            src={coverImage}
            alt={product.name}
            fallbackTitle={product.name}
            sizes="120px"
            className="w-full h-full object-cover"
          />
        </button>

        <div className="col-span-8 min-w-0 flex flex-col justify-between gap-1.5">
          <div>
            <div className="flex items-center justify-between gap-2 text-[10px] text-[#63625E] uppercase tracking-wider">
              <span className="truncate">
                {formatDepartmentLabel(product.department)} · {product.category}
              </span>
              {avgRating !== null && (
                <span className="inline-flex items-center gap-0.5 text-[#141413] font-semibold tabular-nums shrink-0">
                  <Star className="w-3 h-3 fill-[#141413]" aria-hidden="true" />
                  <span>{avgRating.toFixed(1)}</span>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onViewProduct(product)}
              className="text-left w-full cursor-pointer"
            >
              <p className="text-xs font-semibold text-[#141413] hover:text-[#1B4332] line-clamp-1 mt-0.5">
                {product.name}
              </p>
            </button>

            <div className="flex flex-wrap items-baseline gap-2 mt-0.5 tabular-nums">
              <span className="text-xs font-bold text-[#141413]">{formatPkr(salePrice)}</span>
              {discountPct > 0 && (
                <>
                  <span className="text-[11px] text-[#63625E] line-through">
                    {formatPkr(product.price)}
                  </span>
                  <span className="text-[10px] font-semibold text-[#1B4332]">
                    -{discountPct}%
                  </span>
                </>
              )}
              <span className="text-[10px] text-[#63625E]">
                · {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-[#63625E] line-clamp-2 leading-snug">
            {rec.badgeReason}
          </p>
        </div>
      </div>

      <div className="px-3 pb-3 pt-2 border-t border-[#F3F2EF] flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
          <select
            value={size}
            onChange={(e) => setSize(e.target.value)}
            aria-label={
              product.department === 'Beauty'
                ? `Select edition for ${product.name}`
                : `Select size for ${product.name}`
            }
            className="h-8 px-2 rounded border border-[#E5E4E0] bg-white text-[11px] font-medium text-[#141413] max-w-full min-w-0"
          >
            {product.sizes.map((sz) => (
              <option key={sz} value={sz}>
                {product.department === 'Beauty' ? sz : `Size ${sz}`}
              </option>
            ))}
          </select>

          <select
            value={color}
            onChange={(e) => setColor(e.target.value)}
            aria-label={
              product.department === 'Beauty'
                ? `Select shade for ${product.name}`
                : `Select color for ${product.name}`
            }
            className="h-8 px-2 rounded border border-[#E5E4E0] bg-white text-[11px] font-medium text-[#141413] max-w-[120px] min-w-0"
          >
            {product.colors.map((cl) => (
              <option key={cl} value={cl}>
                {cl}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onViewProduct(product)}
            className="h-8 px-2 rounded border border-[#E5E4E0] hover:border-[#141413] bg-white text-[11px] font-semibold text-[#141413] inline-flex items-center gap-1 cursor-pointer"
          >
            <Eye className="w-3 h-3" aria-hidden="true" />
            <span>View</span>
          </button>

          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={handleAdd}
            className="h-8 px-2.5 rounded border border-[#141413] bg-white hover:bg-[#F3F2EF] disabled:opacity-40 text-[#141413] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-3 h-3" aria-hidden="true" />
            <span>{justAdded ? 'Added' : 'Add'}</span>
          </button>

          {onBuyProduct && (
            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={() => onBuyProduct(product, size, color, salePrice)}
              className="h-8 px-2.5 rounded bg-[#1B4332] hover:bg-[#143326] disabled:opacity-40 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Zap className="w-3 h-3" aria-hidden="true" />
              <span>Buy</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function AiShoppingAssistantPanel({
  onClose,
  onInspectProduct,
  onOpenCartAfterAdd,
  onBuyNow,
}: AiShoppingAssistantPanelProps) {
  const { config, activeProducts, reviews, addToCart, logAiEvent } = useStore();

  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<AiShoppingPreferences>({});
  const [lastQuery, setLastQuery] = useState('');
  const [messages, setMessages] = useState<AiChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: config.aiWelcomeMessage,
      quickReplies: STARTER_PROMPTS.slice(0, 4),
      createdAtMs: Date.now(),
    },
  ]);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [{ ...prev[0], text: config.aiWelcomeMessage }];
      }
      return prev;
    });
  }, [config.aiWelcomeMessage]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, loading]);

  const productMap = useMemo(
    () => new Map(activeProducts.map((p) => [p.id, p])),
    [activeProducts]
  );

  const ratingStats = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    for (const r of reviews) {
      const curr = map.get(r.productId) ?? { sum: 0, count: 0 };
      map.set(r.productId, { sum: curr.sum + r.rating, count: curr.count + 1 });
    }
    return map;
  }, [reviews]);

  const sendMessage = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || loading) return;

    const userMsg: AiChatMessage = {
      id: `usr-${Date.now().toString(36)}`,
      role: 'user',
      text: clean,
      createdAtMs: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLastQuery(clean);
    setErrorMsg(null);
    setLoading(true);

    logAiEvent('search', clean);

    try {
      await new Promise((resolve) => window.setTimeout(resolve, 120));

      const lastRecIds =
        [...messages]
          .reverse()
          .find((m) => m.role === 'assistant' && m.recommendations && m.recommendations.length > 0)
          ?.recommendations?.map((r) => r.productId) ?? [];

      const data = queryStoreDatabaseChatbot({
        userMessage: clean,
        products: activeProducts,
        reviews,
        config,
        preferences,
        lastRecommendedIds: lastRecIds,
      });

      setPreferences(data.updatedPreferences);

      const assistantMsg: AiChatMessage = {
        id: `ast-${Date.now().toString(36)}`,
        role: 'assistant',
        text: data.reply,
        followUpQuestion: data.followUpQuestion,
        quickReplies: data.quickReplies,
        compareMode: data.compareMode,
        recommendations: data.recommendedProducts,
        createdAtMs: Date.now(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to search the website catalog right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleResetChat = () => {
    setPreferences({});
    setErrorMsg(null);
    setLastQuery('');
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: config.aiWelcomeMessage,
        quickReplies: STARTER_PROMPTS.slice(0, 4),
        createdAtMs: Date.now(),
      },
    ]);
  };

  const handleViewProduct = (product: Product) => {
    logAiEvent('product_click', lastQuery || product.name, product, 0);
    onInspectProduct(product);
  };

  const handleAddProduct = (
    product: Product,
    size: string,
    color: string,
    salePrice: number
  ) => {
    addToCart(product, size, color);
    logAiEvent('add_to_cart', lastQuery || product.name, product, salePrice);
  };

  const handleBuyProduct = (
    product: Product,
    size: string,
    color: string,
    salePrice: number
  ) => {
    logAiEvent('add_to_cart', lastQuery || product.name, product, salePrice);
    onClose();
    if (onBuyNow) {
      onBuyNow(product, size, color);
    } else {
      addToCart(product, size, color);
      onOpenCartAfterAdd?.();
    }
  };

  const activePrefEntries = Object.entries(preferences).filter(
    ([, val]) => val !== undefined && val !== null && String(val).trim() !== ''
  );

  return (
    <div
      role="dialog"
      aria-label="KOVA AI Shopping Assistant"
      className={`fixed bottom-20 left-3 right-3 h-[min(calc(100dvh-6.5rem),580px)] sm:static ${
        expanded
          ? 'sm:w-[min(calc(100vw-2.5rem),720px)] sm:h-[min(calc(100dvh-6.5rem),680px)]'
          : 'sm:w-[min(calc(100vw-2.5rem),460px)] sm:h-[min(calc(100dvh-6.5rem),610px)]'
      } bg-[#FAFAFA] border border-[#E5E4E0] rounded-lg shadow-2xl flex flex-col overflow-hidden transition-all`}
    >
      {/* Assistant Header */}
      <div className="bg-[#141413] text-white px-4 py-3.5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-md bg-[#1B4332] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-[#D8F3DC]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">KOVA AI Stylist</p>
            <p className="text-[11px] text-[#C9C7C0] truncate">
              Website Catalog Assistant · Men, Women, Teens &amp; Beauty
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleResetChat}
            title="Start new conversation"
            aria-label="Reset AI shopping chat"
            className="w-8 h-8 rounded flex items-center justify-center text-[#C9C7C0] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            title={expanded ? 'Compact view' : 'Expand chat window'}
            aria-label={expanded ? 'Compact chat window' : 'Expand chat window'}
            className="hidden sm:flex w-8 h-8 rounded items-center justify-center text-[#C9C7C0] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            {expanded ? (
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Shopping Assistant"
            className="w-8 h-8 rounded flex items-center justify-center text-[#C9C7C0] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Session Preference Memory Bar */}
      {activePrefEntries.length > 0 && (
        <div className="bg-white border-b border-[#E5E4E0] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[#63625E]">
            <span className="font-semibold text-[#141413]">Remembered:</span>
            {activePrefEntries.map(([key, val]) => (
              <span
                key={key}
                className="px-2 py-0.5 rounded bg-[#F3F2EF] border border-[#E5E4E0] text-[#141413]"
              >
                {key === 'maxBudget' ? `Under PKR ${Number(val).toLocaleString('en-US')}` : String(val)}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPreferences({})}
            className="text-[#1B4332] font-semibold hover:underline cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      {/* Chat Message Stream */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto p-4 space-y-4"
      >
        {messages.map((msg, msgIdx) => {
          const isUser = msg.role === 'user';
          const matchedProducts = (msg.recommendations ?? [])
            .map((rec) => {
              const p = productMap.get(rec.productId);
              return p ? { rec, product: p } : null;
            })
            .filter((x): x is { rec: AiChatRecommendation; product: Product } => x !== null);

          const isLatestAssistant = !isUser && msgIdx === messages.length - 1;

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-2`}
            >
              <div
                className={`max-w-[90%] rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                  isUser
                    ? 'bg-[#1B4332] text-white'
                    : 'bg-white border border-[#E5E4E0] text-[#141413]'
                }`}
              >
                <p>{msg.text}</p>
                {msg.followUpQuestion && (
                  <p className="mt-2 pt-2 border-t border-[#E5E4E0] font-medium text-[#1B4332]">
                    {msg.followUpQuestion}
                  </p>
                )}
              </div>

              {/* Grounded Product Cards */}
              {matchedProducts.length > 0 && (
                <div className="w-full space-y-2.5">
                  {matchedProducts.map(({ rec, product }) => {
                    const stat = ratingStats.get(product.id);
                    const avgRating = stat ? stat.sum / stat.count : null;
                    return (
                      <ChatProductCard
                        key={`${msg.id}-${product.id}`}
                        rec={rec}
                        product={product}
                        globalDiscountPercent={config.globalDiscountPercent}
                        avgRating={avgRating}
                        onViewProduct={handleViewProduct}
                        onAddProduct={handleAddProduct}
                        onBuyProduct={handleBuyProduct}
                      />
                    );
                  })}

                  {/* Side-by-Side Comparison Matrix */}
                  {(msg.compareMode || matchedProducts.length >= 2) && (
                    <div className="bg-white border border-[#E5E4E0] rounded-lg p-3 overflow-x-auto">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <p className="text-[11px] font-semibold text-[#141413] inline-flex items-center gap-1.5">
                          <Scale className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                          <span>Quick Comparison</span>
                        </p>
                        {onOpenCartAfterAdd && (
                          <button
                            type="button"
                            onClick={onOpenCartAfterAdd}
                            className="text-[11px] font-semibold text-[#1B4332] hover:underline cursor-pointer"
                          >
                            View Bag
                          </button>
                        )}
                      </div>
                      <table className="w-full text-left text-[11px] tabular-nums">
                        <thead>
                          <tr className="border-b border-[#E5E4E0] text-[#63625E]">
                            <th className="py-1 pr-2">Piece</th>
                            <th className="py-1 pr-2">Price</th>
                            <th className="py-1 pr-2">Rating</th>
                            <th className="py-1">Stock</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F3F2EF]">
                          {matchedProducts.map(({ product }) => {
                            const price = getEffectivePrice(
                              product,
                              config.globalDiscountPercent
                            );
                            const stat = ratingStats.get(product.id);
                            return (
                              <tr key={`cmp-${msg.id}-${product.id}`}>
                                <td className="py-1.5 pr-2 font-medium text-[#141413] max-w-[140px] truncate">
                                  {product.name}
                                </td>
                                <td className="py-1.5 pr-2 font-semibold text-[#1B4332]">
                                  {formatPkr(price)}
                                </td>
                                <td className="py-1.5 pr-2 text-[#63625E]">
                                  {stat ? `${(stat.sum / stat.count).toFixed(1)}/5` : 'New'}
                                </td>
                                <td className="py-1.5 text-[#63625E]">
                                  {product.stock > 0 ? `${product.stock}` : 'Out'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Quick Reply Chips on Latest Assistant Message */}
              {isLatestAssistant && msg.quickReplies && msg.quickReplies.length > 0 && !loading && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {msg.quickReplies.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void sendMessage(chip)}
                      className="text-left text-[11px] font-medium px-2.5 py-1.5 rounded-md border border-[#E5E4E0] bg-white hover:border-[#1B4332] hover:text-[#1B4332] text-[#141413] transition-colors cursor-pointer"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex items-start">
            <div className="bg-white border border-[#E5E4E0] rounded-lg px-3.5 py-2.5 text-xs text-[#63625E] inline-flex items-center gap-2">
              <span>Searching KOVA catalog &amp; tailoring matches...</span>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="bg-[#FAF3ED] border border-[#9E2A2B]/30 rounded-md p-3 text-xs text-[#9E2A2B] space-y-2">
            <p className="break-words">{errorMsg}</p>
            {lastQuery && (
              <button
                type="button"
                onClick={() => void sendMessage(lastQuery)}
                className="font-semibold underline cursor-pointer"
              >
                Retry Last Request
              </button>
            )}
          </div>
        )}
      </div>

      {/* Input Composer */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border-t border-[#E5E4E0] p-2.5 sm:p-3 flex items-center gap-2 shrink-0 min-w-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask e.g. 'black shirts for men'..."
          aria-label="Ask AI Shopping Assistant"
          className="flex-1 min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs text-[#141413] focus:outline-none focus:border-[#1B4332]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message to AI Shopping Assistant"
          className="h-10 px-3.5 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-40 text-white inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}

import { useEffect } from 'react';
import { Scale, ShoppingBag, Star, Trash2, X, Zap } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import {
  formatDepartmentLabel,
  formatPkr,
  getEffectiveDiscountPercent,
  getEffectivePrice,
} from '../data/catalog';
import { Product } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface CompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInspectProduct: (product: Product) => void;
  onBuyNow: (product: Product, size: string, color: string) => void;
}

export function CompareModal({
  isOpen,
  onClose,
  onInspectProduct,
  onBuyNow,
}: CompareModalProps) {
  const {
    config,
    activeProducts,
    compareIds,
    reviews,
    toggleCompare,
    clearCompare,
    addToCart,
  } = useStore();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const comparedProducts = compareIds
    .map((id) => activeProducts.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  const lowestSalePrice =
    comparedProducts.length > 0
      ? Math.min(
          ...comparedProducts.map((p) => getEffectivePrice(p, config.globalDiscountPercent))
        )
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Compare products and prices"
    >
      <div className="bg-white border border-[#E5E4E0] rounded-lg max-w-5xl w-full max-h-[90dvh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-[#E5E4E0] px-4 sm:px-5 py-3.5 sm:py-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <Scale className="w-4 h-4 text-[#1B4332] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#141413]">
                Price &amp; Product Comparison ({comparedProducts.length}/4)
              </h2>
              <p className="text-xs text-[#63625E]">
                Compare PKR pricing, savings, fabrics, sizes, and live stock side-by-side
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {comparedProducts.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearCompare();
                  onClose();
                }}
                className="h-9 px-3 rounded-md border border-[#E5E4E0] text-xs font-medium text-[#63625E] hover:text-[#141413] whitespace-nowrap cursor-pointer"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison modal"
              className="w-9 h-9 rounded-md border border-[#E5E4E0] flex items-center justify-center text-[#141413] hover:bg-[#F3F2EF] shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6">
          {comparedProducts.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-semibold text-[#141413]">No products selected to compare</p>
              <p className="text-xs text-[#63625E]">
                Tap the Compare icon on up to 4 items in the catalog to compare prices and specifications.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E4E0]">
                    <th className="py-3 pr-4 text-xs font-semibold uppercase tracking-wider text-[#63625E] w-36 align-top">
                      Product
                    </th>
                    {comparedProducts.map((prod) => {
                      const sale = getEffectivePrice(prod, config.globalDiscountPercent);
                      const isBestValue = comparedProducts.length > 1 && sale === lowestSalePrice;
                      return (
                        <th key={prod.id} className="p-3 align-top min-w-[200px]">
                          <div className="space-y-2.5">
                            <div className="relative aspect-[4/3] rounded-md overflow-hidden bg-[#F3F2EF] border border-[#E5E4E0]">
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onInspectProduct(prod);
                                }}
                                className="w-full h-full block cursor-pointer"
                              >
                                <ResilientImage
                                  src={prod.imageUrl}
                                  alt={prod.name}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleCompare(prod.id, prod.name)}
                                aria-label={`Remove ${prod.name} from comparison`}
                                className="absolute top-2 right-2 w-7 h-7 rounded bg-white/90 border border-[#E5E4E0] flex items-center justify-center text-[#63625E] hover:text-red-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                            <div>
                              {isBestValue && (
                                <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-[#1B4332] bg-[#D8F3DC]/60 px-2 py-0.5 rounded mb-1">
                                  Lowest Price
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onInspectProduct(prod);
                                }}
                                className="block text-left text-sm font-semibold text-[#141413] hover:text-[#1B4332] cursor-pointer"
                              >
                                {prod.name}
                              </button>
                              <p className="text-[11px] font-normal text-[#63625E]">
                                {formatDepartmentLabel(prod.department)} · {prod.category}
                              </p>
                            </div>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E4E0] text-xs">
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#63625E]">Sale Price</td>
                    {comparedProducts.map((prod) => {
                      const sale = getEffectivePrice(prod, config.globalDiscountPercent);
                      const pct = getEffectiveDiscountPercent(prod, config.globalDiscountPercent);
                      return (
                        <td key={`${prod.id}-price`} className="p-3 tabular-nums">
                          <span className="text-sm font-bold text-[#1B4332]">
                            {formatPkr(sale)}
                          </span>
                          {pct > 0 && (
                            <span className="block text-[11px] text-[#63625E] line-through">
                              {formatPkr(prod.price)}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#63625E]">You Save</td>
                    {comparedProducts.map((prod) => {
                      const sale = getEffectivePrice(prod, config.globalDiscountPercent);
                      const pct = getEffectiveDiscountPercent(prod, config.globalDiscountPercent);
                      return (
                        <td key={`${prod.id}-save`} className="p-3 tabular-nums text-[#141413]">
                          {pct > 0
                            ? `${formatPkr(prod.price - sale)} (${pct}% off)`
                            : 'Regular price'}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#63625E]">Material</td>
                    {comparedProducts.map((prod) => (
                      <td key={`${prod.id}-fab`} className="p-3 text-[#141413]">
                        {prod.fabric}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#63625E]">Sizes</td>
                    {comparedProducts.map((prod) => (
                      <td key={`${prod.id}-sz`} className="p-3 text-[#63625E]">
                        {prod.sizes.join(', ')}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#63625E]">Colors</td>
                    {comparedProducts.map((prod) => (
                      <td key={`${prod.id}-cl`} className="p-3 text-[#63625E]">
                        {prod.colors.join(', ')}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#63625E]">Rating &amp; Stock</td>
                    {comparedProducts.map((prod) => {
                      const pRevs = reviews.filter((r) => r.productId === prod.id);
                      const avg =
                        pRevs.length > 0
                          ? (pRevs.reduce((s, r) => s + r.rating, 0) / pRevs.length).toFixed(1)
                          : null;
                      return (
                        <td key={`${prod.id}-st`} className="p-3 tabular-nums text-[#141413]">
                          <div className="flex items-center gap-2">
                            {avg && (
                              <span className="inline-flex items-center gap-1">
                                <Star className="w-3.5 h-3.5 fill-[#141413]" aria-hidden="true" />
                                {avg}
                              </span>
                            )}
                            <span className="text-[#63625E]">
                              {prod.stock > 0 ? `${prod.stock} in stock` : 'Out of stock'}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold text-[#63625E]">Buy</td>
                    {comparedProducts.map((prod) => {
                      const defSize = prod.sizes[1] || prod.sizes[0] || 'M';
                      const defColor = prod.colors[0] || 'Black';
                      return (
                        <td key={`${prod.id}-act`} className="p-3">
                          <div className="flex flex-col gap-2">
                            <button
                              type="button"
                              disabled={prod.stock <= 0}
                              onClick={() => {
                                onClose();
                                onBuyNow(prod, defSize, defColor);
                              }}
                              className="h-9 px-3 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Buy Now</span>
                            </button>
                            <button
                              type="button"
                              disabled={prod.stock <= 0}
                              onClick={() => addToCart(prod, defSize, defColor)}
                              className="h-9 px-3 rounded-md border border-[#E5E4E0] hover:border-[#141413] disabled:opacity-40 bg-white text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Add to Bag</span>
                            </button>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

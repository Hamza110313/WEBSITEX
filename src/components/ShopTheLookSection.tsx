import { ArrowRight, ShoppingBag } from 'lucide-react';
import { formatDepartmentLabel, formatPkr, getEffectivePrice } from '../data/catalogConfig';
import type { Product, ShopTheLookOutfit } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface ShopTheLookSectionProps {
  outfits: ShopTheLookOutfit[];
  products: Product[];
  globalDiscountPercent: number;
  onInspectProduct: (product: Product) => void;
  onAddToCart: (product: Product, size: string, color: string, quantity?: number) => void;
}

export function ShopTheLookSection({
  outfits,
  products,
  globalDiscountPercent,
  onInspectProduct,
  onAddToCart,
}: ShopTheLookSectionProps) {
  if (!outfits || outfits.length === 0) return null;

  const productById = new Map(products.map((p) => [p.id, p]));

  return (
    <section
      aria-label="Shop the Look curated outfits"
      className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16"
    >
      <div className="mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B4332]">
          Curated Outfits
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413] mt-1">
          Shop the Look
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {outfits.map((outfit) => {
          const items = outfit.productIds
            .map((id) => productById.get(id))
            .filter((p): p is Product => Boolean(p && p.status === 'active'));
          return (
            <article
              key={outfit.id}
              className="bg-white border border-[#E5E4E0] rounded-md overflow-hidden grid grid-cols-1 sm:grid-cols-12"
            >
              <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto bg-[#F3F2EF] overflow-hidden min-h-[240px]">
                {outfit.imageUrl ? (
                  <ResilientImage
                    src={outfit.imageUrl}
                    alt={outfit.title}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                ) : null}
              </div>

              <div className="sm:col-span-7 p-5 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1B4332]">
                    {formatDepartmentLabel(outfit.department)}
                  </p>
                  <h3 className="font-display text-xl font-semibold text-[#141413]">
                    {outfit.title}
                  </h3>
                  {outfit.subtitle && (
                    <p className="text-xs font-medium text-[#63625E]">{outfit.subtitle}</p>
                  )}
                  {outfit.description && (
                    <p className="text-xs text-[#63625E] leading-relaxed">{outfit.description}</p>
                  )}
                </div>

                <div className="space-y-2 border-t border-[#E5E4E0] pt-3">
                  {items.length === 0 ? (
                    <p className="text-xs text-[#63625E]">Individual pieces coming soon.</p>
                  ) : (
                    items.slice(0, 4).map((item) => {
                      const salePrice = getEffectivePrice(item, globalDiscountPercent);
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => onInspectProduct(item)}
                            className="flex items-center gap-2 min-w-0 text-left hover:text-[#1B4332] cursor-pointer"
                          >
                            <div className="w-9 h-9 rounded bg-[#F3F2EF] overflow-hidden shrink-0">
                              <ResilientImage
                                src={item.imageUrl}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-[#141413] truncate flex items-center gap-1">
                                <span className="truncate">{item.name}</span>
                                <ArrowRight className="w-3 h-3 shrink-0 text-[#63625E]" aria-hidden="true" />
                              </p>
                              <p className="text-[11px] text-[#63625E] tabular-nums">
                                {formatPkr(salePrice)}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onAddToCart(
                                item,
                                item.sizes[0] || 'M',
                                item.colors[0] || 'Black',
                                1
                              )
                            }
                            aria-label={`Add ${item.name} to bag`}
                            className="h-8 px-2.5 rounded border border-[#E5E4E0] hover:border-[#1B4332] hover:text-[#1B4332] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <ShoppingBag className="w-3 h-3" aria-hidden="true" />
                            <span>Add</span>
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

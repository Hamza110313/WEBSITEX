import { memo, useState } from 'react';
import { Heart, ShoppingBag, Star, Zap } from 'lucide-react';
import {
  formatDepartmentLabel,
  formatPkr,
  getEffectiveDiscountPercent,
  getEffectivePrice,
} from '../data/catalog';
import { useStore } from '../contexts/StoreContext';
import { Product } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  product: Product;
  avgRating?: number | null;
  onInspect: (product: Product) => void;
  onBuyNow?: (product: Product, size: string, color: string) => void;
}

export const ProductCard = memo(function ProductCard({
  product,
  avgRating: passedAvgRating,
  onInspect,
  onBuyNow,
}: ProductCardProps) {
  const {
    config,
    wishlistIds,
    toggleWishlist,
    addToCart,
  } = useStore();
  const [hoverReady, setHoverReady] = useState(false);

  const mainSrc = product.imageUrl;
  const hoverSrc = product.hoverImageUrl || product.imageUrl;

  const salePrice = getEffectivePrice(product, config.globalDiscountPercent);
  const discountPct = getEffectiveDiscountPercent(product, config.globalDiscountPercent);
  const isWishlisted = wishlistIds.includes(product.id);
  const avgRating = passedAvgRating ?? null;

  const subtleTag =
    discountPct > 0
      ? `${discountPct}% Off`
      : product.isNewArrival
        ? 'New Arrival'
        : product.isBestSeller
          ? 'Best Seller'
          : null;

  return (
    <article
      onMouseEnter={() => setHoverReady(true)}
      onFocus={() => setHoverReady(true)}
      className="group bg-white border border-[#E5E4E0] rounded-lg overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md flex flex-col"
    >
      {/* 4:3 Uniform Studio, Lookbook & Detail Frame */}
      <div className="relative aspect-[4/3] bg-[#F3F2EF] overflow-hidden">
        <button
          type="button"
          onClick={() => onInspect(product)}
          className="w-full h-full block cursor-pointer text-left"
          aria-label={`Inspect ${product.name}`}
        >
          <ResilientImage
            src={mainSrc}
            alt={product.name}
            fallbackTitle={product.name}
            loading="lazy"
            sizes="(max-width: 640px) 94vw, (max-width: 1024px) 46vw, 25vw"
            className={`w-full h-full object-cover object-center transition-opacity duration-300 ${
              hoverSrc !== mainSrc ? 'group-hover:opacity-0' : ''
            }`}
          />
          {hoverReady && hoverSrc !== mainSrc && (
            <ResilientImage
              src={hoverSrc}
              alt={`${product.name} alternate view`}
              fallbackTitle={product.name}
              loading="lazy"
              sizes="(max-width: 640px) 94vw, (max-width: 1024px) 46vw, 25vw"
              className="w-full h-full object-cover object-center absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            />
          )}
        </button>

        {/* Wishlist Icon Toggle */}
        <div className="absolute top-3 right-3">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id, product.name)}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            className="w-9 h-9 rounded-md bg-white/90 hover:bg-white border border-[#E5E4E0] flex items-center justify-center text-[#141413] transition-colors cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${isWishlisted ? 'fill-[#1B4332] text-[#1B4332]' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-3.5 sm:p-5 flex-1 flex flex-col justify-between gap-3 min-w-0">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-2 text-xs text-[#63625E] min-w-0">
            <span className="uppercase tracking-wider truncate min-w-0">
              {formatDepartmentLabel(product.department)} · {product.category}
            </span>
            {subtleTag && (
              <span className="font-medium text-[#1B4332] whitespace-nowrap shrink-0">
                {subtleTag}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onInspect(product)}
            className="text-left block w-full min-w-0 cursor-pointer"
          >
            <h3 className="text-base font-semibold text-[#141413] group-hover:text-[#1B4332] transition-colors line-clamp-1">
              {product.name}
            </h3>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-baseline gap-2 tabular-nums min-w-0">
              <span className="text-[15px] font-semibold text-[#141413]">
                {formatPkr(salePrice)}
              </span>
              {discountPct > 0 && (
                <span className="text-xs text-[#63625E] line-through">
                  {formatPkr(product.price)}
                </span>
              )}
            </div>

            {avgRating !== null && (
              <span className="inline-flex items-center gap-1 text-xs text-[#63625E] tabular-nums shrink-0">
                <Star className="w-3.5 h-3.5 fill-[#141413] text-[#141413]" aria-hidden="true" />
                <span>{avgRating.toFixed(1)}</span>
              </span>
            )}
          </div>
        </div>

        <div className="pt-2.5 border-t border-[#E5E4E0] flex flex-wrap items-center justify-between gap-2 min-w-0">
          <span className="text-xs text-[#63625E] truncate min-w-0">
            {product.stock > 0 ? `${product.sizes.length} sizes · In Stock` : 'Out of Stock'}
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={() =>
                addToCart(
                  product,
                  product.sizes[1] || product.sizes[0] || 'M',
                  product.colors[0] || 'Black'
                )
              }
              className="min-h-[36px] px-2.5 py-1.5 rounded-md border border-[#E5E4E0] hover:border-[#141413] disabled:opacity-40 bg-white text-[#141413] text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
            {onBuyNow && (
              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() =>
                  onBuyNow(
                    product,
                    product.sizes[1] || product.sizes[0] || 'M',
                    product.colors[0] || 'Black'
                  )
                }
                className="min-h-[36px] px-3 py-1.5 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Buy</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
});

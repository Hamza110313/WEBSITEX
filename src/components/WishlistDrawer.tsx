import { useEffect } from 'react';
import { ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { formatDepartmentLabel, formatPkr, getEffectivePrice } from '../data/catalog';
import { Product } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface WishlistDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onInspectProduct: (product: Product) => void;
}

export function WishlistDrawer({
  isOpen,
  onClose,
  onInspectProduct,
}: WishlistDrawerProps) {
  const { config, activeProducts, wishlistIds, toggleWishlist, addToCart } = useStore();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const savedProducts = activeProducts.filter((p) => wishlistIds.includes(p.id));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Saved wishlist"
    >
      <div className="w-full max-w-md bg-white h-full flex flex-col border-l border-[#E5E4E0] shadow-2xl">
        <div className="px-4 sm:px-5 py-4 border-b border-[#E5E4E0] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-[#141413] truncate">
              Wishlist ({savedProducts.length})
            </h2>
            <p className="text-xs text-[#63625E]">Saved pieces across Men, Women &amp; Teens</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wishlist"
            className="w-9 h-9 rounded-md border border-[#E5E4E0] flex items-center justify-center text-[#141413] hover:bg-[#F3F2EF] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {savedProducts.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="text-sm font-semibold text-[#141413]">Your wishlist is empty</p>
              <p className="text-xs text-[#63625E]">
                Tap the heart icon on any garment or accessory to save it for later.
              </p>
            </div>
          ) : (
            savedProducts.map((product) => {
              const price = getEffectivePrice(product, config.globalDiscountPercent);
              return (
                <div
                  key={product.id}
                  className="p-3 rounded-lg border border-[#E5E4E0] flex gap-3.5 bg-white"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onInspectProduct(product);
                    }}
                    className="w-20 h-20 rounded bg-[#F3F2EF] overflow-hidden shrink-0 cursor-pointer"
                  >
                    <ResilientImage
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </button>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#141413] truncate">
                          {product.name}
                        </p>
                        <p className="text-xs text-[#63625E] tabular-nums">
                          {formatPkr(price)} · {formatDepartmentLabel(product.department)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(product.id, product.name)}
                        aria-label={`Remove ${product.name}`}
                        className="text-[#63625E] hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          addToCart(
                            product,
                            product.sizes[1] || product.sizes[0] || 'M',
                            product.colors[0] || 'Black'
                          )
                        }
                        className="min-h-[34px] px-3 rounded bg-[#141413] hover:bg-[#1B4332] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Move to Bag</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

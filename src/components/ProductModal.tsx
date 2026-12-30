import { FormEvent, useEffect, useState } from 'react';
import { Heart, MessageCircle, Ruler, ShoppingBag, Star, X, Zap } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
import {
  COLOR_HEX_MAP,
  formatDepartmentLabel,
  formatPkr,
  getEffectiveDiscountPercent,
  getEffectivePrice,
  SIZE_GUIDE_ROWS,
} from '../data/catalog';
import { Product } from '../types/store';
import { buildProductWhatsappMessage, buildWhatsappUrl } from '../utils/whatsapp';
import { ResilientImage } from './ResilientImage';

interface ProductModalProps {
  product: Product | null;
  onClose: () => void;
  onInspectProduct: (product: Product) => void;
  onRequestSignIn: () => void;
  onBuyNow?: (product: Product, size: string, color: string) => void;
}

export function ProductModal({
  product,
  onClose,
  onInspectProduct,
  onRequestSignIn,
  onBuyNow,
}: ProductModalProps) {
  const { user } = useAuth();
  const {
    config,
    activeProducts,
    wishlistIds,
    reviews,
    addToCart,
    toggleWishlist,
    loadProductReviews,
    submitProductReview,
  } = useStore();

  const [selectedSize, setSelectedSize] = useState('M');
  const [selectedColor, setSelectedColor] = useState('Black');
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    setSelectedSize(product.sizes[1] || product.sizes[0] || 'M');
    setSelectedColor(product.colors[0] || 'Black');
    setActiveImageIndex(0);
    setSizeGuideOpen(false);
    setReviewError(null);
    loadProductReviews(product.id).catch(() => {});
  }, [product, loadProductReviews]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const gallery =
    product.galleryUrls && product.galleryUrls.length > 0
      ? product.galleryUrls.slice(0, 6)
      : [product.imageUrl, product.hoverImageUrl || product.imageUrl, product.imageUrl];
  const photoLabels = ['Studio', 'Lookbook', 'Detail'];

  const salePrice = getEffectivePrice(product, config.globalDiscountPercent);
  const discountPct = getEffectiveDiscountPercent(product, config.globalDiscountPercent);
  const isWishlisted = wishlistIds.includes(product.id);

  const productReviews = reviews.filter((r) => r.productId === product.id);
  const avgRating =
    productReviews.length > 0
      ? productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length
      : null;

  const relatedProducts = activeProducts
    .filter((p) => p.id !== product.id && p.department === product.department)
    .slice(0, 3);

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user?.emailVerified) {
      onRequestSignIn();
      return;
    }
    setSubmittingReview(true);
    setReviewError(null);
    try {
      await submitProductReview(product.id, ratingInput, commentInput);
      setCommentInput('');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to post review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div className="bg-white border border-[#E5E4E0] rounded-lg max-w-5xl w-full max-h-[92dvh] overflow-y-auto shadow-2xl">
        {/* Top Bar */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-[#E5E4E0] px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
          <p className="text-xs text-[#63625E] uppercase tracking-wider truncate min-w-0">
            {formatDepartmentLabel(product.department)} / {product.category} · SKU {product.sku}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="w-9 h-9 rounded-md border border-[#E5E4E0] flex items-center justify-center text-[#141413] hover:bg-[#F3F2EF] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Main PDP Two-Column Split */}
        <div className="p-4 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          {/* Left 3-Photo Gallery */}
          <div className="lg:col-span-6 space-y-3 min-w-0">
            <div className="aspect-[4/3] bg-[#F3F2EF] rounded-lg overflow-hidden border border-[#E5E4E0]">
              <ResilientImage
                src={gallery[activeImageIndex] || product.imageUrl}
                alt={`${product.name} — ${photoLabels[activeImageIndex] || `View ${activeImageIndex + 1}`}`}
                fallbackTitle={product.name}
                className="w-full h-full object-cover object-center"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {gallery.slice(0, 3).map((imgSrc, idx) => (
                <button
                  key={`${product.id}-gal-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`group text-left rounded-md overflow-hidden border cursor-pointer transition-all min-w-0 ${
                    activeImageIndex === idx
                      ? 'border-[#1B4332] ring-2 ring-[#1B4332]/20'
                      : 'border-[#E5E4E0] hover:border-[#141413]'
                  }`}
                >
                  <div className="aspect-[4/3] bg-[#F3F2EF]">
                    <ResilientImage
                      src={imgSrc}
                      alt={`${product.name} ${photoLabels[idx] || `shot ${idx + 1}`}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="px-2 py-1 text-[10px] font-medium text-[#63625E] bg-white border-t border-[#E5E4E0] text-center truncate">
                    {photoLabels[idx] || `Photo ${idx + 1}`}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="lg:col-span-6 space-y-5 min-w-0">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413] break-words">
                  {product.name}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <div className="flex items-baseline gap-2.5 tabular-nums">
                  <span className="text-xl font-semibold text-[#141413]">
                    {formatPkr(salePrice)}
                  </span>
                  {discountPct > 0 && (
                    <>
                      <span className="text-sm text-[#63625E] line-through">
                        {formatPkr(product.price)}
                      </span>
                      <span className="text-xs font-semibold text-[#1B4332]">
                        Save {discountPct}%
                      </span>
                    </>
                  )}
                </div>

                {avgRating !== null && (
                  <span className="inline-flex items-center gap-1 text-xs text-[#63625E] tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-[#141413] text-[#141413]" aria-hidden="true" />
                    <span>
                      {avgRating.toFixed(1)} ({productReviews.length} review
                      {productReviews.length === 1 ? '' : 's'})
                    </span>
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm text-[#63625E] leading-relaxed">{product.description}</p>
            <p className="text-xs text-[#63625E]">
              <span className="font-semibold text-[#141413]">Composition:</span> {product.fabric} ·{' '}
              <span className="font-semibold text-[#141413]">Availability:</span>{' '}
              {product.stock > 0 ? `${product.stock} units in stock` : 'Sold out'}
            </p>

            {/* Color / Shade Selector */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#141413]">
                {product.department === 'Beauty' ? 'Shade' : 'Color'}:{' '}
                <span className="font-normal text-[#63625E]">{selectedColor}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((color) => {
                  const active = selectedColor === color;
                  const hex = COLOR_HEX_MAP[color] || '#52525B';
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-md border text-xs font-medium inline-flex items-center gap-2 cursor-pointer ${
                        active
                          ? 'border-[#141413] bg-[#F3F2EF] text-[#141413]'
                          : 'border-[#E5E4E0] bg-white text-[#63625E] hover:border-[#141413]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: hex }}
                        aria-hidden="true"
                      />
                      <span>{color}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size / Edition Selector & Size Guide Toggle */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#141413]">
                  {product.department === 'Beauty' ? 'Edition / Net Weight' : 'Size'}:{' '}
                  <span className="font-normal text-[#63625E]">{selectedSize}</span>
                </p>
                {product.department !== 'Beauty' && (
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4332] hover:underline cursor-pointer"
                  >
                    <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{sizeGuideOpen ? 'Hide Size Guide' : 'Size Guide'}</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => {
                  const active = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-h-[40px] min-w-[48px] px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#141413] text-white border-[#141413]'
                          : 'bg-white text-[#141413] border-[#E5E4E0] hover:border-[#141413]'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>

              {sizeGuideOpen && product.department !== 'Beauty' && (
                <div className="mt-3 p-3 rounded-md bg-[#FAFAFA] border border-[#E5E4E0] overflow-x-auto">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-[#E5E4E0] text-[#63625E]">
                        <th className="py-1.5 pr-3">Size</th>
                        <th className="py-1.5 pr-3">Chest</th>
                        <th className="py-1.5 pr-3">Waist</th>
                        <th className="py-1.5">Hip</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E4E0]">
                      {SIZE_GUIDE_ROWS.map((r) => (
                        <tr key={r.size}>
                          <td className="py-1.5 pr-3 font-semibold">{r.size}</td>
                          <td className="py-1.5 pr-3 text-[#63625E]">{r.chest}</td>
                          <td className="py-1.5 pr-3 text-[#63625E]">{r.waist}</td>
                          <td className="py-1.5 text-[#63625E]">{r.hip}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Primary Actions */}
            <div className="pt-2 space-y-2.5">
              <div className="flex flex-col sm:flex-row gap-2.5">
                {onBuyNow && (
                  <button
                    type="button"
                    disabled={product.stock <= 0}
                    onClick={() => {
                      onClose();
                      onBuyNow(product, selectedSize, selectedColor);
                    }}
                    className="flex-1 min-h-[46px] px-5 py-3 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Zap className="w-4 h-4" aria-hidden="true" />
                    <span>Buy Now — {formatPkr(salePrice)}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => {
                    addToCart(product, selectedSize, selectedColor);
                    onClose();
                  }}
                  className={`${
                    onBuyNow ? 'px-5' : 'flex-1 px-6'
                  } min-h-[46px] py-3 rounded-md border border-[#141413] bg-[#141413] hover:bg-[#27272A] disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer`}
                >
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  <span>Add to Cart</span>
                </button>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id, product.name)}
                  className="w-full min-h-[42px] px-4 py-2.5 rounded-md border border-[#E5E4E0] hover:border-[#141413] bg-white text-xs font-semibold text-[#141413] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Heart
                    className={`w-4 h-4 ${isWishlisted ? 'fill-[#1B4332] text-[#1B4332]' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isWishlisted ? 'Saved in Wishlist' : 'Add to Wishlist'}</span>
                </button>
              </div>

              <a
                href={buildWhatsappUrl(
                  config.whatsappNumber,
                  buildProductWhatsappMessage(product, selectedSize, selectedColor, salePrice)
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[42px] px-4 py-2.5 rounded-md border border-[#1B4332]/30 bg-[#F3F2EF] hover:bg-[#E7ECE8] text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
                <span>Ask or Order This Piece on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>

        {/* Customer Reviews & Ratings */}
        <div className="border-t border-[#E5E4E0] px-4 sm:px-8 py-6 sm:py-7 bg-[#FAFAFA] grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          <div className="lg:col-span-7 space-y-4 min-w-0">
            <h3 className="font-display text-lg font-semibold text-[#141413]">
              Customer Reviews ({productReviews.length})
            </h3>
            {productReviews.length === 0 ? (
              <p className="text-xs text-[#63625E]">
                No reviews yet. Be the first verified member to share your fit notes.
              </p>
            ) : (
              <div className="space-y-3">
                {productReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="bg-white border border-[#E5E4E0] rounded-md p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#141413] truncate">{rev.authorName}</span>
                      <span className="inline-flex items-center gap-0.5 tabular-nums text-[#141413] shrink-0">
                        <Star className="w-3.5 h-3.5 fill-[#141413]" aria-hidden="true" />
                        <span>{rev.rating}/5</span>
                      </span>
                    </div>
                    <p className="text-xs text-[#63625E] leading-relaxed break-words">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleReviewSubmit}
            className="lg:col-span-5 bg-white border border-[#E5E4E0] rounded-md p-4 sm:p-5 space-y-3 self-start min-w-0"
          >
            <h4 className="text-sm font-semibold text-[#141413]">Rate &amp; Review</h4>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingInput(star)}
                  aria-label={`Rate ${star} stars`}
                  className="p-1 cursor-pointer"
                >
                  <Star
                    className={`w-5 h-5 ${
                      star <= ratingInput
                        ? 'fill-[#1B4332] text-[#1B4332]'
                        : 'text-[#C9C7C0]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              required
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="Share fit, fabric quality, or styling notes..."
              className="w-full p-3 rounded-md border border-[#E5E4E0] text-xs focus:outline-none focus:border-[#1B4332] resize-none"
            />
            {reviewError && <p className="text-xs text-red-700">{reviewError}</p>}
            <button
              type="submit"
              disabled={submittingReview}
              className="min-h-[40px] px-4 py-2 rounded-md bg-[#141413] hover:bg-[#1B4332] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {user
                ? submittingReview
                  ? 'Posting...'
                  : 'Submit Review'
                : 'Sign In to Post Review'}
            </button>
          </form>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <div className="border-t border-[#E5E4E0] px-4 sm:px-8 py-6 sm:py-7 space-y-4 bg-white">
            <h3 className="font-display text-lg font-semibold text-[#141413]">
              Related in {formatDepartmentLabel(product.department)}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {relatedProducts.map((rel) => {
                const relPrice = getEffectivePrice(rel, config.globalDiscountPercent);
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onInspectProduct(rel)}
                    className="text-left border border-[#E5E4E0] hover:border-[#141413] rounded-md overflow-hidden bg-white transition-colors cursor-pointer"
                  >
                    <div className="aspect-[4/3] bg-[#F3F2EF]">
                      <ResilientImage
                        src={rel.imageUrl}
                        alt={rel.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-3 space-y-0.5">
                      <p className="text-xs font-semibold text-[#141413] truncate">{rel.name}</p>
                      <p className="text-xs text-[#63625E] tabular-nums">{formatPkr(relPrice)}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

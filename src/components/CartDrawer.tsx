import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Lock, MessageCircle, Minus, Plus, ShieldCheck, Trash2, UserPlus, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useKovaClerk } from '../contexts/ClerkContext';
import { useStore } from '../contexts/StoreContext';
import { formatPkr, getEffectivePrice } from '../data/catalog';
import { Order, PaymentMethod } from '../types/store';
import {
  buildCartWhatsappMessage,
  buildOrderWhatsappMessage,
  buildWhatsappUrl,
} from '../utils/whatsapp';
import { ResilientImage } from './ResilientImage';

interface CartDrawerProps {
  isOpen: boolean;
  initialStep?: 'bag' | 'checkout';
  onClose: () => void;
  onTrackOrder: (orderNumber: string) => void;
}

export function CartDrawer({
  isOpen,
  initialStep = 'bag',
  onClose,
  onTrackOrder,
}: CartDrawerProps) {
  const { user, account } = useAuth();
  const clerk = useKovaClerk();
  const isClerkVerified = !clerk.enabled || (clerk.loaded && clerk.isSignedIn);
  const {
    config,
    cms,
    cart,
    updateCartQuantity,
    removeFromCart,
    placeOrder,
  } = useStore();

  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [promoInput, setPromoInput] = useState('');
  const [promoApplied, setPromoApplied] = useState('');
  const [promoNotice, setPromoNotice] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [cardDetails, setCardDetails] = useState({
    cardHolder: '',
    cardNumber: '',
    expiry: '',
    cvc: '',
  });
  const [bankRef, setBankRef] = useState('');
  const [shippingForm, setShippingForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    address: '',
    city: '',
    postalCode: '',
  });
  const [placing, setPlacing] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [pendingCheckout, setPendingCheckout] = useState(false);

  // Never keep checkout or order-confirmed state visible if buyer signs out of Clerk
  useEffect(() => {
    if (!isClerkVerified) {
      setConfirmedOrder(null);
      if (step === 'confirmed' || step === 'checkout') {
        setStep('bag');
      }
    }
  }, [isClerkVerified, step]);

  // Automatically continue into checkout once buyer completes Clerk sign-up/sign-in
  useEffect(() => {
    if (!isOpen || !pendingCheckout || !isClerkVerified) return;
    setPendingCheckout(false);
    setStep('checkout');
  }, [isOpen, pendingCheckout, isClerkVerified]);

  useEffect(() => {
    if (!isOpen) {
      setPendingCheckout(false);
      return;
    }
    setCheckoutError(null);
    if (initialStep === 'checkout' && !isClerkVerified) {
      setPendingCheckout(true);
      setStep('bag');
      clerk.openAuthModal('sign-up');
    } else {
      setStep(initialStep);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialStep]);

  useEffect(() => {
    if (!isOpen) return;
    setShippingForm((prev) => ({
      customerName:
        prev.customerName || clerk.fullName || account?.displayName || user?.displayName || '',
      customerEmail:
        prev.customerEmail || clerk.email || account?.email || user?.email || '',
      customerPhone: prev.customerPhone || account?.phone || '',
      address: prev.address || account?.address || '',
      city: prev.city || account?.city || '',
      postalCode: prev.postalCode || account?.postalCode || '',
    }));
  }, [isOpen, account, user, clerk.fullName, clerk.email]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const subtotal = cart.reduce(
    (sum, item) =>
      sum + getEffectivePrice(item.product, config.globalDiscountPercent) * item.quantity,
    0
  );
  const enteredApplied = promoApplied.trim().toUpperCase();
  const matchedCoupon = enteredApplied
    ? cms?.activeCoupons?.find(
        (c) => c.code.toUpperCase() === enteredApplied && subtotal >= (c.minOrderAmount || 0)
      )
    : undefined;
  const codeMatches =
    !matchedCoupon &&
    config.promoCode.trim().length > 0 &&
    enteredApplied === config.promoCode.trim().toUpperCase();
  const discountTotal = matchedCoupon
    ? matchedCoupon.discountType === 'fixed'
      ? Math.min(subtotal, Math.round(matchedCoupon.discountValue))
      : Math.round(subtotal * (matchedCoupon.discountValue / 100))
    : codeMatches
      ? Math.round(subtotal * (config.promoCodePercent / 100))
      : 0;
  const afterPromo = Math.max(0, subtotal - discountTotal);
  const shippingFee =
    cart.length === 0 ? 0 : afterPromo >= config.freeShippingThreshold ? 0 : config.shippingFee;
  const grandTotal = afterPromo + shippingFee;

  const handleApplyPromo = (e: FormEvent) => {
    e.preventDefault();
    const entered = promoInput.trim().toUpperCase();
    if (!entered) {
      setPromoApplied('');
      setPromoNotice(null);
      return;
    }
    const coupon = cms?.activeCoupons?.find((c) => c.code.toUpperCase() === entered);
    if (coupon) {
      if (subtotal < (coupon.minOrderAmount || 0)) {
        setPromoApplied('');
        setPromoNotice(
          `Coupon "${entered}" requires a minimum order of ${formatPkr(coupon.minOrderAmount)}.`
        );
        return;
      }
      setPromoApplied(entered);
      setPromoNotice(null);
      return;
    }
    if (
      config.promoCode.trim().length > 0 &&
      entered === config.promoCode.trim().toUpperCase()
    ) {
      setPromoApplied(entered);
      setPromoNotice(null);
    } else {
      setPromoApplied('');
      setPromoNotice(
        `Promo "${entered}" is not active. Try ${config.promoCode || 'KOVA15'}.`
      );
    }
  };

  const handleOpenCheckout = () => {
    if (!isClerkVerified) {
      setPendingCheckout(true);
      setCheckoutError(null);
      clerk.openAuthModal('sign-up');
      return;
    }
    setStep('checkout');
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);

    if (!isClerkVerified) {
      setPendingCheckout(true);
      setStep('bag');
      clerk.openAuthModal('sign-up');
      return;
    }

    if (paymentMethod === 'Card') {
      const digits = cardDetails.cardNumber.replace(/\D/g, '');
      if (cardDetails.cardHolder.trim().length < 2) {
        setCheckoutError('Please enter the cardholder name.');
        return;
      }
      if (digits.length < 13 || digits.length > 19) {
        setCheckoutError('Please enter a valid 13–19 digit card number.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardDetails.expiry.trim())) {
        setCheckoutError('Please enter card expiry in MM/YY format.');
        return;
      }
      if (!/^\d{3,4}$/.test(cardDetails.cvc.trim())) {
        setCheckoutError('Please enter a valid 3 or 4 digit CVC.');
        return;
      }
    }

    setPlacing(true);
    try {
      const order = await placeOrder({
        ...shippingForm,
        paymentMethod,
        promoCodeApplied: promoApplied,
      });
      setCardDetails({ cardHolder: '', cardNumber: '', expiry: '', cvc: '' });
      setBankRef('');
      setConfirmedOrder(order);
      setStep('confirmed');
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to complete order.');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag and checkout"
    >
      <div className="w-full max-w-md bg-white h-full flex flex-col border-l border-[#E5E4E0] shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-5 py-4 border-b border-[#E5E4E0] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-[#141413] truncate">
              {step === 'confirmed' && isClerkVerified && confirmedOrder
                ? 'Order Confirmed'
                : step === 'checkout' && isClerkVerified
                  ? 'Secure Checkout'
                  : 'Shopping Bag'}
            </h2>
            <p className="text-xs text-[#63625E] tabular-nums">
              Free shipping over {formatPkr(config.freeShippingThreshold)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (step === 'confirmed') setStep('bag');
              onClose();
            }}
            aria-label="Close shopping bag"
            className="w-9 h-9 rounded-md border border-[#E5E4E0] flex items-center justify-center text-[#141413] hover:bg-[#F3F2EF] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {step === 'confirmed' && confirmedOrder && isClerkVerified ? (
            <div className="space-y-5 py-4">
              <div className="p-4 rounded-lg bg-[#F3F2EF] border border-[#E5E4E0] space-y-2">
                <div className="flex items-center gap-2 text-[#1B4332]">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="text-sm font-semibold break-words">
                    Order {confirmedOrder.orderNumber} Confirmed
                  </span>
                </div>
                <p className="text-xs text-[#63625E] leading-relaxed break-words">
                  Preparing shipment to {confirmedOrder.address}, {confirmedOrder.city}. Payment via{' '}
                  <span className="font-semibold text-[#141413]">
                    {confirmedOrder.paymentMethod}
                  </span>
                  .
                </p>
                <p className="text-xs font-mono text-[#141413] break-all">
                  Tracking: {confirmedOrder.trackingCode}
                </p>
              </div>

              <div className="border border-[#E5E4E0] rounded-lg divide-y divide-[#E5E4E0]">
                {confirmedOrder.items.map((item, idx) => (
                  <div key={idx} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#141413] truncate">{item.name}</p>
                      <p className="text-[#63625E]">
                        {item.size} · {item.color} · Qty {item.quantity}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums shrink-0">
                      {formatPkr(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="p-3 flex items-center justify-between text-sm font-semibold tabular-nums">
                  <span>Total Paid</span>
                  <span>{formatPkr(confirmedOrder.total)}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <a
                  href={buildWhatsappUrl(
                    config.whatsappNumber,
                    buildOrderWhatsappMessage(confirmedOrder)
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] rounded-md bg-[#25D366] hover:bg-[#1FB858] text-[#0B2917] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Send Order Receipt on WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const num = confirmedOrder.orderNumber;
                    setStep('bag');
                    onClose();
                    onTrackOrder(num);
                  }}
                  className="w-full min-h-[44px] rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-semibold cursor-pointer"
                >
                  Track Shipment ({confirmedOrder.orderNumber})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('bag');
                    onClose();
                  }}
                  className="w-full min-h-[42px] rounded-md border border-[#E5E4E0] text-xs font-semibold text-[#141413] cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          ) : cart.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-sm font-semibold text-[#141413]">Your shopping bag is empty</p>
              <p className="text-xs text-[#63625E]">
                Add tailored outerwear, knitwear, or essentials from Men, Women, or Teens to build a complete look.
              </p>
            </div>
          ) : step === 'bag' ? (
            <>
              <div className="divide-y divide-[#E5E4E0] border border-[#E5E4E0] rounded-lg">
                {cart.map((item) => {
                  const unitPrice = getEffectivePrice(
                    item.product,
                    config.globalDiscountPercent
                  );
                  return (
                    <div key={item.key} className="p-3.5 flex gap-3.5">
                      <div className="w-20 h-20 rounded bg-[#F3F2EF] overflow-hidden shrink-0">
                        <ResilientImage
                          src={item.product.imageUrl}
                          alt={item.product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#141413] truncate">
                              {item.product.name}
                            </p>
                            <p className="text-[11px] text-[#63625E]">
                              Size {item.size} · {item.color}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.key)}
                            aria-label={`Remove ${item.product.name}`}
                            className="text-[#63625E] hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-2">
                          <div className="inline-flex items-center border border-[#E5E4E0] rounded">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.key, -1)}
                              aria-label="Decrease quantity"
                              className="w-7 h-7 flex items-center justify-center hover:bg-[#F3F2EF] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <span className="px-2.5 text-xs font-semibold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.key, 1)}
                              aria-label="Increase quantity"
                              className="w-7 h-7 flex items-center justify-center hover:bg-[#F3F2EF] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                          <span className="text-xs font-semibold text-[#141413] tabular-nums">
                            {formatPkr(unitPrice * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Promo Code */}
              <form onSubmit={handleApplyPromo} className="flex gap-2 min-w-0">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder={`Promo code (try ${config.promoCode})`}
                  aria-label="Promotional code"
                  className="flex-1 min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs uppercase focus:outline-none focus:border-[#1B4332]"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-md border border-[#141413] text-xs font-semibold text-[#141413] hover:bg-[#F3F2EF] shrink-0 cursor-pointer"
                >
                  Apply
                </button>
              </form>
              {codeMatches && (
                <p className="text-xs text-[#1B4332] font-medium">
                  Promo {config.promoCode} applied ({config.promoCodePercent}% off).
                </p>
              )}
              {promoNotice && !codeMatches && (
                <p className="text-xs text-[#9E2A2B]">{promoNotice}</p>
              )}
            </>
          ) : !isClerkVerified && step === 'checkout' ? (
            <div className="py-12 px-2 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#EDF5F0] text-[#1B4332] flex items-center justify-center mx-auto">
                <UserPlus className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-semibold text-[#141413]">
                  Sign Up Required to Checkout
                </h3>
                <p className="text-xs text-[#63625E] leading-relaxed max-w-xs mx-auto">
                  Please create a KOVA Atelier account or sign in before viewing checkout or placing
                  your order. Your bag items are safely saved.
                </p>
              </div>
              <div className="flex flex-col gap-2 max-w-xs mx-auto pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPendingCheckout(true);
                    clerk.openAuthModal('sign-up');
                  }}
                  className="w-full min-h-[44px] rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-sm font-semibold cursor-pointer"
                >
                  Create Account (Sign Up)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingCheckout(true);
                    clerk.openAuthModal('sign-in');
                  }}
                  className="w-full min-h-[42px] rounded-md border border-[#141413] text-[#141413] hover:bg-[#F3F2EF] text-xs font-semibold cursor-pointer"
                >
                  Already have an account? Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="w-full min-h-[38px] text-xs text-[#63625E] hover:text-[#141413] underline cursor-pointer"
                >
                  Back to Shopping Bag
                </button>
              </div>
            </div>
          ) : (
            <form id="kova-checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#63625E]">
                  Shipping Information
                </p>
                <input
                  type="text"
                  required
                  value={shippingForm.customerName}
                  onChange={(e) =>
                    setShippingForm({ ...shippingForm, customerName: e.target.value })
                  }
                  placeholder="Full Name"
                  className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="email"
                    required
                    value={shippingForm.customerEmail}
                    onChange={(e) =>
                      setShippingForm({ ...shippingForm, customerEmail: e.target.value })
                    }
                    placeholder="Email Address"
                    className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
                  />
                  <input
                    type="tel"
                    required
                    value={shippingForm.customerPhone}
                    onChange={(e) =>
                      setShippingForm({ ...shippingForm, customerPhone: e.target.value })
                    }
                    placeholder="Phone Number"
                    className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={shippingForm.address}
                  onChange={(e) =>
                    setShippingForm({ ...shippingForm, address: e.target.value })
                  }
                  placeholder="Street Address & Apartment"
                  className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={shippingForm.city}
                    onChange={(e) =>
                      setShippingForm({ ...shippingForm, city: e.target.value })
                    }
                    placeholder="City"
                    className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={shippingForm.postalCode}
                    onChange={(e) =>
                      setShippingForm({ ...shippingForm, postalCode: e.target.value })
                    }
                    placeholder="Postal Code"
                    className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#63625E]">
                    Secure Payment
                  </p>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1B4332]">
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    <span>256-bit Encrypted</span>
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(['Card', 'Cash on Delivery', 'Bank Transfer'] as PaymentMethod[]).map(
                    (method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`min-h-[42px] px-2.5 py-1.5 rounded-md border text-xs sm:text-[11px] font-semibold text-center cursor-pointer ${
                          paymentMethod === method
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-white text-[#141413] border-[#E5E4E0]'
                        }`}
                      >
                        {method}
                      </button>
                    )
                  )}
                </div>

                {paymentMethod === 'Card' && (
                  <div className="p-3.5 rounded-md border border-[#E5E4E0] bg-[#FAFAFA] space-y-2.5">
                    <input
                      type="text"
                      required
                      value={cardDetails.cardHolder}
                      onChange={(e) =>
                        setCardDetails({ ...cardDetails, cardHolder: e.target.value })
                      }
                      placeholder="Cardholder Name"
                      aria-label="Cardholder Name"
                      className="w-full h-9 px-3 rounded border border-[#E5E4E0] bg-white text-xs"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={23}
                      value={cardDetails.cardNumber}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                        const formatted = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
                        setCardDetails({ ...cardDetails, cardNumber: formatted });
                      }}
                      placeholder="Card Number (•••• •••• •••• ••••)"
                      aria-label="Card Number"
                      className="w-full h-9 px-3 rounded border border-[#E5E4E0] bg-white text-xs font-mono"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={5}
                        value={cardDetails.expiry}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, '').slice(0, 4);
                          const formatted = raw.length > 2 ? `${raw.slice(0, 2)}/${raw.slice(2)}` : raw;
                          setCardDetails({ ...cardDetails, expiry: formatted });
                        }}
                        placeholder="MM/YY"
                        aria-label="Card expiry MM/YY"
                        className="w-full min-w-0 h-9 px-3 rounded border border-[#E5E4E0] bg-white text-xs font-mono"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        required
                        maxLength={4}
                        value={cardDetails.cvc}
                        onChange={(e) =>
                          setCardDetails({
                            ...cardDetails,
                            cvc: e.target.value.replace(/\D/g, '').slice(0, 4),
                          })
                        }
                        placeholder="CVC"
                        aria-label="Card security code"
                        className="w-full min-w-0 h-9 px-3 rounded border border-[#E5E4E0] bg-white text-xs font-mono"
                      />
                    </div>
                    <p className="text-[11px] text-[#63625E] inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#1B4332] shrink-0" aria-hidden="true" />
                      <span>Verified secure checkout — card digits are never saved to our database.</span>
                    </p>
                  </div>
                )}

                {paymentMethod === 'Bank Transfer' && (
                  <div className="p-3.5 rounded-md border border-[#E5E4E0] bg-[#FAFAFA] space-y-2 text-xs">
                    <p className="font-semibold text-[#141413]">KOVA Atelier Bank Account</p>
                    <p className="text-[#63625E] font-mono break-all sm:break-normal">
                      IBAN: PK36MEZN0002190104829104 · Meezan Bank
                    </p>
                    <input
                      type="text"
                      value={bankRef}
                      onChange={(e) => setBankRef(e.target.value)}
                      placeholder="Transfer Reference / Transaction ID (Optional)"
                      className="w-full min-w-0 h-9 px-3 rounded border border-[#E5E4E0] bg-white text-xs"
                    />
                  </div>
                )}

                {paymentMethod === 'Cash on Delivery' && (
                  <div className="p-3.5 rounded-md border border-[#E5E4E0] bg-[#FAFAFA] text-xs text-[#63625E] leading-relaxed">
                    Pay <span className="font-semibold text-[#141413]">{formatPkr(grandTotal)}</span> in cash to the courier when your parcel arrives.
                  </div>
                )}
              </div>

              {checkoutError && (
                <p className="text-xs text-red-700" role="alert">
                  {checkoutError}
                </p>
              )}
            </form>
          )}
        </div>

        {/* Footer Totals & Action */}
        {cart.length > 0 && step !== 'confirmed' && (
          <div className="p-5 border-t border-[#E5E4E0] bg-[#FAFAFA] space-y-3">
            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-[#63625E]">
                <span>Subtotal</span>
                <span>{formatPkr(subtotal)}</span>
              </div>
              {discountTotal > 0 && (
                <div className="flex justify-between text-[#1B4332] font-medium">
                  <span>Promo ({config.promoCode})</span>
                  <span>-{formatPkr(discountTotal)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#63625E]">
                <span>Shipping</span>
                <span>{shippingFee === 0 ? 'Free' : formatPkr(shippingFee)}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-[#141413] pt-1.5 border-t border-[#E5E4E0]">
                <span>Total</span>
                <span>{formatPkr(grandTotal)}</span>
              </div>
            </div>

            {step === 'bag' || !isClerkVerified ? (
              <div className="space-y-2">
                {!isClerkVerified && (
                  <p className="text-[11px] text-[#63625E] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#1B4332] shrink-0" aria-hidden="true" />
                    <span>Sign up with Clerk to unlock checkout and place your order.</span>
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleOpenCheckout}
                  className="w-full min-h-[46px] rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-sm font-semibold cursor-pointer"
                >
                  {isClerkVerified ? 'Proceed to Checkout' : 'Sign Up to Checkout'}
                </button>
                <a
                  href={buildWhatsappUrl(
                    config.whatsappNumber,
                    buildCartWhatsappMessage(
                      cart,
                      (prod) => getEffectivePrice(prod, config.globalDiscountPercent),
                      subtotal,
                      discountTotal,
                      shippingFee,
                      grandTotal,
                      codeMatches ? config.promoCode : undefined
                    )
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[42px] rounded-md border border-[#E5E4E0] bg-white hover:border-[#141413] text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
                  <span>Order Bag via WhatsApp</span>
                </a>
              </div>
            ) : (
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="min-h-[44px] px-4 rounded-md border border-[#E5E4E0] bg-white text-xs font-semibold text-[#141413] cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="kova-checkout-form"
                  disabled={placing}
                  className="flex-1 min-h-[44px] rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  {placing ? 'Placing Order...' : `Place Order (${formatPkr(grandTotal)})`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

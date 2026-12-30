import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Heart,
  LogOut,
  Package,
  RotateCcw,
  ShieldCheck,
  Truck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { Show, UserButton } from '@clerk/react';
import { useAuth } from '../contexts/AuthContext';
import { useKovaClerk } from '../contexts/ClerkContext';
import { useStore } from '../contexts/StoreContext';
import { formatPkr } from '../data/catalog';
import { Order } from '../types/store';

interface AuthViewProps {
  onBackToShop: () => void;
  onTrackOrder: (orderNumber: string) => void;
  onOpenAdmin: () => void;
  onOpenWishlist: () => void;
}

export function AuthView({
  onBackToShop,
  onTrackOrder,
  onOpenAdmin,
  onOpenWishlist,
}: AuthViewProps) {
  const {
    user,
    account,
    isAdmin,
    signInWithGoogle,
    signOutUser,
    updateProfileDetails,
  } = useAuth();
  const clerk = useKovaClerk();
  const { orders, activeProducts, wishlistIds, addToCart, showToast } = useStore();

  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [form, setForm] = useState({
    displayName: '',
    phone: '',
    address: '',
    city: '',
    postalCode: '',
  });
  const [saving, setSaving] = useState(false);
  const [submittingAuth, setSubmittingAuth] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  const pendingProfileRef = useRef<{
    displayName: string;
    phone: string;
    address: string;
    city: string;
    postalCode: string;
  } | null>(null);

  useEffect(() => {
    if (account && !pendingProfileRef.current) {
      setForm({
        displayName: account.displayName || '',
        phone: account.phone || '',
        address: account.address || '',
        city: account.city || '',
        postalCode: account.postalCode || '',
      });
    }
  }, [account]);

  // Apply pre-filled registration shipping details right after Google account creation
  useEffect(() => {
    const pending = pendingProfileRef.current;
    if (!pending || !user?.emailVerified || !account) return;
    pendingProfileRef.current = null;
    void updateProfileDetails(pending)
      .then(() => {
        showToast('Account registered and shipping details saved.');
      })
      .catch(() => {
        // Non-fatal if user edits later
      });
  }, [user, account, updateProfileDetails, showToast]);

  const myOrders = user
    ? orders.filter((o) => o.customerUid === user.uid || o.customerEmail === user.email)
    : [];

  const handleReorder = (ord: Order) => {
    let added = 0;
    for (const item of ord.items) {
      const prod = activeProducts.find((p) => p.id === item.productId);
      if (prod && prod.stock > 0) {
        addToCart(prod, item.size, item.color, item.quantity);
        added += 1;
      }
    }
    if (added > 0) {
      showToast(`Added ${added} item${added === 1 ? '' : 's'} from ${ord.orderNumber} to your bag.`);
    } else {
      showToast('Items from that order are currently out of stock.');
    }
  };

  const handleRegisterWithGoogle = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmittingAuth(true);
    const hasCustomDetails =
      form.displayName.trim() ||
      form.phone.trim() ||
      form.address.trim() ||
      form.city.trim() ||
      form.postalCode.trim();
    if (hasCustomDetails) {
      pendingProfileRef.current = { ...form };
    }
    try {
      const signed = await signInWithGoogle();
      if (!signed) {
        pendingProfileRef.current = null;
      }
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleSignInWithGoogle = async () => {
    setErrorMsg(null);
    setSubmittingAuth(true);
    try {
      await signInWithGoogle();
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setSavedBanner(false);
    try {
      await updateProfileDetails(form);
      setSavedBanner(true);
      showToast('Account and shipping profile saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E4E0] pb-5">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1B4332]">
            KOVA Atelier Membership
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-semibold text-[#141413] mt-1">
            {user ? 'Member Account & Order Hub' : 'Create Account or Sign In'}
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToShop}
          className="h-10 px-4 rounded-md border border-[#E5E4E0] bg-white hover:border-[#141413] text-xs font-semibold text-[#141413] inline-flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Continue Shopping</span>
        </button>
      </div>

      {clerk.enabled && (
        <div className="bg-white border border-[#E5E4E0] rounded-lg p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <Show when="signed-out">
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B4332]">
                Instant Account Sign-In
              </p>
              <p className="text-sm font-semibold text-[#141413]">
                Sign in or create your KOVA Atelier account with Clerk
              </p>
              <p className="text-xs text-[#63625E]">
                Supports email, password, verification codes, and fast session sync across devices.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => clerk.openAuthModal('sign-in')}
                className="min-h-[40px] px-4 rounded-md border border-[#141413] text-[#141413] hover:bg-[#F3F2EF] text-xs font-semibold cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => clerk.openAuthModal('sign-up')}
                className="min-h-[40px] px-4 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-semibold cursor-pointer"
              >
                Sign Up
              </button>
            </div>
          </Show>
          <Show when="signed-in">
            <div className="flex items-center gap-3 min-w-0">
              <UserButton userProfileMode="modal" />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B4332]">
                  Signed in with Clerk
                </p>
                <p className="text-sm font-semibold text-[#141413] truncate">
                  {clerk.fullName || 'KOVA Member'}
                </p>
                <p className="text-xs text-[#63625E] truncate">{clerk.email}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenAdmin}
                className="min-h-[38px] px-3.5 rounded-md bg-[#141413] hover:bg-[#1B4332] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Admin Panel</span>
              </button>
              <button
                type="button"
                onClick={() => void clerk.signOutClerk()}
                className="min-h-[38px] px-3.5 rounded-md border border-[#E5E4E0] hover:border-[#141413] text-xs font-semibold text-[#141413] cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </Show>
        </div>
      )}

      {!user ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
          {/* Left Form Panel */}
          <div className="lg:col-span-7 min-w-0 bg-white border border-[#E5E4E0] rounded-lg p-4 sm:p-8 space-y-6">
            <div className="grid grid-cols-2 gap-1.5 sm:gap-2 p-1 bg-[#F3F2EF] rounded-md">
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`h-10 px-2 rounded text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#141413] text-white'
                    : 'text-[#63625E] hover:text-[#141413]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Sign Up / Register</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`h-10 px-2 rounded text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#141413] text-white'
                    : 'text-[#63625E] hover:text-[#141413]'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Sign In</span>
              </button>
            </div>

            {mode === 'register' ? (
              <form onSubmit={handleRegisterWithGoogle} className="space-y-4">
                <div className="space-y-1">
                  <h2 className="font-display text-xl font-semibold text-[#141413]">
                    Register Your Shopping Profile
                  </h2>
                  <p className="text-xs text-[#63625E] leading-relaxed">
                    Optionally pre-fill your delivery details below, then confirm securely with
                    your Google account to activate your KOVA Atelier profile.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1 min-w-0">
                    <label htmlFor="reg-name" className="text-xs font-medium text-[#141413]">
                      Full Name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      value={form.displayName}
                      onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                      placeholder="Amina Khalid"
                      className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs focus:outline-none focus:border-[#1B4332]"
                    />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <label htmlFor="reg-phone" className="text-xs font-medium text-[#141413]">
                      Phone Number
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+1 (415) 555-0194"
                      className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs focus:outline-none focus:border-[#1B4332]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="reg-address" className="text-xs font-medium text-[#141413]">
                    Delivery Address (Optional)
                  </label>
                  <input
                    id="reg-address"
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Street address, apartment or suite"
                    className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs focus:outline-none focus:border-[#1B4332]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1 min-w-0">
                    <label htmlFor="reg-city" className="text-xs font-medium text-[#141413]">
                      City
                    </label>
                    <input
                      id="reg-city"
                      type="text"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      placeholder="New York"
                      className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs focus:outline-none focus:border-[#1B4332]"
                    />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <label htmlFor="reg-postal" className="text-xs font-medium text-[#141413]">
                      Postal Code
                    </label>
                    <input
                      id="reg-postal"
                      type="text"
                      value={form.postalCode}
                      onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                      placeholder="10012"
                      className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs focus:outline-none focus:border-[#1B4332]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submittingAuth}
                  className="w-full min-h-[46px] px-6 py-3 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  {submittingAuth ? 'Connecting Google Account...' : 'Create Account with Google'}
                </button>
              </form>
            ) : (
              <div className="space-y-5 py-2">
                <div className="space-y-1">
                  <h2 className="font-display text-xl font-semibold text-[#141413]">
                    Welcome Back
                  </h2>
                  <p className="text-xs text-[#63625E] leading-relaxed">
                    Sign in with your verified Google account to access saved shipping details,
                    order history, wishlists, and store administration (for authorized owners).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submittingAuth}
                  onClick={() => void handleSignInWithGoogle()}
                  className="w-full min-h-[46px] px-6 py-3 rounded-md bg-[#141413] hover:bg-[#1B4332] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  {submittingAuth ? 'Signing In...' : 'Sign In with Google'}
                </button>
              </div>
            )}
          </div>

          {/* Right Benefits Column */}
          <aside className="lg:col-span-5 bg-[#F3F2EF] border border-[#E5E4E0] rounded-lg p-6 sm:p-7 space-y-5">
            <h2 className="font-display text-lg font-semibold text-[#141413]">
              Why Create a KOVA Atelier Account?
            </h2>
            <ul className="space-y-4 text-xs text-[#63625E]">
              <li className="flex items-start gap-3">
                <Truck className="w-4 h-4 text-[#1B4332] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#141413]">Faster Express Checkout</p>
                  <p className="mt-0.5 leading-relaxed">
                    Save your delivery address, city, and phone number once for instant one-click
                    pre-fill at checkout.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Package className="w-4 h-4 text-[#1B4332] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#141413]">Live Order History &amp; Tracking</p>
                  <p className="mt-0.5 leading-relaxed">
                    Follow every order from confirmation through packing and express courier
                    dispatch.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Heart className="w-4 h-4 text-[#1B4332] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#141413]">Cross-Device Wishlist Sync</p>
                  <p className="mt-0.5 leading-relaxed">
                    Keep favorite Men, Women, and Teens pieces synced across sessions and post
                    verified ratings.
                  </p>
                </div>
              </li>
            </ul>
          </aside>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Active Member Banner */}
          <div className="bg-white border border-[#E5E4E0] rounded-lg p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1B4332]">
                {isAdmin ? 'Store Administrator' : 'Verified Member'}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#141413] break-words">
                {account?.displayName || user.displayName}
              </h2>
              <p className="text-xs text-[#63625E] break-all sm:break-normal">{user.email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenWishlist}
                className="min-h-[40px] px-4 py-2 rounded-md border border-[#E5E4E0] bg-white hover:border-[#141413] text-xs font-semibold text-[#141413] inline-flex items-center gap-2 cursor-pointer"
              >
                <Heart className="w-3.5 h-3.5 text-[#1B4332]" aria-hidden="true" />
                <span>Wishlist ({wishlistIds.length})</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="min-h-[40px] px-4 py-2 rounded-md bg-[#141413] hover:bg-[#1B4332] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Admin Dashboard</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="min-h-[40px] px-4 py-2 rounded-md border border-[#E5E4E0] bg-[#FAFAFA] hover:border-[#141413] text-xs font-semibold text-[#141413] inline-flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Shipping Details Form */}
            <form
              onSubmit={handleSaveProfile}
              className="lg:col-span-6 min-w-0 bg-white border border-[#E5E4E0] rounded-lg p-4 sm:p-6 space-y-4"
            >
              <h3 className="font-display text-lg font-semibold text-[#141413]">
                Saved Shipping &amp; Contact Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={form.displayName}
                  onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                  placeholder="Full Name"
                  className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
                />
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Phone Number"
                  className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
                />
              </div>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Street Address"
                className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="City"
                  className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
                />
                <input
                  type="text"
                  value={form.postalCode}
                  onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                  placeholder="Postal Code"
                  className="w-full min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
                />
              </div>
              {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}
              {savedBanner && (
                <p className="text-xs text-[#1B4332] inline-flex items-center gap-1.5 font-medium">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Shipping profile saved.</span>
                </p>
              )}
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] px-5 py-2 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Update Shipping Profile'}
              </button>
            </form>

            {/* Recent Orders */}
            <div className="lg:col-span-6 min-w-0 bg-white border border-[#E5E4E0] rounded-lg p-4 sm:p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-[#141413]">
                Your Order History ({myOrders.length})
              </h3>
              {myOrders.length === 0 ? (
                <p className="text-xs text-[#63625E] leading-relaxed">
                  You have not placed an order under this account yet. Add pieces to your bag or
                  ask the AI Shopping Assistant for recommendations.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E4E0] border border-[#E5E4E0] rounded-md">
                  {myOrders.slice(0, 8).map((ord) => (
                    <div
                      key={ord.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#141413] font-mono">
                          {ord.orderNumber}{' '}
                          <span className="font-sans capitalize text-[#1B4332]">
                            · {ord.status}
                          </span>
                        </p>
                        <p className="text-[#63625E] tabular-nums mt-0.5 break-words">
                          {ord.items.length} item{ord.items.length === 1 ? '' : 's'} ·{' '}
                          {formatPkr(ord.total)} · {ord.paymentMethod}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleReorder(ord)}
                          className="h-8 px-2.5 rounded border border-[#E5E4E0] hover:border-[#1B4332] text-[#1B4332] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          <span>Reorder</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onTrackOrder(ord.orderNumber)}
                          className="h-8 px-3 rounded border border-[#E5E4E0] hover:border-[#141413] font-semibold cursor-pointer"
                        >
                          Track
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

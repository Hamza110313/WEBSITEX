import { FormEvent, useEffect, useState } from 'react';
import { LogOut, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
import { formatPkr } from '../data/catalog';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTrackOrder: (orderNumber: string) => void;
  onOpenAdmin: () => void;
}

export function AccountModal({
  isOpen,
  onClose,
  onTrackOrder,
  onOpenAdmin,
}: AccountModalProps) {
  const {
    user,
    account,
    isAdmin,
    signInWithGoogle,
    signOutUser,
    updateProfileDetails,
  } = useAuth();
  const { orders, showToast } = useStore();

  const [form, setForm] = useState({
    displayName: '',
    phone: '',
    address: '',
    city: '',
    postalCode: '',
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (account) {
      setForm({
        displayName: account.displayName || '',
        phone: account.phone || '',
        address: account.address || '',
        city: account.city || '',
        postalCode: account.postalCode || '',
      });
    }
  }, [account]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const myOrders = user
    ? orders.filter((o) => o.customerUid === user.uid || o.customerEmail === user.email)
    : [];

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      await updateProfileDetails(form);
      showToast('Shipping & registration profile updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Member account and registration"
    >
      <div className="bg-white border border-[#E5E4E0] rounded-lg max-w-2xl w-full p-4 sm:p-6 space-y-6 shadow-2xl max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E4E0] pb-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold text-[#141413]">
              {user ? 'Your KOVA Atelier Account' : 'Register & Sign In'}
            </h2>
            <p className="text-xs text-[#63625E] break-words">
              {user
                ? `${user.email} · ${isAdmin ? 'Store Administrator' : 'Registered Member'}`
                : 'Sign in or register securely with Google for saved shipping, wishlists, and order history.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="w-9 h-9 rounded-md border border-[#E5E4E0] flex items-center justify-center text-[#141413] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {!user ? (
          <div className="py-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-[#F3F2EF] flex items-center justify-center mx-auto text-[#1B4332]">
              <UserIcon className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base font-semibold text-[#141413]">
                Seamless Google Registration &amp; Login
              </h3>
              <p className="text-xs text-[#63625E] leading-relaxed">
                Save your shipping address for faster checkout, sync your wishlist across devices, post verified product reviews, and track deliveries.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="min-h-[44px] px-6 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-sm font-semibold cursor-pointer"
            >
              Continue with Google
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAFAFA] border border-[#E5E4E0] rounded-md p-4">
              <div className="text-xs space-y-0.5 min-w-0">
                <p className="font-semibold text-[#141413] truncate">{account?.displayName || user.displayName}</p>
                <p className="text-[#63625E] break-all sm:break-normal">{user.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdmin();
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-md bg-[#141413] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Open Admin Dashboard</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-md border border-[#E5E4E0] bg-white text-xs font-semibold text-[#141413] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#63625E]">
                Saved Shipping &amp; Registration Details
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
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] px-4 py-2 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Shipping Profile'}
              </button>
            </form>

            <div className="space-y-3 pt-2 border-t border-[#E5E4E0]">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#63625E]">
                Your Recent Orders ({myOrders.length})
              </h3>
              {myOrders.length === 0 ? (
                <p className="text-xs text-[#63625E]">No orders placed under this account yet.</p>
              ) : (
                <div className="divide-y divide-[#E5E4E0] border border-[#E5E4E0] rounded-md">
                  {myOrders.slice(0, 6).map((ord) => (
                    <div key={ord.id} className="p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#141413] font-mono">
                          {ord.orderNumber}{' '}
                          <span className="font-sans capitalize text-[#1B4332]">
                            · {ord.status}
                          </span>
                        </p>
                        <p className="text-[#63625E] tabular-nums">
                          {ord.items.length} item{ord.items.length === 1 ? '' : 's'} ·{' '}
                          {formatPkr(ord.total)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onTrackOrder(ord.orderNumber);
                        }}
                        className="px-3 py-1.5 rounded border border-[#E5E4E0] hover:border-[#141413] font-semibold shrink-0 cursor-pointer"
                      >
                        Track
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

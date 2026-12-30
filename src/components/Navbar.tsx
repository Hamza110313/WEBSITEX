import { FormEvent, useState } from 'react';
import {
  Heart,
  Menu,
  Search,
  ShoppingBag,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { Show, UserButton } from '@clerk/react';
import { useAuth } from '../contexts/AuthContext';
import { useKovaClerk } from '../contexts/ClerkContext';
import { useStore } from '../contexts/StoreContext';
import { StoreView } from '../types/store';

interface NavbarProps {
  onOpenCart: () => void;
  onOpenWishlist: () => void;
  onOpenAccount: () => void;
  onOpenTracking: () => void;
}

const NAV_LINKS: { id: StoreView; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'men', label: 'Men' },
  { id: 'women', label: 'Women' },
  { id: 'kids', label: 'Teens' },
  { id: 'beauty', label: 'Beauty' },
  { id: 'contact', label: 'Contact' },
];

export function Navbar({
  onOpenCart,
  onOpenWishlist,
  onOpenAccount,
  onOpenTracking,
}: NavbarProps) {
  const { user } = useAuth();
  const clerk = useKovaClerk();
  const {
    config,
    cms,
    cart,
    wishlistIds,
    activeView,
    setActiveView,
    searchQuery,
    setSearchQuery,
  } = useStore();

  const [bannerOpen, setBannerOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const cartCount = cart.reduce((s, item) => s + item.quantity, 0);

  const handleNav = (view: StoreView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (
      activeView !== 'home' &&
      activeView !== 'men' &&
      activeView !== 'women' &&
      activeView !== 'kids' &&
      activeView !== 'beauty'
    ) {
      setActiveView('home');
    }
    const el = document.getElementById('catalog-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="sticky top-0 z-40">
      {/* Slim Dismissible Announcement Bar */}
      {bannerOpen &&
        cms?.homepage?.announcementEnabled !== false &&
        (cms?.homepage?.announcementText ?? config.announcementText) && (
          <div className="bg-[#141413] text-[#FAFAFA] min-h-9 py-1.5 px-3 sm:px-4 flex items-center justify-between gap-2 text-[11px] sm:text-xs">
            <span className="hidden sm:block w-6 shrink-0" aria-hidden="true" />
            <p className="flex-1 min-w-0 truncate sm:text-center">
              {cms?.homepage?.announcementText ?? config.announcementText}
            </p>
            <button
              type="button"
              onClick={() => setBannerOpen(false)}
              aria-label="Dismiss announcement"
              className="w-6 h-6 flex items-center justify-center text-[#C9C7C0] hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

      {/* Clean Single-Row Top Bar */}
      <header className="bg-white border-b border-[#E5E4E0]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="lg:hidden w-9 h-9 sm:w-10 sm:h-10 -ml-1 sm:-ml-2 flex items-center justify-center text-[#141413] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="font-display text-xl font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer"
            >
              {cms?.siteContent?.logoUrl ? (
                <img
                  src={cms.siteContent.logoUrl}
                  alt={cms.siteContent.siteName || 'KOVA'}
                  className="h-7 w-auto object-contain"
                />
              ) : (
                <span>{(cms?.siteContent?.siteName || 'KOVA').split(' ')[0]}</span>
              )}
            </button>
          </div>

          {/* Zone 2: Single-Line Navigation Links */}
          <nav
            aria-label="Primary fashion navigation"
            className="hidden lg:flex items-center gap-5 xl:gap-6"
          >
            {NAV_LINKS.map((link) => {
              const active = activeView === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleNav(link.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                    active
                      ? 'text-[#141413] border-b-2 border-[#1B4332]'
                      : 'text-[#63625E] hover:text-[#141413]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Search, Account/Admin, Wishlist, Shopping Bag */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Toggle product search"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-md flex items-center justify-center text-[#141413] hover:bg-[#F3F2EF] transition-colors cursor-pointer"
            >
              <Search className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>

            {clerk.enabled ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <Show when="signed-out">
                  <button
                    type="button"
                    onClick={() => clerk.openAuthModal('sign-in')}
                    className="h-9 px-2.5 sm:px-3 rounded-md text-xs font-medium text-[#141413] hover:bg-[#F3F2EF] whitespace-nowrap transition-colors cursor-pointer"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => clerk.openAuthModal('sign-up')}
                    className="hidden sm:inline-flex h-9 px-3 rounded-md bg-[#141413] hover:bg-[#1B4332] text-white text-xs font-semibold items-center whitespace-nowrap transition-colors cursor-pointer"
                  >
                    Sign Up
                  </button>
                </Show>
                <Show when="signed-in">
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    aria-label="Account profile and orders"
                    className={`hidden xl:inline-flex h-9 px-2.5 rounded-md items-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      activeView === 'auth'
                        ? 'bg-[#F3F2EF] text-[#1B4332] font-semibold'
                        : 'text-[#141413] hover:bg-[#F3F2EF]'
                    }`}
                  >
                    <UserIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Orders</span>
                  </button>
                  <div className="flex items-center">
                    <UserButton userProfileMode="modal" />
                  </div>
                </Show>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAccount}
                aria-label={user ? 'Account profile and orders' : 'Sign in or register'}
                className={`w-9 h-9 sm:w-auto sm:h-10 sm:px-2.5 rounded-md flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === 'auth'
                    ? 'bg-[#F3F2EF] text-[#1B4332] font-semibold'
                    : 'text-[#141413] hover:bg-[#F3F2EF]'
                }`}
              >
                <UserIcon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline max-w-[120px] truncate">
                  {user ? user.displayName?.split(' ')[0] || 'Account' : 'Sign In / Register'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNav('admin')}
              aria-label="Open Admin Panel"
              title="Admin Panel"
              className={`h-9 px-2 sm:px-3 rounded-md inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeView === 'admin'
                  ? 'bg-[#141413] text-white'
                  : 'border border-[#E5E4E0] bg-white text-[#141413] hover:border-[#141413] hover:bg-[#F3F2EF]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Admin Panel</span>
            </button>

            <button
              type="button"
              onClick={onOpenWishlist}
              aria-label={`Wishlist (${wishlistIds.length})`}
              className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-md flex items-center justify-center text-[#141413] hover:bg-[#F3F2EF] transition-colors cursor-pointer"
            >
              <Heart className="w-[18px] h-[18px]" aria-hidden="true" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1 right-1 text-[10px] font-semibold text-[#1B4332] tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping bag (${cartCount} items)`}
              className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">Bag ({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t border-[#E5E4E0] bg-[#FAFAFA] px-3 sm:px-6 lg:px-8 py-3">
            <form
              onSubmit={handleSearchSubmit}
              className="max-w-[1440px] mx-auto flex items-center gap-2 min-w-0"
            >
              <Search className="w-4 h-4 text-[#63625E] shrink-0 hidden sm:block" aria-hidden="true" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search coats, dresses, hoodies, shoes..."
                aria-label="Search fashion catalog"
                className="flex-1 min-w-0 h-10 px-3 rounded-md border border-[#E5E4E0] bg-white text-sm text-[#141413] focus:outline-none focus:border-[#1B4332]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs font-medium text-[#63625E] hover:text-[#141413] px-1.5 sm:px-2 shrink-0 cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="submit"
                className="h-10 px-3 sm:px-4 rounded-md bg-[#141413] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Search
              </button>
            </form>
          </div>
        )}

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E5E4E0] bg-white px-3 sm:px-4 py-4 space-y-2 max-h-[calc(100dvh-5rem)] overflow-y-auto">
            <div className="grid grid-cols-2 gap-2">
              {NAV_LINKS.map((link) => {
                const active = activeView === link.id;
                return (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => handleNav(link.id)}
                    className={`min-h-[44px] px-3 rounded-md text-left text-xs sm:text-sm font-medium truncate transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1B4332] text-white'
                        : 'bg-[#F3F2EF] text-[#141413]'
                    }`}
                  >
                    {link.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleNav('auth')}
                className={`min-h-[44px] px-3 rounded-md text-left text-xs sm:text-sm font-medium truncate transition-colors cursor-pointer ${
                  activeView === 'auth'
                    ? 'bg-[#1B4332] text-white'
                    : 'bg-[#F3F2EF] text-[#141413]'
                }`}
              >
                {user || clerk.isSignedIn ? 'My Account' : 'Sign In / Register'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenTracking();
                }}
                className="min-h-[44px] px-3 rounded-md text-left text-xs sm:text-sm font-medium truncate bg-[#F3F2EF] text-[#141413] cursor-pointer"
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className="min-h-[44px] px-3 rounded-md text-left text-xs sm:text-sm font-semibold truncate bg-[#141413] text-white inline-flex items-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Admin Panel</span>
              </button>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}

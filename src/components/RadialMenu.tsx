import React, { useRef, useState } from 'react';
import gsap from 'gsap';
import { Search, Sparkles, ShoppingBag, Heart, Settings, X, Plus } from 'lucide-react';

interface RadialMenuProps {
  onOpenSearch?: () => void;
  onOpenStylist?: () => void;
  onOpenCart?: () => void;
  onOpenWishlist?: () => void;
  onOpenAdmin?: () => void;
}

export const RadialMenu: React.FC<RadialMenuProps> = ({
  onOpenSearch,
  onOpenStylist,
  onOpenCart,
  onOpenWishlist,
  onOpenAdmin,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemsRef = useRef<HTMLButtonElement[]>([]);

  const menuItems = [
    { id: 'search', label: 'Search Catalog', icon: Search, onClick: onOpenSearch },
    { id: 'stylist', label: 'AI Stylist', icon: Sparkles, onClick: onOpenStylist },
    { id: 'cart', label: 'Shopping Bag', icon: ShoppingBag, onClick: onOpenCart },
    { id: 'wishlist', label: 'Saved Wishlist', icon: Heart, onClick: onOpenWishlist },
    { id: 'admin', label: 'Admin Dashboard', icon: Settings, onClick: onOpenAdmin },
  ];

  const toggleMenu = () => {
    if (!isOpen) {
      setIsOpen(true);
      // Spring out items towards the left and upwards into the viewport
      itemsRef.current.forEach((el, index) => {
        if (!el) return;
        const total = menuItems.length;
        const angle = -Math.PI + (Math.PI / 2) * (index / (total - 1));
        const radius = 110;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;

        gsap.fromTo(
          el,
          { scale: 0, x: 0, y: 0, opacity: 0 },
          {
            scale: 1,
            x,
            y,
            opacity: 1,
            duration: 0.6,
            ease: 'elastic.out(1, 0.5)',
            delay: index * 0.04,
          }
        );
      });
    } else {
      // Reverse animation
      itemsRef.current.forEach((el, index) => {
        if (!el) return;
        gsap.to(el, {
          scale: 0,
          x: 0,
          y: 0,
          opacity: 0,
          duration: 0.4,
          ease: 'expo.in',
          onComplete: () => {
            if (index === menuItems.length - 1) {
              setIsOpen(false);
            }
          },
        });
      });
    }
  };

  return (
    <div ref={containerRef} className="fixed bottom-6 right-6 z-50 select-none">
      <div className="relative flex items-center justify-center">
        {/* Spring-out Radial Menu Items */}
        {menuItems.map((item, index) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              ref={(el) => {
                if (el) itemsRef.current[index] = el;
              }}
              type="button"
              onClick={() => {
                item.onClick?.();
                toggleMenu();
              }}
              title={item.label}
              className="absolute w-12 h-12 rounded-full bg-[#18181B] border border-[#27272A] text-white flex items-center justify-center shadow-xl hover:bg-[#27272A] hover:scale-110 transition-transform cursor-pointer opacity-0 pointer-events-none"
              style={{ pointerEvents: isOpen ? 'auto' : 'none' }}
            >
              <Icon className="w-4 h-4 text-[#22c55e]" />
            </button>
          );
        })}

        {/* Main Glowing Green Trigger Button */}
        <button
          ref={triggerRef}
          type="button"
          onClick={toggleMenu}
          title={isOpen ? 'Close Menu' : 'Open Radial Menu'}
          className="relative z-10 w-16 h-16 rounded-full bg-gradient-to-br from-[#22c55e] to-[#15803d] text-black font-bold flex items-center justify-center shadow-[0_0_30px_rgba(34,197,94,0.4)] hover:shadow-[0_0_40px_rgba(34,197,94,0.7)] hover:scale-105 transition-transform cursor-pointer"
        >
          {isOpen ? (
            <X className="w-6 h-6 text-black stroke-[2.5]" />
          ) : (
            <Plus className="w-6 h-6 text-black stroke-[2.5]" />
          )}
        </button>
      </div>
    </div>
  );
};

import { FormEvent, useEffect, useState } from 'react';
import type { HomepageConfig, Product } from '../../types/store';
import { ImageUploadField } from './AdminUiPrimitives';

interface AdminHomepageTabProps {
  homepage: HomepageConfig;
  products: Product[];
  onSave: (patch: Partial<HomepageConfig>) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function AdminHomepageTab({
  homepage,
  products,
  onSave,
  onNotify,
}: AdminHomepageTabProps) {
  const [form, setForm] = useState<HomepageConfig>(homepage);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(homepage);
  }, [homepage]);

  const toggleProductList = (field: 'featuredProductIds' | 'trendingProductIds', id: string) => {
    setForm((prev) => {
      const list = prev[field] || [];
      const exists = list.includes(id);
      return {
        ...prev,
        [field]: exists ? list.filter((x) => x !== id) : [...list, id].slice(0, 12),
      };
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
      <div className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#141413]">
            Hero Section &amp; Campaign Banner
          </h2>
          <p className="text-xs text-[#63625E]">
            Customize the homepage hero headline, background image, call-to-action buttons, and opening film.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium">Eyebrow Label</label>
            <input
              type="text"
              value={form.heroEyebrow}
              onChange={(e) => setForm({ ...form, heroEyebrow: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Hero Headline</label>
            <input
              type="text"
              required
              value={form.heroTitle}
              onChange={(e) => setForm({ ...form, heroTitle: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">Hero Subtitle</label>
          <textarea
            rows={2}
            value={form.heroSubtitle}
            onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })}
            className="w-full p-3 rounded-md border border-[#E5E4E0] text-xs resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium">Primary Button Text</label>
            <input
              type="text"
              value={form.heroCtaLabel}
              onChange={(e) => setForm({ ...form, heroCtaLabel: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Secondary Button Text</label>
            <input
              type="text"
              value={form.heroSecondaryCtaLabel}
              onChange={(e) => setForm({ ...form, heroSecondaryCtaLabel: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ImageUploadField
            label="Hero Background Image"
            value={form.heroImageUrl}
            onChange={(url) => setForm({ ...form, heroImageUrl: url })}
            onNotify={onNotify}
          />
          <ImageUploadField
            label="Opening Promo Video Poster"
            value={form.promoVideoPosterUrl}
            onChange={(url) => setForm({ ...form, promoVideoPosterUrl: url })}
            onNotify={onNotify}
          />
        </div>
      </div>

      <div className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-4">
        <h3 className="font-display text-base font-semibold text-[#141413]">
          Announcement Bar &amp; Section Visibility
        </h3>
        <div className="space-y-1">
          <label className="text-xs font-medium">Announcement Bar Text</label>
          <input
            type="text"
            value={form.announcementText}
            onChange={(e) => setForm({ ...form, announcementText: e.target.value })}
            className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            { key: 'announcementEnabled', label: 'Show Announcement Bar' },
            { key: 'showPromoVideo', label: 'Show Opening Winter Video' },
            { key: 'showFeaturedCollections', label: 'Show Featured Collections' },
            { key: 'showEditorialLookbook', label: 'Show Editorial Lookbook' },
            { key: 'showShopTheLook', label: 'Show Shop the Look Section' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center gap-2 p-3 rounded-md border border-[#E5E4E0] cursor-pointer"
            >
              <input
                type="checkbox"
                checked={Boolean(form[item.key as keyof HomepageConfig])}
                onChange={(e) =>
                  setForm({ ...form, [item.key]: e.target.checked })
                }
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-[#141413]">
            Curated Featured Products ({form.featuredProductIds.length}/12)
          </h3>
          <div className="max-h-56 overflow-y-auto divide-y divide-[#E5E4E0] border border-[#E5E4E0] rounded-md">
            {products.map((p) => (
              <label
                key={p.id}
                className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-[#FAFAFA]"
              >
                <span className="truncate">{p.name}</span>
                <input
                  type="checkbox"
                  checked={form.featuredProductIds.includes(p.id)}
                  onChange={() => toggleProductList('featuredProductIds', p.id)}
                />
              </label>
            ))}
          </div>
        </div>
        <div className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-[#141413]">
            Trending Products ({form.trendingProductIds.length}/12)
          </h3>
          <div className="max-h-56 overflow-y-auto divide-y divide-[#E5E4E0] border border-[#E5E4E0] rounded-md">
            {products.map((p) => (
              <label
                key={p.id}
                className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-[#FAFAFA]"
              >
                <span className="truncate">{p.name}</span>
                <input
                  type="checkbox"
                  checked={form.trendingProductIds.includes(p.id)}
                  onChange={() => toggleProductList('trendingProductIds', p.id)}
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="min-h-[42px] px-6 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
        >
          {saving ? 'Saving Homepage...' : 'Save Homepage Settings'}
        </button>
      </div>
    </form>
  );
}

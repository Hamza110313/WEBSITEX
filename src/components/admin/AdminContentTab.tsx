import { FormEvent, useEffect, useState } from 'react';
import type { SiteContentConfig } from '../../types/store';
import { ImageUploadField } from './AdminUiPrimitives';

interface AdminContentTabProps {
  content: SiteContentConfig;
  onSave: (patch: Partial<SiteContentConfig>) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function AdminContentTab({ content, onSave, onNotify }: AdminContentTabProps) {
  const [form, setForm] = useState<SiteContentConfig>(content);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(content);
  }, [content]);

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
        <h2 className="font-display text-lg font-semibold text-[#141413]">
          Brand Identity &amp; Logo
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium">Website Name</label>
            <input
              type="text"
              required
              value={form.siteName}
              onChange={(e) => setForm({ ...form, siteName: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <ImageUploadField
            label="Brand Logo (optional)"
            value={form.logoUrl}
            onChange={(url) => setForm({ ...form, logoUrl: url })}
            onNotify={onNotify}
          />
        </div>
      </div>

      <div className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-4">
        <h3 className="font-display text-base font-semibold text-[#141413]">About Us</h3>
        <div className="space-y-1">
          <label className="text-xs font-medium">About Headline</label>
          <input
            type="text"
            value={form.aboutTitle}
            onChange={(e) => setForm({ ...form, aboutTitle: e.target.value })}
            className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium">About Story</label>
          <textarea
            rows={4}
            value={form.aboutBody}
            onChange={(e) => setForm({ ...form, aboutBody: e.target.value })}
            className="w-full p-3 rounded-md border border-[#E5E4E0] text-xs"
          />
        </div>
      </div>

      <div className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-4">
        <h3 className="font-display text-base font-semibold text-[#141413]">
          Contact Information &amp; Footer
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium">Support Email</label>
            <input
              type="email"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Phone Number</label>
            <input
              type="text"
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Store Address</label>
            <input
              type="text"
              value={form.contactAddress}
              onChange={(e) => setForm({ ...form, contactAddress: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Opening Hours</label>
            <input
              type="text"
              value={form.contactHours}
              onChange={(e) => setForm({ ...form, contactHours: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium">Footer Tagline</label>
            <textarea
              rows={2}
              value={form.footerTagline}
              onChange={(e) => setForm({ ...form, footerTagline: e.target.value })}
              className="w-full p-3 rounded-md border border-[#E5E4E0] text-xs resize-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Copyright Text</label>
            <input
              type="text"
              value={form.footerCopyright}
              onChange={(e) => setForm({ ...form, footerCopyright: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-4">
        <h3 className="font-display text-base font-semibold text-[#141413]">Social Links</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium">Instagram URL</label>
            <input
              type="url"
              value={form.instagramUrl}
              onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
              placeholder="https://instagram.com/..."
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Facebook URL</label>
            <input
              type="url"
              value={form.facebookUrl}
              onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
              placeholder="https://facebook.com/..."
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">TikTok URL</label>
            <input
              type="url"
              value={form.tiktokUrl}
              onChange={(e) => setForm({ ...form, tiktokUrl: e.target.value })}
              placeholder="https://tiktok.com/@..."
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-4">
        <h3 className="font-display text-base font-semibold text-[#141413]">
          Legal Policies
        </h3>
        <div className="space-y-1">
          <label className="text-xs font-medium">Privacy Policy</label>
          <textarea
            rows={4}
            value={form.privacyPolicy}
            onChange={(e) => setForm({ ...form, privacyPolicy: e.target.value })}
            className="w-full p-3 rounded-md border border-[#E5E4E0] text-xs"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium">Terms &amp; Conditions</label>
          <textarea
            rows={4}
            value={form.termsAndConditions}
            onChange={(e) => setForm({ ...form, termsAndConditions: e.target.value })}
            className="w-full p-3 rounded-md border border-[#E5E4E0] text-xs"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="min-h-[42px] px-6 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
        >
          {saving ? 'Saving Content...' : 'Save Website Content'}
        </button>
      </div>
    </form>
  );
}

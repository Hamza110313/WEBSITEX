import { FormEvent, useState } from 'react';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { HERO_CAMPAIGN_IMAGE } from '../data/catalog';
import { buildWhatsappUrl } from '../utils/whatsapp';
import { ResilientImage } from './ResilientImage';

export function AboutView({ onShopCollection }: { onShopCollection: () => void }) {
  const { cms } = useStore();
  const content = cms?.siteContent;
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-12 sm:py-16 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch bg-white border border-[#E5E4E0] rounded-lg overflow-hidden">
        <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332]">
              About {content?.siteName || 'KOVA Atelier'}
            </p>
            <h1
              className="font-display text-3xl sm:text-4xl font-semibold text-[#141413] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {content?.aboutTitle ||
                'Architectural tailoring built for everyday longevity across generations.'}
            </h1>
            <p className="text-sm text-[#63625E] leading-relaxed">
              {content?.aboutBody ||
                'Founded as an independent family wardrobe house, KOVA Atelier crafts garments for Men, Women, and Teens from traceable European flax linen, GOTS-certified organic cotton, mulberry silk, and virgin merino wool.'}
            </p>
            <p className="text-sm text-[#63625E] leading-relaxed">
              Every pattern is cut for clean proportion, natural breathability, and easy repair—backed by transparent fabric weights so families can assemble cohesive outfits across every season.
            </p>
          </div>
          <button
            type="button"
            onClick={onShopCollection}
            className="self-start min-h-[44px] px-6 py-3 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-sm font-semibold cursor-pointer"
          >
            Explore All Collections
          </button>
        </div>

        <div className="lg:col-span-6 bg-[#F3F2EF] min-h-[320px]">
          <ResilientImage
            src={HERO_CAMPAIGN_IMAGE}
            alt="KOVA Atelier editorial campaign"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E5E4E0] rounded-lg p-6 space-y-2">
          <p className="text-xs font-semibold text-[#1B4332]">01. Traceable Fibers</p>
          <h2 className="font-display text-lg font-semibold text-[#141413]">
            Natural, certified mills
          </h2>
          <p className="text-xs text-[#63625E] leading-relaxed">
            Partnering directly with family-owned weavers in Biella, Flanders, and Portugal for durable, microplastic-free textiles.
          </p>
        </div>
        <div className="bg-white border border-[#E5E4E0] rounded-lg p-6 space-y-2">
          <p className="text-xs font-semibold text-[#1B4332]">02. Family Sizing</p>
          <h2 className="font-display text-lg font-semibold text-[#141413]">
            Consistent XS to XXL grading
          </h2>
          <p className="text-xs text-[#63625E] leading-relaxed">
            Every silhouette is fit-tested across body types and paired with transparent garment measurements.
          </p>
        </div>
        <div className="bg-white border border-[#E5E4E0] rounded-lg p-6 space-y-2">
          <p className="text-xs font-semibold text-[#1B4332]">03. Direct Pricing</p>
          <h2 className="font-display text-lg font-semibold text-[#141413]">
            No seasonal markups
          </h2>
          <p className="text-xs text-[#63625E] leading-relaxed">
            Shipping directly from our atelier fulfillment centers cuts traditional luxury retail overhead in half.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ContactView() {
  const { config, cms, submitContactMessage } = useStore();
  const content = cms?.siteContent;
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await submitContactMessage(form);
      setSent(true);
      setForm({ name: '', email: '', subject: '', message: '' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 space-y-5 min-w-0">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332]">
          Atelier Concierge
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#141413]">
          Contact Us
        </h1>
        <p className="text-sm text-[#63625E] leading-relaxed">
          Questions about garment sizing, international express shipping, bespoke styling within a budget, or order updates? Message our client care desk directly.
        </p>

        <div className="space-y-3 pt-2 text-xs text-[#141413]">
          <p className="flex items-start gap-2.5">
            <Mail className="w-4 h-4 text-[#1B4332] shrink-0 mt-0.5" aria-hidden="true" />
            <span className="min-w-0 break-all sm:break-normal">
              {content?.contactEmail || 'concierge@kova-atelier.com'}
            </span>
          </p>
          <p className="flex items-start gap-2.5 tabular-nums">
            <Phone className="w-4 h-4 text-[#1B4332] shrink-0 mt-0.5" aria-hidden="true" />
            <span className="min-w-0">
              {content?.contactPhone || '+1 (415) 890-4420'} ·{' '}
              {content?.contactHours || 'Mon–Sat 9:00–19:00'}
            </span>
          </p>
          <p className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-[#1B4332] shrink-0 mt-0.5" aria-hidden="true" />
            <span className="min-w-0">
              {content?.contactAddress || '440 Sutter Street, San Francisco · London · Dubai'}
            </span>
          </p>
        </div>

        <div className="pt-2">
          <a
            href={buildWhatsappUrl(
              config.whatsappNumber,
              `Hello ${config.siteName}, I would like to connect with the Atelier concierge.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto inline-flex min-h-[44px] px-4 sm:px-5 py-2.5 rounded-md bg-[#25D366] hover:bg-[#1FB858] text-[#0B2917] text-xs font-bold items-center justify-center text-center gap-2 transition-colors"
          >
            <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="break-words">Chat Directly on WhatsApp ({config.whatsappNumber})</span>
          </a>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 min-w-0 bg-white border border-[#E5E4E0] rounded-lg p-4 sm:p-8 space-y-4"
      >
        <h2 className="font-display text-xl font-semibold text-[#141413]">
          Send an Inquiry
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Your Name"
            className="w-full min-w-0 h-11 px-3 rounded-md border border-[#E5E4E0] text-sm"
          />
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="Email Address"
            className="w-full min-w-0 h-11 px-3 rounded-md border border-[#E5E4E0] text-sm"
          />
        </div>
        <input
          type="text"
          required
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
          placeholder="Subject (e.g. Sizing Question, Order Inquiry)"
          className="w-full min-w-0 h-11 px-3 rounded-md border border-[#E5E4E0] text-sm"
        />
        <textarea
          rows={4}
          required
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          placeholder="How can our stylists or order desk help you?"
          className="w-full min-w-0 p-3 rounded-md border border-[#E5E4E0] text-sm resize-none"
        />
        {sent && (
          <p className="text-xs font-medium text-[#1B4332]">
            Message delivered. Our concierge will respond by email shortly.
          </p>
        )}
        <button
          type="submit"
          disabled={sending}
          className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
        >
          {sending ? 'Sending...' : 'Send Message'}
        </button>
      </form>
    </div>
  );
}

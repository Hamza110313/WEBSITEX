import { useState } from 'react';
import { ExternalLink, MessageCircle, X } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { buildWhatsappUrl } from '../utils/whatsapp';

const QUICK_TOPICS = [
  'Hello KOVA Atelier, I need help choosing my size.',
  'Hello KOVA Atelier, I would like to check on an order or shipping.',
  'Hello KOVA Atelier, can you help style an outfit within my budget?',
];

export function WhatsAppWidget() {
  const { config } = useStore();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(QUICK_TOPICS[0]);

  const waUrl = buildWhatsappUrl(config.whatsappNumber, message.trim() || QUICK_TOPICS[0]);

  return (
    <div className="fixed bottom-4 left-3 sm:bottom-5 sm:left-5 z-40 flex flex-col items-start gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="WhatsApp Atelier Concierge"
          className="fixed bottom-20 left-3 right-3 sm:static sm:w-[340px] max-h-[calc(100dvh-6.5rem)] overflow-y-auto bg-white border border-[#E5E4E0] rounded-lg shadow-2xl"
        >
          <div className="bg-[#1B4332] text-white px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">WhatsApp Concierge</p>
                <p className="text-[11px] text-[#D8F3DC] truncate tabular-nums">
                  {config.whatsappNumber}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close WhatsApp concierge"
              className="w-8 h-8 rounded flex items-center justify-center text-white/80 hover:text-white shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-4 space-y-3">
            <p className="text-xs text-[#63625E] leading-relaxed">
              Chat directly with a {config.siteName} stylist for sizing advice, quick orders, or
              delivery updates on WhatsApp.
            </p>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#63625E]">
                Quick Topics
              </p>
              <div className="flex flex-col gap-1.5">
                {QUICK_TOPICS.map((topic, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setMessage(topic)}
                    className={`text-left text-xs px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                      message === topic
                        ? 'border-[#1B4332] bg-[#F3F2EF] text-[#141413] font-medium'
                        : 'border-[#E5E4E0] bg-white text-[#63625E] hover:border-[#141413]'
                    }`}
                  >
                    {topic.replace('Hello KOVA Atelier, ', '')}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="wa-widget-msg" className="text-[11px] font-medium text-[#63625E]">
                Your Message
              </label>
              <textarea
                id="wa-widget-msg"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full p-2.5 rounded-md border border-[#E5E4E0] text-xs text-[#141413] focus:outline-none focus:border-[#1B4332] resize-none"
              />
            </div>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[42px] px-4 py-2.5 rounded-md bg-[#25D366] hover:bg-[#1FB858] text-[#0B2917] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Start Chat on WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Close WhatsApp chat' : 'Chat on WhatsApp'}
        className="h-11 sm:h-12 w-11 sm:w-auto sm:px-4 rounded-full bg-[#25D366] hover:bg-[#1FB858] text-[#0B2917] shadow-lg border border-black/10 inline-flex items-center justify-center gap-2 text-xs font-bold transition-transform hover:scale-[1.02] cursor-pointer"
      >
        <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">WhatsApp</span>
      </button>
    </div>
  );
}

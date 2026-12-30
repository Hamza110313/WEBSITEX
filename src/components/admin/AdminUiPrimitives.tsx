import { ChangeEvent, useState } from 'react';
import { AlertTriangle, Upload, X } from 'lucide-react';
import { adminApi } from '../../utils/adminApi';
import { ResilientImage } from '../ResilientImage';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-confirm-title"
    >
      <div className="bg-white border border-[#E5E4E0] rounded-lg max-w-md w-full p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {destructive && (
              <div className="w-9 h-9 rounded-full bg-red-50 text-red-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              </div>
            )}
            <h3 id="admin-confirm-title" className="font-display text-lg font-semibold text-[#141413]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-md hover:bg-[#F3F2EF] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs sm:text-sm text-[#63625E] leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-[38px] px-4 rounded-md border border-[#E5E4E0] hover:border-[#141413] text-xs font-semibold text-[#141413] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`min-h-[38px] px-4 rounded-md text-xs font-semibold text-white cursor-pointer disabled:opacity-50 ${
              destructive ? 'bg-red-700 hover:bg-red-800' : 'bg-[#1B4332] hover:bg-[#143326]'
            }`}
          >
            {busy ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  placeholder?: string;
  onNotify?: (msg: string) => void;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  placeholder = '/assets/... or https://...',
  onNotify,
}: ImageUploadFieldProps) {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/avif'].includes(file.type)) {
      onNotify?.('Please select a PNG, JPEG, WebP, or AVIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onNotify?.('Image must be 5 MB or smaller.');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const res = await adminApi.uploadImage(dataUrl);
      onChange(res.url);
      onNotify?.('Image uploaded and verified.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-2.5 rounded-md border border-[#E5E4E0] bg-[#FAFAFA] space-y-2 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#141413] truncate">{label}</span>
        <label className="min-h-[30px] px-2.5 py-1 rounded border border-[#E5E4E0] bg-white hover:border-[#141413] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer">
          <Upload className="w-3 h-3" aria-hidden="true" />
          <span>{uploading ? 'Uploading...' : 'Upload'}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/avif"
            disabled={uploading}
            onChange={(e) => void handleFile(e)}
            className="sr-only"
          />
        </label>
      </div>
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-12 h-10 rounded bg-[#F3F2EF] overflow-hidden border border-[#E5E4E0] shrink-0">
          {value ? (
            <ResilientImage src={value} alt={label} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[9px] text-[#9E9C95]">
              None
            </div>
          )}
        </div>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 min-w-0 h-8 px-2.5 rounded border border-[#E5E4E0] bg-white text-[11px]"
        />
      </div>
    </div>
  );
}

export function StatusBadge({
  tone,
  children,
}: {
  tone: 'green' | 'amber' | 'red' | 'neutral' | 'dark' | 'blue';
  children: React.ReactNode;
}) {
  const styles: Record<typeof tone, string> = {
    green: 'bg-[#D8F3DC]/70 text-[#1B4332] border-[#B7E4C7]',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    blue: 'bg-sky-50 text-sky-800 border-sky-200',
    dark: 'bg-[#141413] text-white border-[#141413]',
    neutral: 'bg-[#F3F2EF] text-[#63625E] border-[#E5E4E0]',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap ${styles[tone]}`}
    >
      {children}
    </span>
  );
}

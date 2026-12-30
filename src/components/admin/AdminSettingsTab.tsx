import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { Download, Lock, ShieldCheck, Upload } from 'lucide-react';
import type { AdminSessionInfo, AiRecommendationMode, StoreConfig } from '../../types/store';
import { adminApi } from '../../utils/adminApi';

interface AdminSettingsTabProps {
  config: StoreConfig;
  sessionInfo: AdminSessionInfo;
  onSaveSettings: (patch: Partial<StoreConfig>) => Promise<void>;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => Promise<number>;
  onNotify: (msg: string) => void;
}

export function AdminSettingsTab({
  config,
  sessionInfo,
  onSaveSettings,
  onExportBackup,
  onImportBackup,
  onNotify,
}: AdminSettingsTabProps) {
  const [form, setForm] = useState({
    siteName: config.siteName,
    shippingFee: config.shippingFee,
    freeShippingThreshold: config.freeShippingThreshold,
    whatsappNumber: config.whatsappNumber,
    aiAssistantEnabled: config.aiAssistantEnabled,
    aiRecommendationMode: config.aiRecommendationMode,
    aiWelcomeMessage: config.aiWelcomeMessage,
  });
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupStatus, setBackupStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm({
      siteName: config.siteName,
      shippingFee: config.shippingFee,
      freeShippingThreshold: config.freeShippingThreshold,
      whatsappNumber: config.whatsappNumber,
      aiAssistantEnabled: config.aiAssistantEnabled,
      aiRecommendationMode: config.aiRecommendationMode,
      aiWelcomeMessage: config.aiWelcomeMessage,
    });
  }, [
    config.siteName,
    config.shippingFee,
    config.freeShippingThreshold,
    config.whatsappNumber,
    config.aiAssistantEnabled,
    config.aiRecommendationMode,
    config.aiWelcomeMessage,
  ]);

  const handleSaveStore = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings(form);
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSaving(true);
    try {
      await adminApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      onNotify('Administrator password updated and other sessions signed out.');
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleBackupFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupStatus(null);
    setBackupBusy(true);
    try {
      const text = await file.text();
      const count = await onImportBackup(text);
      setBackupStatus({ kind: 'ok', text: `Successfully imported ${count} record(s).` });
    } catch (err) {
      setBackupStatus({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to import backup file.',
      });
    } finally {
      setBackupBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => void handleSaveStore(e)}
        className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-5"
      >
        <div>
          <h2 className="font-display text-lg font-semibold text-[#141413]">
            Store Shipping, Support &amp; Stylist Settings
          </h2>
          <p className="text-xs text-[#63625E]">
            Configure delivery thresholds, WhatsApp concierge number, and shopping assistant behavior.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium">Store Name</label>
            <input
              type="text"
              value={form.siteName}
              onChange={(e) => setForm({ ...form, siteName: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Shipping Fee (PKR)</label>
            <input
              type="number"
              min={0}
              value={form.shippingFee}
              onChange={(e) => setForm({ ...form, shippingFee: Number(e.target.value) })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Free Shipping Over (PKR)</label>
            <input
              type="number"
              min={0}
              value={form.freeShippingThreshold}
              onChange={(e) =>
                setForm({ ...form, freeShippingThreshold: Number(e.target.value) })
              }
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">WhatsApp Concierge</label>
            <input
              type="text"
              value={form.whatsappNumber}
              onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
            />
          </div>
        </div>

        <div className="border-t border-[#E5E4E0] pt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={form.aiAssistantEnabled}
                onChange={(e) => setForm({ ...form, aiAssistantEnabled: e.target.checked })}
              />
              <span>Enable Shopping Assistant Widget on Storefront</span>
            </label>
            <select
              value={form.aiRecommendationMode}
              onChange={(e) =>
                setForm({
                  ...form,
                  aiRecommendationMode: e.target.value as AiRecommendationMode,
                })
              }
              className="h-9 px-3 rounded-md border border-[#E5E4E0] bg-white text-xs"
            >
              <option value="balanced">Mode: Balanced</option>
              <option value="budget-first">Mode: Budget First</option>
              <option value="trending-first">Mode: Trending First</option>
              <option value="new-arrivals">Mode: New Arrivals</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Assistant Welcome Message</label>
            <textarea
              rows={2}
              value={form.aiWelcomeMessage}
              onChange={(e) => setForm({ ...form, aiWelcomeMessage: e.target.value })}
              className="w-full p-3 rounded-md border border-[#E5E4E0] text-xs resize-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] px-5 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Admin Security & Session */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-[#141413]">
              Active Security Session
            </h3>
          </div>
          <div className="space-y-1.5 text-[#63625E]">
            <p>
              Signed in as: <strong className="text-[#141413]">{sessionInfo.adminEmail}</strong>
            </p>
            <p>
              Credential source:{' '}
              <strong className="text-[#141413]">
                {sessionInfo.authProvider === 'clerk'
                  ? 'Clerk Verified Session'
                  : sessionInfo.credentialSource === 'env'
                    ? sessionInfo.credentialMode === 'password'
                      ? 'Server Environment Variable (ADMIN_PASSWORD)'
                      : 'Server Environment Variable (ADMIN_PASSWORD_HASH)'
                    : 'Server-Stored Hashed Password'}
              </strong>
            </p>
            <p>
              Auto-expiry: {sessionInfo.idleTimeoutMinutes ?? 30} min inactive /{' '}
              {sessionInfo.absoluteTimeoutHours ?? 8} hr max lifetime
            </p>
            {sessionInfo.session?.expiresAt && (
              <p>
                Current session expires:{' '}
                {new Date(sessionInfo.session.expiresAt).toLocaleString()}
              </p>
            )}
          </div>
        </div>

        <form
          onSubmit={(e) => void handlePasswordChange(e)}
          className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#1B4332]" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-[#141413]">
              Change Admin Password
            </h3>
          </div>
          {sessionInfo.authProvider === 'clerk' ? (
            <p className="text-xs text-[#63625E] leading-relaxed">
              You are signed in via <strong>Clerk</strong>. Manage your password, email, and
              two-factor security from your Clerk profile avatar in the navigation bar.
            </p>
          ) : sessionInfo.credentialSource === 'env' ? (
            sessionInfo.credentialMode === 'password' ? (
              <p className="text-xs text-[#63625E] leading-relaxed">
                Your admin login is managed via the{' '}
                <span className="font-mono">ADMIN_EMAIL</span> and{' '}
                <span className="font-mono">ADMIN_PASSWORD</span> environment variables. To change
                it, update <span className="font-mono">ADMIN_PASSWORD</span> in your hosting
                Environment Variables (no hash or <span className="font-mono">AUTH_SECRET</span>{' '}
                needed) and redeploy.
              </p>
            ) : (
              <p className="text-xs text-[#63625E] leading-relaxed">
                Your admin password is managed via the{' '}
                <span className="font-mono">ADMIN_PASSWORD_HASH</span> environment variable. To
                rotate it, update your Vercel Environment Variables (or switch to{' '}
                <span className="font-mono">ADMIN_PASSWORD</span>) and trigger a fresh redeploy.
              </p>
            )
          ) : (
            <>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
              />
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 10 chars, letters & numbers)"
                className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-xs"
              />
              {pwError && <p className="text-xs text-red-700">{pwError}</p>}
              <button
                type="submit"
                disabled={pwSaving}
                className="h-9 px-4 rounded-md bg-[#141413] hover:bg-[#1B4332] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {pwSaving ? 'Updating...' : 'Update Password'}
              </button>
            </>
          )}
        </form>
      </div>

      {/* Backup & Restore (JSON) */}
      <div className="bg-white border border-[#E5E4E0] rounded-lg p-5 space-y-3">
        <div>
          <h3 className="font-display text-base font-semibold text-[#141413]">
            Backup &amp; Restore (JSON)
          </h3>
          <p className="text-xs text-[#63625E] leading-relaxed">
            Download a portable JSON backup of your store settings, homepage, website content,
            categories, banners, outfits, coupons, and product overrides. No passwords or secrets
            are ever included in backups.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export JSON Backup</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleBackupFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={backupBusy}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-md border border-[#E5E4E0] hover:border-[#1B4332] disabled:opacity-50 text-[#141413] text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{backupBusy ? 'Importing...' : 'Import JSON Backup'}</span>
          </button>
        </div>

        {backupStatus && (
          <p
            role="status"
            className={`text-xs ${
              backupStatus.kind === 'ok' ? 'text-[#1B4332]' : 'text-red-700'
            }`}
          >
            {backupStatus.text}
          </p>
        )}
      </div>
    </div>
  );
}

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Show, UserButton } from '@clerk/react';
import { ArrowLeft, Eye, EyeOff, Lock, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import type { AdminSessionInfo } from '../../types/store';
import { AdminApiError, adminApi } from '../../utils/adminApi';
import { useKovaClerk } from '../../contexts/ClerkContext';
import { ADMIN_STORAGE_KEYS, isPlainObject, safeGetItem } from '../../lib/storage';

interface AdminLoginPageProps {
  initialSession: AdminSessionInfo | null;
  onAuthenticated: (session: AdminSessionInfo) => void;
  onBackToStore: () => void;
}

export function AdminLoginPage({
  initialSession,
  onAuthenticated,
  onBackToStore,
}: AdminLoginPageProps) {
  const clerk = useKovaClerk();
  const [sessionState, setSessionState] = useState<AdminSessionInfo | null>(initialSession);
  const [email, setEmail] = useState(initialSession?.adminEmail || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkingSession, setCheckingSession] = useState(false);
  const [error, setError] = useState<string | null>(initialSession?.configError || null);
  const [clerkNotice, setClerkNotice] = useState<string | null>(
    initialSession?.clerkError || null
  );
  const [retryCountdown, setRetryCountdown] = useState(0);

  // Restore non-sensitive last-used email hint post-mount (never passwords or tokens)
  useEffect(() => {
    const hint = safeGetItem<Record<string, unknown>>(ADMIN_STORAGE_KEYS.sessionHint, {}, {
      validate: isPlainObject,
    });
    if (typeof hint.email === 'string' && hint.email.trim()) {
      setEmail((prev) => prev || String(hint.email));
    }
  }, []);

  const refreshSessionState = useCallback(async () => {
    setCheckingSession(true);
    setError(null);
    setClerkNotice(null);
    try {
      const info = await adminApi.getSession();
      setSessionState(info);
      if (info.adminEmail) setEmail((prev) => prev || info.adminEmail);
      setError(info.configError || null);
      setClerkNotice(info.clerkError || null);
      if (info.authenticated) onAuthenticated(info);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 404) {
        setError(
          'Authentication API endpoint was not found (404). Please ensure the backend deployment is configured properly.'
        );
      } else {
        setError('Unable to reach the authentication server. Please try again.');
      }
    } finally {
      setCheckingSession(false);
    }
  }, [onAuthenticated]);

  useEffect(() => {
    if (initialSession) {
      setSessionState(initialSession);
      if (initialSession.adminEmail) setEmail((prev) => prev || initialSession.adminEmail);
      if (initialSession.configError) setError(initialSession.configError);
      if (initialSession.clerkError) setClerkNotice(initialSession.clerkError);
      return;
    }
    void refreshSessionState();
  }, [initialSession, refreshSessionState]);

  // Automatically verify Clerk token with backend as soon as user signs into Clerk
  useEffect(() => {
    if (!clerk.enabled || !clerk.loaded || !clerk.isSignedIn) return;
    void refreshSessionState();
  }, [clerk.enabled, clerk.loaded, clerk.isSignedIn, clerk.userId, refreshSessionState]);

  useEffect(() => {
    if (retryCountdown <= 0) return;
    const t = window.setInterval(() => {
      setRetryCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [retryCountdown]);

  const configError = sessionState?.configError || null;
  const needsSetup = Boolean(sessionState?.needsSetup) && !configError;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail && !password) {
      setError('Please enter both your administrator email and password.');
      return;
    }
    if (!trimmedEmail) {
      setError('Please enter your administrator email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    if (configError) {
      setError(configError);
      return;
    }

    if (needsSetup) {
      if (password.length < 10) {
        setError('Please choose a strong password of at least 10 characters.');
        return;
      }
      if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        setError('Password must contain both letters and numbers.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const info = needsSetup
        ? await adminApi.setup(trimmedEmail, password)
        : await adminApi.login(trimmedEmail, password);
      if (info.authenticated) {
        setPassword('');
        setConfirmPassword('');
        onAuthenticated(info);
      } else {
        setError('Authentication failed. Please check your credentials.');
      }
    } catch (err) {
      if (err instanceof AdminApiError) {
        setError(err.message);
        if (err.retryAfterSec && err.retryAfterSec > 0) {
          setRetryCountdown(err.retryAfterSec);
        }
      } else {
        setError('Unable to complete sign-in. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col justify-between px-4 py-8">
      <div className="max-w-md w-full mx-auto flex-1 flex flex-col justify-center">
        <button
          type="button"
          onClick={onBackToStore}
          className="self-start mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#63625E] hover:text-[#141413] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to KOVA Storefront</span>
        </button>

        <div className="bg-white border border-[#E5E4E0] rounded-lg p-6 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-md bg-[#1B4332] text-white flex items-center justify-center">
              {needsSetup ? (
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B4332] pt-1">
              KOVA Atelier · Secure Portal
            </p>
            <h1 className="font-display text-2xl font-semibold text-[#141413]">
              {needsSetup ? 'Set Up Admin Password' : 'Administrator Sign In'}
            </h1>
            <p className="text-xs text-[#63625E] leading-relaxed">
              {needsSetup
                ? 'First-time setup: create a strong password for the configured administrator account, or sign in with Clerk below.'
                : 'Sign in with Clerk or your administrator email and password to manage products, orders, customers, storefront content, and analytics.'}
            </p>
          </div>

          {clerk.enabled && (
            <div className="border border-[#E5E4E0] bg-[#FAFAFA] rounded-lg p-4 space-y-3">
              <Show when="signed-out">
                <p className="text-xs font-semibold text-[#141413]">
                  Quick Sign-In with Clerk
                </p>
                <button
                  type="button"
                  onClick={() => clerk.openAuthModal('sign-in')}
                  className="w-full min-h-[42px] rounded-md bg-[#141413] hover:bg-[#1B4332] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Continue with Clerk
                </button>
              </Show>

              <Show when="signed-in">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserButton userProfileMode="modal" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#141413] truncate">
                        {clerk.fullName || 'Clerk User'}
                      </p>
                      <p className="text-[11px] text-[#63625E] truncate">{clerk.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void clerk.signOutClerk()}
                    className="h-8 px-2.5 rounded border border-[#E5E4E0] bg-white hover:border-[#141413] text-[11px] font-semibold text-[#141413] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>

                {clerkNotice ? (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded p-2.5 leading-relaxed">
                    {clerkNotice}
                  </p>
                ) : (
                  <button
                    type="button"
                    disabled={checkingSession}
                    onClick={() => void refreshSessionState()}
                    className="w-full h-9 rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${checkingSession ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>
                      {checkingSession ? 'Verifying Clerk Session...' : 'Enter Dashboard with Clerk'}
                    </span>
                  </button>
                )}
              </Show>
            </div>
          )}

          {clerk.enabled && (
            <div className="flex items-center gap-3 text-[11px] text-[#9E9C95]">
              <span className="flex-1 h-px bg-[#E5E4E0]" />
              <span>or use email &amp; password</span>
              <span className="flex-1 h-px bg-[#E5E4E0]" />
            </div>
          )}

          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-4"
            autoComplete="on"
            noValidate
          >
            <div className="space-y-1.5">
              <label htmlFor="admin-email" className="block text-xs font-semibold text-[#141413]">
                Administrator Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="w-full h-11 px-3 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-[#141413]"
              >
                {needsSetup ? 'Create Password (min. 10 chars, letters & numbers)' : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full h-11 pl-3 pr-10 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#63625E] hover:text-[#141413] p-1 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {needsSetup && (
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-xs font-semibold text-[#141413]"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full h-11 px-3 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed space-y-2"
              >
                <p>{error}</p>
                {retryCountdown > 0 && (
                  <span className="block font-mono font-semibold">
                    Retry available in {retryCountdown}s
                  </span>
                )}
                {configError && (
                  <button
                    type="button"
                    disabled={checkingSession}
                    onClick={() => void refreshSessionState()}
                    className="inline-flex items-center gap-1.5 font-semibold text-red-900 underline cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${checkingSession ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{checkingSession ? 'Checking...' : 'Check Again'}</span>
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || retryCountdown > 0 || !sessionState || Boolean(configError)}
              className="w-full min-h-[44px] rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting
                ? needsSetup
                  ? 'Saving Admin Password...'
                  : 'Verifying...'
                : needsSetup
                  ? 'Complete Setup & Enter Dashboard'
                  : 'Sign In to Dashboard'}
            </button>
          </form>

          <p className="text-[11px] text-[#63625E] border-t border-[#E5E4E0] pt-4 leading-relaxed">
            Protected by server-side Clerk / credential verification, HTTP-only session cookies,
            brute-force rate limiting, and automatic idle expiration.
          </p>
        </div>
      </div>

      <p className="text-center text-[11px] text-[#9E9C95] pt-8">
        &copy; {new Date().getFullYear()} KOVA Atelier Store Administration
      </p>
    </div>
  );
}

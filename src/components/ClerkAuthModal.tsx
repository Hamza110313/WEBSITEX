import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AuthenticateWithRedirectCallback, useClerk } from '@clerk/react';
import { useSignIn, useSignUp } from '@clerk/react/legacy';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';

export type ClerkAuthModalMode = 'sign-in' | 'sign-up';

type FlowStep =
  | 'form'
  | 'verify-signup-email'
  | 'verify-signin-email'
  | 'complete-profile'
  | 'reset-request'
  | 'reset-verify';

type OAuthStrategy = 'oauth_google' | 'oauth_github';

function getClerkErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const withErrors = err as {
      errors?: Array<{ longMessage?: string; message?: string; code?: string }>;
      message?: string;
    };
    const first = withErrors.errors?.[0];
    if (first?.longMessage) return first.longMessage;
    if (first?.message) return first.message;
    if (typeof withErrors.message === 'string' && withErrors.message.trim()) {
      return withErrors.message;
    }
  }
  return fallback;
}

function isInsideIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function getCallbackUrl(): string {
  if (typeof window === 'undefined') return '/sso-callback';
  return `${window.location.origin}/sso-callback`;
}

function getCompleteUrl(): string {
  if (typeof window === 'undefined') return '/';
  const { origin, pathname, search } = window.location;
  if (
    pathname.startsWith('/sign-in') ||
    pathname.startsWith('/sign-up') ||
    pathname.startsWith('/sso-callback')
  ) {
    return `${origin}/`;
  }
  return `${origin}${pathname}${search}`;
}

interface ClerkAuthFormProps {
  mode: ClerkAuthModalMode;
  onSwitchMode: (next: ClerkAuthModalMode) => void;
  onAuthenticated: () => void;
}

function ClerkAuthForm({ mode, onSwitchMode, onAuthenticated }: ClerkAuthFormProps) {
  const clerk = useClerk();
  const { isLoaded: signInLoaded, signIn, setActive: setSignInActive } = useSignIn();
  const { isLoaded: signUpLoaded, signUp, setActive: setSignUpActive } = useSignUp();

  const ready = Boolean(signInLoaded && signUpLoaded && signIn && signUp);

  const [step, setStep] = useState<FlowStep>('form');
  const [signInMethod, setSignInMethod] = useState<'code' | 'password'>('code');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [code, setCode] = useState('');
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<OAuthStrategy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadTimedOut, setLoadTimedOut] = useState(false);

  // Reset step & transient messages whenever user switches Sign In <-> Sign Up tabs
  useEffect(() => {
    setStep('form');
    setError(null);
    setNotice(null);
    setCode('');
    setMissingFields([]);
  }, [mode]);

  useEffect(() => {
    if (ready) {
      setLoadTimedOut(false);
      return;
    }
    const timer = window.setTimeout(() => setLoadTimedOut(true), 8000);
    return () => window.clearTimeout(timer);
  }, [ready]);

  const finishSession = useCallback(
    async (sessionId: string | null | undefined, source: 'sign-in' | 'sign-up') => {
      if (!sessionId) return false;
      if (source === 'sign-up' && setSignUpActive) {
        await setSignUpActive({ session: sessionId });
      } else if (setSignInActive) {
        await setSignInActive({ session: sessionId });
      } else {
        await clerk.setActive({ session: sessionId });
      }
      onAuthenticated();
      return true;
    },
    [clerk, onAuthenticated, setSignInActive, setSignUpActive]
  );

  const handleMissingSignUpState = useCallback(
    async (resource: NonNullable<typeof signUp>) => {
      if (resource.status === 'complete' && resource.createdSessionId) {
        await finishSession(resource.createdSessionId, 'sign-up');
        return;
      }
      const unverified = resource.unverifiedFields || [];
      if (unverified.includes('email_address')) {
        await resource.prepareEmailAddressVerification({ strategy: 'email_code' });
        setStep('verify-signup-email');
        setNotice(`We sent a 6-digit verification code to ${resource.emailAddress || email}.`);
        return;
      }
      const missing = resource.missingFields || [];
      if (resource.status === 'missing_requirements' && missing.length > 0) {
        setMissingFields(missing);
        setStep('complete-profile');
        setNotice('Please complete the required details below to finish creating your account.');
        return;
      }
      setError('Additional verification is required. Please check your details and try again.');
    },
    [email, finishSession]
  );

  const startEmailCodeSignIn = useCallback(
    async (identifier: string) => {
      if (!signIn) return;
      const attempt = await signIn.create({ identifier });
      if (attempt.status === 'complete' && attempt.createdSessionId) {
        await finishSession(attempt.createdSessionId, 'sign-in');
        return;
      }
      const emailFactor = attempt.supportedFirstFactors?.find(
        (f): f is { strategy: 'email_code'; emailAddressId: string; safeIdentifier: string } =>
          f.strategy === 'email_code' && 'emailAddressId' in f
      );
      if (!emailFactor) {
        setError('Email verification code sign-in is not available for this account.');
        return;
      }
      await signIn.prepareFirstFactor({
        strategy: 'email_code',
        emailAddressId: emailFactor.emailAddressId,
      });
      setCode('');
      setStep('verify-signin-email');
      setNotice(`We sent a 6-digit sign-in code to ${emailFactor.safeIdentifier || identifier}.`);
    },
    [finishSession, signIn]
  );

  const handleSignInSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }

    setSubmitting(true);
    try {
      if (signInMethod === 'code') {
        await startEmailCodeSignIn(trimmedEmail);
      } else {
        if (!password) {
          setError('Please enter your password.');
          return;
        }
        const attempt = await signIn.create({ identifier: trimmedEmail });
        const hasPasswordFactor = attempt.supportedFirstFactors?.some(
          (f) => f.strategy === 'password'
        );
        if (!hasPasswordFactor) {
          const emailFactor = attempt.supportedFirstFactors?.find(
            (f): f is { strategy: 'email_code'; emailAddressId: string; safeIdentifier: string } =>
              f.strategy === 'email_code' && 'emailAddressId' in f
          );
          if (emailFactor) {
            await signIn.prepareFirstFactor({
              strategy: 'email_code',
              emailAddressId: emailFactor.emailAddressId,
            });
            setCode('');
            setStep('verify-signin-email');
            setNotice(
              `This account signs in with a one-time email code. We sent a 6-digit code to ${emailFactor.safeIdentifier || trimmedEmail}.`
            );
            return;
          }
          setError('Password sign-in is not enabled for this account. Try Email Code or Google/GitHub.');
          return;
        }
        const result = await signIn.attemptFirstFactor({
          strategy: 'password',
          password,
        });
        if (result.status === 'complete' && result.createdSessionId) {
          await finishSession(result.createdSessionId, 'sign-in');
          return;
        }
        setError('Additional sign-in verification is required. Please use Email Code instead.');
      }
    } catch (err) {
      setError(getClerkErrorMessage(err, 'Unable to sign in. Please check your details.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!signUp) return;
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (!password || password.length < 8) {
      setError('Please create a password with at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: {
        emailAddress: string;
        password: string;
        firstName?: string;
        lastName?: string;
      } = {
        emailAddress: trimmedEmail,
        password,
      };
      if (firstName.trim()) payload.firstName = firstName.trim();
      if (lastName.trim()) payload.lastName = lastName.trim();

      const res = await signUp.create(payload);
      await handleMissingSignUpState(res);
    } catch (err) {
      setError(getClerkErrorMessage(err, 'Unable to create your account. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySignUpCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!signUp) return;
    setError(null);
    setNotice(null);

    const cleanCode = code.trim();
    if (!cleanCode) {
      setError('Please enter the 6-digit verification code from your email.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await signUp.attemptEmailAddressVerification({ code: cleanCode });
      await handleMissingSignUpState(res);
    } catch (err) {
      setError(getClerkErrorMessage(err, 'Invalid or expired verification code.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySignInCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    setError(null);
    setNotice(null);

    const cleanCode = code.trim();
    if (!cleanCode) {
      setError('Please enter the 6-digit sign-in code from your email.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await signIn.attemptFirstFactor({ strategy: 'email_code', code: cleanCode });
      if (res.status === 'complete' && res.createdSessionId) {
        await finishSession(res.createdSessionId, 'sign-in');
        return;
      }
      setError('Sign-in could not be completed. Please request a new code.');
    } catch (err) {
      setError(getClerkErrorMessage(err, 'Invalid or expired sign-in code.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!signUp) return;
    setError(null);
    setNotice(null);

    setSubmitting(true);
    try {
      const updates: Record<string, string> = {};
      if (missingFields.includes('first_name') && firstName.trim()) {
        updates.firstName = firstName.trim();
      }
      if (missingFields.includes('last_name') && lastName.trim()) {
        updates.lastName = lastName.trim();
      }
      if (missingFields.includes('password') && password) {
        updates.password = password;
      }
      if (missingFields.includes('email_address') && email.trim()) {
        updates.emailAddress = email.trim();
      }
      const res = await signUp.update(updates);
      await handleMissingSignUpState(res);
    } catch (err) {
      setError(getClerkErrorMessage(err, 'Unable to save required account details.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your account email address.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn.create({
        strategy: 'reset_password_email_code',
        identifier: trimmedEmail,
      });
      setCode('');
      setNewPassword('');
      setStep('reset-verify');
      setNotice(`We sent a password reset code to ${trimmedEmail}.`);
    } catch (err) {
      setError(getClerkErrorMessage(err, 'Unable to send reset code for this email.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    setError(null);
    setNotice(null);

    if (!code.trim() || newPassword.length < 8) {
      setError('Enter the 6-digit code and a new password of at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await signIn.attemptFirstFactor({
        strategy: 'reset_password_email_code',
        code: code.trim(),
        password: newPassword,
      });
      if (res.status === 'complete' && res.createdSessionId) {
        await finishSession(res.createdSessionId, 'sign-in');
        return;
      }
      setNotice('Password updated. You can now sign in.');
      setStep('form');
    } catch (err) {
      setError(getClerkErrorMessage(err, 'Unable to reset password. Please check the code.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendSignUpCode = async () => {
    if (!signUp) return;
    setError(null);
    setSubmitting(true);
    try {
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setNotice('A fresh 6-digit verification code has been sent to your email.');
    } catch (err) {
      setError(getClerkErrorMessage(err, 'Unable to resend verification code right now.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOAuth = async (strategy: OAuthStrategy) => {
    if (!signIn || !signUp) return;
    setError(null);
    setNotice(null);
    setOauthLoading(strategy);

    const embedded = isInsideIframe();
    const redirectUrl = getCallbackUrl();
    const redirectUrlComplete = getCompleteUrl();

    try {
      // Open popup synchronously inside click handler to avoid browser popup blockers
      const popup = window.open(
        '',
        'kova-clerk-oauth',
        'width=500,height=640,menubar=no,toolbar=no,status=no'
      );

      if (!popup) {
        if (!embedded) {
          if (mode === 'sign-up') {
            await signUp.authenticateWithRedirect({ strategy, redirectUrl, redirectUrlComplete });
          } else {
            await signIn.authenticateWithRedirect({ strategy, redirectUrl, redirectUrlComplete });
          }
          return;
        }
        setError(
          'Your browser blocked the sign-in popup window. Please allow popups for this site, or sign in with Email & Password below (no popup required).'
        );
        return;
      }

      if (mode === 'sign-up') {
        await signUp.authenticateWithPopup({
          strategy,
          redirectUrl,
          redirectUrlComplete,
          popup,
        });
        const latestSignUp = clerk.client?.signUp ?? signUp;
        const latestSignIn = clerk.client?.signIn ?? signIn;
        if (latestSignIn.status === 'complete' && latestSignIn.createdSessionId) {
          await finishSession(latestSignIn.createdSessionId, 'sign-in');
          return;
        }
        await handleMissingSignUpState(latestSignUp);
      } else {
        await signIn.authenticateWithPopup({
          strategy,
          redirectUrl,
          redirectUrlComplete,
          popup,
        });
        const latestSignIn = clerk.client?.signIn ?? signIn;
        const latestSignUp = clerk.client?.signUp ?? signUp;
        if (latestSignIn.status === 'complete' && latestSignIn.createdSessionId) {
          await finishSession(latestSignIn.createdSessionId, 'sign-in');
          return;
        }
        // Handle brand-new OAuth account that started in Sign In mode
        if (latestSignUp.status === 'complete' && latestSignUp.createdSessionId) {
          await finishSession(latestSignUp.createdSessionId, 'sign-up');
          return;
        }
        if (
          latestSignUp.status === 'missing_requirements' &&
          ((latestSignUp.missingFields && latestSignUp.missingFields.length > 0) ||
            (latestSignUp.unverifiedFields && latestSignUp.unverifiedFields.length > 0))
        ) {
          await handleMissingSignUpState(latestSignUp);
          return;
        }
        setError('Sign-in was canceled or did not complete. Please try again.');
      }
    } catch (err) {
      setError(
        getClerkErrorMessage(
          err,
          `Unable to connect ${strategy === 'oauth_google' ? 'Google' : 'GitHub'}. You can also sign up with Email & Password below.`
        )
      );
    } finally {
      setOauthLoading(null);
    }
  };

  if (!ready) {
    return (
      <div className="py-12 px-4 text-center space-y-3">
        {!loadTimedOut ? (
          <>
            <Loader2
              className="w-6 h-6 text-[#1B4332] animate-spin mx-auto"
              aria-hidden="true"
            />
            <p className="text-xs text-[#63625E]">Loading secure authentication...</p>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold text-[#141413]">
              Authentication is taking longer than expected
            </p>
            <p className="text-xs text-[#63625E] max-w-xs mx-auto leading-relaxed">
              Please check your connection or disable script blockers for Clerk, then try again.
            </p>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      <div className="space-y-1 text-center">
        <div className="w-10 h-10 rounded-md bg-[#1B4332] text-white flex items-center justify-center mx-auto mb-2">
          {step === 'verify-signup-email' || step === 'verify-signin-email' ? (
            <Mail className="w-5 h-5" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          )}
        </div>
        <h2 className="font-display text-xl font-semibold text-[#141413]">
          {step === 'verify-signup-email' || step === 'verify-signin-email'
            ? 'Check Your Email'
            : step === 'complete-profile'
              ? 'Complete Your Profile'
              : step === 'reset-request'
                ? 'Reset Password'
                : step === 'reset-verify'
                  ? 'Set New Password'
                  : mode === 'sign-up'
                    ? 'Create Your KOVA Account'
                    : 'Sign In to KOVA Atelier'}
        </h2>
        <p className="text-xs text-[#63625E]">
          {step === 'verify-signup-email' || step === 'verify-signin-email'
            ? 'Enter the 6-digit verification code sent to your inbox.'
            : step === 'complete-profile'
              ? 'Just one quick step before entering your account.'
              : mode === 'sign-up'
                ? 'Join KOVA Atelier for faster checkout and saved orders.'
                : 'Welcome back. Sign in to access your account.'}
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-md bg-[#EDF5F0] border border-[#C6DFCF] text-xs text-[#1B4332] flex items-start gap-2 leading-relaxed">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
        >
          {error}
        </div>
      )}

      {step === 'form' && (
        <>
          {/* OAuth Buttons (Popup Flow — never navigates iframe to accounts.dev) */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={submitting || oauthLoading !== null}
              onClick={() => void handleOAuth('oauth_google')}
              className="h-10 px-3 rounded-md border border-[#E5E4E0] bg-white hover:border-[#141413] disabled:opacity-50 text-xs font-semibold text-[#141413] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {oauthLoading === 'oauth_google' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
              )}
              <span>Google</span>
            </button>

            <button
              type="button"
              disabled={submitting || oauthLoading !== null}
              onClick={() => void handleOAuth('oauth_github')}
              className="h-10 px-3 rounded-md border border-[#E5E4E0] bg-white hover:border-[#141413] disabled:opacity-50 text-xs font-semibold text-[#141413] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {oauthLoading === 'oauth_github' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55v-2.16c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.23 2.75.11 3.04.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.26 5.67.41.36.78 1.06.78 2.13v3.16c0 .3.21.66.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                </svg>
              )}
              <span>GitHub</span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-[#9E9C95]">
            <span className="flex-1 h-px bg-[#E5E4E0]" />
            <span>or continue with email</span>
            <span className="flex-1 h-px bg-[#E5E4E0]" />
          </div>

          {mode === 'sign-up' ? (
            <form onSubmit={(e) => void handleSignUpSubmit(e)} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="clerk-first-name" className="text-xs font-medium text-[#141413]">
                    First name
                  </label>
                  <input
                    id="clerk-first-name"
                    type="text"
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Hamza"
                    className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="clerk-last-name" className="text-xs font-medium text-[#141413]">
                    Last name
                  </label>
                  <input
                    id="clerk-last-name"
                    type="text"
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Khan"
                    className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="clerk-signup-email" className="text-xs font-medium text-[#141413]">
                  Email address
                </label>
                <input
                  id="clerk-signup-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="clerk-signup-password"
                  className="text-xs font-medium text-[#141413]"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="clerk-signup-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full h-10 pl-3 pr-10 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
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

              <button
                type="submit"
                disabled={submitting || oauthLoading !== null}
                className="w-full min-h-[42px] rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
              </button>

              <p className="text-center text-xs text-[#63625E] pt-1">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => onSwitchMode('sign-in')}
                  className="font-semibold text-[#1B4332] hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={(e) => void handleSignInSubmit(e)} className="space-y-3.5">
              <div className="space-y-1">
                <label htmlFor="clerk-signin-email" className="text-xs font-medium text-[#141413]">
                  Email address
                </label>
                <input
                  id="clerk-signin-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>

              {signInMethod === 'password' && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="clerk-signin-password"
                      className="text-xs font-medium text-[#141413]"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setNotice(null);
                        setStep('reset-request');
                      }}
                      className="text-[11px] font-medium text-[#1B4332] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="clerk-signin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-10 pl-3 pr-10 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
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
              )}

              <button
                type="submit"
                disabled={submitting || oauthLoading !== null}
                className="w-full min-h-[42px] rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>
                  {submitting
                    ? signInMethod === 'code'
                      ? 'Sending Code...'
                      : 'Signing In...'
                    : signInMethod === 'code'
                      ? 'Send Verification Code'
                      : 'Sign In'}
                </span>
              </button>

              <div className="flex flex-col items-center gap-1.5 pt-1 text-xs text-[#63625E]">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setNotice(null);
                    setSignInMethod((prev) => (prev === 'code' ? 'password' : 'code'));
                  }}
                  className="font-medium text-[#141413] hover:text-[#1B4332] hover:underline cursor-pointer"
                >
                  {signInMethod === 'code'
                    ? 'Use password instead'
                    : 'Sign in with email code instead'}
                </button>
                <p>
                  New to KOVA Atelier?{' '}
                  <button
                    type="button"
                    onClick={() => onSwitchMode('sign-up')}
                    className="font-semibold text-[#1B4332] hover:underline cursor-pointer"
                  >
                    Create account
                  </button>
                </p>
              </div>
            </form>
          )}
        </>
      )}

      {(step === 'verify-signup-email' || step === 'verify-signin-email') && (
        <form
          onSubmit={(e) =>
            void (step === 'verify-signup-email'
              ? handleVerifySignUpCode(e)
              : handleVerifySignInCode(e))
          }
          className="space-y-4"
        >
          <div className="space-y-1">
            <label htmlFor="clerk-otp-code" className="text-xs font-medium text-[#141413]">
              6-digit verification code
            </label>
            <input
              id="clerk-otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              className="w-full h-11 px-3 rounded-md border border-[#E5E4E0] text-center font-mono text-lg tracking-[0.25em] focus:outline-none focus:border-[#1B4332]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || code.trim().length < 4}
            className="w-full min-h-[42px] rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{submitting ? 'Verifying...' : 'Verify & Continue'}</span>
          </button>

          <div className="flex items-center justify-between text-xs text-[#63625E]">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setNotice(null);
                setStep('form');
              }}
              className="hover:text-[#141413] underline cursor-pointer"
            >
              Back
            </button>
            {step === 'verify-signup-email' && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleResendSignUpCode()}
                className="font-semibold text-[#1B4332] hover:underline disabled:opacity-50 cursor-pointer"
              >
                Resend code
              </button>
            )}
          </div>
        </form>
      )}

      {step === 'complete-profile' && (
        <form onSubmit={(e) => void handleCompleteProfile(e)} className="space-y-3.5">
          {missingFields.includes('first_name') && (
            <div className="space-y-1">
              <label htmlFor="clerk-complete-first" className="text-xs font-medium text-[#141413]">
                First name
              </label>
              <input
                id="clerk-complete-first"
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
              />
            </div>
          )}
          {missingFields.includes('last_name') && (
            <div className="space-y-1">
              <label htmlFor="clerk-complete-last" className="text-xs font-medium text-[#141413]">
                Last name
              </label>
              <input
                id="clerk-complete-last"
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
              />
            </div>
          )}
          {missingFields.includes('email_address') && (
            <div className="space-y-1">
              <label htmlFor="clerk-complete-email" className="text-xs font-medium text-[#141413]">
                Email address
              </label>
              <input
                id="clerk-complete-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
              />
            </div>
          )}
          {missingFields.includes('password') && (
            <div className="space-y-1">
              <label htmlFor="clerk-complete-pass" className="text-xs font-medium text-[#141413]">
                Create password
              </label>
              <div className="relative">
                <input
                  id="clerk-complete-pass"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter a strong password"
                  className="w-full h-10 pl-3 pr-10 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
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
          )}
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[42px] rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{submitting ? 'Saving...' : 'Complete Sign Up'}</span>
          </button>
        </form>
      )}

      {step === 'reset-request' && (
        <form onSubmit={(e) => void handleResetRequest(e)} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="clerk-reset-email" className="text-xs font-medium text-[#141413]">
              Account email address
            </label>
            <input
              id="clerk-reset-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[42px] rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          >
            {submitting ? 'Sending Reset Code...' : 'Send Reset Code'}
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setNotice(null);
              setStep('form');
            }}
            className="w-full text-xs text-[#63625E] hover:text-[#141413] underline cursor-pointer"
          >
            Back to Sign In
          </button>
        </form>
      )}

      {step === 'reset-verify' && (
        <form onSubmit={(e) => void handleResetVerify(e)} className="space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="clerk-reset-code" className="text-xs font-medium text-[#141413]">
              6-digit reset code
            </label>
            <input
              id="clerk-reset-code"
              type="text"
              inputMode="numeric"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              className="w-full h-10 px-3 rounded-md border border-[#E5E4E0] text-center font-mono text-base tracking-[0.2em] focus:outline-none focus:border-[#1B4332]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="clerk-reset-newpass" className="text-xs font-medium text-[#141413]">
              New password
            </label>
            <div className="relative">
              <input
                id="clerk-reset-newpass"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter a strong password"
                className="w-full h-10 pl-3 pr-10 rounded-md border border-[#E5E4E0] text-sm focus:outline-none focus:border-[#1B4332]"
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
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[42px] rounded-md bg-[#1B4332] hover:bg-[#143326] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          >
            {submitting ? 'Updating Password...' : 'Update Password & Sign In'}
          </button>
        </form>
      )}
    </div>
  );
}

interface ClerkAuthModalProps {
  mode: ClerkAuthModalMode;
  loaded: boolean;
  isSignedIn: boolean;
  onSwitchMode: (next: ClerkAuthModalMode) => void;
  onClose: () => void;
}

export function ClerkAuthModal({
  mode,
  isSignedIn,
  onSwitchMode,
  onClose,
}: ClerkAuthModalProps) {
  useEffect(() => {
    if (isSignedIn) {
      onClose();
    }
  }, [isSignedIn, onClose]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'sign-up' ? 'Create KOVA Atelier account' : 'Sign in to KOVA Atelier'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[440px] my-auto bg-white rounded-xl border border-[#E5E4E0] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#E5E4E0] bg-[#FAFAFA]">
          <div className="flex items-center gap-1 p-0.5 bg-[#EFECE6] rounded-md">
            <button
              type="button"
              onClick={() => onSwitchMode('sign-in')}
              className={`h-8 px-3 rounded text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'sign-in'
                  ? 'bg-[#141413] text-white'
                  : 'text-[#63625E] hover:text-[#141413]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('sign-up')}
              className={`h-8 px-3 rounded text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'sign-up'
                  ? 'bg-[#141413] text-white'
                  : 'text-[#63625E] hover:text-[#141413]'
              }`}
            >
              Sign Up
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="w-8 h-8 rounded-md hover:bg-[#E5E4E0]/70 flex items-center justify-center text-[#63625E] hover:text-[#141413] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6">
          <ClerkAuthForm
            mode={mode}
            onSwitchMode={onSwitchMode}
            onAuthenticated={onClose}
          />
        </div>
      </div>
    </div>
  );
}

interface ClerkRoutePageProps {
  mode: 'sign-in' | 'sign-up' | 'sso-callback';
  loaded: boolean;
  onBackToStore: () => void;
}

export function ClerkRoutePage({ mode, onBackToStore }: ClerkRoutePageProps) {
  const [activeMode, setActiveMode] = useState<ClerkAuthModalMode>(
    mode === 'sign-up' ? 'sign-up' : 'sign-in'
  );

  useEffect(() => {
    if (mode === 'sign-in' || mode === 'sign-up') {
      setActiveMode(mode);
    }
  }, [mode]);

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[440px] space-y-5">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#63625E] hover:text-[#141413] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to KOVA Storefront</span>
        </button>

        <div className="w-full bg-white border border-[#E5E4E0] rounded-xl shadow-sm p-6">
          {mode === 'sso-callback' ? (
            <div className="py-6 text-center space-y-3">
              <Loader2
                className="w-6 h-6 text-[#1B4332] animate-spin mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-[#141413]">Completing sign-in...</p>
              <AuthenticateWithRedirectCallback
                signInUrl="/sign-in"
                signUpUrl="/sign-up"
                signInFallbackRedirectUrl="/"
                signUpFallbackRedirectUrl="/"
              />
            </div>
          ) : (
            <ClerkAuthForm
              mode={activeMode}
              onSwitchMode={(next) => {
                setActiveMode(next);
                window.history.replaceState({}, '', `/${next}`);
              }}
              onAuthenticated={onBackToStore}
            />
          )}
        </div>
      </div>
    </div>
  );
}

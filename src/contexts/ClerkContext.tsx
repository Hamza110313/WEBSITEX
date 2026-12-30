import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ClerkProvider, useAuth, useClerk, useUser } from '@clerk/react';
import { ClerkAuthModal, type ClerkAuthModalMode } from '../components/ClerkAuthModal';
import { setClerkTokenGetter } from '../utils/adminApi';

const CLERK_PUB_KEY_REGEX = /^pk_(test|live)_[A-Za-z0-9+/=_-]+$/;

function cleanKey(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  return CLERK_PUB_KEY_REGEX.test(s) ? s : '';
}

function getBuildTimePublishableKey(): string {
  const env = import.meta.env as Record<string, string | undefined>;
  return (
    cleanKey(env.VITE_CLERK_PUBLISHABLE_KEY) ||
    cleanKey(env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) ||
    ''
  );
}

function pushSpaPath(path: string, replace: boolean) {
  if (typeof window === 'undefined') return;
  if (replace) {
    window.history.replaceState({}, '', path);
  } else {
    window.history.pushState({}, '', path);
  }
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/**
 * Prevents Clerk from navigating an embedded iframe to *.accounts.dev
 * (which blocks framing with X-Frame-Options / frame-ancestors).
 */
function resolveSafeClerkDestination(to: string): {
  kind: 'modal-mode' | 'spa' | 'ignore' | 'external';
  mode?: ClerkAuthModalMode;
  path?: string;
} {
  if (typeof window === 'undefined') return { kind: 'ignore' };
  const raw = String(to || '').trim();
  if (!raw) return { kind: 'ignore' };

  try {
    const parsed = new URL(raw, window.location.origin);
    const host = parsed.hostname.toLowerCase();
    const isAccountsPortal = host.endsWith('.accounts.dev') || host === 'accounts.dev';

    if (parsed.pathname.startsWith('/sign-up')) {
      return { kind: 'modal-mode', mode: 'sign-up', path: `/sign-up${parsed.search}${parsed.hash}` };
    }
    if (parsed.pathname.startsWith('/sign-in')) {
      return { kind: 'modal-mode', mode: 'sign-in', path: `/sign-in${parsed.search}${parsed.hash}` };
    }
    if (isAccountsPortal) {
      if (parsed.pathname.includes('default-redirect')) {
        return { kind: 'spa', path: '/' };
      }
      return { kind: 'modal-mode', mode: 'sign-in', path: '/sign-in' };
    }
    if (parsed.origin === window.location.origin) {
      return { kind: 'spa', path: `${parsed.pathname}${parsed.search}${parsed.hash}` || '/' };
    }
    return { kind: 'external', path: parsed.toString() };
  } catch {
    return { kind: 'spa', path: '/' };
  }
}

export interface KovaClerkContextValue {
  enabled: boolean;
  loaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  email: string;
  fullName: string;
  imageUrl: string;
  backendSecretConfigured: boolean;
  authModalMode: ClerkAuthModalMode | null;
  openAuthModal: (mode: ClerkAuthModalMode) => void;
  closeAuthModal: () => void;
  getToken: () => Promise<string | null>;
  signOutClerk: () => Promise<void>;
}

const DEFAULT_VALUE: KovaClerkContextValue = {
  enabled: false,
  loaded: true,
  isSignedIn: false,
  userId: null,
  email: '',
  fullName: '',
  imageUrl: '',
  backendSecretConfigured: false,
  authModalMode: null,
  openAuthModal: () => {},
  closeAuthModal: () => {},
  getToken: async () => null,
  signOutClerk: async () => {},
};

const KovaClerkContext = createContext<KovaClerkContextValue>(DEFAULT_VALUE);

function ClerkInnerBridge({
  children,
  backendSecretConfigured,
  authModalMode,
  openAuthModal,
  closeAuthModal,
}: {
  children: ReactNode;
  backendSecretConfigured: boolean;
  authModalMode: ClerkAuthModalMode | null;
  openAuthModal: (mode: ClerkAuthModalMode) => void;
  closeAuthModal: () => void;
}) {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();

  const stableGetToken = useCallback(async () => {
    if (!isLoaded || !isSignedIn) return null;
    try {
      return await getToken();
    } catch {
      return null;
    }
  }, [isLoaded, isSignedIn, getToken]);

  useLayoutEffect(() => {
    setClerkTokenGetter(stableGetToken);
    return () => {
      setClerkTokenGetter(async () => null);
    };
  }, [stableGetToken]);

  const signOutClerk = useCallback(async () => {
    try {
      await signOut();
      if (typeof window !== 'undefined') {
        const p = window.location.pathname;
        if (p.startsWith('/admin/dashboard')) {
          pushSpaPath('/admin/login', true);
        } else if (p.startsWith('/sign-in') || p.startsWith('/sign-up')) {
          pushSpaPath('/', true);
        }
      }
    } catch {
      // Ignore sign-out errors if session already cleared
    }
  }, [signOut]);

  const email =
    user?.primaryEmailAddress?.emailAddress || user?.emailAddresses?.[0]?.emailAddress || '';
  const fullName = user?.fullName || user?.firstName || (email ? email.split('@')[0] : '');
  const imageUrl = user?.imageUrl || '';

  const value = useMemo<KovaClerkContextValue>(
    () => ({
      enabled: true,
      loaded: Boolean(isLoaded),
      isSignedIn: Boolean(isSignedIn),
      userId: userId ?? null,
      email,
      fullName,
      imageUrl,
      backendSecretConfigured,
      authModalMode,
      openAuthModal,
      closeAuthModal,
      getToken: stableGetToken,
      signOutClerk,
    }),
    [
      isLoaded,
      isSignedIn,
      userId,
      email,
      fullName,
      imageUrl,
      backendSecretConfigured,
      authModalMode,
      openAuthModal,
      closeAuthModal,
      stableGetToken,
      signOutClerk,
    ]
  );

  return (
    <KovaClerkContext.Provider value={value}>
      {children}
      {authModalMode && (
        <ClerkAuthModal
          mode={authModalMode}
          loaded={Boolean(isLoaded)}
          isSignedIn={Boolean(isSignedIn)}
          onSwitchMode={openAuthModal}
          onClose={closeAuthModal}
        />
      )}
    </KovaClerkContext.Provider>
  );
}

export function KovaClerkProvider({ children }: { children: ReactNode }) {
  const [publishableKey, setPublishableKey] = useState<string>(() => getBuildTimePublishableKey());
  const [backendSecretConfigured, setBackendSecretConfigured] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<ClerkAuthModalMode | null>(null);
  const modalOpenRef = useRef(false);

  useEffect(() => {
    modalOpenRef.current = authModalMode !== null;
  }, [authModalMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (
      window.location.hash.startsWith('#/continue') ||
      window.location.hash.startsWith('#/sso-callback')
    ) {
      window.history.replaceState({}, '', `${window.location.pathname}${window.location.search}`);
    }
  }, []);

  const openAuthModal = useCallback((mode: ClerkAuthModalMode) => {
    modalOpenRef.current = true;
    setAuthModalMode(mode);
  }, []);

  const closeAuthModal = useCallback(() => {
    modalOpenRef.current = false;
    setAuthModalMode(null);
    // Clean up any #/hash left behind by Clerk hash routing
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#/')) {
      window.history.replaceState({}, '', `${window.location.pathname}${window.location.search}`);
    }
  }, []);

  const handleClerkNavigate = useCallback((to: string, replace: boolean) => {
    const resolved = resolveSafeClerkDestination(to);
    if (resolved.kind === 'ignore') return;
    if (resolved.kind === 'modal-mode' && resolved.mode) {
      if (modalOpenRef.current) {
        setAuthModalMode(resolved.mode);
      } else {
        pushSpaPath(resolved.path || `/${resolved.mode}`, replace);
      }
      return;
    }
    if (resolved.kind === 'spa' && resolved.path) {
      if (modalOpenRef.current) {
        modalOpenRef.current = false;
        setAuthModalMode(null);
      }
      pushSpaPath(resolved.path, replace);
      return;
    }
    // Never redirect an embedded iframe to an external auth portal
    if (resolved.kind === 'external' && resolved.path) {
      if (typeof window !== 'undefined') {
        try {
          if (window.self !== window.top) {
            return;
          }
          window.location.assign(resolved.path);
        } catch {
          // Stay inside the app if top check throws
        }
      }
    }
  }, []);

  const routerPush = useCallback(
    (to: string) => handleClerkNavigate(to, false),
    [handleClerkNavigate]
  );
  const routerReplace = useCallback(
    (to: string) => handleClerkNavigate(to, true),
    [handleClerkNavigate]
  );

  // Sync with server public config so Vercel / AI Studio env var updates apply without rebuilding
  useEffect(() => {
    let active = true;
    fetch('/api/auth/clerk-config', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { publishableKey?: string; secretKeyConfigured?: boolean } | null) => {
        if (!active || !data) return;
        const remoteKey = cleanKey(data.publishableKey);
        if (remoteKey) {
          setPublishableKey(remoteKey);
        }
        setBackendSecretConfigured(Boolean(data.secretKeyConfigured));
      })
      .catch(() => {
        // Keep build-time / default publishable key
      });
    return () => {
      active = false;
    };
  }, []);

  if (!publishableKey) {
    return (
      <KovaClerkContext.Provider value={DEFAULT_VALUE}>{children}</KovaClerkContext.Provider>
    );
  }

  return (
    <ClerkProvider
      key={publishableKey}
      publishableKey={publishableKey}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      afterSignOutUrl="/"
      routerPush={routerPush}
      routerReplace={routerReplace}
    >
      <ClerkInnerBridge
        backendSecretConfigured={backendSecretConfigured}
        authModalMode={authModalMode}
        openAuthModal={openAuthModal}
        closeAuthModal={closeAuthModal}
      >
        {children}
      </ClerkInnerBridge>
    </ClerkProvider>
  );
}

export function useKovaClerk(): KovaClerkContextValue {
  return useContext(KovaClerkContext);
}

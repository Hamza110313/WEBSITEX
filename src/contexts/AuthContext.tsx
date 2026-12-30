import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { User } from 'firebase/auth';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../data/catalogConfig';
import { hasStorageKeyPrefix } from '../lib/storage';
import { UserAccount } from '../types/store';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  account: UserAccount | null;
  isAdmin: boolean;
  authMessage: string | null;
  clearAuthMessage: () => void;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  updateProfileDetails: (patch: {
    displayName: string;
    phone: string;
    address: string;
    city: string;
    postalCode: string;
  }) => Promise<void>;
  syncWishlistToAccount: (wishlistIds: string[]) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [hasSessionKey, setHasSessionKey] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  useEffect(() => {
    const found = hasStorageKeyPrefix('firebase:authUser:');
    if (found) {
      setHasSessionKey(true);
    } else {
      setAuthReady(true);
    }
  }, []);

  const clearAuthMessage = useCallback(() => setAuthMessage(null), []);

  const ensureUserAccount = useCallback(async (activeUser: User) => {
    const userPath = `users/${activeUser.uid}`;
    const email = (activeUser.email || '').trim().slice(0, 120);
    const displayName = (
      activeUser.displayName ||
      email.split('@')[0] ||
      'KOVA Member'
    )
      .trim()
      .slice(0, 80);

    try {
      const [{ doc, getDoc, serverTimestamp, setDoc }, { getFullFirestore }] = await Promise.all([
        import('firebase/firestore'),
        import('../firebase'),
      ]);
      const db = await getFullFirestore();
      const userRef = doc(db, 'users', activeUser.uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const assignedRole: 'admin' | 'customer' =
          activeUser.emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL
            ? 'admin'
            : 'customer';
        await setDoc(userRef, {
          uid: activeUser.uid,
          displayName,
          email,
          phone: '',
          address: '',
          city: '',
          postalCode: '',
          role: assignedRole,
          wishlistIds: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setAccount({
          uid: activeUser.uid,
          displayName,
          email,
          phone: '',
          address: '',
          city: '',
          postalCode: '',
          role: assignedRole,
          wishlistIds: [],
        });
      } else {
        const d = snap.data();
        setAccount({
          uid: String(d.uid || activeUser.uid),
          displayName: String(d.displayName || displayName),
          email: String(d.email || email),
          phone: String(d.phone || ''),
          address: String(d.address || ''),
          city: String(d.city || ''),
          postalCode: String(d.postalCode || ''),
          role: d.role === 'admin' ? 'admin' : 'customer',
          wishlistIds: Array.isArray(d.wishlistIds)
            ? d.wishlistIds.map(String).slice(0, 50)
            : [],
        });
      }
    } catch (error) {
      const { handleFirestoreError, OperationType } = await import('../firebase');
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  }, []);

  useEffect(() => {
    if (!hasSessionKey) return;
    let cancelled = false;
    let unsub: (() => void) | undefined;

    void Promise.all([import('firebase/auth'), import('../firebase')]).then(
      ([{ onAuthStateChanged }, { auth }]) => {
        if (cancelled) return;
        unsub = onAuthStateChanged(auth, (nextUser) => {
          setUser(nextUser);
          setAuthReady(true);
          if (nextUser) {
            void ensureUserAccount(nextUser);
          } else {
            setAccount(null);
          }
        });
      }
    );

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [hasSessionKey, ensureUserAccount]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setAuthMessage(null);
    try {
      const [{ browserPopupRedirectResolver, signInWithPopup }, { auth, googleProvider }] =
        await Promise.all([import('firebase/auth'), import('../firebase')]);
      const cred = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      setUser(cred.user);
      setAuthReady(true);
      await ensureUserAccount(cred.user);
      return cred.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthMessage(msg);
      }
      return null;
    }
  }, [ensureUserAccount]);

  const signOutUser = useCallback(async () => {
    const [{ signOut }, { auth }] = await Promise.all([
      import('firebase/auth'),
      import('../firebase'),
    ]);
    await signOut(auth);
    setUser(null);
    setAccount(null);
  }, []);

  const updateProfileDetails = useCallback(
    async (patch: {
      displayName: string;
      phone: string;
      address: string;
      city: string;
      postalCode: string;
    }) => {
      if (!user?.emailVerified) {
        throw new Error('Please sign in with Google to save your shipping profile.');
      }
      const clean = {
        displayName: (patch.displayName.trim() || account?.displayName || 'KOVA Member').slice(0, 80),
        phone: patch.phone.trim().slice(0, 32),
        address: patch.address.trim().slice(0, 200),
        city: patch.city.trim().slice(0, 80),
        postalCode: patch.postalCode.trim().slice(0, 24),
      };
      const userPath = `users/${user.uid}`;
      try {
        const [{ doc, serverTimestamp, updateDoc }, { getFullFirestore }] = await Promise.all([
          import('firebase/firestore'),
          import('../firebase'),
        ]);
        const db = await getFullFirestore();
        await updateDoc(doc(db, 'users', user.uid), {
          ...clean,
          updatedAt: serverTimestamp(),
        });
        setAccount((prev) => (prev ? { ...prev, ...clean } : prev));
      } catch (error) {
        const { handleFirestoreError, OperationType } = await import('../firebase');
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    },
    [user, account]
  );

  const syncWishlistToAccount = useCallback(
    async (wishlistIds: string[]) => {
      if (!user?.emailVerified || !account) return;
      const bounded = wishlistIds.slice(0, 50);
      const userPath = `users/${user.uid}`;
      try {
        const [{ doc, serverTimestamp, updateDoc }, { getFullFirestore }] = await Promise.all([
          import('firebase/firestore'),
          import('../firebase'),
        ]);
        const db = await getFullFirestore();
        await updateDoc(doc(db, 'users', user.uid), {
          wishlistIds: bounded,
          updatedAt: serverTimestamp(),
        });
        setAccount((prev) => (prev ? { ...prev, wishlistIds: bounded } : prev));
      } catch (error) {
        const { handleFirestoreError, OperationType } = await import('../firebase');
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    },
    [user, account]
  );

  const isAdmin = Boolean(
    user?.emailVerified &&
      (account?.role === 'admin' || user.email === BOOTSTRAPPED_ADMIN_EMAIL)
  );

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      user,
      authReady,
      account,
      isAdmin,
      authMessage,
      clearAuthMessage,
      signInWithGoogle,
      signOutUser,
      updateProfileDetails,
      syncWishlistToAccount,
    }),
    [
      user,
      authReady,
      account,
      isAdmin,
      authMessage,
      clearAuthMessage,
      signInWithGoogle,
      signOutUser,
      updateProfileDetails,
      syncWishlistToAccount,
    ]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

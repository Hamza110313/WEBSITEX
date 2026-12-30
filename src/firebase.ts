import { browserLocalPersistence, GoogleAuthProvider, initializeAuth } from 'firebase/auth';
import type { Firestore as FullFirestore } from 'firebase/firestore';
import { firebaseApp, firestoreDatabaseId } from './firebaseApp';
import { OperationType } from './types/firebaseTypes';

export { OperationType };

export const auth = initializeAuth(firebaseApp, {
  persistence: browserLocalPersistence,
});
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let fullDbPromise: Promise<FullFirestore> | null = null;

export function getFullFirestore(): Promise<FullFirestore> {
  if (!fullDbPromise) {
    fullDbPromise = import('firebase/firestore').then(({ getFirestore }) =>
      getFirestore(firebaseApp, firestoreDatabaseId)
    );
  }
  return fullDbPromise;
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

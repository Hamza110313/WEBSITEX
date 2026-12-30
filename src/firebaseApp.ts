import { initializeApp } from 'firebase/app';
import type { Firestore as LiteFirestore } from 'firebase/firestore/lite';
import firebaseConfig from '../firebase-applet-config.json';

export const firebaseApp = initializeApp(firebaseConfig);
export const firestoreDatabaseId = firebaseConfig.firestoreDatabaseId;

let liteDbPromise: Promise<LiteFirestore> | null = null;

export function getFirestoreLite(): Promise<LiteFirestore> {
  if (!liteDbPromise) {
    liteDbPromise = import('firebase/firestore/lite').then(({ getFirestore }) =>
      getFirestore(firebaseApp, firestoreDatabaseId)
    );
  }
  return liteDbPromise;
}

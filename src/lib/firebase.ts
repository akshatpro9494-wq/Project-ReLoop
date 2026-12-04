import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  reauthenticateWithPopup,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  type Firestore,
} from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import { isFirebaseConfigured, resolvedConfig } from './firebaseConfig';

let db: Firestore;
let auth: Auth | undefined;
let storage: FirebaseStorage | undefined;

if (isFirebaseConfigured) {
  const app: FirebaseApp = getApps()[0] ?? initializeApp(resolvedConfig);
  const databaseId = import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || '(default)';
  try {
    db = initializeFirestore(app, {
      ignoreUndefinedProperties: true,
      localCache: memoryLocalCache(),
    }, databaseId);
  } catch {
    db = getFirestore(app, databaseId);
  }
  auth = getAuth(app);
  if (resolvedConfig.storageBucket && databaseId === '(default)') storage = getStorage(app);
}

export { db, auth, storage };

export async function signInWithGoogle() {
  if (!auth) throw new Error('Google sign-in requires a configured Firebase project.');
  const googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
    if (code === 'auth/popup-blocked') {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function signOutFirebase() {
  if (auth) await signOut(auth);
}

export function reauthenticateAccount(user: User) {
  return reauthenticateWithPopup(user, new GoogleAuthProvider());
}

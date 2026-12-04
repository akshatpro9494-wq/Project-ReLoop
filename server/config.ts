import { isValidUpiId } from '../src/lib/payments.ts';

export interface ServerConfigStatus {
  mode: 'demo' | 'live';
  firebaseConfigured: boolean;
  firebaseProjectId: string | null;
  firestoreDatabaseId: string | null;
  storageBucket: string | null;
  storageProvider: 'firebase' | 'supabase' | 'disabled';
  supabaseConfigured: boolean;
  geminiConfigured: boolean;
  externalUpiEnabled: boolean;
  confirmedUpiConfigured: boolean;
  liveListingsEnabled: boolean;
  liveCollectionsEnabled: boolean;
}

export function getServerConfigStatus(): ServerConfigStatus {

  const projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    null;
  const firestoreDatabaseId =
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    (projectId ? '(default)' : null);
  const storageBucket =
    process.env.VITE_FIREBASE_STORAGE_BUCKET ||
    null;

  const firebaseConfigured = Boolean(projectId && process.env.VITE_FIREBASE_API_KEY && process.env.VITE_FIREBASE_AUTH_DOMAIN && process.env.VITE_FIREBASE_APP_ID);
  const supabaseConfigured = Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_STORAGE_BUCKET
  );
  const requestedStorage = process.env.VITE_STORAGE_PROVIDER;
  const storageProvider: 'firebase' | 'supabase' | 'disabled' =
    requestedStorage === 'supabase' && supabaseConfigured
      ? 'supabase'
      : firebaseConfigured && storageBucket
      ? 'firebase'
      : supabaseConfigured
      ? 'supabase'
      : 'disabled';

  const confirmedVpa = process.env.VITE_CONFIRMED_UPI_VPA || '';
  const externalUpiFlag = process.env.VITE_ENABLE_EXTERNAL_UPI === 'true';

  return {
    mode: process.env.VITE_APP_MODE === 'live' ? 'live' : 'demo',
    firebaseConfigured,
    firebaseProjectId: projectId,
    firestoreDatabaseId,
    storageBucket,
    storageProvider,
    supabaseConfigured,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0),
    externalUpiEnabled: externalUpiFlag,
    confirmedUpiConfigured: externalUpiFlag && isValidUpiId(confirmedVpa),
    liveListingsEnabled: process.env.VITE_ENABLE_LIVE_LISTINGS === 'true',
    liveCollectionsEnabled: process.env.VITE_ENABLE_LIVE_COLLECTIONS === 'true',
  };
}

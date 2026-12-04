import { getServerConfigStatus } from '../config.ts';
import { createRequestId } from '../security/rateLimit.ts';

export function buildHealthPayload() {
  const cfg = getServerConfigStatus();
  return {
    ok: true,
    requestId: createRequestId(),
    timestamp: new Date().toISOString(),
    service: 'reloop-api',
    readiness: {
      applicationAvailable: true,
      firebaseConfigured: cfg.firebaseConfigured,
      authReady: cfg.firebaseConfigured,
      databaseConfigured: Boolean(cfg.firebaseConfigured && cfg.firestoreDatabaseId),
      databasePersistenceVerified: false, // Verified client-side via getDocFromServer('test/connection')
      storageProvider: cfg.storageProvider,
      storageConfigured: cfg.storageProvider !== 'disabled',
      externalUpiConfigured: cfg.confirmedUpiConfigured,
      geminiConfigured: cfg.geminiConfigured,
      mode: cfg.mode,
      liveListingsEnabled: cfg.liveListingsEnabled,
      liveCollectionsEnabled: cfg.liveCollectionsEnabled,
    },
  };
}

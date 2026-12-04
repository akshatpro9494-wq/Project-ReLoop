import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { deleteUser, onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  formatFirebaseAuthError,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutFirebase,
  type AuthErrorDetail,
} from '../lib/firebase';
import {
  DEMO_EVENTS_BY_REQUEST,
  DEMO_LISTINGS,
  DEMO_NOTIFICATIONS,
  DEMO_PARTNERS,
  DEMO_PICKUP_REQUESTS,
} from '../lib/demoData';
import { clearAllLocalDrafts } from '../lib/drafts';
import { canTransitionCollectionState, generateCollectionRefCode } from '../lib/lifecycle';
import { canTransitionPaymentStatus, isValidUpiId, maskUpiId } from '../lib/payments';
import { TRANSLATIONS, type TranslationBundle } from '../i18n/translations';
import type {
  AppNotification,
  AppOperationalConfig,
  AuditLog,
  CollectionStatus,
  Dispute,
  Language,
  Listing,
  Partner,
  PaymentMethod,
  PaymentStatus,
  PickupEvent,
  PickupRequest,
  PrivateUserProfile,
  ProcessingOutcome,
  SavedAddress,
  UserProfile,
  UserRole,
} from '../types/domain';

interface ReLoopContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  t: TranslationBundle;
  firebaseUser: User | null;
  authLoading: boolean;
  authError: AuthErrorDetail | null;
  clearAuthError: () => void;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  userProfile: UserProfile | null;
  privateProfile: PrivateUserProfile | null;
  effectiveRole: UserRole;
  demoMode: boolean;
  demoPortalRole: UserRole;
  setDemoPortalRole: (role: UserRole) => void;
  operationalConfig: AppOperationalConfig;
  partners: Partner[];
  listings: Listing[];
  pickupRequests: PickupRequest[];
  eventsByRequest: Record<string, PickupEvent[]>;
  savedAddresses: SavedAddress[];
  savedListingIds: string[];
  toggleSavedListing: (listingId: string) => void;
  notifications: AppNotification[];
  disputes: Dispute[];
  auditLogs: AuditLog[];
  createListing: (input: Omit<Listing, 'id' | 'ownerUid' | 'availability' | 'status' | 'isDemoData' | 'createdAt' | 'updatedAt'>) => Promise<Listing>;
  updateListingAvailability: (listingId: string, availability: Listing['availability']) => Promise<void>;
  deleteListing: (listingId: string) => Promise<void>;
  createPickupRequest: (input: {
    serviceCategory: PickupRequest['serviceCategory'];
    materialCategory: string;
    itemTitle: string;
    itemDescription?: string;
    condition?: PickupRequest['condition'];
    estimatedWeightKg?: number;
    indicativePricePaise: number;
    partnerId: string;
    slotDate: string;
    slotWindow: string;
    paymentDirection: PickupRequest['paymentDirection'];
    paymentMethod: PaymentMethod;
    photoUrls: string[];
    idempotencyKey: string;
    location: {
      city: string;
      locality: string;
      street: string;
      building?: string;
      landmark?: string;
      instructions?: string;
      lat?: number;
      lng?: number;
      accuracyMeters?: number;
      sourceMode: 'geolocation' | 'map_pin' | 'manual';
    };
  }) => Promise<PickupRequest>;
  transitionPickupStatus: (params: {
    requestId: string;
    toStatus: CollectionStatus;
    note?: string;
    actualWeightKg?: number;
    proposedPricePaise?: number;
    finalPricePaise?: number;
    outcome?: ProcessingOutcome;
    slotDate?: string;
    slotWindow?: string;
  }) => Promise<void>;
  updatePickupPayment: (params: {
    requestId: string;
    paymentStatus: PaymentStatus;
    externalPaymentRef?: string;
    note?: string;
  }) => Promise<void>;
  savePayoutProfile: (input: {
    upiId: string;
    accountHolderName: string;
    preferredPayoutMethod: 'upi' | 'cash_on_pickup';
  }) => Promise<void>;
  removePayoutUpi: () => Promise<void>;
  saveAddress: (input: Omit<SavedAddress, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<SavedAddress>;
  deleteAddress: (addressId: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  createDispute: (input: { requestId: string; reasonCode: Dispute['reasonCode']; description: string }) => Promise<void>;
  resolveDispute: (disputeId: string, resolutionNote: string, status: 'resolved' | 'rejected') => Promise<void>;
  verifyPartnerAdmin: (partnerId: string, verified: boolean) => Promise<void>;
  moderateListingAdmin: (listingId: string, status: Listing['status']) => Promise<void>;
  updatePartnerConfig: (partnerId: string, patch: Partial<Pick<Partner, 'available' | 'indicativePricing' | 'serviceZones'>>) => Promise<void>;
}

const ReLoopContext = createContext<ReLoopContextValue | null>(null);

const DEFAULT_CONFIG: AppOperationalConfig = {
  id: 'operational',
  mode: import.meta.env.VITE_APP_MODE === 'live' ? 'live' : 'demo',
  liveListingsEnabled: import.meta.env.VITE_ENABLE_LIVE_LISTINGS === 'true',
  liveCollectionsEnabled: import.meta.env.VITE_ENABLE_LIVE_COLLECTIONS === 'true',
  externalUpiEnabled: import.meta.env.VITE_ENABLE_EXTERNAL_UPI === 'true',
  confirmedUpiVpa: import.meta.env.VITE_CONFIRMED_UPI_VPA || '',
  confirmedUpiName: import.meta.env.VITE_CONFIRMED_UPI_NAME || '',
  storageProvider: (import.meta.env.VITE_STORAGE_PROVIDER as 'firebase' | 'supabase' | 'demo_local') || 'firebase',
  geminiConfigured: false,
  updatedAt: new Date().toISOString(),
};

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${rand}`;
}

export const ReLoopProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('reloop_lang');
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem('reloop_lang', next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<AuthErrorDetail | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [privateProfile, setPrivateProfile] = useState<PrivateUserProfile | null>(null);
  const [authoritativeRole, setAuthoritativeRole] = useState<UserRole>('citizen');
  const [demoPortalRole, setDemoPortalRole] = useState<UserRole>('citizen');
  const [operationalConfig, setOperationalConfig] = useState<AppOperationalConfig>(DEFAULT_CONFIG);

  const [partners, setPartners] = useState<Partner[]>(DEMO_PARTNERS);
  const [listings, setListings] = useState<Listing[]>(DEMO_LISTINGS);
  const [pickupRequests, setPickupRequests] = useState<PickupRequest[]>(DEMO_PICKUP_REQUESTS);
  const [eventsByRequest, setEventsByRequest] = useState<Record<string, PickupEvent[]>>(DEMO_EVENTS_BY_REQUEST);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [savedListingIds, setSavedListingIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('reloop_saved_listings');
      return raw ? (JSON.parse(raw) as string[]) : ['demo-listing-brass-lamp'];
    } catch {
      return [];
    }
  });
  const [notifications, setNotifications] = useState<AppNotification[]>(DEMO_NOTIFICATIONS);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([
    {
      id: 'demo-audit-1',
      actorUid: 'demo-admin',
      action: 'DEMO_ENV_INITIALIZED',
      targetType: 'system',
      targetId: 'jabalpur-demo',
      summary: 'Initialized isolated Jabalpur demonstration catalog with synthetic partners and listings.',
      createdAt: '2026-12-01T08:00:00Z',
    },
  ]);

  const demoMode = !firebaseUser;
  const effectiveRole: UserRole = demoMode ? demoPortalRole : authoritativeRole;

  // Fetch /api/health to detect server Gemini & operational readiness flags
  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.readiness) return;
        setOperationalConfig((prev) => ({
          ...prev,
          geminiConfigured: Boolean(data.readiness.geminiConfigured),
          externalUpiEnabled: Boolean(data.readiness.externalUpiConfigured),
        }));
      })
      .catch(() => {
        // Non-blocking health check
      });
    return () => {
      active = false;
    };
  }, []);

  // Load live public listings & partners when signed in or keep isolated demo data when signed out
  const syncUserFirestoreState = useCallback(async (user: User) => {
    const uid = user.uid;
    const nowIso = new Date().toISOString();

    // 1. Check authoritative role docs (/admins/{uid} & /staff/{uid})
    let resolvedRole: UserRole = 'citizen';
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      if (adminSnap.exists()) {
        resolvedRole = 'admin';
      } else {
        const staffSnap = await getDoc(doc(db, 'staff', uid));
        if (staffSnap.exists() && staffSnap.data()?.active === true) {
          const r = staffSnap.data()?.role;
          if (r === 'collector' || r === 'partner' || r === 'admin') {
            resolvedRole = r;
          }
        }
      }
    } catch {
      resolvedRole = 'citizen';
    }
    setAuthoritativeRole(resolvedRole);

    // 2. Load or initialize /users/{uid}
    const userRef = doc(db, 'users', uid);
    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const initialProfile: UserProfile = {
          uid,
          displayName: user.displayName || 'ReLoop Citizen',
          photoUrl: user.photoURL || undefined,
          role: 'citizen',
          preferredLanguage: lang,
          totalCollectedKg: 0,
          totalRecycledKg: 0,
          completedCollections: 0,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await setDoc(userRef, {
          ...initialProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setUserProfile(initialProfile);
      } else {
        const data = snap.data() as Record<string, unknown>;
        setUserProfile({
          uid,
          displayName: String(data.displayName || user.displayName || 'ReLoop Citizen'),
          photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : undefined,
          role: resolvedRole,
          preferredLanguage: data.preferredLanguage === 'hi' ? 'hi' : 'en',
          totalCollectedKg: typeof data.totalCollectedKg === 'number' ? data.totalCollectedKg : 0,
          totalRecycledKg: typeof data.totalRecycledKg === 'number' ? data.totalRecycledKg : 0,
          completedCollections: typeof data.completedCollections === 'number' ? data.completedCollections : 0,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${uid}`);
    }

    // 3. Load private profile (/users/{uid}/private/profile)
    const privRef = doc(db, 'users', uid, 'private', 'profile');
    try {
      const privSnap = await getDoc(privRef);
      if (!privSnap.exists()) {
        const initialPriv: PrivateUserProfile = {
          uid,
          email: user.email || undefined,
          preferredPayoutMethod: 'upi',
          updatedAt: nowIso,
        };
        await setDoc(privRef, {
          uid,
          ...(user.email ? { email: user.email } : {}),
          preferredPayoutMethod: 'upi',
          updatedAt: serverTimestamp(),
        });
        setPrivateProfile(initialPriv);
      } else {
        const d = privSnap.data() as Record<string, unknown>;
        setPrivateProfile({
          uid,
          email: typeof d.email === 'string' ? d.email : undefined,
          phone: typeof d.phone === 'string' ? d.phone : undefined,
          upiId: typeof d.upiId === 'string' ? d.upiId : undefined,
          maskedUpiId: typeof d.maskedUpiId === 'string' ? d.maskedUpiId : undefined,
          accountHolderName: typeof d.accountHolderName === 'string' ? d.accountHolderName : undefined,
          preferredPayoutMethod:
            d.preferredPayoutMethod === 'cash_on_pickup' ? 'cash_on_pickup' : 'upi',
          updatedAt: nowIso,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${uid}/private/profile`);
    }

    // 4. Load saved addresses
    try {
      const addrSnap = await getDocs(
        query(collection(db, 'users', uid, 'savedAddresses'), limit(20))
      );
      setSavedAddresses(addrSnap.docs.map((d) => d.data() as SavedAddress));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `users/${uid}/savedAddresses`);
    }

    // 5. Load user's live pickupRequests + live listings + notifications
    try {
      const [reqSnap, listSnap, notifSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'pickupRequests'),
            where('citizenUid', '==', uid),
            orderBy('createdAt', 'desc'),
            limit(30)
          )
        ),
        getDocs(
          query(
            collection(db, 'listings'),
            where('status', '==', 'active'),
            limit(30)
          )
        ),
        getDocs(
          query(
            collection(db, 'notifications'),
            where('userId', '==', uid),
            orderBy('createdAt', 'desc'),
            limit(25)
          )
        ),
      ]);
      const liveRequests = reqSnap.docs.map((d) => d.data() as PickupRequest);
      const liveListings = listSnap.docs.map((d) => d.data() as Listing);
      const liveNotifs = notifSnap.docs.map((d) => d.data() as AppNotification);
      setPickupRequests(liveRequests.length > 0 ? liveRequests : []);
      setListings([...liveListings, ...DEMO_LISTINGS]);
      setNotifications(liveNotifs);
    } catch {
      // If composite indexes are still provisioning, preserve empty live state cleanly
      setPickupRequests([]);
      setNotifications([]);
    }
  }, [lang]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (user) {
        void syncUserFirestoreState(user).finally(() => setAuthLoading(false));
      } else {
        setUserProfile(null);
        setPrivateProfile(null);
        setAuthoritativeRole('citizen');
        setPartners(DEMO_PARTNERS);
        setListings(DEMO_LISTINGS);
        setPickupRequests(DEMO_PICKUP_REQUESTS);
        setEventsByRequest(DEMO_EVENTS_BY_REQUEST);
        setNotifications(DEMO_NOTIFICATIONS);
        setSavedAddresses([]);
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, [syncUserFirestoreState]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
      throw err;
    }
  }, []);

  const signOut = useCallback(async () => {
    await signOutFirebase();
    await clearAllLocalDrafts();
    setDemoPortalRole('citizen');
  }, []);

  const deleteAccount = useCallback(async () => {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;
    try {
      const batch = writeBatch(db);
      for (const addr of savedAddresses) {
        batch.delete(doc(db, 'users', uid, 'savedAddresses', addr.id));
      }
      batch.delete(doc(db, 'users', uid, 'private', 'profile'));
      batch.delete(doc(db, 'users', uid));
      await batch.commit();
      await clearAllLocalDrafts();
      await deleteUser(firebaseUser);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  }, [firebaseUser, savedAddresses]);

  const toggleSavedListing = useCallback((listingId: string) => {
    setSavedListingIds((prev) => {
      const next = prev.includes(listingId)
        ? prev.filter((id) => id !== listingId)
        : [...prev, listingId];
      try {
        localStorage.setItem('reloop_saved_listings', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const createListing = useCallback<ReLoopContextValue['createListing']>(
    async (input) => {
      const nowIso = new Date().toISOString();
      const id = makeId(demoMode ? 'demo-lst' : 'lst');
      const newListing: Listing = {
        ...input,
        id,
        ownerUid: firebaseUser?.uid || 'demo-citizen-user',
        availability: 'available',
        status: 'active',
        isDemoData: demoMode,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (!demoMode && firebaseUser) {
        try {
          await setDoc(doc(db, 'listings', id), {
            ...newListing,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `listings/${id}`);
        }
      }

      setListings((prev) => [newListing, ...prev]);
      return newListing;
    },
    [demoMode, firebaseUser]
  );

  const updateListingAvailability = useCallback(
    async (listingId: string, availability: Listing['availability']) => {
      if (!demoMode && firebaseUser) {
        try {
          await updateDoc(doc(db, 'listings', listingId), {
            availability,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `listings/${listingId}`);
        }
      }
      setListings((prev) =>
        prev.map((item) =>
          item.id === listingId ? { ...item, availability, updatedAt: new Date().toISOString() } : item
        )
      );
    },
    [demoMode, firebaseUser]
  );

  const deleteListing = useCallback(
    async (listingId: string) => {
      if (!demoMode && firebaseUser && !listingId.startsWith('demo-')) {
        try {
          await deleteDoc(doc(db, 'listings', listingId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `listings/${listingId}`);
        }
      }
      setListings((prev) => prev.filter((item) => item.id !== listingId));
    },
    [demoMode, firebaseUser]
  );

  const createPickupRequest = useCallback<ReLoopContextValue['createPickupRequest']>(
    async (input) => {
      // Idempotency guard against duplicate submissions
      const existing = pickupRequests.find((r) => r.idempotencyKey === input.idempotencyKey);
      if (existing) {
        return existing;
      }

      const nowIso = new Date().toISOString();
      const id = makeId(demoMode ? 'demo-req' : 'req');
      const referenceCode = generateCollectionRefCode();
      const citizenUid = firebaseUser?.uid || 'demo-citizen-user';

      const newRequest: PickupRequest = {
        id,
        referenceCode,
        citizenUid,
        partnerId: input.partnerId,
        serviceCategory: input.serviceCategory,
        materialCategory: input.materialCategory,
        itemTitle: input.itemTitle,
        itemDescription: input.itemDescription,
        condition: input.condition,
        estimatedWeightKg: input.estimatedWeightKg,
        indicativePricePaise: input.indicativePricePaise,
        paymentDirection: input.paymentDirection,
        paymentMethod: input.paymentMethod,
        paymentStatus: input.paymentDirection === 'none' ? 'not_applicable' : 'method_selected',
        status: 'requested',
        outcome: 'pending',
        slotDate: input.slotDate,
        slotWindow: input.slotWindow,
        generalLocality: input.location.locality,
        photoUrls: input.photoUrls,
        idempotencyKey: input.idempotencyKey,
        revision: 1,
        isDemoData: demoMode,
        privateLocation: {
          requestId: id,
          citizenUid,
          ...input.location,
          updatedAt: nowIso,
        },
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const initialEvent: PickupEvent = {
        id: makeId('ev'),
        requestId: id,
        citizenUid,
        actorUid: citizenUid,
        actorRole: 'citizen',
        toStatus: 'requested',
        note: `Collection request registered for ${input.location.locality}, ${input.location.city}.`,
        createdAt: nowIso,
      };

      if (!demoMode && firebaseUser) {
        const reqRef = doc(db, 'pickupRequests', id);
        const privLocRef = doc(db, 'pickupRequests', id, 'privateLocation', 'details');
        const evRef = doc(db, 'pickupRequests', id, 'events', initialEvent.id);
        try {
          await runTransaction(db, async (tx) => {
            const { privateLocation: _omitPriv, ...publicPayload } = newRequest;
            tx.set(reqRef, {
              ...publicPayload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            tx.set(privLocRef, {
              requestId: id,
              citizenUid,
              ...input.location,
              updatedAt: serverTimestamp(),
            });
            tx.set(evRef, {
              ...initialEvent,
              createdAt: serverTimestamp(),
            });
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `pickupRequests/${id}`);
        }
      }

      setPickupRequests((prev) => [newRequest, ...prev]);
      setEventsByRequest((prev) => ({
        ...prev,
        [id]: [initialEvent],
      }));
      setNotifications((prev) => [
        {
          id: makeId('notif'),
          userId: citizenUid,
          title: `Pickup Registered (${referenceCode})`,
          body: `${input.itemTitle} scheduled for ${input.slotDate} (${input.slotWindow}).`,
          deepLink: `/orders/${id}`,
          read: false,
          createdAt: nowIso,
        },
        ...prev,
      ]);

      return newRequest;
    },
    [demoMode, firebaseUser, pickupRequests]
  );

  const transitionPickupStatus = useCallback<ReLoopContextValue['transitionPickupStatus']>(
    async (params) => {
      const current = pickupRequests.find((r) => r.id === params.requestId);
      if (!current) throw new Error('Collection request not found.');

      const actorUid = firebaseUser?.uid || `demo-${effectiveRole}-user`;
      const check = canTransitionCollectionState({
        from: current.status,
        to: params.toStatus,
        actorRole: effectiveRole,
        isOwnerCitizen: current.citizenUid === actorUid,
      });

      if (!check.allowed) {
        throw new Error(check.reason || 'Unauthorized collection state transition.');
      }

      const nowIso = new Date().toISOString();
      const nextRevision = current.revision + 1;

      const updated: PickupRequest = {
        ...current,
        status: params.toStatus,
        revision: nextRevision,
        updatedAt: nowIso,
        ...(effectiveRole === 'collector' && !current.collectorUid ? { collectorUid: actorUid } : {}),
        ...(typeof params.actualWeightKg === 'number' ? { actualWeightKg: params.actualWeightKg } : {}),
        ...(typeof params.proposedPricePaise === 'number'
          ? { proposedPricePaise: params.proposedPricePaise }
          : {}),
        ...(typeof params.finalPricePaise === 'number' ? { finalPricePaise: params.finalPricePaise } : {}),
        ...(params.outcome ? { outcome: params.outcome } : {}),
        ...(params.slotDate ? { slotDate: params.slotDate } : {}),
        ...(params.slotWindow ? { slotWindow: params.slotWindow } : {}),
      };

      const ev: PickupEvent = {
        id: makeId('ev'),
        requestId: current.id,
        citizenUid: current.citizenUid,
        actorUid,
        actorRole: effectiveRole,
        fromStatus: current.status,
        toStatus: params.toStatus,
        note: params.note,
        createdAt: nowIso,
      };

      if (!demoMode && firebaseUser && !current.isDemoData) {
        try {
          const reqRef = doc(db, 'pickupRequests', current.id);
          const evRef = doc(db, 'pickupRequests', current.id, 'events', ev.id);
          await runTransaction(db, async (tx) => {
            tx.update(reqRef, {
              status: updated.status,
              revision: nextRevision,
              updatedAt: serverTimestamp(),
              ...(updated.collectorUid ? { collectorUid: updated.collectorUid } : {}),
              ...(typeof updated.actualWeightKg === 'number'
                ? { actualWeightKg: updated.actualWeightKg }
                : {}),
              ...(typeof updated.proposedPricePaise === 'number'
                ? { proposedPricePaise: updated.proposedPricePaise }
                : {}),
              ...(typeof updated.finalPricePaise === 'number'
                ? { finalPricePaise: updated.finalPricePaise }
                : {}),
              ...(updated.outcome ? { outcome: updated.outcome } : {}),
              ...(updated.slotDate ? { slotDate: updated.slotDate } : {}),
              ...(updated.slotWindow ? { slotWindow: updated.slotWindow } : {}),
            });
            tx.set(evRef, {
              ...ev,
              createdAt: serverTimestamp(),
            });
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `pickupRequests/${current.id}`);
        }
      }

      setPickupRequests((prev) => prev.map((r) => (r.id === current.id ? updated : r)));
      setEventsByRequest((prev) => ({
        ...prev,
        [current.id]: [...(prev[current.id] || []), ev],
      }));
    },
    [demoMode, effectiveRole, firebaseUser, pickupRequests]
  );

  const updatePickupPayment = useCallback<ReLoopContextValue['updatePickupPayment']>(
    async ({ requestId, paymentStatus, externalPaymentRef, note }) => {
      const current = pickupRequests.find((r) => r.id === requestId);
      if (!current) throw new Error('Collection request not found.');

      const check = canTransitionPaymentStatus({
        from: current.paymentStatus,
        to: paymentStatus,
        actorRole: effectiveRole,
      });
      if (!check.allowed) {
        throw new Error(check.reason || 'Unauthorized payment status transition.');
      }

      const nowIso = new Date().toISOString();
      const nextRevision = current.revision + 1;

      if (!demoMode && firebaseUser && !current.isDemoData) {
        try {
          await updateDoc(doc(db, 'pickupRequests', requestId), {
            paymentStatus,
            ...(externalPaymentRef ? { externalPaymentRef } : {}),
            revision: nextRevision,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `pickupRequests/${requestId}`);
        }
      }

      setPickupRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? {
                ...r,
                paymentStatus,
                ...(externalPaymentRef ? { externalPaymentRef } : {}),
                revision: nextRevision,
                updatedAt: nowIso,
              }
            : r
        )
      );

      if (note) {
        const actorUid = firebaseUser?.uid || `demo-${effectiveRole}-user`;
        setEventsByRequest((prev) => ({
          ...prev,
          [requestId]: [
            ...(prev[requestId] || []),
            {
              id: makeId('ev'),
              requestId,
              citizenUid: current.citizenUid,
              actorUid,
              actorRole: effectiveRole,
              fromStatus: current.status,
              toStatus: current.status,
              note,
              createdAt: nowIso,
            },
          ],
        }));
      }
    },
    [demoMode, effectiveRole, firebaseUser, pickupRequests]
  );

  const savePayoutProfile = useCallback<ReLoopContextValue['savePayoutProfile']>(
    async ({ upiId, accountHolderName, preferredPayoutMethod }) => {
      if (upiId && !isValidUpiId(upiId)) {
        throw new Error('Enter a valid UPI ID (e.g., name@bank).');
      }
      const cleanUpi = upiId.trim();
      const masked = cleanUpi ? maskUpiId(cleanUpi) : undefined;
      const nowIso = new Date().toISOString();
      const uid = firebaseUser?.uid || 'demo-citizen-user';

      if (!demoMode && firebaseUser) {
        try {
          await setDoc(
            doc(db, 'users', uid, 'private', 'profile'),
            {
              uid,
              upiId: cleanUpi,
              maskedUpiId: masked,
              accountHolderName: accountHolderName.trim(),
              preferredPayoutMethod,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/profile`);
        }
      }

      setPrivateProfile((prev) => ({
        ...(prev || { uid, updatedAt: nowIso }),
        uid,
        upiId: cleanUpi,
        maskedUpiId: masked,
        accountHolderName: accountHolderName.trim(),
        preferredPayoutMethod,
        updatedAt: nowIso,
      }));
    },
    [demoMode, firebaseUser]
  );

  const removePayoutUpi = useCallback(async () => {
    const uid = firebaseUser?.uid || 'demo-citizen-user';
    const nowIso = new Date().toISOString();
    if (!demoMode && firebaseUser) {
      try {
        await setDoc(
          doc(db, 'users', uid, 'private', 'profile'),
          {
            uid,
            preferredPayoutMethod: 'cash_on_pickup',
            updatedAt: serverTimestamp(),
          },
          { merge: false }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/profile`);
      }
    }
    setPrivateProfile((prev) => ({
      ...(prev || { uid, updatedAt: nowIso }),
      upiId: undefined,
      maskedUpiId: undefined,
      accountHolderName: undefined,
      preferredPayoutMethod: 'cash_on_pickup',
      updatedAt: nowIso,
    }));
  }, [demoMode, firebaseUser]);

  const saveAddress = useCallback<ReLoopContextValue['saveAddress']>(
    async (input) => {
      const uid = firebaseUser?.uid || 'demo-citizen-user';
      const id = makeId('addr');
      const nowIso = new Date().toISOString();
      const addr: SavedAddress = {
        ...input,
        id,
        userId: uid,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (!demoMode && firebaseUser) {
        try {
          await setDoc(doc(db, 'users', uid, 'savedAddresses', id), {
            ...addr,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}/savedAddresses/${id}`);
        }
      }

      setSavedAddresses((prev) => [addr, ...prev]);
      return addr;
    },
    [demoMode, firebaseUser]
  );

  const deleteAddress = useCallback(
    async (addressId: string) => {
      const uid = firebaseUser?.uid || 'demo-citizen-user';
      if (!demoMode && firebaseUser) {
        try {
          await deleteDoc(doc(db, 'users', uid, 'savedAddresses', addressId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${uid}/savedAddresses/${addressId}`);
        }
      }
      setSavedAddresses((prev) => prev.filter((a) => a.id !== addressId));
    },
    [demoMode, firebaseUser]
  );

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      if (!demoMode && firebaseUser && !notificationId.startsWith('demo-')) {
        try {
          await updateDoc(doc(db, 'notifications', notificationId), { read: true });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
        }
      }
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
      );
    },
    [demoMode, firebaseUser]
  );

  const createDispute = useCallback<ReLoopContextValue['createDispute']>(
    async (input) => {
      const id = makeId('disp');
      const nowIso = new Date().toISOString();
      const reporterUid = firebaseUser?.uid || `demo-${effectiveRole}-user`;
      const dispute: Dispute = {
        id,
        requestId: input.requestId,
        reporterUid,
        reasonCode: input.reasonCode,
        description: input.description,
        status: 'open',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      if (!demoMode && firebaseUser) {
        try {
          await setDoc(doc(db, 'disputes', id), {
            ...dispute,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `disputes/${id}`);
        }
      }
      setDisputes((prev) => [dispute, ...prev]);
    },
    [demoMode, effectiveRole, firebaseUser]
  );

  const resolveDispute = useCallback<ReLoopContextValue['resolveDispute']>(
    async (disputeId, resolutionNote, status) => {
      if (effectiveRole !== 'admin') {
        throw new Error('Only administrators can resolve disputes.');
      }
      const nowIso = new Date().toISOString();
      if (!demoMode && firebaseUser) {
        try {
          await updateDoc(doc(db, 'disputes', disputeId), {
            status,
            resolutionNote,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `disputes/${disputeId}`);
        }
      }
      setDisputes((prev) =>
        prev.map((d) =>
          d.id === disputeId ? { ...d, status, resolutionNote, updatedAt: nowIso } : d
        )
      );
      setAuditLogs((prev) => [
        {
          id: makeId('aud'),
          actorUid: firebaseUser?.uid || 'demo-admin',
          action: `DISPUTE_${status.toUpperCase()}`,
          targetType: 'dispute',
          targetId: disputeId,
          summary: resolutionNote,
          createdAt: nowIso,
        },
        ...prev,
      ]);
    },
    [demoMode, effectiveRole, firebaseUser]
  );

  const verifyPartnerAdmin = useCallback<ReLoopContextValue['verifyPartnerAdmin']>(
    async (partnerId, verified) => {
      if (effectiveRole !== 'admin') {
        throw new Error('Only administrators can verify or suspend partners.');
      }
      const nowIso = new Date().toISOString();
      if (!demoMode && firebaseUser && !partnerId.startsWith('demo-')) {
        try {
          await updateDoc(doc(db, 'partners', partnerId), {
            verified,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `partners/${partnerId}`);
        }
      }
      setPartners((prev) =>
        prev.map((p) => (p.id === partnerId ? { ...p, verified, updatedAt: nowIso } : p))
      );
      setAuditLogs((prev) => [
        {
          id: makeId('aud'),
          actorUid: firebaseUser?.uid || 'demo-admin',
          action: verified ? 'PARTNER_VERIFIED' : 'PARTNER_SUSPENDED',
          targetType: 'partner',
          targetId: partnerId,
          summary: `Partner ${partnerId} verification set to ${verified}.`,
          createdAt: nowIso,
        },
        ...prev,
      ]);
    },
    [demoMode, effectiveRole, firebaseUser]
  );

  const moderateListingAdmin = useCallback<ReLoopContextValue['moderateListingAdmin']>(
    async (listingId, status) => {
      if (effectiveRole !== 'admin') {
        throw new Error('Only administrators can moderate listings.');
      }
      const nowIso = new Date().toISOString();
      if (!demoMode && firebaseUser && !listingId.startsWith('demo-')) {
        try {
          await updateDoc(doc(db, 'listings', listingId), {
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `listings/${listingId}`);
        }
      }
      setListings((prev) =>
        prev.map((l) => (l.id === listingId ? { ...l, status, updatedAt: nowIso } : l))
      );
      setAuditLogs((prev) => [
        {
          id: makeId('aud'),
          actorUid: firebaseUser?.uid || 'demo-admin',
          action: 'LISTING_MODERATED',
          targetType: 'listing',
          targetId: listingId,
          summary: `Listing ${listingId} status changed to ${status}.`,
          createdAt: nowIso,
        },
        ...prev,
      ]);
    },
    [demoMode, effectiveRole, firebaseUser]
  );

  const updatePartnerConfig = useCallback<ReLoopContextValue['updatePartnerConfig']>(
    async (partnerId, patch) => {
      const nowIso = new Date().toISOString();
      if (!demoMode && firebaseUser && !partnerId.startsWith('demo-')) {
        try {
          await updateDoc(doc(db, 'partners', partnerId), {
            ...patch,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `partners/${partnerId}`);
        }
      }
      setPartners((prev) =>
        prev.map((p) => (p.id === partnerId ? { ...p, ...patch, updatedAt: nowIso } : p))
      );
    },
    [demoMode, firebaseUser]
  );

  const value = useMemo<ReLoopContextValue>(
    () => ({
      lang,
      setLang,
      t: TRANSLATIONS[lang],
      firebaseUser,
      authLoading,
      authError,
      clearAuthError,
      signIn,
      signOut,
      deleteAccount,
      userProfile,
      privateProfile,
      effectiveRole,
      demoMode,
      demoPortalRole,
      setDemoPortalRole,
      operationalConfig,
      partners,
      listings,
      pickupRequests,
      eventsByRequest,
      savedAddresses,
      savedListingIds,
      toggleSavedListing,
      notifications,
      disputes,
      auditLogs,
      createListing,
      updateListingAvailability,
      deleteListing,
      createPickupRequest,
      transitionPickupStatus,
      updatePickupPayment,
      savePayoutProfile,
      removePayoutUpi,
      saveAddress,
      deleteAddress,
      markNotificationRead,
      createDispute,
      resolveDispute,
      verifyPartnerAdmin,
      moderateListingAdmin,
      updatePartnerConfig,
    }),
    [
      lang,
      setLang,
      firebaseUser,
      authLoading,
      authError,
      clearAuthError,
      signIn,
      signOut,
      deleteAccount,
      userProfile,
      privateProfile,
      effectiveRole,
      demoMode,
      demoPortalRole,
      operationalConfig,
      partners,
      listings,
      pickupRequests,
      eventsByRequest,
      savedAddresses,
      savedListingIds,
      toggleSavedListing,
      notifications,
      disputes,
      auditLogs,
      createListing,
      updateListingAvailability,
      deleteListing,
      createPickupRequest,
      transitionPickupStatus,
      updatePickupPayment,
      savePayoutProfile,
      removePayoutUpi,
      saveAddress,
      deleteAddress,
      markNotificationRead,
      createDispute,
      resolveDispute,
      verifyPartnerAdmin,
      moderateListingAdmin,
      updatePartnerConfig,
    ]
  );

  return <ReLoopContext.Provider value={value}>{children}</ReLoopContext.Provider>;
};

export function useReLoop() {
  const ctx = useContext(ReLoopContext);
  if (!ctx) throw new Error('useReLoop must be used inside ReLoopProvider');
  return ctx;
}

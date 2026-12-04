import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  canTransitionCollectionState,
  calculateIndicativePricePaise,
  formatInrFromPaise,
  isTerminalCollectionState,
} from '../../src/lib/lifecycle';
import {
  buildExternalUpiDeepLink,
  canTransitionPaymentStatus,
  isValidUpiId,
  maskUpiId,
} from '../../src/lib/payments';
import { calculateEnvironmentalMetrics } from '../../src/lib/impact';
import {
  listingInputSchema,
  pickupRequestInputSchema,
  upiIdSchema,
} from '../../src/schemas/reloop';
import type { PickupRequest } from '../../src/types/domain';

test('lifecycle: permits valid citizen -> collector -> partner transitions', () => {
  assert.equal(
    canTransitionCollectionState({
      from: 'requested',
      to: 'accepted',
      actorRole: 'collector',
    }).allowed,
    true
  );
  assert.equal(
    canTransitionCollectionState({
      from: 'accepted',
      to: 'collector_en_route',
      actorRole: 'collector',
    }).allowed,
    true
  );
  assert.equal(
    canTransitionCollectionState({
      from: 'weight_recorded',
      to: 'final_price_proposed',
      actorRole: 'partner',
    }).allowed,
    true
  );
  assert.equal(
    canTransitionCollectionState({
      from: 'final_price_proposed',
      to: 'final_price_accepted',
      actorRole: 'citizen',
      isOwnerCitizen: true,
    }).allowed,
    true
  );
});

test('lifecycle: blocks citizen from cancelling after dispatch and blocks terminal mutations', () => {
  const afterDispatch = canTransitionCollectionState({
    from: 'collector_en_route',
    to: 'cancelled',
    actorRole: 'citizen',
    isOwnerCitizen: true,
  });
  assert.equal(afterDispatch.allowed, false);

  assert.equal(isTerminalCollectionState('completed'), true);
  const afterCompleted = canTransitionCollectionState({
    from: 'completed',
    to: 'requested',
    actorRole: 'citizen',
    isOwnerCitizen: true,
  });
  assert.equal(afterCompleted.allowed, false);
});

test('pricing: computes integer paise accurately without float drift', () => {
  const paise = calculateIndicativePricePaise(12.5, 1400);
  assert.equal(paise, 17500);
  assert.equal(formatInrFromPaise(paise), '₹175');
});

test('payments: validates and masks UPI IDs cleanly', () => {
  assert.equal(isValidUpiId('aarav.sharma@oksbi'), true);
  assert.equal(isValidUpiId('invalid-upi'), false);
  assert.equal(upiIdSchema.safeParse('meera@okicici').success, true);
  assert.equal(upiIdSchema.safeParse('bad@').success, false);

  const masked = maskUpiId('akshat123@okaxis');
  assert.equal(masked.startsWith('ak'), true);
  assert.equal(masked.endsWith('@okaxis'), true);
  assert.equal(masked.includes('123'), false);
});

test('payments: disables external UPI initiation on demo orders or missing confirmed VPA', () => {
  const demoBlocked = buildExternalUpiDeepLink({
    externalUpiEnabled: true,
    confirmedVpa: 'verified@okicici',
    recipientName: 'ReLoop Partner',
    amountPaise: 25000,
    transactionRef: 'RLP-1',
    note: 'Demo',
    isDemoOrder: true,
  });
  assert.equal(demoBlocked.enabled, false);
  assert.equal(demoBlocked.uri, null);

  const missingVpa = buildExternalUpiDeepLink({
    externalUpiEnabled: true,
    confirmedVpa: '',
    recipientName: 'ReLoop Partner',
    amountPaise: 25000,
    transactionRef: 'RLP-2',
    note: 'Scrap',
    isDemoOrder: false,
  });
  assert.equal(missingVpa.enabled, false);

  const valid = buildExternalUpiDeepLink({
    externalUpiEnabled: true,
    confirmedVpa: 'reloop.merchant@okhdfcbank',
    recipientName: 'Narmada Recovery',
    amountPaise: 25050,
    transactionRef: 'RLP-JBP-901',
    note: 'Scrap pickup',
    isDemoOrder: false,
  });
  assert.equal(valid.enabled, true);
  assert.ok(valid.uri?.startsWith('upi://pay?'));
  assert.ok(valid.uri?.includes('am=250.50'));
  assert.ok(valid.uri?.includes('cu=INR'));
});

test('payments: prevents citizens from self-reconciling payment status', () => {
  const citizenReconcile = canTransitionPaymentStatus({
    from: 'reported_by_participant',
    to: 'manually_reconciled',
    actorRole: 'citizen',
  });
  assert.equal(citizenReconcile.allowed, false);

  const partnerReconcile = canTransitionPaymentStatus({
    from: 'method_selected',
    to: 'manually_reconciled',
    actorRole: 'partner',
  });
  assert.equal(partnerReconcile.allowed, true);
});

test('schemas: enforces e-waste safety confirmation and rejects unavailable gateways', () => {
  const missingSafety = pickupRequestInputSchema.safeParse({
    serviceCategory: 'e-waste',
    materialCategory: 'Laptop',
    itemTitle: 'Old laptop battery',
    estimatedWeightKg: 2,
    indicativePricePaise: 0,
    partnerId: 'demo-partner-1',
    slotDate: '2026-12-06',
    slotWindow: '10:00 AM - 12:00 PM',
    paymentDirection: 'none',
    paymentMethod: 'none',
    photoUrls: [],
    location: {
      city: 'Jabalpur',
      locality: 'Napier Town',
      street: '14 Wright Link Road',
      sourceMode: 'manual',
    },
    idempotencyKey: 'idem-key-123456',
    batterySafetyConfirmed: false,
  });
  assert.equal(missingSafety.success, false);

  const badGateway = pickupRequestInputSchema.safeParse({
    serviceCategory: 'repair',
    materialCategory: 'Appliance',
    itemTitle: 'Mixer grinder motor',
    indicativePricePaise: 15000,
    partnerId: 'demo-partner-1',
    slotDate: '2026-12-06',
    slotWindow: '10:00 AM - 12:00 PM',
    paymentDirection: 'citizen_pays',
    paymentMethod: 'card_unavailable',
    photoUrls: [],
    location: {
      city: 'Jabalpur',
      locality: 'Napier Town',
      street: '14 Wright Link Road',
      sourceMode: 'manual',
    },
    idempotencyKey: 'idem-key-654321',
  });
  assert.equal(badGateway.success, false);

  const validListing = listingInputSchema.safeParse({
    title: 'Teakwood Study Desk',
    description: 'Solid teakwood desk in clean reusable condition in Napier Town.',
    serviceCategory: 'exchange',
    materialCategory: 'Wood',
    condition: 'good',
    quantity: 1,
    indicativePricePaise: 0,
    imageUrls: [],
    generalLocality: 'Napier Town',
  });
  assert.equal(validListing.success, true);
});

test('impact: tracks collected vs recycled weights separately and avoids fabricated CO2e', () => {
  const sampleRecords: PickupRequest[] = [
    {
      id: 'r1',
      referenceCode: 'RLP-1',
      citizenUid: 'u1',
      partnerId: 'p1',
      serviceCategory: 'sell-scrap',
      materialCategory: 'Aluminum Cans',
      itemTitle: 'Aluminum scrap',
      actualWeightKg: 4,
      indicativePricePaise: 40000,
      finalPricePaise: 46000,
      paymentDirection: 'partner_pays',
      paymentMethod: 'upi',
      paymentStatus: 'manually_reconciled',
      status: 'completed',
      outcome: 'recycled',
      slotDate: '2026-12-01',
      slotWindow: '10:00 AM',
      generalLocality: 'Napier Town',
      photoUrls: [],
      idempotencyKey: 'k1',
      revision: 4,
      isDemoData: true,
      createdAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-01T14:00:00Z',
    },
    {
      id: 'r2',
      referenceCode: 'RLP-2',
      citizenUid: 'u1',
      partnerId: 'p2',
      serviceCategory: 'donate',
      materialCategory: 'Household Ceramic',
      itemTitle: 'Ceramic bowls',
      actualWeightKg: 5,
      indicativePricePaise: 0,
      paymentDirection: 'none',
      paymentMethod: 'none',
      paymentStatus: 'not_applicable',
      status: 'completed',
      outcome: 'donated',
      slotDate: '2026-12-02',
      slotWindow: '10:00 AM',
      generalLocality: 'Civil Lines',
      photoUrls: [],
      idempotencyKey: 'k2',
      revision: 3,
      isDemoData: true,
      createdAt: '2026-12-02T10:00:00Z',
      updatedAt: '2026-12-02T14:00:00Z',
    },
  ];

  const metrics = calculateEnvironmentalMetrics(sampleRecords);
  assert.equal(metrics.totalCollectedKg, 9);
  assert.equal(metrics.verifiedRecycledKg, 4);
  assert.equal(metrics.itemsDonatedCount, 1);
  assert.equal(metrics.completedCollectionsCount, 2);
  assert.equal(metrics.recordedScrapEarningsPaise, 46000);
  assert.equal(metrics.estimatedCo2eSavedKg, 34); // 4 kg aluminum * 8.5 factor
});

test('security: firestore.rules covers every blueprint collection with default-deny', () => {
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.ok(rules.includes('allow read, write: if false;'));
  assert.ok(rules.includes('match /users/{userId}'));
  assert.ok(rules.includes('match /private/{docId}'));
  assert.ok(rules.includes('match /savedAddresses/{addressId}'));
  assert.ok(rules.includes('match /partners/{partnerId}'));
  assert.ok(rules.includes('match /listings/{listingId}'));
  assert.ok(rules.includes('match /pickupRequests/{requestId}'));
  assert.ok(rules.includes('match /privateLocation/{docId}'));
  assert.ok(rules.includes('match /events/{eventId}'));
  assert.ok(rules.includes('match /externalPaymentRecords/{recordId}'));
  assert.ok(rules.includes('match /notifications/{notificationId}'));
  assert.ok(rules.includes('match /disputes/{disputeId}'));
  assert.ok(rules.includes('match /auditLogs/{logId}'));
  assert.ok(rules.includes('match /settings/{settingId}'));
});

import type { PaymentStatus, UserRole } from '../types/domain';

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/;

export function isValidUpiId(upiId: string): boolean {
  return UPI_REGEX.test(upiId.trim());
}

export function maskUpiId(upiId: string): string {
  const clean = upiId.trim();
  const atIndex = clean.indexOf('@');
  if (atIndex <= 0) return '***';
  const local = clean.slice(0, atIndex);
  const handle = clean.slice(atIndex);
  if (local.length <= 2) {
    return `${local[0] ?? '*'}***${handle}`;
  }
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, Math.max(2, local.length - 2)))}${handle}`;
}

export interface UpiInitiationResult {
  enabled: boolean;
  uri: string | null;
  reason?: string;
}

export function buildExternalUpiDeepLink(params: {
  externalUpiEnabled: boolean;
  confirmedVpa: string;
  recipientName: string;
  amountPaise: number;
  transactionRef: string;
  note: string;
  isDemoOrder: boolean;
}): UpiInitiationResult {
  if (params.isDemoOrder) {
    return {
      enabled: false,
      uri: null,
      reason: 'External UPI initiation is disabled for fictional demonstration orders.',
    };
  }
  if (!params.externalUpiEnabled) {
    return {
      enabled: false,
      uri: null,
      reason: 'External UPI initiation is currently disabled in operational configuration.',
    };
  }
  const cleanVpa = params.confirmedVpa.trim();
  if (!isValidUpiId(cleanVpa)) {
    return {
      enabled: false,
      uri: null,
      reason: 'No confirmed, valid merchant UPI VPA (@bank) is configured by an administrator.',
    };
  }
  if (!Number.isInteger(params.amountPaise) || params.amountPaise <= 0) {
    return {
      enabled: false,
      uri: null,
      reason: 'Agreed amount must be greater than ₹0 before initiating UPI.',
    };
  }

  const amountRupees = (params.amountPaise / 100).toFixed(2);
  const query = new URLSearchParams({
    pa: cleanVpa,
    pn: params.recipientName.trim() || 'ReLoop Verified Partner',
    tr: params.transactionRef.trim(),
    tn: params.note.trim().slice(0, 80) || 'ReLoop Collection Payment',
    am: amountRupees,
    cu: 'INR',
  });

  return {
    enabled: true,
    uri: `upi://pay?${query.toString()}`,
  };
}

const PAYMENT_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  not_applicable: ['method_selected'],
  method_selected: ['initiated_externally', 'reported_by_participant', 'manually_reconciled', 'cancelled_or_failed', 'disputed'],
  initiated_externally: ['reported_by_participant', 'awaiting_verification', 'manually_reconciled', 'cancelled_or_failed', 'disputed'],
  reported_by_participant: ['awaiting_verification', 'manually_reconciled', 'disputed', 'cancelled_or_failed'],
  awaiting_verification: ['manually_reconciled', 'disputed', 'cancelled_or_failed'],
  manually_reconciled: [],
  cancelled_or_failed: ['method_selected'],
  disputed: ['awaiting_verification', 'manually_reconciled', 'cancelled_or_failed'],
};

export function canTransitionPaymentStatus(params: {
  from: PaymentStatus;
  to: PaymentStatus;
  actorRole: UserRole;
}): { allowed: boolean; reason?: string } {
  const { from, to, actorRole } = params;

  if (to === 'manually_reconciled' && actorRole !== 'partner' && actorRole !== 'admin') {
    return {
      allowed: false,
      reason: 'Citizens and collectors cannot self-verify payments. Only an authorized partner or admin can record manual reconciliation.',
    };
  }

  if (actorRole === 'admin') {
    return { allowed: true };
  }

  const allowedNext = PAYMENT_TRANSITIONS[from] ?? [];
  if (!allowedNext.includes(to)) {
    return { allowed: false, reason: `Payment state cannot move directly from "${from}" to "${to}".` };
  }

  return { allowed: true };
}

# ReLoop Security Specification (Phase 0 — Payload-First TDD)

## 1. Core Data Invariants
1. No user can create or update `/users/{userId}` with `role != "citizen"` unless an admin performs the role assignment.
2. PII (`email`, `phone`, `upiId`, exact street address, `lat`/`lng`) MUST NEVER exist in `/users/{userId}` or `/listings/{listingId}` or public `/partners/{partnerId}`.
3. `/users/{userId}/private/{docId}` and `/users/{userId}/savedAddresses/{addressId}` are strictly restricted to `isOwner(userId)` (or `isAdmin()`).
4. `/pickupRequests/{requestId}/privateLocation/{docId}` is readable ONLY by `citizenUid`, the assigned `collectorUid` on the parent `/pickupRequests/{requestId}`, the parent partner owner, or `isAdmin()`.
5. `/pickupRequests/{requestId}/events/{eventId}` and `/auditLogs/{logId}` are append-only (immutable after creation).
6. Terminal pickup statuses (`completed`, `cancelled`, `rejected`) reject non-admin updates.
7. Payment status cannot jump to `manually_reconciled` by a regular citizen; only `isAdmin()` or authorized partner/collector reconciliation flow can record `manually_reconciled`.
8. Document IDs must satisfy `^[a-zA-Z0-9_\\-]+$` and length `<= 128`.
9. Every `create` and `update` uses server timestamps (`request.time`) and strict `hasOnly()` key checks to block shadow/ghost fields.
10. Public `list` queries on private collections (`pickupRequests`, `notifications`, `disputes`, `externalPaymentRecords`) require `resource.data` ownership/assignment filters.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation on Signup**: Citizen creates `/users/u1` with `role: "admin"` -> `PERMISSION_DENIED`.
2. **Self-Role Update**: Citizen updates `/users/u1` changing `role` to `"collector"` -> `PERMISSION_DENIED`.
3. **Ghost / Shadow Field Injection**: Citizen creates `/listings/l1` with extra `isVerified: true` or `adminOverride: true` -> `PERMISSION_DENIED`.
4. **PII Leak into Public Listing**: Citizen creates `/listings/l1` with `upiId` or `phone` field -> `PERMISSION_DENIED`.
5. **Cross-User Private Payout Read**: User B attempts `get` on `/users/userA/private/payout` -> `PERMISSION_DENIED`.
6. **Cross-User Saved Address Write**: User B attempts `create` on `/users/userA/savedAddresses/addr1` -> `PERMISSION_DENIED`.
7. **Unverified Email Spoofing**: Unverified user (`email_verified: false`) attempts write -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Attacker writes document with ID containing `../` or 500-char string -> `PERMISSION_DENIED`.
9. **Unauthorized Private Location Read**: Unrelated Collector C attempts `get` on `/pickupRequests/req1/privateLocation/details` where `collectorUid != C` -> `PERMISSION_DENIED`.
10. **Terminal State Tampering**: Citizen attempts to update `/pickupRequests/req1` after `status == "completed"` -> `PERMISSION_DENIED`.
11. **Fake Payment Reconciliation**: Citizen attempts to set `paymentStatus: "manually_reconciled"` on `/pickupRequests/req1` -> `PERMISSION_DENIED`.
12. **Audit Log Tampering**: Non-admin or admin attempts `update` or `delete` on `/auditLogs/log1` -> `PERMISSION_DENIED`.

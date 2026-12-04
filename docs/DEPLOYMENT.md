# ReLoop Deployment & External Configuration Guide

## Vercel & Cloud Run Environment Variables
Set these in your hosting environment (never commit real secrets to git):
- `GEMINI_API_KEY` *(optional server-side)*: Enables `/api/ai/classify` item category suggestions. Core booking and marketplace workflows work normally if unset.
- `VITE_ENABLE_EXTERNAL_UPI` *(optional, default `"false"`)*: Set to `"true"` only after confirming the verified merchant VPA.
- `VITE_CONFIRMED_UPI_VPA` *(optional)*: Verified merchant VPA (`merchant@bank`).
- `VITE_CONFIRMED_UPI_NAME` *(optional)*: Verified merchant display name.
- `VITE_APP_MODE`: `"demo"` or `"live"`.

## Firebase Console Post-Deploy Steps
1. **Authorized Domains**: Add your deployed hostname (`*.vercel.app`, custom domain, or preview origin) under **Firebase Console -> Authentication -> Settings -> Authorized domains** so Google Sign-In works outside localhost.
2. **Firebase Storage Rules & CORS**: Ensure Firebase Storage is enabled for bucket `nimble-groove-w5v9p.firebasestorage.app` and deploy `storage.rules` via Firebase CLI (`firebase deploy --only storage`).
3. **Out-of-Band Role Provisioning**:
   - Admin: Create `/admins/{uid}` document in Firestore Console.
   - Collector / Partner Staff: Create `/staff/{uid}` with `{ role: "collector" | "partner", active: true }`.
4. **Firestore Indexes**: Deploy `firestore.indexes.json` (`firebase deploy --only firestore:indexes`).

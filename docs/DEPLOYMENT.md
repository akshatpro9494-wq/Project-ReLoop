# ReLoop deployment

## Vercel

Use the Vite preset, Node.js 24, `npm ci`, and `npm run build`. The output directory is `dist`. Vercel serves browser routes through the SPA rewrite and handles `/api/health` and `/api/ai/classify` as serverless functions. Browser requests use same-origin API URLs. Serve production on HTTPS for camera and geolocation.

## Firebase prerequisites

1. Copy the Firebase **Web app SDK configuration** into `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID`. Set `VITE_FIREBASE_STORAGE_BUCKET` for durable uploads. These variables are public client configuration. Add `VITE_FIREBASE_FIRESTORE_DATABASE_ID` when targeting a named database. The application otherwise selects `(default)`. Align the deployment target in `firebase.json` with that choice.
2. Enable Google sign-in in Firebase Authentication. Add the exact production and preview hostnames to Authorized Domains. Use `localhost` for local interactive Firebase testing if needed.
3. Deploy the reviewed Firestore rules and indexes and Storage rules to an isolated staging project. Verify two independent accounts, their authorized reads and writes, and the Storage bucket CORS required for authenticated blob reads from the deployed origin. Confirm the bucket and billing policy through Firebase Console when enabling live storage.
4. Provision administrators with `/admins/{uid}`. Provision collectors and partner staff with `/staff/{uid}` containing the corresponding `role`, `active: true`, and the assigned `partnerId`. Create the verified, active partner records used for bookings. Ensure a partner's authorized operator owns its directory record if they need to change facility availability.
5. Enable `VITE_ENABLE_LIVE_LISTINGS` and `VITE_ENABLE_LIVE_COLLECTIONS` only after staging verification and an operational decision to accept real requests. Keep `VITE_ENABLE_EXTERNAL_UPI=false` until a verified merchant VPA and name are configured. Card and net banking require a separate authorized gateway integration.

Collection photos use owner-authenticated Storage paths and new records avoid shareable token URLs. Review previously uploaded objects and their access tokens before migrating existing evidence. Listing photos are public catalog assets. Profiles, exact pickup addresses, and payout settings have separate Firestore document paths.

## Optional provider access

- OpenStreetMap tiles use `https://tile.openstreetmap.org/{z}/{x}/{y}.png` by default. Set `VITE_OSM_TILE_URL` for an approved provider, and review the provider's usage and attribution requirements before production traffic.
- `GEMINI_API_KEY` enables optional classification. Keep it server-side. `GEMINI_MODEL` can select a model available to the configured project.
- Access to Firebase Auth, Firestore, and Storage endpoints is required for live testing. In a restricted development network, Firebase Emulator Suite also needs access to `storage.googleapis.com` for its official artifacts.

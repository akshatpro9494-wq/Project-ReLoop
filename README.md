# ReLoop — Waste Less. Live Better.

Circular resource recovery, repair, donation, and verified scrap logistics starting in **Jabalpur, Madhya Pradesh**.

## Core Capabilities
- **6 Circular Services**: Recycle, E-Waste (with isolated lithium battery safety), Donate, Repair, Exchange, and Sell Scrap.
- **Role-Based Portals**: Citizen, Collector, Partner, and Administrator portals backed by Cloud Firestore security rules (`/admins/{uid}`, `/staff/{uid}`) plus an isolated Public Demonstration Mode.
- **MediaDevices Camera + Upload**: Live webcam capture (`facingMode: { ideal: "environment" }`), retake, track cleanup on unmount, drag-and-drop upload, in-browser EXIF/GPS stripping, and Firebase Storage persistence.
- **3-Mode Jabalpur Location Picker**: Explicit geolocation trigger, lazy-loaded Leaflet OpenStreetMap pin picker centered on `[23.1815, 79.9864]`, and manual/saved private addresses.
- **Honest Payment & Lifecycle Accounting**: Separates indicative estimates from verified post-weighing prices, supports private citizen UPI payout preferences (`/settings/payouts`), and enforces manual reconciliation rather than fabricated payment confirmation.
- **Bilingual UI & PWA**: Full English and Hindi (`हिन्दी`) switcher, Service Worker caching, and IndexedDB local draft persistence.

## Local development

Use Node.js 24 and npm. The lockfile is committed and the local demo runs with no service credentials.

```bash
npm ci
npm run dev
```

The app and `/api/health` use port 3000 by default. Copy `.env.example` to an ignored `.env` only when you need optional integrations. Demo listings, bookings, and attached previews stay in the current browser session. IndexedDB stores local form drafts.

## Verification

```bash
npm run lint
npm run lint:rules
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Set `RELOOP_CHROMIUM_PATH` to use an installed Chromium binary. The browser suite starts Express in production mode against `dist`. To run that server interactively after building, use `NODE_ENV=production npm start`.

See [deployment configuration](docs/DEPLOYMENT.md) and the [P2 implementation report](docs/P2_FINAL_IMPLEMENTATION_REPORT.md).

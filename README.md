# ReLoop — Waste Less. Live Better.

Circular resource recovery, repair, donation, and verified scrap logistics starting in **Jabalpur, Madhya Pradesh**.

## Core Capabilities
- **6 Circular Services**: Recycle, E-Waste (with isolated lithium battery safety), Donate, Repair, Exchange, and Sell Scrap.
- **Role-Based Portals**: Citizen, Collector, Partner, and Administrator portals backed by Cloud Firestore security rules (`/admins/{uid}`, `/staff/{uid}`) plus an isolated Public Demonstration Mode.
- **MediaDevices Camera + Upload**: Live webcam capture (`facingMode: { ideal: "environment" }`), retake, track cleanup on unmount, drag-and-drop upload, in-browser EXIF/GPS stripping, and Firebase Storage persistence.
- **3-Mode Jabalpur Location Picker**: Explicit geolocation trigger, lazy-loaded Leaflet OpenStreetMap pin picker centered on `[23.1815, 79.9864]`, and manual/saved private addresses.
- **Honest Payment & Lifecycle Accounting**: Separates indicative estimates from verified post-weighing prices, supports private citizen UPI payout preferences (`/settings/payouts`), and enforces manual reconciliation rather than fabricated payment confirmation.
- **Bilingual UI & PWA**: Full English and Hindi (`हिन्दी`) switcher, Service Worker caching, and IndexedDB local draft persistence.

## Local Development
```bash
bun install
npm run dev
```

## Verification Commands
```bash
npm run lint
npx eslint firestore.rules
npm test
npm run build
```

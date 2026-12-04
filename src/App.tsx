/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ReLoopProvider } from './context/ReLoopContext';
import { CreateListingPage } from './pages/CreateListingPage';
import { HomePage } from './pages/HomePage';
import { InfoPage } from './pages/InfoPages';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { NotificationsPage, SavedItemsPage } from './pages/NotificationsAndSavedPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { OrdersPage } from './pages/OrdersPage';
import { PartnersPage } from './pages/PartnersPage';
import { ProfileAndSettingsPage } from './pages/ProfileAndSettingsPage';
import { ServicesPage } from './pages/ServicesPage';

// Route-level code splitting for heavy map/camera/portal modules
const PickupSchedulePage = lazy(() =>
  import('./pages/PickupSchedulePage').then((m) => ({ default: m.PickupSchedulePage }))
);
const DashboardAndImpactPage = lazy(() =>
  import('./pages/DashboardAndImpactPage').then((m) => ({ default: m.DashboardAndImpactPage }))
);
const CollectorPortalPage = lazy(() =>
  import('./pages/CollectorPortalPage').then((m) => ({ default: m.CollectorPortalPage }))
);
const PartnerPortalPage = lazy(() =>
  import('./pages/PartnerPortalPage').then((m) => ({ default: m.PartnerPortalPage }))
);
const AdminPortalPage = lazy(() =>
  import('./pages/AdminPortalPage').then((m) => ({ default: m.AdminPortalPage }))
);

const RouteLoadingFallback: React.FC = () => (
  <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-[#55615A]">
    Loading workspace...
  </div>
);

export default function App() {
  return (
    <ErrorBoundary>
      <ReLoopProvider>
        <BrowserRouter>
          <AppShell>
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/services" element={<ServicesPage />} />
                <Route path="/recycle" element={<ServicesPage activeCategory="recycle" />} />
                <Route path="/e-waste" element={<ServicesPage activeCategory="e-waste" />} />
                <Route path="/donate" element={<ServicesPage activeCategory="donate" />} />
                <Route path="/repair" element={<ServicesPage activeCategory="repair" />} />
                <Route path="/exchange" element={<ServicesPage activeCategory="exchange" />} />
                <Route path="/sell-scrap" element={<ServicesPage activeCategory="sell-scrap" />} />

                <Route path="/marketplace" element={<MarketplacePage />} />
                <Route path="/listings/create" element={<CreateListingPage />} />
                <Route path="/listings/:id" element={<ListingDetailPage />} />

                <Route path="/partners" element={<PartnersPage />} />
                <Route path="/partners/:id" element={<PartnersPage />} />

                <Route path="/pickup" element={<PickupSchedulePage />} />
                <Route path="/checkout" element={<PickupSchedulePage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/orders/:id" element={<OrderDetailPage />} />
                <Route path="/track" element={<OrdersPage trackMode />} />

                <Route path="/dashboard" element={<DashboardAndImpactPage mode="dashboard" />} />
                <Route path="/impact" element={<DashboardAndImpactPage mode="impact" />} />

                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/saved" element={<SavedItemsPage />} />

                <Route path="/login" element={<ProfileAndSettingsPage section="login" />} />
                <Route path="/profile" element={<ProfileAndSettingsPage section="profile" />} />
                <Route path="/settings" element={<ProfileAndSettingsPage section="profile" />} />
                <Route
                  path="/settings/addresses"
                  element={<ProfileAndSettingsPage section="addresses" />}
                />
                <Route
                  path="/settings/payouts"
                  element={<ProfileAndSettingsPage section="payouts" />}
                />

                <Route path="/collector" element={<CollectorPortalPage />} />
                <Route path="/partner" element={<PartnerPortalPage />} />
                <Route path="/admin" element={<AdminPortalPage />} />

                <Route path="/help" element={<InfoPage page="help" />} />
                <Route path="/about" element={<InfoPage page="about" />} />
                <Route path="/privacy" element={<InfoPage page="privacy" />} />
                <Route path="/terms" element={<InfoPage page="terms" />} />
                <Route path="*" element={<InfoPage page="not_found" />} />
              </Routes>
            </Suspense>
          </AppShell>
        </BrowserRouter>
      </ReLoopProvider>
    </ErrorBoundary>
  );
}

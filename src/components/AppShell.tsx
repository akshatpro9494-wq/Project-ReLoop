import React from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Bell,
  CalendarPlus,
  Compass,
  Home,
  Package,
  User as UserIcon,
  WifiOff,
} from 'lucide-react';
import { useReLoop } from '../context/ReLoopContext';
import { BrandMark } from './BrandMark';
import { PWAInstallButton, useOnlineStatus } from './PWAInstallButton';
import type { UserRole } from '../types/domain';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    lang,
    setLang,
    t,
    firebaseUser,
    demoMode,
    demoPortalRole,
    effectiveRole,
    setDemoPortalRole,
    notifications,
    authError,
    clearAuthError,
  } = useReLoop();

  const isOnline = useOnlineStatus();
  const location = useLocation();
  const unreadCount = notifications.filter((n) => !n.read).length;

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b-2 ${
      isActive
        ? 'text-[#163D2B] border-[#287A50]'
        : 'text-[#55615A] border-transparent hover:text-[#163D2B] hover:border-[#287A50]/40'
    }`;

  const mobileTabClass = (isActive: boolean) =>
    `flex flex-col items-center justify-center min-h-[44px] min-w-[44px] px-1 text-[11px] font-medium transition-colors ${
      isActive ? 'text-[#163D2B]' : 'text-[#55615A]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-organic-paper text-[#242D28] overflow-x-hidden">
      {/* Top Bar strictly obeying 3-Zone Contract: Brand | 5 Nav Links | 1 Primary CTA */}
      <header className="sticky top-0 z-30 bg-[#F7F6EF]/95 backdrop-blur-sm border-b border-[#242D28]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-lg font-display font-semibold tracking-tight text-[#163D2B] whitespace-nowrap shrink-0"
          >
            <BrandMark variant="dark" className="w-6 h-6 shrink-0" />
            <span>ReLoop</span>
          </Link>

          {/* Zone 2: 5 concise single-line navigation links (Desktop) */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
            <NavLink to="/services" className={navLinkClass}>
              {t.nav.services}
            </NavLink>
            <NavLink to="/marketplace" className={navLinkClass}>
              {t.nav.explore}
            </NavLink>
            <NavLink to="/partners" className={navLinkClass}>
              {t.nav.partners}
            </NavLink>
            <NavLink to="/orders" className={navLinkClass}>
              {t.nav.orders}
            </NavLink>
            <NavLink to="/impact" className={navLinkClass}>
              {t.nav.impact}
            </NavLink>
          </nav>

          {/* Zone 3: 1 Primary CTA on desktop, compact Profile/Orders trigger on mobile */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/pickup"
              className="hidden md:inline-flex items-center px-4 py-2 rounded-lg bg-[#163D2B] text-[#F7F6EF] text-sm font-medium hover:bg-[#287A50] transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.schedulePickup}
            </Link>
            <Link
              to="/notifications"
              aria-label={`Notifications (${unreadCount} unread)`}
              className="md:hidden relative min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#163D2B]"
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 text-[10px] font-mono font-semibold bg-[#287A50] text-white rounded px-1">
                  {unreadCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Secondary Workspace Utility Bar (Non-sticky so mobile sticky height stays strictly <= 15%) */}
      <div className="bg-[#EFECE1]/75 border-b border-[#242D28]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[#55615A]">
            <span className="font-medium text-[#163D2B]">
              {demoMode ? 'Public Demo Mode' : 'Signed In'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{t.brand.region}</span>
            {demoMode && (
              <>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <label htmlFor="demo-portal-role" className="sr-only">
                  Demo Portal Role
                </label>
                <select
                  id="demo-portal-role"
                  value={demoPortalRole}
                  onChange={(e) => setDemoPortalRole(e.target.value as UserRole)}
                  className="bg-white border border-[#242D28]/15 rounded-md px-2 py-1 text-xs font-medium text-[#163D2B]"
                >
                  <option value="citizen">Portal: Citizen (Demo)</option>
                  <option value="collector">Portal: Collector (Demo)</option>
                  <option value="partner">Portal: Partner (Demo)</option>
                  <option value="admin">Portal: Admin (Demo)</option>
                </select>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {effectiveRole === 'collector' && (
              <Link to="/collector" className="font-medium text-[#287A50] hover:underline whitespace-nowrap">
                Collector Workspace
              </Link>
            )}
            {effectiveRole === 'partner' && (
              <Link to="/partner" className="font-medium text-[#287A50] hover:underline whitespace-nowrap">
                Partner Workspace
              </Link>
            )}
            {effectiveRole === 'admin' && (
              <Link to="/admin" className="font-medium text-[#287A50] hover:underline whitespace-nowrap">
                Admin Console
              </Link>
            )}

            <PWAInstallButton />

            <div className="inline-flex items-center border border-[#242D28]/15 rounded-md bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 text-xs font-medium transition-colors ${
                  lang === 'en' ? 'bg-[#163D2B] text-[#F7F6EF]' : 'text-[#55615A] hover:text-[#163D2B]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`px-2 py-1 text-xs font-medium transition-colors ${
                  lang === 'hi' ? 'bg-[#163D2B] text-[#F7F6EF]' : 'text-[#55615A] hover:text-[#163D2B]'
                }`}
              >
                हिन्दी
              </button>
            </div>

            <Link
              to="/notifications"
              className="hidden md:inline-flex items-center gap-1.5 text-[#55615A] hover:text-[#163D2B] whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="tabular-nums">{unreadCount}</span>
            </Link>

            <Link
              to={firebaseUser ? '/profile' : '/login'}
              className="font-medium text-[#163D2B] hover:underline whitespace-nowrap"
            >
              {firebaseUser ? firebaseUser.displayName || t.nav.profile : t.nav.signIn}
            </Link>
          </div>
        </div>
      </div>

      {/* Offline Status Banner */}
      {!isOnline && (
        <div
          role="status"
          className="bg-[#92785C] text-[#F7F6EF] px-4 py-2 text-xs flex items-center justify-center gap-2 text-center"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t.common.offlineBanner}</span>
        </div>
      )}

      {/* Actionable Firebase Auth Error Banner (e.g. auth/unauthorized-domain) */}
      {authError && (
        <div
          role="alert"
          className="bg-[#163D2B] text-[#F7F6EF] px-4 py-3 text-xs border-b border-white/15"
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div>
              <strong className="font-semibold">Authentication Notice ({authError.code}): </strong>
              <span>{authError.message}</span>
            </div>
            <button
              type="button"
              onClick={clearAuthError}
              className="px-2.5 py-1 rounded border border-white/25 text-xs hover:bg-white/10"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main id="main-content" className="flex-1 pb-20 md:pb-8">
        {children}
      </main>

      {/* Clean Editorial Footer */}
      <footer className="bg-[#163D2B] text-[#F7F6EF] border-t border-white/10 pb-20 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2.5">
              <BrandMark variant="light" className="w-6 h-6" />
              <span className="font-display text-lg font-semibold">ReLoop</span>
            </div>
            <p className="text-sm text-[#F7F6EF]/80 leading-relaxed max-w-xs">
              {t.brand.tagline} Circular recovery, repair, donation, and verified scrap logistics for{' '}
              {t.brand.region}.
            </p>
          </div>

          <div className="space-y-2 text-sm">
            <h2 className="font-semibold text-[#CDE89A]">Services</h2>
            <ul className="space-y-1.5 text-[#F7F6EF]/80">
              <li><Link to="/recycle" className="hover:text-white">Recycle</Link></li>
              <li><Link to="/e-waste" className="hover:text-white">E-Waste</Link></li>
              <li><Link to="/donate" className="hover:text-white">Donate</Link></li>
              <li><Link to="/repair" className="hover:text-white">Repair</Link></li>
              <li><Link to="/exchange" className="hover:text-white">Exchange</Link></li>
              <li><Link to="/sell-scrap" className="hover:text-white">Sell Scrap</Link></li>
            </ul>
          </div>

          <div className="space-y-2 text-sm">
            <h2 className="font-semibold text-[#CDE89A]">Portals & Tools</h2>
            <ul className="space-y-1.5 text-[#F7F6EF]/80">
              <li><Link to="/dashboard" className="hover:text-white">Citizen Dashboard</Link></li>
              <li><Link to="/track" className="hover:text-white">Track Collection</Link></li>
              <li><Link to="/collector" className="hover:text-white">Collector Portal</Link></li>
              <li><Link to="/partner" className="hover:text-white">Partner Portal</Link></li>
              <li><Link to="/admin" className="hover:text-white">Administrator</Link></li>
              <li><Link to="/settings/payouts" className="hover:text-white">UPI Payout Settings</Link></li>
            </ul>
          </div>

          <div className="space-y-2 text-sm">
            <h2 className="font-semibold text-[#CDE89A]">Trust & Governance</h2>
            <ul className="space-y-1.5 text-[#F7F6EF]/80">
              <li><Link to="/help" className="hover:text-white">{t.common.help}</Link></li>
              <li><Link to="/about" className="hover:text-white">{t.common.about}</Link></li>
              <li><Link to="/privacy" className="hover:text-white">{t.common.privacy}</Link></li>
              <li><Link to="/terms" className="hover:text-white">{t.common.terms}</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-[#F7F6EF]/65">
          <span>© 2026 ReLoop · Jabalpur Circular Platform</span>
          <span>Demonstration records are explicitly isolated and labeled.</span>
        </div>
      </footer>

      {/* Mobile Native-Like Bottom Tab Bar (5 primary thumb-zone tabs) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#F7F6EF]/95 backdrop-blur-md border-t border-[#242D28]/12 pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          <Link to="/" className={mobileTabClass(location.pathname === '/')}>
            <Home className="w-5 h-5 mb-0.5" aria-hidden="true" />
            <span>{t.nav.home}</span>
          </Link>
          <Link
            to="/marketplace"
            className={mobileTabClass(location.pathname.startsWith('/marketplace'))}
          >
            <Compass className="w-5 h-5 mb-0.5" aria-hidden="true" />
            <span>{t.nav.explore}</span>
          </Link>
          <Link to="/pickup" className={mobileTabClass(location.pathname.startsWith('/pickup'))}>
            <CalendarPlus className="w-5 h-5 mb-0.5 text-[#287A50]" aria-hidden="true" />
            <span>{t.nav.pickup}</span>
          </Link>
          <Link to="/orders" className={mobileTabClass(location.pathname.startsWith('/orders'))}>
            <Package className="w-5 h-5 mb-0.5" aria-hidden="true" />
            <span>{t.nav.orders}</span>
          </Link>
          <Link
            to="/profile"
            className={mobileTabClass(
              location.pathname.startsWith('/profile') || location.pathname.startsWith('/settings')
            )}
          >
            <UserIcon className="w-5 h-5 mb-0.5" aria-hidden="true" />
            <span>{t.nav.profile}</span>
          </Link>
        </div>
      </nav>
    </div>
  );
};

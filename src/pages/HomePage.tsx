import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Cpu,
  Gift,
  Recycle,
  RefreshCw,
  Scale,
  Search,
  Wrench,
} from 'lucide-react';
import { useReLoop } from '../context/ReLoopContext';
import { SafeImage } from '../components/SafeImage';
import { calculateEnvironmentalMetrics } from '../lib/impact';
import { calculateIndicativePricePaise, formatInrFromPaise } from '../lib/lifecycle';
import { EASE_OUT_EXPO } from '../lib/motion';
import type { ServiceCategory } from '../types/domain';

const SERVICE_META: {
  id: ServiceCategory;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'recycle', path: '/recycle', icon: Recycle },
  { id: 'e-waste', path: '/e-waste', icon: Cpu },
  { id: 'donate', path: '/donate', icon: Gift },
  { id: 'repair', path: '/repair', icon: Wrench },
  { id: 'exchange', path: '/exchange', icon: RefreshCw },
  { id: 'sell-scrap', path: '/sell-scrap', icon: Scale },
];

export const HomePage: React.FC = () => {
  const { t, listings, partners, pickupRequests, demoMode } = useReLoop();
  const navigate = useNavigate();

  // Interactive Scrap Value Estimator state
  const scrapPartner = partners.find((p) => p.categories.includes('sell-scrap')) || partners[0];
  const scrapRates = scrapPartner?.indicativePricing || [];
  const [selectedMaterial, setSelectedMaterial] = useState(
    scrapRates[0]?.material || 'Mixed Paper & Newspapers'
  );
  const [estWeightKg, setEstWeightKg] = useState<number>(10);
  const [trackingCode, setTrackingCode] = useState('');

  const activeRate =
    scrapRates.find((r) => r.material === selectedMaterial) || scrapRates[0];
  const estimatedPaise = calculateIndicativePricePaise(
    estWeightKg,
    activeRate?.ratePaise || 0
  );

  const featuredListings = useMemo(
    () => listings.filter((l) => l.status === 'active').slice(0, 3),
    [listings]
  );

  const metrics = useMemo(
    () => calculateEnvironmentalMetrics(pickupRequests),
    [pickupRequests]
  );

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = trackingCode.trim();
    navigate(clean ? `/track?ref=${encodeURIComponent(clean)}` : '/track');
  };

  return (
    <div className="space-y-16 md:space-y-24">
      {/* 1. Flagship Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 md:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
            className="lg:col-span-6 flex flex-col justify-center space-y-6"
          >
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#92785C]">
              {t.brand.region} · {t.brand.tagline}
            </p>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.08] tracking-tight text-[#163D2B]">
              {t.hero.headline}
            </h1>

            <p className="text-base sm:text-lg text-[#55615A] leading-relaxed max-w-xl">
              {t.hero.subheadline}
            </p>

            <p className="text-sm text-[#55615A] max-w-lg leading-relaxed">
              {t.hero.regionNote}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/pickup"
                className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] rounded-xl bg-[#163D2B] text-[#F7F6EF] text-sm font-medium hover:bg-[#287A50] transition-colors"
              >
                <span>{t.hero.primaryCta}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>

              <Link
                to="/sell-scrap"
                className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] rounded-xl border border-[#163D2B]/25 bg-white text-[#163D2B] text-sm font-medium hover:bg-[#EFECE1] transition-colors"
              >
                <span>{t.hero.secondaryCta}</span>
              </Link>
            </div>

            {/* Quick Tracking Bar */}
            <form
              onSubmit={handleTrackSubmit}
              className="pt-2 flex flex-col sm:flex-row gap-2 max-w-md"
            >
              <label htmlFor="hero-track-input" className="sr-only">
                Collection reference code
              </label>
              <input
                id="hero-track-input"
                type="text"
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                placeholder="Track code (e.g. RLP-JBP-1001)"
                className="flex-1 rounded-lg border border-[#242D28]/20 bg-white px-3.5 py-2.5 text-sm font-mono placeholder:font-sans"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#EFECE1] text-[#163D2B] text-sm font-medium hover:bg-[#CDE89A]/50 transition-colors"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>Track</span>
              </button>
            </form>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
            className="lg:col-span-6"
          >
            <div className="h-full rounded-2xl overflow-hidden border border-[#242D28]/12 bg-[#EFECE1]">
              <img
                src="/src/assets/images/hero_reloop_circular_1796359847374.jpg"
                alt="Sorted cardboard, amber glass bottles, brushed aluminum canisters, and restored copper on warm travertine"
                referrerPolicy="no-referrer"
                className="w-full h-full min-h-[260px] lg:min-h-[420px] object-cover"
              />
            </div>
          </motion.div>
        </div>

        {/* Full-width KPI & Environmental Ledger Strip below Hero */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-[#242D28]/12 py-6">
          <div>
            <p className="text-xs text-[#55615A]">
              Collected Material {demoMode ? '(Demo)' : ''}
            </p>
            <p className="font-mono text-2xl font-semibold text-[#163D2B] tabular-nums mt-1">
              {metrics.totalCollectedKg} kg
            </p>
          </div>
          <div>
            <p className="text-xs text-[#55615A]">
              Verified Recycled {demoMode ? '(Demo)' : ''}
            </p>
            <p className="font-mono text-2xl font-semibold text-[#287A50] tabular-nums mt-1">
              {metrics.verifiedRecycledKg} kg
            </p>
          </div>
          <div>
            <p className="text-xs text-[#55615A]">Completed Collections</p>
            <p className="font-mono text-2xl font-semibold text-[#163D2B] tabular-nums mt-1">
              {metrics.completedCollectionsCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#55615A]">Scrap Payouts Recorded</p>
            <p className="font-mono text-2xl font-semibold text-[#163D2B] tabular-nums mt-1">
              {formatInrFromPaise(metrics.recordedScrapEarningsPaise)}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Six Core Service Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[#92785C] font-medium">
              01. Six Circular Pathways
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#163D2B] mt-1">
              Choose how each item continues
            </h2>
          </div>
          <Link to="/services" className="text-sm font-medium text-[#287A50] hover:underline">
            Explore all services
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {SERVICE_META.map(({ id, path, icon: Icon }) => {
            const copy = t.categories[id];
            return (
              <Link
                key={id}
                to={path}
                className="group rounded-2xl bg-white border border-[#242D28]/12 p-6 flex flex-col justify-between hover:border-[#287A50]/50 transition-colors"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-[#EFECE1] text-[#163D2B] flex items-center justify-center group-hover:bg-[#163D2B] group-hover:text-[#F7F6EF] transition-colors">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#163D2B]">
                    {copy.title}
                  </h3>
                  <p className="text-sm text-[#55615A] leading-relaxed">{copy.subtitle}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-[#287A50]">
                  <span>Open {copy.title}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. Interactive Scrap Value Estimator + Circular Economy Model */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[#163D2B] text-[#F7F6EF] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs uppercase tracking-[0.12em] text-[#CDE89A] font-medium">
              02. Transparent Scrap Estimator
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold">
              Know indicative scrap rates before scheduling
            </h2>
            <p className="text-sm text-[#F7F6EF]/80 leading-relaxed">
              Indicative values help you estimate earnings ahead of pickup. Final price is always
              calculated from verified scale weight at collection and requires your agreement.
            </p>
            <p className="text-xs text-[#CDE89A]/90">
              {scrapPartner?.isDemoData
                ? 'Rates shown below come from explicitly labeled demonstration rate cards.'
                : 'Rates from participating verified partners.'}
            </p>
          </div>

          <div className="lg:col-span-6 bg-[#F7F6EF] text-[#242D28] rounded-xl p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="est-material"
                  className="block text-xs font-medium text-[#55615A] mb-1"
                >
                  Material Grade
                </label>
                <select
                  id="est-material"
                  value={selectedMaterial}
                  onChange={(e) => setSelectedMaterial(e.target.value)}
                  className="w-full rounded-lg border border-[#242D28]/20 bg-white px-3 py-2.5 text-sm"
                >
                  {scrapRates.map((rate) => (
                    <option key={rate.material} value={rate.material}>
                      {rate.material} ({formatInrFromPaise(rate.ratePaise)}/{rate.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="est-weight"
                  className="block text-xs font-medium text-[#55615A] mb-1"
                >
                  Estimated Weight (kg)
                </label>
                <input
                  id="est-weight"
                  type="number"
                  min={1}
                  max={5000}
                  step={0.5}
                  value={estWeightKg}
                  onChange={(e) => setEstWeightKg(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-lg border border-[#242D28]/20 bg-white px-3 py-2.5 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#242D28]/10 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#55615A]">Indicative Estimated Payout</p>
                <p className="font-mono text-2xl font-semibold text-[#163D2B] tabular-nums">
                  {formatInrFromPaise(estimatedPaise)}
                </p>
              </div>
              <Link
                to={`/pickup?category=sell-scrap&material=${encodeURIComponent(selectedMaterial)}&weight=${estWeightKg}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#287A50] text-white text-sm font-medium hover:bg-[#163D2B] transition-colors"
              >
                <span>Schedule Scrap Pickup</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Featured Marketplace Listings */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[#92785C] font-medium">
              03. Neighborhood Reuse & Exchange
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#163D2B] mt-1">
              Featured circular listings
            </h2>
          </div>
          <Link to="/marketplace" className="text-sm font-medium text-[#287A50] hover:underline">
            Browse marketplace
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featuredListings.map((item) => (
            <Link
              key={item.id}
              to={`/listings/${item.id}`}
              className="group rounded-2xl bg-white border border-[#242D28]/12 overflow-hidden flex flex-col hover:border-[#287A50]/50 transition-colors"
            >
              <SafeImage src={item.imageUrls[0]} alt={item.title} />
              <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <p className="text-xs text-[#55615A]">
                    <span>{item.serviceCategory}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{item.generalLocality}</span>
                    {item.isDemoData && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="text-[#92785C]">Demo listing</span>
                      </>
                    )}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-[#163D2B] group-hover:text-[#287A50] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#55615A] line-clamp-2">{item.description}</p>
                </div>
                <div className="pt-2 border-t border-[#242D28]/10 flex items-center justify-between text-sm">
                  <span className="font-mono font-medium text-[#163D2B] tabular-nums">
                    {item.indicativePricePaise > 0
                      ? formatInrFromPaise(item.indicativePricePaise)
                      : 'Free / Exchange'}
                  </span>
                  <span className="text-xs text-[#55615A]">{item.condition.replace('_', ' ')}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. Participating Partners & Sustainability Guidance */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[#92785C] font-medium">
              04. Participating Ecosystem
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#163D2B] mt-1">
              Partner directory & safety guidance
            </h2>
          </div>
          <Link to="/partners" className="text-sm font-medium text-[#287A50] hover:underline">
            View all partners
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {partners.slice(0, 3).map((partner) => (
            <Link
              key={partner.id}
              to={`/partners/${partner.id}`}
              className="rounded-2xl bg-white border border-[#242D28]/12 overflow-hidden flex flex-col hover:border-[#287A50]/50 transition-colors"
            >
              <SafeImage src={partner.imageUrl} alt={partner.name} />
              <div className="p-5 space-y-2">
                <p className="text-xs text-[#55615A]">
                  <span>{partner.organizationType.replace('_', ' ')}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{partner.isDemoData ? 'Synthetic Demo Record' : 'Verified Partner'}</span>
                </p>
                <h3 className="font-display text-lg font-semibold text-[#163D2B]">
                  {partner.name}
                </h3>
                <p className="text-xs text-[#55615A]">
                  Zones: {partner.serviceZones.join(', ')}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};

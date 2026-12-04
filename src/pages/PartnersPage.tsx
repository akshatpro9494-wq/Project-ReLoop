import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin } from 'lucide-react';
import { useReLoop } from '../context/ReLoopContext';
import { SafeImage } from '../components/SafeImage';
import { JABALPUR_LOCALITIES } from '../lib/jabalpur';
import { formatInrFromPaise } from '../lib/lifecycle';
import type { ServiceCategory } from '../types/domain';

export const PartnersPage: React.FC = () => {
  const language = useReLoop().lang;
  const local = (english: string, hindi: string) => language === 'hi' ? hindi : english;
  const { id } = useParams<{ id?: string }>();
  const { partners } = useReLoop();

  const [categoryFilter, setCategoryFilter] = useState<ServiceCategory | 'all'>('all');
  const [zoneFilter, setZoneFilter] = useState<string>('all');

  const selectedPartner = id ? partners.find((p) => p.id === id) : undefined;

  const filtered = useMemo(() => {
    return partners.filter((p) => {
      if (!p.active) return false;
      if (categoryFilter !== 'all' && !p.categories.includes(categoryFilter)) return false;
      if (zoneFilter !== 'all' && !p.serviceZones.includes(zoneFilter)) return false;
      return true;
    });
  }, [partners, categoryFilter, zoneFilter]);

  if (id && !selectedPartner) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-semibold text-[#163D2B]">Partner not found</h1>
        <Link
          to="/partners"
          className="inline-flex px-5 py-2.5 rounded-xl bg-[#163D2B] text-[#F7F6EF] text-sm font-medium"
        >
          Back to Partner Directory
        </Link>
      </div>
    );
  }

  if (selectedPartner) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <Link
          to="/partners"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#55615A] hover:text-[#163D2B]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>All Participating Partners</span>
        </Link>

        <div className="rounded-2xl bg-white border border-[#242D28]/12 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SafeImage
              src={selectedPartner.imageUrl}
              alt={selectedPartner.name}
              aspectClassName="h-full min-h-[240px]"
            />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-8 space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs text-[#55615A]">
                <span>{selectedPartner.organizationType.replace('_', ' ')}</span>
                <span aria-hidden="true"> · </span>
                <span>
                  {__RELOOP_FIXTURES__ && selectedPartner.isDemoData
                    ? 'Fictional Demonstration Record'
                    : selectedPartner.verified
                    ? 'Admin Verified Partner'
                    : 'Pending Verification'}
                </span>
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#163D2B]">
                {selectedPartner.name}
              </h1>
            </div>

            <p className="text-sm text-[#55615A] leading-relaxed">
              {selectedPartner.description}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-y border-[#242D28]/10 py-4">
              <div>
                <p className="text-xs text-[#55615A] mb-1">Accepted Services</p>
                <p className="font-medium text-[#163D2B]">
                  {selectedPartner.categories.join(' · ')}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#55615A] mb-1">Jabalpur Service Zones</p>
                <p className="font-medium text-[#163D2B]">
                  {selectedPartner.serviceZones.join(', ')}
                </p>
              </div>
            </div>

            {selectedPartner.indicativePricing.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#92785C]">
                  Indicative Rate Card
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-[#242D28]/15 text-xs text-[#55615A]">
                        <th className="py-1.5 pr-4 font-medium">Material / Service</th>
                        <th className="py-1.5 pr-4 font-medium">Grade</th>
                        <th className="py-1.5 text-right font-medium">Indicative Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedPartner.indicativePricing.map((rate) => (
                        <tr key={rate.material} className="border-b border-[#242D28]/8">
                          <td className="py-2 pr-4 font-medium text-[#163D2B]">{rate.material}</td>
                          <td className="py-2 pr-4 text-[#55615A]">{rate.grade}</td>
                          <td className="py-2 text-right font-mono tabular-nums text-[#163D2B]">
                            {formatInrFromPaise(rate.ratePaise)} / {rate.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="pt-2">
              <Link
                to={`/pickup?partnerId=${selectedPartner.id}&category=${selectedPartner.categories[0] || 'recycle'}`}
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#163D2B] text-[#F7F6EF] text-sm font-medium hover:bg-[#287A50]"
              >
                <span>Book Pickup with this Partner</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs uppercase tracking-[0.12em] text-[#92785C] font-medium">
          Jabalpur Recovery & Repair Network
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#163D2B]">
          Participating Partners
        </h1>
        <p className="text-sm text-[#55615A]">
          No real Jabalpur scrap dealers or NGOs are invented here. Sample entities shown below are
          verified partners in the ReLoop directory.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 items-center bg-white p-4 rounded-2xl border border-[#242D28]/12">
        <label htmlFor="partner-cat" className="sr-only">
          Filter by service category
        </label>
        <select
          id="partner-cat"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as ServiceCategory | 'all')}
          className="rounded-lg border border-[#242D28]/20 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All Service Categories</option>
          <option value="recycle">Recycle</option>
          <option value="e-waste">E-Waste</option>
          <option value="donate">Donate</option>
          <option value="repair">Repair</option>
          <option value="exchange">Exchange</option>
          <option value="sell-scrap">Sell Scrap</option>
        </select>

        <label htmlFor="partner-zone" className="sr-only">
          Filter by Jabalpur zone
        </label>
        <select
          id="partner-zone"
          value={zoneFilter}
          onChange={(e) => setZoneFilter(e.target.value)}
          className="rounded-lg border border-[#242D28]/20 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All Jabalpur Zones</option>
          {JABALPUR_LOCALITIES.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {filtered.map((partner) => (
          <article
            key={partner.id}
            className="rounded-2xl bg-white border border-[#242D28]/12 overflow-hidden flex flex-col"
          >
            <SafeImage src={partner.imageUrl} alt={partner.name} />
            <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <p className="text-xs text-[#55615A] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#287A50]" aria-hidden="true" />
                  <span>{__RELOOP_FIXTURES__ && partner.isDemoData ? 'Demo Partner' : local("Verified Partner", "सत्यापित भागीदार")}</span>
                  <span aria-hidden="true">·</span>
                  <span>{partner.available ? 'Accepting Pickups' : 'Paused'}</span>
                </p>
                <h2 className="font-display text-lg font-semibold text-[#163D2B]">
                  {partner.name}
                </h2>
                <p className="text-xs text-[#55615A] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{partner.serviceZones.join(', ')}</span>
                </p>
                <p className="text-xs text-[#55615A]">
                  Categories: {partner.categories.join(' · ')}
                </p>
              </div>

              <Link
                to={`/partners/${partner.id}`}
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#EFECE1] text-sm font-medium text-[#163D2B] hover:bg-[#CDE89A]/50"
              >
                View Rates & Schedule
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

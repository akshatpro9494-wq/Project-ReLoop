import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Plus, Search } from 'lucide-react';
import { useReLoop } from '../context/ReLoopContext';
import { SafeImage } from '../components/SafeImage';
import { JABALPUR_LOCALITIES } from '../lib/demoData';
import { formatInrFromPaise } from '../lib/lifecycle';
import type { ItemCondition, ServiceCategory } from '../types/domain';

const PAGE_SIZE = 6;

export const MarketplacePage: React.FC = () => {
  const { listings, savedListingIds, toggleSavedListing, t } = useReLoop();

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ServiceCategory | 'all'>('all');
  const [conditionFilter, setConditionFilter] = useState<ItemCondition | 'all'>('all');
  const [localityFilter, setLocalityFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = listings.filter((item) => {
      if (item.status !== 'active') return false;
      if (categoryFilter !== 'all' && item.serviceCategory !== categoryFilter) return false;
      if (conditionFilter !== 'all' && item.condition !== conditionFilter) return false;
      if (localityFilter !== 'all' && item.generalLocality !== localityFilter) return false;
      if (q) {
        const match =
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.materialCategory.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.indicativePricePaise - b.indicativePricePaise);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.indicativePricePaise - a.indicativePricePaise);
    }
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [listings, searchTerm, categoryFilter, conditionFilter, localityFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.12em] text-[#92785C] font-medium">
            Jabalpur Circular Marketplace
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#163D2B]">
            {t.nav.explore}
          </h1>
          <p className="text-sm text-[#55615A]">
            Only generalized localities are published. Private addresses remain protected until
            confirmed collection.
          </p>
        </div>

        <Link
          to="/listings/create"
          className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#163D2B] text-[#F7F6EF] text-sm font-medium hover:bg-[#287A50]"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Create Listing</span>
        </Link>
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-2xl bg-white border border-[#242D28]/12 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2 relative">
            <label htmlFor="market-search" className="sr-only">
              Search listings
            </label>
            <Search
              className="w-4 h-4 text-[#55615A] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="market-search"
              type="search"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Search items, materials, books, electronics..."
              className="w-full rounded-lg border border-[#242D28]/20 bg-[#F7F6EF] pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="market-category" className="sr-only">
              Category
            </label>
            <select
              id="market-category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as ServiceCategory | 'all');
                setPage(1);
              }}
              className="w-full rounded-lg border border-[#242D28]/20 bg-white px-3 py-2 text-sm"
            >
              <option value="all">All Categories</option>
              <option value="recycle">Recycle</option>
              <option value="e-waste">E-Waste</option>
              <option value="donate">Donate</option>
              <option value="repair">Repair</option>
              <option value="exchange">Exchange</option>
              <option value="sell-scrap">Sell Scrap</option>
            </select>
          </div>

          <div>
            <label htmlFor="market-locality" className="sr-only">
              Locality
            </label>
            <select
              id="market-locality"
              value={localityFilter}
              onChange={(e) => {
                setLocalityFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[#242D28]/20 bg-white px-3 py-2 text-sm"
            >
              <option value="all">All Localities</option>
              {JABALPUR_LOCALITIES.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="market-sort" className="sr-only">
              Sort by
            </label>
            <select
              id="market-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'price_asc' | 'price_desc')}
              className="w-full rounded-lg border border-[#242D28]/20 bg-white px-3 py-2 text-sm"
            >
              <option value="newest">Newest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#55615A]">Condition:</span>
          {(['all', 'like_new', 'good', 'fair', 'for_parts', 'scrap'] as const).map((cond) => (
            <button
              key={cond}
              type="button"
              onClick={() => {
                setConditionFilter(cond);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                conditionFilter === cond
                  ? 'bg-[#163D2B] text-[#F7F6EF]'
                  : 'bg-[#EFECE1] text-[#55615A] hover:text-[#163D2B]'
              }`}
            >
              {cond === 'all' ? 'Any' : cond.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {paginated.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#242D28]/12 p-10 text-center space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#163D2B]">
            No matching listings found
          </h2>
          <p className="text-sm text-[#55615A]">
            Adjust your locality or category filters, or publish a new item listing.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setCategoryFilter('all');
              setConditionFilter('all');
              setLocalityFilter('all');
            }}
            className="px-4 py-2 rounded-lg bg-[#163D2B] text-white text-sm font-medium"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {paginated.map((item) => {
            const isSaved = savedListingIds.includes(item.id);
            return (
              <article
                key={item.id}
                className="rounded-2xl bg-white border border-[#242D28]/12 overflow-hidden flex flex-col"
              >
                <Link to={`/listings/${item.id}`} className="block">
                  <SafeImage src={item.imageUrls[0]} alt={item.title} />
                </Link>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <p className="text-xs text-[#55615A]">
                      <span>{item.serviceCategory}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.generalLocality}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.availability}</span>
                      {item.isDemoData && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#92785C]">Demo Data</span>
                        </>
                      )}
                    </p>
                    <Link to={`/listings/${item.id}`}>
                      <h2 className="font-display text-lg font-semibold text-[#163D2B] hover:text-[#287A50]">
                        {item.title}
                      </h2>
                    </Link>
                    <p className="text-sm text-[#55615A] line-clamp-2">{item.description}</p>
                  </div>

                  <div className="pt-3 border-t border-[#242D28]/10 flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-[#163D2B] tabular-nums">
                      {item.indicativePricePaise > 0
                        ? formatInrFromPaise(item.indicativePricePaise)
                        : 'Free / Exchange'}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSavedListing(item.id)}
                        aria-label={isSaved ? `Unsave ${item.title}` : `Save ${item.title}`}
                        className={`min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg border transition-colors ${
                          isSaved
                            ? 'bg-[#163D2B] text-[#CDE89A] border-[#163D2B]'
                            : 'border-[#242D28]/15 text-[#55615A] hover:bg-[#EFECE1]'
                        }`}
                      >
                        <Bookmark className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <Link
                        to={`/listings/${item.id}`}
                        className="px-3.5 py-2 rounded-lg bg-[#EFECE1] text-xs font-medium text-[#163D2B] hover:bg-[#CDE89A]/50"
                      >
                        View
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-4 py-2 rounded-lg border border-[#242D28]/20 text-sm disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-sm font-mono tabular-nums text-[#55615A]">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-4 py-2 rounded-lg border border-[#242D28]/20 text-sm disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};

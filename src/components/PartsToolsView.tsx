import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  Info,
  Package,
  Search,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import {
  PART_TOOL_CATEGORIES,
  type PartToolCategory,
  type PartToolItem,
} from '../types/repair';
import { MediaImage } from './MediaImage';
import { trackAffiliateClick } from '../services/adminSuiteService';

interface PartsToolsViewProps {
  items: PartToolItem[];
  loading?: boolean;
  isAdmin?: boolean;
  onOpenAdminPartsTools?: () => void;
}

export function PartsToolsView({
  items,
  loading = false,
  isAdmin = false,
  onOpenAdminPartsTools,
}: PartsToolsViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | PartToolCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.retailerName.toLowerCase().includes(q) ||
        item.compatibilityNote.toLowerCase().includes(q)
      );
    });
  }, [items, selectedCategory, searchQuery]);

  const hasAnyAffiliate = useMemo(() => items.some((i) => i.isAffiliate), [items]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400 mb-2">
            <Wrench className="w-4 h-4" />
            Parts & Tools Center
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
            Trusted Gear for DIY Repairs
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400 text-base leading-relaxed">
            Curated hand tools, diagnostic scanners, maintenance supplies, and safety equipment selected by WrenchItGuide editors. Always confirm exact vehicle fitment on the retailer page before ordering.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tools, scanners, parts..."
            className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-orange-500"
          />
        </div>
      </div>

      {/* Disclosure Notice */}
      <div className="bg-slate-50 dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-500 dark:text-blue-400 shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <strong className="font-semibold text-slate-900 dark:text-white">
            Fitment & Disclosure:
          </strong>{' '}
          {hasAnyAffiliate
            ? 'Some retailer links below are marked as affiliate links — WrenchItGuide may earn a small commission at no extra cost to you. '
            : 'Items marked as affiliate links help support WrenchItGuide at no extra cost to you. '}
          Live prices and stock are managed by the retailer, and compatibility notes are provided as general guidance only.
        </p>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
        {(['All', ...PART_TOOL_CATEGORIES] as const).map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[38px] px-3.5 rounded-xl text-sm font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F97316] border-[#F97316] text-white'
                  : 'bg-white dark:bg-[#131720] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-orange-400/50'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-72 rounded-2xl bg-slate-100 dark:bg-[#131720] border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center max-w-2xl mx-auto">
          <Package className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-2">
            {items.length === 0
              ? 'No curated parts or tools published yet'
              : 'No matching items found'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">
            {items.length === 0
              ? 'WrenchItGuide only lists curated items vetted by our team. Check back soon or add entries from the Admin Console.'
              : 'Try adjusting your category filter or search phrase.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setSearchQuery('');
                }}
                className="min-h-[40px] px-4 rounded-xl bg-slate-100 dark:bg-[#1D2432] text-sm font-medium text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Reset filters
              </button>
            )}
            {isAdmin && onOpenAdminPartsTools && (
              <button
                type="button"
                onClick={onOpenAdminPartsTools}
                className="min-h-[40px] px-4 rounded-xl bg-[#F97316] text-sm font-semibold text-white hover:bg-[#EA580C] transition-colors cursor-pointer"
              >
                Manage Parts & Tools in Admin
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col shadow-sm hover:border-orange-500/40 transition-colors"
            >
              {item.imageUrl ? (
                <div className="aspect-[16/10] bg-slate-100 dark:bg-[#0B0D10] overflow-hidden">
                  <MediaImage
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="aspect-[16/10] bg-slate-100 dark:bg-[#0B0D10] flex items-center justify-center border-b border-slate-200 dark:border-slate-800">
                  <Wrench className="w-9 h-9 text-slate-400 dark:text-slate-600" />
                </div>
              )}

              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 text-xs mb-2">
                  <span className="font-semibold text-orange-600 dark:text-orange-400">
                    {item.category}
                  </span>
                  {item.isAffiliate && (
                    <span className="text-slate-500 dark:text-slate-400">
                      Affiliate link
                    </span>
                  )}
                </div>

                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug mb-2">
                  {item.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-4 flex-1">
                  {item.description}
                </p>

                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-start gap-1.5 mb-4 bg-slate-50 dark:bg-[#0B0D10] border border-slate-200/80 dark:border-slate-800 rounded-lg p-2.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>
                    {item.compatibilityNote || 'Verify exact fitment for your vehicle year, make, model, and engine before purchasing.'}
                  </span>
                </div>

                {item.retailerUrl ? (
                  <a
                    href={item.retailerUrl}
                    target="_blank"
                    rel={item.isAffiliate ? 'noopener noreferrer sponsored' : 'noopener noreferrer'}
                    onClick={() => {
                      if (item.isAffiliate) {
                        trackAffiliateClick({
                          itemId: item.id,
                          itemTitle: item.title,
                          retailerName: item.retailerName || 'Retailer',
                          targetUrl: item.retailerUrl,
                        });
                      }
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>
                      View at {item.retailerName || 'Retailer'}
                    </span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                ) : (
                  <span className="min-h-[42px] px-4 rounded-xl bg-slate-100 dark:bg-[#1D2432] text-slate-500 dark:text-slate-400 text-sm font-medium inline-flex items-center justify-center">
                    Reference listing (no retailer link)
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

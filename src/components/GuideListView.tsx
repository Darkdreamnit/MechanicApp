import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  Edit3,
  MessageSquare,
  ShieldCheck,
  Star,
  ThumbsUp,
  Wrench,
} from 'lucide-react';
import {
  getSavedOfflineGuides,
  OFFLINE_GUIDES_EVENT,
} from '../services/offlineGuidesService';
import {
  type GuideDifficulty,
  type Problem,
  type ProblemCategory,
  PROBLEM_CATEGORIES,
  type RepairGuide,
  type Vehicle,
  type WalletSavingsSummary,
} from '../types/repair';
import { getThumbUrl } from '../services/uploadService';
import { MediaImage } from './MediaImage';

type SortOption = 'highest_rated' | 'newest' | 'most_helpful';

interface GuideListViewProps {
  guides: RepairGuide[];
  selectedVehicle: Vehicle | null;
  selectedProblem: Problem | null;
  walletSavingsSummary?: WalletSavingsSummary;
  onClearProblemFilter: () => void;
  onOpenGuide: (guide: RepairGuide) => void;
  onEditGuide?: (guide: RepairGuide) => void;
  isAdmin?: boolean;
  onOpenAuthorProfile: (uid: string) => void;
  onOpenPostFix: (vehicle?: Vehicle, problem?: Problem) => void;
}

export function GuideListView({
  guides,
  selectedVehicle,
  selectedProblem,
  walletSavingsSummary,
  onClearProblemFilter,
  onOpenGuide,
  onEditGuide,
  isAdmin = false,
  onOpenAuthorProfile,
  onOpenPostFix,
}: GuideListViewProps) {
  const [sortBy, setSortBy] = useState<SortOption>('highest_rated');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | GuideDifficulty>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ProblemCategory>('All');
  const [offlineOnly, setOfflineOnly] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [savedOfflineIds, setSavedOfflineIds] = useState<Set<string>>(
    () => new Set(getSavedOfflineGuides().map((item) => item.guide.id)),
  );

  useEffect(() => {
    const refreshSaved = () => {
      setSavedOfflineIds(new Set(getSavedOfflineGuides().map((item) => item.guide.id)));
    };
    window.addEventListener(OFFLINE_GUIDES_EVENT, refreshSaved);
    window.addEventListener('storage', refreshSaved);
    return () => {
      window.removeEventListener(OFFLINE_GUIDES_EVENT, refreshSaved);
      window.removeEventListener('storage', refreshSaved);
    };
  }, []);

  const filteredAndSorted = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = guides.filter((g) => {
      if (selectedProblem && g.problemId !== selectedProblem.id) return false;
      if (offlineOnly && !savedOfflineIds.has(g.id)) return false;
      if (difficultyFilter !== 'All' && g.difficulty !== difficultyFilter) return false;
      if (!selectedProblem && categoryFilter !== 'All' && g.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.vehicleLabel.toLowerCase().includes(q) ||
        g.problemTitle.toLowerCase().includes(q) ||
        g.parts.some((p) => p.toLowerCase().includes(q)) ||
        g.authorName.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'most_helpful') {
        if (b.helpfulCount !== a.helpfulCount) return b.helpfulCount - a.helpfulCount;
        return b.averageRating - a.averageRating;
      }
      // Highest Rated first (tie-break by helpfulCount & ratingCount)
      if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating;
      if (b.helpfulCount !== a.helpfulCount) return b.helpfulCount - a.helpfulCount;
      return b.ratingCount - a.ratingCount;
    });
  }, [
    guides,
    selectedProblem,
    offlineOnly,
    savedOfflineIds,
    difficultyFilter,
    categoryFilter,
    searchText,
    sortBy,
  ]);

  return (
    <div className="space-y-6 pb-12">
      {/* Header Context */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        {selectedProblem && (
          <button
            type="button"
            onClick={onClearProblemFilter}
            className="inline-flex items-center gap-1.5 min-h-[36px] text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            All Repair Guides
          </button>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              {selectedProblem ? selectedProblem.title : 'Community Repair Guides'}
            </h1>
            <p className="text-sm text-slate-400">
              {selectedProblem && selectedVehicle
                ? `${selectedVehicle.year} ${selectedVehicle.make} ${selectedVehicle.model} · ${selectedProblem.category} · ${filteredAndSorted.length} submitted fixes`
                : `Browse ${filteredAndSorted.length} step-by-step repair guides sorted by community rating`}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onOpenPostFix(selectedVehicle || undefined, selectedProblem || undefined)
            }
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            Post Your Fix
          </button>
        </div>

        {/* Sort & Filter Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'highest_rated', label: 'Highest Rated' },
                { id: 'newest', label: 'Newest' },
                { id: 'most_helpful', label: 'Most Helpful' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
                  sortBy === opt.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#0B0D10] text-slate-300 hover:text-white border border-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setOfflineOnly((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                offlineOnly
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#0B0D10] text-slate-300 hover:text-white border border-white/10'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              Offline Saved{savedOfflineIds.size > 0 ? ` (${savedOfflineIds.size})` : ''}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {!selectedProblem && (
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'All' | ProblemCategory)}
                className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-slate-200"
              >
                <option value="All">All Categories</option>
                {PROBLEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Filter by difficulty"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value as 'All' | GuideDifficulty)}
              className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-slate-200"
            >
              <option value="All">All Skill Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>

            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search fixes or part numbers..."
              className="min-h-[40px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500 w-full sm:w-auto sm:min-w-[200px]"
            />
          </div>
        </div>
      </div>

      {/* Guide Cards */}
      {filteredAndSorted.length === 0 ? (
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-8 text-center space-y-3">
          <p className="text-base font-medium text-white">No repair guides posted for this filter yet.</p>
          <p className="text-sm text-slate-400">
            Have you solved this issue? Share your steps, tools, and photos to help other owners.
          </p>
          <button
            type="button"
            onClick={() =>
              onOpenPostFix(selectedVehicle || undefined, selectedProblem || undefined)
            }
            className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 font-semibold text-sm transition-colors"
          >
            <Wrench className="w-4 h-4" />
            Post the First Fix
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredAndSorted.map((guide) => {
            const totalVotes = guide.ratingCount + guide.helpfulCount;
            const dateLabel = new Date(guide.createdAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });

            return (
              <article
                key={guide.id}
                className="bg-[#131720] border border-white/10 hover:border-white/20 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-3">
                  {/* Quiet 1-line kicker metadata (Zero-Pill Discipline) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium text-blue-400">{guide.vehicleLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{guide.category}</span>
                      {guide.isVerifiedGuide && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Verified Fix
                          </span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 tabular-nums">
                      {savedOfflineIds.has(guide.id) && (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Offline
                        </span>
                      )}
                      <span>{dateLabel}</span>
                    </div>
                  </div>

                  {/* Guide Title */}
                  <h2 className="text-lg sm:text-xl font-semibold text-white leading-snug">
                    <a
                      href={`/guides/${encodeURIComponent(guide.id)}`}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                          return;
                        }
                        e.preventDefault();
                        onOpenGuide(guide);
                      }}
                      className="text-left hover:text-[#F97316] transition-colors cursor-pointer"
                    >
                      {guide.title}
                    </a>
                  </h2>

                  {guide.summary && (
                    <p className="text-sm text-slate-300 leading-relaxed line-clamp-2">
                      {guide.summary}
                    </p>
                  )}

                  {/* Photo Previews */}
                  {guide.photos.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {guide.photos.slice(0, 3).map((photo, idx) => (
                        <button
                          key={`${guide.id}-thumb-${idx}`}
                          type="button"
                          onClick={() => onOpenGuide(guide)}
                          className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#0B0D10] border border-white/10 group cursor-pointer"
                        >
                          <MediaImage
                            src={getThumbUrl(photo)}
                            alt={photo.caption || `${guide.title} photo ${idx + 1}`}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Difficulty, Clips, Wallet Savings & Time Unboxed Metadata */}
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 pt-1 tabular-nums">
                    <span className="inline-flex items-center gap-1 text-slate-200 font-medium">
                      <Wrench className="w-3.5 h-3.5 text-[#F97316]" />
                      {guide.difficulty}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {guide.estimatedTime}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{guide.stepCount ?? guide.steps.length} steps</span>
                    {(walletSavingsSummary?.byGuideDollars[guide.id] || 0) > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                          <DollarSign className="w-3.5 h-3.5" />
                          ${(walletSavingsSummary?.byGuideDollars[guide.id] || 0).toLocaleString()} saved
                        </span>
                      </>
                    )}
                    {guide.parts.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-300 truncate max-w-[200px]">
                          {guide.parts[0]}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Card Footer: Author + Reputation + Ratings + Votes */}
                <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAuthorProfile(guide.authorId)}
                    className="flex items-center gap-2.5 text-left group cursor-pointer min-h-[40px]"
                  >
                    {guide.authorPhotoUrl ? (
                      <MediaImage
                        src={guide.authorPhotoUrl}
                        alt={guide.authorName}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover border border-white/15 shrink-0"
                        fallback={
                          <div className="w-8 h-8 rounded-full bg-[#1F2735] border border-white/15 flex items-center justify-center text-xs font-semibold text-white shrink-0">
                            {guide.authorName.slice(0, 2).toUpperCase()}
                          </div>
                        }
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#1F2735] border border-white/15 flex items-center justify-center text-xs font-semibold text-white shrink-0">
                        {guide.authorName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white group-hover:text-blue-400 transition-colors">
                        <span className="truncate">{guide.authorName}</span>
                        {guide.authorVerified && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-400 shrink-0">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Verified Mechanic
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        Rep {guide.authorReputation}
                      </div>
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-4 text-xs tabular-nums">
                    <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      {guide.ratingCount > 0 ? guide.averageRating.toFixed(1) : 'New'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-300">
                      <ThumbsUp className="w-3.5 h-3.5 text-blue-400" />
                      {totalVotes} votes
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <MessageSquare className="w-3.5 h-3.5" />
                      {guide.commentCount}
                    </span>
                    {isAdmin && onEditGuide && (
                      <button
                        type="button"
                        onClick={() => onEditGuide(guide)}
                        className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-blue-300 font-medium transition-colors cursor-pointer"
                        aria-label={`Edit ${guide.title}`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenGuide(guide)}
                      className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-white font-medium transition-colors cursor-pointer"
                    >
                      Open
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

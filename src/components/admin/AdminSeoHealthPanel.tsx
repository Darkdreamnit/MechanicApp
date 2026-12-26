import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  Globe,
  ImageOff,
  Loader2,
  Search,
  Wrench,
} from 'lucide-react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { mapGuide } from '../../services/firestoreService';
import {
  buildGuidePath,
  clampMetaDescription,
  SITE_ORIGIN,
} from '../../utils/seoRouting';
import type { Problem, RepairGuide } from '../../types/repair';

interface AdminSeoHealthPanelProps {
  guides: RepairGuide[];
  problems: Problem[];
  onOpenGuide: (guide: RepairGuide) => void;
  onEditGuide: (guide: RepairGuide) => void;
}

type SeoFilter =
  | 'all'
  | 'issues'
  | 'no-photos'
  | 'thin-summary'
  | 'no-torque'
  | 'no-obd';

interface GuideSeoAudit {
  guide: RepairGuide;
  problem?: Problem;
  hasPhotos: boolean;
  hasGoodSummary: boolean;
  hasTorqueSpecs: boolean;
  hasObdCode: boolean;
  hasEnoughSteps: boolean;
  missing: string[];
  score: number;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
}

export function AdminSeoHealthPanel({
  guides,
  problems,
  onOpenGuide,
  onEditGuide,
}: AdminSeoHealthPanelProps) {
  const [filter, setFilter] = useState<SeoFilter>('issues');
  const [search, setSearch] = useState('');
  const [previewGuideId, setPreviewGuideId] = useState<string | null>(null);
  const [fullGuidesMap, setFullGuidesMap] = useState<Map<string, RepairGuide>>(() => new Map());
  const [hydratingFull, setHydratingFull] = useState(false);

  const hasSummaryOnly = useMemo(
    () => guides.some((g) => g.isSummaryOnly),
    [guides],
  );

  useEffect(() => {
    if (!hasSummaryOnly) return;
    let cancelled = false;
    setHydratingFull(true);
    getDocs(query(collection(db, 'guides'), limit(250)))
      .then((snap) => {
        if (cancelled) return;
        const map = new Map<string, RepairGuide>();
        for (const d of snap.docs) {
          map.set(d.id, mapGuide(d.id, d.data() as Record<string, unknown>));
        }
        setFullGuidesMap(map);
      })
      .catch(() => {
        // Keep available summary data if offline/unavailable
      })
      .finally(() => {
        if (!cancelled) setHydratingFull(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasSummaryOnly]);

  const effectiveGuides = useMemo(
    () =>
      guides.map((g) => {
        if (!g.isSummaryOnly) return g;
        return fullGuidesMap.get(g.id) || g;
      }),
    [guides, fullGuidesMap],
  );

  const problemMap = useMemo(() => {
    const map = new Map<string, Problem>();
    for (const p of problems) map.set(p.id, p);
    return map;
  }, [problems]);

  const audits = useMemo<GuideSeoAudit[]>(() => {
    return effectiveGuides
      .map((guide) => {
        const problem = problemMap.get(guide.problemId);
        const hasPhotos = guide.photos.some((p) => p.url.trim().length > 0);
        const hasGoodSummary = guide.summary.trim().length >= 60;
        const isPendingFull = Boolean(guide.isSummaryOnly);
        const hasTorqueSpecs = isPendingFull
          ? true
          : guide.steps.some((s) => Boolean(s.torqueSpec?.trim()));
        const hasObdCode = Boolean(problem && problem.dtcCodes.length > 0);
        const hasEnoughSteps = isPendingFull
          ? (guide.stepCount ?? 0) >= 3
          : guide.steps.length >= 3;

        const missing: string[] = [];
        if (!hasPhotos) missing.push('Missing photos');
        if (!hasGoodSummary) missing.push(guide.summary.trim().length === 0 ? 'Missing summary' : 'Short summary (<60 chars)');
        if (!hasTorqueSpecs) missing.push('No torque specs');
        if (!hasObdCode) missing.push('No OBD2 code');
        if (!hasEnoughSteps) missing.push('Fewer than 3 steps');

        const score = Math.round(
          ((hasPhotos ? 30 : 0) +
            (hasGoodSummary ? 25 : 0) +
            (hasTorqueSpecs ? 15 : 0) +
            (hasObdCode ? 15 : 0) +
            (hasEnoughSteps ? 15 : 0)),
        );

        const seoTitle = `${guide.title} — WrenchItGuide`;
        const seoDescription = clampMetaDescription(
          guide.summary ||
            `Step-by-step ${guide.difficulty.toLowerCase()} repair guide for ${guide.vehicleLabel}: ${guide.problemTitle}.`,
        );
        const canonicalUrl = `${SITE_ORIGIN}${buildGuidePath(guide.id)}`;

        return {
          guide,
          problem,
          hasPhotos,
          hasGoodSummary,
          hasTorqueSpecs,
          hasObdCode,
          hasEnoughSteps,
          missing,
          score,
          seoTitle,
          seoDescription,
          canonicalUrl,
        };
      })
      .sort((a, b) => a.score - b.score);
  }, [effectiveGuides, problemMap]);

  const stats = useMemo(() => {
    const total = audits.length || 1;
    const avgScore = Math.round(audits.reduce((sum, a) => sum + a.score, 0) / total);
    return {
      total: audits.length,
      avgScore: audits.length === 0 ? 100 : avgScore,
      healthy: audits.filter((a) => a.missing.length === 0).length,
      noPhotos: audits.filter((a) => !a.hasPhotos).length,
      thinSummary: audits.filter((a) => !a.hasGoodSummary).length,
      noTorque: audits.filter((a) => !a.hasTorqueSpecs).length,
      noObd: audits.filter((a) => !a.hasObdCode).length,
    };
  }, [audits]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return audits.filter((a) => {
      if (filter === 'issues' && a.missing.length === 0) return false;
      if (filter === 'no-photos' && a.hasPhotos) return false;
      if (filter === 'thin-summary' && a.hasGoodSummary) return false;
      if (filter === 'no-torque' && a.hasTorqueSpecs) return false;
      if (filter === 'no-obd' && a.hasObdCode) return false;
      if (!q) return true;
      return `${a.guide.title} ${a.guide.vehicleLabel} ${a.guide.problemTitle} ${a.guide.authorName}`
        .toLowerCase()
        .includes(q);
    });
  }, [audits, filter, search]);

  const activePreview = useMemo(
    () => audits.find((a) => a.guide.id === previewGuideId) || null,
    [audits, previewGuideId],
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
          <Globe className="w-5 h-5 text-orange-400" />
          Content &amp; SEO Health Dashboard
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Spot thin repair guides missing photos, summaries, torque specs, or OBD2 codes, and preview how they appear in Google search results.
        </p>
        {hydratingFull && (
          <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-lg bg-blue-500/15 border border-blue-500/30 text-[11px] font-medium text-blue-200">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Loading full guide steps for accurate torque &amp; step checks...
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl bg-[#131720] border border-white/10 p-3.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Avg SEO Score</div>
          <div
            className={`text-2xl font-extrabold tabular-nums mt-1 ${
              stats.avgScore >= 80
                ? 'text-emerald-400'
                : stats.avgScore >= 55
                  ? 'text-amber-300'
                  : 'text-red-300'
            }`}
          >
            {stats.avgScore}%
          </div>
        </div>
        <div className="rounded-xl bg-[#131720] border border-white/10 p-3.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Fully Optimized</div>
          <div className="text-2xl font-extrabold text-emerald-400 tabular-nums mt-1">
            {stats.healthy}
          </div>
        </div>
        <div className="rounded-xl bg-[#131720] border border-white/10 p-3.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">No Photos</div>
          <div className="text-2xl font-extrabold text-red-300 tabular-nums mt-1">
            {stats.noPhotos}
          </div>
        </div>
        <div className="rounded-xl bg-[#131720] border border-white/10 p-3.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Thin Summary</div>
          <div className="text-2xl font-extrabold text-amber-300 tabular-nums mt-1">
            {stats.thinSummary}
          </div>
        </div>
        <div className="rounded-xl bg-[#131720] border border-white/10 p-3.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">No Torque Specs</div>
          <div className="text-2xl font-extrabold text-slate-200 tabular-nums mt-1">
            {stats.noTorque}
          </div>
        </div>
        <div className="rounded-xl bg-[#131720] border border-white/10 p-3.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">No OBD Code</div>
          <div className="text-2xl font-extrabold text-slate-200 tabular-nums mt-1">
            {stats.noObd}
          </div>
        </div>
      </div>

      {/* Live Google SERP Preview */}
      {activePreview && (
        <div className="rounded-xl bg-[#131720] border border-blue-500/35 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-300 flex items-center gap-1.5">
              <Eye className="w-4 h-4" />
              Google Search Snippet Preview
            </h3>
            <button
              type="button"
              onClick={() => setPreviewGuideId(null)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="rounded-xl bg-white p-4 sm:p-5 text-left max-w-2xl shadow-lg">
            <div className="flex items-center gap-2 text-xs text-[#202124]">
              <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                W
              </span>
              <div className="min-w-0">
                <div className="font-medium leading-tight">WrenchItGuide</div>
                <div className="text-[11px] text-[#4d5156] truncate">
                  {activePreview.canonicalUrl}
                </div>
              </div>
            </div>
            <div className="text-[#1a0dab] text-lg font-medium leading-snug mt-2 hover:underline">
              {activePreview.seoTitle}
            </div>
            <p className="text-[13px] text-[#4d5156] leading-relaxed mt-1">
              {activePreview.seoDescription}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#5f6368]">
              <span>Difficulty: {activePreview.guide.difficulty}</span>
              <span>Time: {activePreview.guide.estimatedTime}</span>
              <span>Steps: {activePreview.guide.steps.length}</span>
              <span>
                HowTo Rich Result:{' '}
                <strong className={activePreview.hasPhotos && activePreview.hasEnoughSteps ? 'text-emerald-700' : 'text-amber-700'}>
                  {activePreview.hasPhotos && activePreview.hasEnoughSteps ? 'Ready' : 'Needs photo/steps'}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
            <span>
              Title length:{' '}
              <strong className={activePreview.seoTitle.length > 60 ? 'text-amber-300' : 'text-emerald-300'}>
                {activePreview.seoTitle.length} chars
              </strong>{' '}
              (ideal ≤ 60)
            </span>
            <span>
              Meta description:{' '}
              <strong className={activePreview.seoDescription.length < 70 || activePreview.seoDescription.length > 160 ? 'text-amber-300' : 'text-emerald-300'}>
                {activePreview.seoDescription.length} chars
              </strong>{' '}
              (ideal 70–158)
            </span>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter guides by title, vehicle, or author..."
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 bg-[#0B0D10] border border-white/10 rounded-lg p-1">
          {([
            ['issues', `Needs Attention (${audits.filter((a) => a.missing.length > 0).length})`],
            ['no-photos', `No Photos (${stats.noPhotos})`],
            ['thin-summary', `Thin Summary (${stats.thinSummary})`],
            ['no-torque', `No Torque (${stats.noTorque})`],
            ['no-obd', `No OBD (${stats.noObd})`],
            ['all', `All (${stats.total})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                filter === key
                  ? 'bg-orange-500 text-slate-950'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Audit List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#131720] border border-white/10 p-8 text-center space-y-1.5">
          <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
          <p className="text-sm font-bold text-white">No guides match this filter.</p>
          <p className="text-xs text-slate-400">
            Try switching to &quot;All&quot; to preview search snippets for every published guide.
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-[#131720] border border-white/10 divide-y divide-white/10 overflow-hidden">
          {filtered.map((a) => (
            <div
              key={a.guide.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02]"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`font-extrabold tabular-nums ${
                      a.score >= 80
                        ? 'text-emerald-400'
                        : a.score >= 55
                          ? 'text-amber-300'
                          : 'text-red-300'
                    }`}
                  >
                    {a.score}%
                  </span>
                  <span className="font-bold text-white truncate max-w-md">{a.guide.title}</span>
                  <span className="text-slate-400 truncate">{a.guide.vehicleLabel}</span>
                </div>
                {a.missing.length === 0 ? (
                  <div className="text-[11px] text-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    All SEO checks passed (photo, summary, torque specs, OBD code, 3+ steps)
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-amber-200/90">
                    {a.missing.map((m) => (
                      <span key={m} className="inline-flex items-center gap-1">
                        {m === 'Missing photos' ? (
                          <ImageOff className="w-3 h-3 text-red-300" />
                        ) : m === 'No torque specs' ? (
                          <Wrench className="w-3 h-3 text-slate-400" />
                        ) : (
                          <AlertTriangle className="w-3 h-3 text-amber-400" />
                        )}
                        {m}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewGuideId(a.guide.id)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                    previewGuideId === a.guide.id
                      ? 'bg-blue-600/20 border-blue-500/50 text-blue-200'
                      : 'bg-[#0B0D10] border-white/10 text-slate-200 hover:border-blue-500/40'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Preview in Google
                </button>
                <button
                  type="button"
                  onClick={() => onEditGuide(a.guide)}
                  className="px-3 py-1.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onOpenGuide(a.guide)}
                  aria-label={`Open ${a.guide.title}`}
                  className="p-1.5 rounded-lg bg-[#0B0D10] border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

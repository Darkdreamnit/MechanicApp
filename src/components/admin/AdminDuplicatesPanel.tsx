import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Car,
  ExternalLink,
  EyeOff,
  GitMerge,
  Loader2,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  detectDuplicateGuides,
  detectDuplicateProblems,
  detectDuplicateVehicles,
} from '../../services/adminControlsService';
import type { Problem, RepairGuide, Vehicle } from '../../types/repair';

const DISMISSED_KEY = 'wrenchitguide_dismissed_dupes_v1';

function loadDismissed(): Set<string> {
  try {
    const raw = window.localStorage.getItem(DISMISSED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set();
  }
}

function saveDismissed(set: Set<string>) {
  try {
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(Array.from(set).slice(-300)));
  } catch {
    // Ignore storage quota errors
  }
}

interface AdminDuplicatesPanelProps {
  vehicles: Vehicle[];
  problems: Problem[];
  guides: RepairGuide[];
  busyId: string | null;
  onMergeVehicles: (source: Vehicle, target: Vehicle) => Promise<void>;
  onMergeProblems: (source: Problem, target: Problem) => Promise<void>;
  onOpenGuide: (guide: RepairGuide) => void;
}

export function AdminDuplicatesPanel({
  vehicles,
  problems,
  guides,
  busyId,
  onMergeVehicles,
  onMergeProblems,
  onOpenGuide,
}: AdminDuplicatesPanelProps) {
  const [tab, setTab] = useState<'vehicles' | 'problems' | 'guides'>('vehicles');
  const [dismissed, setDismissed] = useState<Set<string>>(() => loadDismissed());
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const vehiclePairs = useMemo(
    () => detectDuplicateVehicles(vehicles).filter((p) => !dismissed.has(p.id)),
    [vehicles, dismissed],
  );
  const problemPairs = useMemo(
    () => detectDuplicateProblems(problems).filter((p) => !dismissed.has(p.id)),
    [problems, dismissed],
  );
  const guidePairs = useMemo(
    () => detectDuplicateGuides(guides).filter((p) => !dismissed.has(p.id)),
    [guides, dismissed],
  );

  function ignorePair(pairId: string) {
    setDismissed((prev) => {
      const next = new Set(prev);
      next.add(pairId);
      saveDismissed(next);
      return next;
    });
  }

  function resetIgnored() {
    setDismissed(new Set());
    saveDismissed(new Set());
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-orange-400" />
            Auto-Duplicate Detector &amp; Smart Merge
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Automatically spots near-duplicate vehicles, similar problems (or shared OBD2 codes), and overlapping guides.
          </p>
        </div>
        {dismissed.size > 0 && (
          <button
            type="button"
            onClick={resetIgnored}
            className="text-xs font-semibold text-slate-400 hover:text-white underline cursor-pointer self-start"
          >
            Show {dismissed.size} ignored pair{dismissed.size === 1 ? '' : 's'}
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2 bg-[#0B0D10] border border-white/10 rounded-xl p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab('vehicles')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
            tab === 'vehicles' ? 'bg-orange-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Car className="w-3.5 h-3.5" />
          Vehicles ({vehiclePairs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('problems')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
            tab === 'problems' ? 'bg-orange-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Wrench className="w-3.5 h-3.5" />
          Problems ({problemPairs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('guides')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
            tab === 'guides' ? 'bg-orange-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          Guides ({guidePairs.length})
        </button>
      </div>

      {tab === 'vehicles' && (
        vehiclePairs.length === 0 ? (
          <div className="rounded-2xl bg-[#131720] border border-white/10 p-10 text-center text-xs text-emerald-300">
            No duplicate vehicles detected in your catalog.
          </div>
        ) : (
          <div className="space-y-3">
            {vehiclePairs.map((pair) => (
              <div
                key={pair.id}
                className="rounded-2xl bg-[#131720] border border-white/10 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-orange-500/15 border border-orange-500/35 text-orange-300 text-[10px] font-extrabold tabular-nums">
                      {Math.round(pair.score * 100)}% match
                    </span>
                    <span className="text-xs text-slate-300">{pair.reason}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => ignorePair(pair.id)}
                    className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    Ignore
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-emerald-500/5 border border-emerald-500/25 p-3">
                    <div className="text-[10px] font-bold uppercase text-emerald-300 mb-1">
                      Keep (Target)
                    </div>
                    <div className="font-bold text-white">
                      {pair.primary.year} {pair.primary.make} {pair.primary.model}
                    </div>
                    <div className="text-slate-400">
                      {pair.primary.engine || 'No engine'} · {pair.primary.problemCount}p / {pair.primary.guideCount}g
                    </div>
                  </div>
                  <div className="rounded-xl bg-amber-500/5 border border-amber-500/25 p-3">
                    <div className="text-[10px] font-bold uppercase text-amber-300 mb-1">
                      Merge &amp; Remove (Source)
                    </div>
                    <div className="font-bold text-white">
                      {pair.duplicate.year} {pair.duplicate.make} {pair.duplicate.model}
                    </div>
                    <div className="text-slate-400">
                      {pair.duplicate.engine || 'No engine'} · {pair.duplicate.problemCount}p / {pair.duplicate.guideCount}g
                    </div>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  {confirmId === pair.id ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === pair.id}
                        onClick={async () => {
                          await onMergeVehicles(pair.duplicate, pair.primary);
                          setConfirmId(null);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {busyId === pair.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Confirm Smart Merge
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="px-3 py-2 rounded-xl bg-[#1D2432] text-xs text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(pair.id)}
                      className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <GitMerge className="w-3.5 h-3.5" />
                      One-Click Merge
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'problems' && (
        problemPairs.length === 0 ? (
          <div className="rounded-2xl bg-[#131720] border border-white/10 p-10 text-center text-xs text-emerald-300">
            No near-duplicate problems detected.
          </div>
        ) : (
          <div className="space-y-3">
            {problemPairs.map((pair) => (
              <div
                key={pair.id}
                className="rounded-2xl bg-[#131720] border border-white/10 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-orange-500/15 border border-orange-500/35 text-orange-300 text-[10px] font-extrabold tabular-nums">
                      {Math.round(pair.score * 100)}% match
                    </span>
                    <span className="text-xs text-slate-300">{pair.reason}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => ignorePair(pair.id)}
                    className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    Ignore
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-emerald-500/5 border border-emerald-500/25 p-3">
                    <div className="text-[10px] font-bold uppercase text-emerald-300 mb-1">
                      Keep (Target)
                    </div>
                    <div className="font-bold text-white">{pair.primary.title}</div>
                    <div className="text-slate-400">
                      {pair.primary.fixCount} guide{pair.primary.fixCount === 1 ? '' : 's'}
                      {pair.primary.dtcCodes.length > 0 ? ` · ${pair.primary.dtcCodes.join(', ')}` : ''}
                    </div>
                  </div>
                  <div className="rounded-xl bg-amber-500/5 border border-amber-500/25 p-3">
                    <div className="text-[10px] font-bold uppercase text-amber-300 mb-1">
                      Merge &amp; Remove (Source)
                    </div>
                    <div className="font-bold text-white">{pair.duplicate.title}</div>
                    <div className="text-slate-400">
                      {pair.duplicate.fixCount} guide{pair.duplicate.fixCount === 1 ? '' : 's'}
                      {pair.duplicate.dtcCodes.length > 0 ? ` · ${pair.duplicate.dtcCodes.join(', ')}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  {confirmId === pair.id ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === pair.id}
                        onClick={async () => {
                          await onMergeProblems(pair.duplicate, pair.primary);
                          setConfirmId(null);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {busyId === pair.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Confirm Merge Problems
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="px-3 py-2 rounded-xl bg-[#1D2432] text-xs text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(pair.id)}
                      className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <GitMerge className="w-3.5 h-3.5" />
                      One-Click Merge
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'guides' && (
        guidePairs.length === 0 ? (
          <div className="rounded-2xl bg-[#131720] border border-white/10 p-10 text-center text-xs text-emerald-300">
            No overlapping repair guides detected on the same problem.
          </div>
        ) : (
          <div className="space-y-3">
            {guidePairs.map((pair) => (
              <div
                key={pair.id}
                className="rounded-2xl bg-[#131720] border border-white/10 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-orange-500/15 border border-orange-500/35 text-orange-300 text-[10px] font-extrabold tabular-nums">
                      {Math.round(pair.score * 100)}% overlap
                    </span>
                    <span className="text-xs text-slate-300">{pair.reason}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => ignorePair(pair.id)}
                    className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    Ignore
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {[pair.primary, pair.duplicate].map((g) => (
                    <div
                      key={g.id}
                      className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold text-white">{g.title}</div>
                        <div className="text-slate-400 mt-0.5">
                          by {g.authorName} · {g.helpfulCount} helpful · {g.vehicleLabel}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenGuide(g)}
                        className="text-[11px] font-semibold text-blue-400 hover:text-blue-300 inline-flex items-center gap-1 self-start cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Open Guide to Review
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}

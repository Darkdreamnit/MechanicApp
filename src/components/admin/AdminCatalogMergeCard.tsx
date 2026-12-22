import React, { useState } from 'react';
import { ArrowRight, GitMerge } from 'lucide-react';
import {
  adminMergeProblems,
  adminMergeVehicles,
} from '../../services/staffFirestoreService';
import type { Problem, RepairGuide, Vehicle } from '../../types/repair';

interface VehicleMergeCardProps {
  vehicles: Vehicle[];
  problems: Problem[];
  guides: RepairGuide[];
  onRefresh: () => Promise<void>;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

function formatVehicleLabel(v: Vehicle): string {
  return `${v.year} ${v.make} ${v.model}${v.engine ? ` · ${v.engine}` : ''}${v.trim ? ` (${v.trim})` : ''}`;
}

export function AdminVehicleMergeCard({
  vehicles,
  problems,
  guides,
  onRefresh,
  onStatus,
  onError,
}: VehicleMergeCardProps) {
  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [busy, setBusy] = useState(false);

  const source = vehicles.find((v) => v.id === sourceId) || null;
  const target = vehicles.find((v) => v.id === targetId) || null;
  const linkedProblems = source ? problems.filter((p) => p.vehicleId === source.id).length : 0;
  const linkedGuides = source ? guides.filter((g) => g.vehicleId === source.id).length : 0;

  async function handleMerge() {
    if (!source || !target) return;
    if (source.id === target.id) {
      onError('Select two different vehicles to merge.');
      return;
    }
    setBusy(true);
    try {
      const res = await adminMergeVehicles(source, target);
      setSourceId('');
      setTargetId('');
      await onRefresh();
      onStatus(
        `Merged "${formatVehicleLabel(source)}" into "${formatVehicleLabel(target)}". Moved ${res.movedProblems} problem(s), ${res.movedGuides} guide(s), ${res.movedGarageCars} garage car(s), and ${res.movedQuestions} question(s).`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to merge vehicles.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
      <div className="flex items-center gap-2">
        <GitMerge className="w-4 h-4 text-[#F97316]" />
        <h3 className="text-sm font-semibold text-white">Merge Duplicate Vehicles</h3>
      </div>
      <p className="text-xs text-slate-400">
        Fold a duplicate vehicle entry into the main vehicle. All linked problems, guides, Needs
        Help questions, garage cars, and service logs move automatically, then the duplicate entry
        is deleted.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-2.5 items-center">
        <select
          value={sourceId}
          onChange={(e) => setSourceId(e.target.value)}
          className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
        >
          <option value="">Duplicate to remove…</option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {formatVehicleLabel(v)} ({v.guideCount} guides)
            </option>
          ))}
        </select>

        <ArrowRight className="w-4 h-4 text-slate-500 hidden md:block" />

        <select
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
          className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
        >
          <option value="">Keep this vehicle…</option>
          {vehicles
            .filter((v) => v.id !== sourceId)
            .map((v) => (
              <option key={v.id} value={v.id}>
                {formatVehicleLabel(v)} ({v.guideCount} guides)
              </option>
            ))}
        </select>
      </div>

      {source && target && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs">
          <div className="text-amber-100">
            Will move <strong>{linkedProblems}</strong> problem(s) and{' '}
            <strong>{linkedGuides}</strong> guide(s) into{' '}
            <strong>{formatVehicleLabel(target)}</strong> and remove the duplicate vehicle.
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleMerge}
            className="shrink-0 min-h-[36px] px-4 rounded-lg bg-[#F97316] hover:bg-orange-400 disabled:opacity-50 text-slate-950 font-semibold cursor-pointer"
          >
            {busy ? 'Merging…' : 'Confirm Merge'}
          </button>
        </div>
      )}
    </div>
  );
}

interface ProblemMergeCardProps {
  problems: Problem[];
  vehicles: Vehicle[];
  guides: RepairGuide[];
  onRefresh: () => Promise<void>;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminProblemMergeCard({
  problems,
  vehicles,
  guides,
  onRefresh,
  onStatus,
  onError,
}: ProblemMergeCardProps) {
  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [busy, setBusy] = useState(false);

  const vehicleName = (vehicleId: string) => {
    const v = vehicles.find((item) => item.id === vehicleId);
    return v ? `${v.year} ${v.make} ${v.model}` : vehicleId;
  };

  const source = problems.find((p) => p.id === sourceId) || null;
  const target = problems.find((p) => p.id === targetId) || null;
  const linkedGuides = source ? guides.filter((g) => g.problemId === source.id).length : 0;

  async function handleMerge() {
    if (!source || !target) return;
    if (source.id === target.id) {
      onError('Select two different problems to merge.');
      return;
    }
    setBusy(true);
    try {
      const res = await adminMergeProblems(source, target);
      setSourceId('');
      setTargetId('');
      await onRefresh();
      onStatus(
        `Merged "${source.title}" into "${target.title}". Moved ${res.movedGuides} linked guide(s).`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to merge problems.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
      <div className="flex items-center gap-2">
        <GitMerge className="w-4 h-4 text-[#F97316]" />
        <h3 className="text-sm font-semibold text-white">Merge Duplicate Problems</h3>
      </div>
      <p className="text-xs text-slate-400">
        Combine duplicate reported problems by moving all linked repair guides into the main
        problem and deleting the duplicate.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-2.5 items-center">
        <select
          value={sourceId}
          onChange={(e) => setSourceId(e.target.value)}
          className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
        >
          <option value="">Duplicate problem to remove…</option>
          {problems.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title} · {vehicleName(p.vehicleId)} ({p.fixCount} fixes)
            </option>
          ))}
        </select>

        <ArrowRight className="w-4 h-4 text-slate-500 hidden md:block" />

        <select
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
          className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
        >
          <option value="">Keep this problem…</option>
          {problems
            .filter((p) => p.id !== sourceId)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} · {vehicleName(p.vehicleId)} ({p.fixCount} fixes)
              </option>
            ))}
        </select>
      </div>

      {source && target && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs">
          <div className="text-amber-100">
            Will move <strong>{linkedGuides}</strong> guide(s) into{' '}
            <strong>{target.title}</strong> and remove the duplicate problem.
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleMerge}
            className="shrink-0 min-h-[36px] px-4 rounded-lg bg-[#F97316] hover:bg-orange-400 disabled:opacity-50 text-slate-950 font-semibold cursor-pointer"
          >
            {busy ? 'Merging…' : 'Confirm Merge'}
          </button>
        </div>
      )}
    </div>
  );
}

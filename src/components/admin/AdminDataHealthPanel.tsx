import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  HardDrive,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  adminApplyCounterFixes,
  adminBackfillMissingThumbnails,
  adminCheckIndexHealth,
  adminDeleteOrphanStorageFile,
  adminRebuildHomeStats,
  adminScanCounterDrifts,
  adminScanOrphanFiles,
  type CounterAuditReport,
  formatBytesCompact,
  type IndexHealthReport,
  type OrphanScanResult,
  type OrphanStorageFile,
} from '../../services/adminHealthService';
import { backfillGuideSummaries } from '../../services/firestoreService';
import type { MediaCleanupItem, RepairGuide, UserPublicProfile } from '../../types/repair';

interface AdminDataHealthPanelProps {
  adminUid: string;
  guides: RepairGuide[];
  users: UserPublicProfile[];
  mediaCleanupQueue: MediaCleanupItem[];
  onRefreshCatalog: () => Promise<void>;
  onOpenGuide: (guide: RepairGuide) => void;
  onAudit: (action: string, targetType: string, targetId: string, label: string, details: string) => Promise<void>;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminDataHealthPanel({
  adminUid,
  guides,
  users,
  mediaCleanupQueue,
  onRefreshCatalog,
  onOpenGuide,
  onAudit,
  onStatus,
  onError,
}: AdminDataHealthPanelProps) {
  const [checkingIndex, setCheckingIndex] = useState(false);
  const [indexReport, setIndexReport] = useState<IndexHealthReport | null>(null);
  const [rebuildingStats, setRebuildingStats] = useState(false);
  const [rebuildingSummaries, setRebuildingSummaries] = useState(false);
  const [backfillingThumbs, setBackfillingThumbs] = useState(false);
  const [thumbProgress, setThumbProgress] = useState('');

  const [scanningCounters, setScanningCounters] = useState(false);
  const [fixingCounters, setFixingCounters] = useState(false);
  const [counterReport, setCounterReport] = useState<CounterAuditReport | null>(null);

  const [scanningOrphans, setScanningOrphans] = useState(false);
  const [orphanReport, setOrphanReport] = useState<OrphanScanResult | null>(null);
  const [deletingPath, setDeletingPath] = useState<string | null>(null);
  const [bulkDeletingOrphans, setBulkDeletingOrphans] = useState(false);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);

  const handleCheckIndexHealth = async () => {
    setCheckingIndex(true);
    try {
      const report = await adminCheckIndexHealth();
      setIndexReport(report);
      onStatus(
        report.missingSummaries === 0 && report.metaStatsInSync && report.photosMissingThumb === 0
          ? 'Performance & index health check passed: summaries, counters, and thumbnails are synced.'
          : 'Index health check finished. Review highlighted drift items below.',
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to check index health.');
    } finally {
      setCheckingIndex(false);
    }
  };

  const handleRebuildStats = async () => {
    setRebuildingStats(true);
    try {
      const stats = await adminRebuildHomeStats(adminUid);
      await onAudit(
        'rebuild_home_stats',
        'database',
        'meta/stats',
        `$${stats.siteTotalDollars} saved`,
        `Rebuilt homepage counter doc (${stats.siteFixCount} fixes, ${stats.openQuestionsCount} open questions).`,
      );
      setIndexReport(await adminCheckIndexHealth());
      onStatus(
        `Rebuilt meta/stats ($${stats.siteTotalDollars.toLocaleString()} saved, ${stats.siteFixCount} fixes, ${stats.openQuestionsCount} open questions).`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to rebuild meta/stats counter.');
    } finally {
      setRebuildingStats(false);
    }
  };

  const handleRebuildSummaries = async () => {
    setRebuildingSummaries(true);
    try {
      const res = await backfillGuideSummaries();
      await onAudit(
        'rebuild_guide_summaries',
        'database',
        'guide_summaries',
        `${res.indexed} guides`,
        `Rebuilt lightweight guide_summaries index for ${res.indexed} repair guide(s).`,
      );
      await onRefreshCatalog();
      setIndexReport(await adminCheckIndexHealth());
      onStatus(`Built lightweight summaries for ${res.indexed} repair guide(s).`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to rebuild guide summaries.');
    } finally {
      setRebuildingSummaries(false);
    }
  };

  const handleBackfillThumbs = async () => {
    setBackfillingThumbs(true);
    setThumbProgress('Scanning repair photos...');
    try {
      const res = await adminBackfillMissingThumbnails((msg) => setThumbProgress(msg));
      await onAudit(
        'backfill_thumbnails',
        'storage',
        'guide_photos',
        `${res.thumbsCreated} thumbnails`,
        `Updated ${res.guidesUpdated} guide(s), created ${res.thumbsCreated} 480px thumbnail(s), skipped ${res.skipped}.`,
      );
      await onRefreshCatalog();
      setIndexReport(await adminCheckIndexHealth());
      onStatus(
        `Generated ${res.thumbsCreated} thumbnail(s) across ${res.guidesUpdated} guide(s)${res.skipped > 0 ? ` (${res.skipped} skipped due to CORS or format)` : ''}.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to backfill thumbnails.');
    } finally {
      setBackfillingThumbs(false);
      setThumbProgress('');
    }
  };

  const handleRunCounterScan = async () => {
    setScanningCounters(true);
    try {
      const report = await adminScanCounterDrifts();
      setCounterReport(report);
      if (report.drifts.length === 0) {
        onStatus('Counter health check passed: all counts are in sync.');
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to scan counters.');
    } finally {
      setScanningCounters(false);
    }
  };

  const handleFixAllCounters = async () => {
    if (!counterReport || counterReport.drifts.length === 0) return;
    setFixingCounters(true);
    try {
      const fixedDocs = await adminApplyCounterFixes(counterReport.drifts);
      const driftCount = counterReport.drifts.length;
      await onAudit(
        'counter_sync',
        'database',
        'counters',
        `${fixedDocs} records updated`,
        `Fixed ${driftCount} out-of-sync count(s) across vehicles, problems, guides, Q&A, and users.`,
      );
      await onRefreshCatalog();
      const refreshed = await adminScanCounterDrifts();
      setCounterReport(refreshed);
      onStatus(`Synced ${driftCount} count${driftCount === 1 ? '' : 's'} across ${fixedDocs} document${fixedDocs === 1 ? '' : 's'}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to fix out-of-sync counts.');
    } finally {
      setFixingCounters(false);
    }
  };

  const handleRunOrphanScan = async () => {
    setScanningOrphans(true);
    setConfirmDeleteAll(false);
    try {
      const res = await adminScanOrphanFiles({
        guides,
        users,
        mediaCleanupQueue,
      });
      setOrphanReport(res);
      onStatus(
        res.orphans.length === 0
          ? `Orphan scan complete: ${res.totalStorageFiles} file(s) checked, zero orphans found.`
          : `Orphan scan found ${res.orphans.length} unreferenced file(s) using ${formatBytesCompact(res.orphanBytes)}.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to scan Cloud Storage files.');
    } finally {
      setScanningOrphans(false);
    }
  };

  const handleDeleteOrphan = async (file: OrphanStorageFile) => {
    setDeletingPath(file.fullPath);
    try {
      await adminDeleteOrphanStorageFile(file.fullPath);
      setOrphanReport((prev) => {
        if (!prev) return prev;
        const remaining = prev.orphans.filter((o) => o.fullPath !== file.fullPath);
        return {
          ...prev,
          totalStorageFiles: Math.max(0, prev.totalStorageFiles - 1),
          totalBytes: Math.max(0, prev.totalBytes - file.sizeBytes),
          orphans: remaining,
          orphanBytes: remaining.reduce((sum, o) => sum + o.sizeBytes, 0),
        };
      });
      await onAudit(
        'orphan_delete',
        'storage',
        file.fullPath.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120),
        file.fullPath,
        `Reclaimed ${formatBytesCompact(file.sizeBytes)}`,
      );
      onStatus(`Deleted orphaned file (${formatBytesCompact(file.sizeBytes)} reclaimed).`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete orphaned file.');
    } finally {
      setDeletingPath(null);
    }
  };

  const handleDeleteAllOrphans = async () => {
    if (!orphanReport || orphanReport.orphans.length === 0) return;
    setBulkDeletingOrphans(true);
    let deleted = 0;
    let reclaimed = 0;
    let failed = 0;
    const removedPaths = new Set<string>();
    try {
      for (const file of orphanReport.orphans) {
        try {
          await adminDeleteOrphanStorageFile(file.fullPath);
          removedPaths.add(file.fullPath);
          deleted += 1;
          reclaimed += file.sizeBytes;
        } catch {
          failed += 1;
        }
      }
      setOrphanReport((prev) => {
        if (!prev) return prev;
        const remaining = prev.orphans.filter((o) => !removedPaths.has(o.fullPath));
        return {
          ...prev,
          totalStorageFiles: Math.max(0, prev.totalStorageFiles - deleted),
          totalBytes: Math.max(0, prev.totalBytes - reclaimed),
          orphans: remaining,
          orphanBytes: remaining.reduce((sum, o) => sum + o.sizeBytes, 0),
        };
      });
      setConfirmDeleteAll(false);
      if (deleted > 0) {
        await onAudit(
          'orphan_bulk_delete',
          'storage',
          'uploads',
          `${deleted} orphan files`,
          `Reclaimed ${formatBytesCompact(reclaimed)}${failed > 0 ? `, ${failed} failed` : ''}`,
        );
        onStatus(`Deleted ${deleted} orphaned file(s) and reclaimed ${formatBytesCompact(reclaimed)}.`);
      }
      if (failed > 0) {
        onError(`${failed} orphaned file(s) could not be deleted.`);
      }
    } finally {
      setBulkDeletingOrphans(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
          <Activity className="w-5 h-5 text-orange-400" />
          Data Health &amp; Orphan File Scanner
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Check and repair out-of-sync catalog counts and find unreferenced photos sitting in Cloud Storage.
        </p>
      </div>

      {/* Section 0: Performance, Index & Thumbnail Health */}
      <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              Performance, Index &amp; Thumbnail Health
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Keep single-read homepage counters (`meta/stats`), lightweight `guide_summaries`, and 480px card thumbnails in sync.
            </p>
          </div>
          <button
            type="button"
            disabled={checkingIndex}
            onClick={handleCheckIndexHealth}
            className="px-4 py-2 rounded-lg bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer"
          >
            {checkingIndex ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Check Index Health
          </button>
        </div>

        {indexReport && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div
              className={`p-3 rounded-lg border ${
                indexReport.missingSummaries > 0
                  ? 'bg-amber-500/10 border-amber-500/35'
                  : 'bg-[#0B0D10] border-white/10'
              }`}
            >
              <div className="text-[11px] text-slate-400">Guide Summaries</div>
              <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                {indexReport.guideSummariesCount} / {indexReport.guidesCount}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {indexReport.missingSummaries === 0
                  ? 'In sync'
                  : `${indexReport.missingSummaries} missing`}
              </div>
            </div>

            <div
              className={`p-3 rounded-lg border ${
                !indexReport.metaStatsInSync
                  ? 'bg-amber-500/10 border-amber-500/35'
                  : 'bg-[#0B0D10] border-white/10'
              }`}
            >
              <div className="text-[11px] text-slate-400">meta/stats Counter</div>
              <div className="text-sm font-bold text-white mt-0.5">
                {indexReport.metaStatsInSync
                  ? 'In sync'
                  : indexReport.metaStatsExists
                    ? 'Drifted'
                    : 'Not built yet'}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                Live: ${indexReport.liveTotalDollars.toLocaleString()} · {indexReport.liveOpenQuestions} open
              </div>
            </div>

            <div
              className={`p-3 rounded-lg border ${
                indexReport.photosMissingThumb > 0
                  ? 'bg-amber-500/10 border-amber-500/35'
                  : 'bg-[#0B0D10] border-white/10'
              }`}
            >
              <div className="text-[11px] text-slate-400">Missing 480px Thumbs</div>
              <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                {indexReport.photosMissingThumb}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Checked {indexReport.guidesCheckedForThumbs} guide(s)
              </div>
            </div>

            <div
              className={`p-3 rounded-lg border ${
                indexReport.brokenMediaCount > 0
                  ? 'bg-rose-500/10 border-rose-500/35'
                  : 'bg-[#0B0D10] border-white/10'
              }`}
            >
              <div className="text-[11px] text-slate-400">Legacy / Unmigrated Photos</div>
              <div className="text-sm font-bold text-white mt-0.5 tabular-nums">
                {indexReport.brokenMediaCount}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {indexReport.brokenMediaCount === 0 ? 'All clean URLs' : 'Needs migration'}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={rebuildingStats}
            onClick={handleRebuildStats}
            className="min-h-[38px] px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {rebuildingStats && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Rebuild meta/stats Counter
          </button>

          <button
            type="button"
            disabled={rebuildingSummaries}
            onClick={handleRebuildSummaries}
            className="min-h-[38px] px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {rebuildingSummaries && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Rebuild Guide Summaries
          </button>

          <button
            type="button"
            disabled={backfillingThumbs}
            onClick={handleBackfillThumbs}
            className="min-h-[38px] px-3.5 rounded-lg bg-[#F97316] hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {backfillingThumbs && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Backfill Missing 480px Thumbnails
          </button>
        </div>

        {thumbProgress && (
          <div className="text-[11px] text-blue-200 flex items-center gap-1.5">
            <Loader2 className="w-3 h-3 animate-spin" />
            {thumbProgress}
          </div>
        )}
      </div>

      {/* Section 1: Counter Sync */}
      <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Wrench className="w-4 h-4 text-orange-400" />
              Full Counter Sync
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Compares stored counters against actual records for vehicles, problems, guide comments, Q&amp;A answers, and author guide counts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={scanningCounters || fixingCounters}
              onClick={handleRunCounterScan}
              className="px-4 py-2 rounded-lg bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              {scanningCounters ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              Run Counter Check
            </button>
            {counterReport && counterReport.drifts.length > 0 && (
              <button
                type="button"
                disabled={fixingCounters || scanningCounters}
                onClick={handleFixAllCounters}
                className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                {fixingCounters ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                Fix All ({counterReport.drifts.length})
              </button>
            )}
          </div>
        </div>

        {counterReport && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
              {[
                ['Vehicles', counterReport.totals.vehicles],
                ['Problems', counterReport.totals.problems],
                ['Guides', counterReport.totals.guides],
                ['Comments', counterReport.totals.comments],
                ['Questions', counterReport.totals.helpQuestions],
                ['Answers', counterReport.totals.helpAnswers],
                ['Users', counterReport.totals.users],
              ].map(([label, count]) => (
                <div
                  key={label}
                  className="rounded-lg bg-[#0B0D10] border border-white/10 p-2.5 text-center"
                >
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">{label}</div>
                  <div className="text-sm font-bold text-white tabular-nums mt-0.5">{count}</div>
                </div>
              ))}
            </div>

            {counterReport.truncatedCollections.length > 0 && (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Scan limit reached for: {counterReport.truncatedCollections.join(', ')}. Review large collections before overwriting counts.
                </span>
              </div>
            )}

            {counterReport.drifts.length === 0 ? (
              <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                All counts are 100% synchronized. Checked {new Date(counterReport.scannedAt).toLocaleTimeString()}.
              </div>
            ) : (
              <div className="rounded-lg border border-white/10 overflow-hidden">
                <div className="overflow-x-auto max-h-72">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-black/40 text-slate-400 uppercase tracking-wider text-[10px] border-b border-white/10 sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Record</th>
                        <th className="py-2.5 px-3">Counter Field</th>
                        <th className="py-2.5 px-3 text-right">Stored</th>
                        <th className="py-2.5 px-3 text-right">Actual</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {counterReport.drifts.map((d) => (
                        <tr key={`${d.entityType}-${d.id}-${d.field}`} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 px-3 uppercase text-[10px] font-bold text-slate-400">
                            {d.entityType.replace('_', ' ')}
                          </td>
                          <td className="py-2.5 px-3 text-white font-medium max-w-[260px] truncate">
                            {d.label}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-300">{d.field}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-red-300">
                            {d.currentValue}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-emerald-300 font-bold">
                            {d.actualValue}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Section 2: Orphan File Scanner */}
      <div className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-orange-400" />
              Orphan Storage File Scanner
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Scans Cloud Storage (<span className="font-mono">uploads/photos</span>,{' '}
              <span className="font-mono">avatars</span>, <span className="font-mono">videos</span>) for files no longer linked by any guide, avatar, or cleanup queue entry.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={scanningOrphans || bulkDeletingOrphans}
              onClick={handleRunOrphanScan}
              className="px-4 py-2 rounded-lg bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              {scanningOrphans ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              Scan Storage Files
            </button>

            {orphanReport && orphanReport.orphans.length > 0 && (
              confirmDeleteAll ? (
                <>
                  <button
                    type="button"
                    disabled={bulkDeletingOrphans}
                    onClick={handleDeleteAllOrphans}
                    className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {bulkDeletingOrphans && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Confirm Delete ({orphanReport.orphans.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAll(false)}
                    className="px-3 py-2 rounded-lg bg-white/5 text-slate-300 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAll(true)}
                  className="px-3.5 py-2 rounded-lg border border-red-500/35 bg-red-500/15 hover:bg-red-500/25 text-red-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete All Orphans
                </button>
              )
            )}
          </div>
        </div>

        {orphanReport && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg bg-[#0B0D10] border border-white/10 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Scanned Files</div>
                <div className="text-lg font-bold text-white tabular-nums mt-0.5">
                  {orphanReport.totalStorageFiles}
                </div>
                <div className="text-[11px] text-slate-400">
                  {formatBytesCompact(orphanReport.totalBytes)} total
                </div>
              </div>
              <div className="rounded-lg bg-[#0B0D10] border border-white/10 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">In Use</div>
                <div className="text-lg font-bold text-emerald-300 tabular-nums mt-0.5">
                  {orphanReport.referencedCount}
                </div>
                <div className="text-[11px] text-slate-400">Linked to active content</div>
              </div>
              <div className="rounded-lg bg-[#0B0D10] border border-white/10 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Orphaned</div>
                <div className={`text-lg font-bold tabular-nums mt-0.5 ${orphanReport.orphans.length > 0 ? 'text-amber-300' : 'text-emerald-300'}`}>
                  {orphanReport.orphans.length}
                </div>
                <div className="text-[11px] text-slate-400">
                  {formatBytesCompact(orphanReport.orphanBytes)} reclaimable
                </div>
              </div>
              <div className="rounded-lg bg-[#0B0D10] border border-white/10 p-3">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Broken Refs</div>
                <div className={`text-lg font-bold tabular-nums mt-0.5 ${orphanReport.brokenGuideRefs.length > 0 ? 'text-red-300' : 'text-emerald-300'}`}>
                  {orphanReport.brokenGuideRefs.length}
                </div>
                <div className="text-[11px] text-slate-400">Empty or legacy /uploads/</div>
              </div>
            </div>

            {orphanReport.warnings.map((w, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}

            {orphanReport.orphans.length === 0 ? (
              <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                No orphaned Cloud Storage files detected in the scanned folders.
              </div>
            ) : (
              <div className="rounded-lg border border-white/10 divide-y divide-white/5 overflow-hidden">
                {orphanReport.orphans.map((file) => (
                  <div
                    key={file.fullPath}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-white/[0.02]"
                  >
                    <div className="w-16 h-12 rounded-md bg-[#0B0D10] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                      {file.downloadUrl && file.folder !== 'videos' ? (
                        <img
                          src={file.downloadUrl}
                          alt={file.fullPath}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <HardDrive className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-mono text-white truncate" title={file.fullPath}>
                        {file.fullPath}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {formatBytesCompact(file.sizeBytes)} · Folder: {file.folder}
                        {file.updatedAt ? ` · ${new Date(file.updatedAt).toLocaleDateString()}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={deletingPath === file.fullPath || bulkDeletingOrphans}
                      onClick={() => handleDeleteOrphan(file)}
                      className="px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-500/30 hover:bg-red-500/25 disabled:opacity-40 text-red-200 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {deletingPath === file.fullPath ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}

            {orphanReport.brokenGuideRefs.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <h4 className="text-xs font-bold uppercase tracking-wider text-red-300">
                  Guides with Broken or Legacy Photo Links ({orphanReport.brokenGuideRefs.length})
                </h4>
                <div className="rounded-lg border border-red-500/20 divide-y divide-white/5 bg-[#0B0D10]">
                  {orphanReport.brokenGuideRefs.slice(0, 30).map((b, idx) => {
                    const guideObj = guides.find((g) => g.id === b.guideId);
                    return (
                      <div
                        key={`${b.guideId}-${idx}`}
                        className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">{b.guideTitle}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {b.reason}: <span className="font-mono text-red-300">{b.url}</span>
                          </div>
                        </div>
                        {guideObj && (
                          <button
                            type="button"
                            onClick={() => onOpenGuide(guideObj)}
                            className="px-2.5 py-1 rounded bg-[#1D2432] text-slate-200 hover:text-white text-[11px] font-medium flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Open
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import {
  Download,
  FileJson,
  FileSpreadsheet,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import {
  adminFetchExportCollections,
  type ExportCollectionKey,
  rowsToCsv,
  triggerFileDownload,
} from '../../services/adminHealthService';

interface AdminBackupsPanelProps {
  onAudit: (action: string, targetType: string, targetId: string, label: string, details: string) => Promise<void>;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

const EXPORT_ITEMS: Array<{
  key: ExportCollectionKey;
  label: string;
  desc: string;
}> = [
  { key: 'vehicles', label: 'Vehicles', desc: 'Years, makes, models, engines, trims, and counts' },
  { key: 'problems', label: 'Problems', desc: 'Categories, symptoms, severities, and OBD2 codes' },
  { key: 'guides', label: 'Repair Guides', desc: 'Titles, summaries, steps, tools, parts, photos, and ratings' },
  { key: 'users', label: 'Users', desc: 'Member profiles, reputation, badges, and mute/suspension status' },
  { key: 'reports', label: 'Reports', desc: 'Open and closed moderation flags and reviewer notes' },
  { key: 'help_questions', label: 'Needs Help Questions', desc: 'Community diagnostic threads and solved statuses' },
  { key: 'help_answers', label: 'Needs Help Answers', desc: 'Replies linked to Needs Help threads' },
  { key: 'audit_logs', label: 'Audit Logs', desc: 'Staff action history and timestamps' },
];

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export function AdminBackupsPanel({ onAudit, onStatus, onError }: AdminBackupsPanelProps) {
  const [includeEmails, setIncludeEmails] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [lastSummary, setLastSummary] = useState<string | null>(null);

  const exportSingle = async (key: ExportCollectionKey, format: 'json' | 'csv') => {
    setBusyKey(`${key}-${format}`);
    setLastSummary(null);
    try {
      const data = await adminFetchExportCollections([key], {
        includePrivateEmails: key === 'users' && includeEmails,
      });
      const rows = (data[key] || []) as unknown as Array<Record<string, unknown>>;
      const filename = `wrenchitguide-${key}-${dateStamp()}.${format}`;
      if (format === 'json') {
        const payload = JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            collection: key,
            count: rows.length,
            records: rows,
          },
          null,
          2,
        );
        triggerFileDownload(filename, payload, 'application/json;charset=utf-8');
      } else {
        const csv = rowsToCsv(rows);
        triggerFileDownload(filename, csv, 'text/csv;charset=utf-8');
      }
      const msg = `Exported ${rows.length} ${key.replace('_', ' ')} record(s) as ${format.toUpperCase()}.`;
      setLastSummary(msg);
      onStatus(msg);
      await onAudit(
        'data_export',
        'backup',
        key,
        filename,
        `${rows.length} records (${format.toUpperCase()})${key === 'users' && includeEmails ? ', included private emails' : ''}`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : `Failed to export ${key}.`);
    } finally {
      setBusyKey(null);
    }
  };

  const exportFullBackup = async () => {
    setBusyKey('full-json');
    setLastSummary(null);
    try {
      const allKeys = EXPORT_ITEMS.map((i) => i.key);
      const data = await adminFetchExportCollections(allKeys, {
        includePrivateEmails: includeEmails,
      });
      const counts = Object.fromEntries(
        allKeys.map((k) => [k, (data[k] || []).length]),
      );
      const totalRecords = Object.values(counts).reduce((sum, n) => sum + n, 0);
      const filename = `wrenchitguide-full-backup-${dateStamp()}.json`;
      const payload = JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          schemaVersion: 1,
          includesPrivateEmails: includeEmails,
          counts,
          collections: data,
        },
        null,
        2,
      );
      triggerFileDownload(filename, payload, 'application/json;charset=utf-8');
      const msg = `Downloaded full JSON backup (${totalRecords} total records across ${allKeys.length} collections).`;
      setLastSummary(msg);
      onStatus(msg);
      await onAudit(
        'data_export',
        'backup',
        'full_backup',
        filename,
        `${totalRecords} records across ${allKeys.length} collections${includeEmails ? ' (includes private emails)' : ''}`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to create full backup.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Download className="w-5 h-5 text-orange-400" />
            One-Click Backups &amp; Exports
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Save local JSON or spreadsheet-safe CSV snapshots before bulk edits, merges, or cleanups.
          </p>
        </div>

        <button
          type="button"
          disabled={Boolean(busyKey)}
          onClick={exportFullBackup}
          className="px-4 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer"
        >
          {busyKey === 'full-json' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileJson className="w-4 h-4" />
          )}
          Download Full Backup (.json)
        </button>
      </div>

      <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#131720] border border-white/10 cursor-pointer max-w-2xl">
        <input
          type="checkbox"
          checked={includeEmails}
          onChange={(e) => setIncludeEmails(e.target.checked)}
          className="mt-0.5 accent-orange-500 w-4 h-4 shrink-0"
        />
        <div>
          <div className="text-xs font-bold text-white flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
            Include private user email addresses in user &amp; full backups
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Off by default to protect PII. Store any backup containing emails securely and avoid sharing it publicly.
          </p>
        </div>
      </label>

      {lastSummary && (
        <div className="px-3.5 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs font-semibold text-emerald-200">
          {lastSummary}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {EXPORT_ITEMS.map(({ key, label, desc }) => {
          const jsonBusy = busyKey === `${key}-json`;
          const csvBusy = busyKey === `${key}-csv`;
          const disabled = Boolean(busyKey);
          return (
            <div
              key={key}
              className="rounded-xl bg-[#131720] border border-white/10 p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <h3 className="text-sm font-bold text-white">{label}</h3>
                <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => exportSingle(key, 'json')}
                  className="px-3 py-1.5 rounded-lg bg-[#0B0D10] border border-white/10 hover:border-orange-500/40 disabled:opacity-40 text-xs font-semibold text-slate-200 hover:text-white flex items-center gap-1.5 cursor-pointer"
                >
                  {jsonBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileJson className="w-3.5 h-3.5 text-orange-400" />
                  )}
                  JSON
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => exportSingle(key, 'csv')}
                  className="px-3 py-1.5 rounded-lg bg-[#0B0D10] border border-white/10 hover:border-emerald-500/40 disabled:opacity-40 text-xs font-semibold text-slate-200 hover:text-white flex items-center gap-1.5 cursor-pointer"
                >
                  {csvBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  CSV
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-slate-500">
        Each export fetches up to 1,000 documents per collection directly from Firestore and neutralizes spreadsheet formula prefixes in CSV cells.
      </p>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Loader2,
  Save,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import {
  adminFetchPhotoAnalysisCounts,
  fetchPhotoAssistantConfig,
  savePhotoAssistantConfig,
} from '../../services/photoAssistantService';
import { adminFetchAnalyticsEvents } from '../../services/platformService';
import {
  DEFAULT_PHOTO_ASSISTANT_CONFIG,
  type PhotoAssistantConfig,
} from '../../types/expansion';

interface AdminPhotoAssistantPanelProps {
  adminUid: string;
}

export function AdminPhotoAssistantPanel({ adminUid }: AdminPhotoAssistantPanelProps) {
  const [config, setConfig] = useState<PhotoAssistantConfig>(DEFAULT_PHOTO_ASSISTANT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [stats, setStats] = useState({
    savedAnalyses: 0,
    started: 0,
    succeeded: 0,
    failed: 0,
  });

  useEffect(() => {
    Promise.all([
      fetchPhotoAssistantConfig(),
      adminFetchPhotoAnalysisCounts(),
      adminFetchAnalyticsEvents(1000),
    ])
      .then(([cfg, counts, events]) => {
        setConfig(cfg);
        setStats({
          savedAnalyses: counts.total,
          started: events.filter((e) => e.eventType === 'photo_analysis_start').length,
          succeeded: events.filter((e) => e.eventType === 'photo_analysis_ok').length,
          failed: events.filter((e) => e.eventType === 'photo_analysis_fail').length,
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      await savePhotoAssistantConfig(config, adminUid);
      setMsg('AI Photo Assistant controls saved.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save configuration.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 rounded-2xl bg-[#131720] border border-white/10 text-sm text-slate-400 flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#F97316]" />
        Loading AI Photo Assistant controls...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-white inline-flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#F97316]" />
            AI Photo Assistant Controls
          </h2>
          <p className="text-sm text-slate-400">
            Configure access rules, upload size limits, daily usage quotas, and review analysis activity.
          </p>
        </div>
      </div>

      {/* Usage Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'Total Submissions', value: stats.started },
          { label: 'Successful Analyses', value: stats.succeeded },
          { label: 'Failed Analyses', value: stats.failed },
          { label: 'Saved in History', value: stats.savedAnalyses },
        ].map((card) => (
          <div key={card.label} className="rounded-xl bg-[#131720] border border-white/10 p-4">
            <div className="text-xs text-slate-400">{card.label}</div>
            <div className="text-2xl font-bold text-white tabular-nums mt-1">{card.value}</div>
          </div>
        ))}
      </div>

      <p className="text-[11px] text-slate-400 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
        API credentials remain securely managed server-side. Per-request provider cost telemetry is not returned by the current model endpoint, so usage counts are shown instead of fabricated dollar amounts.
      </p>

      {/* Settings Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-[#131720] border border-white/10 p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <SlidersHorizontal className="w-4 h-4 text-[#F97316]" />
          <span>Access &amp; Limit Rules</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-white">Enable AI Photo Assistant</div>
              <div className="text-xs text-slate-400">Allow visitors to submit vehicle part photos</div>
            </div>
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => setConfig((p) => ({ ...p, enabled: e.target.checked }))}
              className="w-5 h-5 accent-[#F97316]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-white">Require Vehicle Selection</div>
              <div className="text-xs text-slate-400">Prompt users to pick a vehicle before analyzing</div>
            </div>
            <input
              type="checkbox"
              checked={config.requireVehicle}
              onChange={(e) => setConfig((p) => ({ ...p, requireVehicle: e.target.checked }))}
              className="w-5 h-5 accent-[#F97316]"
            />
          </label>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 inline-flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-slate-400" />
              Access Restriction
            </label>
            <select
              value={config.accessMode}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  accessMode: e.target.value as PhotoAssistantConfig['accessMode'],
                }))
              }
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white"
            >
              <option value="all">All Visitors &amp; Registered Users</option>
              <option value="registered">Registered Users Only</option>
              <option value="premium">Premium Members Only (Admin Testable)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Max Image Upload Size (MB)</label>
            <input
              type="number"
              min={1}
              max={10}
              step={0.5}
              value={config.maxImageSizeMb}
              onChange={(e) => setConfig((p) => ({ ...p, maxImageSizeMb: Number(e.target.value) }))}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Daily Limit — Guests</label>
            <input
              type="number"
              min={0}
              max={200}
              value={config.dailyLimitGuest}
              onChange={(e) => setConfig((p) => ({ ...p, dailyLimitGuest: Number(e.target.value) }))}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Daily Limit — Free Registered</label>
            <input
              type="number"
              min={0}
              max={500}
              value={config.dailyLimitFreeUser}
              onChange={(e) => setConfig((p) => ({ ...p, dailyLimitFreeUser: Number(e.target.value) }))}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white"
            />
          </div>
        </div>

        {msg && (
          <p className="text-xs text-emerald-300 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {msg}
          </p>
        )}
        {err && <p className="text-xs text-rose-300">{err}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-slate-950 font-semibold text-xs cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

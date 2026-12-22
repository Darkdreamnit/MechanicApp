import React, { useState } from 'react';
import { CalendarClock, Check, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import type { ScheduledFeatureSwitch, ScheduledSwitchFeature } from '../../types/repair';
import { getSwitchStatus } from '../../utils/siteThemeUtils';

const FEATURE_OPTIONS: Array<{ key: ScheduledSwitchFeature; label: string }> = [
  { key: 'read_only', label: 'Full Read-Only Mode' },
  { key: 'pause_guides', label: 'Pause New Repair Guides' },
  { key: 'pause_comments', label: 'Pause New Comments' },
  { key: 'pause_questions', label: 'Pause Needs Help Questions' },
  { key: 'maintenance_notice', label: 'Show Maintenance Notice' },
];

interface AdminScheduledSwitchesPanelProps {
  switches: ScheduledFeatureSwitch[];
  saving: boolean;
  onSaveSwitches: (next: ScheduledFeatureSwitch[]) => Promise<void>;
}

function localToIso(val: string): string {
  const trimmed = val.trim();
  if (!trimmed) return '';
  const ts = Date.parse(trimmed);
  return Number.isFinite(ts) ? new Date(ts).toISOString() : '';
}

export function AdminScheduledSwitchesPanel({
  switches,
  saving,
  onSaveSwitches,
}: AdminScheduledSwitchesPanelProps) {
  const [draft, setDraft] = useState<ScheduledFeatureSwitch[]>(switches);
  const [label, setLabel] = useState('');
  const [feature, setFeature] = useState<ScheduledSwitchFeature>('maintenance_notice');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  function addSwitch(e: React.FormEvent) {
    e.preventDefault();
    const cleanLabel = label.trim();
    if (!cleanLabel || draft.length >= 20) return;
    const item: ScheduledFeatureSwitch = {
      id: `sw_${Date.now()}`,
      label: cleanLabel.slice(0, 80),
      feature,
      startsAt: localToIso(startsAt),
      endsAt: localToIso(endsAt),
      enabled: true,
    };
    setDraft((prev) => [item, ...prev]);
    setLabel('');
    setStartsAt('');
    setEndsAt('');
    setSavedNotice(null);
  }

  function toggleEnabled(id: string) {
    setDraft((prev) => prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)));
    setSavedNotice(null);
  }

  function removeSwitch(id: string) {
    setDraft((prev) => prev.filter((s) => s.id !== id));
    setSavedNotice(null);
  }

  async function handleSave() {
    await onSaveSwitches(draft);
    setSavedNotice('Scheduled switches saved.');
    window.setTimeout(() => setSavedNotice(null), 3000);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-orange-400" />
            Scheduled Feature Switches
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Automatically activate read-only windows, posting pauses, or maintenance notices during set dates and times.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-bold disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Schedule
        </button>
      </div>

      {savedNotice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400" />
          {savedNotice}
        </div>
      )}

      <form
        onSubmit={addSwitch}
        className="rounded-2xl bg-[#131720] border border-white/10 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3"
      >
        <input
          type="text"
          required
          maxLength={80}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Label (e.g. Sunday DB Maintenance)"
          className="lg:col-span-3 h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
        />
        <select
          value={feature}
          onChange={(e) => setFeature(e.target.value as ScheduledSwitchFeature)}
          className="lg:col-span-3 h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
        >
          {FEATURE_OPTIONS.map((opt) => (
            <option key={opt.key} value={opt.key}>
              {opt.label}
            </option>
          ))}
        </select>
        <input
          type="datetime-local"
          value={startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
          aria-label="Start date and time"
          className="lg:col-span-2 h-10 px-2.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
        />
        <input
          type="datetime-local"
          value={endsAt}
          onChange={(e) => setEndsAt(e.target.value)}
          aria-label="End date and time"
          className="lg:col-span-2 h-10 px-2.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
        />
        <button
          type="submit"
          className="lg:col-span-2 inline-flex items-center justify-center gap-1 h-10 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Window
        </button>
      </form>

      <div className="space-y-2.5">
        {draft.length === 0 ? (
          <div className="rounded-2xl bg-[#131720] border border-white/10 p-6 text-center text-xs text-slate-400">
            No scheduled feature windows yet.
          </div>
        ) : (
          draft.map((sw) => {
            const status = getSwitchStatus(sw);
            const featureLabel =
              FEATURE_OPTIONS.find((o) => o.key === sw.feature)?.label || sw.feature;
            return (
              <div
                key={sw.id}
                className="rounded-2xl bg-[#131720] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-white">{sw.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        status === 'active'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : status === 'scheduled'
                            ? 'bg-blue-500/20 text-blue-300'
                            : status === 'expired'
                              ? 'bg-slate-500/20 text-slate-400'
                              : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">
                    {featureLabel}
                    {' · '}
                    {sw.startsAt ? new Date(sw.startsAt).toLocaleString() : 'Immediate'}
                    {' → '}
                    {sw.endsAt ? new Date(sw.endsAt).toLocaleString() : 'Until disabled'}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleEnabled(sw.id)}
                    className="min-h-[34px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-semibold text-white cursor-pointer"
                  >
                    {sw.enabled ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSwitch(sw.id)}
                    aria-label={`Delete ${sw.label}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Loader2,
  Play,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  type EscalationMatch,
  evaluateEscalationMatches,
} from '../../services/adminControlsService';
import type {
  AuditLogEntry,
  ContentReport,
  EscalationActionType,
  EscalationRule,
  EscalationTriggerType,
  RepairGuide,
  UserPublicProfile,
} from '../../types/repair';

interface AdminEscalationRulesPanelProps {
  rules: EscalationRule[];
  reports: ContentReport[];
  guides: RepairGuide[];
  users: UserPublicProfile[];
  auditLogs: AuditLogEntry[];
  busyId: string | null;
  onSaveRule: (input: {
    id?: string;
    name: string;
    enabled: boolean;
    triggerType: EscalationTriggerType;
    threshold: number;
    actionType: EscalationActionType;
    notifyAdmins: boolean;
  }) => Promise<void>;
  onDeleteRule: (rule: EscalationRule) => Promise<void>;
  onExecuteMatch: (match: EscalationMatch) => Promise<void>;
}

const TRIGGER_LABELS: Record<EscalationTriggerType, string> = {
  guide_reports_threshold: 'Guide hits X open reports',
  user_warnings_30d: 'Member hits X warnings in 30 days',
  unsafe_report_flag: 'Any "Unsafe repair procedure" report',
};

const ACTION_LABELS: Record<EscalationActionType, string> = {
  flag_for_review: 'Flag guide for fact-check / review',
  auto_mute_user: 'Auto shadow-mute member',
  escalate_admins: 'Escalate alert directly to admins',
};

export function AdminEscalationRulesPanel({
  rules,
  reports,
  guides,
  users,
  auditLogs,
  busyId,
  onSaveRule,
  onDeleteRule,
  onExecuteMatch,
}: AdminEscalationRulesPanelProps) {
  const [name, setName] = useState('');
  const [triggerType, setTriggerType] =
    useState<EscalationTriggerType>('guide_reports_threshold');
  const [threshold, setThreshold] = useState(3);
  const [actionType, setActionType] = useState<EscalationActionType>('flag_for_review');
  const [notifyAdmins, setNotifyAdmins] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [matches, setMatches] = useState<EscalationMatch[] | null>(null);

  const userMap = useMemo(() => new Map(users.map((u) => [u.uid, u])), [users]);

  const warningsByUserId = useMemo(() => {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const map: Record<string, number> = {};
    for (const log of auditLogs) {
      const ts = Date.parse(log.createdAt);
      if (!Number.isFinite(ts) || ts < cutoff) continue;
      if (
        log.action === 'notice_sent' &&
        (log.details || '').toLowerCase().includes('warning') &&
        log.targetId &&
        log.targetId !== 'site_notice'
      ) {
        map[log.targetId] = (map[log.targetId] || 0) + 1;
      }
      if (log.action === 'user_mute' && log.targetId) {
        map[log.targetId] = (map[log.targetId] || 0) + 1;
      }
    }
    return map;
  }, [auditLogs]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (name.trim().length < 3) {
      setFormError('Give your rule a short descriptive name (3+ characters).');
      return;
    }
    try {
      await onSaveRule({
        name: name.trim(),
        enabled: true,
        triggerType,
        threshold: triggerType === 'unsafe_report_flag' ? 1 : Math.max(1, Math.min(50, threshold)),
        actionType,
        notifyAdmins,
      });
      setName('');
      setThreshold(3);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save rule.');
    }
  }

  function handleRunScan() {
    const found = evaluateEscalationMatches({
      rules,
      reports,
      guides,
      warningsByUserId,
    });
    setMatches(found);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-orange-400" />
            Automated Escalation Rules
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Define hands-off safety rules (&ldquo;If This, Then That&rdquo;) and run live scans across open reports and 30-day warnings.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunScan}
          className="min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start"
        >
          <Play className="w-3.5 h-3.5" />
          Run Rules Check Now
        </button>
      </div>

      {/* Add Rule Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl bg-[#131720] border border-white/10 p-5 space-y-4"
      >
        <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5 text-orange-400" />
          Create Escalation Rule
        </div>

        {formError && (
          <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200">
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">Rule Name</span>
            <input
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Flag after 3 reports"
              className="w-full h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">If (Trigger)</span>
            <select
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value as EscalationTriggerType)}
              className="w-full h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
            >
              {Object.entries(TRIGGER_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">Threshold</span>
            <input
              type="number"
              min={1}
              max={50}
              disabled={triggerType === 'unsafe_report_flag'}
              value={triggerType === 'unsafe_report_flag' ? 1 : threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-full h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white disabled:opacity-40"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">Then (Action)</span>
            <select
              value={actionType}
              onChange={(e) => setActionType(e.target.value as EscalationActionType)}
              className="w-full h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
            >
              {Object.entries(ACTION_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyAdmins}
              onChange={(e) => setNotifyAdmins(e.target.checked)}
              className="rounded border-white/20"
            />
            <Bell className="w-3.5 h-3.5 text-orange-400" />
            Also notify all admins when executed
          </label>
          <button
            type="submit"
            disabled={busyId === 'rule-save'}
            className="min-h-[38px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {busyId === 'rule-save' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save Rule
          </button>
        </div>
      </form>

      {/* Active Rules List */}
      <div className="rounded-2xl bg-[#131720] border border-white/10 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10 text-xs font-bold text-white flex items-center justify-between">
          <span>Configured Rules ({rules.length})</span>
          <span className="text-slate-400 font-normal">
            {rules.filter((r) => r.enabled).length} active
          </span>
        </div>
        {rules.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No escalation rules yet. Add one above to automate triage for repeated reports or unsafe procedures.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {rules.map((rule) => (
              <div
                key={rule.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-white">{rule.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                        rule.enabled
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : 'bg-slate-500/15 border-slate-500/35 text-slate-400'
                      }`}
                    >
                      {rule.enabled ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    If <span className="text-slate-200">{TRIGGER_LABELS[rule.triggerType]}</span>
                    {rule.triggerType !== 'unsafe_report_flag' ? ` (${rule.threshold})` : ''} →{' '}
                    <span className="text-orange-300">{ACTION_LABELS[rule.actionType]}</span>
                    {rule.notifyAdmins ? ' · Notifies admins' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === rule.id}
                    onClick={() =>
                      onSaveRule({
                        id: rule.id,
                        name: rule.name,
                        enabled: !rule.enabled,
                        triggerType: rule.triggerType,
                        threshold: rule.threshold,
                        actionType: rule.actionType,
                        notifyAdmins: rule.notifyAdmins,
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-semibold text-white cursor-pointer"
                  >
                    {rule.enabled ? 'Pause' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === rule.id}
                    onClick={() => onDeleteRule(rule)}
                    aria-label="Delete rule"
                    className="p-2 rounded-lg text-slate-500 hover:text-red-300 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Scan Results */}
      {matches !== null && (
        <div className="rounded-2xl bg-[#131720] border border-orange-500/30 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-orange-400" />
              Live Scan Results ({matches.length} match{matches.length === 1 ? '' : 'es'})
            </h3>
            <button
              type="button"
              onClick={() => setMatches(null)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
          {matches.length === 0 ? (
            <p className="text-xs text-emerald-300">
              All clear — no items currently trip any enabled escalation rules.
            </p>
          ) : (
            <div className="space-y-2">
              {matches.map((match, idx) => {
                const label =
                  match.targetType === 'user'
                    ? userMap.get(match.targetId)?.username || match.targetLabel
                    : match.targetLabel;
                const actionKey = `exec_${match.rule.id}_${match.targetId}`;
                return (
                  <div
                    key={`${actionKey}_${idx}`}
                    className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        [{match.rule.name}] {label}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {match.reason} · Action: {ACTION_LABELS[match.rule.actionType]}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === actionKey}
                      onClick={async () => {
                        await onExecuteMatch(match);
                        setMatches((prev) =>
                          prev ? prev.filter((m, i) => !(i === idx && m.targetId === match.targetId)) : null,
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-bold shrink-0 cursor-pointer inline-flex items-center gap-1.5"
                    >
                      {busyId === actionKey && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Execute Action
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

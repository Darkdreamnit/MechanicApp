import React, { useMemo, useState } from 'react';
import {
  CheckCheck,
  Clock,
  Loader2,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import { formatSignupStepLabel } from '../../services/signupEventsService';
import type { SignupEvent } from '../../types/repair';

interface AdminSignupAlertsPanelProps {
  events: SignupEvent[];
  busyId: string | null;
  onMarkRead: (event: SignupEvent) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onDelete: (event: SignupEvent) => Promise<void>;
  onInspectUser: (uid: string) => void;
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function AdminSignupAlertsPanel({
  events,
  busyId,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onInspectUser,
}: AdminSignupAlertsPanelProps) {
  const [filter, setFilter] = useState<'all' | 'unread' | 'completed' | 'abandoned'>('all');

  const stats = useMemo(() => {
    let completed = 0;
    let abandoned = 0;
    let unread = 0;
    for (const ev of events) {
      if (ev.status === 'completed') completed += 1;
      else abandoned += 1;
      if (!ev.isReadByAdmin) unread += 1;
    }
    const total = completed + abandoned;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, abandoned, unread, total, rate };
  }, [events]);

  const filtered = useMemo(() => {
    if (filter === 'unread') return events.filter((e) => !e.isReadByAdmin);
    if (filter === 'completed') return events.filter((e) => e.status === 'completed');
    if (filter === 'abandoned') return events.filter((e) => e.status === 'abandoned');
    return events;
  }, [events, filter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-orange-400" />
            Signup &amp; Drop-Off Alerts
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Live feed when a new member joins or when someone starts signing up and stops. Emails and passwords are never logged here.
          </p>
        </div>

        {stats.unread > 0 && (
          <button
            type="button"
            disabled={busyId === 'signup-mark-all'}
            onClick={onMarkAllRead}
            className="min-h-[38px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start"
          >
            {busyId === 'signup-mark-all' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCheck className="w-3.5 h-3.5" />
            )}
            Mark All Read ({stats.unread})
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#131720] border border-white/10 p-4">
          <div className="text-[11px] font-semibold text-slate-400">New Signups</div>
          <div className="text-2xl font-extrabold text-emerald-400 tabular-nums mt-1">
            {stats.completed}
          </div>
        </div>
        <div className="rounded-xl bg-[#131720] border border-white/10 p-4">
          <div className="text-[11px] font-semibold text-slate-400">Stopped Early</div>
          <div className="text-2xl font-extrabold text-rose-400 tabular-nums mt-1">
            {stats.abandoned}
          </div>
        </div>
        <div className="rounded-xl bg-[#131720] border border-white/10 p-4">
          <div className="text-[11px] font-semibold text-slate-400">Unread Alerts</div>
          <div className="text-2xl font-extrabold text-orange-400 tabular-nums mt-1">
            {stats.unread}
          </div>
        </div>
        <div className="rounded-xl bg-[#131720] border border-white/10 p-4">
          <div className="text-[11px] font-semibold text-slate-400">Completion Rate</div>
          <div className="text-2xl font-extrabold text-white tabular-nums mt-1">
            {stats.rate}%
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-1 bg-[#0B0D10] border border-white/10 rounded-xl p-1 w-fit">
        {([
          ['all', `All (${stats.total})`],
          ['unread', `Unread (${stats.unread})`],
          ['completed', `New Signups (${stats.completed})`],
          ['abandoned', `Stopped (${stats.abandoned})`],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              filter === key
                ? 'bg-orange-500 text-slate-950'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Events List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#131720] border border-white/10 p-10 text-center space-y-2">
          <UserPlus className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-slate-300">No signup alerts in this view yet.</p>
          <p className="text-xs text-slate-500">
            Completed registrations and abandoned signup attempts appear here and in your top-right notification bell automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((ev) => {
            const isCompleted = ev.status === 'completed';
            const via =
              ev.method === 'google'
                ? 'Google'
                : ev.method === 'email'
                  ? 'Email'
                  : 'Form';
            const isBusy = busyId === ev.id;
            return (
              <div
                key={ev.id}
                className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  !ev.isReadByAdmin
                    ? isCompleted
                      ? 'bg-emerald-500/10 border-emerald-500/35'
                      : 'bg-rose-500/10 border-rose-500/35'
                    : 'bg-[#131720] border-white/10'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isCompleted
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {isCompleted ? (
                      <UserPlus className="w-4 h-4" />
                    ) : (
                      <UserX className="w-4 h-4" />
                    )}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-white truncate">
                        {isCompleted
                          ? `New signup: ${ev.displayName || 'New Member'}`
                          : `Stopped signup: ${ev.displayName || 'Unnamed visitor'}`}
                      </span>
                      {!ev.isReadByAdmin && (
                        <span className="px-1.5 py-0.5 rounded bg-orange-500 text-slate-950 text-[10px] font-extrabold uppercase">
                          New
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200 text-[10px] font-bold uppercase">
                        {via}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-white/5 text-slate-300 text-[10px] font-semibold">
                        {ev.accountType}
                        {ev.hasCertification ? ' · Certified' : ''}
                      </span>
                    </div>

                    <div className="text-xs text-slate-300">
                      {isCompleted ? (
                        <span>Account created successfully.</span>
                      ) : (
                        <span>
                          Reached{' '}
                          <span className="font-semibold text-white">
                            {formatSignupStepLabel(ev.stepReached)}
                          </span>
                          {' · '}
                          <span className="text-rose-200">
                            {ev.stopReason || 'Closed before finishing'}
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatWhen(ev.createdAt)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isCompleted && ev.userId && (
                    <button
                      type="button"
                      onClick={() => onInspectUser(ev.userId)}
                      className="px-3 py-1.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-sky-400" />
                      Dossier
                    </button>
                  )}
                  {!ev.isReadByAdmin && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onMarkRead(ev)}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
                    >
                      Mark Read
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onDelete(ev)}
                    aria-label="Delete signup alert"
                    className="p-2 rounded-lg text-slate-500 hover:text-red-300 hover:bg-red-500/10 disabled:opacity-40 cursor-pointer"
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

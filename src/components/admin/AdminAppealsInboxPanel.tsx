import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Inbox,
  Loader2,
  MessageSquareReply,
  ShieldCheck,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type {
  AppealType,
  MemberAppeal,
  ModerationTemplate,
  UserPublicProfile,
} from '../../types/repair';

interface AdminAppealsInboxPanelProps {
  appeals: MemberAppeal[];
  users: UserPublicProfile[];
  templates: ModerationTemplate[];
  isAdmin: boolean;
  busyId: string | null;
  onReview: (params: {
    appeal: MemberAppeal;
    status: 'approved' | 'dismissed';
    adminReply: string;
    reinstateUser: boolean;
  }) => Promise<void>;
  onDelete: (appeal: MemberAppeal) => Promise<void>;
  onInspectUser: (uid: string) => void;
}

const APPEAL_TYPE_META: Record<AppealType, { label: string; style: string }> = {
  suspension: {
    label: 'Suspension Appeal',
    style: 'bg-red-500/15 border-red-500/35 text-red-200',
  },
  mute: {
    label: 'Shadow-Mute Appeal',
    style: 'bg-amber-500/15 border-amber-500/35 text-amber-200',
  },
  rejected_post: {
    label: 'Rejected Post Appeal',
    style: 'bg-sky-500/15 border-sky-500/35 text-sky-200',
  },
  general: {
    label: 'Help Request',
    style: 'bg-purple-500/15 border-purple-500/35 text-purple-200',
  },
};

function formatDate(iso: string): string {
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

export function AdminAppealsInboxPanel({
  appeals,
  users,
  templates,
  isAdmin,
  busyId,
  onReview,
  onDelete,
  onInspectUser,
}: AdminAppealsInboxPanelProps) {
  const [filter, setFilter] = useState<'open' | 'approved' | 'dismissed' | 'all'>('open');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const userMap = useMemo(() => new Map(users.map((u) => [u.uid, u])), [users]);

  const counts = useMemo(() => {
    let open = 0;
    let approved = 0;
    let dismissed = 0;
    for (const a of appeals) {
      if (a.status === 'open') open += 1;
      else if (a.status === 'approved') approved += 1;
      else dismissed += 1;
    }
    return { open, approved, dismissed, all: appeals.length };
  }, [appeals]);

  const filtered = useMemo(() => {
    if (filter === 'all') return appeals;
    return appeals.filter((a) => a.status === filter);
  }, [appeals, filter]);

  const getDraft = (a: MemberAppeal) => replyDrafts[a.id] ?? a.adminReply ?? '';

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Inbox className="w-5 h-5 text-orange-400" />
            Member Appeals &amp; Help Inbox
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Review suspension/mute appeals and rejected-post requests. Reply with saved templates or reinstate members in one click.
          </p>
        </div>
        <div className="flex items-center gap-1 bg-[#0B0D10] border border-white/10 rounded-xl p-1 self-start">
          {([
            ['open', `Open (${counts.open})`],
            ['approved', `Approved (${counts.approved})`],
            ['dismissed', `Dismissed (${counts.dismissed})`],
            ['all', `All (${counts.all})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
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

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#131720] border border-white/10 p-10 text-center space-y-2">
          <Inbox className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-slate-300">No appeals in this view.</p>
          <p className="text-xs text-slate-500">
            Suspended, muted, or restricted members can submit appeals directly from their profile page.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((appeal) => {
            const meta = APPEAL_TYPE_META[appeal.appealType];
            const member = userMap.get(appeal.userId);
            const isExpanded = selectedId === appeal.id || appeal.status === 'open';
            const canReinstate =
              appeal.appealType === 'suspension' ||
              appeal.appealType === 'mute' ||
              Boolean(member?.isSuspended || member?.isMuted);
            const draft = getDraft(appeal);
            const isBusy = busyId === appeal.id;

            return (
              <div
                key={appeal.id}
                className="rounded-2xl bg-[#131720] border border-white/10 p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${meta.style}`}
                      >
                        {meta.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${
                          appeal.status === 'open'
                            ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                            : appeal.status === 'approved'
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                              : 'bg-slate-500/15 border-slate-500/35 text-slate-300'
                        }`}
                      >
                        {appeal.status}
                      </span>
                      {member?.isSuspended && (
                        <span className="text-[10px] font-bold text-red-300 uppercase">
                          Currently Suspended
                        </span>
                      )}
                      {member?.isMuted && (
                        <span className="text-[10px] font-bold text-amber-300 uppercase">
                          Currently Muted
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <button
                        type="button"
                        onClick={() => onInspectUser(appeal.userId)}
                        className="font-extrabold text-white hover:text-orange-400 transition-colors cursor-pointer"
                      >
                        {appeal.username}
                      </button>
                      <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDate(appeal.createdAt)}
                      </span>
                      {appeal.referenceId && (
                        <span className="text-[11px] font-mono text-slate-400 bg-black/30 px-1.5 py-0.5 rounded">
                          Ref: {appeal.referenceId}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {appeal.status !== 'open' && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedId((prev) => (prev === appeal.id ? null : appeal.id))
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-semibold text-slate-200 cursor-pointer"
                      >
                        {isExpanded ? 'Hide Reply' : 'View Details'}
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onDelete(appeal)}
                        aria-label="Delete appeal"
                        className="p-2 rounded-lg text-slate-500 hover:text-red-300 hover:bg-red-500/10 disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-3.5 text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {appeal.message}
                </div>

                {appeal.status !== 'open' && appeal.adminReply && (
                  <div className="rounded-xl bg-blue-500/10 border border-blue-500/25 p-3.5 space-y-1">
                    <div className="text-[11px] font-bold text-blue-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Staff reply by {appeal.reviewedByName || 'Staff'} · {formatDate(appeal.updatedAt)}
                    </div>
                    <p className="text-xs text-slate-200 whitespace-pre-wrap">{appeal.adminReply}</p>
                  </div>
                )}

                {isExpanded && appeal.status === 'open' && (
                  <div className="pt-2 border-t border-white/10 space-y-3">
                    {templates.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                          <MessageSquareReply className="w-3.5 h-3.5 text-orange-400" />
                          Quick-fill from saved templates
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {templates.slice(0, 8).map((tpl) => (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [appeal.id]: tpl.body,
                                }))
                              }
                              className="px-2.5 py-1 rounded-lg bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-[11px] font-semibold text-slate-200 cursor-pointer"
                            >
                              {tpl.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <textarea
                      rows={3}
                      maxLength={600}
                      value={draft}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [appeal.id]: e.target.value,
                        }))
                      }
                      placeholder="Write a reply that will be sent to the member's inbox and shown on their profile..."
                      className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      {canReinstate && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            onReview({
                              appeal,
                              status: 'approved',
                              adminReply: draft.trim(),
                              reinstateUser: true,
                            })
                          }
                          className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <UserCheck className="w-3.5 h-3.5" />
                          )}
                          Approve &amp; Reinstate Member
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          onReview({
                            appeal,
                            status: 'approved',
                            adminReply: draft.trim(),
                            reinstateUser: false,
                          })
                        }
                        className="min-h-[38px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Send Reply &amp; Approve
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          onReview({
                            appeal,
                            status: 'dismissed',
                            adminReply: draft.trim(),
                            reinstateUser: false,
                          })
                        }
                        className="min-h-[38px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-red-500/20 border border-white/10 hover:border-red-500/35 disabled:opacity-50 text-slate-200 hover:text-red-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Send Reply &amp; Dismiss
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

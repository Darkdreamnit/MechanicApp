import React, { useMemo, useState } from 'react';
import {
  Ban,
  BookOpen,
  DollarSign,
  ExternalLink,
  Flag,
  HelpCircle,
  History,
  Megaphone,
  MessageSquare,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AuditLogEntry,
  ContentReport,
  GuideComment,
  HelpAnswer,
  HelpQuestion,
  RepairGuide,
  UserPrivateInfo,
  UserPublicProfile,
  WalletSaving,
} from '../../types/repair';

type DossierTab = 'guides' | 'comments' | 'qa' | 'reports' | 'savings' | 'audit';

interface AdminUserDossierDrawerProps {
  user: UserPublicProfile | null;
  privateInfo?: UserPrivateInfo;
  roleLabel: 'Admin' | 'Moderator' | 'Member';
  guides: RepairGuide[];
  comments: GuideComment[];
  helpQuestions: HelpQuestion[];
  helpAnswers: HelpAnswer[];
  reports: ContentReport[];
  walletSavings: WalletSaving[];
  auditLogs: AuditLogEntry[];
  onClose: () => void;
  onOpenGuide: (guide: RepairGuide) => void;
  onToggleVerify: (user: UserPublicProfile) => Promise<void>;
  onToggleMute: (user: UserPublicProfile) => Promise<void>;
  onRequestSuspend: (user: UserPublicProfile) => void;
  onRestoreUser: (user: UserPublicProfile) => Promise<void>;
  onOpenBroadcastForUser: () => void;
}

export function AdminUserDossierDrawer({
  user,
  privateInfo,
  roleLabel,
  guides,
  comments,
  helpQuestions,
  helpAnswers,
  reports,
  walletSavings,
  auditLogs,
  onClose,
  onOpenGuide,
  onToggleVerify,
  onToggleMute,
  onRequestSuspend,
  onRestoreUser,
  onOpenBroadcastForUser,
}: AdminUserDossierDrawerProps) {
  const [tab, setTab] = useState<DossierTab>('guides');

  const userGuides = useMemo(
    () => (user ? guides.filter((g) => g.authorId === user.uid) : []),
    [user, guides],
  );
  const userGuideIds = useMemo(() => new Set(userGuides.map((g) => g.id)), [userGuides]);

  const userComments = useMemo(
    () => (user ? comments.filter((c) => c.authorId === user.uid) : []),
    [user, comments],
  );
  const userCommentIds = useMemo(() => new Set(userComments.map((c) => c.id)), [userComments]);

  const userQuestions = useMemo(
    () => (user ? helpQuestions.filter((q) => q.authorId === user.uid) : []),
    [user, helpQuestions],
  );
  const userAnswers = useMemo(
    () => (user ? helpAnswers.filter((a) => a.authorId === user.uid) : []),
    [user, helpAnswers],
  );

  const reportsFiled = useMemo(
    () => (user ? reports.filter((r) => r.reporterId === user.uid) : []),
    [user, reports],
  );
  const reportsAgainst = useMemo(
    () =>
      user
        ? reports.filter(
            (r) =>
              (r.targetType === 'guide' && userGuideIds.has(r.targetId)) ||
              (r.targetType === 'comment' && userCommentIds.has(r.targetId)),
          )
        : [],
    [user, reports, userGuideIds, userCommentIds],
  );

  const userSavings = useMemo(
    () => (user ? walletSavings.filter((s) => s.userId === user.uid) : []),
    [user, walletSavings],
  );
  const totalSavingsDollars = useMemo(
    () => userSavings.reduce((sum, s) => sum + Number(s.amountSaved || 0), 0),
    [userSavings],
  );

  const userAudit = useMemo(
    () =>
      user
        ? auditLogs.filter((l) => l.targetId === user.uid || l.actorId === user.uid)
        : [],
    [user, auditLogs],
  );

  if (!user) return null;

  const isRoleAdmin = roleLabel === 'Admin';
  const email = privateInfo?.email || '—';

  const tabs: Array<{ id: DossierTab; label: string; count: number; Icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'guides', label: 'Guides', count: userGuides.length, Icon: BookOpen },
    { id: 'comments', label: 'Comments', count: userComments.length, Icon: MessageSquare },
    { id: 'qa', label: 'Q&A', count: userQuestions.length + userAnswers.length, Icon: HelpCircle },
    { id: 'reports', label: 'Reports', count: reportsFiled.length + reportsAgainst.length, Icon: Flag },
    { id: 'savings', label: 'Savings', count: userSavings.length, Icon: DollarSign },
    { id: 'audit', label: 'Audit', count: userAudit.length, Icon: History },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Member dossier for ${user.username}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl h-full bg-[#0F131B] border-l border-white/15 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="p-5 border-b border-white/10 space-y-4 shrink-0 bg-[#131720]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-[#1D2432] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center text-base font-extrabold text-orange-400">
                {user.photoUrl ? (
                  <img
                    src={user.photoUrl}
                    alt={user.username}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  user.username.slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-extrabold text-white truncate">{user.username}</h2>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                      roleLabel === 'Admin'
                        ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                        : roleLabel === 'Moderator'
                          ? 'bg-blue-500/15 border-blue-500/30 text-blue-300'
                          : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    {roleLabel}
                  </span>
                  {user.isVerifiedMechanic && (
                    <span className="text-[10px] font-bold text-sky-300 flex items-center gap-0.5">
                      <ShieldCheck className="w-3 h-3" /> Verified
                    </span>
                  )}
                </div>
                <div className="text-xs font-mono text-slate-400 truncate mt-0.5">
                  {email}
                  {privateInfo?.emailVerified ? ' · verified' : ''}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Joined {user.joinedAt ? new Date(user.joinedAt).toLocaleDateString() : '—'} ·{' '}
                  {user.accountType} · Rep{' '}
                  <span className="text-orange-400 font-bold">{user.reputationScore}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer shrink-0"
              aria-label="Close member dossier"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Status banners */}
          {(user.isSuspended || user.isMuted) && (
            <div className="flex flex-wrap gap-2 text-[11px]">
              {user.isSuspended && (
                <div className="px-2.5 py-1.5 rounded-lg bg-red-500/15 border border-red-500/35 text-red-200">
                  <strong>Suspended</strong>
                  {user.suspendedUntil
                    ? ` until ${new Date(user.suspendedUntil).toLocaleDateString()}`
                    : ' (indefinite)'}
                  {user.suspensionReason ? ` — ${user.suspensionReason}` : ''}
                </div>
              )}
              {user.isMuted && (
                <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-200 font-semibold">
                  Shadow-muted (comments/posts restricted)
                </div>
              )}
            </div>
          )}

          {/* Quick Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onToggleVerify(user)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                user.isVerifiedMechanic
                  ? 'bg-blue-600/20 border-blue-500/40 text-blue-200'
                  : 'bg-[#0B0D10] border-white/10 text-slate-200 hover:border-white/25'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {user.isVerifiedMechanic ? 'Remove Verified' : 'Verify Mechanic'}
            </button>
            {!isRoleAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => onToggleMute(user)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    user.isMuted
                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-200'
                      : 'bg-[#0B0D10] border-white/10 text-slate-200 hover:border-white/25'
                  }`}
                >
                  {user.isMuted ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  {user.isMuted ? 'Unmute' : 'Shadow-Mute'}
                </button>
                {user.isSuspended ? (
                  <button
                    type="button"
                    onClick={() => onRestoreUser(user)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 text-xs font-bold cursor-pointer"
                  >
                    Restore Account
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRequestSuspend(user)}
                    className="px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-500/35 text-red-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    Suspend
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              onClick={onOpenBroadcastForUser}
              className="px-3 py-1.5 rounded-lg bg-[#0B0D10] border border-white/10 hover:border-orange-500/40 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Megaphone className="w-3.5 h-3.5 text-orange-400" />
              Send Notice
            </button>
          </div>

          {user.bio && <p className="text-xs text-slate-300 leading-relaxed">{user.bio}</p>}
          {user.certification && (
            <div className="text-[11px] text-sky-300 font-medium">Certs: {user.certification}</div>
          )}

          {/* Drawer Tabs */}
          <div className="flex gap-1 overflow-x-auto pt-1">
            {tabs.map(({ id, label, count, Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-orange-500 text-slate-950'
                      : 'bg-[#0B0D10] text-slate-400 hover:text-white border border-white/5'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {tab === 'guides' &&
            (userGuides.length === 0 ? (
              <div className="text-xs text-slate-400 py-8 text-center">No guides authored yet.</div>
            ) : (
              userGuides.map((g) => (
                <div
                  key={g.id}
                  className="p-3.5 rounded-xl bg-[#131720] border border-white/10 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{g.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {g.vehicleLabel} · {g.helpfulCount} helpful · {g.commentCount} comments
                      {g.isVerifiedGuide ? ' · Verified Fix' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenGuide(g)}
                    className="px-2.5 py-1 rounded bg-[#1D2432] text-slate-200 hover:text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" /> Open
                  </button>
                </div>
              ))
            ))}

          {tab === 'comments' &&
            (userComments.length === 0 ? (
              <div className="text-xs text-slate-400 py-8 text-center">No comments posted.</div>
            ) : (
              userComments.map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 rounded-xl bg-[#131720] border border-white/10 space-y-1"
                >
                  <div className="text-xs text-slate-200 leading-relaxed">{c.body}</div>
                  <div className="text-[10px] text-slate-500">
                    {c.createdAt ? new Date(c.createdAt).toLocaleString() : '—'} · Guide ID:{' '}
                    <span className="font-mono">{c.guideId}</span>
                  </div>
                </div>
              ))
            ))}

          {tab === 'qa' && (
            <div className="space-y-4">
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Questions Asked ({userQuestions.length})
                </h4>
                {userQuestions.length === 0 ? (
                  <div className="text-xs text-slate-500">None.</div>
                ) : (
                  <div className="space-y-2">
                    {userQuestions.map((q) => (
                      <div key={q.id} className="p-3 rounded-lg bg-[#131720] border border-white/10">
                        <div className="text-xs font-bold text-white">{q.title}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {q.vehicleLabel} · {q.status} · {q.answerCount} answers
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Answers Posted ({userAnswers.length})
                </h4>
                {userAnswers.length === 0 ? (
                  <div className="text-xs text-slate-500">None.</div>
                ) : (
                  <div className="space-y-2">
                    {userAnswers.map((a) => (
                      <div key={a.id} className="p-3 rounded-lg bg-[#131720] border border-white/10">
                        <div className="text-xs text-slate-200 line-clamp-3">{a.body}</div>
                        <div className="text-[10px] text-slate-500 mt-1">
                          {a.isAccepted ? 'Accepted Solution · ' : ''}
                          {a.createdAt ? new Date(a.createdAt).toLocaleDateString() : '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'reports' && (
            <div className="space-y-4">
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-red-300 mb-2">
                  Reports Against Member&rsquo;s Content ({reportsAgainst.length})
                </h4>
                {reportsAgainst.length === 0 ? (
                  <div className="text-xs text-slate-500">Clean record — none filed against them.</div>
                ) : (
                  <div className="space-y-2">
                    {reportsAgainst.map((r) => (
                      <div key={r.id} className="p-3 rounded-lg bg-red-500/10 border border-red-500/25">
                        <div className="text-xs font-bold text-red-200">
                          {r.reason} · <span className="uppercase text-[10px]">{r.status}</span>
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5">{r.targetTitle}</div>
                        {r.details && (
                          <div className="text-[11px] text-slate-400 mt-0.5">{r.details}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Reports Filed by Member ({reportsFiled.length})
                </h4>
                {reportsFiled.length === 0 ? (
                  <div className="text-xs text-slate-500">None filed.</div>
                ) : (
                  <div className="space-y-2">
                    {reportsFiled.map((r) => (
                      <div key={r.id} className="p-3 rounded-lg bg-[#131720] border border-white/10">
                        <div className="text-xs font-bold text-white">
                          {r.reason} · <span className="text-slate-400">{r.status}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{r.targetTitle}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'savings' && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-[#131720] border border-white/10 text-xs flex items-center justify-between">
                <span className="text-slate-400">Total Claimed DIY Savings</span>
                <span className="text-base font-extrabold text-emerald-300 tabular-nums">
                  ${totalSavingsDollars.toLocaleString()}
                </span>
              </div>
              {userSavings.length === 0 ? (
                <div className="text-xs text-slate-500 text-center py-4">No savings claimed.</div>
              ) : (
                userSavings.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-lg bg-[#131720] border border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{s.guideTitle}</div>
                      <div className="text-[10px] text-slate-500">
                        {s.createdAt ? new Date(s.createdAt).toLocaleDateString() : '—'}
                      </div>
                    </div>
                    <span className="font-bold text-emerald-300 tabular-nums shrink-0">
                      ${s.amountSaved}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'audit' &&
            (userAudit.length === 0 ? (
              <div className="text-xs text-slate-400 py-8 text-center">
                No audit log events linked to this account.
              </div>
            ) : (
              userAudit.map((l) => (
                <div
                  key={l.id}
                  className="p-3 rounded-xl bg-[#131720] border border-white/10 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">{l.action.replace(/_/g, ' ')}</span>
                    <span className="text-[10px] text-slate-500">
                      {l.createdAt ? new Date(l.createdAt).toLocaleString() : '—'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300">
                    By <span className="font-semibold text-white">{l.actorName}</span> ({l.actorRole})
                    {l.details ? ` — ${l.details}` : ''}
                  </div>
                </div>
              ))
            ))}
        </div>
      </aside>
    </div>
  );
}

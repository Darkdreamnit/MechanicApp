import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  BookOpen,
  Car,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Flag,
  MessageSquare,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  deleteGuideComment,
  deleteRepairGuide,
} from '../services/firestoreService';
import {
  adminDeleteProblem,
  adminToggleVerifyGuide,
  adminUpdateProblem,
  adminUpdateVehicle,
  logStaffAction,
  moderatorFetchToolsData,
  moderatorUpdateGuideMeta,
  moderatorUpdateMemberFlags,
  updateReportStatus,
} from '../services/staffFirestoreService';
import {
  type ContentReport,
  ESTIMATED_TIMES,
  type EstimatedTime,
  GUIDE_DIFFICULTIES,
  type GuideComment,
  type GuideDifficulty,
  type Problem,
  PROBLEM_CATEGORIES,
  PROBLEM_SEVERITIES,
  type ProblemCategory,
  type ProblemSeverity,
  type RepairGuide,
  type UserPublicProfile,
  type Vehicle,
} from '../types/repair';

type ModeratorSection =
  | 'overview'
  | 'reports'
  | 'guides'
  | 'problems'
  | 'vehicles'
  | 'comments'
  | 'members';

interface ModeratorDashboardViewProps {
  vehicles: Vehicle[];
  problems: Problem[];
  guides: RepairGuide[];
  onRefreshCatalog: () => Promise<void>;
  onOpenGuide: (guide: RepairGuide) => void;
}

export function ModeratorDashboardView({
  vehicles,
  problems,
  guides,
  onRefreshCatalog,
  onOpenGuide,
}: ModeratorDashboardViewProps) {
  const { firebaseUser, profile, isAdmin, isModerator, moderatorPermissions } = useAuth();
  const canAccess = isModerator || isAdmin;
  const perms = isAdmin
    ? {
        editVerifyGuides: true,
        deleteGuides: true,
        deleteComments: true,
        editProblems: true,
        manageUsers: true,
        resolveReports: true,
      }
    : moderatorPermissions;

  const recordModAudit = useCallback(
    async (
      action: string,
      targetType: string,
      targetId: string,
      targetLabel?: string,
      details?: string,
    ) => {
      if (!firebaseUser) return;
      await logStaffAction({
        actorId: firebaseUser.uid,
        actorName: profile?.username || (isAdmin ? 'Admin' : 'Moderator'),
        actorRole: isAdmin ? 'admin' : 'moderator',
        action,
        targetType,
        targetId,
        targetLabel,
        details,
      });
    },
    [firebaseUser, profile?.username, isAdmin],
  );

  const [section, setSection] = useState<ModeratorSection>('overview');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [users, setUsers] = useState<UserPublicProfile[]>([]);
  const [comments, setComments] = useState<GuideComment[]>([]);
  const [reports, setReports] = useState<ContentReport[]>([]);
  const [reportFilter, setReportFilter] = useState<'open' | 'closed' | 'all'>('open');
  const [counts, setCounts] = useState({ vehicles: 0, problems: 0, guides: 0, comments: 0 });

  // Filters
  const [guideSearch, setGuideSearch] = useState('');
  const [problemCatFilter, setProblemCatFilter] = useState<'All' | ProblemCategory>('All');
  const [vehicleSearch, setVehicleSearch] = useState('');
  const [commentSearch, setCommentSearch] = useState('');
  const [memberSearch, setMemberSearch] = useState('');

  // Inline editors
  const [editingGuide, setEditingGuide] = useState<RepairGuide | null>(null);
  const [editingProblem, setEditingProblem] = useState<Problem | null>(null);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);

  const loadModeratorData = useCallback(async () => {
    if (!canAccess) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await moderatorFetchToolsData();
      setUsers(data.users);
      setComments(data.comments);
      setReports(data.reports);
      setCounts(data.counts);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load moderation queue.');
    } finally {
      setLoading(false);
    }
  }, [canAccess]);

  useEffect(() => {
    loadModeratorData();
  }, [loadModeratorData]);

  const filteredGuides = useMemo(() => {
    const q = guideSearch.trim().toLowerCase();
    if (!q) return guides;
    return guides.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.vehicleLabel.toLowerCase().includes(q) ||
        g.authorName.toLowerCase().includes(q) ||
        g.problemTitle.toLowerCase().includes(q),
    );
  }, [guides, guideSearch]);

  const filteredProblems = useMemo(() => {
    if (problemCatFilter === 'All') return problems;
    return problems.filter((p) => p.category === problemCatFilter);
  }, [problems, problemCatFilter]);

  const filteredVehicles = useMemo(() => {
    const q = vehicleSearch.trim().toLowerCase();
    if (!q) return vehicles;
    return vehicles.filter((v) =>
      `${v.year} ${v.make} ${v.model} ${v.engine} ${v.trim}`.toLowerCase().includes(q),
    );
  }, [vehicles, vehicleSearch]);

  const filteredComments = useMemo(() => {
    const q = commentSearch.trim().toLowerCase();
    if (!q) return comments;
    return comments.filter(
      (c) =>
        c.body.toLowerCase().includes(q) || c.authorName.toLowerCase().includes(q),
    );
  }, [comments, commentSearch]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) || u.bio.toLowerCase().includes(q),
    );
  }, [users, memberSearch]);

  const filteredReports = useMemo(() => {
    if (reportFilter === 'open') return reports.filter((r) => r.status === 'open');
    if (reportFilter === 'closed') return reports.filter((r) => r.status !== 'open');
    return reports;
  }, [reports, reportFilter]);

  if (!canAccess || !firebaseUser) {
    return (
      <div className="max-w-lg mx-auto py-16">
        <div className="bg-[#131720] border border-red-500/30 rounded-2xl p-8 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="text-xl font-bold text-white">Moderator Access Required</h1>
          <p className="text-sm text-slate-400">
            This workspace is available only to active WrenchItGuide moderators and administrators.
          </p>
        </div>
      </div>
    );
  }

  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  const navTabs: Array<{
    id: ModeratorSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: 'Overview', icon: Shield },
    {
      id: 'reports',
      label: openReportsCount > 0 ? `Reports Queue (${openReportsCount})` : 'Reports Queue',
      icon: Flag,
    },
    { id: 'guides', label: 'Repair Guides', icon: BookOpen },
    { id: 'problems', label: 'Problems', icon: Wrench },
    { id: 'vehicles', label: 'Vehicle Specs', icon: Car },
    { id: 'comments', label: 'Q&A Comments', icon: MessageSquare },
    { id: 'members', label: 'Members', icon: Users },
  ];

  const verifiedGuideCount = guides.filter((g) => g.isVerifiedGuide).length;
  const suspendedCount = users.filter((u) => u.isSuspended).length;

  return (
    <div className="space-y-6 pb-16">
      {/* Moderator Top Header */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Community Moderator Tools</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Verify repair guides, tidy problem reports &amp; vehicle specs, remove spam comments, and verify community mechanics.
          </p>
        </div>

        <button
          type="button"
          onClick={() => Promise.all([loadModeratorData(), onRefreshCatalog()])}
          disabled={loading}
          className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Queue
        </button>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 min-w-0 max-w-full bg-[#131720] border border-white/10 rounded-2xl p-2 flex lg:flex-col gap-1 overflow-x-auto">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-2.5 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-9 min-w-0 space-y-6">
          {/* 1. OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Open Reports', value: openReportsCount },
                  { label: 'Repair Guides', value: Math.max(counts.guides, guides.length) },
                  { label: 'Verified Guides', value: verifiedGuideCount },
                  { label: 'Common Problems', value: Math.max(counts.problems, problems.length) },
                  { label: 'Catalog Vehicles', value: Math.max(counts.vehicles, vehicles.length) },
                  { label: 'Suspended Members', value: suspendedCount },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-[#131720] border border-white/10 rounded-2xl p-4 sm:p-5"
                  >
                    <div className="text-xs text-slate-400">{kpi.label}</div>
                    <div className="text-2xl font-bold text-white tabular-nums mt-1">
                      {kpi.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
                <h2 className="text-base font-semibold text-white">Your Active Permissions</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                  {([
                    ['editVerifyGuides', 'Edit & verify guides'],
                    ['deleteGuides', 'Delete repair guides'],
                    ['deleteComments', 'Delete guide comments'],
                    ['editProblems', 'Edit / delete problems'],
                    ['manageUsers', 'Verify / suspend members'],
                    ['resolveReports', 'Resolve / dismiss reports'],
                  ] as const).map(([key, label]) => {
                    const allowed = perms[key];
                    return (
                      <div
                        key={key}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          allowed
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                            : 'bg-[#0B0D10] border-white/10 text-slate-500'
                        }`}
                      >
                        <span className="font-medium">{label}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wider">
                          {allowed ? 'Allowed' : 'Locked'}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-400">
                  Admin-only controls (role changes, private emails, vehicle deletion, site settings, and broadcasts) are always reserved for administrators.
                </p>
              </div>
            </div>
          )}

          {/* 1B. REPORTS QUEUE */}
          {section === 'reports' && (
            <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Flagged Content Queue ({filteredReports.length})
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Inspect flagged repair guides and Q&amp;A comments, dismiss false alarms, or remove unsafe posts.
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {(['open', 'closed', 'all'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setReportFilter(mode)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-medium capitalize transition-colors ${
                        reportFilter === mode
                          ? 'bg-blue-600 text-white'
                          : 'bg-[#0B0D10] border border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-white/10">
                {filteredReports.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    {reportFilter === 'open'
                      ? 'No open user reports in the queue.'
                      : 'No matching reports found.'}
                  </div>
                ) : (
                  filteredReports.map((r) => {
                    const targetGuide = guides.find((g) => g.id === r.guideId);
                    const targetComment =
                      r.targetType === 'comment'
                        ? comments.find((c) => c.id === r.targetId)
                        : undefined;
                    const reviewerLabel = profile?.username || 'Moderator';

                    return (
                      <div key={r.id} className="p-4 sm:p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2 text-slate-400">
                            <span
                              className={`font-semibold ${
                                r.status === 'open'
                                  ? 'text-[#F97316]'
                                  : r.status === 'resolved'
                                    ? 'text-emerald-400'
                                    : 'text-slate-400'
                              }`}
                            >
                              {r.status === 'open'
                                ? 'Open'
                                : r.status === 'resolved'
                                  ? 'Resolved'
                                  : 'Dismissed'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-blue-400 font-medium">
                              {r.targetType === 'guide' ? 'Repair Guide' : 'Q&A Comment'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-200 font-medium">{r.reason}</span>
                            <span aria-hidden="true">·</span>
                            <span>Reported by {r.reporterName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {new Date(r.createdAt).toLocaleDateString()}
                            </span>
                          </div>

                          {r.reviewedByName && r.status !== 'open' && (
                            <span className="text-[11px] text-slate-500">
                              Reviewed by {r.reviewedByName}
                            </span>
                          )}
                        </div>

                        <div className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1">
                          <div className="text-sm font-semibold text-white">{r.targetTitle}</div>
                          {r.details && (
                            <p className="text-xs text-slate-300 leading-relaxed">{r.details}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {targetGuide && (
                            <button
                              type="button"
                              onClick={() => onOpenGuide(targetGuide)}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Open Guide
                            </button>
                          )}

                          {r.status === 'open' && perms.resolveReports && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  setErrorMsg(null);
                                  setStatusMsg(null);
                                  try {
                                    await updateReportStatus(
                                      r.id,
                                      'resolved',
                                      firebaseUser.uid,
                                      reviewerLabel,
                                    );
                                    await recordModAudit('report_resolve', 'report', r.id, r.targetTitle, r.reason);
                                    setStatusMsg('Report marked resolved.');
                                    await loadModeratorData();
                                  } catch (err) {
                                    setErrorMsg(
                                      err instanceof Error
                                        ? err.message
                                        : 'Unable to resolve report.',
                                    );
                                  }
                                }}
                                className="min-h-[36px] px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs font-medium text-emerald-300"
                              >
                                Mark Resolved
                              </button>

                              <button
                                type="button"
                                onClick={async () => {
                                  setErrorMsg(null);
                                  setStatusMsg(null);
                                  try {
                                    await updateReportStatus(
                                      r.id,
                                      'dismissed',
                                      firebaseUser.uid,
                                      reviewerLabel,
                                    );
                                    await recordModAudit('report_dismiss', 'report', r.id, r.targetTitle, r.reason);
                                    setStatusMsg('Report dismissed.');
                                    await loadModeratorData();
                                  } catch (err) {
                                    setErrorMsg(
                                      err instanceof Error
                                        ? err.message
                                        : 'Unable to dismiss report.',
                                    );
                                  }
                                }}
                                className="min-h-[36px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-slate-300 hover:text-white"
                              >
                                Dismiss
                              </button>

                              {((r.targetType === 'guide' && Boolean(targetGuide) && perms.deleteGuides) ||
                                (r.targetType === 'comment' && Boolean(targetComment) && perms.deleteComments)) && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setErrorMsg(null);
                                    setStatusMsg(null);
                                    try {
                                      let queuedForCleanup = 0;
                                      if (r.targetType === 'guide' && targetGuide) {
                                        const delRes = await deleteRepairGuide(targetGuide, {
                                          deletedByUid: firebaseUser.uid,
                                          deletedByName: reviewerLabel,
                                          queueOnFailure: true,
                                        });
                                        queuedForCleanup = delRes.queuedForCleanup;
                                        await recordModAudit('guide_delete', 'guide', targetGuide.id, targetGuide.title, `Via report: ${r.reason}`);
                                      } else if (r.targetType === 'comment' && targetComment) {
                                        await deleteGuideComment(targetComment);
                                        await recordModAudit('comment_delete', 'comment', targetComment.id, targetComment.authorName, `Via report: ${r.reason}`);
                                      }
                                      await updateReportStatus(
                                        r.id,
                                        'resolved',
                                        firebaseUser.uid,
                                        reviewerLabel,
                                      );
                                      setStatusMsg(
                                        queuedForCleanup > 0
                                          ? `Flagged content deleted and report resolved. ${queuedForCleanup} file${queuedForCleanup === 1 ? '' : 's'} queued for admin storage cleanup.`
                                          : 'Flagged content deleted and report resolved.',
                                      );
                                      await Promise.all([onRefreshCatalog(), loadModeratorData()]);
                                    } catch (err) {
                                      setErrorMsg(
                                        err instanceof Error
                                          ? err.message
                                          : 'Unable to remove flagged content.',
                                      );
                                    }
                                  }}
                                  className="min-h-[36px] px-3 rounded-lg bg-red-500/15 border border-red-500/30 text-xs font-medium text-red-300"
                                >
                                  Delete Content &amp; Resolve
                                </button>
                              )}
                            </>
                          )}
                          {r.status === 'open' && !perms.resolveReports && (
                            <span className="text-[11px] text-slate-500">
                              Resolving reports is restricted for your account.
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* 2. REPAIR GUIDES */}
          {section === 'guides' && (
            <div className="space-y-4">
              {editingGuide && (
                <div className="bg-[#131720] border border-blue-500/40 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-white">
                    Moderate Guide Metadata
                  </h3>
                  <input
                    type="text"
                    value={editingGuide.title}
                    onChange={(e) =>
                      setEditingGuide({ ...editingGuide, title: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                  />
                  <textarea
                    rows={2}
                    value={editingGuide.summary}
                    onChange={(e) =>
                      setEditingGuide({ ...editingGuide, summary: e.target.value })
                    }
                    className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                      value={editingGuide.category}
                      onChange={(e) =>
                        setEditingGuide({
                          ...editingGuide,
                          category: e.target.value as ProblemCategory,
                        })
                      }
                      className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                    >
                      {PROBLEM_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      value={editingGuide.difficulty}
                      onChange={(e) =>
                        setEditingGuide({
                          ...editingGuide,
                          difficulty: e.target.value as GuideDifficulty,
                        })
                      }
                      className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                    >
                      {GUIDE_DIFFICULTIES.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <select
                      value={editingGuide.estimatedTime}
                      onChange={(e) =>
                        setEditingGuide({
                          ...editingGuide,
                          estimatedTime: e.target.value as EstimatedTime,
                        })
                      }
                      className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                    >
                      {ESTIMATED_TIMES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorMsg(null);
                        setStatusMsg(null);
                        try {
                          await moderatorUpdateGuideMeta(editingGuide.id, {
                            title: editingGuide.title,
                            summary: editingGuide.summary,
                            category: editingGuide.category,
                            difficulty: editingGuide.difficulty,
                            estimatedTime: editingGuide.estimatedTime,
                          });
                          await recordModAudit('guide_edit', 'guide', editingGuide.id, editingGuide.title, 'Updated guide metadata');
                          setEditingGuide(null);
                          setStatusMsg('Guide metadata updated.');
                          await onRefreshCatalog();
                        } catch (err) {
                          setErrorMsg(
                            err instanceof Error ? err.message : 'Failed to update guide.',
                          );
                        }
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-blue-600 text-xs font-semibold text-white"
                    >
                      Save Guide Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingGuide(null)}
                      className="min-h-[40px] px-4 rounded-xl bg-[#1D2432] text-xs text-slate-200"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-white">
                    Repair Guides ({filteredGuides.length})
                  </h2>
                  <input
                    type="search"
                    value={guideSearch}
                    onChange={(e) => setGuideSearch(e.target.value)}
                    placeholder="Search title, car, problem, or author..."
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white sm:w-72"
                  />
                </div>

                <div className="divide-y divide-white/10">
                  {filteredGuides.map((g) => (
                    <div
                      key={g.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs text-slate-400">
                          {g.vehicleLabel} · {g.category} · by {g.authorName} ·{' '}
                          <span className="tabular-nums">
                            {g.averageRating.toFixed(1)}★ ({g.helpfulCount} helpful)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenGuide(g)}
                          className="text-sm font-semibold text-white hover:text-[#F97316] text-left"
                        >
                          {g.title}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {perms.editVerifyGuides && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                setErrorMsg(null);
                                try {
                                  await adminToggleVerifyGuide(g.id, !g.isVerifiedGuide);
                                  await recordModAudit(
                                    'guide_verify',
                                    'guide',
                                    g.id,
                                    g.title,
                                    !g.isVerifiedGuide ? 'Marked verified fix' : 'Removed verified fix badge',
                                  );
                                  await onRefreshCatalog();
                                } catch (err) {
                                  setErrorMsg(
                                    err instanceof Error ? err.message : 'Unable to verify guide.',
                                  );
                                }
                              }}
                              className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium ${
                                g.isVerifiedGuide
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                  : 'bg-[#0B0D10] border-white/10 text-slate-300'
                              }`}
                            >
                              {g.isVerifiedGuide ? 'Verified Fix' : 'Mark Verified'}
                            </button>

                            <button
                              type="button"
                              onClick={() => setEditingGuide(g)}
                              className="min-h-[36px] px-3 rounded-lg bg-[#1D2432] text-xs text-white inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                          </>
                        )}

                        {perms.deleteGuides && (
                          <button
                            type="button"
                            onClick={async () => {
                              setErrorMsg(null);
                              setStatusMsg(null);
                              try {
                                const actorName = profile?.username || 'Moderator';
                                const delRes = await deleteRepairGuide(g, {
                                  deletedByUid: firebaseUser.uid,
                                  deletedByName: actorName,
                                  queueOnFailure: true,
                                });
                                await recordModAudit(
                                  'guide_delete',
                                  'guide',
                                  g.id,
                                  g.title,
                                  delRes.queuedForCleanup > 0
                                    ? `${delRes.queuedForCleanup} file(s) queued for cleanup`
                                    : 'Guide removed',
                                );
                                setStatusMsg(
                                  delRes.queuedForCleanup > 0
                                    ? `Removed guide "${g.title}". ${delRes.queuedForCleanup} file${delRes.queuedForCleanup === 1 ? '' : 's'} queued for admin storage cleanup.`
                                    : `Removed guide "${g.title}".`,
                                );
                                await Promise.all([onRefreshCatalog(), loadModeratorData()]);
                              } catch (err) {
                                setErrorMsg(
                                  err instanceof Error ? err.message : 'Unable to delete guide.',
                                );
                              }
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-red-500/10 text-xs text-red-300"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. COMMON PROBLEMS */}
          {section === 'problems' && (
            <div className="space-y-4">
              <div className="bg-[#131720] border border-white/10 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-white">
                  Reported Problems ({filteredProblems.length})
                </h2>
                <select
                  value={problemCatFilter}
                  onChange={(e) => setProblemCatFilter(e.target.value as 'All' | ProblemCategory)}
                  className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                >
                  <option value="All">All Categories</option>
                  {PROBLEM_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {editingProblem && (
                <div className="bg-[#131720] border border-blue-500/40 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-white">Edit Problem Entry</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={editingProblem.category}
                      onChange={(e) =>
                        setEditingProblem({
                          ...editingProblem,
                          category: e.target.value as ProblemCategory,
                        })
                      }
                      className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                    >
                      {PROBLEM_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      value={editingProblem.severity}
                      onChange={(e) =>
                        setEditingProblem({
                          ...editingProblem,
                          severity: e.target.value as ProblemSeverity,
                        })
                      }
                      className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                    >
                      {PROBLEM_SEVERITIES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={editingProblem.title}
                    onChange={(e) =>
                      setEditingProblem({ ...editingProblem, title: e.target.value })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                  />
                  <textarea
                    rows={2}
                    value={editingProblem.symptoms}
                    onChange={(e) =>
                      setEditingProblem({ ...editingProblem, symptoms: e.target.value })
                    }
                    className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorMsg(null);
                        try {
                          await adminUpdateProblem(editingProblem.id, {
                            category: editingProblem.category,
                            title: editingProblem.title,
                            symptoms: editingProblem.symptoms,
                            severity: editingProblem.severity,
                            dtcCodes: editingProblem.dtcCodes,
                          });
                          await recordModAudit('problem_edit', 'problem', editingProblem.id, editingProblem.title);
                          setEditingProblem(null);
                          setStatusMsg('Problem entry updated.');
                          await onRefreshCatalog();
                        } catch (err) {
                          setErrorMsg(
                            err instanceof Error ? err.message : 'Unable to update problem.',
                          );
                        }
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-blue-600 text-xs font-semibold text-white"
                    >
                      Save Problem
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingProblem(null)}
                      className="min-h-[40px] px-4 rounded-xl bg-[#1D2432] text-xs text-slate-200"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-[#131720] border border-white/10 rounded-2xl divide-y divide-white/10 overflow-hidden">
                {filteredProblems.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-blue-400">
                        {p.category} · Severity: {p.severity} · {p.fixCount} fixes
                      </div>
                      <div className="text-sm font-semibold text-white truncate">{p.title}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {perms.editProblems ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditingProblem(p)}
                            className="min-h-[36px] px-3 rounded-lg bg-[#1D2432] text-xs text-white"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              setErrorMsg(null);
                              try {
                                await adminDeleteProblem(p);
                                await recordModAudit('problem_delete', 'problem', p.id, p.title);
                                setStatusMsg(`Deleted problem "${p.title}".`);
                                await Promise.all([onRefreshCatalog(), loadModeratorData()]);
                              } catch (err) {
                                setErrorMsg(
                                  err instanceof Error ? err.message : 'Unable to delete problem.',
                                );
                              }
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-red-500/10 text-xs text-red-300"
                          >
                            Delete
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] text-slate-500">View only</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. VEHICLE SPECS (edit only; deletion reserved for Admins) */}
          {section === 'vehicles' && (
            <div className="space-y-4">
              {editingVehicle && (
                <div className="bg-[#131720] border border-blue-500/40 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-white">Clean Vehicle Specifications</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <input
                      type="number"
                      min={1950}
                      max={2030}
                      value={editingVehicle.year}
                      onChange={(e) =>
                        setEditingVehicle({ ...editingVehicle, year: Number(e.target.value) })
                      }
                      className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={editingVehicle.make}
                      onChange={(e) =>
                        setEditingVehicle({ ...editingVehicle, make: e.target.value })
                      }
                      placeholder="Make"
                      className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={editingVehicle.model}
                      onChange={(e) =>
                        setEditingVehicle({ ...editingVehicle, model: e.target.value })
                      }
                      placeholder="Model"
                      className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={editingVehicle.engine}
                      onChange={(e) =>
                        setEditingVehicle({ ...editingVehicle, engine: e.target.value })
                      }
                      placeholder="Engine"
                      className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={editingVehicle.trim}
                      onChange={(e) =>
                        setEditingVehicle({ ...editingVehicle, trim: e.target.value })
                      }
                      placeholder="Trim"
                      className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={editingVehicle.bodyStyle}
                      onChange={(e) =>
                        setEditingVehicle({ ...editingVehicle, bodyStyle: e.target.value })
                      }
                      placeholder="Body Style"
                      className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorMsg(null);
                        try {
                          await adminUpdateVehicle(editingVehicle.id, {
                            year: editingVehicle.year,
                            make: editingVehicle.make,
                            model: editingVehicle.model,
                            engine: editingVehicle.engine,
                            trim: editingVehicle.trim,
                            bodyStyle: editingVehicle.bodyStyle,
                          });
                          setEditingVehicle(null);
                          setStatusMsg('Vehicle specifications updated.');
                          await onRefreshCatalog();
                        } catch (err) {
                          setErrorMsg(
                            err instanceof Error ? err.message : 'Unable to update vehicle.',
                          );
                        }
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-blue-600 text-xs font-semibold text-white"
                    >
                      Save Vehicle Specs
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingVehicle(null)}
                      className="min-h-[40px] px-4 rounded-xl bg-[#1D2432] text-xs text-slate-200"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      Catalog Vehicles ({filteredVehicles.length})
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Clean typos in year, make, model, engine, or trim. Vehicle deletion requires an Admin.
                    </p>
                  </div>
                  <input
                    type="search"
                    value={vehicleSearch}
                    onChange={(e) => setVehicleSearch(e.target.value)}
                    placeholder="Filter vehicles..."
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white sm:w-60"
                  />
                </div>
                <div className="divide-y divide-white/10">
                  {filteredVehicles.map((v) => (
                    <div
                      key={v.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-semibold text-white">
                          {v.year} {v.make} {v.model}
                        </div>
                        <div className="text-xs text-slate-400">
                          <span className="font-mono text-slate-300">{v.engine || 'Base'}</span> ·{' '}
                          {v.trim || 'Standard'} · {v.bodyStyle} ·{' '}
                          <span className="tabular-nums">
                            {v.problemCount} problems / {v.guideCount} guides
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingVehicle(v)}
                        className="min-h-[36px] px-3.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs text-white shrink-0"
                      >
                        Edit Specs
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. Q&A COMMENTS */}
          {section === 'comments' && (
            <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-white">
                  Q&amp;A Comments Queue ({filteredComments.length})
                </h2>
                <input
                  type="search"
                  value={commentSearch}
                  onChange={(e) => setCommentSearch(e.target.value)}
                  placeholder="Search comments or author..."
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white sm:w-64"
                />
              </div>
              <div className="divide-y divide-white/10">
                {filteredComments.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No matching comments found.
                  </div>
                ) : (
                  filteredComments.map((c) => (
                    <div
                      key={c.id}
                      className="p-4 flex items-start justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="text-xs text-slate-400">
                          <span className="font-semibold text-white">{c.authorName}</span> ·{' '}
                          {c.isQuestion ? 'Question' : 'Tip'} ·{' '}
                          {new Date(c.createdAt).toLocaleDateString()}
                        </div>
                        <p className="text-sm text-slate-200">{c.body}</p>
                      </div>
                      {perms.deleteComments ? (
                        <button
                          type="button"
                          onClick={async () => {
                            setErrorMsg(null);
                            try {
                              await deleteGuideComment(c);
                              await recordModAudit('comment_delete', 'comment', c.id, c.authorName, c.body.slice(0, 120));
                              setStatusMsg('Comment removed.');
                              await Promise.all([loadModeratorData(), onRefreshCatalog()]);
                            } catch (err) {
                              setErrorMsg(
                                err instanceof Error ? err.message : 'Unable to delete comment.',
                              );
                            }
                          }}
                          className="min-h-[36px] px-3 rounded-lg bg-red-500/10 text-xs text-red-300 shrink-0"
                        >
                          Delete
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-500 shrink-0">View only</span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 6. COMMUNITY MEMBERS (verify mechanic & suspend non-staff; no PII, no roles, no delete) */}
          {section === 'members' && (
            <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Community Members ({filteredMembers.length})
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Verify mechanic badges or suspend non-staff members. Role assignments and private emails are hidden from Moderator view.
                  </p>
                </div>
                <input
                  type="search"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Search username or bio..."
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white sm:w-64"
                />
              </div>

              {/* Mobile stacked member cards */}
              <div className="md:hidden divide-y divide-white/10">
                {filteredMembers.map((u) => {
                  const isSelf = u.uid === firebaseUser.uid;
                  return (
                    <div key={`m-${u.uid}`} className="p-4 space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">
                            {u.username}
                            {isSelf && (
                              <span className="text-[11px] text-slate-400 font-normal ml-1.5">
                                (You)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {u.accountType}
                            {u.isVerifiedMechanic ? ' · Verified Mechanic' : ''}
                          </div>
                          {u.certification && (
                            <div className="text-[11px] text-blue-300 mt-0.5 truncate">
                              Certs: {u.certification}
                            </div>
                          )}
                        </div>
                        <span
                          className={`shrink-0 font-medium ${
                            u.isSuspended ? 'text-red-400' : 'text-emerald-400'
                          }`}
                        >
                          {u.isSuspended ? 'Suspended' : 'Active'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 text-[11px] text-slate-400 tabular-nums">
                          <span>
                            Rep <strong className="text-[#F97316]">{u.reputationScore}</strong>
                          </span>
                          <span>·</span>
                          <span>
                            Guides <strong className="text-slate-200">{u.guidesCount}</strong>
                          </span>
                        </div>

                        {isSelf ? (
                          <span className="text-[11px] text-slate-500">Own account</span>
                        ) : !perms.manageUsers ? (
                          <span className="text-[11px] text-slate-500">View only</span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                setErrorMsg(null);
                                setStatusMsg(null);
                                try {
                                  await moderatorUpdateMemberFlags(u.uid, {
                                    isVerifiedMechanic: !u.isVerifiedMechanic,
                                  });
                                  await recordModAudit(
                                    'user_verify',
                                    'user',
                                    u.uid,
                                    u.username,
                                    !u.isVerifiedMechanic ? 'Granted verified badge' : 'Removed verified badge',
                                  );
                                  setStatusMsg(
                                    !u.isVerifiedMechanic
                                      ? `Verified ${u.username} as a mechanic.`
                                      : `Removed Verified Mechanic badge from ${u.username}.`,
                                  );
                                  await loadModeratorData();
                                } catch {
                                  setErrorMsg('Action blocked: moderators cannot alter staff accounts.');
                                }
                              }}
                              className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors ${
                                u.isVerifiedMechanic
                                  ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                                  : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:text-white'
                              }`}
                            >
                              <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />
                              {u.isVerifiedMechanic ? 'Verified' : 'Verify'}
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                setErrorMsg(null);
                                setStatusMsg(null);
                                try {
                                  await moderatorUpdateMemberFlags(u.uid, {
                                    isSuspended: !u.isSuspended,
                                  });
                                  await recordModAudit(
                                    !u.isSuspended ? 'user_suspend' : 'user_restore',
                                    'user',
                                    u.uid,
                                    u.username,
                                  );
                                  setStatusMsg(
                                    !u.isSuspended
                                      ? `Suspended ${u.username}.`
                                      : `Restored ${u.username}.`,
                                  );
                                  await loadModeratorData();
                                } catch {
                                  setErrorMsg('Action blocked: moderators cannot suspend Admin or Moderator accounts.');
                                }
                              }}
                              className="min-h-[36px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-[11px] text-slate-300 hover:text-amber-300 whitespace-nowrap"
                            >
                              <Ban className="w-3.5 h-3.5 inline mr-1" />
                              {u.isSuspended ? 'Restore' : 'Suspend'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] font-semibold text-slate-400">
                      <th className="py-3 px-4">Member</th>
                      <th className="py-3 px-4 text-right">Rep</th>
                      <th className="py-3 px-4 text-right">Guides</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Moderation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 text-xs">
                    {filteredMembers.map((u) => {
                      const isSelf = u.uid === firebaseUser.uid;
                      return (
                        <tr key={u.uid} className="hover:bg-white/[0.02]">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-white">
                              {u.username}
                              {isSelf && (
                                <span className="text-[11px] text-slate-400 font-normal ml-1.5">
                                  (You)
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {u.accountType}
                              {u.isVerifiedMechanic ? ' · Verified Mechanic' : ''}
                            </div>
                            {u.certification && (
                              <div className="text-[11px] text-blue-300 mt-0.5 truncate max-w-[220px]">
                                Certs: {u.certification}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-[#F97316] font-semibold">
                            {u.reputationScore}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-200">
                            {u.guidesCount}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={
                                u.isSuspended ? 'text-red-400 font-medium' : 'text-emerald-400'
                              }
                            >
                              {u.isSuspended ? 'Suspended' : 'Active'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {isSelf ? (
                              <div className="text-right text-[11px] text-slate-500">
                                Own account
                              </div>
                            ) : !perms.manageUsers ? (
                              <div className="text-right text-[11px] text-slate-500">
                                View only
                              </div>
                            ) : (
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setErrorMsg(null);
                                    setStatusMsg(null);
                                    try {
                                      await moderatorUpdateMemberFlags(u.uid, {
                                        isVerifiedMechanic: !u.isVerifiedMechanic,
                                      });
                                      await recordModAudit(
                                        'user_verify',
                                        'user',
                                        u.uid,
                                        u.username,
                                        !u.isVerifiedMechanic ? 'Granted verified badge' : 'Removed verified badge',
                                      );
                                      setStatusMsg(
                                        !u.isVerifiedMechanic
                                          ? `Verified ${u.username} as a mechanic.`
                                          : `Removed Verified Mechanic badge from ${u.username}.`,
                                      );
                                      await loadModeratorData();
                                    } catch (err) {
                                      setErrorMsg(
                                        err instanceof Error
                                          ? 'Action blocked: moderators cannot alter staff accounts.'
                                          : 'Failed to update member.',
                                      );
                                    }
                                  }}
                                  className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors ${
                                    u.isVerifiedMechanic
                                      ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                                      : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:text-white'
                                  }`}
                                >
                                  <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />
                                  {u.isVerifiedMechanic ? 'Verified' : 'Verify'}
                                </button>

                                <button
                                  type="button"
                                  onClick={async () => {
                                    setErrorMsg(null);
                                    setStatusMsg(null);
                                    try {
                                      await moderatorUpdateMemberFlags(u.uid, {
                                        isSuspended: !u.isSuspended,
                                      });
                                      await recordModAudit(
                                        !u.isSuspended ? 'user_suspend' : 'user_restore',
                                        'user',
                                        u.uid,
                                        u.username,
                                      );
                                      setStatusMsg(
                                        !u.isSuspended
                                          ? `Suspended ${u.username}.`
                                          : `Restored ${u.username}.`,
                                      );
                                      await loadModeratorData();
                                    } catch (err) {
                                      setErrorMsg(
                                        err instanceof Error
                                          ? 'Action blocked: moderators cannot suspend Admin or Moderator accounts.'
                                          : 'Failed to update suspension status.',
                                      );
                                    }
                                  }}
                                  className="min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-[11px] text-slate-300 hover:text-amber-300 whitespace-nowrap"
                                >
                                  <Ban className="w-3.5 h-3.5 inline mr-1" />
                                  {u.isSuspended ? 'Restore' : 'Suspend'}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

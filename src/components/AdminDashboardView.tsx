import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  BookOpen,
  Car,
  CheckCircle2,
  Database,
  Edit3,
  ExternalLink,
  Flag,
  MessageSquare,
  RefreshCw,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BOOTSTRAP_ADMIN_EMAIL } from '../lib/firebase';
import {
  adminDeleteProblem,
  adminDeleteUserRecords,
  adminDeleteVehicle,
  adminFetchDashboardData,
  adminRecalculateReputations,
  adminSaveSiteSettings,
  adminSetAdminRole,
  adminSetModeratorRole,
  adminToggleVerifyGuide,
  adminUpdateProblem,
  adminUpdateUser,
  adminUpdateVehicle,
  createVehicle,
  deleteGuideComment,
  deleteRepairGuide,
  seedStarterCatalogIfNeeded,
  updateReportStatus,
} from '../services/firestoreService';
import {
  type AdminRole,
  type ContentReport,
  type GuideComment,
  type ModeratorRole,
  type Problem,
  PROBLEM_CATEGORIES,
  PROBLEM_SEVERITIES,
  type ProblemCategory,
  type ProblemSeverity,
  type RepairGuide,
  type SiteSettings,
  type UserPrivateInfo,
  type UserPublicProfile,
  type Vehicle,
} from '../types/repair';

type AdminSection =
  | 'overview'
  | 'reports'
  | 'users'
  | 'vehicles'
  | 'problems'
  | 'guides'
  | 'comments';

interface AdminDashboardViewProps {
  vehicles: Vehicle[];
  problems: Problem[];
  guides: RepairGuide[];
  siteSettings: SiteSettings | null;
  onRefreshCatalog: () => Promise<void>;
  onRefreshSettings: () => Promise<void>;
  onOpenGuide: (guide: RepairGuide) => void;
  onEditGuide: (guide: RepairGuide) => void;
  onOpenModeratorTools?: () => void;
}

export function AdminDashboardView({
  vehicles,
  problems,
  guides,
  siteSettings,
  onRefreshCatalog,
  onRefreshSettings,
  onOpenGuide,
  onEditGuide,
  onOpenModeratorTools,
}: AdminDashboardViewProps) {
  const { firebaseUser, profile, isAdmin } = useAuth();
  const [section, setSection] = useState<AdminSection>('overview');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [users, setUsers] = useState<UserPublicProfile[]>([]);
  const [privateUsers, setPrivateUsers] = useState<Record<string, UserPrivateInfo>>({});
  const [admins, setAdmins] = useState<Record<string, AdminRole>>({});
  const [moderators, setModerators] = useState<Record<string, ModeratorRole>>({});
  const [comments, setComments] = useState<GuideComment[]>([]);
  const [reports, setReports] = useState<ContentReport[]>([]);
  const [reportFilter, setReportFilter] = useState<'open' | 'closed' | 'all'>('open');
  const [counts, setCounts] = useState({ vehicles: 0, problems: 0, guides: 0, comments: 0 });

  // Search filters
  const [userSearch, setUserSearch] = useState('');
  const [problemCatFilter, setProblemCatFilter] = useState<'All' | ProblemCategory>('All');
  const [guideSearch, setGuideSearch] = useState('');

  // Site settings editor
  const [announcement, setAnnouncement] = useState(siteSettings?.announcement || '');
  const [allowCommunityVehicles, setAllowCommunityVehicles] = useState(
    siteSettings?.allowCommunityVehicles ?? true,
  );
  const [maintenanceNotice, setMaintenanceNotice] = useState(
    siteSettings?.maintenanceNotice ?? false,
  );

  // Add / Edit Vehicle form
  const [newYear, setNewYear] = useState('2022');
  const [newMake, setNewMake] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newEngine, setNewEngine] = useState('');
  const [newTrim, setNewTrim] = useState('');
  const [newBody, setNewBody] = useState('Sedan');
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);

  // Edit Problem inline
  const [editingProblem, setEditingProblem] = useState<Problem | null>(null);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await adminFetchDashboardData();
      setUsers(data.users);
      setPrivateUsers(data.privateUsers);
      setAdmins(data.admins);
      setModerators(data.moderators);
      setComments(data.comments);
      setReports(data.reports);
      setCounts(data.counts);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load admin records.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  useEffect(() => {
    if (siteSettings) {
      setAnnouncement(siteSettings.announcement);
      setAllowCommunityVehicles(siteSettings.allowCommunityVehicles);
      setMaintenanceNotice(siteSettings.maintenanceNotice);
    }
  }, [siteSettings]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const email = privateUsers[u.uid]?.email || '';
      return u.username.toLowerCase().includes(q) || email.toLowerCase().includes(q);
    });
  }, [users, privateUsers, userSearch]);

  const filteredProblems = useMemo(() => {
    if (problemCatFilter === 'All') return problems;
    return problems.filter((p) => p.category === problemCatFilter);
  }, [problems, problemCatFilter]);

  const filteredGuides = useMemo(() => {
    const q = guideSearch.trim().toLowerCase();
    if (!q) return guides;
    return guides.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.vehicleLabel.toLowerCase().includes(q) ||
        g.authorName.toLowerCase().includes(q),
    );
  }, [guides, guideSearch]);

  const filteredReports = useMemo(() => {
    if (reportFilter === 'open') return reports.filter((r) => r.status === 'open');
    if (reportFilter === 'closed') return reports.filter((r) => r.status !== 'open');
    return reports;
  }, [reports, reportFilter]);

  if (!isAdmin || !firebaseUser) {
    return (
      <div className="max-w-lg mx-auto py-16">
        <div className="bg-[#131720] border border-red-500/30 rounded-2xl p-8 text-center space-y-3">
          <Shield className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="text-xl font-bold text-white">Administrator Access Required</h1>
          <p className="text-sm text-slate-400">
            This dashboard is restricted strictly to verified TorqueBay administrators.
          </p>
        </div>
      </div>
    );
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!firebaseUser) return;
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await adminSaveSiteSettings(
        { announcement, allowCommunityVehicles, maintenanceNotice },
        firebaseUser.uid,
      );
      await onRefreshSettings();
      setStatusMsg('Site settings saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings.');
    }
  }

  async function handleVehicleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (editingVehicleId) {
        await adminUpdateVehicle(editingVehicleId, {
          year: Number(newYear),
          make: newMake,
          model: newModel,
          engine: newEngine,
          trim: newTrim,
          bodyStyle: newBody,
        });
        setStatusMsg('Vehicle updated.');
        setEditingVehicleId(null);
      } else {
        await createVehicle(
          {
            year: Number(newYear),
            make: newMake,
            model: newModel,
            engine: newEngine,
            trim: newTrim,
            bodyStyle: newBody,
          },
          firebaseUser.uid,
        );
        setStatusMsg('Vehicle added to catalog.');
      }
      setNewMake('');
      setNewModel('');
      setNewEngine('');
      setNewTrim('');
      await Promise.all([onRefreshCatalog(), loadAdminData()]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Vehicle action failed.');
    }
  }

  const verifiedMechCount = users.filter((u) => u.isVerifiedMechanic).length;
  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  const navTabs: Array<{
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: 'Overview', icon: Database },
    {
      id: 'reports',
      label: openReportsCount > 0 ? `Reports Queue (${openReportsCount})` : 'Reports Queue',
      icon: Flag,
    },
    { id: 'users', label: 'Users & Roles', icon: Users },
    { id: 'vehicles', label: 'Vehicles', icon: Car },
    { id: 'problems', label: 'Problems', icon: Wrench },
    { id: 'guides', label: 'Repair Guides', icon: BookOpen },
    { id: 'comments', label: 'Q&A Comments', icon: MessageSquare },
  ];

  return (
    <div className="space-y-6 pb-16">
      {/* Admin Top Header */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Site Administration Console</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Manage users, mechanic badges, vehicles, common problems, guides, and site settings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onOpenModeratorTools && (
            <button
              type="button"
              onClick={onOpenModeratorTools}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-semibold text-blue-300 whitespace-nowrap transition-colors"
            >
              <Shield className="w-4 h-4" />
              Preview Moderator Tools
            </button>
          )}
          <button
            type="button"
            onClick={() => Promise.all([loadAdminData(), onRefreshCatalog()])}
            disabled={loading}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>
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

      {/* Workspace Split: Sidebar Tabs + Main Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 bg-[#131720] border border-white/10 rounded-2xl p-2 flex lg:flex-col gap-1 overflow-x-auto">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-2.5 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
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

        <div className="lg:col-span-9 space-y-6">
          {/* 1. OVERVIEW & SETTINGS */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Open Reports', value: openReportsCount },
                  { label: 'Total Users', value: users.length },
                  { label: 'Verified Mechanics', value: verifiedMechCount },
                  { label: 'Catalog Vehicles', value: Math.max(counts.vehicles, vehicles.length) },
                  { label: 'Common Problems', value: Math.max(counts.problems, problems.length) },
                  { label: 'Repair Guides', value: Math.max(counts.guides, guides.length) },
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

              {/* Maintenance Actions */}
              <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-4">
                <h2 className="text-base font-semibold text-white">Database Maintenance</h2>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      setStatusMsg(null);
                      await seedStarterCatalogIfNeeded(firebaseUser.uid, true);
                      await Promise.all([onRefreshCatalog(), loadAdminData()]);
                      setStatusMsg('Starter vehicles, problems, and sample repair guides synced to Firestore.');
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
                  >
                    Sync Starter Catalog to Firestore
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      setStatusMsg(null);
                      await adminRecalculateReputations(users, guides);
                      await loadAdminData();
                      setStatusMsg('Recalculated reputation scores and guide counts for all users.');
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-white text-xs font-semibold transition-colors"
                  >
                    Recalculate All Reputations
                  </button>
                </div>
              </div>

              {/* Site Configuration */}
              <form
                onSubmit={handleSaveSettings}
                className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-4"
              >
                <h2 className="text-base font-semibold text-white">Site-Wide Configuration</h2>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">
                    Global Shop Announcement Banner (leave blank to hide)
                  </span>
                  <input
                    type="text"
                    maxLength={240}
                    value={announcement}
                    onChange={(e) => setAnnouncement(e.target.value)}
                    placeholder="e.g. Winter battery & alternator checklist guides now live."
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  />
                </label>

                <div className="flex flex-col sm:flex-row gap-4">
                  <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowCommunityVehicles}
                      onChange={(e) => setAllowCommunityVehicles(e.target.checked)}
                      className="w-4 h-4 accent-blue-600"
                    />
                    Allow verified members to add new vehicles
                  </label>

                  <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={maintenanceNotice}
                      onChange={(e) => setMaintenanceNotice(e.target.checked)}
                      className="w-4 h-4 accent-[#F97316]"
                    />
                    Display maintenance notice flag
                  </label>
                </div>

                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold transition-colors"
                >
                  Save Site Settings
                </button>
              </form>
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
                    Review community reports, inspect flagged guides/comments, or delete unsafe content.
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
                    const reviewerLabel = profile?.username || 'Admin';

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
                            <>
                              <button
                                type="button"
                                onClick={() => onOpenGuide(targetGuide)}
                                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                Open Guide
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditGuide(targetGuide)}
                                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-xs font-medium text-blue-300"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Edit Guide
                              </button>
                            </>
                          )}

                          {r.status === 'open' && (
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
                                    setStatusMsg('Report marked resolved.');
                                    await loadAdminData();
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
                                    setStatusMsg('Report dismissed.');
                                    await loadAdminData();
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

                              {(r.targetType === 'guide' ? Boolean(targetGuide) : Boolean(targetComment)) && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setErrorMsg(null);
                                    setStatusMsg(null);
                                    try {
                                      if (r.targetType === 'guide' && targetGuide) {
                                        await deleteRepairGuide(targetGuide);
                                      } else if (r.targetType === 'comment' && targetComment) {
                                        await deleteGuideComment(targetComment);
                                      }
                                      await updateReportStatus(
                                        r.id,
                                        'resolved',
                                        firebaseUser.uid,
                                        reviewerLabel,
                                      );
                                      setStatusMsg('Flagged content deleted and report resolved.');
                                      await Promise.all([onRefreshCatalog(), loadAdminData()]);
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
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* 2. USERS & ROLES */}
          {section === 'users' && (
            <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-white">
                  User Directory ({filteredUsers.length})
                </h2>
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search username or email..."
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white sm:w-64"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] font-semibold text-slate-400">
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4 text-right">Rep</th>
                      <th className="py-3 px-4 text-right">Guides</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 text-xs">
                    {filteredUsers.map((u) => {
                      const priv = privateUsers[u.uid];
                      const email = priv?.email || '—';
                      const isBootstrap = email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
                      const isRoleAdmin = isBootstrap || Boolean(admins[u.uid]);
                      const isRoleModerator = !isRoleAdmin && Boolean(moderators[u.uid]);
                      const roleLabel = isRoleAdmin
                        ? 'Admin'
                        : isRoleModerator
                          ? 'Moderator'
                          : 'Member';

                      return (
                        <tr key={u.uid} className="hover:bg-white/[0.02]">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-white">{u.username}</div>
                            <div className="text-[11px] text-slate-400">
                              <span
                                className={
                                  isRoleAdmin
                                    ? 'text-amber-300 font-medium'
                                    : isRoleModerator
                                      ? 'text-blue-300 font-medium'
                                      : 'text-slate-400'
                                }
                              >
                                {roleLabel}
                              </span>
                              {' · '}
                              <span>{u.accountType}</span>
                              {u.isVerifiedMechanic ? ' · Verified Mechanic' : ''}
                            </div>
                            {u.certification && (
                              <div className="text-[11px] text-blue-300 mt-0.5 truncate max-w-[220px]">
                                Certs: {u.certification}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-300 font-mono text-[11px]">
                            {email}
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
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminUpdateUser(u.uid, {
                                    isVerifiedMechanic: !u.isVerifiedMechanic,
                                  });
                                  await loadAdminData();
                                }}
                                title="Toggle Verified Mechanic badge"
                                className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors ${
                                  u.isVerifiedMechanic
                                    ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                                    : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:text-white'
                                }`}
                              >
                                <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />
                                {u.isVerifiedMechanic ? 'Verified' : 'Verify'}
                              </button>

                              {!isRoleAdmin && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setErrorMsg(null);
                                    setStatusMsg(null);
                                    try {
                                      const granting = !moderators[u.uid];
                                      await adminSetModeratorRole(
                                        u.uid,
                                        u.username,
                                        firebaseUser.uid,
                                        granting,
                                      );
                                      setStatusMsg(
                                        granting
                                          ? `${u.username} is now a Moderator.`
                                          : `Revoked Moderator role from ${u.username}.`,
                                      );
                                      await loadAdminData();
                                    } catch (err) {
                                      setErrorMsg(
                                        err instanceof Error ? err.message : 'Failed to update Moderator role.',
                                      );
                                    }
                                  }}
                                  className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors ${
                                    isRoleModerator
                                      ? 'bg-blue-500/20 border-blue-400/40 text-blue-200'
                                      : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:text-white'
                                  }`}
                                >
                                  {isRoleModerator ? 'Revoke Mod' : 'Make Mod'}
                                </button>
                              )}

                              {!isBootstrap && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setErrorMsg(null);
                                    setStatusMsg(null);
                                    try {
                                      const grantingAdmin = !admins[u.uid];
                                      await adminSetAdminRole(
                                        u.uid,
                                        email,
                                        firebaseUser.uid,
                                        grantingAdmin,
                                      );
                                      if (grantingAdmin && moderators[u.uid]) {
                                        await adminSetModeratorRole(
                                          u.uid,
                                          u.username,
                                          firebaseUser.uid,
                                          false,
                                        );
                                      }
                                      setStatusMsg(
                                        grantingAdmin
                                          ? `${u.username} granted Admin role.`
                                          : `Revoked Admin role from ${u.username}.`,
                                      );
                                      await loadAdminData();
                                    } catch (err) {
                                      setErrorMsg(
                                        err instanceof Error ? err.message : 'Failed to update Admin role.',
                                      );
                                    }
                                  }}
                                  className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors ${
                                    admins[u.uid]
                                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                                      : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:text-white'
                                  }`}
                                >
                                  {admins[u.uid] ? 'Revoke Admin' : 'Make Admin'}
                                </button>
                              )}

                              {!isBootstrap && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await adminUpdateUser(u.uid, {
                                      isSuspended: !u.isSuspended,
                                    });
                                    await loadAdminData();
                                  }}
                                  className="min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-[11px] text-slate-300 hover:text-amber-300 whitespace-nowrap"
                                >
                                  <Ban className="w-3.5 h-3.5 inline mr-1" />
                                  {u.isSuspended ? 'Restore' : 'Suspend'}
                                </button>
                              )}

                              {!isBootstrap && u.uid !== firebaseUser.uid && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await adminDeleteUserRecords(u.uid);
                                    await loadAdminData();
                                  }}
                                  aria-label={`Delete user ${u.username}`}
                                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. VEHICLES */}
          {section === 'vehicles' && (
            <div className="space-y-5">
              <form
                onSubmit={handleVehicleSubmit}
                className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-4"
              >
                <h2 className="text-base font-semibold text-white">
                  {editingVehicleId ? 'Edit Vehicle' : 'Add Vehicle to Catalog'}
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <input
                    type="number"
                    required
                    min={1950}
                    max={2030}
                    value={newYear}
                    onChange={(e) => setNewYear(e.target.value)}
                    placeholder="Year"
                    className="min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                  />
                  <input
                    type="text"
                    required
                    value={newMake}
                    onChange={(e) => setNewMake(e.target.value)}
                    placeholder="Make"
                    className="min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                  />
                  <input
                    type="text"
                    required
                    value={newModel}
                    onChange={(e) => setNewModel(e.target.value)}
                    placeholder="Model"
                    className="min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={newEngine}
                    onChange={(e) => setNewEngine(e.target.value)}
                    placeholder="Engine (e.g. 2.0L Turbo)"
                    className="min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={newTrim}
                    onChange={(e) => setNewTrim(e.target.value)}
                    placeholder="Trim"
                    className="min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={newBody}
                    onChange={(e) => setNewBody(e.target.value)}
                    placeholder="Body Style"
                    className="min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="min-h-[42px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold"
                  >
                    {editingVehicleId ? 'Update Vehicle' : 'Add Vehicle'}
                  </button>
                  {editingVehicleId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingVehicleId(null);
                        setNewMake('');
                        setNewModel('');
                        setNewEngine('');
                        setNewTrim('');
                      }}
                      className="min-h-[42px] px-4 rounded-xl bg-[#1D2432] text-xs text-slate-200"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="bg-[#131720] border border-white/10 rounded-2xl divide-y divide-white/10 overflow-hidden">
                {vehicles.map((v) => (
                  <div
                    key={v.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {v.year} {v.make} {v.model}
                      </div>
                      <div className="text-xs text-slate-400">
                        <span className="font-mono text-slate-300">{v.engine}</span> · {v.trim} ·{' '}
                        <span className="tabular-nums">
                          {v.problemCount} problems / {v.guideCount} guides
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVehicleId(v.id);
                          setNewYear(String(v.year));
                          setNewMake(v.make);
                          setNewModel(v.model);
                          setNewEngine(v.engine);
                          setNewTrim(v.trim);
                          setNewBody(v.bodyStyle);
                        }}
                        className="min-h-[36px] px-3 rounded-lg bg-[#1D2432] text-xs text-white"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminDeleteVehicle(v.id);
                          await Promise.all([onRefreshCatalog(), loadAdminData()]);
                        }}
                        className="min-h-[36px] px-3 rounded-lg bg-red-500/10 text-xs text-red-300"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. PROBLEMS */}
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
                  <h3 className="text-sm font-semibold text-white">Edit Problem</h3>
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
                        await adminUpdateProblem(editingProblem.id, {
                          category: editingProblem.category,
                          title: editingProblem.title,
                          symptoms: editingProblem.symptoms,
                          severity: editingProblem.severity,
                          dtcCodes: editingProblem.dtcCodes,
                        });
                        setEditingProblem(null);
                        await onRefreshCatalog();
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
                          await adminDeleteProblem(p);
                          await Promise.all([onRefreshCatalog(), loadAdminData()]);
                        }}
                        className="min-h-[36px] px-3 rounded-lg bg-red-500/10 text-xs text-red-300"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. REPAIR GUIDES */}
          {section === 'guides' && (
            <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-white">
                  Repair Guides ({filteredGuides.length})
                </h2>
                <input
                  type="search"
                  value={guideSearch}
                  onChange={(e) => setGuideSearch(e.target.value)}
                  placeholder="Search guide title, car, or author..."
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white sm:w-64"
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
                        {g.vehicleLabel} · by {g.authorName} ·{' '}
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
                      <button
                        type="button"
                        onClick={() => onEditGuide(g)}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-blue-300"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await adminToggleVerifyGuide(g.id, !g.isVerifiedGuide);
                          await onRefreshCatalog();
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
                        onClick={async () => {
                          await deleteRepairGuide(g);
                          await Promise.all([onRefreshCatalog(), loadAdminData()]);
                        }}
                        className="min-h-[36px] px-3 rounded-lg bg-red-500/10 text-xs text-red-300"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. Q&A COMMENTS */}
          {section === 'comments' && (
            <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-white/10">
                <h2 className="text-base font-semibold text-white">
                  Recent Q&amp;A Comments ({comments.length})
                </h2>
              </div>
              <div className="divide-y divide-white/10">
                {comments.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No comments posted yet.
                  </div>
                ) : (
                  comments.map((c) => (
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
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteGuideComment(c);
                          await loadAdminData();
                        }}
                        className="min-h-[36px] px-3 rounded-lg bg-red-500/10 text-xs text-red-300 shrink-0"
                      >
                        Delete
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

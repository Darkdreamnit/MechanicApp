import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Ban,
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarClock,
  Camera,
  Car,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Database,
  DollarSign,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileBarChart2,
  FileText,
  Flag,
  FlaskConical,
  Globe,
  HardDrive,
  HelpCircle,
  History,
  Inbox,
  KeyRound,
  Lock,
  Megaphone,
  MessageSquare,
  Palette,
  Pin,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
  GraduationCap,
  Mail,
  ArrowRightLeft,
  BadgeCheck,
  Cpu,
  LayoutGrid,
  Link2,
  Link2Off,
  Replace,
  Vote,
  Webhook,
} from 'lucide-react';
import { fetchPlatformConfig, getCachedPlatformConfig } from '../services/adminSuiteService';
import { DEFAULT_PLATFORM_CONFIG, type PlatformConfig } from '../types/adminControls';
import type { GapCreateArticlePrefill } from '../types/seoSuite';
import { useAuth } from '../context/AuthContext';
import { isBootstrapAdminEmail } from '../lib/firebase';
import {
  type AdminHealthAlert,
  clearAdminHealthAlerts,
  getAdminHealthAlerts,
  subscribeAdminHealthAlerts,
} from '../lib/adminTelemetry';
import {
  backfillGuideSummaries,
  createVehicle,
  deleteGuideComment,
  deleteRepairGuide,
  fetchGuideById,
  mergeModeratorPermissions,
  normalizeBlockedTerms,
  normalizeDomainList,
  restoreMissingCoilMisfireGuide,
  seedStarterCatalogIfNeeded,
} from '../services/firestoreService';
import {
  adminFetchAllGuideFeedback,
  aggregateGuideFeedbackStats,
  formatFeedbackContextForAi,
} from '../services/guideFeedbackService';
import type { GuideFeedbackStats, GuideWriterLaunchContext } from '../types/expansion';
import {
  archiveToTrash,
  deleteApprovalItem,
  deleteModerationTemplate,
  fetchApprovalQueue,
  fetchModerationTemplates,
  fetchTrashItems,
  purgeExpiredTrash,
  purgeTrashItem,
  restoreTrashItem,
  reviewApprovalItem,
  saveModerationTemplate,
} from '../services/adminGovernanceService';
import {
  archiveLeaderboardSnapshot,
  awardCustomBadge,
  createStaffNote,
  deleteEscalationRule,
  deleteLeaderboardSnapshot,
  deleteMemberAppeal,
  deleteStaffNote,
  fetchAllAppeals,
  fetchAllCustomBadges,
  fetchContentQualityTags,
  fetchEscalationRules,
  fetchLeaderboardSnapshots,
  fetchStaffNotes,
  reviewMemberAppeal,
  revokeCustomBadge,
  saveContentQualityTags,
  saveEscalationRule,
} from '../services/adminControlsService';
import {
  deleteSignupEvent,
  fetchSignupEvents,
  markAllSignupEventsRead,
  markSignupEventRead,
} from '../services/signupEventsService';
import {
  adminBulkDeleteComments,
  adminBulkDeleteGuides,
  adminClearAuditLogs,
  adminDeleteAuditLog,
  adminDeleteProblem,
  adminDeleteUserRecords,
  adminDeleteVehicle,
  adminFetchDashboardData,
  adminMergeProblems,
  adminMergeVehicles,
  adminMigrateGuidePhotos,
  adminRecalculateReputations,
  adminSaveSiteSettings,
  adminSendNotifications,
  adminSetAdminRole,
  adminSetModeratorRole,
  adminToggleVerifyGuide,
  adminUpdateGuideAuthor,
  adminUpdateModeratorPermissions,
  adminUpdateProblem,
  adminUpdateUser,
  adminUpdateVehicle,
  deleteMediaCleanupQueueItem,
  logStaffAction,
  updateReportStatus,
} from '../services/staffFirestoreService';
import {
  deleteStoredMediaWithStatus,
  isLegacyLocalUploadUrl,
  isMediaRef,
  migrateFirestoreMediaToCloud,
  migrateLegacyUploadFromOrigin,
} from '../services/uploadService';
import type { SiteControlsFormState } from './admin/AdminSiteSettingsPanel';

const AdminAppealsInboxPanel = lazy(() =>
  import('./admin/AdminAppealsInboxPanel').then((m) => ({ default: m.AdminAppealsInboxPanel })),
);
const AdminApprovalQueuePanel = lazy(() =>
  import('./admin/AdminApprovalQueuePanel').then((m) => ({ default: m.AdminApprovalQueuePanel })),
);
const AdminAuditLogPanel = lazy(() =>
  import('./admin/AdminAuditLogPanel').then((m) => ({ default: m.AdminAuditLogPanel })),
);
const AdminBackupsPanel = lazy(() =>
  import('./admin/AdminBackupsPanel').then((m) => ({ default: m.AdminBackupsPanel })),
);
const AdminBadgesLeaderboardPanel = lazy(() =>
  import('./admin/AdminBadgesLeaderboardPanel').then((m) => ({
    default: m.AdminBadgesLeaderboardPanel,
  })),
);
const AdminBroadcastPanel = lazy(() =>
  import('./admin/AdminBroadcastPanel').then((m) => ({ default: m.AdminBroadcastPanel })),
);
const AdminBulkActionsPanel = lazy(() =>
  import('./admin/AdminBulkActionsPanel').then((m) => ({ default: m.AdminBulkActionsPanel })),
);
const AdminCollectionsPanel = lazy(() =>
  import('./admin/AdminCollectionsPanel').then((m) => ({ default: m.AdminCollectionsPanel })),
);
const AdminDmModerationPanel = lazy(() =>
  import('./admin/AdminDmModerationPanel').then((m) => ({ default: m.AdminDmModerationPanel })),
);
const AdminDuplicatesPanel = lazy(() =>
  import('./admin/AdminDuplicatesPanel').then((m) => ({ default: m.AdminDuplicatesPanel })),
);
const AdminEscalationRulesPanel = lazy(() =>
  import('./admin/AdminEscalationRulesPanel').then((m) => ({
    default: m.AdminEscalationRulesPanel,
  })),
);
const AdminRuleTesterPanel = lazy(() =>
  import('./admin/AdminRuleTesterPanel').then((m) => ({ default: m.AdminRuleTesterPanel })),
);
const AdminScheduledSwitchesPanel = lazy(() =>
  import('./admin/AdminScheduledSwitchesPanel').then((m) => ({
    default: m.AdminScheduledSwitchesPanel,
  })),
);
const AdminSignupAlertsPanel = lazy(() =>
  import('./admin/AdminSignupAlertsPanel').then((m) => ({ default: m.AdminSignupAlertsPanel })),
);
const AdminStaffNotesPanel = lazy(() =>
  import('./admin/AdminStaffNotesPanel').then((m) => ({ default: m.AdminStaffNotesPanel })),
);
const AdminStaffPermissionsPanel = lazy(() =>
  import('./admin/AdminStaffPermissionsPanel').then((m) => ({
    default: m.AdminStaffPermissionsPanel,
  })),
);
const AdminProblemMergeCard = lazy(() =>
  import('./admin/AdminCatalogMergeCard').then((m) => ({ default: m.AdminProblemMergeCard })),
);
const AdminVehicleMergeCard = lazy(() =>
  import('./admin/AdminCatalogMergeCard').then((m) => ({ default: m.AdminVehicleMergeCard })),
);
const AdminContentGapsPanel = lazy(() =>
  import('./admin/AdminContentGapsPanel').then((m) => ({ default: m.AdminContentGapsPanel })),
);
const AdminDataHealthPanel = lazy(() =>
  import('./admin/AdminDataHealthPanel').then((m) => ({ default: m.AdminDataHealthPanel })),
);
const AdminGarageInsightsPanel = lazy(() =>
  import('./admin/AdminGarageInsightsPanel').then((m) => ({
    default: m.AdminGarageInsightsPanel,
  })),
);
const AdminGrowthAnalytics = lazy(() =>
  import('./admin/AdminGrowthAnalytics').then((m) => ({ default: m.AdminGrowthAnalytics })),
);
const AdminPhotoAssistantPanel = lazy(() =>
  import('./admin/AdminPhotoAssistantPanel').then((m) => ({
    default: m.AdminPhotoAssistantPanel,
  })),
);
const AdminHelpQuestionsPanel = lazy(() =>
  import('./admin/AdminHelpQuestionsPanel').then((m) => ({ default: m.AdminHelpQuestionsPanel })),
);
const AdminModeratorSlaPanel = lazy(() =>
  import('./admin/AdminModeratorSlaPanel').then((m) => ({ default: m.AdminModeratorSlaPanel })),
);
const AdminQuickSearchModal = lazy(() =>
  import('./admin/AdminQuickSearchModal').then((m) => ({ default: m.AdminQuickSearchModal })),
);
const AdminSeoHealthPanel = lazy(() =>
  import('./admin/AdminSeoHealthPanel').then((m) => ({ default: m.AdminSeoHealthPanel })),
);
const AdminSiteSettingsPanel = lazy(() =>
  import('./admin/AdminSiteSettingsPanel').then((m) => ({ default: m.AdminSiteSettingsPanel })),
);
const AdminTemplatesPanel = lazy(() =>
  import('./admin/AdminTemplatesPanel').then((m) => ({ default: m.AdminTemplatesPanel })),
);
const AdminTrashBinPanel = lazy(() =>
  import('./admin/AdminTrashBinPanel').then((m) => ({ default: m.AdminTrashBinPanel })),
);
const AdminUserDossierDrawer = lazy(() =>
  import('./admin/AdminUserDossierDrawer').then((m) => ({ default: m.AdminUserDossierDrawer })),
);
const AdminViewAsPanel = lazy(() =>
  import('./admin/AdminViewAsPanel').then((m) => ({ default: m.AdminViewAsPanel })),
);
const AdminWalletSavingsPanel = lazy(() =>
  import('./admin/AdminWalletSavingsPanel').then((m) => ({ default: m.AdminWalletSavingsPanel })),
);
const AdminWeeklyDigestPanel = lazy(() =>
  import('./admin/AdminWeeklyDigestPanel').then((m) => ({ default: m.AdminWeeklyDigestPanel })),
);
const RepairGuideWriterView = lazy(() =>
  import('./RepairGuideWriterView').then((m) => ({ default: m.RepairGuideWriterView })),
);
import type { GuideWriterPublishPayload } from './RepairGuideWriterView';
const AdminArticlesPanel = lazy(() =>
  import('./admin/AdminPlatformContentPanels').then((m) => ({ default: m.AdminArticlesPanel })),
);
const AdminPartsToolsPanel = lazy(() =>
  import('./admin/AdminPlatformContentPanels').then((m) => ({ default: m.AdminPartsToolsPanel })),
);
const AdminNewsletterPanel = lazy(() =>
  import('./admin/AdminPlatformContentPanels').then((m) => ({ default: m.AdminNewsletterPanel })),
);
const AdminEngagementAnalyticsPanel = lazy(() =>
  import('./admin/AdminPlatformContentPanels').then((m) => ({
    default: m.AdminEngagementAnalyticsPanel,
  })),
);
const AdminThemeManagerPanel = lazy(() =>
  import('./admin/AdminThemeManagerPanel').then((m) => ({ default: m.AdminThemeManagerPanel })),
);
const AdminHomepageBuilderPanel = lazy(() =>
  import('./admin/AdminSiteControlSuite').then((m) => ({ default: m.AdminHomepageBuilderPanel })),
);
const AdminNavFooterBrandingPanel = lazy(() =>
  import('./admin/AdminSiteControlSuite').then((m) => ({ default: m.AdminNavFooterBrandingPanel })),
);
const AdminFeatureFlagsRateLimitsPanel = lazy(() =>
  import('./admin/AdminSiteControlSuite').then((m) => ({
    default: m.AdminFeatureFlagsRateLimitsPanel,
  })),
);
const AdminVerificationQueuePanel = lazy(() =>
  import('./admin/AdminSiteControlSuite').then((m) => ({ default: m.AdminVerificationQueuePanel })),
);
const AdminDiagnosticTopicsPanel = lazy(() =>
  import('./admin/AdminKnowledgeEditorsSuite').then((m) => ({
    default: m.AdminDiagnosticTopicsPanel,
  })),
);
const AdminObdOverridesPanel = lazy(() =>
  import('./admin/AdminKnowledgeEditorsSuite').then((m) => ({ default: m.AdminObdOverridesPanel })),
);
const AdminIntervalOverridesPanel = lazy(() =>
  import('./admin/AdminKnowledgeEditorsSuite').then((m) => ({
    default: m.AdminIntervalOverridesPanel,
  })),
);
const AdminFaqGlossaryPanel = lazy(() =>
  import('./admin/AdminKnowledgeEditorsSuite').then((m) => ({ default: m.AdminFaqGlossaryPanel })),
);
const AdminRevisionsAndLinkerPanel = lazy(() =>
  import('./admin/AdminKnowledgeEditorsSuite').then((m) => ({
    default: m.AdminRevisionsAndLinkerPanel,
  })),
);
const AdminRedirectsPanel = lazy(() =>
  import('./admin/AdminSeoSafetyGrowthSuite').then((m) => ({ default: m.AdminRedirectsPanel })),
);
const AdminSeoOverridesPanel = lazy(() =>
  import('./admin/AdminSeoSafetyGrowthSuite').then((m) => ({ default: m.AdminSeoOverridesPanel })),
);
const AdminBrokenLinkScannerPanel = lazy(() =>
  import('./admin/AdminSeoSafetyGrowthSuite').then((m) => ({
    default: m.AdminBrokenLinkScannerPanel,
  })),
);
const AdminAnnouncementsPanel = lazy(() =>
  import('./admin/AdminSeoSafetyGrowthSuite').then((m) => ({ default: m.AdminAnnouncementsPanel })),
);
const AdminPollsFeatureRequestsPanel = lazy(() =>
  import('./admin/AdminSeoSafetyGrowthSuite').then((m) => ({
    default: m.AdminPollsFeatureRequestsPanel,
  })),
);
const AdminLeaderboardCampaignsPanel = lazy(() =>
  import('./admin/AdminSeoSafetyGrowthSuite').then((m) => ({
    default: m.AdminLeaderboardCampaignsPanel,
  })),
);
const AdminAffiliateAdsPanel = lazy(() =>
  import('./admin/AdminOpsMonetizationSuite').then((m) => ({ default: m.AdminAffiliateAdsPanel })),
);
const AdminQuotaWebhooksPanel = lazy(() =>
  import('./admin/AdminOpsMonetizationSuite').then((m) => ({ default: m.AdminQuotaWebhooksPanel })),
);
const AdminSupportTicketsPanel = lazy(() =>
  import('./admin/AdminOpsMonetizationSuite').then((m) => ({
    default: m.AdminSupportTicketsPanel,
  })),
);
const AdminLegalChangelogPanel = lazy(() =>
  import('./admin/AdminOpsMonetizationSuite').then((m) => ({
    default: m.AdminLegalChangelogPanel,
  })),
);
const AdminFindReplacePanel = lazy(() =>
  import('./admin/AdminOpsMonetizationSuite').then((m) => ({ default: m.AdminFindReplacePanel })),
);
import { MediaImage } from './MediaImage';
import {
  parseGuideCollections,
  parseScheduledSwitches,
} from '../utils/siteThemeUtils';
import {
  type AdminRole,
  type AdminTrashItem,
  type ApprovalQueueItem,
  type AuditLogEntry,
  type ContentQualityTagRecord,
  type ContentReport,
  type CustomBadgeAward,
  DEFAULT_MODERATOR_PERMISSIONS,
  type EscalationRule,
  type GuideComment,
  type HelpAnswer,
  type HelpQuestion,
  type LeaderboardSnapshot,
  type MediaCleanupItem,
  type MemberAppeal,
  type ModerationTemplate,
  type ModeratorPermissions,
  type ModeratorRole,
  type Problem,
  PROBLEM_CATEGORIES,
  PROBLEM_SEVERITIES,
  type ProblemCategory,
  type ProblemSeverity,
  type RepairGuide,
  type SignupEvent,
  type SiteSettings,
  type StaffNote,
  type UserPrivateInfo,
  type UserPublicProfile,
  VALIDATION_LIMITS,
  type Vehicle,
  type Article,
  type ViewAsRoleState,
  type WalletSaving,
} from '../types/repair';

type AdminSection =
  | 'overview'
  | 'weekly-digest'
  | 'signup-alerts'
  | 'garage-insights'
  | 'settings'
  | 'scheduled-switches'
  | 'broadcast'
  | 'audit-log'
  | 'data-health'
  | 'backups'
  | 'seo-health'
  | 'content-gaps'
  | 'duplicates'
  | 'collections'
  | 'bulk-actions'
  | 'reports'
  | 'dm-moderation'
  | 'appeals'
  | 'escalation'
  | 'rule-tester'
  | 'staff-perms'
  | 'badges-lb'
  | 'staff-notes'
  | 'approval-queue'
  | 'trash-bin'
  | 'templates'
  | 'mod-sla'
  | 'view-as'
  | 'storage-cleanup'
  | 'help-qa'
  | 'wallet-savings'
  | 'users'
  | 'vehicles'
  | 'problems'
  | 'guides'
  | 'guide-writer'
  | 'comments'
  | 'articles'
  | 'parts-tools'
  | 'newsletter'
  | 'engagement-analytics'
  | 'photo-assistant-admin'
  | 'theme-manager'
  | 'homepage-builder'
  | 'nav-branding'
  | 'feature-flags'
  | 'verification-queue'
  | 'diagnostic-editor'
  | 'obd-editor'
  | 'interval-editor'
  | 'faq-glossary'
  | 'revisions-linker'
  | 'url-redirects'
  | 'seo-overrides'
  | 'link-scanner'
  | 'targeted-announcements'
  | 'polls-requests'
  | 'lb-campaigns'
  | 'affiliate-ads'
  | 'quota-webhooks'
  | 'support-inbox'
  | 'legal-changelog'
  | 'find-replace';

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
  viewAsRole?: ViewAsRoleState;
  onSetViewAsRole?: (next: ViewAsRoleState) => void;
  initialFocus?: {
    section: 'signup-alerts' | 'theme-manager' | 'articles';
    nonce: number;
    article?: Article | null;
  } | null;
  onNavigatePath?: (path: string) => void;
  onPublishGuideDraft?: (payload: GuideWriterPublishPayload) => void;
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
  viewAsRole = { mode: 'off' },
  onSetViewAsRole,
  initialFocus = null,
  onNavigatePath,
  onPublishGuideDraft,
}: AdminDashboardViewProps) {
  const { firebaseUser, profile, isAdmin } = useAuth();
  const [section, setSection] = useState<AdminSection>('overview');
  const [confirmDeleteGuideId, setConfirmDeleteGuideId] = useState<string | null>(null);
  const [aiEditingGuide, setAiEditingGuide] = useState<RepairGuide | null>(null);
  const [loadingAiEditGuideId, setLoadingAiEditGuideId] = useState<string | null>(null);
  const [aiLaunchContext, setAiLaunchContext] = useState<GuideWriterLaunchContext | null>(null);
  const [seoEditArticle, setSeoEditArticle] = useState<{ article: Article; nonce: number } | null>(null);
  const [seoGapPrefill, setSeoGapPrefill] = useState<{ prefill: GapCreateArticlePrefill; nonce: number } | null>(null);
  const [guideFeedbackMap, setGuideFeedbackMap] = useState<Map<string, GuideFeedbackStats>>(
    () => new Map(),
  );
  const [guideSortMode, setGuideSortMode] = useState<
    'newest' | 'highest-helpful' | 'most-negative' | 'poor-feedback'
  >('newest');
  const [expandedFeedbackGuideId, setExpandedFeedbackGuideId] = useState<string | null>(null);

  useEffect(() => {
    if (section !== 'guides' || !isAdmin) return;
    let active = true;
    void adminFetchAllGuideFeedback()
      .then((votes) => {
        if (active) setGuideFeedbackMap(aggregateGuideFeedbackStats(votes));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [section, isAdmin]);

  useEffect(() => {
    if (initialFocus?.section) {
      setSeoEditArticle(null);
      setSeoGapPrefill(null);
      setSection(initialFocus.section);
    }
  }, [initialFocus?.section, initialFocus?.nonce]);

  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(
    () => getCachedPlatformConfig() || DEFAULT_PLATFORM_CONFIG,
  );
  useEffect(() => {
    void fetchPlatformConfig(true).then(setPlatformConfig).catch(() => {});
  }, []);

  const [navSearch, setNavSearch] = useState('');
  const [pinnedSections, setPinnedSections] = useState<AdminSection[]>(() => {
    const fallback: AdminSection[] = ['reports', 'approval-queue', 'guides', 'data-health'];
    if (typeof window === 'undefined') return fallback;
    try {
      const raw = window.localStorage.getItem('wrenchit_admin_pinned_v1');
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed)
        ? parsed.filter((id): id is AdminSection => typeof id === 'string')
        : fallback;
    } catch {
      return fallback;
    }
  });
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('wrenchit_admin_collapsed_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed)
        ? parsed.filter((g): g is string => typeof g === 'string')
        : [];
    } catch {
      return [];
    }
  });
  const [healthAlerts, setHealthAlerts] = useState<AdminHealthAlert[]>(() => getAdminHealthAlerts());

  useEffect(() => {
    return subscribeAdminHealthAlerts(() => {
      setHealthAlerts(getAdminHealthAlerts());
    });
  }, []);

  const togglePinnedSection = useCallback((id: AdminSection) => {
    setPinnedSections((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        window.localStorage.setItem('wrenchit_admin_pinned_v1', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const toggleGroupCollapsed = useCallback((groupName: string) => {
    setCollapsedGroups((prev) => {
      const next = prev.includes(groupName)
        ? prev.filter((g) => g !== groupName)
        : [...prev, groupName];
      try {
        window.localStorage.setItem('wrenchit_admin_collapsed_v1', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [users, setUsers] = useState<UserPublicProfile[]>([]);
  const [privateUsers, setPrivateUsers] = useState<Record<string, UserPrivateInfo>>({});
  const [admins, setAdmins] = useState<Record<string, AdminRole>>({});
  const [moderators, setModerators] = useState<Record<string, ModeratorRole>>({});
  const [comments, setComments] = useState<GuideComment[]>([]);
  const [reports, setReports] = useState<ContentReport[]>([]);
  const [mediaCleanupQueue, setMediaCleanupQueue] = useState<MediaCleanupItem[]>([]);
  const [helpQuestions, setHelpQuestions] = useState<HelpQuestion[]>([]);
  const [helpAnswers, setHelpAnswers] = useState<HelpAnswer[]>([]);
  const [walletSavings, setWalletSavings] = useState<WalletSaving[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [trashItems, setTrashItems] = useState<AdminTrashItem[]>([]);
  const [approvalQueue, setApprovalQueue] = useState<ApprovalQueueItem[]>([]);
  const [moderationTemplates, setModerationTemplates] = useState<ModerationTemplate[]>([]);
  const [appeals, setAppeals] = useState<MemberAppeal[]>([]);
  const [escalationRules, setEscalationRules] = useState<EscalationRule[]>([]);
  const [customBadges, setCustomBadges] = useState<CustomBadgeAward[]>([]);
  const [lbSnapshots, setLbSnapshots] = useState<LeaderboardSnapshot[]>([]);
  const [staffNotes, setStaffNotes] = useState<StaffNote[]>([]);
  const [qualityTags, setQualityTags] = useState<ContentQualityTagRecord[]>([]);
  const [signupEvents, setSignupEvents] = useState<SignupEvent[]>([]);
  const [governanceBusyId, setGovernanceBusyId] = useState<string | null>(null);
  const [auditBusyId, setAuditBusyId] = useState<string | null>(null);
  const [cleanupBusyId, setCleanupBusyId] = useState<string | null>(null);
  const [cleanupBulkBusy, setCleanupBulkBusy] = useState(false);
  const [reportFilter, setReportFilter] = useState<'open' | 'closed' | 'all'>('open');
  const [counts, setCounts] = useState({ vehicles: 0, problems: 0, guides: 0, comments: 0 });

  // Search filters & bulk selections
  const [userSearch, setUserSearch] = useState('');
  const [problemCatFilter, setProblemCatFilter] = useState<'All' | ProblemCategory>('All');
  const [guideSearch, setGuideSearch] = useState('');
  const [commentSearch, setCommentSearch] = useState('');
  const [selectedGuideIds, setSelectedGuideIds] = useState<string[]>([]);
  const [editingAuthorGuideId, setEditingAuthorGuideId] = useState<string | null>(null);
  const [editingAuthorName, setEditingAuthorName] = useState('');
  const [editingAuthorPhoto, setEditingAuthorPhoto] = useState('');
  const [savingAuthorGuideId, setSavingAuthorGuideId] = useState<string | null>(null);
  const [selectedCommentIds, setSelectedCommentIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Temporary suspension modal/card
  const [suspendingUser, setSuspendingUser] = useState<UserPublicProfile | null>(null);
  const [suspendDuration, setSuspendDuration] = useState<'1d' | '7d' | '30d' | 'perm'>('7d');
  const [suspendReason, setSuspendReason] = useState('');

  // Granular Moderator Permissions editor
  const [editingModPermsUser, setEditingModPermsUser] = useState<UserPublicProfile | null>(null);
  const [modPermsDraft, setModPermsDraft] = useState<ModeratorPermissions>(
    DEFAULT_MODERATOR_PERMISSIONS,
  );
  const [savingModPerms, setSavingModPerms] = useState(false);

  // Quick search & User dossier drawer
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [dossierUserId, setDossierUserId] = useState<string | null>(null);

  // Expanded site controls editor
  const [siteControlsForm, setSiteControlsForm] = useState<SiteControlsFormState>({
    announcement: siteSettings?.announcement || '',
    announcementTone: siteSettings?.announcementTone || 'info',
    announcementLink: siteSettings?.announcementLink || '',
    announcementStartsAt: siteSettings?.announcementStartsAt || '',
    announcementEndsAt: siteSettings?.announcementEndsAt || '',
    allowCommunityVehicles: siteSettings?.allowCommunityVehicles ?? true,
    maintenanceNotice: siteSettings?.maintenanceNotice ?? false,
    readOnlyMode: Boolean(siteSettings?.readOnlyMode),
    pauseNewGuides: Boolean(siteSettings?.pauseNewGuides),
    pauseNewComments: Boolean(siteSettings?.pauseNewComments),
    pauseNewQuestions: Boolean(siteSettings?.pauseNewQuestions),
    featuredGuideIds: siteSettings?.featuredGuideIds || [],
    contactEmail: siteSettings?.contactEmail || '',
    safetyNotice: siteSettings?.safetyNotice || '',
    blockedTermsText: (siteSettings?.blockedTerms || []).join('\n'),
    requireApprovalNewUsers: Boolean(siteSettings?.requireApprovalNewUsers),
    newUserApprovalDays: siteSettings?.newUserApprovalDays ?? 7,
    approvalFlaggedKeywordsText: (siteSettings?.approvalFlaggedKeywords || []).join('\n'),
    newMemberDailyGuideCap: siteSettings?.newMemberDailyGuideCap ?? 0,
    newMemberCapDays: siteSettings?.newMemberCapDays ?? 7,
    blockedEmailDomainsText: (siteSettings?.blockedEmailDomains || []).join('\n'),
    flagExternalLinks: Boolean(siteSettings?.flagExternalLinks),
    preventDuplicatePosts: siteSettings?.preventDuplicatePosts !== false,
    heroHeadline: siteSettings?.heroHeadline || '',
    heroSubtitle: siteSettings?.heroSubtitle || '',
    showLeaderboardSection: siteSettings?.showLeaderboardSection !== false,
    showWalletSavings: siteSettings?.showWalletSavings !== false,
    termsOverride: siteSettings?.termsOverride || '',
    privacyOverride: siteSettings?.privacyOverride || '',
    brandAccentPreset: siteSettings?.brandAccentPreset || 'orange',
    heroImageUrl: siteSettings?.heroImageUrl || '',
    footerTagline: siteSettings?.footerTagline || '',
    guideCollectionsJson: siteSettings?.guideCollectionsJson || '[]',
    scheduledSwitchesJson: siteSettings?.scheduledSwitchesJson || '[]',
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedNote, setSettingsSavedNote] = useState<string | null>(null);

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

  // Legacy /uploads/* photo migration from published site into Firestore
  const [publishedOriginInput, setPublishedOriginInput] = useState(() => {
    try {
      return window.localStorage.getItem('torquebay_published_origin') || '';
    } catch {
      return '';
    }
  });
  const [migratingPhotos, setMigratingPhotos] = useState(false);
  const [migratingCloudPhotos, setMigratingCloudPhotos] = useState(false);

  const legacyPhotoGuides = useMemo(
    () => guides.filter((g) => g.photos.some((p) => isLegacyLocalUploadUrl(p.url))),
    [guides],
  );

  const firestorePhotoGuides = useMemo(
    () => guides.filter((g) => g.photos.some((p) => isMediaRef(p.url))),
    [guides],
  );

  const firestoreAvatarUsers = useMemo(
    () => users.filter((u) => isMediaRef(u.photoUrl)),
    [users],
  );

  const brokenGuideMediaCount = useMemo(
    () =>
      guides.reduce(
        (sum, g) =>
          sum + g.photos.filter((p) => isLegacyLocalUploadUrl(p.url) || isMediaRef(p.url)).length,
        0,
      ),
    [guides],
  );

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [
        data,
        nextTrash,
        nextQueue,
        nextTemplates,
        nextAppeals,
        nextRules,
        nextBadges,
        nextSnapshots,
        nextNotes,
        nextTags,
        nextSignups,
      ] = await Promise.all([
        adminFetchDashboardData(),
        fetchTrashItems().catch(() => [] as AdminTrashItem[]),
        fetchApprovalQueue().catch(() => [] as ApprovalQueueItem[]),
        fetchModerationTemplates().catch(() => [] as ModerationTemplate[]),
        fetchAllAppeals().catch(() => [] as MemberAppeal[]),
        fetchEscalationRules().catch(() => [] as EscalationRule[]),
        fetchAllCustomBadges().catch(() => [] as CustomBadgeAward[]),
        fetchLeaderboardSnapshots().catch(() => [] as LeaderboardSnapshot[]),
        fetchStaffNotes().catch(() => [] as StaffNote[]),
        fetchContentQualityTags().catch(() => [] as ContentQualityTagRecord[]),
        fetchSignupEvents().catch(() => [] as SignupEvent[]),
      ]);
      setUsers(data.users);
      setPrivateUsers(data.privateUsers);
      setAdmins(data.admins);
      setModerators(data.moderators);
      setComments(data.comments);
      setReports(data.reports);
      setMediaCleanupQueue(data.mediaCleanupQueue);
      setHelpQuestions(data.helpQuestions);
      setHelpAnswers(data.helpAnswers);
      setWalletSavings(data.walletSavings);
      setAuditLogs(data.auditLogs);
      setCounts(data.counts);
      setTrashItems(nextTrash);
      setApprovalQueue(nextQueue);
      setModerationTemplates(nextTemplates);
      setAppeals(nextAppeals);
      setEscalationRules(nextRules);
      setCustomBadges(nextBadges);
      setLbSnapshots(nextSnapshots);
      setStaffNotes(nextNotes);
      setQualityTags(nextTags);
      setSignupEvents(nextSignups);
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
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (siteSettings) {
      setSiteControlsForm({
        announcement: siteSettings.announcement,
        announcementTone: siteSettings.announcementTone || 'info',
        announcementLink: siteSettings.announcementLink || '',
        announcementStartsAt: siteSettings.announcementStartsAt || '',
        announcementEndsAt: siteSettings.announcementEndsAt || '',
        allowCommunityVehicles: siteSettings.allowCommunityVehicles,
        maintenanceNotice: siteSettings.maintenanceNotice,
        readOnlyMode: Boolean(siteSettings.readOnlyMode),
        pauseNewGuides: Boolean(siteSettings.pauseNewGuides),
        pauseNewComments: Boolean(siteSettings.pauseNewComments),
        pauseNewQuestions: Boolean(siteSettings.pauseNewQuestions),
        featuredGuideIds: siteSettings.featuredGuideIds || [],
        contactEmail: siteSettings.contactEmail || '',
        safetyNotice: siteSettings.safetyNotice || '',
        blockedTermsText: (siteSettings.blockedTerms || []).join('\n'),
        requireApprovalNewUsers: Boolean(siteSettings.requireApprovalNewUsers),
        newUserApprovalDays: siteSettings.newUserApprovalDays ?? 7,
        approvalFlaggedKeywordsText: (siteSettings.approvalFlaggedKeywords || []).join('\n'),
        newMemberDailyGuideCap: siteSettings.newMemberDailyGuideCap ?? 0,
        newMemberCapDays: siteSettings.newMemberCapDays ?? 7,
        blockedEmailDomainsText: (siteSettings.blockedEmailDomains || []).join('\n'),
        flagExternalLinks: Boolean(siteSettings.flagExternalLinks),
        preventDuplicatePosts: siteSettings.preventDuplicatePosts !== false,
        heroHeadline: siteSettings.heroHeadline || '',
        heroSubtitle: siteSettings.heroSubtitle || '',
        showLeaderboardSection: siteSettings.showLeaderboardSection !== false,
        showWalletSavings: siteSettings.showWalletSavings !== false,
        termsOverride: siteSettings.termsOverride || '',
        privacyOverride: siteSettings.privacyOverride || '',
        brandAccentPreset: siteSettings.brandAccentPreset || 'orange',
        heroImageUrl: siteSettings.heroImageUrl || '',
        footerTagline: siteSettings.footerTagline || '',
        guideCollectionsJson: siteSettings.guideCollectionsJson || '[]',
        scheduledSwitchesJson: siteSettings.scheduledSwitchesJson || '[]',
      });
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
    const base = !q
      ? guides
      : guides.filter(
          (g) =>
            g.title.toLowerCase().includes(q) ||
            g.vehicleLabel.toLowerCase().includes(q) ||
            g.authorName.toLowerCase().includes(q),
        );
    if (guideSortMode === 'newest') return base;
    return [...base].sort((a, b) => {
      const sa = guideFeedbackMap.get(a.id);
      const sb = guideFeedbackMap.get(b.id);
      if (guideSortMode === 'highest-helpful') {
        const pa = sa?.helpfulPct ?? -1;
        const pb = sb?.helpfulPct ?? -1;
        if (pb !== pa) return pb - pa;
        return (sb?.totalVotes || 0) - (sa?.totalVotes || 0);
      }
      if (guideSortMode === 'most-negative') {
        return (sb?.notHelpfulVotes || 0) - (sa?.notHelpfulVotes || 0);
      }
      // poor-feedback: prioritize guides with lowest helpful % and negative votes
      const scoreA = (sa?.notHelpfulVotes || 0) * 10 + (sa?.helpfulPct !== null && sa?.helpfulPct !== undefined ? 100 - sa.helpfulPct : 0);
      const scoreB = (sb?.notHelpfulVotes || 0) * 10 + (sb?.helpfulPct !== null && sb?.helpfulPct !== undefined ? 100 - sb.helpfulPct : 0);
      return scoreB - scoreA;
    });
  }, [guides, guideSearch, guideSortMode, guideFeedbackMap]);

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
            This dashboard is restricted strictly to verified WrenchItGuide administrators.
          </p>
        </div>
      </div>
    );
  }

  async function recordAudit(
    action: string,
    targetType: string,
    targetId: string,
    targetLabel?: string,
    details?: string,
  ) {
    if (!firebaseUser) return;
    const saved = await logStaffAction({
      actorId: firebaseUser.uid,
      actorName: profile?.username || 'Admin',
      actorRole: 'admin',
      action,
      targetType,
      targetId,
      targetLabel,
      details,
    });
    if (saved) {
      setAuditLogs((prev) => [saved, ...prev]);
    }
  }

  async function handleSaveSiteControls() {
    if (!firebaseUser) return;
    setSavingSettings(true);
    setSettingsSavedNote(null);
    setStatusMsg(null);
    setErrorMsg(null);
    const parsedBlockedTerms = normalizeBlockedTerms(
      siteControlsForm.blockedTermsText.split(/[\n,]+/g).map((t) => t.trim()),
    );
    const parsedFlaggedKeywords = normalizeBlockedTerms(
      siteControlsForm.approvalFlaggedKeywordsText.split(/[\n,]+/g).map((t) => t.trim()),
    );
    const parsedBlockedDomains = normalizeDomainList(
      siteControlsForm.blockedEmailDomainsText.split(/[\n,]+/g).map((t) => t.trim()),
    );
    try {
      await adminSaveSiteSettings(
        {
          announcement: siteControlsForm.announcement,
          announcementTone: siteControlsForm.announcementTone,
          announcementLink: siteControlsForm.announcementLink,
          announcementStartsAt: siteControlsForm.announcementStartsAt,
          announcementEndsAt: siteControlsForm.announcementEndsAt,
          allowCommunityVehicles: siteControlsForm.allowCommunityVehicles,
          maintenanceNotice: siteControlsForm.maintenanceNotice,
          readOnlyMode: siteControlsForm.readOnlyMode,
          pauseNewGuides: siteControlsForm.pauseNewGuides,
          pauseNewComments: siteControlsForm.pauseNewComments,
          pauseNewQuestions: siteControlsForm.pauseNewQuestions,
          featuredGuideIds: siteControlsForm.featuredGuideIds,
          contactEmail: siteControlsForm.contactEmail,
          safetyNotice: siteControlsForm.safetyNotice,
          blockedTerms: parsedBlockedTerms,
          requireApprovalNewUsers: siteControlsForm.requireApprovalNewUsers,
          newUserApprovalDays: siteControlsForm.newUserApprovalDays,
          approvalFlaggedKeywords: parsedFlaggedKeywords,
          newMemberDailyGuideCap: siteControlsForm.newMemberDailyGuideCap,
          newMemberCapDays: siteControlsForm.newMemberCapDays,
          blockedEmailDomains: parsedBlockedDomains,
          flagExternalLinks: siteControlsForm.flagExternalLinks,
          preventDuplicatePosts: siteControlsForm.preventDuplicatePosts,
          heroHeadline: siteControlsForm.heroHeadline,
          heroSubtitle: siteControlsForm.heroSubtitle,
          showLeaderboardSection: siteControlsForm.showLeaderboardSection,
          showWalletSavings: siteControlsForm.showWalletSavings,
          termsOverride: siteControlsForm.termsOverride,
          privacyOverride: siteControlsForm.privacyOverride,
          leaderboardExcludedUids: siteSettings?.leaderboardExcludedUids || [],
          brandAccentPreset: siteControlsForm.brandAccentPreset,
          heroImageUrl: siteControlsForm.heroImageUrl,
          footerTagline: siteControlsForm.footerTagline,
          guideCollectionsJson: siteControlsForm.guideCollectionsJson ?? siteSettings?.guideCollectionsJson ?? '[]',
          scheduledSwitchesJson: siteControlsForm.scheduledSwitchesJson ?? siteSettings?.scheduledSwitchesJson ?? '[]',
        },
        firebaseUser.uid,
      );
      setSiteControlsForm((prev) => ({
        ...prev,
        blockedTermsText: parsedBlockedTerms.join('\n'),
        approvalFlaggedKeywordsText: parsedFlaggedKeywords.join('\n'),
        blockedEmailDomainsText: parsedBlockedDomains.join('\n'),
      }));
      await onRefreshSettings();
      const summary = `Read-only: ${siteControlsForm.readOnlyMode ? 'ON' : 'OFF'}, Approval hold: ${siteControlsForm.requireApprovalNewUsers ? 'ON' : 'OFF'}, Daily guide cap: ${siteControlsForm.newMemberDailyGuideCap}, Blocked terms: ${parsedBlockedTerms.length}, Blocked domains: ${parsedBlockedDomains.length}`;
      await recordAudit('settings_save', 'settings', 'site', 'Site Controls', summary);
      const msg = `Site controls saved (${parsedBlockedTerms.length} spam terms, ${parsedBlockedDomains.length} blocked domains).`;
      setSettingsSavedNote(msg);
      setStatusMsg(msg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveModPermissions(e: React.FormEvent) {
    e.preventDefault();
    if (!firebaseUser || !editingModPermsUser) return;
    setSavingModPerms(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const saved = await adminUpdateModeratorPermissions(
        editingModPermsUser.uid,
        editingModPermsUser.username,
        modPermsDraft,
        firebaseUser.uid,
      );
      setModerators((prev) => ({
        ...prev,
        [editingModPermsUser.uid]: {
          ...(prev[editingModPermsUser.uid] || {
            uid: editingModPermsUser.uid,
            username: editingModPermsUser.username,
            grantedBy: firebaseUser.uid,
            createdAt: new Date().toISOString(),
          }),
          permissions: saved,
        },
      }));
      const enabledKeys = Object.entries(saved)
        .filter(([, v]) => v)
        .map(([k]) => k)
        .join(', ');
      await recordAudit(
        'moderator_permissions',
        'moderator',
        editingModPermsUser.uid,
        editingModPermsUser.username,
        enabledKeys ? `Enabled: ${enabledKeys}` : 'All permissions disabled',
      );
      setStatusMsg(`Updated moderator permissions for ${editingModPermsUser.username}.`);
      setEditingModPermsUser(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save moderator permissions.',
      );
    } finally {
      setSavingModPerms(false);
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

  async function handleMigrateLegacyPhotos(e: React.FormEvent) {
    e.preventDefault();
    const origin = publishedOriginInput.trim().replace(/\/+$/, '');
    if (!origin) {
      setErrorMsg('Enter your published website https:// URL first.');
      return;
    }
    try {
      window.localStorage.setItem('torquebay_published_origin', origin);
    } catch {
      // Ignore storage failures
    }

    setMigratingPhotos(true);
    setErrorMsg(null);
    setStatusMsg(null);

    let migratedCount = 0;
    let missingCount = 0;
    let updatedGuides = 0;
    let lastError = '';

    try {
      for (const g of legacyPhotoGuides) {
        let changed = false;
        const nextPhotos = [];
        for (const photo of g.photos) {
          if (!isLegacyLocalUploadUrl(photo.url)) {
            nextPhotos.push(photo);
            continue;
          }
          try {
            const mediaRef = await migrateLegacyUploadFromOrigin(origin, photo.url);
            migratedCount += 1;
            changed = true;
            nextPhotos.push({ ...photo, url: mediaRef });
          } catch (err) {
            missingCount += 1;
            lastError = err instanceof Error ? err.message : 'Photo not found.';
            nextPhotos.push(photo);
          }
        }
        if (changed) {
          await adminMigrateGuidePhotos(g.id, nextPhotos);
          updatedGuides += 1;
        }
      }
      await Promise.all([onRefreshCatalog(), loadAdminData()]);
      if (migratedCount > 0) {
        setStatusMsg(
          `Imported ${migratedCount} photo${migratedCount === 1 ? '' : 's'} across ${updatedGuides} guide${updatedGuides === 1 ? '' : 's'} into Google Cloud Storage.${
            missingCount > 0
              ? ` ${missingCount} photo${missingCount === 1 ? ' was' : 's were'} not found (404) at that URL.`
              : ''
          }`,
        );
      } else if (missingCount > 0) {
        setErrorMsg(
          `None of the ${missingCount} legacy photo${missingCount === 1 ? '' : 's'} could be found at ${origin} (last error: ${lastError}). Republishing cleared old temporary /uploads files, so use "Remove Unreachable Links" below or open each guide to re-upload the photo.`,
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to import legacy photos from that published URL.',
      );
    } finally {
      setMigratingPhotos(false);
    }
  }

  async function handleRemoveDeadLegacyLinks() {
    if (legacyPhotoGuides.length === 0) return;
    setMigratingPhotos(true);
    setErrorMsg(null);
    setStatusMsg(null);

    let removedCount = 0;
    let updatedGuides = 0;

    try {
      for (const g of legacyPhotoGuides) {
        const nextPhotos = [];
        let changed = false;
        for (const photo of g.photos) {
          if (!isLegacyLocalUploadUrl(photo.url)) {
            nextPhotos.push(photo);
            continue;
          }
          // Keep if the file actually exists on the current server; remove only dead 404 links
          try {
            const resp = await fetch(photo.url, { method: 'HEAD' });
            const ct = resp.headers.get('content-type') || '';
            if (resp.ok && ct.startsWith('image/')) {
              nextPhotos.push(photo);
              continue;
            }
          } catch {
            // Treat network failure as unreachable
          }
          removedCount += 1;
          changed = true;
        }
        if (changed) {
          await adminMigrateGuidePhotos(g.id, nextPhotos);
          updatedGuides += 1;
        }
      }
      await Promise.all([onRefreshCatalog(), loadAdminData()]);
      setStatusMsg(
        `Removed ${removedCount} unreachable legacy photo link${removedCount === 1 ? '' : 's'} across ${updatedGuides} guide${updatedGuides === 1 ? '' : 's'}. You can now re-upload fresh photos directly on each guide.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to clear legacy photo links.');
    } finally {
      setMigratingPhotos(false);
    }
  }

  async function handleMigrateFirestoreMediaToCloud() {
    if (firestorePhotoGuides.length === 0 && firestoreAvatarUsers.length === 0) return;
    setMigratingCloudPhotos(true);
    setErrorMsg(null);
    setStatusMsg(null);

    let migratedCount = 0;
    let updatedGuides = 0;
    let updatedAvatars = 0;

    try {
      for (const g of firestorePhotoGuides) {
        let changed = false;
        const nextPhotos = [];
        for (const photo of g.photos) {
          if (!isMediaRef(photo.url)) {
            nextPhotos.push(photo);
            continue;
          }
          const cloudUrl = await migrateFirestoreMediaToCloud(photo.url);
          migratedCount += 1;
          changed = true;
          nextPhotos.push({ ...photo, url: cloudUrl });
        }
        if (changed) {
          await adminMigrateGuidePhotos(g.id, nextPhotos);
          updatedGuides += 1;
        }
      }

      for (const u of firestoreAvatarUsers) {
        if (!isMediaRef(u.photoUrl)) continue;
        const cloudUrl = await migrateFirestoreMediaToCloud(u.photoUrl);
        await adminUpdateUser(u.uid, { photoUrl: cloudUrl });
        migratedCount += 1;
        updatedAvatars += 1;
      }

      await Promise.all([onRefreshCatalog(), loadAdminData()]);
      setStatusMsg(
        `Moved ${migratedCount} photo${migratedCount === 1 ? '' : 's'} (${updatedGuides} guide${updatedGuides === 1 ? '' : 's'}, ${updatedAvatars} avatar${updatedAvatars === 1 ? '' : 's'}) from Firestore into Google Cloud Storage.`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to migrate Firestore photos to Google Cloud Storage.',
      );
    } finally {
      setMigratingCloudPhotos(false);
    }
  }

  async function handleDeleteQueuedMedia(item: MediaCleanupItem) {
    setErrorMsg(null);
    setStatusMsg(null);
    setCleanupBusyId(item.id);
    try {
      const outcome = await deleteStoredMediaWithStatus(item.mediaUrl);
      if (outcome.status === 'failed') {
        setErrorMsg(
          `Could not delete file for "${item.guideTitle}": ${outcome.reason || 'Storage error.'}`,
        );
        return;
      }
      await deleteMediaCleanupQueueItem(item.id);
      setMediaCleanupQueue((prev) => prev.filter((q) => q.id !== item.id));
      setStatusMsg(
        outcome.status === 'not_found'
          ? `File for "${item.guideTitle}" was already removed from storage. Cleared notification.`
          : `Deleted orphaned file for "${item.guideTitle}" from storage.`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to delete queued storage file.',
      );
    } finally {
      setCleanupBusyId(null);
    }
  }

  async function handleDismissQueuedMedia(item: MediaCleanupItem) {
    setErrorMsg(null);
    setStatusMsg(null);
    setCleanupBusyId(item.id);
    try {
      await deleteMediaCleanupQueueItem(item.id);
      setMediaCleanupQueue((prev) => prev.filter((q) => q.id !== item.id));
      setStatusMsg(`Dismissed storage cleanup notice for "${item.guideTitle}".`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to dismiss cleanup notification.',
      );
    } finally {
      setCleanupBusyId(null);
    }
  }

  async function handleDeleteAllQueuedMedia() {
    if (mediaCleanupQueue.length === 0) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setCleanupBulkBusy(true);
    let deletedCount = 0;
    let alreadyGoneCount = 0;
    let failedCount = 0;
    const removedIds = new Set<string>();
    try {
      for (const item of mediaCleanupQueue) {
        try {
          const outcome = await deleteStoredMediaWithStatus(item.mediaUrl);
          if (outcome.status === 'failed') {
            failedCount += 1;
            continue;
          }
          await deleteMediaCleanupQueueItem(item.id);
          removedIds.add(item.id);
          if (outcome.status === 'not_found') {
            alreadyGoneCount += 1;
          } else {
            deletedCount += 1;
          }
        } catch {
          failedCount += 1;
        }
      }
      if (removedIds.size > 0) {
        setMediaCleanupQueue((prev) => prev.filter((q) => !removedIds.has(q.id)));
      }
      const summaryParts: string[] = [];
      if (deletedCount > 0) {
        summaryParts.push(`${deletedCount} deleted from storage`);
      }
      if (alreadyGoneCount > 0) {
        summaryParts.push(`${alreadyGoneCount} already removed`);
      }
      if (summaryParts.length > 0) {
        setStatusMsg(`Storage cleanup complete: ${summaryParts.join(', ')}.`);
      }
      if (failedCount > 0) {
        setErrorMsg(
          `${failedCount} file${failedCount === 1 ? '' : 's'} could not be deleted and stayed in the queue.`,
        );
      }
    } finally {
      setCleanupBulkBusy(false);
    }
  }

  async function handleConfirmSuspend(e: React.FormEvent) {
    e.preventDefault();
    if (!suspendingUser) return;
    setErrorMsg(null);
    setStatusMsg(null);
    let suspendedUntil = '';
    if (suspendDuration !== 'perm') {
      const days = suspendDuration === '1d' ? 1 : suspendDuration === '7d' ? 7 : 30;
      suspendedUntil = new Date(Date.now() + days * 86400000).toISOString();
    }
    try {
      await adminUpdateUser(suspendingUser.uid, {
        isSuspended: true,
        suspendedUntil,
        suspensionReason: suspendReason.trim(),
      });
      await recordAudit(
        'user_suspend',
        'user',
        suspendingUser.uid,
        suspendingUser.username,
        `${suspendedUntil ? `Until ${new Date(suspendedUntil).toLocaleDateString()}` : 'Permanent'}${suspendReason.trim() ? ` — ${suspendReason.trim()}` : ''}`,
      );
      setStatusMsg(
        suspendedUntil
          ? `Suspended ${suspendingUser.username} until ${new Date(suspendedUntil).toLocaleDateString()}.`
          : `Permanently suspended ${suspendingUser.username}.`,
      );
      setSuspendingUser(null);
      setSuspendReason('');
      await loadAdminData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to suspend user.');
    }
  }

  async function handleBulkDeleteSelectedGuides() {
    if (selectedGuideIds.length === 0 || !firebaseUser) return;
    const targets = guides.filter((g) => selectedGuideIds.includes(g.id));
    if (targets.length === 0) return;
    setBulkBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      for (const g of targets) {
        await archiveToTrash({
          itemType: 'guide',
          itemId: g.id,
          itemTitle: g.title,
          parentId: g.problemId,
          snapshot: g,
          deletedBy: firebaseUser.uid,
          deletedByName: profile?.username || 'Admin',
          reason: 'Bulk deleted via Admin Console',
        });
      }
      const res = await adminBulkDeleteGuides(targets, {
        uid: firebaseUser.uid,
        name: profile?.username || 'Admin',
      });
      await recordAudit(
        'guide_bulk_delete',
        'guides',
        'bulk',
        `${res.deletedCount} guides`,
        targets.map((g) => g.title).slice(0, 5).join('; '),
      );
      setSelectedGuideIds([]);
      await Promise.all([onRefreshCatalog(), loadAdminData()]);
      setStatusMsg(
        res.queuedForCleanup > 0
          ? `Moved ${res.deletedCount} guide(s) to 30-day Trash Bin. ${res.queuedForCleanup} file(s) queued for storage cleanup.`
          : `Moved ${res.deletedCount} guide(s) to 30-day Trash Bin.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to bulk delete guides.');
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleBulkDeleteSelectedComments() {
    if (selectedCommentIds.length === 0 || !firebaseUser) return;
    const targets = comments.filter((c) => selectedCommentIds.includes(c.id));
    if (targets.length === 0) return;
    setBulkBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      for (const c of targets) {
        await archiveToTrash({
          itemType: 'comment',
          itemId: c.id,
          itemTitle: `Comment by ${c.authorName}: ${c.body.slice(0, 60)}`,
          parentId: c.guideId,
          snapshot: c,
          deletedBy: firebaseUser.uid,
          deletedByName: profile?.username || 'Admin',
          reason: 'Bulk deleted via Admin Console',
        });
      }
      const deleted = await adminBulkDeleteComments(targets);
      await recordAudit(
        'comment_bulk_delete',
        'comments',
        'bulk',
        `${deleted} comments`,
        `Removed ${deleted} comment(s)`,
      );
      setSelectedCommentIds([]);
      await Promise.all([onRefreshCatalog(), loadAdminData()]);
      setStatusMsg(`Moved ${deleted} comment${deleted === 1 ? '' : 's'} to 30-day Trash Bin.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to bulk delete comments.');
    } finally {
      setBulkBusy(false);
    }
  }

  const filteredComments = comments.filter((c) => {
    const q = commentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.body.toLowerCase().includes(q) ||
      c.authorName.toLowerCase().includes(q) ||
      c.guideId.toLowerCase().includes(q)
    );
  });

  const allVisibleGuidesSelected =
    filteredGuides.length > 0 && filteredGuides.every((g) => selectedGuideIds.includes(g.id));
  const allVisibleCommentsSelected =
    filteredComments.length > 0 &&
    filteredComments.every((c) => selectedCommentIds.includes(c.id));

  const verifiedMechCount = users.filter((u) => u.isVerifiedMechanic).length;
  const openReportsCount = reports.filter((r) => r.status === 'open').length;
  const openDmReportsCount = reports.filter(
    (r) => r.status === 'open' && r.targetType === 'dm_message',
  ).length;
  const openHelpCount = helpQuestions.filter((q) => q.status === 'open').length;
  const pendingCleanupCount = mediaCleanupQueue.length;
  const pendingApprovalCount = approvalQueue.filter((q) => q.status === 'pending').length;
  const openAppealsCount = appeals.filter((a) => a.status === 'open').length;
  const unreadSignupAlertsCount = signupEvents.filter((e) => !e.isReadByAdmin).length;
  const trashCount = trashItems.length;
  const navGroups: Array<{
    group: string;
    items: Array<{
      id: AdminSection;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      alert?: boolean;
    }>;
  }> = [
    {
      group: 'Overview',
      items: [
        { id: 'overview', label: 'Overview & Trends', icon: Database },
        { id: 'weekly-digest', label: 'Health Digest', icon: FileBarChart2 },
        {
          id: 'signup-alerts',
          label:
            unreadSignupAlertsCount > 0
              ? `Signup Alerts (${unreadSignupAlertsCount})`
              : 'Signup Alerts',
          icon: UserPlus,
          alert: unreadSignupAlertsCount > 0,
        },
        { id: 'garage-insights', label: 'Garage Insights', icon: BarChart3 },
      ],
    },
    {
      group: 'Moderation',
      items: [
        {
          id: 'reports',
          label: openReportsCount > 0 ? `Reports Queue (${openReportsCount})` : 'Reports Queue',
          icon: Flag,
          alert: openReportsCount > 0,
        },
        {
          id: 'dm-moderation',
          label:
            openDmReportsCount > 0 ? `DMs & Blocks (${openDmReportsCount})` : 'DMs & Blocks',
          icon: MessageSquare,
          alert: openDmReportsCount > 0,
        },
        {
          id: 'appeals',
          label: openAppealsCount > 0 ? `Appeals Inbox (${openAppealsCount})` : 'Appeals Inbox',
          icon: Inbox,
          alert: openAppealsCount > 0,
        },
        { id: 'escalation', label: 'Escalation Rules', icon: Zap },
        { id: 'rule-tester', label: 'Rule Tester', icon: FlaskConical },
        { id: 'staff-perms', label: 'Staff Permissions', icon: ShieldCheck },
        { id: 'staff-notes', label: 'Staff Notes & Tags', icon: Lock },
        { id: 'badges-lb', label: 'Badges & Leaderboard', icon: Trophy },
        {
          id: 'approval-queue',
          label:
            pendingApprovalCount > 0
              ? `Approval Queue (${pendingApprovalCount})`
              : 'Approval Queue',
          icon: ClipboardCheck,
          alert: pendingApprovalCount > 0,
        },
        {
          id: 'trash-bin',
          label: trashCount > 0 ? `Trash Bin (${trashCount})` : 'Trash Bin (30d)',
          icon: Trash2,
        },
        { id: 'templates', label: 'Saved Templates', icon: FileText },
        { id: 'mod-sla', label: 'Mod SLA & Workload', icon: Activity },
        {
          id: 'storage-cleanup',
          label:
            pendingCleanupCount > 0
              ? `Storage Cleanup (${pendingCleanupCount})`
              : 'Storage Cleanup',
          icon: HardDrive,
          alert: pendingCleanupCount > 0,
        },
        {
          id: 'help-qa',
          label: openHelpCount > 0 ? `Needs Help (${openHelpCount})` : 'Needs Help Q&A',
          icon: HelpCircle,
        },
        { id: 'wallet-savings', label: 'Wallet Savings', icon: DollarSign },
        { id: 'users', label: 'Users & Roles', icon: Users },
        { id: 'broadcast', label: 'Send Notice', icon: Megaphone },
      ],
    },
    {
      group: 'Catalog',
      items: [
        { id: 'vehicles', label: 'Vehicles', icon: Car },
        { id: 'problems', label: 'Problems', icon: Wrench },
        { id: 'guides', label: 'Repair Guides', icon: BookOpen },
        { id: 'guide-writer', label: 'AI Guide Writer', icon: Sparkles },
        { id: 'articles', label: 'Learning Center', icon: GraduationCap },
        { id: 'parts-tools', label: 'Parts & Tools', icon: Wrench },
        { id: 'collections', label: 'Guide Collections', icon: BookMarked },
        { id: 'bulk-actions', label: 'Bulk Manager', icon: CheckSquare },
        { id: 'comments', label: 'Q&A Comments', icon: MessageSquare },
        { id: 'duplicates', label: 'Duplicate Detector', icon: Sparkles },
        { id: 'content-gaps', label: 'Gaps & CSV Import', icon: AlertCircle },
        { id: 'seo-health', label: 'Content & SEO', icon: Globe },
      ],
    },
    {
      group: 'System',
      items: [
        { id: 'settings', label: 'Site Controls', icon: SlidersHorizontal },
        { id: 'scheduled-switches', label: 'Scheduled Switches', icon: CalendarClock },
        {
          id: 'view-as',
          label: viewAsRole.mode !== 'off' ? 'View As (Active)' : 'View As Preview',
          icon: Eye,
          alert: viewAsRole.mode !== 'off',
        },
        { id: 'audit-log', label: 'Audit Log', icon: History },
        { id: 'engagement-analytics', label: 'Engagement Analytics', icon: BarChart3 },
        { id: 'photo-assistant-admin', label: 'AI Photo Assistant', icon: Camera },
        { id: 'newsletter', label: 'Newsletter Signups', icon: Mail },
        { id: 'data-health', label: 'Data Health & Sync', icon: Activity },
        { id: 'backups', label: 'Backups & Exports', icon: Download },
      ],
    },
    {
      group: 'Website Design',
      items: [{ id: 'theme-manager', label: 'Theme Manager', icon: Palette }],
    },
    {
      group: 'Layout & Site',
      items: [
        { id: 'homepage-builder', label: 'Homepage Builder', icon: LayoutGrid },
        { id: 'nav-branding', label: 'Nav, Branding & Gate', icon: Wrench },
        { id: 'feature-flags', label: 'Flags, Limits & Safety', icon: SlidersHorizontal },
        { id: 'verification-queue', label: 'Mechanic Verify & GDPR', icon: BadgeCheck },
      ],
    },
    {
      group: 'Knowledge Editors',
      items: [
        { id: 'diagnostic-editor', label: 'Diagnostic Topics', icon: Activity },
        { id: 'obd-editor', label: 'OBD-II Dictionary', icon: Cpu },
        { id: 'interval-editor', label: 'Maintenance Intervals', icon: CalendarClock },
        { id: 'faq-glossary', label: 'FAQ & Glossary', icon: BookOpen },
        { id: 'revisions-linker', label: 'Parts Linker & History', icon: Link2 },
      ],
    },
    {
      group: 'SEO & Growth',
      items: [
        { id: 'url-redirects', label: 'URL Redirects (301/302)', icon: ArrowRightLeft },
        { id: 'seo-overrides', label: 'Meta & Sitemap Rules', icon: Globe },
        { id: 'link-scanner', label: 'Broken Link Scanner', icon: Link2Off },
        { id: 'targeted-announcements', label: 'Announcements & Popups', icon: Megaphone },
        { id: 'polls-requests', label: 'Polls & Feature Board', icon: Vote },
        { id: 'lb-campaigns', label: 'Scoring & Campaigns', icon: Trophy },
      ],
    },
    {
      group: 'Monetization & Ops',
      items: [
        { id: 'affiliate-ads', label: 'Affiliates & Ad Slots', icon: DollarSign },
        { id: 'quota-webhooks', label: 'Quota & Webhooks', icon: Webhook },
        { id: 'support-inbox', label: 'Support Ticket Inbox', icon: Inbox },
        { id: 'legal-changelog', label: 'Legal & Changelog', icon: FileText },
        { id: 'find-replace', label: 'Bulk Find & Replace', icon: Replace },
      ],
    },
  ];

  const flatNavItems = navGroups.flatMap((g) =>
    g.items.map((item) => ({ id: item.id, label: item.label, group: g.group })),
  );

  const dossierUser = dossierUserId
    ? users.find((u) => u.uid === dossierUserId) || null
    : null;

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
          <button
            type="button"
            onClick={() => setQuickSearchOpen(true)}
            className="inline-flex items-center gap-2 min-h-[42px] px-3.5 rounded-xl bg-[#0B0D10] hover:bg-[#1A202C] border border-white/15 text-xs font-semibold text-slate-200 whitespace-nowrap transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4 text-orange-400" />
            <span>Quick Search</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white/10 rounded text-slate-300">
              Ctrl K
            </kbd>
          </button>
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

      {pendingCleanupCount > 0 && section !== 'storage-cleanup' && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-amber-200">
                {pendingCleanupCount} orphaned{' '}
                {pendingCleanupCount === 1 ? 'file awaits' : 'files await'} storage deletion
              </div>
              <p className="text-xs text-amber-100/80 leading-relaxed">
                A moderator deleted content containing photos or media files they did not have
                permission to remove from Google Cloud Storage.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSection('storage-cleanup')}
            className="min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-orange-400 text-slate-950 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Review &amp; Delete Files
          </button>
        </div>
      )}

      {(healthAlerts.length > 0 || brokenGuideMediaCount > 0) && (
        <div className="bg-rose-500/10 border border-rose-500/35 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <div className="text-sm font-semibold text-rose-200">
                System Health &amp; Media Alerts
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-rose-100/85">
                {brokenGuideMediaCount > 0 && (
                  <span>
                    {brokenGuideMediaCount} legacy/unmigrated guide{' '}
                    {brokenGuideMediaCount === 1 ? 'photo ref' : 'photo refs'} detected
                  </span>
                )}
                {healthAlerts.filter((a) => a.kind === 'quota').length > 0 && (
                  <span>
                    {healthAlerts.filter((a) => a.kind === 'quota').length} Firestore quota warning
                    {healthAlerts.filter((a) => a.kind === 'quota').length === 1 ? '' : 's'}
                  </span>
                )}
                {healthAlerts.filter((a) => a.kind === 'upload_failure').length > 0 && (
                  <span>
                    {healthAlerts.filter((a) => a.kind === 'upload_failure').length} failed media
                    upload
                    {healthAlerts.filter((a) => a.kind === 'upload_failure').length === 1 ? '' : 's'}
                  </span>
                )}
              </div>
              {healthAlerts[0] && (
                <p className="text-[11px] text-rose-200/75 truncate">
                  Latest: {healthAlerts[0].message}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSection('data-health')}
              className="min-h-[38px] px-3.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-xs font-semibold text-rose-100 whitespace-nowrap transition-colors cursor-pointer"
            >
              Data Health &amp; Sync
            </button>
            {healthAlerts.length > 0 && (
              <button
                type="button"
                onClick={() => clearAdminHealthAlerts()}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#0B0D10] hover:bg-white/10 border border-white/15 text-xs font-semibold text-slate-200 whitespace-nowrap transition-colors cursor-pointer"
              >
                Dismiss Alerts
              </button>
            )}
          </div>
        </div>
      )}

      {/* Workspace Split: Sidebar Tabs + Main Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 min-w-0 max-w-full bg-[#131720] border border-white/10 rounded-2xl p-2 lg:p-3 flex lg:flex-col gap-2 lg:gap-3 overflow-x-auto lg:overflow-x-visible">
          {/* Sidebar Search */}
          <div className="relative hidden lg:block">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Filter admin tools..."
              aria-label="Filter admin tools"
              className="w-full min-h-[36px] pl-8 pr-8 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500/60"
            />
            {navSearch && (
              <button
                type="button"
                onClick={() => setNavSearch('')}
                aria-label="Clear sidebar filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Pinned Favorites */}
          {(() => {
            const allItems = navGroups.flatMap((g) => g.items);
            const normalizedSearch = navSearch.trim().toLowerCase();
            const pinnedItems = !normalizedSearch
              ? pinnedSections
                  .map((id) => allItems.find((item) => item.id === id))
                  .filter((item): item is (typeof allItems)[number] => Boolean(item))
              : [];
            if (pinnedItems.length === 0) return null;
            return (
              <div className="hidden lg:flex lg:flex-col gap-1 pb-2 border-b border-white/10">
                <div className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-400/90 flex items-center gap-1.5">
                  <Pin className="w-3 h-3" />
                  Pinned
                </div>
                {pinnedItems.map((tab) => {
                  const Icon = tab.icon;
                  const active = section === tab.id;
                  return (
                    <div key={`pin-${tab.id}`} className="group flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSection(tab.id)}
                        className={`flex-1 min-w-0 min-h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-xs sm:text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-600 text-white'
                            : tab.alert
                              ? 'bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                              : 'text-slate-300 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{tab.label}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePinnedSection(tab.id)}
                        title="Unpin"
                        aria-label={`Unpin ${tab.label}`}
                        className="p-1.5 rounded-lg text-amber-400 hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {navGroups.map((group) => {
            const normalizedSearch = navSearch.trim().toLowerCase();
            const visibleItems = normalizedSearch
              ? group.items.filter(
                  (item) =>
                    item.label.toLowerCase().includes(normalizedSearch) ||
                    group.group.toLowerCase().includes(normalizedSearch),
                )
              : group.items;
            if (visibleItems.length === 0) return null;
            const containsActive = visibleItems.some((item) => item.id === section);
            const isCollapsed =
              !normalizedSearch && !containsActive && collapsedGroups.includes(group.group);

            return (
              <div key={group.group} className="flex lg:flex-col gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleGroupCollapsed(group.group)}
                  className="hidden lg:flex items-center justify-between w-full px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-300 hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <span>{group.group}</span>
                  {isCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
                <div className={`flex lg:flex-col gap-1 ${isCollapsed ? 'lg:hidden' : ''}`}>
                  {visibleItems.map((tab) => {
                    const Icon = tab.icon;
                    const active = section === tab.id;
                    const pinned = pinnedSections.includes(tab.id);
                    return (
                      <div key={tab.id} className="group flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSection(tab.id)}
                          className={`flex-1 min-w-0 min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            active
                              ? 'bg-blue-600 text-white'
                              : tab.alert
                                ? 'bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                                : 'text-slate-300 hover:bg-white/5 hover:text-white'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{tab.label}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => togglePinnedSection(tab.id)}
                          title={pinned ? 'Unpin' : 'Pin to top'}
                          aria-label={pinned ? `Unpin ${tab.label}` : `Pin ${tab.label}`}
                          className={`hidden lg:inline-flex p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                            pinned
                              ? 'text-amber-400 hover:bg-white/10'
                              : 'text-slate-600 opacity-0 group-hover:opacity-100 hover:text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </aside>

        <div className="lg:col-span-9 min-w-0 space-y-6">
          <Suspense
            fallback={
              <div className="bg-[#131720] border border-white/10 rounded-2xl p-8 flex items-center justify-center gap-2.5 text-xs text-slate-400">
                <RefreshCw className="w-4 h-4 animate-spin text-blue-400" />
                <span>Loading admin panel...</span>
              </div>
            }
          >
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

              {/* Growth & Activity Trends */}
              <AdminGrowthAnalytics
                users={users}
                guides={guides}
                helpQuestions={helpQuestions}
                helpAnswers={helpAnswers}
                reports={reports}
                onOpenUser={(u) => setDossierUserId(u.uid)}
                onOpenHelpTab={() => setSection('help-qa')}
              />

              {/* Maintenance Actions */}
              <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-4">
                <h2 className="text-base font-semibold text-white">Database Maintenance</h2>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      setStatusMsg(null);
                      await seedStarterCatalogIfNeeded(firebaseUser.uid, true);
                      await backfillGuideSummaries();
                      await Promise.all([onRefreshCatalog(), loadAdminData()]);
                      setStatusMsg('Added any missing starter items and rebuilt the summary index without deleting or overwriting existing guides.');
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Add Missing Starter Items (No Deletes)
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      setStatusMsg(null);
                      setErrorMsg(null);
                      try {
                        const result = await restoreMissingCoilMisfireGuide(firebaseUser.uid);
                        await Promise.all([onRefreshCatalog(), loadAdminData()]);
                        setStatusMsg(
                          result === 'restored'
                            ? 'Restored the 2.0T Ignition Coil Pack (P0300 / P0301) guide to Firestore and its summary index.'
                            : result === 'indexed'
                              ? 'The 2.0T Ignition Coil Pack (P0300 / P0301) guide was still in Firestore; rebuilt its missing summary entry.'
                              : 'The 2.0T Ignition Coil Pack (P0300 / P0301) guide is already present and indexed in Firestore.',
                        );
                      } catch (err) {
                        setErrorMsg(err instanceof Error ? err.message : 'Failed to restore coil misfire guide.');
                      }
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-200 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Restore P0300 Coil Guide
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      setStatusMsg(null);
                      setErrorMsg(null);
                      try {
                        const result = await backfillGuideSummaries();
                        await onRefreshCatalog();
                        setStatusMsg(`Built lightweight card summaries for ${result.indexed} repair guide${result.indexed === 1 ? '' : 's'}.`);
                      } catch (err) {
                        setErrorMsg(err instanceof Error ? err.message : 'Failed to build guide summary index.');
                      }
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Rebuild Guide Summary Index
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

              {(firestorePhotoGuides.length > 0 || firestoreAvatarUsers.length > 0) && (
                <div className="bg-[#131720] border border-blue-500/35 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-blue-200">
                      Firestore Photos Ready for Google Cloud (
                      {firestorePhotoGuides.reduce(
                        (sum, g) => sum + g.photos.filter((p) => isMediaRef(p.url)).length,
                        0,
                      ) + firestoreAvatarUsers.length}
                      )
                    </h2>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Move remaining <code className="text-blue-300">media:</code> images out of
                      Firestore into Google Cloud Storage (optimized &amp; EXIF-stripped) to free
                      up Firestore database space.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={migratingCloudPhotos}
                    onClick={handleMigrateFirestoreMediaToCloud}
                    className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {migratingCloudPhotos ? 'Moving to Google Cloud...' : 'Move to Google Cloud'}
                  </button>
                </div>
              )}

              {legacyPhotoGuides.length > 0 && (
                <form
                  onSubmit={handleMigrateLegacyPhotos}
                  className="bg-[#131720] border border-amber-500/35 rounded-2xl p-5 space-y-4"
                >
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-amber-200">
                      Legacy Uploaded Photos ({legacyPhotoGuides.length}{' '}
                      {legacyPhotoGuides.length === 1 ? 'guide' : 'guides'})
                    </h2>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      These guides still reference <code className="text-amber-300">/uploads/...</code>{' '}
                      files saved on an earlier container. If the files are still hosted at an older
                      URL, import them below—or remove dead links and re-upload directly on each guide
                      so they save permanently in Google Cloud Storage.
                    </p>
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {legacyPhotoGuides.map((g) => {
                      const legacyCount = g.photos.filter((p) => isLegacyLocalUploadUrl(p.url)).length;
                      return (
                        <div
                          key={g.id}
                          className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#0B0D10] border border-white/10"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-white truncate">{g.title}</div>
                            <div className="text-[11px] text-amber-300/80">
                              {g.vehicleLabel} · {legacyCount} legacy {legacyCount === 1 ? 'photo' : 'photos'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenGuide(g)}
                            className="shrink-0 inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-[11px] font-medium text-slate-200"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Open Guide
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="url"
                      required
                      value={publishedOriginInput}
                      onChange={(e) => setPublishedOriginInput(e.target.value)}
                      placeholder="https://your-published-site.run.app"
                      className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      disabled={migratingPhotos}
                      className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-semibold whitespace-nowrap transition-colors"
                    >
                      {migratingPhotos ? 'Working...' : 'Import to Google Cloud'}
                    </button>
                    <button
                      type="button"
                      disabled={migratingPhotos}
                      onClick={handleRemoveDeadLegacyLinks}
                      className="min-h-[44px] px-4 rounded-xl bg-[#1D2432] hover:bg-red-500/20 border border-white/10 hover:border-red-500/40 disabled:opacity-50 text-slate-200 hover:text-red-200 text-xs font-semibold whitespace-nowrap transition-colors"
                    >
                      Remove Unreachable Links
                    </button>
                  </div>
                </form>
              )}

              {/* Quick Jump to Expanded Site Controls & Staff Oversight */}
              <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-white">
                    Site Controls &amp; Staff Oversight
                  </h2>
                  <p className="text-xs text-slate-400">
                    Read-only mode:{' '}
                    <span className={siteControlsForm.readOnlyMode ? 'text-red-300 font-bold' : 'text-emerald-300 font-bold'}>
                      {siteControlsForm.readOnlyMode ? 'ACTIVE' : 'OFF'}
                    </span>
                    {' · '}Pinned guides: {siteControlsForm.featuredGuideIds.length}
                    {' · '}Audit log entries: {auditLogs.length}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSection('settings')}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Site Controls
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('broadcast')}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Megaphone className="w-3.5 h-3.5 text-orange-400" />
                    Send Notice
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('audit-log')}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5 text-sky-400" />
                    Audit Log
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 1G. GARAGE & SERVICE LOG INSIGHTS */}
          {section === 'garage-insights' && (
            <AdminGarageInsightsPanel
              vehicles={vehicles}
              guides={guides}
              onError={(msg) => {
                setStatusMsg(null);
                setErrorMsg(msg);
              }}
            />
          )}

          {/* 1A. EXPANDED SITE CONTROLS */}
          {section === 'settings' && (
            <AdminSiteSettingsPanel
              form={siteControlsForm}
              setForm={setSiteControlsForm}
              guides={guides}
              saving={savingSettings}
              savedNote={settingsSavedNote}
              onSave={handleSaveSiteControls}
            />
          )}

          {/* 1A-1. WEEKLY / MONTHLY HEALTH DIGEST */}
          {section === 'weekly-digest' && (
            <AdminWeeklyDigestPanel
              users={users}
              guides={guides}
              problems={problems}
              reports={reports}
              helpQuestions={helpQuestions}
              appeals={appeals}
              signupEvents={signupEvents}
            />
          )}

          {/* 1A-2. CUSTOM MODERATOR PERMISSIONS MATRIX */}
          {section === 'staff-perms' && (
            <AdminStaffPermissionsPanel
              moderators={Object.values(moderators)}
              onJumpToUsers={() => setSection('users')}
              onSavePermissions={async (uid, username, perms) => {
                setErrorMsg(null);
                const saved = await adminUpdateModeratorPermissions(
                  uid,
                  username,
                  perms,
                  firebaseUser.uid,
                );
                setModerators((prev) => ({
                  ...prev,
                  [uid]: {
                    ...(prev[uid] || {
                      uid,
                      username,
                      grantedBy: firebaseUser.uid,
                      createdAt: new Date().toISOString(),
                    }),
                    permissions: saved,
                  },
                }));
                const enabledKeys = Object.entries(saved)
                  .filter(([, v]) => v)
                  .map(([k]) => k)
                  .join(', ');
                await recordAudit(
                  'moderator_permissions',
                  'user',
                  uid,
                  username,
                  enabledKeys || 'No permissions enabled',
                );
                setStatusMsg(`Updated permissions for ${username}.`);
              }}
            />
          )}

          {/* 1A-3. FILTER & SPAM RULE TESTER SANDBOX */}
          {section === 'rule-tester' && (
            <AdminRuleTesterPanel
              blockedTerms={normalizeBlockedTerms(
                siteControlsForm.blockedTermsText.split(/[\n,]+/g).map((t) => t.trim()),
              )}
              approvalKeywords={normalizeBlockedTerms(
                siteControlsForm.approvalFlaggedKeywordsText.split(/[\n,]+/g).map((t) => t.trim()),
              )}
              blockedEmailDomains={normalizeDomainList(
                siteControlsForm.blockedEmailDomainsText.split(/[\n,]+/g).map((t) => t.trim()),
              )}
              flagExternalLinks={siteControlsForm.flagExternalLinks}
              escalationRules={escalationRules}
            />
          )}

          {/* 1A-4. CURATED GUIDE COLLECTIONS */}
          {section === 'collections' && (
            <AdminCollectionsPanel
              collections={parseGuideCollections(siteControlsForm.guideCollectionsJson)}
              guides={guides}
              saving={savingSettings}
              onSaveCollections={async (nextCollections) => {
                const json = JSON.stringify(nextCollections);
                setSavingSettings(true);
                setErrorMsg(null);
                try {
                  await adminSaveSiteSettings(
                    {
                      announcement: siteControlsForm.announcement,
                      announcementTone: siteControlsForm.announcementTone,
                      announcementLink: siteControlsForm.announcementLink,
                      announcementStartsAt: siteControlsForm.announcementStartsAt,
                      announcementEndsAt: siteControlsForm.announcementEndsAt,
                      allowCommunityVehicles: siteControlsForm.allowCommunityVehicles,
                      maintenanceNotice: siteControlsForm.maintenanceNotice,
                      readOnlyMode: siteControlsForm.readOnlyMode,
                      pauseNewGuides: siteControlsForm.pauseNewGuides,
                      pauseNewComments: siteControlsForm.pauseNewComments,
                      pauseNewQuestions: siteControlsForm.pauseNewQuestions,
                      featuredGuideIds: siteControlsForm.featuredGuideIds,
                      contactEmail: siteControlsForm.contactEmail,
                      safetyNotice: siteControlsForm.safetyNotice,
                      blockedTerms: normalizeBlockedTerms(
                        siteControlsForm.blockedTermsText.split(/[\n,]+/g).map((t) => t.trim()),
                      ),
                      requireApprovalNewUsers: siteControlsForm.requireApprovalNewUsers,
                      newUserApprovalDays: siteControlsForm.newUserApprovalDays,
                      approvalFlaggedKeywords: normalizeBlockedTerms(
                        siteControlsForm.approvalFlaggedKeywordsText.split(/[\n,]+/g).map((t) => t.trim()),
                      ),
                      newMemberDailyGuideCap: siteControlsForm.newMemberDailyGuideCap,
                      newMemberCapDays: siteControlsForm.newMemberCapDays,
                      blockedEmailDomains: normalizeDomainList(
                        siteControlsForm.blockedEmailDomainsText.split(/[\n,]+/g).map((t) => t.trim()),
                      ),
                      flagExternalLinks: siteControlsForm.flagExternalLinks,
                      preventDuplicatePosts: siteControlsForm.preventDuplicatePosts,
                      heroHeadline: siteControlsForm.heroHeadline,
                      heroSubtitle: siteControlsForm.heroSubtitle,
                      showLeaderboardSection: siteControlsForm.showLeaderboardSection,
                      showWalletSavings: siteControlsForm.showWalletSavings,
                      termsOverride: siteControlsForm.termsOverride,
                      privacyOverride: siteControlsForm.privacyOverride,
                      leaderboardExcludedUids: siteSettings?.leaderboardExcludedUids || [],
                      brandAccentPreset: siteControlsForm.brandAccentPreset,
                      heroImageUrl: siteControlsForm.heroImageUrl,
                      footerTagline: siteControlsForm.footerTagline,
                      guideCollectionsJson: json,
                      scheduledSwitchesJson: siteControlsForm.scheduledSwitchesJson ?? siteSettings?.scheduledSwitchesJson ?? '[]',
                    },
                    firebaseUser.uid,
                  );
                  setSiteControlsForm((prev) => ({ ...prev, guideCollectionsJson: json }));
                  await onRefreshSettings();
                  await recordAudit(
                    'collections_save',
                    'settings',
                    'site',
                    'Guide Collections',
                    `Saved ${nextCollections.length} curated collection(s)`,
                  );
                  setStatusMsg(`Saved ${nextCollections.length} curated guide collection(s).`);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to save collections.');
                  throw err;
                } finally {
                  setSavingSettings(false);
                }
              }}
            />
          )}

          {/* 1A-5. BULK CHECKBOXES & MASS ACTIONS */}
          {section === 'bulk-actions' && (
            <AdminBulkActionsPanel
              guides={guides}
              problems={problems}
              users={users}
              onBulkVerifyGuides={async (guideIds, verified) => {
                for (const id of guideIds) {
                  await adminToggleVerifyGuide(id, verified);
                }
                await recordAudit(
                  'guide_bulk_verify',
                  'guides',
                  'bulk',
                  `${guideIds.length} guides`,
                  verified ? 'Marked Verified' : 'Unverified',
                );
                await onRefreshCatalog();
                setStatusMsg(
                  `${verified ? 'Verified' : 'Unverified'} ${guideIds.length} guide(s).`,
                );
              }}
              onBulkDeleteGuides={async (selectedGuides) => {
                for (const g of selectedGuides) {
                  await archiveToTrash({
                    itemType: 'guide',
                    itemId: g.id,
                    itemTitle: g.title,
                    parentId: g.problemId,
                    snapshot: g,
                    deletedBy: firebaseUser.uid,
                    deletedByName: profile?.username || 'Admin',
                    reason: 'Bulk deleted via Bulk Manager',
                  });
                }
                const res = await adminBulkDeleteGuides(selectedGuides, {
                  uid: firebaseUser.uid,
                  name: profile?.username || 'Admin',
                });
                await recordAudit(
                  'guide_bulk_delete',
                  'guides',
                  'bulk',
                  `${res.deletedCount} guides`,
                  selectedGuides.map((g) => g.title).slice(0, 5).join('; '),
                );
                await Promise.all([onRefreshCatalog(), loadAdminData()]);
                setStatusMsg(`Moved ${res.deletedCount} guide(s) to 30-day Trash Bin.`);
              }}
              onBulkApplyQualityTag={async (targetType, items, tagId) => {
                for (const item of items) {
                  const existing = qualityTags.find(
                    (q) => q.targetType === targetType && q.targetId === item.id,
                  );
                  const nextTags = Array.from(new Set([...(existing?.tags || []), tagId]));
                  await saveContentQualityTags({
                    targetType,
                    targetId: item.id,
                    targetLabel: item.label,
                    tags: nextTags,
                    updatedBy: firebaseUser.uid,
                    updatedByName: profile?.username || 'Admin',
                  });
                }
                await recordAudit(
                  'quality_tag_bulk',
                  targetType,
                  'bulk',
                  `${items.length} items`,
                  `Applied tag "${tagId}"`,
                );
                await loadAdminData();
                setStatusMsg(`Tagged ${items.length} ${targetType}(s) with "${tagId}".`);
              }}
            />
          )}

          {/* 1A-6. SCHEDULED FEATURE SWITCHES */}
          {section === 'scheduled-switches' && (
            <AdminScheduledSwitchesPanel
              switches={parseScheduledSwitches(siteControlsForm.scheduledSwitchesJson)}
              saving={savingSettings}
              onSaveSwitches={async (nextSwitches) => {
                const json = JSON.stringify(nextSwitches);
                setSavingSettings(true);
                setErrorMsg(null);
                try {
                  await adminSaveSiteSettings(
                    {
                      announcement: siteControlsForm.announcement,
                      announcementTone: siteControlsForm.announcementTone,
                      announcementLink: siteControlsForm.announcementLink,
                      announcementStartsAt: siteControlsForm.announcementStartsAt,
                      announcementEndsAt: siteControlsForm.announcementEndsAt,
                      allowCommunityVehicles: siteControlsForm.allowCommunityVehicles,
                      maintenanceNotice: siteControlsForm.maintenanceNotice,
                      readOnlyMode: siteControlsForm.readOnlyMode,
                      pauseNewGuides: siteControlsForm.pauseNewGuides,
                      pauseNewComments: siteControlsForm.pauseNewComments,
                      pauseNewQuestions: siteControlsForm.pauseNewQuestions,
                      featuredGuideIds: siteControlsForm.featuredGuideIds,
                      contactEmail: siteControlsForm.contactEmail,
                      safetyNotice: siteControlsForm.safetyNotice,
                      blockedTerms: normalizeBlockedTerms(
                        siteControlsForm.blockedTermsText.split(/[\n,]+/g).map((t) => t.trim()),
                      ),
                      requireApprovalNewUsers: siteControlsForm.requireApprovalNewUsers,
                      newUserApprovalDays: siteControlsForm.newUserApprovalDays,
                      approvalFlaggedKeywords: normalizeBlockedTerms(
                        siteControlsForm.approvalFlaggedKeywordsText.split(/[\n,]+/g).map((t) => t.trim()),
                      ),
                      newMemberDailyGuideCap: siteControlsForm.newMemberDailyGuideCap,
                      newMemberCapDays: siteControlsForm.newMemberCapDays,
                      blockedEmailDomains: normalizeDomainList(
                        siteControlsForm.blockedEmailDomainsText.split(/[\n,]+/g).map((t) => t.trim()),
                      ),
                      flagExternalLinks: siteControlsForm.flagExternalLinks,
                      preventDuplicatePosts: siteControlsForm.preventDuplicatePosts,
                      heroHeadline: siteControlsForm.heroHeadline,
                      heroSubtitle: siteControlsForm.heroSubtitle,
                      showLeaderboardSection: siteControlsForm.showLeaderboardSection,
                      showWalletSavings: siteControlsForm.showWalletSavings,
                      termsOverride: siteControlsForm.termsOverride,
                      privacyOverride: siteControlsForm.privacyOverride,
                      leaderboardExcludedUids: siteSettings?.leaderboardExcludedUids || [],
                      brandAccentPreset: siteControlsForm.brandAccentPreset,
                      heroImageUrl: siteControlsForm.heroImageUrl,
                      footerTagline: siteControlsForm.footerTagline,
                      guideCollectionsJson: siteControlsForm.guideCollectionsJson ?? siteSettings?.guideCollectionsJson ?? '[]',
                      scheduledSwitchesJson: json,
                    },
                    firebaseUser.uid,
                  );
                  setSiteControlsForm((prev) => ({ ...prev, scheduledSwitchesJson: json }));
                  await onRefreshSettings();
                  await recordAudit(
                    'scheduled_switches_save',
                    'settings',
                    'site',
                    'Scheduled Feature Switches',
                    `Saved ${nextSwitches.length} scheduled switch(es)`,
                  );
                  setStatusMsg(`Saved ${nextSwitches.length} scheduled feature switch(es).`);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to save switches.');
                  throw err;
                } finally {
                  setSavingSettings(false);
                }
              }}
            />
          )}

          {/* 1B. SEND NOTIFICATIONS & WARNINGS */}
          {section === 'broadcast' && (
            <AdminBroadcastPanel
              users={users}
              moderators={moderators}
              templates={moderationTemplates}
              onSendNotice={async ({ recipientIds, audienceLabel, type, title, body }) => {
                const count = await adminSendNotifications({
                  recipientIds,
                  actorId: firebaseUser.uid,
                  actorName: profile?.username || 'Admin',
                  type,
                  title,
                  body,
                });
                await recordAudit(
                  'notice_sent',
                  'notification',
                  'site_notice',
                  audienceLabel,
                  `${type === 'admin_warning' ? 'Warning' : 'Notice'}: "${title}" (${count} delivered)`,
                );
                return count;
              }}
            />
          )}

          {/* 1A0. SIGNUP & ABANDONED-SIGNUP ALERTS */}
          {section === 'signup-alerts' && (
            <AdminSignupAlertsPanel
              events={signupEvents}
              busyId={governanceBusyId}
              onInspectUser={(uid) => setDossierUserId(uid)}
              onMarkRead={async (ev) => {
                setGovernanceBusyId(ev.id);
                try {
                  await markSignupEventRead(ev.id);
                  setSignupEvents((prev) =>
                    prev.map((item) =>
                      item.id === ev.id ? { ...item, isReadByAdmin: true } : item,
                    ),
                  );
                } catch (err) {
                  setErrorMsg(
                    err instanceof Error ? err.message : 'Failed to mark alert read.',
                  );
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onMarkAllRead={async () => {
                setGovernanceBusyId('signup-mark-all');
                try {
                  await markAllSignupEventsRead(signupEvents);
                  setSignupEvents((prev) =>
                    prev.map((item) => ({ ...item, isReadByAdmin: true })),
                  );
                  setStatusMsg('Marked all signup alerts as read.');
                } catch (err) {
                  setErrorMsg(
                    err instanceof Error ? err.message : 'Failed to mark alerts read.',
                  );
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onDelete={async (ev) => {
                setGovernanceBusyId(ev.id);
                try {
                  await deleteSignupEvent(ev.id);
                  setSignupEvents((prev) => prev.filter((item) => item.id !== ev.id));
                  setStatusMsg('Deleted signup alert.');
                } catch (err) {
                  setErrorMsg(
                    err instanceof Error ? err.message : 'Failed to delete alert.',
                  );
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
            />
          )}

          {/* 1B1. MEMBER APPEALS & HELP INBOX */}
          {section === 'appeals' && (
            <AdminAppealsInboxPanel
              appeals={appeals}
              users={users}
              templates={moderationTemplates}
              isAdmin={isAdmin}
              busyId={governanceBusyId}
              onInspectUser={(uid) => setDossierUserId(uid)}
              onReview={async ({ appeal, status, adminReply, reinstateUser }) => {
                setGovernanceBusyId(appeal.id);
                setErrorMsg(null);
                try {
                  await reviewMemberAppeal({
                    appealId: appeal.id,
                    status,
                    adminReply,
                    reviewerUid: firebaseUser.uid,
                    reviewerName: profile?.username || 'Admin',
                  });
                  if (reinstateUser) {
                    await adminUpdateUser(appeal.userId, {
                      isSuspended: false,
                      isMuted: false,
                      suspendedUntil: '',
                    });
                  }
                  if (adminReply.trim()) {
                    await adminSendNotifications({
                      recipientIds: [appeal.userId],
                      actorId: firebaseUser.uid,
                      actorName: profile?.username || 'Admin',
                      type: 'admin_notice',
                      title: `Update on your ${appeal.appealType.replace('_', ' ')} appeal (${status})`,
                      body: adminReply.trim(),
                    }).catch(() => 0);
                  }
                  await recordAudit(
                    status === 'approved' ? 'appeal_approve' : 'appeal_dismiss',
                    'appeal',
                    appeal.id,
                    appeal.username,
                    `${appeal.appealType}${reinstateUser ? ' · Member reinstated' : ''}`,
                  );
                  setStatusMsg(
                    `Appeal from ${appeal.username} ${status}${reinstateUser ? ' & member reinstated' : ''}.`,
                  );
                  await loadAdminData();
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to review appeal.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onDelete={async (appeal) => {
                setGovernanceBusyId(appeal.id);
                try {
                  await deleteMemberAppeal(appeal.id);
                  setAppeals((prev) => prev.filter((a) => a.id !== appeal.id));
                  setStatusMsg('Appeal deleted.');
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to delete appeal.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
            />
          )}

          {/* 1B1B. AUTOMATED ESCALATION RULES */}
          {section === 'escalation' && (
            <AdminEscalationRulesPanel
              rules={escalationRules}
              reports={reports}
              guides={guides}
              users={users}
              auditLogs={auditLogs}
              busyId={governanceBusyId}
              onSaveRule={async (input) => {
                setGovernanceBusyId(input.id || 'rule-save');
                try {
                  const saved = await saveEscalationRule({
                    ...input,
                    actorUid: firebaseUser.uid,
                  });
                  await recordAudit('escalation_save', 'escalation_rule', saved.id, saved.name, `${saved.triggerType} -> ${saved.actionType}`);
                  setStatusMsg(`Saved escalation rule "${saved.name}".`);
                  await loadAdminData();
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onDeleteRule={async (rule) => {
                setGovernanceBusyId(rule.id);
                try {
                  await deleteEscalationRule(rule.id);
                  await recordAudit('escalation_delete', 'escalation_rule', rule.id, rule.name, '');
                  setEscalationRules((prev) => prev.filter((r) => r.id !== rule.id));
                  setStatusMsg(`Deleted rule "${rule.name}".`);
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onExecuteMatch={async (match) => {
                const key = `exec_${match.rule.id}_${match.targetId}`;
                setGovernanceBusyId(key);
                setErrorMsg(null);
                try {
                  if (match.rule.actionType === 'auto_mute_user' && match.targetType === 'user') {
                    await adminUpdateUser(match.targetId, { isMuted: true });
                  } else if (
                    match.rule.actionType === 'flag_for_review' &&
                    (match.targetType === 'guide' || match.targetType === 'report')
                  ) {
                    const existing = qualityTags.find(
                      (q) => q.targetType === 'guide' && q.targetId === match.targetId,
                    );
                    const nextTags = Array.from(
                      new Set([...(existing?.tags || []), 'hidden_pending_review', 'needs_fact_check']),
                    );
                    await saveContentQualityTags({
                      targetType: 'guide',
                      targetId: match.targetId,
                      targetLabel: match.targetLabel,
                      tags: nextTags,
                      updatedBy: firebaseUser.uid,
                      updatedByName: profile?.username || 'Admin',
                    });
                  }
                  if (match.rule.notifyAdmins || match.rule.actionType === 'escalate_admins') {
                    const adminIds = Object.keys(admins);
                    if (adminIds.length > 0) {
                      await adminSendNotifications({
                        recipientIds: adminIds,
                        actorId: firebaseUser.uid,
                        actorName: profile?.username || 'Admin',
                        type: 'admin_warning',
                        title: `Escalation Alert: ${match.rule.name}`,
                        body: `${match.targetLabel} — ${match.reason}`,
                      }).catch(() => 0);
                    }
                  }
                  await recordAudit(
                    'escalation_run',
                    match.targetType,
                    match.targetId,
                    match.targetLabel,
                    `${match.rule.name}: ${match.reason}`,
                  );
                  setStatusMsg(`Executed escalation rule "${match.rule.name}".`);
                  await loadAdminData();
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to execute rule.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
            />
          )}

          {/* 1B1C. AUTO-DUPLICATE DETECTOR & SMART MERGE */}
          {section === 'duplicates' && (
            <AdminDuplicatesPanel
              vehicles={vehicles}
              problems={problems}
              guides={guides}
              busyId={governanceBusyId}
              onOpenGuide={onOpenGuide}
              onMergeVehicles={async (source, target) => {
                const pairId = `dv_${[source.id, target.id].sort().join('__')}`;
                setGovernanceBusyId(pairId);
                setErrorMsg(null);
                try {
                  const res = await adminMergeVehicles(source, target);
                  await recordAudit(
                    'vehicle_merge',
                    'vehicle',
                    target.id,
                    `${target.year} ${target.make} ${target.model}`,
                    `Merged duplicate ${source.year} ${source.make} ${source.model} (${res.movedProblems}p, ${res.movedGuides}g)`,
                  );
                  setStatusMsg(`Merged duplicate vehicle into ${target.year} ${target.make} ${target.model}.`);
                  await Promise.all([onRefreshCatalog(), loadAdminData()]);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Vehicle merge failed.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onMergeProblems={async (source, target) => {
                const pairId = `dp_${[source.id, target.id].sort().join('__')}`;
                setGovernanceBusyId(pairId);
                setErrorMsg(null);
                try {
                  const res = await adminMergeProblems(source, target);
                  await recordAudit(
                    'problem_merge',
                    'problem',
                    target.id,
                    target.title,
                    `Merged duplicate "${source.title}" (${res.movedGuides} guides moved)`,
                  );
                  setStatusMsg(`Merged duplicate problem into "${target.title}".`);
                  await Promise.all([onRefreshCatalog(), loadAdminData()]);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Problem merge failed.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
            />
          )}

          {/* 1B1D. BADGE & LEADERBOARD CONTROLS */}
          {section === 'badges-lb' && (
            <AdminBadgesLeaderboardPanel
              users={users}
              customBadges={customBadges}
              snapshots={lbSnapshots}
              excludedUids={siteSettings?.leaderboardExcludedUids || []}
              guides={guides}
              problems={problems}
              helpQuestions={helpQuestions}
              helpAnswers={helpAnswers}
              walletSavings={walletSavings}
              busyId={governanceBusyId}
              onAwardBadge={async (input) => {
                setGovernanceBusyId('badge-award');
                try {
                  const created = await awardCustomBadge({
                    ...input,
                    awardedBy: firebaseUser.uid,
                    awardedByName: profile?.username || 'Admin',
                  });
                  await recordAudit(
                    'badge_award',
                    'user',
                    input.userId,
                    users.find((u) => u.uid === input.userId)?.username || input.userId,
                    `Granted "${created.label}"`,
                  );
                  setCustomBadges((prev) => [created, ...prev]);
                  setStatusMsg(`Granted "${created.label}" badge.`);
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onRevokeBadge={async (badge) => {
                setGovernanceBusyId(badge.id);
                try {
                  await revokeCustomBadge(badge.id);
                  await recordAudit('badge_revoke', 'user', badge.userId, badge.userId, `Revoked "${badge.label}"`);
                  setCustomBadges((prev) => prev.filter((b) => b.id !== badge.id));
                  setStatusMsg(`Revoked "${badge.label}" badge.`);
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onToggleExcludeUid={async (uid) => {
                setGovernanceBusyId(`excl_${uid}`);
                setErrorMsg(null);
                try {
                  const current = siteSettings?.leaderboardExcludedUids || [];
                  const nextExcluded = current.includes(uid)
                    ? current.filter((x) => x !== uid)
                    : [...current, uid];
                  await adminSaveSiteSettings(
                    {
                      announcement: siteControlsForm.announcement,
                      announcementTone: siteControlsForm.announcementTone,
                      announcementLink: siteControlsForm.announcementLink,
                      announcementStartsAt: siteControlsForm.announcementStartsAt,
                      announcementEndsAt: siteControlsForm.announcementEndsAt,
                      allowCommunityVehicles: siteControlsForm.allowCommunityVehicles,
                      maintenanceNotice: siteControlsForm.maintenanceNotice,
                      readOnlyMode: siteControlsForm.readOnlyMode,
                      pauseNewGuides: siteControlsForm.pauseNewGuides,
                      pauseNewComments: siteControlsForm.pauseNewComments,
                      pauseNewQuestions: siteControlsForm.pauseNewQuestions,
                      featuredGuideIds: siteControlsForm.featuredGuideIds,
                      contactEmail: siteControlsForm.contactEmail,
                      safetyNotice: siteControlsForm.safetyNotice,
                      blockedTerms: normalizeBlockedTerms(
                        siteControlsForm.blockedTermsText.split(/[\n,]+/g).map((t) => t.trim()),
                      ),
                      requireApprovalNewUsers: siteControlsForm.requireApprovalNewUsers,
                      newUserApprovalDays: siteControlsForm.newUserApprovalDays,
                      approvalFlaggedKeywords: normalizeBlockedTerms(
                        siteControlsForm.approvalFlaggedKeywordsText.split(/[\n,]+/g).map((t) => t.trim()),
                      ),
                      newMemberDailyGuideCap: siteControlsForm.newMemberDailyGuideCap,
                      newMemberCapDays: siteControlsForm.newMemberCapDays,
                      blockedEmailDomains: normalizeDomainList(
                        siteControlsForm.blockedEmailDomainsText.split(/[\n,]+/g).map((t) => t.trim()),
                      ),
                      flagExternalLinks: siteControlsForm.flagExternalLinks,
                      preventDuplicatePosts: siteControlsForm.preventDuplicatePosts,
                      heroHeadline: siteControlsForm.heroHeadline,
                      heroSubtitle: siteControlsForm.heroSubtitle,
                      showLeaderboardSection: siteControlsForm.showLeaderboardSection,
                      showWalletSavings: siteControlsForm.showWalletSavings,
                      termsOverride: siteControlsForm.termsOverride,
                      privacyOverride: siteControlsForm.privacyOverride,
                      leaderboardExcludedUids: nextExcluded,
                      brandAccentPreset: siteControlsForm.brandAccentPreset,
                      heroImageUrl: siteControlsForm.heroImageUrl,
                      footerTagline: siteControlsForm.footerTagline,
                      guideCollectionsJson: siteControlsForm.guideCollectionsJson ?? siteSettings?.guideCollectionsJson ?? '[]',
                      scheduledSwitchesJson: siteControlsForm.scheduledSwitchesJson ?? siteSettings?.scheduledSwitchesJson ?? '[]',
                    },
                    firebaseUser.uid,
                  );
                  await onRefreshSettings();
                  setStatusMsg(
                    current.includes(uid)
                      ? 'Member restored to public leaderboard.'
                      : 'Member excluded from public leaderboard.',
                  );
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to update exclusion.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onArchiveWinners={async (input) => {
                setGovernanceBusyId('lb-archive');
                try {
                  const snap = await archiveLeaderboardSnapshot({
                    ...input,
                    archivedBy: firebaseUser.uid,
                  });
                  await recordAudit(
                    'leaderboard_archive',
                    'leaderboard',
                    snap.id,
                    snap.periodLabel,
                    `${snap.category}: ${snap.winners.map((w) => `#${w.rank} ${w.username}`).join(', ')}`,
                  );
                  setLbSnapshots((prev) => [snap, ...prev]);
                  setStatusMsg(`Archived ${snap.periodLabel} (${snap.category}) winners.`);
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onDeleteSnapshot={async (snap) => {
                setGovernanceBusyId(snap.id);
                try {
                  await deleteLeaderboardSnapshot(snap.id);
                  setLbSnapshots((prev) => prev.filter((s) => s.id !== snap.id));
                  setStatusMsg(`Removed snapshot for ${snap.periodLabel}.`);
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
            />
          )}

          {/* 1B1E. PRIVATE STAFF NOTES & CONTENT QUALITY TAGS */}
          {section === 'staff-notes' && (
            <AdminStaffNotesPanel
              notes={staffNotes}
              qualityTags={qualityTags}
              users={users}
              guides={guides}
              problems={problems}
              reports={reports}
              currentUserId={firebaseUser.uid}
              isAdmin={isAdmin}
              busyId={governanceBusyId}
              onAddNote={async (input) => {
                setGovernanceBusyId('staff-note-add');
                try {
                  const created = await createStaffNote({
                    ...input,
                    authorId: firebaseUser.uid,
                    authorName: profile?.username || 'Admin',
                    authorRole: 'admin',
                  });
                  await recordAudit('staff_note_add', input.targetType, input.targetId, input.targetLabel, '');
                  setStaffNotes((prev) => [created, ...prev]);
                  setStatusMsg('Private staff note saved.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onDeleteNote={async (note) => {
                setGovernanceBusyId(note.id);
                try {
                  await deleteStaffNote(note.id);
                  await recordAudit('staff_note_delete', note.targetType, note.targetId, note.targetLabel, '');
                  setStaffNotes((prev) => prev.filter((n) => n.id !== note.id));
                  setStatusMsg('Staff note deleted.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onSaveQualityTags={async (input) => {
                setGovernanceBusyId('quality-tags-save');
                try {
                  const saved = await saveContentQualityTags({
                    ...input,
                    updatedBy: firebaseUser.uid,
                    updatedByName: profile?.username || 'Admin',
                  });
                  await recordAudit(
                    'quality_tags_update',
                    input.targetType,
                    input.targetId,
                    input.targetLabel,
                    saved.tags.join(', ') || 'Cleared all flags',
                  );
                  setQualityTags((prev) => {
                    const idx = prev.findIndex((p) => p.id === saved.id);
                    if (idx === -1) return [saved, ...prev];
                    const next = [...prev];
                    next[idx] = saved;
                    return next;
                  });
                  setStatusMsg(`Updated quality flags for "${input.targetLabel}".`);
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
            />
          )}

          {/* 1B2. PRE-PUBLISH APPROVAL QUEUE */}
          {section === 'approval-queue' && (
            <AdminApprovalQueuePanel
              items={approvalQueue}
              isAdmin={isAdmin}
              busyId={governanceBusyId}
              onApprove={async (item) => {
                setGovernanceBusyId(item.id);
                setErrorMsg(null);
                try {
                  await reviewApprovalItem(
                    item,
                    'approved',
                    firebaseUser.uid,
                    profile?.username || 'Admin',
                  );
                  await recordAudit(
                    'approval_approve',
                    item.itemType,
                    item.id,
                    item.title,
                    `Approved post by ${item.authorName}`,
                  );
                  setStatusMsg(`Approved and published "${item.title}".`);
                  await Promise.all([onRefreshCatalog(), loadAdminData()]);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to approve item.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onReject={async (item) => {
                setGovernanceBusyId(item.id);
                setErrorMsg(null);
                try {
                  await reviewApprovalItem(
                    item,
                    'rejected',
                    firebaseUser.uid,
                    profile?.username || 'Admin',
                  );
                  await recordAudit(
                    'approval_reject',
                    item.itemType,
                    item.id,
                    item.title,
                    `Rejected post by ${item.authorName}`,
                  );
                  setStatusMsg(`Rejected "${item.title}".`);
                  await loadAdminData();
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to reject item.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onDelete={async (item) => {
                setGovernanceBusyId(item.id);
                try {
                  await deleteApprovalItem(item.id);
                  setApprovalQueue((prev) => prev.filter((q) => q.id !== item.id));
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to remove queue item.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
            />
          )}

          {/* 1B3. 30-DAY RECOVERABLE TRASH BIN */}
          {section === 'trash-bin' && (
            <AdminTrashBinPanel
              items={trashItems}
              busyId={governanceBusyId}
              onRestore={async (item) => {
                setGovernanceBusyId(item.id);
                setErrorMsg(null);
                try {
                  await restoreTrashItem(item);
                  await recordAudit(
                    'trash_restore',
                    item.itemType,
                    item.itemId,
                    item.itemTitle,
                    'Restored from 30-day Trash Bin',
                  );
                  setStatusMsg(`Restored "${item.itemTitle}".`);
                  await Promise.all([onRefreshCatalog(), loadAdminData()]);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to restore item.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onPurge={async (item) => {
                setGovernanceBusyId(item.id);
                setErrorMsg(null);
                try {
                  await purgeTrashItem(item.id);
                  await recordAudit(
                    'trash_purge',
                    item.itemType,
                    item.itemId,
                    item.itemTitle,
                    'Permanently purged from Trash Bin',
                  );
                  setTrashItems((prev) => prev.filter((t) => t.id !== item.id));
                  setStatusMsg(`Permanently purged "${item.itemTitle}".`);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to purge item.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onPurgeExpired={async () => {
                setGovernanceBusyId('trash-purge-expired');
                setErrorMsg(null);
                try {
                  const removed = await purgeExpiredTrash(trashItems);
                  setStatusMsg(`Purged ${removed} expired item${removed === 1 ? '' : 's'}.`);
                  await loadAdminData();
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to purge expired items.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
            />
          )}

          {/* 1B4. CANNED WARNING & REMOVAL TEMPLATES */}
          {section === 'templates' && (
            <AdminTemplatesPanel
              templates={moderationTemplates}
              isAdmin={isAdmin}
              busyId={governanceBusyId}
              onSave={async (input) => {
                setGovernanceBusyId('template-save');
                try {
                  const saved = await saveModerationTemplate({
                    ...input,
                    actorUid: firebaseUser.uid,
                  });
                  await recordAudit(
                    'template_save',
                    'template',
                    saved.id,
                    saved.label,
                    saved.category,
                  );
                  setStatusMsg(`Saved template "${saved.label}".`);
                  await loadAdminData();
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
              onDelete={async (tpl) => {
                setGovernanceBusyId(tpl.id);
                try {
                  await deleteModerationTemplate(tpl.id);
                  await recordAudit('template_delete', 'template', tpl.id, tpl.label, tpl.category);
                  setModerationTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
                  setStatusMsg(`Deleted template "${tpl.label}".`);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to delete template.');
                } finally {
                  setGovernanceBusyId(null);
                }
              }}
            />
          )}

          {/* 1B5. MODERATOR SLA & WORKLOAD */}
          {section === 'mod-sla' && (
            <AdminModeratorSlaPanel
              reports={reports}
              auditLogs={auditLogs}
              admins={admins}
              moderators={moderators}
              users={users}
              onOpenReports={() => setSection('reports')}
              onInspectUser={(uid) => setDossierUserId(uid)}
            />
          )}

          {/* 1B6. VIEW AS ROLE PREVIEW */}
          {section === 'view-as' && (
            <AdminViewAsPanel
              currentViewAs={viewAsRole}
              moderators={moderators}
              onSelectViewAs={(next) => {
                onSetViewAsRole?.(next);
                setStatusMsg(
                  next.mode === 'off'
                    ? 'Exited View As preview mode.'
                    : `Preview mode active: ${
                        next.mode === 'guest'
                          ? 'Guest Visitor'
                          : next.mode === 'new_member'
                            ? 'New Member'
                            : `Moderator (${next.moderatorName})`
                      }. Use the top banner to exit anytime.`,
                );
              }}
            />
          )}

          {/* 1C. ADMIN & MODERATOR AUDIT LOG */}
          {section === 'audit-log' && (
            <AdminAuditLogPanel
              logs={auditLogs}
              busyId={auditBusyId}
              onDeleteLog={async (logId) => {
                setAuditBusyId(logId);
                try {
                  await adminDeleteAuditLog(logId);
                  setAuditLogs((prev) => prev.filter((l) => l.id !== logId));
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to delete log entry.');
                } finally {
                  setAuditBusyId(null);
                }
              }}
              onClearLogs={async (logIds) => {
                setAuditBusyId('audit-clear');
                try {
                  await adminClearAuditLogs(logIds);
                  const idSet = new Set(logIds);
                  setAuditLogs((prev) => prev.filter((l) => !idSet.has(l.id)));
                  setStatusMsg(`Cleared ${logIds.length} audit log entries.`);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to clear audit logs.');
                } finally {
                  setAuditBusyId(null);
                }
              }}
            />
          )}

          {/* 1D. DATA HEALTH, COUNTER SYNC & ORPHAN SCANNER */}
          {section === 'data-health' && (
            <AdminDataHealthPanel
              adminUid={firebaseUser.uid}
              guides={guides}
              users={users}
              mediaCleanupQueue={mediaCleanupQueue}
              onRefreshCatalog={onRefreshCatalog}
              onOpenGuide={onOpenGuide}
              onAudit={recordAudit}
              onStatus={(msg) => {
                setErrorMsg(null);
                setStatusMsg(msg);
              }}
              onError={(msg) => {
                setStatusMsg(null);
                setErrorMsg(msg);
              }}
            />
          )}

          {/* 1E. ONE-CLICK BACKUPS & EXPORTS */}
          {section === 'backups' && (
            <AdminBackupsPanel
              onAudit={recordAudit}
              onStatus={(msg) => {
                setErrorMsg(null);
                setStatusMsg(msg);
              }}
              onError={(msg) => {
                setStatusMsg(null);
                setErrorMsg(msg);
              }}
            />
          )}

          {/* 1F. CONTENT & SEO HEALTH DASHBOARD */}
          {section === 'seo-health' && (
            <AdminSeoHealthPanel
              guides={guides}
              problems={problems}
              vehicles={vehicles}
              adminUid={firebaseUser?.uid}
              adminName={profile?.username || 'Admin'}
              platformConfig={platformConfig}
              onPlatformConfigSaved={setPlatformConfig}
              onOpenGuide={onOpenGuide}
              onEditGuide={onEditGuide}
              onEditArticle={(article) => {
                setSeoEditArticle({ article, nonce: Date.now() });
                setSection('articles');
              }}
              onCreateGapArticle={(prefill) => {
                setSeoGapPrefill({ prefill, nonce: Date.now() });
                setSection('articles');
              }}
              onNavigatePath={onNavigatePath}
              onRefreshCatalog={onRefreshCatalog}
            />
          )}

          {section === 'articles' && (
            <AdminArticlesPanel
              adminUid={firebaseUser.uid}
              adminName={profile?.username || 'Admin'}
              initialEditArticle={
                seoEditArticle?.article ||
                (initialFocus?.section === 'articles' ? initialFocus.article || null : null)
              }
              editArticleNonce={
                seoEditArticle?.nonce ||
                (initialFocus?.section === 'articles' ? initialFocus.nonce : 0)
              }
              initialGapPrefill={seoGapPrefill?.prefill || null}
              gapPrefillNonce={seoGapPrefill?.nonce || 0}
            />
          )}

          {section === 'parts-tools' && (
            <AdminPartsToolsPanel adminUid={firebaseUser.uid} />
          )}

          {section === 'newsletter' && <AdminNewsletterPanel />}

          {section === 'engagement-analytics' && (
            <AdminEngagementAnalyticsPanel
              guides={guides}
              users={users}
              helpQuestions={helpQuestions}
              helpAnswers={helpAnswers}
              reports={reports}
              onOpenGuideForEdit={async (g) => {
                setErrorMsg(null);
                setStatusMsg(null);
                setLoadingAiEditGuideId(g.id);
                try {
                  const liveGuide = await fetchGuideById(g.id);
                  if (!liveGuide) {
                    setErrorMsg(`Could not load live Firestore document for "${g.title}".`);
                    return;
                  }
                  const stats = guideFeedbackMap.get(g.id);
                  setAiLaunchContext(
                    stats && stats.notHelpfulVotes > 0
                      ? { feedbackSummary: formatFeedbackContextForAi(stats), nonce: Date.now() }
                      : null,
                  );
                  setAiEditingGuide(liveGuide);
                  setSection('guide-writer');
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Failed to open guide in AI Editor.');
                } finally {
                  setLoadingAiEditGuideId(null);
                }
              }}
              onCreateGuideFromSearch={(searchTerm) => {
                setAiEditingGuide(null);
                setAiLaunchContext({ topic: searchTerm, nonce: Date.now() });
                setSection('guide-writer');
              }}
            />
          )}

          {section === 'photo-assistant-admin' && (
            <AdminPhotoAssistantPanel adminUid={firebaseUser.uid} />
          )}

          {/* 1H. CONTENT GAP FINDER & BULK CSV IMPORT */}
          {section === 'content-gaps' && (
            <AdminContentGapsPanel
              vehicles={vehicles}
              problems={problems}
              guides={guides}
              helpQuestions={helpQuestions}
              adminProfile={
                profile || {
                  uid: firebaseUser.uid,
                  username: 'Admin',
                  photoUrl: '',
                  bio: '',
                  accountType: 'Mechanic',
                  certification: '',
                  isVerifiedMechanic: true,
                  isSuspended: false,
                  reputationScore: 0,
                  guidesCount: 0,
                  joinedAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                }
              }
              adminUid={firebaseUser.uid}
              onRefreshCatalog={onRefreshCatalog}
              onAudit={recordAudit}
              onOpenHelpTab={() => setSection('help-qa')}
              onOpenProblemsTab={() => setSection('problems')}
              onOpenVehiclesTab={() => setSection('vehicles')}
              onStatus={(msg) => {
                setErrorMsg(null);
                setStatusMsg(msg);
              }}
              onError={(msg) => {
                setStatusMsg(null);
                setErrorMsg(msg);
              }}
            />
          )}

          {/* 1B-0. DM & BLOCK MODERATION */}
          {section === 'dm-moderation' && (
            <AdminDmModerationPanel
              reports={reports}
              users={users}
              onResolveReport={async (report, nextStatus) => {
                const reviewerLabel = profile?.username || 'Admin';
                await updateReportStatus(report.id, nextStatus, firebaseUser.uid, reviewerLabel);
                await recordAudit(
                  nextStatus === 'resolved' ? 'report_resolve' : 'report_dismiss',
                  'report',
                  report.id,
                  report.targetTitle,
                  report.reason,
                );
                setStatusMsg(
                  nextStatus === 'resolved' ? 'DM report resolved.' : 'DM report dismissed.',
                );
                await loadAdminData();
              }}
              onOpenUserDossier={(uid) => setDossierUserId(uid)}
              onStatus={(msg) => {
                setErrorMsg(null);
                setStatusMsg(msg);
              }}
              onError={(msg) => {
                setStatusMsg(null);
                setErrorMsg(msg);
              }}
            />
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
                                    await recordAudit('report_resolve', 'report', r.id, r.targetTitle, r.reason);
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
                                    await recordAudit('report_dismiss', 'report', r.id, r.targetTitle, r.reason);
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
                                        await archiveToTrash({
                                          itemType: 'guide',
                                          itemId: targetGuide.id,
                                          itemTitle: targetGuide.title,
                                          parentId: targetGuide.problemId,
                                          snapshot: targetGuide,
                                          deletedBy: firebaseUser.uid,
                                          deletedByName: reviewerLabel,
                                          reason: `Via report: ${r.reason}`,
                                        });
                                        await deleteRepairGuide(targetGuide, {
                                          deletedByUid: firebaseUser.uid,
                                          deletedByName: reviewerLabel,
                                          queueOnFailure: true,
                                        });
                                        await recordAudit('guide_delete', 'guide', targetGuide.id, targetGuide.title, `Via report: ${r.reason}`);
                                      } else if (r.targetType === 'comment' && targetComment) {
                                        await archiveToTrash({
                                          itemType: 'comment',
                                          itemId: targetComment.id,
                                          itemTitle: `Comment by ${targetComment.authorName}: ${targetComment.body.slice(0, 60)}`,
                                          parentId: targetComment.guideId,
                                          snapshot: targetComment,
                                          deletedBy: firebaseUser.uid,
                                          deletedByName: reviewerLabel,
                                          reason: `Via report: ${r.reason}`,
                                        });
                                        await deleteGuideComment(targetComment);
                                        await recordAudit('comment_delete', 'comment', targetComment.id, targetComment.authorName, `Via report: ${r.reason}`);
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
            <div className="space-y-4">
              {editingModPermsUser && (
                <form
                  onSubmit={handleSaveModPermissions}
                  className="bg-[#131720] border border-blue-500/40 rounded-2xl p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-blue-200 flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-blue-400" />
                        Moderator Permissions — {editingModPermsUser.username}
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Enforced immediately in both the moderator panel and Firestore security rules.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingModPermsUser(null)}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {([
                      ['editVerifyGuides', 'Edit & verify guides'],
                      ['deleteGuides', 'Delete repair guides'],
                      ['deleteComments', 'Delete guide comments'],
                      ['editProblems', 'Edit / delete problems'],
                      ['manageUsers', 'Verify / suspend members'],
                      ['resolveReports', 'Resolve / dismiss reports'],
                    ] as const).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-slate-200 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={modPermsDraft[key]}
                          onChange={(e) =>
                            setModPermsDraft((prev) => ({
                              ...prev,
                              [key]: e.target.checked,
                            }))
                          }
                          className="accent-blue-500 w-4 h-4"
                        />
                        {label}
                      </label>
                    ))}
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingModPermsUser(null)}
                      className="min-h-[36px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-slate-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingModPerms}
                      className="min-h-[36px] px-4 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                    >
                      {savingModPerms ? 'Saving...' : 'Save Permissions'}
                    </button>
                  </div>
                </form>
              )}

              {suspendingUser && (
                <form
                  onSubmit={handleConfirmSuspend}
                  className="bg-[#131720] border border-amber-500/40 rounded-2xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-amber-200">
                      Suspend {suspendingUser.username}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setSuspendingUser(null);
                        setSuspendReason('');
                      }}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-300">Duration</span>
                      <select
                        value={suspendDuration}
                        onChange={(e) =>
                          setSuspendDuration(e.target.value as '1d' | '7d' | '30d' | 'perm')
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                      >
                        <option value="1d">24 hours</option>
                        <option value="7d">7 days</option>
                        <option value="30d">30 days</option>
                        <option value="perm">Permanent (until restored)</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-300">Reason note (optional)</span>
                      <input
                        type="text"
                        maxLength={VALIDATION_LIMITS.suspensionReasonMax}
                        value={suspendReason}
                        onChange={(e) => setSuspendReason(e.target.value)}
                        placeholder="e.g. Repeated spam links in comments"
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                      />
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="min-h-[38px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm Suspension
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSuspendingUser(null);
                        setSuspendReason('');
                      }}
                      className="min-h-[38px] px-4 rounded-xl bg-[#1D2432] text-slate-300 text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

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

              {/* Mobile stacked user cards */}
              <div className="md:hidden divide-y divide-white/10">
                {filteredUsers.map((u) => {
                  const priv = privateUsers[u.uid];
                  const email = priv?.email || '—';
                  const isBootstrap = isBootstrapAdminEmail(email);
                  const isRoleAdmin = isBootstrap || Boolean(admins[u.uid]);
                  const isRoleModerator = !isRoleAdmin && Boolean(moderators[u.uid]);
                  const roleLabel = isRoleAdmin
                    ? 'Admin'
                    : isRoleModerator
                      ? 'Moderator'
                      : 'Member';

                  return (
                    <div key={`m-${u.uid}`} className="p-4 space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setDossierUserId(u.uid)}
                            className="font-semibold text-white hover:text-orange-400 underline-offset-2 hover:underline truncate text-left cursor-pointer"
                          >
                            {u.username}
                          </button>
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
                          <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                            {email}
                          </div>
                          {u.certification && (
                            <div className="text-[11px] text-blue-300 mt-0.5 truncate">
                              Certs: {u.certification}
                            </div>
                          )}
                        </div>
                        <div className="text-right shrink-0 space-y-0.5">
                          <div
                            className={`font-medium ${
                              u.isSuspended ? 'text-red-400' : 'text-emerald-400'
                            }`}
                          >
                            {u.isSuspended ? 'Suspended' : 'Active'}
                          </div>
                          {u.isMuted && (
                            <div className="text-[11px] font-medium text-amber-300">Muted</div>
                          )}
                          {u.isSuspended && u.suspendedUntil && (
                            <div className="text-[10px] text-slate-400">
                              Until {new Date(u.suspendedUntil).toLocaleDateString()}
                            </div>
                          )}
                        </div>
                      </div>
                      {u.isSuspended && u.suspensionReason && (
                        <div className="text-[11px] text-red-200/80">
                          Reason: {u.suspensionReason}
                        </div>
                      )}

                      <div className="flex items-center gap-3 text-[11px] text-slate-400 tabular-nums">
                        <span>
                          Rep <strong className="text-[#F97316]">{u.reputationScore}</strong>
                        </span>
                        <span>·</span>
                        <span>
                          Guides <strong className="text-slate-200">{u.guidesCount}</strong>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await adminUpdateUser(u.uid, {
                              isVerifiedMechanic: !u.isVerifiedMechanic,
                            });
                            await loadAdminData();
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
                                await recordAudit(
                                  'role_moderator_change',
                                  'user',
                                  u.uid,
                                  u.username,
                                  granting ? 'Granted moderator role' : 'Revoked moderator role',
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
                            className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors ${
                              isRoleModerator
                                ? 'bg-blue-500/20 border-blue-400/40 text-blue-200'
                                : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:text-white'
                            }`}
                          >
                            {isRoleModerator ? 'Revoke Mod' : 'Make Mod'}
                          </button>
                        )}

                        {isRoleModerator && !isRoleAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingModPermsUser(u);
                              setModPermsDraft(
                                mergeModeratorPermissions(moderators[u.uid]?.permissions),
                              );
                            }}
                            className="min-h-[36px] px-2.5 rounded-lg border border-blue-500/40 bg-blue-500/10 text-[11px] font-medium text-blue-200 whitespace-nowrap"
                          >
                            <KeyRound className="w-3 h-3 inline mr-1" />
                            Perms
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
                            className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors ${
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
                              await adminUpdateUser(u.uid, { isMuted: !u.isMuted });
                              setStatusMsg(
                                u.isMuted
                                  ? `Unmuted ${u.username}.`
                                  : `Shadow-muted ${u.username} (posting disabled).`,
                              );
                              await loadAdminData();
                            }}
                            className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] whitespace-nowrap ${
                              u.isMuted
                                ? 'bg-amber-500/20 border-amber-500/40 text-amber-200'
                                : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:text-amber-200'
                            }`}
                          >
                            {u.isMuted ? (
                              <>
                                <Volume2 className="w-3.5 h-3.5 inline mr-1" />
                                Unmute
                              </>
                            ) : (
                              <>
                                <VolumeX className="w-3.5 h-3.5 inline mr-1" />
                                Mute
                              </>
                            )}
                          </button>
                        )}

                        {!isBootstrap && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (u.isSuspended) {
                                await adminUpdateUser(u.uid, {
                                  isSuspended: false,
                                  suspendedUntil: '',
                                  suspensionReason: '',
                                });
                                setStatusMsg(`Restored ${u.username}.`);
                                await loadAdminData();
                              } else {
                                setSuspendingUser(u);
                                setSuspendDuration('7d');
                                setSuspendReason('');
                              }
                            }}
                            className="min-h-[36px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-[11px] text-slate-300 hover:text-amber-300 whitespace-nowrap"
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
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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
                      const isBootstrap = isBootstrapAdminEmail(email);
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
                            <button
                              type="button"
                              onClick={() => setDossierUserId(u.uid)}
                              className="font-semibold text-white hover:text-orange-400 underline-offset-2 hover:underline text-left cursor-pointer"
                            >
                              {u.username}
                            </button>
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
                          <td className="py-3 px-4 space-y-0.5">
                            <div
                              className={
                                u.isSuspended ? 'text-red-400 font-medium' : 'text-emerald-400'
                              }
                            >
                              {u.isSuspended ? 'Suspended' : 'Active'}
                            </div>
                            {u.isMuted && (
                              <div className="text-[11px] font-medium text-amber-300">Muted</div>
                            )}
                            {u.isSuspended && u.suspendedUntil && (
                              <div className="text-[10px] text-slate-400">
                                Until {new Date(u.suspendedUntil).toLocaleDateString()}
                              </div>
                            )}
                            {u.isSuspended && u.suspensionReason && (
                              <div
                                className="text-[10px] text-red-200/80 max-w-[160px] truncate"
                                title={u.suspensionReason}
                              >
                                {u.suspensionReason}
                              </div>
                            )}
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
                                      await recordAudit(
                                        'role_moderator_change',
                                        'user',
                                        u.uid,
                                        u.username,
                                        granting ? 'Granted moderator role' : 'Revoked moderator role',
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

                              {isRoleModerator && !isRoleAdmin && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingModPermsUser(u);
                                    setModPermsDraft(
                                      mergeModeratorPermissions(moderators[u.uid]?.permissions),
                                    );
                                  }}
                                  className="min-h-[34px] px-2.5 rounded-lg border border-blue-500/40 bg-blue-500/10 text-[11px] font-medium text-blue-200 hover:bg-blue-500/20 whitespace-nowrap cursor-pointer"
                                >
                                  <KeyRound className="w-3 h-3 inline mr-1" />
                                  Perms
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
                                  title="Shadow-mute disables posting new guides, comments, and Q&A"
                                  onClick={async () => {
                                    await adminUpdateUser(u.uid, { isMuted: !u.isMuted });
                                    setStatusMsg(
                                      u.isMuted
                                        ? `Unmuted ${u.username}.`
                                        : `Shadow-muted ${u.username} (posting disabled).`,
                                    );
                                    await loadAdminData();
                                  }}
                                  className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] whitespace-nowrap cursor-pointer ${
                                    u.isMuted
                                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-200'
                                      : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:text-amber-200'
                                  }`}
                                >
                                  {u.isMuted ? (
                                    <>
                                      <Volume2 className="w-3.5 h-3.5 inline mr-1" />
                                      Unmute
                                    </>
                                  ) : (
                                    <>
                                      <VolumeX className="w-3.5 h-3.5 inline mr-1" />
                                      Mute
                                    </>
                                  )}
                                </button>
                              )}

                              {!isBootstrap && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (u.isSuspended) {
                                      await adminUpdateUser(u.uid, {
                                        isSuspended: false,
                                        suspendedUntil: '',
                                        suspensionReason: '',
                                      });
                                      setStatusMsg(`Restored ${u.username}.`);
                                      await loadAdminData();
                                    } else {
                                      setSuspendingUser(u);
                                      setSuspendDuration('7d');
                                      setSuspendReason('');
                                    }
                                  }}
                                  className="min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-[11px] text-slate-300 hover:text-amber-300 whitespace-nowrap cursor-pointer"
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
            </div>
          )}

          {/* 3. VEHICLES */}
          {section === 'vehicles' && (
            <div className="space-y-5">
              <AdminVehicleMergeCard
                vehicles={vehicles}
                problems={problems}
                guides={guides}
                onRefresh={async () => {
                  await Promise.all([onRefreshCatalog(), loadAdminData()]);
                }}
                onStatus={(msg) => {
                  setErrorMsg(null);
                  setStatusMsg(msg);
                }}
                onError={(msg) => {
                  setStatusMsg(null);
                  setErrorMsg(msg);
                }}
              />

              <form
                onSubmit={handleVehicleSubmit}
                className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-4"
              >
                <h2 className="text-base font-semibold text-white">
                  {editingVehicleId ? 'Edit Vehicle' : 'Add Vehicle to Catalog'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
              <AdminProblemMergeCard
                problems={problems}
                vehicles={vehicles}
                guides={guides}
                onRefresh={async () => {
                  await Promise.all([onRefreshCatalog(), loadAdminData()]);
                }}
                onStatus={(msg) => {
                  setErrorMsg(null);
                  setStatusMsg(msg);
                }}
                onError={(msg) => {
                  setStatusMsg(null);
                  setErrorMsg(msg);
                }}
              />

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
              <div className="p-4 sm:p-5 border-b border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-white">
                    Repair Guides ({filteredGuides.length})
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={guideSortMode}
                      onChange={(e) =>
                        setGuideSortMode(
                          e.target.value as
                            | 'newest'
                            | 'highest-helpful'
                            | 'most-negative'
                            | 'poor-feedback',
                        )
                      }
                      aria-label="Sort repair guides"
                      className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-slate-200"
                    >
                      <option value="newest">Sort: Default</option>
                      <option value="highest-helpful">Sort: Highest Helpful %</option>
                      <option value="most-negative">Sort: Most Negative Feedback</option>
                      <option value="poor-feedback">Sort: High Issues / Needs Review</option>
                    </select>
                    <input
                      type="search"
                      value={guideSearch}
                      onChange={(e) => setGuideSearch(e.target.value)}
                      placeholder="Search guide title, car, or author..."
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white sm:w-64"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allVisibleGuidesSelected}
                      onChange={() => {
                        if (allVisibleGuidesSelected) {
                          const vis = new Set(filteredGuides.map((g) => g.id));
                          setSelectedGuideIds((prev) => prev.filter((id) => !vis.has(id)));
                        } else {
                          setSelectedGuideIds(
                            Array.from(
                              new Set([...selectedGuideIds, ...filteredGuides.map((g) => g.id)]),
                            ),
                          );
                        }
                      }}
                      className="w-4 h-4 accent-[#F97316]"
                    />
                    Select all visible
                  </label>
                  {selectedGuideIds.length > 0 && (
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={handleBulkDeleteSelectedGuides}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {bulkBusy
                        ? 'Deleting…'
                        : `Delete Selected (${selectedGuideIds.length})`}
                    </button>
                  )}
                </div>
              </div>

              <div className="divide-y divide-white/10">
                {filteredGuides.map((g) => {
                  const isEditingAuthor = editingAuthorGuideId === g.id;
                  const isSavingAuthor = savingAuthorGuideId === g.id;
                  return (
                  <div key={g.id} className="p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedGuideIds.includes(g.id)}
                          onChange={() =>
                            setSelectedGuideIds((prev) =>
                              prev.includes(g.id)
                                ? prev.filter((id) => id !== g.id)
                                : [...prev, g.id],
                            )
                          }
                          aria-label={`Select guide ${g.title}`}
                          className="w-4 h-4 mt-1 accent-[#F97316] shrink-0"
                        />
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
                          {(() => {
                            const fb = guideFeedbackMap.get(g.id);
                            if (!fb || fb.totalVotes === 0) return null;
                            const isExpanded = expandedFeedbackGuideId === g.id;
                            return (
                              <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px]">
                                <span
                                  className={
                                    (fb.helpfulPct ?? 0) >= 70
                                      ? 'text-emerald-400 font-semibold'
                                      : (fb.helpfulPct ?? 0) >= 50
                                        ? 'text-amber-300 font-semibold'
                                        : 'text-rose-400 font-semibold'
                                  }
                                >
                                  {fb.helpfulPct ?? 0}% helpful
                                </span>
                                <span className="text-slate-400 tabular-nums">
                                  ({fb.helpfulVotes} yes / {fb.notHelpfulVotes} no · {fb.totalVotes} votes)
                                </span>
                                {fb.notHelpfulVotes > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedFeedbackGuideId(isExpanded ? null : g.id)
                                    }
                                    className="text-orange-300 hover:text-orange-200 underline underline-offset-2 cursor-pointer"
                                  >
                                    {isExpanded ? 'Hide feedback' : 'View reader feedback'}
                                  </button>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditingAuthor) {
                              setEditingAuthorGuideId(null);
                            } else {
                              setEditingAuthorGuideId(g.id);
                              setEditingAuthorName(g.authorName);
                              setEditingAuthorPhoto(g.authorPhotoUrl || '');
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border text-xs font-medium ${
                            isEditingAuthor
                              ? 'bg-[#F97316]/15 border-[#F97316]/40 text-[#FDBA74]'
                              : 'bg-[#1D2432] border-transparent hover:bg-[#273145] text-slate-200'
                          }`}
                        >
                          <Shield className="w-3.5 h-3.5" />
                          Author
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditGuide(g)}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-blue-300 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>

                        <button
                          type="button"
                          disabled={loadingAiEditGuideId === g.id}
                          onClick={async () => {
                            setErrorMsg(null);
                            setStatusMsg(null);
                            setLoadingAiEditGuideId(g.id);
                            try {
                              const liveGuide = await fetchGuideById(g.id);
                              if (!liveGuide) {
                                setErrorMsg(
                                  `Could not load live Firestore document for "${g.title}" (${g.id}).`,
                                );
                                return;
                              }
                              setAiEditingGuide(liveGuide);
                              const fb = guideFeedbackMap.get(g.id);
                              setAiLaunchContext(
                                fb && fb.notHelpfulVotes > 0
                                  ? {
                                      feedbackSummary: formatFeedbackContextForAi(fb),
                                      nonce: Date.now(),
                                    }
                                  : null,
                              );
                              setSection('guide-writer');
                            } catch (err) {
                              setErrorMsg(
                                err instanceof Error
                                  ? err.message
                                  : `Failed to open "${g.title}" in AI Editor.`,
                              );
                            } finally {
                              setLoadingAiEditGuideId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#F97316]/15 hover:bg-[#F97316]/25 border border-[#F97316]/40 disabled:opacity-60 text-xs font-medium text-[#FDBA74] cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {loadingAiEditGuideId === g.id
                            ? 'Loading...'
                            : (guideFeedbackMap.get(g.id)?.notHelpfulVotes || 0) > 0
                              ? 'Improve With AI'
                              : 'AI Edit'}
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            setErrorMsg(null);
                            setStatusMsg(null);
                            try {
                              await adminToggleVerifyGuide(g.id, !g.isVerifiedGuide);
                              await onRefreshCatalog();
                              setStatusMsg(
                                `${!g.isVerifiedGuide ? 'Verified' : 'Unverified'} "${g.title}".`,
                              );
                            } catch (err) {
                              setErrorMsg(
                                err instanceof Error
                                  ? err.message
                                  : 'Failed to update verification status.',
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

                        {confirmDeleteGuideId === g.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await archiveToTrash({
                                  itemType: 'guide',
                                  itemId: g.id,
                                  itemTitle: g.title,
                                  parentId: g.problemId,
                                  snapshot: g,
                                  deletedBy: firebaseUser.uid,
                                  deletedByName: profile?.username || 'Admin',
                                  reason: 'Confirmed deletion from Repair Guides tab',
                                });
                                await deleteRepairGuide(g, {
                                  deletedByUid: firebaseUser.uid,
                                  deletedByName: profile?.username || 'Admin',
                                  queueOnFailure: true,
                                });
                                await recordAudit('guide_delete', 'guide', g.id, g.title, 'Moved to 30-day Trash Bin');
                                setSelectedGuideIds((prev) => prev.filter((id) => id !== g.id));
                                setConfirmDeleteGuideId(null);
                                setStatusMsg(`Moved "${g.title}" to 30-day Trash Bin.`);
                                await Promise.all([onRefreshCatalog(), loadAdminData()]);
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteGuideId(null)}
                              className="min-h-[36px] px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-slate-200 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGuideId(g.id)}
                            className="min-h-[36px] px-3 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-xs text-red-300 cursor-pointer"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>

                    {expandedFeedbackGuideId === g.id && (() => {
                      const fb = guideFeedbackMap.get(g.id);
                      if (!fb) return null;
                      return (
                        <div className="bg-[#0B0D10] border border-amber-500/30 rounded-xl p-3.5 space-y-2.5 text-xs">
                          <div className="font-semibold text-amber-200">
                            Reader Feedback Details ({fb.helpfulVotes} helpful / {fb.notHelpfulVotes} not helpful)
                          </div>
                          {fb.reasonCounts.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {fb.reasonCounts.map((r) => (
                                <span
                                  key={r.reason}
                                  className="px-2 py-1 rounded bg-white/5 text-slate-200 border border-white/10"
                                >
                                  {r.reason} ({r.count})
                                </span>
                              ))}
                            </div>
                          )}
                          {fb.recentFeedback.filter((v) => v.comment.trim()).length > 0 && (
                            <div className="space-y-1.5">
                              {fb.recentFeedback
                                .filter((v) => v.comment.trim())
                                .slice(0, 5)
                                .map((v) => (
                                  <p key={v.id} className="text-slate-300 border-l-2 border-amber-500/40 pl-2.5">
                                    &ldquo;{v.comment}&rdquo;
                                  </p>
                                ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {isEditingAuthor && (
                      <div className="bg-[#0B0D10] border border-white/10 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
                        <input
                          type="text"
                          value={editingAuthorName}
                          onChange={(e) => setEditingAuthorName(e.target.value)}
                          maxLength={50}
                          placeholder="Author display name (e.g. Admin)"
                          className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                        />
                        <button
                          type="button"
                          disabled={isSavingAuthor}
                          onClick={async () => {
                            setErrorMsg(null);
                            setStatusMsg(null);
                            setSavingAuthorGuideId(g.id);
                            try {
                              await adminUpdateGuideAuthor(g.id, {
                                authorId: firebaseUser.uid,
                                authorName: 'Admin',
                                authorPhotoUrl: '',
                                authorVerified: false,
                              });
                              await recordAudit(
                                'guide_author_update',
                                'guide',
                                g.id,
                                g.title,
                                `Changed author from "${g.authorName}" to "Admin"`,
                              );
                              await onRefreshCatalog();
                              setEditingAuthorGuideId(null);
                              setStatusMsg(`Updated author of "${g.title}" to Admin.`);
                            } catch (err) {
                              setErrorMsg(
                                err instanceof Error ? err.message : 'Failed to update guide author.',
                              );
                            } finally {
                              setSavingAuthorGuideId(null);
                            }
                          }}
                          className="min-h-[36px] px-3 rounded-lg bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-xs font-semibold text-white shrink-0"
                        >
                          {isSavingAuthor ? 'Saving...' : 'Set as Admin'}
                        </button>
                        <button
                          type="button"
                          disabled={isSavingAuthor || !editingAuthorName.trim()}
                          onClick={async () => {
                            const cleanName = editingAuthorName.trim();
                            if (!cleanName) return;
                            setErrorMsg(null);
                            setStatusMsg(null);
                            setSavingAuthorGuideId(g.id);
                            try {
                              await adminUpdateGuideAuthor(g.id, {
                                authorId: g.authorId || firebaseUser.uid,
                                authorName: cleanName,
                                authorPhotoUrl: cleanName === 'Admin' ? '' : editingAuthorPhoto,
                                authorVerified: g.authorVerified,
                              });
                              await recordAudit(
                                'guide_author_update',
                                'guide',
                                g.id,
                                g.title,
                                `Changed author from "${g.authorName}" to "${cleanName}"`,
                              );
                              await onRefreshCatalog();
                              setEditingAuthorGuideId(null);
                              setStatusMsg(`Updated author of "${g.title}" to ${cleanName}.`);
                            } catch (err) {
                              setErrorMsg(
                                err instanceof Error ? err.message : 'Failed to update guide author.',
                              );
                            } finally {
                              setSavingAuthorGuideId(null);
                            }
                          }}
                          className="min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white shrink-0"
                        >
                          Save Name
                        </button>
                        <button
                          type="button"
                          disabled={isSavingAuthor}
                          onClick={() => setEditingAuthorGuideId(null)}
                          className="min-h-[36px] px-3 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-white shrink-0"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6. Q&A COMMENTS */}
          {section === 'comments' && (
            <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-white">
                    Recent Q&amp;A Comments ({filteredComments.length})
                  </h2>
                  <input
                    type="search"
                    value={commentSearch}
                    onChange={(e) => setCommentSearch(e.target.value)}
                    placeholder="Search comment text or author..."
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white sm:w-64"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allVisibleCommentsSelected}
                      onChange={() => {
                        if (allVisibleCommentsSelected) {
                          const vis = new Set(filteredComments.map((c) => c.id));
                          setSelectedCommentIds((prev) => prev.filter((id) => !vis.has(id)));
                        } else {
                          setSelectedCommentIds(
                            Array.from(
                              new Set([
                                ...selectedCommentIds,
                                ...filteredComments.map((c) => c.id),
                              ]),
                            ),
                          );
                        }
                      }}
                      className="w-4 h-4 accent-[#F97316]"
                    />
                    Select all visible
                  </label>
                  {selectedCommentIds.length > 0 && (
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={handleBulkDeleteSelectedComments}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {bulkBusy
                        ? 'Deleting…'
                        : `Delete Selected (${selectedCommentIds.length})`}
                    </button>
                  )}
                </div>
              </div>
              <div className="divide-y divide-white/10">
                {filteredComments.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No comments match your filter.
                  </div>
                ) : (
                  filteredComments.map((c) => (
                    <div
                      key={c.id}
                      className="p-4 flex items-start justify-between gap-4"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={selectedCommentIds.includes(c.id)}
                          onChange={() =>
                            setSelectedCommentIds((prev) =>
                              prev.includes(c.id)
                                ? prev.filter((id) => id !== c.id)
                                : [...prev, c.id],
                            )
                          }
                          aria-label={`Select comment by ${c.authorName}`}
                          className="w-4 h-4 mt-1 accent-[#F97316] shrink-0"
                        />
                        <div className="space-y-1 min-w-0">
                          <div className="text-xs text-slate-400">
                            <span className="font-semibold text-white">{c.authorName}</span> ·{' '}
                            {c.isQuestion ? 'Question' : 'Tip'} ·{' '}
                            {new Date(c.createdAt).toLocaleDateString()}
                          </div>
                          <p className="text-sm text-slate-200">{c.body}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await archiveToTrash({
                            itemType: 'comment',
                            itemId: c.id,
                            itemTitle: `Comment by ${c.authorName}: ${c.body.slice(0, 60)}`,
                            parentId: c.guideId,
                            snapshot: c,
                            deletedBy: firebaseUser.uid,
                            deletedByName: profile?.username || 'Admin',
                            reason: 'Deleted from Q&A Comments tab',
                          });
                          await deleteGuideComment(c);
                          await recordAudit('comment_delete', 'comment', c.id, c.authorName, 'Moved to 30-day Trash Bin');
                          setSelectedCommentIds((prev) => prev.filter((id) => id !== c.id));
                          setStatusMsg('Moved comment to 30-day Trash Bin.');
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

          {/* 8. NEEDS HELP Q&A MANAGER */}
          {section === 'help-qa' && (
            <AdminHelpQuestionsPanel
              questions={helpQuestions}
              answers={helpAnswers}
              onRefresh={loadAdminData}
              onStatus={(msg) => {
                setErrorMsg(null);
                setStatusMsg(msg);
              }}
              onError={(msg) => {
                setStatusMsg(null);
                setErrorMsg(msg);
              }}
            />
          )}

          {/* 9. WALLET SAVINGS INSPECTOR */}
          {section === 'wallet-savings' && (
            <AdminWalletSavingsPanel
              savings={walletSavings}
              users={users}
              onRefresh={loadAdminData}
              onStatus={(msg) => {
                setErrorMsg(null);
                setStatusMsg(msg);
              }}
              onError={(msg) => {
                setStatusMsg(null);
                setErrorMsg(msg);
              }}
            />
          )}
          {/* 7. STORAGE CLEANUP QUEUE */}
          {section === 'storage-cleanup' && (
            <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h2 className="text-base font-semibold text-white">
                    Storage Cleanup Queue ({mediaCleanupQueue.length})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Photos and media left behind when a moderator deletes a guide owned by another
                    member.
                  </p>
                </div>
                {mediaCleanupQueue.length > 0 && (
                  <button
                    type="button"
                    disabled={cleanupBulkBusy || Boolean(cleanupBusyId)}
                    onClick={handleDeleteAllQueuedMedia}
                    className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {cleanupBulkBusy ? 'Deleting All...' : 'Delete All Pending'}
                  </button>
                )}
              </div>

              <div className="divide-y divide-white/10">
                {mediaCleanupQueue.length === 0 ? (
                  <div className="p-8 text-center space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                    <div className="text-sm font-medium text-white">Storage queue is clear</div>
                    <p className="text-xs text-slate-400">
                      No moderator-deleted photos or media files are waiting for admin cleanup.
                    </p>
                  </div>
                ) : (
                  mediaCleanupQueue.map((item) => {
                    const isBusy = cleanupBulkBusy || cleanupBusyId === item.id;
                    const typeLabel =
                      item.mediaType === 'legacy_video'
                        ? 'Video'
                        : item.mediaType === 'firestore_media'
                          ? 'Firestore Media'
                          : 'Photo';
                    return (
                      <div
                        key={item.id}
                        className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                      >
                        <div className="w-20 h-16 rounded-lg bg-[#0B0D10] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                          {item.mediaType === 'legacy_video' ? (
                            <HardDrive className="w-5 h-5 text-slate-500" />
                          ) : (
                            <MediaImage
                              src={item.mediaUrl}
                              alt={item.guideTitle}
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            <span className="font-semibold text-white">{item.guideTitle}</span>
                            {item.vehicleLabel && (
                              <span className="text-slate-400">· {item.vehicleLabel}</span>
                            )}
                            <span className="text-amber-300 font-medium">· {typeLabel}</span>
                          </div>
                          <div className="text-xs text-slate-300">
                            Guide deleted by{' '}
                            <span className="font-medium text-white">{item.deletedByName}</span> ·{' '}
                            {new Date(item.createdAt).toLocaleString()}
                          </div>
                          <div className="text-xs text-amber-200/80">{item.reason}</div>
                          <div
                            className="text-[11px] font-mono text-slate-500 truncate"
                            title={item.mediaUrl}
                          >
                            {item.mediaUrl}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDismissQueuedMedia(item)}
                            className="min-h-[36px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 hover:border-white/25 disabled:opacity-50 text-xs text-slate-300 hover:text-white cursor-pointer"
                          >
                            Dismiss
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteQueuedMedia(item)}
                            className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-lg bg-red-500/15 border border-red-500/35 hover:bg-red-500/25 disabled:opacity-50 text-xs font-medium text-red-200 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {cleanupBusyId === item.id ? 'Deleting...' : 'Delete from Storage'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Full Admin Control Suite Panels */}
          {section === 'theme-manager' && firebaseUser && (
            <AdminThemeManagerPanel
              adminUid={firebaseUser.uid}
              adminName={profile?.username || 'Admin'}
              sampleGuides={guides}
              onPreviewLiveSite={() => onNavigatePath?.('/')}
            />
          )}
          {section === 'homepage-builder' && (
            <AdminHomepageBuilderPanel
              config={platformConfig}
              adminUid={firebaseUser.uid}
              onConfigSaved={setPlatformConfig}
            />
          )}
          {section === 'nav-branding' && (
            <AdminNavFooterBrandingPanel
              config={platformConfig}
              adminUid={firebaseUser.uid}
              onConfigSaved={setPlatformConfig}
            />
          )}
          {section === 'feature-flags' && (
            <AdminFeatureFlagsRateLimitsPanel
              config={platformConfig}
              adminUid={firebaseUser.uid}
              onConfigSaved={setPlatformConfig}
            />
          )}
          {section === 'verification-queue' && (
            <AdminVerificationQueuePanel adminUid={firebaseUser.uid} users={users} />
          )}
          {section === 'diagnostic-editor' && (
            <AdminDiagnosticTopicsPanel adminUid={firebaseUser.uid} />
          )}
          {section === 'obd-editor' && (
            <AdminObdOverridesPanel adminUid={firebaseUser.uid} />
          )}
          {section === 'interval-editor' && (
            <AdminIntervalOverridesPanel adminUid={firebaseUser.uid} />
          )}
          {section === 'faq-glossary' && (
            <AdminFaqGlossaryPanel adminUid={firebaseUser.uid} />
          )}
          {section === 'revisions-linker' && (
            <AdminRevisionsAndLinkerPanel guides={guides} onRefreshCatalog={onRefreshCatalog} />
          )}
          {section === 'url-redirects' && (
            <AdminRedirectsPanel adminUid={firebaseUser.uid} />
          )}
          {section === 'seo-overrides' && (
            <AdminSeoOverridesPanel
              config={platformConfig}
              adminUid={firebaseUser.uid}
              onConfigSaved={setPlatformConfig}
            />
          )}
          {section === 'link-scanner' && (
            <AdminBrokenLinkScannerPanel guides={guides} articles={[]} partsTools={[]} />
          )}
          {section === 'targeted-announcements' && (
            <AdminAnnouncementsPanel adminUid={firebaseUser.uid} />
          )}
          {section === 'polls-requests' && (
            <AdminPollsFeatureRequestsPanel adminUid={firebaseUser.uid} />
          )}
          {section === 'lb-campaigns' && (
            <AdminLeaderboardCampaignsPanel
              config={platformConfig}
              adminUid={firebaseUser.uid}
              onConfigSaved={setPlatformConfig}
            />
          )}
          {section === 'affiliate-ads' && (
            <AdminAffiliateAdsPanel
              config={platformConfig}
              adminUid={firebaseUser.uid}
              onConfigSaved={setPlatformConfig}
            />
          )}
          {section === 'quota-webhooks' && (
            <AdminQuotaWebhooksPanel adminUid={firebaseUser.uid} />
          )}
          {section === 'support-inbox' && <AdminSupportTicketsPanel />}
          {section === 'legal-changelog' && (
            <AdminLegalChangelogPanel
              config={platformConfig}
              adminUid={firebaseUser.uid}
              onConfigSaved={setPlatformConfig}
            />
          )}
          {section === 'find-replace' && (
            <AdminFindReplacePanel
              adminUid={firebaseUser.uid}
              onRefreshCatalog={onRefreshCatalog}
            />
          )}
          {section === 'guide-writer' && (
            <RepairGuideWriterView
              onNavigatePath={onNavigatePath}
              onPublishToCommunity={onPublishGuideDraft}
              editingGuide={aiEditingGuide}
              launchContext={aiLaunchContext}
              loadingExistingGuide={Boolean(loadingAiEditGuideId)}
              onExitEditMode={() => {
                setAiEditingGuide(null);
                setAiLaunchContext(null);
                setSection('guides');
              }}
              onSwitchToCreateMode={() => {
                setAiEditingGuide(null);
                setAiLaunchContext(null);
              }}
              onSavedExistingGuide={async (guideId, updatedFields) => {
                await Promise.all([onRefreshCatalog(), loadAdminData()]);
                setStatusMsg(
                  `Updated guide ${guideId} (${updatedFields.join(', ')}) without overwriting unedited fields or images.`,
                );
              }}
            />
          )}
          </Suspense>
        </div>
      </div>

      {/* Global Admin Quick Search (Ctrl+K / Cmd+K) */}
      {quickSearchOpen && (
        <Suspense fallback={null}>
          <AdminQuickSearchModal
            open={quickSearchOpen}
            onClose={() => setQuickSearchOpen(false)}
            navItems={flatNavItems}
            users={users}
            privateUsers={privateUsers}
            guides={guides}
            vehicles={vehicles}
            problems={problems}
            helpQuestions={helpQuestions}
            reports={reports}
            onSelectTab={(tabId) => setSection(tabId as AdminSection)}
            onSelectUser={(u) => {
              setSection('users');
              setDossierUserId(u.uid);
            }}
            onSelectGuide={(g) => onOpenGuide(g)}
            onSelectVehicle={() => setSection('vehicles')}
            onSelectProblem={() => setSection('problems')}
            onSelectHelp={() => setSection('help-qa')}
            onSelectReports={() => setSection('reports')}
          />
        </Suspense>
      )}

      {/* User Dossier Slide-Over */}
      {dossierUser && (
        <Suspense fallback={null}>
          <AdminUserDossierDrawer
            user={dossierUser}
        privateInfo={dossierUser ? privateUsers[dossierUser.uid] : undefined}
        roleLabel={
          dossierUser
            ? isBootstrapAdminEmail(privateUsers[dossierUser.uid]?.email || '') ||
              Boolean(admins[dossierUser.uid])
              ? 'Admin'
              : Boolean(moderators[dossierUser.uid])
                ? 'Moderator'
                : 'Member'
            : 'Member'
        }
        guides={guides}
        comments={comments}
        helpQuestions={helpQuestions}
        helpAnswers={helpAnswers}
        reports={reports}
        walletSavings={walletSavings}
        auditLogs={auditLogs}
        onClose={() => setDossierUserId(null)}
        onOpenGuide={onOpenGuide}
        onToggleVerify={async (u) => {
          await adminUpdateUser(u.uid, { isVerifiedMechanic: !u.isVerifiedMechanic });
          await recordAudit(
            'user_verify',
            'user',
            u.uid,
            u.username,
            !u.isVerifiedMechanic ? 'Granted verified mechanic badge' : 'Removed verified badge',
          );
          await loadAdminData();
        }}
        onToggleMute={async (u) => {
          await adminUpdateUser(u.uid, { isMuted: !u.isMuted });
          await recordAudit(
            'user_mute',
            'user',
            u.uid,
            u.username,
            !u.isMuted ? 'Shadow-muted member' : 'Unmuted member',
          );
          await loadAdminData();
        }}
        onRequestSuspend={(u) => {
          setDossierUserId(null);
          setSection('users');
          setSuspendDuration('7d');
          setSuspendReason('');
          setSuspendingUser(u);
        }}
        onRestoreUser={async (u) => {
          await adminUpdateUser(u.uid, {
            isSuspended: false,
            suspendedUntil: '',
            suspensionReason: '',
          });
          await recordAudit('user_restore', 'user', u.uid, u.username, 'Restored account');
          await loadAdminData();
        }}
            onOpenBroadcastForUser={() => {
              setDossierUserId(null);
              setSection('broadcast');
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

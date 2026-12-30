import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, BookMarked, ChevronDown, ChevronUp, Edit3, ExternalLink, Eye, Lock, Star, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { type ActiveTab, Header } from './components/Header';
import { MobileNav } from './components/MobileNav';
import type { GarageAddSubmitInput } from './components/MyGarageView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { VehicleLookupView } from './components/VehicleLookupView';

const AdminDashboardView = lazy(() =>
  import('./components/AdminDashboardView').then((m) => ({ default: m.AdminDashboardView })),
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal })),
);
const GuideDetailView = lazy(() =>
  import('./components/GuideDetailView').then((m) => ({ default: m.GuideDetailView })),
);
const LeaderboardView = lazy(() =>
  import('./components/LeaderboardView').then((m) => ({ default: m.LeaderboardView })),
);
const GuideListView = lazy(() =>
  import('./components/GuideListView').then((m) => ({ default: m.GuideListView })),
);
const LegalPageView = lazy(() =>
  import('./components/LegalPageView').then((m) => ({ default: m.LegalPageView })),
);
import type { LegalPageType } from './components/LegalPageView';
const MessagesView = lazy(() =>
  import('./components/MessagesView').then((m) => ({ default: m.MessagesView })),
);
const ModeratorDashboardView = lazy(() =>
  import('./components/ModeratorDashboardView').then((m) => ({
    default: m.ModeratorDashboardView,
  })),
);
const MyGarageView = lazy(() =>
  import('./components/MyGarageView').then((m) => ({ default: m.MyGarageView })),
);
const NeedsHelpView = lazy(() =>
  import('./components/NeedsHelpView').then((m) => ({ default: m.NeedsHelpView })),
);
const ObdCodeLookupView = lazy(() =>
  import('./components/ObdCodeLookupView').then((m) => ({ default: m.ObdCodeLookupView })),
);
const OnboardingTourModal = lazy(() =>
  import('./components/OnboardingTourModal').then((m) => ({ default: m.OnboardingTourModal })),
);
const PostGuideModal = lazy(() =>
  import('./components/PostGuideModal').then((m) => ({ default: m.PostGuideModal })),
);
const ProfileView = lazy(() =>
  import('./components/ProfileView').then((m) => ({ default: m.ProfileView })),
);
const StartMessageModal = lazy(() =>
  import('./components/StartMessageModal').then((m) => ({ default: m.StartMessageModal })),
);
import type { StartMessageTarget } from './components/StartMessageModal';
const DiagnosticCenterView = lazy(() =>
  import('./components/DiagnosticCenterView').then((m) => ({ default: m.DiagnosticCenterView })),
);
const PhotoAssistantView = lazy(() =>
  import('./components/PhotoAssistantView').then((m) => ({ default: m.PhotoAssistantView })),
);
const MaintenanceCenterView = lazy(() =>
  import('./components/MaintenanceCenterView').then((m) => ({ default: m.MaintenanceCenterView })),
);
const LearningCenterView = lazy(() =>
  import('./components/LearningCenterView').then((m) => ({ default: m.LearningCenterView })),
);
const PartsToolsView = lazy(() =>
  import('./components/PartsToolsView').then((m) => ({ default: m.PartsToolsView })),
);
const GlobalSearchModal = lazy(() =>
  import('./components/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal })),
);
import type { GuideWriterPublishPayload } from './components/RepairGuideWriterView';
import { HomeLandingSections } from './components/HomeLandingSections';
import {
  fetchPublishedArticles,
  fetchPublishedPartsTools,
  subscribeArticlesChanged,
  trackAnalyticsEvent,
} from './services/platformService';
import {
  fetchPlatformConfig,
  fetchUrlRedirects,
  getCachedPlatformConfig,
} from './services/adminSuiteService';
import {
  getCachedObdOverridesSync,
  getCachedSeoOverridesSync,
  getLiveDiagnosticTopics,
  getLiveObdOverrides,
  getLiveSeoOverrides,
  mergeDiagnosticTopics,
  subscribeOverrideUpdates,
} from './services/liveOverridesService';
import {
  DEFAULT_PLATFORM_CONFIG,
  type DiagnosticTopicDoc,
  type ObdOverrideDoc,
  type PlatformConfig,
  type SeoOverride,
} from './types/adminControls';
import { TargetedAnnouncementsBar } from './components/CommunityHubWidgets';
const MaintenanceGateScreen = lazy(() =>
  import('./components/MaintenanceGateScreen').then((m) => ({ default: m.MaintenanceGateScreen })),
);
const SupportContactModal = lazy(() =>
  import('./components/SupportContactModal').then((m) => ({ default: m.SupportContactModal })),
);
const ChangelogModal = lazy(() =>
  import('./components/CommunityHubWidgets').then((m) => ({ default: m.ChangelogModal })),
);
const LegalReacceptModal = lazy(() =>
  import('./components/CommunityHubWidgets').then((m) => ({ default: m.LegalReacceptModal })),
);
import { AuthProvider, useAuth } from './context/AuthContext';
import { useThemeManager } from './context/ThemeManagerContext';
import { isSafeAssetUrl } from './utils/themeEngine';
import {
  addCarToMyGarage,
  createProblem,
  createRepairGuide,
  createServiceLog,
  createVehicle,
  deleteNotification,
  deleteRepairGuide,
  deleteServiceLog,
  DuplicateVehicleError,
  ensureVehicleHasCatalogProblem,
  fetchCatalogData,
  fetchGuideById,
  fetchHelpQuestions,
  fetchHomeSummaryStats,
  fetchMyGarageCars,
  fetchMyServiceLogs,
  fetchMyVehicleFollows,
  fetchSiteSettings,
  fetchWalletSavingsSummary,
  findExistingVehicleInFirestore,
  followVehicle,
  getUserPublicProfile,
  type HomeSummaryStats,
  isAnnouncementActiveNow,
  linkGarageCarToCatalogVehicle,
  markAllNotificationsRead,
  markNotificationRead,
  removeCarFromMyGarage,
  subscribeToNotifications,
  syncGarageVehicleFollows,
  unfollowVehicle,
  updateGarageCarMileage,
  updateOwnRepairGuide,
  updateServiceLog,
} from './services/firestoreService';
import {
  blockUser,
  fetchMyBlocks,
  getOtherParticipantId,
  type MentionCandidate,
  subscribeToMyDmThreads,
  unblockUser,
} from './services/messagingService';
import {
  deleteSignupEvent,
  markAllSignupEventsRead,
  markSignupEventRead,
  signupEventToNotification,
  subscribeToSignupEvents,
} from './services/signupEventsService';
import {
  getSavedOfflineGuides,
  loadCatalogOfflineSnapshot,
  removeGuideOffline,
  saveCatalogOfflineSnapshot,
  syncSavedOfflineGuideIfPresent,
} from './services/offlineGuidesService';
import {
  findMatchingCatalogVehicles,
  formatVehicleTitle,
  resolveCatalogVehicleForGarageCar,
} from './utils/vehicleMatching';
import {
  buildArticlePath,
  buildDiagnosticPath,
  buildGuidePath,
  buildObdCodePath,
  buildTabPath,
  buildVehiclePath,
  parseAppPath,
  syncDocumentSeo,
} from './utils/seoRouting';
import {
  applyThemeAndAccent,
  computeEffectiveSiteSettings,
  parseGuideCollections,
  readSavedThemeMode,
  saveThemeMode,
  type ThemeMode,
} from './utils/siteThemeUtils';
import type {
  AppNotification,
  DmThread,
  EstimatedTime,
  GarageCar,
  GuideDifficulty,
  GuidePhoto,
  GuideStep,
  HelpQuestion,
  Problem,
  ProblemCategory,
  ProblemSeverity,
  RepairGuide,
  ServiceLog,
  SignupEvent,
  SiteSettings,
  SymptomTag,
  UserBlock,
  UserPublicProfile,
  Vehicle,
  VehicleFollow,
  ViewAsRoleState,
  WalletSavingsSummary,
  Article,
  PartToolItem,
} from './types/repair';

const EMPTY_WALLET_SUMMARY: WalletSavingsSummary = {
  siteTotalDollars: 0,
  siteFixCount: 0,
  byGuideDollars: {},
  byGuideCount: {},
};

const LAST_VEHICLE_STORAGE_KEY = 'torquebay_last_vehicle_v1';
const FEATURED_OPEN_STORAGE_KEY = 'torquebay_featured_guides_open_v1';
const DISMISSED_ALERTS_STORAGE_KEY = 'torquebay_dismissed_alerts_v1';
const SITE_SETTINGS_CACHE_KEY = 'wrenchit_site_settings_v1';
const HOME_STATS_CACHE_KEY = 'wrenchit_home_stats_v1';

function readCachedHomeStats(): HomeSummaryStats | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(HOME_STATS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as HomeSummaryStats;
    if (
      parsed &&
      typeof parsed.siteTotalDollars === 'number' &&
      typeof parsed.siteFixCount === 'number' &&
      typeof parsed.openQuestionsCount === 'number'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedHomeStats(stats: HomeSummaryStats) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HOME_STATS_CACHE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function readCachedSiteSettings(): SiteSettings | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SITE_SETTINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SiteSettings;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedSiteSettings(settings: SiteSettings | null) {
  if (typeof window === 'undefined') return;
  try {
    if (settings) {
      window.localStorage.setItem(SITE_SETTINGS_CACHE_KEY, JSON.stringify(settings));
    }
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function readLastSavedVehicleId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(LAST_VEHICLE_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

function saveLastVehicleId(vehicleId: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_VEHICLE_STORAGE_KEY, vehicleId);
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function readInitialFeaturedOpen(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(FEATURED_OPEN_STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

function readDismissedAlerts(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(DISMISSED_ALERTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function pickRandomVehicleId(vehicles: Vehicle[], problems: Problem[]): string | null {
  if (vehicles.length === 0) return null;
  const vehicleIdsWithProblems = new Set(problems.map((p) => p.vehicleId));
  const pool = vehicles.filter((v) => vehicleIdsWithProblems.has(v.id));
  const candidates = pool.length > 0 ? pool : vehicles;
  return candidates[Math.floor(Math.random() * candidates.length)]?.id || null;
}

function WrenchItGuideShell() {
  const {
    firebaseUser,
    profile,
    isAdmin,
    isModerator,
    authReady,
    catalogSyncedTick,
    justSignedUp,
    dismissWelcomeTour,
    reloadProfile,
  } = useAuth();

  const [initialRoute] = useState(() =>
    parseAppPath(typeof window !== 'undefined' ? window.location.pathname : '/'),
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialRoute.tab);
  const [viewAsRole, setViewAsRole] = useState<ViewAsRoleState>({ mode: 'off' });
  const [initialSnapshot] = useState(() => loadCatalogOfflineSnapshot());
  const [vehicles, setVehicles] = useState<Vehicle[]>(() => initialSnapshot?.vehicles || []);
  const [problems, setProblems] = useState<Problem[]>(() => initialSnapshot?.problems || []);
  const [guides, setGuides] = useState<RepairGuide[]>(() => initialSnapshot?.guides || []);
  const [garageCars, setGarageCars] = useState<GarageCar[]>([]);
  const [serviceLogs, setServiceLogs] = useState<ServiceLog[]>([]);
  const [vehicleFollows, setVehicleFollows] = useState<VehicleFollow[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [signupEvents, setSignupEvents] = useState<SignupEvent[]>([]);
  const { activeTheme, isManagedThemeActive, isDraftPreviewing, stopDraftPreview } = useThemeManager();
  const [adminFocus, setAdminFocus] = useState<{
    section: 'signup-alerts' | 'theme-manager' | 'articles';
    nonce: number;
    article?: Article | null;
  } | null>(null);
  const [initialHomeStats] = useState<HomeSummaryStats | null>(() => readCachedHomeStats());
  const [walletSavingsSummary, setWalletSavingsSummary] = useState<WalletSavingsSummary>(() =>
    initialHomeStats
      ? {
          ...EMPTY_WALLET_SUMMARY,
          siteTotalDollars: initialHomeStats.siteTotalDollars,
          siteFixCount: initialHomeStats.siteFixCount,
        }
      : EMPTY_WALLET_SUMMARY,
  );
  const [homeOpenQuestionsCount, setHomeOpenQuestionsCount] = useState<number>(
    () => initialHomeStats?.openQuestionsCount ?? 0,
  );
  const [communityExtrasLoaded, setCommunityExtrasLoaded] = useState(false);
  const [helpQuestions, setHelpQuestions] = useState<HelpQuestion[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(() =>
    readCachedSiteSettings(),
  );
  const [loadingCatalog, setLoadingCatalog] = useState(
    () => !(initialSnapshot && initialSnapshot.vehicles.length > 0),
  );

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(() => {
    if (initialRoute.vehicleId) return initialRoute.vehicleId;
    const list = initialSnapshot?.vehicles || [];
    if (list.length === 0) return null;
    const remembered = readLastSavedVehicleId();
    if (remembered && list.some((v) => v.id === remembered)) return remembered;
    return pickRandomVehicleId(list, initialSnapshot?.problems || []);
  });
  const [selectedVehicleFromUrl, setSelectedVehicleFromUrl] = useState<boolean>(
    Boolean(initialRoute.vehicleId),
  );
  const [selectedProblem, setSelectedProblem] = useState<Problem | null>(null);
  const [activeGuide, setActiveGuide] = useState<RepairGuide | null>(null);
  const [pendingGuideId, setPendingGuideId] = useState<string | null>(initialRoute.guideId);
  const [activeObdCode, setActiveObdCode] = useState<string | null>(initialRoute.obdCode);
  const [focusedHelpQuestionId, setFocusedHelpQuestionId] = useState<string | null>(null);
  const [viewingProfileUid, setViewingProfileUid] = useState<string | null>(null);
  const [dmThreads, setDmThreads] = useState<DmThread[]>([]);
  const [userBlocks, setUserBlocks] = useState<UserBlock[]>([]);
  const [selectedDmThreadId, setSelectedDmThreadId] = useState<string | null>(null);
  const [startMessageTarget, setStartMessageTarget] = useState<StartMessageTarget | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [legalPage, setLegalPage] = useState<LegalPageType | null>(initialRoute.legalPage);
  const [manualTourOpen, setManualTourOpen] = useState(false);
  const [guestTourOpen, setGuestTourOpen] = useState(false);
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [postModalVehicle, setPostModalVehicle] = useState<Vehicle | null>(null);
  const [postModalProblem, setPostModalProblem] = useState<Problem | null>(null);
  const [postModalDraft, setPostModalDraft] = useState<GuideWriterPublishPayload | null>(null);
  const [editingGuide, setEditingGuide] = useState<RepairGuide | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>(readDismissedAlerts);
  const [alertsExpanded, setAlertsExpanded] = useState(false);
  const [featuredOpen, setFeaturedOpen] = useState<boolean>(readInitialFeaturedOpen);
  const [themeMode, setThemeMode] = useState<ThemeMode>(readSavedThemeMode);
  const [hasSavedLastVehicle, setHasSavedLastVehicle] = useState<boolean>(() =>
    Boolean(readLastSavedVehicleId()),
  );
  const [articles, setArticles] = useState<Article[]>([]);
  const [articlesLoaded, setArticlesLoaded] = useState(false);
  const [partsTools, setPartsTools] = useState<PartToolItem[]>([]);
  const [partsToolsLoaded, setPartsToolsLoaded] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [activeDiagnosticTopicId, setActiveDiagnosticTopicId] = useState<string | null>(
    () => initialRoute.diagnosticTopicId,
  );
  const [diagnosticTopicOverrides, setDiagnosticTopicOverrides] = useState<DiagnosticTopicDoc[]>(
    [],
  );
  const [activeArticleSlug, setActiveArticleSlug] = useState<string | null>(
    () => initialRoute.articleSlug,
  );
  const [selectedMaintenanceCarId, setSelectedMaintenanceCarId] = useState<string>('');

  useEffect(() => {
    let active = true;
    const loadArticles = () => {
      fetchPublishedArticles(100)
        .then((list) => {
          if (active) setArticles(list);
        })
        .finally(() => {
          if (active) setArticlesLoaded(true);
        });
    };
    loadArticles();
    const unsubArticles = subscribeArticlesChanged(loadArticles);
    fetchPublishedPartsTools(80)
      .then((list) => {
        if (active) setPartsTools(list);
      })
      .finally(() => {
        if (active) setPartsToolsLoaded(true);
      });
    return () => {
      active = false;
      unsubArticles();
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'tips') return;
    let active = true;
    fetchPublishedArticles(100).then((list) => {
      if (active) {
        setArticles(list);
        setArticlesLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, [activeTab]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen((open) => !open);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!selectedMaintenanceCarId && garageCars.length > 0) {
      setSelectedMaintenanceCarId(garageCars[0].id);
    }
  }, [garageCars, selectedMaintenanceCarId]);

  const effectiveSiteSettings = useMemo(
    () => computeEffectiveSiteSettings(siteSettings),
    [siteSettings],
  );

  const curatedCollections = useMemo(
    () => parseGuideCollections(siteSettings?.guideCollectionsJson),
    [siteSettings?.guideCollectionsJson],
  );

  useEffect(() => {
    if (!isManagedThemeActive) {
      applyThemeAndAccent(themeMode, siteSettings?.brandAccentPreset || 'orange');
    }
  }, [isManagedThemeActive, themeMode, siteSettings?.brandAccentPreset]);

  useEffect(() => {
    document.body.setAttribute('data-in-admin', activeTab === 'admin' ? 'true' : 'false');
  }, [activeTab]);

  const handleToggleTheme = useCallback(() => {
    setThemeMode((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      saveThemeMode(next);
      return next;
    });
  }, []);

  const followedVehicleIds = useMemo(
    () => new Set(vehicleFollows.map((f) => f.vehicleId)),
    [vehicleFollows],
  );
  const mergedNotifications = useMemo(() => {
    if (!isAdmin || !firebaseUser || viewAsRole.mode !== 'off') return notifications;
    const signupNotifs = signupEvents
      .slice(0, 20)
      .map((ev) => signupEventToNotification(ev, firebaseUser.uid));
    return [...signupNotifs, ...notifications].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
  }, [isAdmin, firebaseUser, viewAsRole.mode, signupEvents, notifications]);
  const unreadNotificationCount = useMemo(
    () => mergedNotifications.filter((n) => !n.isRead).length,
    [mergedNotifications],
  );
  const blockedUids = useMemo(
    () => new Set(userBlocks.map((b) => b.blockedId)),
    [userBlocks],
  );
  const unreadMessageCount = useMemo(() => {
    if (!firebaseUser) return 0;
    let count = 0;
    for (const thread of dmThreads) {
      const otherUid = getOtherParticipantId(thread, firebaseUser.uid);
      if (blockedUids.has(otherUid)) continue;
      if (thread.status === 'pending' && thread.initiatorId !== firebaseUser.uid) {
        count += 1;
      } else if (thread.status === 'accepted' && thread.unreadBy?.includes(firebaseUser.uid)) {
        count += 1;
      }
    }
    return count;
  }, [dmThreads, firebaseUser, blockedUids]);
  const mentionCandidates = useMemo<MentionCandidate[]>(() => {
    const map = new Map<string, MentionCandidate>();
    for (const g of guides) {
      if (g.authorId && g.authorName?.trim() && !map.has(g.authorId)) {
        map.set(g.authorId, { uid: g.authorId, username: g.authorName.trim() });
      }
    }
    for (const q of helpQuestions) {
      if (q.authorId && q.authorName?.trim() && !map.has(q.authorId)) {
        map.set(q.authorId, { uid: q.authorId, username: q.authorName.trim() });
      }
    }
    return Array.from(map.values());
  }, [guides, helpQuestions]);

  const loadCatalog = useCallback(async () => {
    try {
      const data = await fetchCatalogData();
      setVehicles(data.vehicles);
      setProblems(data.problems);
      setGuides((prev) => {
        const fullById = new Map<string, RepairGuide>();
        for (const existing of prev) {
          if (!existing.isSummaryOnly) fullById.set(existing.id, existing);
        }
        return data.guides.map((g) => {
          if (!g.isSummaryOnly) return g;
          const hydrated = fullById.get(g.id);
          if (!hydrated) return g;
          return {
            ...hydrated,
            authorId: g.authorId,
            authorName: g.authorName,
            authorPhotoUrl: g.authorPhotoUrl,
            authorReputation: g.authorReputation,
            authorVerified: g.authorVerified,
            ratingSum: g.ratingSum,
            ratingCount: g.ratingCount,
            averageRating: g.averageRating,
            helpfulCount: g.helpfulCount,
            commentCount: g.commentCount,
            isVerifiedGuide: g.isVerifiedGuide,
            stepCount: g.stepCount ?? hydrated.steps.length,
            photoCount: g.photoCount ?? hydrated.photos.length,
          };
        });
      });
      saveCatalogOfflineSnapshot({
        vehicles: data.vehicles,
        problems: data.problems,
        guides: data.guides,
      });
      for (const guide of data.guides) {
        syncSavedOfflineGuideIfPresent(guide);
      }
      setActiveGuide((prev) => {
        if (!prev) return null;
        const latest = data.guides.find((g) => g.id === prev.id);
        if (!latest) return prev;
        if (latest.isSummaryOnly && !prev.isSummaryOnly) {
          return {
            ...prev,
            authorId: latest.authorId,
            authorName: latest.authorName,
            authorPhotoUrl: latest.authorPhotoUrl,
            authorReputation: latest.authorReputation,
            authorVerified: latest.authorVerified,
            ratingSum: latest.ratingSum,
            ratingCount: latest.ratingCount,
            averageRating: latest.averageRating,
            helpfulCount: latest.helpfulCount,
            commentCount: latest.commentCount,
            isVerifiedGuide: latest.isVerifiedGuide,
          };
        }
        return latest;
      });
      setSelectedVehicleId((prev) => {
        if (prev && data.vehicles.some((v) => v.id === prev)) return prev;
        if (prev && !data.vehicles.some((v) => v.id === prev)) {
          setSelectedVehicleFromUrl(false);
        }
        const remembered = readLastSavedVehicleId();
        if (remembered && data.vehicles.some((v) => v.id === remembered)) {
          return remembered;
        }
        return pickRandomVehicleId(data.vehicles, data.problems);
      });
    } catch {
      const snapshot = loadCatalogOfflineSnapshot();
      const offlineSaved = getSavedOfflineGuides().map((item) => item.guide);
      if (snapshot || offlineSaved.length > 0) {
        const mergedMap = new Map<string, RepairGuide>();
        for (const g of snapshot?.guides || []) {
          mergedMap.set(g.id, g);
        }
        for (const g of offlineSaved) {
          mergedMap.set(g.id, g);
        }
        const fallbackGuides = Array.from(mergedMap.values());
        const fallbackVehicles = snapshot?.vehicles || [];
        const fallbackProblems = snapshot?.problems || [];
        setVehicles(fallbackVehicles);
        setProblems(fallbackProblems);
        setGuides(fallbackGuides);
        setSelectedVehicleId(
          (prev) => prev || pickRandomVehicleId(fallbackVehicles, fallbackProblems),
        );
      }
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const s = await fetchSiteSettings();
      setSiteSettings(s);
      writeCachedSiteSettings(s);
    } catch {
      // Optional settings doc may not exist yet
    }
  }, []);

  const loadHomeStats = useCallback(async () => {
    try {
      const stats = await fetchHomeSummaryStats();
      setHomeOpenQuestionsCount(stats.openQuestionsCount);
      setWalletSavingsSummary((prev) => ({
        ...prev,
        siteTotalDollars: stats.siteTotalDollars,
        siteFixCount: stats.siteFixCount,
      }));
      writeCachedHomeStats(stats);
    } catch {
      // Non-fatal fallback
    }
  }, []);

  const loadCommunityExtras = useCallback(async () => {
    try {
      const [savings, questions] = await Promise.all([
        fetchWalletSavingsSummary(),
        fetchHelpQuestions(),
      ]);
      const openCount = questions.filter((q) => q.status === 'open').length;
      setWalletSavingsSummary(savings);
      setHelpQuestions(questions);
      setHomeOpenQuestionsCount(openCount);
      setCommunityExtrasLoaded(true);
      writeCachedHomeStats({
        siteTotalDollars: savings.siteTotalDollars,
        siteFixCount: savings.siteFixCount,
        openQuestionsCount: openCount,
      });
    } catch {
      // Fallback safely if optional reads fail temporarily
    }
  }, []);

  const loadGarage = useCallback(async () => {
    if (!authReady || !firebaseUser) {
      setGarageCars([]);
      setServiceLogs([]);
      return;
    }
    const [cars, logs] = await Promise.all([
      fetchMyGarageCars(firebaseUser.uid),
      fetchMyServiceLogs(firebaseUser.uid).catch(() => [] as ServiceLog[]),
    ]);
    setGarageCars(cars);
    setServiceLogs(logs);
  }, [authReady, firebaseUser]);

  useEffect(() => {
    void loadCatalog();
    void loadSettings();
    let cancelled = false;
    const scheduleStats = () => {
      if (!cancelled) void loadHomeStats();
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = (
        window as Window & {
          requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
          cancelIdleCallback?: (handle: number) => void;
        }
      ).requestIdleCallback(scheduleStats, { timeout: 1500 });
      return () => {
        cancelled = true;
        (window as Window & { cancelIdleCallback?: (handle: number) => void }).cancelIdleCallback?.(id);
      };
    }
    const timer = globalThis.setTimeout(scheduleStats, 400);
    return () => {
      cancelled = true;
      globalThis.clearTimeout(timer);
    };
  }, [loadCatalog, loadSettings, loadHomeStats]);

  // Lazily load full wallet_savings & help_questions lists only when visiting views that need them
  useEffect(() => {
    if (communityExtrasLoaded) return;
    if (
      activeTab === 'guides' ||
      activeTab === 'needs-help' ||
      activeTab === 'leaderboard' ||
      activeTab === 'profile'
    ) {
      void loadCommunityExtras();
    }
  }, [activeTab, communityExtrasLoaded, loadCommunityExtras]);

  useEffect(() => {
    let lastRefreshAt = Date.now();
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastRefreshAt < 60_000) return;
      lastRefreshAt = now;
      loadCatalog();
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [loadCatalog]);

  useEffect(() => {
    if (catalogSyncedTick > 0) {
      loadCatalog();
      loadCommunityExtras();
    }
  }, [catalogSyncedTick, loadCatalog, loadCommunityExtras]);

  useEffect(() => {
    loadGarage();
  }, [loadGarage]);

  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setNotifications([]);
      return;
    }
    const unsub = subscribeToNotifications(firebaseUser.uid, setNotifications);
    return () => unsub();
  }, [authReady, firebaseUser]);

  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setDmThreads([]);
      setUserBlocks([]);
      setSelectedDmThreadId(null);
      return;
    }
    const unsub = subscribeToMyDmThreads(firebaseUser.uid, setDmThreads);
    let active = true;
    fetchMyBlocks(firebaseUser.uid)
      .then((list) => {
        if (active) setUserBlocks(list);
      })
      .catch(() => {});
    return () => {
      active = false;
      unsub();
    };
  }, [authReady, firebaseUser]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified || !isAdmin) {
      setSignupEvents([]);
      return;
    }
    const unsub = subscribeToSignupEvents(
      (items) => setSignupEvents(items),
      (fresh) => {
        const who = fresh.displayName || (fresh.status === 'completed' ? 'New Member' : 'A visitor');
        if (fresh.status === 'completed') {
          notify(`New user signed up: ${who} (${fresh.accountType})`);
        } else {
          notify(`Signup stopped early: ${who} — ${fresh.stopReason || 'closed before finishing'}`);
        }
      },
    );
    return () => unsub();
  }, [authReady, firebaseUser, isAdmin]);

  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setVehicleFollows([]);
      return;
    }
    let active = true;
    fetchMyVehicleFollows(firebaseUser.uid)
      .then(async (existing) => {
        if (!active) return;
        setVehicleFollows(existing);
        if (
          firebaseUser.emailVerified &&
          !profile?.isSuspended &&
          garageCars.length > 0 &&
          vehicles.length > 0
        ) {
          const synced = await syncGarageVehicleFollows(
            garageCars,
            vehicles,
            firebaseUser.uid,
            existing,
          );
          if (active) setVehicleFollows(synced);
        }
      })
      .catch(() => {
        // Non-fatal if follows fetch fails offline
      });
    return () => {
      active = false;
    };
  }, [authReady, firebaseUser, profile?.isSuspended, garageCars, vehicles]);

  useEffect(() => {
    if (!authReady) return;
    if (firebaseUser) {
      setGuestTourOpen(false);
      return;
    }
    if (initialRoute.legalPage || initialRoute.guideId || initialRoute.vehicleId || initialRoute.obdCode) {
      return;
    }
    try {
      const seen = window.localStorage.getItem('torquebay_guest_tour_seen_v1');
      if (!seen) {
        setGuestTourOpen(true);
      }
    } catch {
      setGuestTourOpen(true);
    }
  }, [authReady, firebaseUser, initialRoute]);

  function notify(msg: string) {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 4500);
  }

  function handleOpenPostFix(vehicle?: Vehicle, problem?: Problem) {
    if (!firebaseUser || !profile) {
      setAuthModalOpen(true);
      return;
    }
    if (!firebaseUser.emailVerified) {
      setActiveTab('profile');
      notify('Please verify your email address before posting a repair guide.');
      return;
    }
    if (profile.isSuspended) {
      notify('Your account is currently suspended from posting.');
      return;
    }
    setEditingGuide(null);
    setPostModalDraft(null);
    setPostModalVehicle(vehicle || vehicles.find((v) => v.id === selectedVehicleId) || null);
    setPostModalProblem(problem || null);
    setPostModalOpen(true);
  }

  function handlePublishWriterDraft(payload: GuideWriterPublishPayload) {
    if (!firebaseUser || !profile) {
      setAuthModalOpen(true);
      notify('Sign in to publish your repair guide to the community.');
      return;
    }
    if (!firebaseUser.emailVerified) {
      setActiveTab('profile');
      notify('Please verify your email address before posting a repair guide.');
      return;
    }
    if (profile.isSuspended) {
      notify('Your account is currently suspended from posting.');
      return;
    }
    setEditingGuide(null);
    setPostModalDraft(payload);
    setPostModalVehicle(vehicles.find((v) => v.id === selectedVehicleId) || null);
    setPostModalProblem(null);
    setPostModalOpen(true);
    if (payload.photos.length > 0) {
      notify('Draft loaded into Post Your Fix. Please attach photos inside the form to upload them.');
    }
  }

  function handleNavigateByPath(targetPath: string) {
    const parsed = parseAppPath(targetPath);
    setLegalPage(parsed.legalPage);
    if (parsed.legalPage) {
      pushPath(parsed.canonicalPath);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setActiveGuide(null);
    setPendingGuideId(parsed.guideId);
    setActiveObdCode(parsed.obdCode);
    setActiveDiagnosticTopicId(parsed.diagnosticTopicId);
    setActiveArticleSlug(parsed.articleSlug);
    if (parsed.vehicleId) {
      setSelectedVehicleId(parsed.vehicleId);
      setSelectedVehicleFromUrl(true);
    } else if (parsed.tab === 'lookup') {
      setSelectedVehicleFromUrl(false);
    }
    setActiveTab(parsed.tab);
    pushPath(parsed.canonicalPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleHeaderPrimaryAction() {
    if (!firebaseUser) {
      setAuthModalOpen(true);
      return;
    }
    handleOpenPostFix();
  }

  const pushPath = useCallback((targetPath: string, replace = false) => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname === targetPath) return;
    if (replace) {
      window.history.replaceState({}, '', targetPath);
    } else {
      window.history.pushState({}, '', targetPath);
    }
  }, []);

  useEffect(() => {
    if (!pendingGuideId) return;
    const matched = guides.find((g) => g.id === pendingGuideId);
    if (matched && !matched.isSummaryOnly) {
      setActiveGuide(matched);
      setActiveTab('guides');
      setPendingGuideId(null);
      return;
    }
    if (matched && matched.isSummaryOnly) {
      setActiveGuide(matched);
      setActiveTab('guides');
    }
    if (loadingCatalog) return;
    let cancelled = false;
    fetchGuideById(pendingGuideId)
      .then((fetched) => {
        if (cancelled) return;
        if (fetched) {
          setGuides((prev) =>
            prev.some((g) => g.id === fetched.id)
              ? prev.map((g) => (g.id === fetched.id ? fetched : g))
              : [fetched, ...prev],
          );
          setActiveGuide(fetched);
          setActiveTab('guides');
        } else {
          notify('That repair guide could not be found.');
          pushPath('/guides', true);
        }
        setPendingGuideId(null);
      })
      .catch(() => {
        if (!cancelled) setPendingGuideId(null);
      });
    return () => {
      cancelled = true;
    };
  }, [pendingGuideId, guides, loadingCatalog, pushPath]);

  useEffect(() => {
    function handlePopState() {
      const parsed = parseAppPath(window.location.pathname);
      setLegalPage(parsed.legalPage);
      if (parsed.legalPage) return;
      setActiveTab(parsed.tab);
      setActiveObdCode(parsed.obdCode);
      setActiveDiagnosticTopicId(parsed.diagnosticTopicId);
      setActiveArticleSlug(parsed.articleSlug);
      if (parsed.vehicleId) {
        setSelectedVehicleId(parsed.vehicleId);
        setSelectedVehicleFromUrl(true);
      } else if (parsed.tab === 'lookup') {
        setSelectedVehicleFromUrl(false);
      }
      if (parsed.guideId) {
        const local = guides.find((g) => g.id === parsed.guideId);
        if (local) {
          setActiveGuide(local);
          setPendingGuideId(null);
        } else {
          setPendingGuideId(parsed.guideId);
        }
      } else {
        setActiveGuide(null);
        setPendingGuideId(null);
      }
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [guides]);

  function openLegalPage(page: LegalPageType) {
    setLegalPage(page);
    setAuthModalOpen(false);
    pushPath(page === 'terms' ? '/terms' : '/privacy');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeLegalPage() {
    setLegalPage(null);
    setActiveTab('lookup');
    setSelectedVehicleFromUrl(false);
    pushPath('/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function hydrateGuideInBackground(guideId: string) {
    fetchGuideById(guideId)
      .then((fetched) => {
        if (!fetched) return;
        setGuides((prev) =>
          prev.some((g) => g.id === fetched.id)
            ? prev.map((g) => (g.id === fetched.id ? fetched : g))
            : [fetched, ...prev],
        );
        setActiveGuide((prev) => (prev && prev.id === fetched.id ? fetched : prev));
      })
      .catch(() => {
        // Offline or transient read failure; keep summary shell visible
      });
  }

  function openGuidePage(guide: RepairGuide) {
    setLegalPage(null);
    setActiveGuide(guide);
    setPendingGuideId(null);
    setActiveTab('guides');
    pushPath(buildGuidePath(guide.id));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (guide.isSummaryOnly) {
      hydrateGuideInBackground(guide.id);
    }
  }

  async function openEditGuideModal(guide: RepairGuide) {
    if (!guide.isSummaryOnly) {
      setEditingGuide(guide);
      setPostModalOpen(true);
      return;
    }
    try {
      const fetched = await fetchGuideById(guide.id);
      if (fetched) {
        setGuides((prev) =>
          prev.some((g) => g.id === fetched.id)
            ? prev.map((g) => (g.id === fetched.id ? fetched : g))
            : [fetched, ...prev],
        );
        setEditingGuide(fetched);
      } else {
        setEditingGuide(guide);
      }
      setPostModalOpen(true);
    } catch {
      notify('Could not load the full guide to edit.');
    }
  }

  function openVehiclePage(vehicleId: string) {
    setLegalPage(null);
    setActiveGuide(null);
    setPendingGuideId(null);
    setSelectedVehicleId(vehicleId);
    setSelectedVehicleFromUrl(true);
    setSelectedProblem(null);
    setActiveTab('lookup');
    saveLastVehicleId(vehicleId);
    setHasSavedLastVehicle(true);
    pushPath(buildVehiclePath(vehicleId));
  }

  function handleNavigate(tab: ActiveTab) {
    setLegalPage(null);
    setActiveGuide(null);
    setPendingGuideId(null);
    if (tab !== 'profile') {
      setViewingProfileUid(null);
    }
    if (tab === 'guides' && activeTab !== 'guides') {
      setSelectedProblem(null);
    }
    if (tab === 'lookup') {
      setSelectedVehicleFromUrl(false);
    }
    if (tab === 'obd-codes') {
      setActiveObdCode(null);
    }
    if (tab === 'diagnostics') {
      setActiveDiagnosticTopicId(null);
    }
    if (tab === 'tips') {
      setActiveArticleSlug(null);
    }
    setActiveTab(tab);
    pushPath(buildTabPath(tab));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleEditArticle(article: Article) {
    if (!effectiveIsAdmin) return;
    setAdminFocus({ section: 'articles', nonce: Date.now(), article });
    handleNavigate('admin');
  }

  useEffect(() => {
    const path = window.location.pathname || '/';
    trackAnalyticsEvent('page_view', path, path, { tab: activeTab }, `pv:${path}`);
    if (activeTab === 'diagnostics' && activeDiagnosticTopicId) {
      trackAnalyticsEvent(
        'diagnostic_view',
        activeDiagnosticTopicId,
        activeDiagnosticTopicId,
        { placement: 'diagnostic_center' },
        `diag:${activeDiagnosticTopicId}`,
      );
    } else if (activeTab === 'obd-codes' && activeObdCode) {
      trackAnalyticsEvent(
        'obd_view',
        activeObdCode.toUpperCase(),
        activeObdCode.toUpperCase(),
        { placement: 'obd_code' },
        `obd:${activeObdCode.toUpperCase()}`,
      );
    }
  }, [activeTab, activeDiagnosticTopicId, activeObdCode]);

  async function handleSaveToGarage(
    vehicle: Vehicle,
    options?: {
      nickname?: string;
      mileage?: number;
      openPostFixAfter?: boolean;
    },
  ) {
    if (!firebaseUser || !profile) {
      setAuthModalOpen(true);
      return;
    }
    if (!firebaseUser.emailVerified) {
      setActiveTab('profile');
      notify('Verify your email to save vehicles to My Garage.');
      return;
    }
    if (profile.isSuspended) {
      notify('Your account is currently suspended.');
      return;
    }

    const existingGarage = garageCars.find(
      (gc) =>
        gc.vehicleId === vehicle.id ||
        resolveCatalogVehicleForGarageCar(gc, [vehicle])?.id === vehicle.id,
    );
    if (existingGarage) {
      notify(`${formatVehicleTitle(vehicle)} is already in My Garage.`);
      if (options?.openPostFixAfter) {
        const existingProb = problems.find((p) => p.vehicleId === vehicle.id);
        handleOpenPostFix(vehicle, existingProb);
      }
      return;
    }

    const added = await addCarToMyGarage(firebaseUser.uid, {
      vehicleId: vehicle.id,
      year: vehicle.year,
      make: vehicle.make,
      model: vehicle.model,
      engine: vehicle.engine,
      nickname: options?.nickname || '',
      mileage: options?.mileage ?? 60000,
    });
    setGarageCars((prev) => [added, ...prev]);

    // Ensure the saved vehicle has at least one linked catalog problem so user can post a fix right away
    let linkedProblem = problems.find((p) => p.vehicleId === vehicle.id);
    if (!linkedProblem) {
      const ensured = await ensureVehicleHasCatalogProblem(vehicle, profile);
      linkedProblem = ensured.problem;
      if (ensured.wasCreated) {
        setProblems((prev) =>
          prev.some((p) => p.id === ensured.problem.id) ? prev : [ensured.problem, ...prev],
        );
        setVehicles((prev) =>
          prev.map((v) =>
            v.id === vehicle.id ? { ...v, problemCount: v.problemCount + 1 } : v,
          ),
        );
      }
    }

    try {
      const follow = await followVehicle(vehicle, firebaseUser.uid);
      setVehicleFollows((prev) =>
        prev.some((f) => f.id === follow.id) ? prev : [follow, ...prev],
      );
    } catch {
      // Non-fatal if follow write encounters transient issues
    }

    notify(`Saved ${vehicle.year} ${vehicle.make} ${vehicle.model} to My Garage.`);
    if (options?.openPostFixAfter) {
      handleOpenPostFix(vehicle, linkedProblem);
    }
  }

  async function handleToggleFollowVehicle(vehicle: Vehicle) {
    if (!firebaseUser || !profile) {
      setAuthModalOpen(true);
      return;
    }
    if (!firebaseUser.emailVerified) {
      setActiveTab('profile');
      notify('Please verify your email address before following vehicles.');
      return;
    }
    if (profile.isSuspended) {
      notify('Your account is currently suspended.');
      return;
    }

    const label = formatVehicleTitle(vehicle);
    if (followedVehicleIds.has(vehicle.id)) {
      await unfollowVehicle(vehicle.id, firebaseUser.uid, true);
      setVehicleFollows((prev) => prev.filter((f) => f.vehicleId !== vehicle.id));
      notify(`Muted alerts for ${label}.`);
    } else {
      const created = await followVehicle(vehicle, firebaseUser.uid);
      setVehicleFollows((prev) =>
        prev.some((f) => f.id === created.id) ? prev : [created, ...prev],
      );
      notify(`Following ${label} — you'll get alerts when new fixes are posted.`);
    }
  }

  async function handleUnfollowById(vehicleId: string, vehicleLabel: string) {
    if (!firebaseUser) return;
    await unfollowVehicle(vehicleId, firebaseUser.uid, true);
    setVehicleFollows((prev) => prev.filter((f) => f.vehicleId !== vehicleId));
    notify(`Unfollowed ${vehicleLabel}.`);
  }

  async function handleNotificationClick(item: AppNotification) {
    if (item.targetType === 'signup_event') {
      if (!item.isRead) {
        setSignupEvents((prev) =>
          prev.map((ev) => (ev.id === item.id ? { ...ev, isReadByAdmin: true } : ev)),
        );
        void markSignupEventRead(item.id).catch(() => {});
      }
      setActiveGuide(null);
      setAdminFocus({ section: 'signup-alerts', nonce: Date.now() });
      handleNavigate('admin');
      return;
    }

    if (!item.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
      );
      void markNotificationRead(item.id).catch(() => {});
    }

    if (item.targetType === 'guide') {
      const localGuide = guides.find((g) => g.id === item.targetId);
      if (localGuide) {
        openGuidePage(localGuide);
        return;
      }
      try {
        const fetched = await fetchGuideById(item.targetId);
        if (fetched) {
          setGuides((prev) =>
            prev.some((g) => g.id === fetched.id) ? prev : [fetched, ...prev],
          );
          openGuidePage(fetched);
          return;
        }
      } catch {
        // Fall through to unavailable message
      }
      notify('That repair guide is no longer available.');
      return;
    }

    if (item.targetType === 'help_question') {
      setActiveGuide(null);
      setFocusedHelpQuestionId(item.targetId);
      setActiveTab('needs-help');
      pushPath('/needs-help');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (item.targetType === 'dm_thread') {
      setActiveGuide(null);
      setSelectedDmThreadId(item.targetId);
      setActiveTab('messages');
      pushPath('/messages');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (item.targetType === 'site') {
      return;
    }

    openVehiclePage(item.targetId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleMessageAuthor(authorUid: string, guide: RepairGuide) {
    if (!firebaseUser || !profile) {
      setAuthModalOpen(true);
      return;
    }
    if (!firebaseUser.emailVerified) {
      setActiveTab('profile');
      notify('Please verify your email address before sending direct messages.');
      return;
    }
    if (blockedUids.has(authorUid)) {
      notify('Unblock this member in Messages before sending a direct message.');
      return;
    }
    let recipient: UserPublicProfile | null = null;
    try {
      recipient = await getUserPublicProfile(authorUid);
    } catch {
      recipient = null;
    }
    if (!recipient) {
      notify('Could not load this author profile right now.');
      return;
    }
    setStartMessageTarget({
      recipient,
      contextType: 'guide',
      contextId: guide.id,
      contextLabel: guide.title,
    });
  }

  async function handleToggleBlockUser(uid: string, username: string) {
    if (!firebaseUser || !profile) {
      setAuthModalOpen(true);
      return;
    }
    try {
      if (blockedUids.has(uid)) {
        await unblockUser(firebaseUser.uid, uid);
        setUserBlocks((prev) => prev.filter((b) => b.blockedId !== uid));
        notify(`Unblocked ${username}.`);
      } else {
        const created = await blockUser(firebaseUser.uid, uid, username);
        setUserBlocks((prev) => [created, ...prev.filter((b) => b.blockedId !== uid)]);
        notify(`Blocked ${username}.`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update block list.');
    }
  }

  async function handleAddProblem(
    vehicle: Vehicle,
    input: {
      category: ProblemCategory;
      title: string;
      symptoms: string;
      symptomTags?: SymptomTag[];
      dtcCodes: string[];
      severity: ProblemSeverity;
    },
  ): Promise<Problem> {
    if (!firebaseUser || !profile) {
      setAuthModalOpen(true);
      throw new Error('Sign in required.');
    }
    if (!firebaseUser.emailVerified) {
      throw new Error('Verify your email address before adding a problem.');
    }
    if (profile.isSuspended) {
      throw new Error('Your account is currently suspended.');
    }
    const created = await createProblem(vehicle, input, profile);
    setProblems((prev) => [created, ...prev]);
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === vehicle.id ? { ...v, problemCount: v.problemCount + 1 } : v,
      ),
    );
    notify('Added problem to vehicle catalog.');
    return created;
  }

  async function handleAddVehicle(input: {
    year: number;
    make: string;
    model: string;
    engine: string;
    trim: string;
    bodyStyle: string;
    alsoSaveToGarage?: boolean;
    initialProblem?: {
      category: ProblemCategory;
      title: string;
      symptoms: string;
      symptomTags?: SymptomTag[];
      dtcCodes: string[];
      severity: ProblemSeverity;
    };
    openPostFixAfter?: boolean;
  }): Promise<Vehicle> {
    if (!firebaseUser || !profile) {
      setAuthModalOpen(true);
      throw new Error('Sign in required.');
    }
    if (!firebaseUser.emailVerified) {
      throw new Error('Verify your email address before adding a vehicle.');
    }
    if (profile.isSuspended) {
      throw new Error('Your account is currently suspended.');
    }
    if (siteSettings?.allowCommunityVehicles === false && !isAdmin) {
      throw new Error('Adding new catalog vehicles is currently restricted to administrators.');
    }

    const localMatch = findMatchingCatalogVehicles(vehicles, input).exactMatch;
    if (localMatch) {
      throw new DuplicateVehicleError(localMatch);
    }

    const created = await createVehicle(input, firebaseUser.uid);
    const { problem: linkedProblem, wasCreated } = await ensureVehicleHasCatalogProblem(
      created,
      profile,
      input.initialProblem,
    );

    const updatedVehicle: Vehicle = {
      ...created,
      problemCount: wasCreated ? 1 : created.problemCount,
    };

    setVehicles((prev) =>
      prev.some((v) => v.id === updatedVehicle.id) ? prev : [updatedVehicle, ...prev],
    );
    setProblems((prev) =>
      prev.some((p) => p.id === linkedProblem.id) ? prev : [linkedProblem, ...prev],
    );
    setSelectedVehicleId(updatedVehicle.id);

    if (input.alsoSaveToGarage) {
      const addedGarage = await addCarToMyGarage(firebaseUser.uid, {
        vehicleId: updatedVehicle.id,
        year: updatedVehicle.year,
        make: updatedVehicle.make,
        model: updatedVehicle.model,
        engine: updatedVehicle.engine,
        nickname: '',
        mileage: 60000,
      });
      setGarageCars((prev) => [addedGarage, ...prev]);
      try {
        const follow = await followVehicle(updatedVehicle, firebaseUser.uid);
        setVehicleFollows((prev) =>
          prev.some((f) => f.id === follow.id) ? prev : [follow, ...prev],
        );
      } catch {
        // Non-fatal follow error
      }
    }

    notify(
      `Added ${updatedVehicle.year} ${updatedVehicle.make} ${updatedVehicle.model} and linked it to "${linkedProblem.title}".`,
    );

    if (input.openPostFixAfter) {
      handleOpenPostFix(updatedVehicle, linkedProblem);
    }
    return updatedVehicle;
  }

  async function handleGarageAddCar(input: GarageAddSubmitInput) {
    if (!firebaseUser || !profile) {
      setAuthModalOpen(true);
      throw new Error('Sign in required.');
    }
    if (!firebaseUser.emailVerified) {
      throw new Error('Verify your email before saving cars to My Garage.');
    }
    if (profile.isSuspended) {
      throw new Error('Your account is currently suspended.');
    }

    if (input.mode === 'catalog') {
      const catVeh = vehicles.find((v) => v.id === input.vehicleId);
      if (!catVeh) {
        throw new Error('Selected catalog vehicle could not be found.');
      }
      await handleSaveToGarage(catVeh, {
        nickname: input.nickname,
        mileage: input.mileage,
        openPostFixAfter: input.openPostFixAfter,
      });
      return;
    }

    if (siteSettings?.allowCommunityVehicles === false && !isAdmin) {
      throw new Error('Adding unlisted vehicles is currently restricted to administrators.');
    }

    const existing =
      findMatchingCatalogVehicles(vehicles, input).exactMatch ||
      (await findExistingVehicleInFirestore(input));
    if (existing) {
      throw new DuplicateVehicleError(existing);
    }

    const createdVeh = await createVehicle(
      {
        year: input.year,
        make: input.make,
        model: input.model,
        engine: input.engine,
        trim: input.trim,
        bodyStyle: input.bodyStyle,
      },
      firebaseUser.uid,
    );

    const { problem: linkedProblem, wasCreated } = await ensureVehicleHasCatalogProblem(
      createdVeh,
      profile,
      input.initialProblem,
    );

    const updatedVeh: Vehicle = {
      ...createdVeh,
      problemCount: wasCreated ? 1 : createdVeh.problemCount,
    };

    const addedGarage = await addCarToMyGarage(firebaseUser.uid, {
      vehicleId: updatedVeh.id,
      year: updatedVeh.year,
      make: updatedVeh.make,
      model: updatedVeh.model,
      engine: updatedVeh.engine,
      nickname: input.nickname,
      mileage: input.mileage,
    });

    setVehicles((prev) =>
      prev.some((v) => v.id === updatedVeh.id) ? prev : [updatedVeh, ...prev],
    );
    setProblems((prev) =>
      prev.some((p) => p.id === linkedProblem.id) ? prev : [linkedProblem, ...prev],
    );
    setGarageCars((prev) => [addedGarage, ...prev]);
    setSelectedVehicleId(updatedVeh.id);

    try {
      const follow = await followVehicle(updatedVeh, firebaseUser.uid);
      setVehicleFollows((prev) =>
        prev.some((f) => f.id === follow.id) ? prev : [follow, ...prev],
      );
    } catch {
      // Non-fatal follow error
    }

    notify(
      `Saved ${updatedVeh.year} ${updatedVeh.make} ${updatedVeh.model} to My Garage & linked to "${linkedProblem.title}".`,
    );

    if (input.openPostFixAfter) {
      handleOpenPostFix(updatedVeh, linkedProblem);
    }
  }

  async function handleLinkLegacyGarageCar(car: GarageCar) {
    if (!firebaseUser || !profile) {
      setAuthModalOpen(true);
      return;
    }
    if (!firebaseUser.emailVerified) {
      setActiveTab('profile');
      notify('Verify your email before linking vehicles.');
      return;
    }

    let targetVehicle =
      findMatchingCatalogVehicles(vehicles, car).exactMatch ||
      (await findExistingVehicleInFirestore(car));

    if (!targetVehicle) {
      targetVehicle = await createVehicle(
        {
          year: car.year,
          make: car.make,
          model: car.model,
          engine: car.engine,
          trim: '',
          bodyStyle: 'Sedan',
        },
        firebaseUser.uid,
      );
    }

    const { problem: linkedProblem, wasCreated } = await ensureVehicleHasCatalogProblem(
      targetVehicle,
      profile,
    );
    const updatedTarget: Vehicle = {
      ...targetVehicle,
      problemCount: wasCreated ? targetVehicle.problemCount + 1 : targetVehicle.problemCount,
    };

    await linkGarageCarToCatalogVehicle(car.id, updatedTarget);

    setVehicles((prev) => {
      const exists = prev.some((v) => v.id === updatedTarget.id);
      return exists
        ? prev.map((v) => (v.id === updatedTarget.id ? updatedTarget : v))
        : [updatedTarget, ...prev];
    });
    setProblems((prev) =>
      prev.some((p) => p.id === linkedProblem.id) ? prev : [linkedProblem, ...prev],
    );
    setGarageCars((prev) =>
      prev.map((gc) =>
        gc.id === car.id
          ? {
              ...gc,
              vehicleId: updatedTarget.id,
              year: updatedTarget.year,
              make: updatedTarget.make,
              model: updatedTarget.model,
              engine: updatedTarget.engine,
            }
          : gc,
      ),
    );
    try {
      const follow = await followVehicle(updatedTarget, firebaseUser.uid);
      setVehicleFollows((prev) =>
        prev.some((f) => f.id === follow.id) ? prev : [follow, ...prev],
      );
    } catch {
      // Non-fatal follow error
    }

    notify(
      `Linked ${updatedTarget.year} ${updatedTarget.make} ${updatedTarget.model} to catalog & ready for fixes.`,
    );
  }

  async function handleCreateGuide(
    vehicle: Vehicle,
    problem: Problem,
    payload: {
      title: string;
      summary: string;
      difficulty: GuideDifficulty;
      estimatedTime: EstimatedTime;
      tools: string[];
      parts: string[];
      steps: GuideStep[];
      photos: GuidePhoto[];
    },
  ) {
    if (!profile) return;
    const created = await createRepairGuide(vehicle, problem, payload, profile);
    setGuides((prev) => [created, ...prev]);
    setProblems((prev) =>
      prev.map((p) => (p.id === problem.id ? { ...p, fixCount: p.fixCount + 1 } : p)),
    );
    setVehicles((prev) =>
      prev.map((v) => (v.id === vehicle.id ? { ...v, guideCount: v.guideCount + 1 } : v)),
    );
    await reloadProfile();
    setSelectedVehicleId(vehicle.id);
    setSelectedProblem(problem);
    setActiveTab('guides');
    setActiveGuide(created);
    notify('Repair guide published.');
  }

  async function handleEditGuideSubmit(
    guideId: string,
    payload: {
      title: string;
      summary: string;
      difficulty: GuideDifficulty;
      estimatedTime: EstimatedTime;
      tools: string[];
      parts: string[];
      steps: GuideStep[];
      photos: GuidePhoto[];
      category?: ProblemCategory;
      isVerifiedGuide?: boolean;
    },
  ) {
    const existing =
      guides.find((g) => g.id === guideId) ||
      (activeGuide?.id === guideId ? activeGuide : null) ||
      editingGuide ||
      undefined;
    const updatedFields = await updateOwnRepairGuide(guideId, payload, {
      fallbackGuide: existing,
      actingUid: firebaseUser?.uid,
      actingName: profile?.username || firebaseUser?.displayName || 'Admin',
    });
    const nowIso = new Date().toISOString();
    setGuides((prev) =>
      prev.map((g) => {
        if (g.id !== guideId) return g;
        const merged = { ...g, ...updatedFields, updatedAt: nowIso };
        syncSavedOfflineGuideIfPresent(merged);
        return merged;
      }),
    );
    if (activeGuide && activeGuide.id === guideId) {
      const updatedActive = { ...activeGuide, ...updatedFields, updatedAt: nowIso };
      setActiveGuide(updatedActive);
      syncSavedOfflineGuideIfPresent(updatedActive);
    }
    notify('Repair guide updated.');
  }

  async function handleDeleteGuide(guide: RepairGuide) {
    const staffActor = isModerator || isAdmin;
    const delRes = await deleteRepairGuide(guide, {
      deletedByUid: firebaseUser?.uid,
      deletedByName: profile?.username || firebaseUser?.displayName || (isAdmin ? 'Admin' : 'Moderator'),
      queueOnFailure: staffActor,
    });
    removeGuideOffline(guide.id);
    setGuides((prev) => prev.filter((g) => g.id !== guide.id));
    setProblems((prev) =>
      prev.map((p) =>
        p.id === guide.problemId ? { ...p, fixCount: Math.max(0, p.fixCount - 1) } : p,
      ),
    );
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === guide.vehicleId ? { ...v, guideCount: Math.max(0, v.guideCount - 1) } : v,
      ),
    );
    if (activeGuide?.id === guide.id) {
      setActiveGuide(null);
      pushPath('/guides');
    }
    await reloadProfile();
    notify(
      delRes.queuedForCleanup > 0
        ? `Repair guide removed. ${delRes.queuedForCleanup} file${delRes.queuedForCleanup === 1 ? '' : 's'} queued for admin storage cleanup.`
        : 'Repair guide removed.',
    );
  }

  const selectedVehicleObj =
    vehicles.find((v) => v.id === selectedVehicleId) || null;

  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(
    () => getCachedPlatformConfig() || DEFAULT_PLATFORM_CONFIG,
  );
  const [seoOverrides, setSeoOverrides] = useState<SeoOverride[]>(() =>
    getCachedSeoOverridesSync(),
  );
  const [obdOverrides, setObdOverrides] = useState<ObdOverrideDoc[]>(() =>
    getCachedObdOverridesSync(),
  );
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [changelogModalOpen, setChangelogModalOpen] = useState(false);
  const [legalAcceptedIso, setLegalAcceptedIso] = useState<string>(() => {
    try {
      return window.localStorage.getItem('wrenchit_legal_accepted_iso_v1') || '';
    } catch {
      return '';
    }
  });

  const mergedDiagnosticTopics = useMemo(
    () => mergeDiagnosticTopics(diagnosticTopicOverrides),
    [diagnosticTopicOverrides],
  );

  const activeDiagnosticTopicObj = useMemo(() => {
    if (!activeDiagnosticTopicId) return null;
    const slug = activeDiagnosticTopicId.trim().toLowerCase();
    return mergedDiagnosticTopics.find((t) => t.id.toLowerCase() === slug) || null;
  }, [mergedDiagnosticTopics, activeDiagnosticTopicId]);

  const activeArticleObj = useMemo(() => {
    if (!activeArticleSlug) return null;
    return (
      articles.find((a) => a.slug === activeArticleSlug || a.id === activeArticleSlug) || null
    );
  }, [articles, activeArticleSlug]);

  useEffect(() => {
    if (activeTab !== 'diagnostics') return;
    let active = true;
    const loadDiag = (force = false) => {
      void getLiveDiagnosticTopics(force).then((rows) => {
        if (active) setDiagnosticTopicOverrides(rows);
      });
    };
    loadDiag(false);
    const unsub = subscribeOverrideUpdates('diagnostic_topics', () => loadDiag(true));
    return () => {
      active = false;
      unsub();
    };
  }, [activeTab]);

  useEffect(() => {
    syncDocumentSeo({
      tab: activeTab,
      legalPage,
      activeGuide,
      activeArticle: activeArticleObj,
      activeDiagnosticTopic: activeDiagnosticTopicObj,
      diagnosticTopics: mergedDiagnosticTopics,
      selectedVehicle: selectedVehicleObj,
      selectedVehicleFromUrl,
      problems,
      activeObdCode,
      seoOverrides,
      obdOverrides,
      branding: platformConfig.branding,
    });
  }, [
    activeTab,
    legalPage,
    activeGuide,
    activeArticleObj,
    activeDiagnosticTopicObj,
    mergedDiagnosticTopics,
    selectedVehicleObj,
    selectedVehicleFromUrl,
    problems,
    activeObdCode,
    seoOverrides,
    obdOverrides,
    platformConfig.branding,
  ]);

  useEffect(() => {
    let active = true;
    void fetchPlatformConfig(false).then((cfg) => {
      if (active) setPlatformConfig(cfg);
    });
    const loadSeo = (force = false) => {
      void getLiveSeoOverrides(force).then((rows) => {
        if (active) setSeoOverrides(rows);
      });
    };
    const loadObd = (force = false) => {
      void getLiveObdOverrides(force).then((rows) => {
        if (active) setObdOverrides(rows);
      });
    };
    loadSeo(false);
    // Load OBD overrides eagerly only when viewing an OBD-II route (otherwise cached/on demand)
    if (activeTab === 'obd-codes' || activeObdCode) {
      loadObd(false);
    }
    const unsubSeo = subscribeOverrideUpdates('seo_overrides', () => loadSeo(true));
    const unsubObd = subscribeOverrideUpdates('obd_overrides', () => loadObd(true));
    // Check client-side 301/302 URL redirects on initial path
    const curPath = typeof window !== 'undefined' ? window.location.pathname : '/';
    if (curPath && curPath !== '/') {
      void fetchUrlRedirects().then((rules) => {
        if (!active) return;
        const match = rules.find((r) => r.enabled && r.fromPath === curPath);
        if (match && match.toPath) {
          if (/^https?:\/\//i.test(match.toPath)) {
            window.location.replace(match.toPath);
          } else {
            window.history.replaceState({}, '', match.toPath.startsWith('/') ? match.toPath : `/${match.toPath}`);
          }
        }
      });
    }
    return () => {
      active = false;
      unsubSeo();
      unsubObd();
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'obd-codes' && !activeObdCode) return;
    let active = true;
    void getLiveObdOverrides(false).then((rows) => {
      if (active) setObdOverrides(rows);
    });
    return () => {
      active = false;
    };
  }, [activeTab, activeObdCode]);

  const previewActive = isAdmin && viewAsRole.mode !== 'off';
  const effectiveIsSignedIn = previewActive
    ? viewAsRole.mode !== 'guest'
    : Boolean(firebaseUser);
  const effectiveIsAdmin = previewActive ? false : isAdmin;
  const effectiveIsModerator = previewActive
    ? viewAsRole.mode === 'moderator'
    : isModerator;

  const showMaintenanceGate =
    Boolean(platformConfig.maintenanceMode?.enabled) && !isAdmin;

  const needsLegalReaccept =
    Boolean(firebaseUser) &&
    Boolean(platformConfig.legalVersions?.forceReacceptAfterIso) &&
    legalAcceptedIso < platformConfig.legalVersions.forceReacceptAfterIso;

  if (showMaintenanceGate) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0B0D10]" />}>
        <MaintenanceGateScreen
          config={platformConfig.maintenanceMode}
          siteName={platformConfig.branding?.siteName || 'WrenchItGuide'}
          onAdminSignIn={() => setAuthModalOpen(true)}
        />
        {authModalOpen && (
          <AuthModal
            open={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
            onOpenLegalPage={openLegalPage}
          />
        )}
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0D10] text-slate-100 flex flex-col pb-24 md:pb-0 print:pb-0 print:bg-white print:text-slate-900">
      <TargetedAnnouncementsBar
        activeTab={activeTab}
        isSignedIn={effectiveIsSignedIn}
        isAdmin={effectiveIsAdmin}
        onNavigate={(tab) => handleNavigate(tab as ActiveTab)}
      />
      {previewActive && (
        <div className="bg-orange-500/20 border-b border-orange-500/40 px-4 py-2 text-xs text-orange-100 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2 font-semibold">
            <Eye className="w-4 h-4 text-orange-300 shrink-0" />
            <span>
              Read-only preview active — viewing as{' '}
              <strong className="text-white">
                {viewAsRole.mode === 'guest'
                  ? 'Guest Visitor'
                  : viewAsRole.mode === 'new_member'
                    ? 'New Member'
                    : `Moderator (${viewAsRole.moderatorName})`}
              </strong>
              . Real account permissions are unchanged.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setViewAsRole({ mode: 'off' })}
            className="px-3 py-1 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-xs font-bold cursor-pointer"
          >
            Exit Preview
          </button>
        </div>
      )}
      {isManagedThemeActive && activeTheme.homepage.promoBanner.enabled && activeTheme.homepage.promoBanner.text.trim() && (
        <div
          style={{
            backgroundColor: activeTheme.homepage.promoBanner.bgColor,
            color: activeTheme.homepage.promoBanner.textColor,
          }}
          className="px-4 py-2 text-center text-xs sm:text-sm font-medium flex flex-wrap items-center justify-center gap-x-3 gap-y-1 print:hidden"
        >
          <span>{activeTheme.homepage.promoBanner.text}</span>
          {activeTheme.homepage.promoBanner.linkLabel.trim() &&
            activeTheme.homepage.promoBanner.linkHref.trim() &&
            isSafeAssetUrl(activeTheme.homepage.promoBanner.linkHref) && (
              <a
                href={activeTheme.homepage.promoBanner.linkHref}
                onClick={(e) => {
                  const href = activeTheme.homepage.promoBanner.linkHref.trim();
                  if (
                    href.startsWith('/') &&
                    !e.metaKey &&
                    !e.ctrlKey &&
                    !e.shiftKey &&
                    !e.altKey &&
                    e.button === 0
                  ) {
                    e.preventDefault();
                    handleNavigateByPath(href);
                  }
                }}
                className="underline font-semibold whitespace-nowrap"
              >
                {activeTheme.homepage.promoBanner.linkLabel}
              </a>
            )}
        </div>
      )}
      <Header
        activeTab={activeTab}
        onNavigate={handleNavigate}
        onPrimaryAction={handleHeaderPrimaryAction}
        onOpenSearch={() => setGlobalSearchOpen(true)}
        isSignedIn={effectiveIsSignedIn}
        isAdmin={effectiveIsAdmin}
        isModerator={effectiveIsModerator}
        showLeaderboard={siteSettings?.showLeaderboardSection !== false}
        notifications={mergedNotifications}
        unreadNotificationCount={unreadNotificationCount}
        unreadMessageCount={unreadMessageCount}
        followedVehicleCount={vehicleFollows.length}
        onNotificationClick={handleNotificationClick}
        onMarkAllNotificationsRead={() => {
          setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
          void markAllNotificationsRead(notifications).catch(() => {});
          if (isAdmin && signupEvents.some((e) => !e.isReadByAdmin)) {
            setSignupEvents((prev) => prev.map((e) => ({ ...e, isReadByAdmin: true })));
            void markAllSignupEventsRead(signupEvents).catch(() => {});
          }
        }}
        onDeleteNotification={(id) => {
          if (signupEvents.some((e) => e.id === id)) {
            setSignupEvents((prev) => prev.filter((e) => e.id !== id));
            void deleteSignupEvent(id).catch(() => {});
            return;
          }
          setNotifications((prev) => prev.filter((n) => n.id !== id));
          void deleteNotification(id).catch(() => {});
        }}
        onManageFollowed={() => handleNavigate('garage')}
        themeMode={themeMode}
        onToggleTheme={handleToggleTheme}
      />

      {/* Single Consolidated Dismissible Alert Strip */}
      {(() => {
        type StripAlert = {
          id: string;
          toneClass: string;
          icon: React.ReactNode;
          text: string;
          link?: { href: string; label: string; external: boolean };
          dismissible: boolean;
        };
        const alerts: StripAlert[] = [];

        if (effectiveSiteSettings?.readOnlyMode) {
          alerts.push({
            id: 'readonly',
            toneClass: 'bg-red-500/15 border-red-500/35 text-red-200',
            icon: <Lock className="w-3.5 h-3.5 shrink-0" />,
            text: 'Read-only mode is active. Browsing works normally while new posts are paused.',
            dismissible: false,
          });
        }

        if (isAnnouncementActiveNow(siteSettings) && siteSettings) {
          const tone = siteSettings.announcementTone || 'info';
          const toneClass =
            tone === 'urgent'
              ? 'bg-red-600/20 border-red-500/35 text-red-100'
              : tone === 'warning'
                ? 'bg-amber-500/15 border-amber-500/30 text-amber-100'
                : 'bg-blue-600/15 border-blue-500/25 text-blue-200';
          const rawLink = (siteSettings.announcementLink || '').trim();
          const safeRelative = rawLink.startsWith('/') && !rawLink.startsWith('//');
          let safeExternal = false;
          if (!safeRelative && rawLink) {
            try {
              const parsed = new URL(rawLink);
              safeExternal = parsed.protocol === 'https:' || parsed.protocol === 'http:';
            } catch {
              safeExternal = false;
            }
          }
          const annId = `ann:${siteSettings.announcement.slice(0, 48)}`;
          if (!dismissedAlertIds.includes(annId)) {
            alerts.push({
              id: annId,
              toneClass,
              icon: null,
              text: siteSettings.announcement,
              link: safeRelative
                ? { href: rawLink, label: 'Learn more', external: false }
                : safeExternal
                  ? { href: rawLink, label: 'Learn more', external: true }
                  : undefined,
              dismissible: true,
            });
          }
        }

        if (effectiveSiteSettings?.maintenanceNotice && !dismissedAlertIds.includes('maintenance')) {
          alerts.push({
            id: 'maintenance',
            toneClass: 'bg-amber-500/15 border-amber-500/30 text-amber-200',
            icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" />,
            text: 'Scheduled catalog maintenance notice active.',
            dismissible: true,
          });
        }

        if (alerts.length === 0) return null;

        const dismissAlert = (id: string) => {
          setDismissedAlertIds((prev) => {
            const next = prev.includes(id) ? prev : [...prev, id];
            try {
              window.sessionStorage.setItem(DISMISSED_ALERTS_STORAGE_KEY, JSON.stringify(next));
            } catch {
              // Ignore storage errors
            }
            return next;
          });
        };

        const visibleAlerts = alertsExpanded ? alerts : [alerts[0]];
        const hiddenCount = alerts.length - visibleAlerts.length;

        return (
          <div className="print:hidden">
            {visibleAlerts.map((alert, idx) => (
              <div
                key={alert.id}
                className={`${alert.toneClass} border-b px-4 py-2 text-xs sm:text-[13px]`}
              >
                <div className="max-w-7xl mx-auto flex items-center justify-center gap-2">
                  <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center min-w-0 flex-1">
                    {alert.icon}
                    <span>{alert.text}</span>
                    {alert.link && (
                      alert.link.external ? (
                        <a
                          href={alert.link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 underline font-semibold hover:opacity-80"
                        >
                          {alert.link.label}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <a
                          href={alert.link.href}
                          className="inline-flex items-center gap-1 underline font-semibold hover:opacity-80"
                        >
                          {alert.link.label}
                        </a>
                      )
                    )}
                    {idx === 0 && hiddenCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setAlertsExpanded(true)}
                        className="ml-1 inline-flex items-center px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
                      >
                        +{hiddenCount} more
                      </button>
                    )}
                    {idx === 0 && alertsExpanded && alerts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setAlertsExpanded(false)}
                        className="ml-1 inline-flex items-center px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
                      >
                        Collapse
                      </button>
                    )}
                  </div>
                  {alert.dismissible && (
                    <button
                      type="button"
                      onClick={() => dismissAlert(alert.id)}
                      aria-label="Dismiss notice"
                      className="p-1 rounded-lg hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        );
      })()}

      {toastMessage && (
        <div className="fixed bottom-20 md:bottom-6 left-4 right-4 sm:left-auto sm:right-4 z-50 sm:max-w-sm bg-[#18202C] border border-blue-500/40 text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-xl shadow-xl print:hidden">
          {toastMessage}
        </div>
      )}

      <main
        data-wig-main="true"
        className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 pt-5 md:pt-8 print:px-0 print:pt-0 print:max-w-none"
      >
        {legalPage ? (
          <Suspense
            fallback={
              <div className="max-w-3xl mx-auto py-4">
                <div className="h-96 rounded-2xl bg-[#131720] border border-white/10 animate-pulse" />
              </div>
            }
          >
            <LegalPageView
              page={legalPage}
              onNavigatePage={openLegalPage}
              onBackHome={closeLegalPage}
              termsOverride={siteSettings?.termsOverride}
              privacyOverride={siteSettings?.privacyOverride}
            />
          </Suspense>
        ) : loadingCatalog && vehicles.length === 0 ? (
          <div className="space-y-6 py-4">
            <div className="h-64 rounded-2xl bg-[#131720] border border-white/10 animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 h-80 rounded-2xl bg-[#131720] border border-white/10 animate-pulse" />
              <div className="lg:col-span-8 h-80 rounded-2xl bg-[#131720] border border-white/10 animate-pulse" />
            </div>
          </div>
        ) : activeTab === 'lookup' ? (
          <div className="space-y-6">
            <VehicleLookupView
              vehicles={vehicles}
              problems={problems}
              garageCars={garageCars}
              followedVehicleIds={followedVehicleIds}
              selectedVehicleId={selectedVehicleId}
              selectedVehicleFromUrl={selectedVehicleFromUrl}
              hasSavedLastVehicle={hasSavedLastVehicle}
              walletSavingsSummary={walletSavingsSummary}
              openQuestionsCount={
                communityExtrasLoaded
                  ? helpQuestions.filter((q) => q.status === 'open').length
                  : homeOpenQuestionsCount
              }
              onSelectVehicle={(id) => {
                openVehiclePage(id);
              }}
              onSelectProblem={(prob) => {
                setSelectedProblem(prob);
                setActiveGuide(null);
                setActiveTab('guides');
                pushPath('/guides');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSaveToGarage={handleSaveToGarage}
              onToggleFollowVehicle={handleToggleFollowVehicle}
              onAddProblem={handleAddProblem}
              onAddVehicle={handleAddVehicle}
              onOpenPostFix={handleOpenPostFix}
              onNavigateNeedsHelp={() => handleNavigate('needs-help')}
              onNavigateObdCodes={() => handleNavigate('obd-codes')}
              onRequireAuth={() => setAuthModalOpen(true)}
              isSignedIn={effectiveIsSignedIn}
              allowCommunityVehicles={effectiveSiteSettings?.allowCommunityVehicles ?? true}
              siteSettings={effectiveSiteSettings}
              guides={guides}
              onOpenGuide={openGuidePage}
              isAdmin={effectiveIsAdmin}
              onEditGuide={
                effectiveIsAdmin
                  ? (g) => {
                      void openEditGuideModal(g);
                    }
                  : undefined
              }
            />

            {/* Collapsible Featured Repair Guides Shelf (below the hero so search stays first) */}
            {siteSettings?.featuredGuideIds &&
              siteSettings.featuredGuideIds.length > 0 && (() => {
                const pinned = siteSettings.featuredGuideIds
                  .map((id) => guides.find((g) => g.id === id))
                  .filter((g): g is RepairGuide => Boolean(g));
                if (pinned.length === 0) return null;
                const toggleFeatured = () => {
                  setFeaturedOpen((prev) => {
                    const next = !prev;
                    try {
                      window.localStorage.setItem(FEATURED_OPEN_STORAGE_KEY, next ? '1' : '0');
                    } catch {
                      // Ignore storage errors
                    }
                    return next;
                  });
                };
                return (
                  <section className="rounded-2xl bg-[#131720] border border-orange-500/20 p-4 sm:p-5 space-y-3 mb-10">
                    <button
                      type="button"
                      onClick={toggleFeatured}
                      aria-expanded={featuredOpen}
                      className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Star className="w-4 h-4 text-orange-400 fill-orange-400 shrink-0" />
                        <h2 className="text-sm font-bold text-white truncate">
                          Featured Repair Guides ({pinned.length})
                        </h2>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-white shrink-0">
                        {featuredOpen ? 'Hide' : 'Show'}
                        {featuredOpen ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </span>
                    </button>
                    {featuredOpen && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                        {pinned.map((g) => (
                          <div
                            key={g.id}
                            className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 hover:border-orange-500/40 text-left transition-colors space-y-1.5 flex flex-col justify-between"
                          >
                            <button
                              type="button"
                              onClick={() => openGuidePage(g)}
                              className="text-left space-y-1 cursor-pointer w-full"
                            >
                              <div className="text-[11px] font-semibold text-orange-400 truncate">
                                {g.vehicleLabel}
                              </div>
                              <div className="text-sm font-bold text-white line-clamp-2">
                                {g.title}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {g.difficulty} · {g.estimatedTime} · {g.authorName}
                              </div>
                            </button>
                            {effectiveIsAdmin && (
                              <div className="pt-1.5 border-t border-white/10">
                                <button
                                  type="button"
                                  onClick={() => {
                                    void openEditGuideModal(g);
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-[11px] font-medium text-blue-300 cursor-pointer transition-colors"
                                  aria-label={`Edit ${g.title}`}
                                >
                                  <Edit3 className="w-3 h-3" />
                                  Edit Guide
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })()}

            {/* Curated Guide Collections Shelf */}
            {curatedCollections.length > 0 && (() => {
              const populated = curatedCollections
                .map((col) => ({
                  collection: col,
                  guides: col.guideIds
                    .map((id) => guides.find((g) => g.id === id))
                    .filter((g): g is RepairGuide => Boolean(g)),
                }))
                .filter((entry) => entry.guides.length > 0);
              if (populated.length === 0) return null;
              return (
                <section className="space-y-4 mb-10">
                  <div className="flex items-center gap-2 px-1">
                    <BookMarked className="w-4 h-4 text-orange-400 shrink-0" />
                    <h2 className="text-sm font-bold text-white">Curated Repair Collections</h2>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {populated.map(({ collection, guides: colGuides }) => (
                      <div
                        key={collection.id}
                        className="rounded-2xl bg-[#131720] border border-white/10 p-4 sm:p-5 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-white">{collection.title}</h3>
                            {collection.description && (
                              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                                {collection.description}
                              </p>
                            )}
                          </div>
                          {collection.badge && (
                            <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] font-bold text-slate-300 shrink-0">
                              {collection.badge}
                            </span>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          {colGuides.slice(0, 5).map((g) => (
                            <div
                              key={g.id}
                              className="w-full px-3 py-2 rounded-xl bg-[#0B0D10] border border-white/10 hover:border-orange-500/40 text-left transition-colors flex items-center justify-between gap-2"
                            >
                              <button
                                type="button"
                                onClick={() => openGuidePage(g)}
                                className="min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <div className="text-xs font-semibold text-white truncate">
                                  {g.title}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {g.vehicleLabel} · {g.difficulty}
                                </div>
                              </button>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[11px] text-slate-500">
                                  {g.estimatedTime}
                                </span>
                                {effectiveIsAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void openEditGuideModal(g);
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-[11px] font-medium text-blue-300 cursor-pointer transition-colors"
                                    aria-label={`Edit ${g.title}`}
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    Edit
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })()}

            <HomeLandingSections
              articles={articles}
              helpQuestions={helpQuestions}
              onNavigate={handleNavigate}
              onOpenArticle={(article) => {
                const slug = article.slug || article.id;
                setActiveArticleSlug(slug);
                setActiveTab('tips');
                pushPath(buildArticlePath(slug));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenDiagnosticTopic={(topicId) => {
                setActiveDiagnosticTopicId(topicId);
                setActiveTab('diagnostics');
                pushPath(buildDiagnosticPath(topicId));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenQuestion={(questionId) => {
                setFocusedHelpQuestionId(questionId);
                setActiveTab('needs-help');
                pushPath('/needs-help');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              homepageSections={platformConfig.homepageSections}
              sponsorSlots={platformConfig.adSlots}
              pollsEnabled={platformConfig.featureFlags.pollsAndRequests}
              newsletterEnabled={platformConfig.featureFlags.newsletter}
              userId={firebaseUser?.uid}
              username={profile?.username || firebaseUser?.displayName || undefined}
              onRequireSignIn={() => setAuthModalOpen(true)}
              isAdmin={effectiveIsAdmin}
              onEditArticle={effectiveIsAdmin ? handleEditArticle : undefined}
            />
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="space-y-4 py-4">
                <div className="h-24 rounded-2xl bg-[#131720] border border-white/10 animate-pulse" />
                <div className="h-72 rounded-2xl bg-[#131720] border border-white/10 animate-pulse" />
              </div>
            }
          >
            {activeTab === 'diagnostics' ? (
              <DiagnosticCenterView
                vehicles={vehicles}
                guides={guides}
                problems={problems}
                garageCars={garageCars}
                currentUserId={firebaseUser?.uid || null}
                initialTopicId={activeDiagnosticTopicId}
                onSelectTopic={(topicId) => {
                  setActiveDiagnosticTopicId(topicId);
                  pushPath(topicId ? buildDiagnosticPath(topicId) : '/diagnostics');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onNavigateHome={() => handleNavigate('lookup')}
                onOpenGuide={openGuidePage}
                isAdmin={effectiveIsAdmin}
                onEditGuide={
                  effectiveIsAdmin
                    ? (g) => {
                        void openEditGuideModal(g);
                      }
                    : undefined
                }
                onOpenObdCode={(code) => {
                  setActiveObdCode(code);
                  setActiveTab('obd-codes');
                  pushPath(buildObdCodePath(code));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenPhotoAssistant={() => handleNavigate('photo-assistant')}
                onRequireAuth={() => setAuthModalOpen(true)}
                onSavedToGarage={() => notify('Diagnostic saved to My Garage.')}
              />
            ) : activeTab === 'maintenance' ? (
              <MaintenanceCenterView
                isSignedIn={effectiveIsSignedIn}
                isEmailVerified={Boolean(firebaseUser?.emailVerified)}
                garageCars={garageCars}
                selectedCarId={selectedMaintenanceCarId || garageCars[0]?.id || ''}
                onSelectCar={setSelectedMaintenanceCarId}
                serviceLogs={serviceLogs}
                catalogVehicles={vehicles}
                problems={problems}
                guides={guides}
                onCreateLog={async (car, payload) => {
                  if (!firebaseUser) {
                    setAuthModalOpen(true);
                    return;
                  }
                  const created = await createServiceLog(firebaseUser.uid, car, payload);
                  setServiceLogs((prev) => [created, ...prev]);
                  if (created.mileage > car.mileage) {
                    const synced = await updateGarageCarMileage(car.id, created.mileage);
                    setGarageCars((prev) =>
                      prev.map((c) => (c.id === car.id ? { ...c, mileage: synced } : c)),
                    );
                  }
                  notify(`Logged "${created.title}".`);
                }}
                onUpdateLog={async (logId, car, payload) => {
                  const updated = await updateServiceLog(logId, payload);
                  setServiceLogs((prev) =>
                    prev.map((l) => (l.id === logId ? { ...l, ...updated } : l)),
                  );
                  if (updated.mileage > car.mileage) {
                    const synced = await updateGarageCarMileage(car.id, updated.mileage);
                    setGarageCars((prev) =>
                      prev.map((c) => (c.id === car.id ? { ...c, mileage: synced } : c)),
                    );
                  }
                  notify(`Updated "${updated.title}".`);
                }}
                onDeleteLog={async (logId) => {
                  await deleteServiceLog(logId);
                  setServiceLogs((prev) => prev.filter((l) => l.id !== logId));
                  notify('Service entry deleted.');
                }}
                onOpenGuide={openGuidePage}
                onOpenProblemGuides={(_vehicleId, prob) => {
                  setSelectedProblem(prob);
                  setActiveGuide(null);
                  setActiveTab('guides');
                  pushPath('/guides');
                }}
                onOpenVehicleProblems={(vehicleId) => openVehiclePage(vehicleId)}
                onOpenGarage={() => handleNavigate('garage')}
                onRequireAuth={() => setAuthModalOpen(true)}
              />
            ) : activeTab === 'tips' ? (
              <LearningCenterView
                articles={articles}
                loading={!articlesLoaded}
                initialSlug={activeArticleSlug}
                onSelectArticleSlug={(slug) => {
                  setActiveArticleSlug(slug);
                  pushPath(slug ? `/tips/${encodeURIComponent(slug)}` : '/tips');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onNavigatePath={handleNavigateByPath}
                isAdmin={effectiveIsAdmin}
                onOpenAdminArticles={() => handleNavigate('admin')}
                onEditArticle={effectiveIsAdmin ? handleEditArticle : undefined}
              />
            ) : activeTab === 'parts-tools' ? (
              <PartsToolsView
                items={partsTools}
                loading={!partsToolsLoaded}
                isAdmin={effectiveIsAdmin}
                onOpenAdminPartsTools={() => handleNavigate('admin')}
              />
            ) : activeTab === 'obd-codes' ? (
              <ObdCodeLookupView
            vehicles={vehicles}
            problems={problems}
            selectedVehicle={selectedVehicleObj}
            initialCodeQuery={activeObdCode}
            onSelectCode={(code) => {
              setActiveObdCode(code);
              pushPath(code ? buildObdCodePath(code) : '/obd-codes');
            }}
            onSelectVehicle={(id) => {
              setSelectedVehicleId(id);
              setSelectedProblem(null);
            }}
            onSelectProblem={(prob) => {
              setSelectedProblem(prob);
              setActiveGuide(null);
              setActiveTab('guides');
              pushPath('/guides');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onAddProblem={handleAddProblem}
            onAddVehicle={handleAddVehicle}
            onOpenPostFix={handleOpenPostFix}
            onNavigateNeedsHelp={() => handleNavigate('needs-help')}
            onRequireAuth={() => setAuthModalOpen(true)}
            isSignedIn={Boolean(firebaseUser)}
            guides={guides}
            onOpenGuide={openGuidePage}
            isAdmin={effectiveIsAdmin}
            onEditGuide={
              effectiveIsAdmin
                ? (g) => {
                    void openEditGuideModal(g);
                  }
                : undefined
            }
          />
        ) : activeTab === 'photo-assistant' ? (
          <PhotoAssistantView
            vehicles={vehicles}
            garageCars={garageCars}
            guides={guides}
            initialVehicleId={selectedVehicleId}
            onOpenGuide={openGuidePage}
            onOpenObdCode={(code) => {
              const clean = code.trim().toUpperCase();
              setActiveObdCode(clean);
              setActiveTab('obd-codes');
              pushPath(buildObdCodePath(clean));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenSearch={() => setGlobalSearchOpen(true)}
            onRequireAuth={() => setAuthModalOpen(true)}
          />
        ) : activeTab === 'guides' ? (
          activeGuide ? (
            <GuideDetailView
              guide={activeGuide}
              currentUser={profile}
              isEmailVerified={Boolean(firebaseUser?.emailVerified)}
              isAdmin={isAdmin}
              isModerator={isModerator}
              walletSavingsSummary={walletSavingsSummary}
              onWalletSavingLogged={loadCommunityExtras}
              onBack={() => {
                setActiveGuide(null);
                pushPath('/guides');
              }}
              onGuideUpdated={(updated) => {
                setActiveGuide(updated);
                syncSavedOfflineGuideIfPresent(updated);
                setGuides((prev) =>
                  prev.map((g) => {
                    if (g.id === updated.id) return updated;
                    if (updated.authorId && g.authorId === updated.authorId) {
                      return { ...g, authorReputation: updated.authorReputation };
                    }
                    return g;
                  }),
                );
              }}
              onSaveGuideSections={handleEditGuideSubmit}
              onEditGuide={(g) => {
                void openEditGuideModal(g);
              }}
              onDeleteGuide={handleDeleteGuide}
              onOpenAuthorProfile={(uid) => {
                setViewingProfileUid(uid);
                setActiveGuide(null);
                setActiveTab('profile');
                pushPath('/profile');
              }}
              onRequireAuth={() => setAuthModalOpen(true)}
              problemSeverity={problems.find((p) => p.id === activeGuide.problemId)?.severity}
              onOpenSafetyModal={() => openLegalPage('terms')}
              allGuides={guides}
              vehicles={vehicles}
              problems={problems}
              onOpenGuide={openGuidePage}
              onSelectVehicleFixes={openVehiclePage}
              onOpenObdCode={(code) => {
                const clean = code.trim().toUpperCase();
                setActiveObdCode(clean);
                setActiveGuide(null);
                setActiveTab('obd-codes');
                pushPath(buildObdCodePath(clean));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNavigateNeedsHelp={() => handleNavigate('needs-help')}
              onMessageAuthor={handleMessageAuthor}
              onOpenPhotoAssistant={() => handleNavigate('photo-assistant')}
              mentionCandidates={mentionCandidates}
              loadingFullGuide={Boolean(activeGuide.isSummaryOnly)}
            />
          ) : (
            <GuideListView
              guides={guides}
              selectedVehicle={selectedVehicleObj}
              selectedProblem={selectedProblem}
              walletSavingsSummary={walletSavingsSummary}
              onClearProblemFilter={() => setSelectedProblem(null)}
              onOpenGuide={openGuidePage}
              isAdmin={effectiveIsAdmin}
              onEditGuide={
                effectiveIsAdmin
                  ? (g) => {
                      void openEditGuideModal(g);
                    }
                  : undefined
              }
              onOpenAuthorProfile={(uid) => {
                setViewingProfileUid(uid);
                setActiveTab('profile');
                pushPath('/profile');
              }}
              onOpenPostFix={handleOpenPostFix}
            />
          )
        ) : activeTab === 'needs-help' ? (
          <NeedsHelpView
            questions={helpQuestions}
            vehicles={vehicles}
            selectedVehicle={selectedVehicleObj}
            focusedQuestionId={focusedHelpQuestionId}
            onClearFocusedQuestion={() => setFocusedHelpQuestionId(null)}
            currentUser={profile}
            isEmailVerified={Boolean(firebaseUser?.emailVerified)}
            isAdmin={isAdmin}
            isModerator={isModerator}
            onQuestionsChanged={setHelpQuestions}
            onSolverRewarded={async () => {
              await Promise.all([reloadProfile(), loadCommunityExtras()]);
            }}
            onOpenProfile={(uid) => {
              setViewingProfileUid(uid);
              setActiveTab('profile');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onRequireAuth={() => setAuthModalOpen(true)}
            onNotify={notify}
            mentionCandidates={mentionCandidates}
          />
        ) : activeTab === 'messages' ? (
          <MessagesView
            currentUser={profile}
            isEmailVerified={Boolean(firebaseUser?.emailVerified)}
            threads={dmThreads}
            blocks={userBlocks}
            selectedThreadId={selectedDmThreadId}
            onSelectThread={setSelectedDmThreadId}
            onBlocksChanged={setUserBlocks}
            onOpenProfile={(uid) => {
              setViewingProfileUid(uid);
              setActiveTab('profile');
              pushPath('/profile');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenGuideById={async (guideId) => {
              const local = guides.find((g) => g.id === guideId);
              if (local) {
                openGuidePage(local);
                return;
              }
              try {
                const fetched = await fetchGuideById(guideId);
                if (fetched) {
                  setGuides((prev) =>
                    prev.some((g) => g.id === fetched.id) ? prev : [fetched, ...prev],
                  );
                  openGuidePage(fetched);
                } else {
                  notify('That repair guide could not be found.');
                }
              } catch {
                notify('Could not open that repair guide.');
              }
            }}
            onRequireAuth={() => setAuthModalOpen(true)}
            onNotify={notify}
          />
        ) : activeTab === 'leaderboard' ? (
          <LeaderboardView
            guides={guides}
            problems={problems}
            helpQuestions={helpQuestions}
            currentUserId={profile?.uid}
            excludedUids={siteSettings?.leaderboardExcludedUids}
            onOpenProfile={(uid) => {
              setViewingProfileUid(uid);
              setActiveTab('profile');
              pushPath('/profile');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onNavigateNeedsHelp={() => handleNavigate('needs-help')}
            onOpenPostFix={() => handleOpenPostFix()}
          />
        ) : activeTab === 'garage' ? (
          <MyGarageView
            garageCars={garageCars}
            catalogVehicles={vehicles}
            problems={problems}
            guides={guides}
            serviceLogs={serviceLogs}
            followedVehicleIds={followedVehicleIds}
            vehicleFollows={vehicleFollows}
            isSignedIn={Boolean(firebaseUser)}
            isEmailVerified={Boolean(firebaseUser?.emailVerified)}
            allowCommunityVehicles={siteSettings?.allowCommunityVehicles ?? true}
            isAdmin={isAdmin}
            onRequireAuth={() => setAuthModalOpen(true)}
            onOpenProfile={() => handleNavigate('profile')}
            onOpenPhotoAssistant={() => handleNavigate('photo-assistant')}
            onOpenVehicleProblems={(vehicleId) => {
              openVehiclePage(vehicleId);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenProblemGuides={(vehicleId, prob) => {
              setSelectedVehicleId(vehicleId);
              setSelectedProblem(prob);
              setActiveGuide(null);
              setActiveTab('guides');
              pushPath('/guides');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenPostFix={(vehicle, problem) => handleOpenPostFix(vehicle, problem)}
            onAddCar={handleGarageAddCar}
            onAddExistingVehicleToGarage={handleSaveToGarage}
            onUpdateCarMileage={async (garageCarId, nextMileage) => {
              const savedMileage = await updateGarageCarMileage(garageCarId, nextMileage);
              setGarageCars((prev) =>
                prev.map((c) => (c.id === garageCarId ? { ...c, mileage: savedMileage } : c)),
              );
              notify(`Odometer updated to ${savedMileage.toLocaleString()} mi.`);
            }}
            onLinkLegacyCar={handleLinkLegacyGarageCar}
            onRemoveCar={async (id) => {
              await removeCarFromMyGarage(id, firebaseUser?.uid);
              setGarageCars((prev) => prev.filter((c) => c.id !== id));
              setServiceLogs((prev) => prev.filter((l) => l.garageCarId !== id));
              notify('Vehicle removed from My Garage.');
            }}
            onCreateServiceLog={async (car, payload) => {
              if (!firebaseUser) return;
              const created = await createServiceLog(firebaseUser.uid, car, payload);
              setServiceLogs((prev) => [created, ...prev]);
              if (created.mileage > car.mileage) {
                const syncedMileage = await updateGarageCarMileage(car.id, created.mileage);
                setGarageCars((prev) =>
                  prev.map((c) => (c.id === car.id ? { ...c, mileage: syncedMileage } : c)),
                );
              }
              notify(`Logged "${created.title}" to your service logbook.`);
            }}
            onUpdateServiceLog={async (logId, car, payload) => {
              const updated = await updateServiceLog(logId, payload);
              setServiceLogs((prev) =>
                prev.map((l) => (l.id === logId ? { ...l, ...updated } : l)),
              );
              if (updated.mileage > car.mileage) {
                const syncedMileage = await updateGarageCarMileage(car.id, updated.mileage);
                setGarageCars((prev) =>
                  prev.map((c) => (c.id === car.id ? { ...c, mileage: syncedMileage } : c)),
                );
              }
              notify(`Updated "${updated.title}" in your service logbook.`);
            }}
            onDeleteServiceLog={async (logId) => {
              await deleteServiceLog(logId);
              setServiceLogs((prev) => prev.filter((l) => l.id !== logId));
              notify('Service entry deleted.');
            }}
            onToggleFollowVehicle={handleToggleFollowVehicle}
            onUnfollowById={handleUnfollowById}
            onOpenGuide={openGuidePage}
          />
        ) : activeTab === 'profile' ? (
          <ProfileView
            viewingUid={viewingProfileUid}
            guides={guides}
            problems={problems}
            helpQuestions={helpQuestions}
            walletSavingsSummary={walletSavingsSummary}
            onBackToOwnProfile={() => setViewingProfileUid(null)}
            onOpenGuide={openGuidePage}
            onEditGuide={(g) => {
              void openEditGuideModal(g);
            }}
            onDeleteGuide={handleDeleteGuide}
            onRequireAuth={() => setAuthModalOpen(true)}
            onOpenAdmin={isAdmin ? () => handleNavigate('admin') : undefined}
            onOpenModerator={isModerator ? () => handleNavigate('moderate') : undefined}
            onOpenQuickTour={() => setManualTourOpen(true)}
            onOpenLeaderboard={() => handleNavigate('leaderboard')}
            blockedUids={blockedUids}
            onMessageUser={(recipient) => {
              if (!firebaseUser || !profile) {
                setAuthModalOpen(true);
                return;
              }
              if (!firebaseUser.emailVerified) {
                notify('Please verify your email address before sending direct messages.');
                return;
              }
              setStartMessageTarget({
                recipient,
                contextType: 'profile',
              });
            }}
            onToggleBlockUser={handleToggleBlockUser}
          />
        ) : activeTab === 'moderate' ? (
          <ModeratorDashboardView
            vehicles={vehicles}
            problems={problems}
            guides={guides}
            onRefreshCatalog={loadCatalog}
            onOpenGuide={openGuidePage}
          />
        ) : (
          <AdminDashboardView
            vehicles={vehicles}
            problems={problems}
            guides={guides}
            siteSettings={siteSettings}
            onRefreshCatalog={loadCatalog}
            onRefreshSettings={loadSettings}
            onOpenGuide={openGuidePage}
            onEditGuide={(g) => {
              void openEditGuideModal(g);
            }}
            onOpenModeratorTools={() => handleNavigate('moderate')}
            viewAsRole={viewAsRole}
            onSetViewAsRole={setViewAsRole}
            initialFocus={adminFocus}
            onNavigatePath={handleNavigateByPath}
            onPublishGuideDraft={handlePublishWriterDraft}
          />
            )}
          </Suspense>
        )}
      </main>

      {isManagedThemeActive ? (
        <footer
          data-wig-footer="true"
          style={{
            backgroundColor: activeTheme.footer.bgColor,
            color: activeTheme.footer.textColor,
            paddingTop: `${activeTheme.footer.paddingYPx}px`,
            paddingBottom: `${activeTheme.footer.paddingYPx}px`,
          }}
          className="border-t border-white/10 mt-auto px-4 md:px-6 text-xs print:hidden"
        >
          <div className="max-w-7xl mx-auto space-y-6">
            {activeTheme.footer.showSafetyNotice && siteSettings?.safetyNotice?.trim() && (
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200/90 text-center sm:text-left">
                {siteSettings.safetyNotice.trim()}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
              <div className="md:col-span-4 space-y-3">
                {activeTheme.footer.showLogo && (() => {
                  const footerLogoSrc = (activeTheme.assets.altLogoUrl || activeTheme.assets.logoUrl || '').trim();
                  return (
                  <div className="inline-flex items-center gap-2 text-base font-bold" style={{ color: activeTheme.footer.headingColor }}>
                    {footerLogoSrc && isSafeAssetUrl(footerLogoSrc) && (
                      <img
                        src={footerLogoSrc}
                        alt={activeTheme.header.brandWordmark || 'WrenchItGuide'}
                        referrerPolicy="no-referrer"
                        className="h-7 w-auto object-contain"
                      />
                    )}
                    <span>
                      {activeTheme.header.brandWordmark === 'WrenchItGuide' ? (
                        <>
                          Wrench<span className="text-[#F97316]">It</span>Guide
                        </>
                      ) : (
                        activeTheme.header.brandWordmark || 'WrenchItGuide'
                      )}
                    </span>
                  </div>
                  );
                })()}
                <p className="text-xs leading-relaxed opacity-85">
                  {activeTheme.footer.tagline ||
                    siteSettings?.footerTagline?.trim() ||
                    'Community Vehicle Diagnostics & Photo Repair Guides'}
                </p>
                {siteSettings?.contactEmail?.trim() && (
                  <a
                    href={`mailto:${siteSettings.contactEmail.trim()}`}
                    style={{ color: activeTheme.footer.linkColor }}
                    className="inline-block underline decoration-white/20 hover:opacity-80 transition-opacity"
                  >
                    {siteSettings.contactEmail.trim()}
                  </a>
                )}
                {activeTheme.footer.showSocial && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {(
                      [
                        ['YouTube', activeTheme.footer.socialLinks.youtube],
                        ['Instagram', activeTheme.footer.socialLinks.instagram],
                        ['Facebook', activeTheme.footer.socialLinks.facebook],
                        ['X', activeTheme.footer.socialLinks.x],
                      ] as const
                    )
                      .filter(([, url]) => Boolean(url?.trim()) && isSafeAssetUrl(url))
                      .map(([label, url]) => (
                        <a
                          key={label}
                          href={url.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: activeTheme.footer.linkColor }}
                          className="text-xs font-medium hover:underline"
                        >
                          {label}
                        </a>
                      ))}
                  </div>
                )}
              </div>

              <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-6">
                {activeTheme.footer.columns
                  .filter((col) => col.visible)
                  .map((col) => (
                    <div key={col.id} className="space-y-2.5">
                      <h3
                        className="text-xs font-semibold uppercase tracking-wider"
                        style={{ color: activeTheme.footer.headingColor }}
                      >
                        {col.heading}
                      </h3>
                      <ul className="space-y-1.5">
                        {col.links
                          .filter((link) => link.visible && link.label.trim() && Boolean(link.href?.trim()) && isSafeAssetUrl(link.href))
                          .map((link) => (
                            <li key={link.id}>
                              <a
                                href={link.href}
                                target={link.external ? '_blank' : undefined}
                                rel={link.external ? 'noopener noreferrer' : undefined}
                                onClick={(e) => {
                                  if (
                                    !link.external &&
                                    link.href.startsWith('/') &&
                                    !e.metaKey &&
                                    !e.ctrlKey &&
                                    !e.shiftKey &&
                                    !e.altKey &&
                                    e.button === 0
                                  ) {
                                    e.preventDefault();
                                    if (link.href === '/terms') {
                                      openLegalPage('terms');
                                    } else if (link.href === '/privacy') {
                                      openLegalPage('privacy');
                                    } else {
                                      handleNavigateByPath(link.href);
                                    }
                                  }
                                }}
                                style={{ color: activeTheme.footer.linkColor }}
                                className="hover:underline transition-opacity hover:opacity-80"
                              >
                                {link.label}
                              </a>
                            </li>
                          ))}
                      </ul>
                    </div>
                  ))}
              </div>
            </div>

            <div
              className={`pt-4 border-t border-white/10 flex flex-col sm:flex-row gap-3 ${
                activeTheme.footer.alignment === 'center'
                  ? 'items-center justify-center text-center'
                  : activeTheme.footer.alignment === 'left'
                    ? 'items-start justify-start text-left'
                    : 'items-center justify-between text-center sm:text-left'
              }`}
            >
              <span>
                {activeTheme.footer.copyrightText || `© ${new Date().getFullYear()} WrenchItGuide`}
              </span>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {platformConfig.featureFlags.supportInbox && (
                  <button
                    type="button"
                    onClick={() => setSupportModalOpen(true)}
                    style={{ color: activeTheme.footer.linkColor }}
                    className="hover:underline cursor-pointer"
                  >
                    Contact &amp; Support
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setChangelogModalOpen(true)}
                  style={{ color: activeTheme.footer.linkColor }}
                  className="hover:underline cursor-pointer"
                >
                  What&apos;s New
                </button>
                <button
                  type="button"
                  onClick={() => setManualTourOpen(true)}
                  className="text-[#F97316] hover:text-amber-300 font-medium transition-colors cursor-pointer"
                >
                  Quick Tutorial
                </button>
                <PWAInstallButton variant="footer" />
              </div>
            </div>
          </div>
        </footer>
      ) : (
      <footer data-wig-footer="true" className="border-t border-white/10 mt-auto py-6 px-4 md:px-6 text-xs text-slate-500 print:hidden">
        {siteSettings?.safetyNotice?.trim() && (
          <div className="max-w-7xl mx-auto mb-4 px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200/90 text-center sm:text-left">
            {siteSettings.safetyNotice.trim()}
          </div>
        )}
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <span>
            <span className="font-semibold text-slate-300">
              Wrench<span className="text-red-500">It</span>Guide
            </span>{' '}
            · {siteSettings?.footerTagline?.trim() || 'Community Vehicle Diagnostics & Photo Repair Guides'}
            {siteSettings?.contactEmail?.trim() && (
              <>
                {' · '}
                <a
                  href={`mailto:${siteSettings.contactEmail.trim()}`}
                  className="hover:text-slate-300 underline decoration-white/20 transition-colors"
                >
                  {siteSettings.contactEmail.trim()}
                </a>
              </>
            )}
          </span>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-2">
            <a
              href="/"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  handleNavigate('lookup');
                }
              }}
              className="hover:text-slate-300 transition-colors"
            >
              Vehicle Lookup
            </a>
            <a
              href="/obd-codes"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  handleNavigate('obd-codes');
                }
              }}
              className="hover:text-slate-300 transition-colors"
            >
              OBD2 Codes
            </a>
            <a
              href="/diagnostics"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  handleNavigate('diagnostics');
                }
              }}
              className="hover:text-slate-300 transition-colors"
            >
              Diagnostics
            </a>
            <a
              href="/tips"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  handleNavigate('tips');
                }
              }}
              className="hover:text-slate-300 transition-colors"
            >
              Automotive Tips
            </a>
            <a
              href="/parts-tools"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  handleNavigate('parts-tools');
                }
              }}
              className="hover:text-slate-300 transition-colors"
            >
              Parts &amp; Tools
            </a>
            <a
              href="/guides"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  handleNavigate('guides');
                }
              }}
              className="hover:text-slate-300 transition-colors"
            >
              Repair Guides
            </a>
            <a
              href="/needs-help"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  handleNavigate('needs-help');
                }
              }}
              className="hover:text-slate-300 transition-colors"
            >
              Needs Help
            </a>
            <a
              href="/leaderboard"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  handleNavigate('leaderboard');
                }
              }}
              className="hover:text-slate-300 transition-colors"
            >
              Top Wrench
            </a>
            <button
              type="button"
              onClick={() => handleNavigate('garage')}
              className="hover:text-slate-300 transition-colors"
            >
              My Garage
            </button>
            <a
              href="/terms"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  openLegalPage('terms');
                }
              }}
              className="hover:text-slate-300 transition-colors"
            >
              Terms of Service
            </a>
            <a
              href="/privacy"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  openLegalPage('privacy');
                }
              }}
              className="hover:text-slate-300 transition-colors"
            >
              Privacy Policy
            </a>
            {platformConfig.featureFlags.supportInbox && (
              <button
                type="button"
                onClick={() => setSupportModalOpen(true)}
                className="hover:text-slate-300 transition-colors cursor-pointer"
              >
                Contact &amp; Support
              </button>
            )}
            <button
              type="button"
              onClick={() => setChangelogModalOpen(true)}
              className="hover:text-slate-300 transition-colors cursor-pointer"
            >
              What&apos;s New
            </button>
            <button
              type="button"
              onClick={() => setManualTourOpen(true)}
              className="text-[#F97316] hover:text-amber-300 font-medium transition-colors cursor-pointer"
            >
              Quick Tutorial
            </button>
            <PWAInstallButton variant="footer" />
          </div>
        </div>
      </footer>
      )}

      {isDraftPreviewing && activeTab !== 'admin' && (
        <div className="fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#131720]/95 backdrop-blur-md border border-orange-500/40 shadow-2xl text-xs text-slate-100 print:hidden">
          <Eye className="w-4 h-4 text-[#F97316] shrink-0" />
          <span className="font-medium whitespace-nowrap">Draft Theme Preview</span>
          <button
            type="button"
            onClick={() => {
              setAdminFocus({ section: 'theme-manager', nonce: Date.now() });
              handleNavigate('admin');
            }}
            className="px-2.5 py-1 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-slate-950 font-semibold whitespace-nowrap cursor-pointer"
          >
            Back to Theme Manager
          </button>
          <button
            type="button"
            onClick={stopDraftPreview}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium whitespace-nowrap cursor-pointer"
          >
            Exit Preview
          </button>
        </div>
      )}

      <OfflineIndicator />

      <MobileNav
        activeTab={activeTab}
        onNavigate={handleNavigate}
        isSignedIn={effectiveIsSignedIn}
        unreadMessageCount={unreadMessageCount}
        isAdmin={effectiveIsAdmin}
        isModerator={effectiveIsModerator}
        showLeaderboard={siteSettings?.showLeaderboardSection !== false}
        themeMode={themeMode}
        onToggleTheme={handleToggleTheme}
      />

      {authModalOpen && (
        <Suspense fallback={null}>
          <AuthModal
            open={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
            onOpenLegalPage={openLegalPage}
          />
        </Suspense>
      )}

      {!authModalOpen &&
        (manualTourOpen || (authReady && (firebaseUser ? justSignedUp : guestTourOpen))) && (
          <Suspense fallback={null}>
            <OnboardingTourModal
              open
              isSignedIn={Boolean(firebaseUser)}
              username={profile?.username || firebaseUser?.displayName || 'Mechanic'}
              isEmailVerified={Boolean(firebaseUser?.emailVerified)}
              onClose={() => {
                try {
                  window.localStorage.setItem('torquebay_guest_tour_seen_v1', '1');
                } catch {
                  // Ignore storage failures
                }
                setGuestTourOpen(false);
                dismissWelcomeTour();
                setManualTourOpen(false);
              }}
              onNavigateTab={handleNavigate}
              onOpenPostFix={() => handleOpenPostFix()}
              onOpenAuth={() => setAuthModalOpen(true)}
            />
          </Suspense>
        )}

      {postModalOpen && (
        <Suspense fallback={null}>
          <PostGuideModal
            key={
              editingGuide?.id ||
              (postModalDraft
                ? `draft_${postModalDraft.title}`
                : `${postModalVehicle?.id || 'v'}_${postModalProblem?.id || 'p'}`)
            }
            open={postModalOpen}
            onClose={() => {
              setPostModalOpen(false);
              setEditingGuide(null);
              setPostModalDraft(null);
            }}
            vehicles={vehicles}
            problems={problems}
            initialVehicle={postModalVehicle}
            initialProblem={postModalProblem}
            editingGuide={editingGuide}
            initialDraft={postModalDraft}
            isAdmin={isAdmin}
            onCreateProblem={handleAddProblem}
            onSubmitNew={handleCreateGuide}
            onSubmitEdit={handleEditGuideSubmit}
          />
        </Suspense>
      )}

      {startMessageTarget && profile && (
        <Suspense fallback={null}>
          <StartMessageModal
            target={startMessageTarget}
            sender={profile}
            isStaff={isAdmin || isModerator}
            onClose={() => setStartMessageTarget(null)}
            onSent={(thread) => {
              setStartMessageTarget(null);
              setSelectedDmThreadId(thread.id);
              setActiveGuide(null);
              setActiveTab('messages');
              pushPath('/messages');
              notify(
                thread.status === 'pending'
                  ? `Message request sent to ${startMessageTarget.recipient.username}.`
                  : `Message sent to ${startMessageTarget.recipient.username}.`,
              );
            }}
          />
        </Suspense>
      )}
      {globalSearchOpen && (
        <Suspense fallback={null}>
          <GlobalSearchModal
            open={globalSearchOpen}
            onClose={() => setGlobalSearchOpen(false)}
            guides={guides}
            articles={articles}
            vehicles={vehicles}
            partsTools={partsTools}
            helpQuestions={helpQuestions}
            onOpenGuide={(g) => {
              setGlobalSearchOpen(false);
              openGuidePage(g);
            }}
            onOpenArticle={(article) => {
              setGlobalSearchOpen(false);
              setActiveArticleSlug(article.slug || article.id);
              setActiveTab('tips');
              pushPath(`/tips/${encodeURIComponent(article.slug || article.id)}`);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenVehicle={(vehicleId) => {
              setGlobalSearchOpen(false);
              openVehiclePage(vehicleId);
            }}
            onOpenObdCode={(code) => {
              setGlobalSearchOpen(false);
              setActiveObdCode(code);
              setActiveTab('obd-codes');
              pushPath(buildObdCodePath(code));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenDiagnosticTopic={(topicId) => {
              setGlobalSearchOpen(false);
              setActiveDiagnosticTopicId(topicId);
              setActiveTab('diagnostics');
              pushPath(buildDiagnosticPath(topicId));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenPartsTools={() => {
              setGlobalSearchOpen(false);
              handleNavigate('parts-tools');
            }}
            onOpenQuestion={(questionId) => {
              setGlobalSearchOpen(false);
              setFocusedHelpQuestionId(questionId);
              setActiveTab('needs-help');
              pushPath('/needs-help');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </Suspense>
      )}
      {supportModalOpen && (
        <Suspense fallback={null}>
          <SupportContactModal
            open={supportModalOpen}
            onClose={() => setSupportModalOpen(false)}
            defaultEmail={firebaseUser?.email || ''}
            defaultName={profile?.username || firebaseUser?.displayName || ''}
          />
        </Suspense>
      )}
      {changelogModalOpen && (
        <Suspense fallback={null}>
          <ChangelogModal
            open={changelogModalOpen}
            onClose={() => setChangelogModalOpen(false)}
          />
        </Suspense>
      )}
      {needsLegalReaccept && (
        <Suspense fallback={null}>
          <LegalReacceptModal
            legal={platformConfig.legalVersions}
            onAccept={() => {
              const nowIso = new Date().toISOString();
              setLegalAcceptedIso(nowIso);
              try {
                window.localStorage.setItem('wrenchit_legal_accepted_iso_v1', nowIso);
              } catch {
                // ignore
              }
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WrenchItGuideShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}

import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, BookMarked, ChevronDown, ChevronUp, ExternalLink, Eye, Lock, Star, X } from 'lucide-react';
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
import { AuthProvider, useAuth } from './context/AuthContext';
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
  const [adminFocus, setAdminFocus] = useState<{ section: 'signup-alerts'; nonce: number } | null>(
    null,
  );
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
  const [editingGuide, setEditingGuide] = useState<RepairGuide | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>(readDismissedAlerts);
  const [alertsExpanded, setAlertsExpanded] = useState(false);
  const [featuredOpen, setFeaturedOpen] = useState<boolean>(readInitialFeaturedOpen);
  const [themeMode, setThemeMode] = useState<ThemeMode>(readSavedThemeMode);
  const [hasSavedLastVehicle, setHasSavedLastVehicle] = useState<boolean>(() =>
    Boolean(readLastSavedVehicleId()),
  );

  const effectiveSiteSettings = useMemo(
    () => computeEffectiveSiteSettings(siteSettings),
    [siteSettings],
  );

  const curatedCollections = useMemo(
    () => parseGuideCollections(siteSettings?.guideCollectionsJson),
    [siteSettings?.guideCollectionsJson],
  );

  useEffect(() => {
    applyThemeAndAccent(themeMode, siteSettings?.brandAccentPreset || 'orange');
  }, [themeMode, siteSettings?.brandAccentPreset]);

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
      setGuides(data.guides);
      saveCatalogOfflineSnapshot({
        vehicles: data.vehicles,
        problems: data.problems,
        guides: data.guides,
      });
      for (const guide of data.guides) {
        syncSavedOfflineGuideIfPresent(guide);
      }
      setActiveGuide((prev) =>
        prev ? data.guides.find((g) => g.id === prev.id) || prev : null,
      );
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
    setPostModalVehicle(vehicle || vehicles.find((v) => v.id === selectedVehicleId) || null);
    setPostModalProblem(problem || null);
    setPostModalOpen(true);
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
    if (matched) {
      setActiveGuide(matched);
      setActiveTab('guides');
      setPendingGuideId(null);
      return;
    }
    if (loadingCatalog) return;
    let cancelled = false;
    fetchGuideById(pendingGuideId)
      .then((fetched) => {
        if (cancelled) return;
        if (fetched) {
          setGuides((prev) =>
            prev.some((g) => g.id === fetched.id) ? prev : [fetched, ...prev],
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

  function openGuidePage(guide: RepairGuide) {
    setLegalPage(null);
    setActiveGuide(guide);
    setPendingGuideId(null);
    setActiveTab('guides');
    pushPath(buildGuidePath(guide.id));
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    setActiveTab(tab);
    pushPath(buildTabPath(tab));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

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

  useEffect(() => {
    syncDocumentSeo({
      tab: activeTab,
      legalPage,
      activeGuide,
      selectedVehicle: selectedVehicleObj,
      selectedVehicleFromUrl,
      problems,
      activeObdCode,
    });
  }, [
    activeTab,
    legalPage,
    activeGuide,
    selectedVehicleObj,
    selectedVehicleFromUrl,
    problems,
    activeObdCode,
  ]);

  const previewActive = isAdmin && viewAsRole.mode !== 'off';
  const effectiveIsSignedIn = previewActive
    ? viewAsRole.mode !== 'guest'
    : Boolean(firebaseUser);
  const effectiveIsAdmin = previewActive ? false : isAdmin;
  const effectiveIsModerator = previewActive
    ? viewAsRole.mode === 'moderator'
    : isModerator;

  return (
    <div className="min-h-screen bg-[#0B0D10] text-slate-100 flex flex-col pb-24 md:pb-0 print:pb-0 print:bg-white print:text-slate-900">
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
      <Header
        activeTab={activeTab}
        onNavigate={handleNavigate}
        onPrimaryAction={handleHeaderPrimaryAction}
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

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 pt-5 md:pt-8 print:px-0 print:pt-0 print:max-w-none">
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
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => openGuidePage(g)}
                            className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 hover:border-orange-500/40 text-left transition-colors cursor-pointer space-y-1"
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
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => openGuidePage(g)}
                              className="w-full px-3 py-2 rounded-xl bg-[#0B0D10] border border-white/10 hover:border-orange-500/40 text-left transition-colors cursor-pointer flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white truncate">
                                  {g.title}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {g.vehicleLabel} · {g.difficulty}
                                </div>
                              </div>
                              <span className="text-[11px] text-slate-500 shrink-0">
                                {g.estimatedTime}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })()}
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
            {activeTab === 'obd-codes' ? (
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
            onOpenPostFix={handleOpenPostFix}
            onNavigateNeedsHelp={() => handleNavigate('needs-help')}
            onRequireAuth={() => setAuthModalOpen(true)}
            isSignedIn={Boolean(firebaseUser)}
            guides={guides}
            onOpenGuide={openGuidePage}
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
                  prev.map((g) => (g.id === updated.id ? updated : g)),
                );
              }}
              onSaveGuideSections={handleEditGuideSubmit}
              onEditGuide={(g) => {
                setEditingGuide(g);
                setPostModalOpen(true);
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
              mentionCandidates={mentionCandidates}
            />
          ) : (
            <GuideListView
              guides={guides}
              selectedVehicle={selectedVehicleObj}
              selectedProblem={selectedProblem}
              walletSavingsSummary={walletSavingsSummary}
              onClearProblemFilter={() => setSelectedProblem(null)}
              onOpenGuide={openGuidePage}
              isAdmin={isAdmin}
              onEditGuide={(g) => {
                setEditingGuide(g);
                setPostModalOpen(true);
              }}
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
              setEditingGuide(g);
              setPostModalOpen(true);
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
              setEditingGuide(g);
              setPostModalOpen(true);
            }}
            onOpenModeratorTools={() => handleNavigate('moderate')}
            viewAsRole={viewAsRole}
            onSetViewAsRole={setViewAsRole}
            initialFocus={adminFocus}
          />
            )}
          </Suspense>
        )}
      </main>

      <footer className="border-t border-white/10 mt-auto py-6 px-4 md:px-6 text-xs text-slate-500 print:hidden">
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
            key={editingGuide?.id || `${postModalVehicle?.id || 'v'}_${postModalProblem?.id || 'p'}`}
            open={postModalOpen}
            onClose={() => {
              setPostModalOpen(false);
              setEditingGuide(null);
            }}
            vehicles={vehicles}
            problems={problems}
            initialVehicle={postModalVehicle}
            initialProblem={postModalProblem}
            editingGuide={editingGuide}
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

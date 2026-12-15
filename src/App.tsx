import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MAIN_VEHICLE_ID } from './data/seedCatalog';
import { GuideDetailView } from './components/GuideDetailView';
import { GuideListView } from './components/GuideListView';
import { type ActiveTab, Header } from './components/Header';
import { MobileNav } from './components/MobileNav';
import { ModeratorDashboardView } from './components/ModeratorDashboardView';
import { MyGarageView } from './components/MyGarageView';
import { NeedsHelpView } from './components/NeedsHelpView';
import { ObdCodeLookupView } from './components/ObdCodeLookupView';
import { OnboardingTourModal } from './components/OnboardingTourModal';
import { PostGuideModal } from './components/PostGuideModal';
import { ProfileView } from './components/ProfileView';
import { VehicleLookupView } from './components/VehicleLookupView';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  addCarToMyGarage,
  createProblem,
  createRepairGuide,
  createVehicle,
  deleteRepairGuide,
  fetchCatalogData,
  fetchHelpQuestions,
  fetchMyGarageCars,
  fetchSiteSettings,
  fetchWalletSavingsSummary,
  removeCarFromMyGarage,
  updateOwnRepairGuide,
} from './services/firestoreService';
import type {
  EstimatedTime,
  GarageCar,
  GuideDifficulty,
  GuidePhoto,
  GuideStep,
  GuideVideo,
  HelpQuestion,
  Problem,
  ProblemCategory,
  ProblemSeverity,
  RepairGuide,
  SiteSettings,
  SymptomTag,
  Vehicle,
  WalletSavingsSummary,
} from './types/repair';

const EMPTY_WALLET_SUMMARY: WalletSavingsSummary = {
  siteTotalDollars: 0,
  siteFixCount: 0,
  byGuideDollars: {},
  byGuideCount: {},
};

function TorqueBayShell() {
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

  const [activeTab, setActiveTab] = useState<ActiveTab>('lookup');
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [guides, setGuides] = useState<RepairGuide[]>([]);
  const [garageCars, setGarageCars] = useState<GarageCar[]>([]);
  const [walletSavingsSummary, setWalletSavingsSummary] =
    useState<WalletSavingsSummary>(EMPTY_WALLET_SUMMARY);
  const [helpQuestions, setHelpQuestions] = useState<HelpQuestion[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [selectedProblem, setSelectedProblem] = useState<Problem | null>(null);
  const [activeGuide, setActiveGuide] = useState<RepairGuide | null>(null);
  const [viewingProfileUid, setViewingProfileUid] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [manualTourOpen, setManualTourOpen] = useState(false);
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [postModalVehicle, setPostModalVehicle] = useState<Vehicle | null>(null);
  const [postModalProblem, setPostModalProblem] = useState<Problem | null>(null);
  const [editingGuide, setEditingGuide] = useState<RepairGuide | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const data = await fetchCatalogData();
      setVehicles(data.vehicles);
      setProblems(data.problems);
      setGuides(data.guides);
      setSelectedVehicleId(
        (prev) =>
          prev ||
          data.vehicles.find((v) => v.id === MAIN_VEHICLE_ID)?.id ||
          data.vehicles[0]?.id ||
          null,
      );
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const s = await fetchSiteSettings();
      setSiteSettings(s);
    } catch {
      // Optional settings doc may not exist yet
    }
  }, []);

  const loadCommunityExtras = useCallback(async () => {
    try {
      const [savings, questions] = await Promise.all([
        fetchWalletSavingsSummary(),
        fetchHelpQuestions(),
      ]);
      setWalletSavingsSummary(savings);
      setHelpQuestions(questions);
    } catch {
      // Fallback safely if optional reads fail temporarily
    }
  }, []);

  const loadGarage = useCallback(async () => {
    if (!authReady || !firebaseUser) {
      setGarageCars([]);
      return;
    }
    const cars = await fetchMyGarageCars(firebaseUser.uid);
    setGarageCars(cars);
  }, [authReady, firebaseUser]);

  useEffect(() => {
    loadCatalog();
    loadSettings();
    loadCommunityExtras();
  }, [loadCatalog, loadSettings, loadCommunityExtras]);

  useEffect(() => {
    if (catalogSyncedTick > 0) {
      loadCatalog();
      loadCommunityExtras();
    }
  }, [catalogSyncedTick, loadCatalog, loadCommunityExtras]);

  useEffect(() => {
    loadGarage();
  }, [loadGarage]);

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

  function handleNavigate(tab: ActiveTab) {
    setActiveGuide(null);
    if (tab !== 'profile') {
      setViewingProfileUid(null);
    }
    if (tab === 'guides' && activeTab !== 'guides') {
      setSelectedProblem(null);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSaveToGarage(vehicle: Vehicle) {
    if (!firebaseUser) {
      setAuthModalOpen(true);
      return;
    }
    if (!firebaseUser.emailVerified) {
      setActiveTab('profile');
      notify('Verify your email to save vehicles to My Garage.');
      return;
    }
    const added = await addCarToMyGarage(firebaseUser.uid, {
      vehicleId: vehicle.id,
      year: vehicle.year,
      make: vehicle.make,
      model: vehicle.model,
      engine: vehicle.engine,
      nickname: '',
      mileage: 60000,
    });
    setGarageCars((prev) => [added, ...prev]);
    notify(`Saved ${vehicle.year} ${vehicle.make} ${vehicle.model} to My Garage.`);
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
  ) {
    if (!firebaseUser || !profile) {
      setAuthModalOpen(true);
      return;
    }
    if (!firebaseUser.emailVerified) {
      throw new Error('Verify your email address before adding a problem.');
    }
    const created = await createProblem(vehicle, input, profile);
    setProblems((prev) => [created, ...prev]);
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === vehicle.id ? { ...v, problemCount: v.problemCount + 1 } : v,
      ),
    );
    notify('Added missing problem to vehicle.');
  }

  async function handleAddVehicle(input: {
    year: number;
    make: string;
    model: string;
    engine: string;
    trim: string;
    bodyStyle: string;
  }): Promise<Vehicle> {
    if (!firebaseUser) {
      setAuthModalOpen(true);
      throw new Error('Sign in required.');
    }
    if (!firebaseUser.emailVerified) {
      throw new Error('Verify your email address before adding a vehicle.');
    }
    const created = await createVehicle(input, firebaseUser.uid);
    setVehicles((prev) => [created, ...prev]);
    notify(`Added ${created.year} ${created.make} ${created.model} to catalog.`);
    return created;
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
      videos: GuideVideo[];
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
      videos: GuideVideo[];
      category?: ProblemCategory;
      isVerifiedGuide?: boolean;
    },
  ) {
    const existing = guides.find((g) => g.id === guideId) || editingGuide || undefined;
    const updatedFields = await updateOwnRepairGuide(guideId, payload, {
      fallbackGuide: existing,
      actingUid: firebaseUser?.uid,
      actingName: profile?.username || firebaseUser?.displayName || 'Admin',
    });
    const nowIso = new Date().toISOString();
    setGuides((prev) =>
      prev.map((g) => (g.id === guideId ? { ...g, ...updatedFields, updatedAt: nowIso } : g)),
    );
    if (activeGuide && activeGuide.id === guideId) {
      setActiveGuide({ ...activeGuide, ...updatedFields, updatedAt: nowIso });
    }
    notify('Repair guide updated.');
  }

  async function handleDeleteGuide(guide: RepairGuide) {
    await deleteRepairGuide(guide);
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
    }
    await reloadProfile();
    notify('Repair guide removed.');
  }

  const selectedVehicleObj =
    vehicles.find((v) => v.id === selectedVehicleId) || null;

  return (
    <div className="min-h-screen bg-[#0B0D10] text-slate-100 flex flex-col pb-16 md:pb-0 print:pb-0 print:bg-white print:text-slate-900">
      <Header
        activeTab={activeTab}
        onNavigate={handleNavigate}
        onPrimaryAction={handleHeaderPrimaryAction}
        isSignedIn={Boolean(firebaseUser)}
        isAdmin={isAdmin}
        isModerator={isModerator}
      />

      {/* Optional Admin Announcement Banner */}
      {siteSettings?.announcement && (
        <div className="bg-blue-600/15 border-b border-blue-500/25 px-4 py-2.5 text-center text-xs sm:text-sm text-blue-200 print:hidden">
          {siteSettings.announcement}
        </div>
      )}

      {siteSettings?.maintenanceNotice && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-center text-xs text-amber-200 flex items-center justify-center gap-2 print:hidden">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Scheduled catalog maintenance notice active.</span>
        </div>
      )}

      {toastMessage && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 max-w-sm bg-[#18202C] border border-blue-500/40 text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-xl shadow-xl print:hidden">
          {toastMessage}
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 pt-5 md:pt-8 print:px-0 print:pt-0 print:max-w-none">
        {loadingCatalog && vehicles.length === 0 ? (
          <div className="space-y-6 py-4">
            <div className="h-64 rounded-2xl bg-[#131720] border border-white/10 animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 h-80 rounded-2xl bg-[#131720] border border-white/10 animate-pulse" />
              <div className="lg:col-span-8 h-80 rounded-2xl bg-[#131720] border border-white/10 animate-pulse" />
            </div>
          </div>
        ) : activeTab === 'lookup' ? (
          <VehicleLookupView
            vehicles={vehicles}
            problems={problems}
            garageCars={garageCars}
            selectedVehicleId={selectedVehicleId}
            walletSavingsSummary={walletSavingsSummary}
            openQuestionsCount={helpQuestions.filter((q) => q.status === 'open').length}
            onSelectVehicle={(id) => {
              setSelectedVehicleId(id);
              setSelectedProblem(null);
            }}
            onSelectProblem={(prob) => {
              setSelectedProblem(prob);
              setActiveGuide(null);
              setActiveTab('guides');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSaveToGarage={handleSaveToGarage}
            onAddProblem={handleAddProblem}
            onAddVehicle={handleAddVehicle}
            onOpenPostFix={handleOpenPostFix}
            onNavigateNeedsHelp={() => handleNavigate('needs-help')}
            onRequireAuth={() => setAuthModalOpen(true)}
            isSignedIn={Boolean(firebaseUser)}
            allowCommunityVehicles={siteSettings?.allowCommunityVehicles ?? true}
          />
        ) : activeTab === 'obd-codes' ? (
          <ObdCodeLookupView
            vehicles={vehicles}
            problems={problems}
            selectedVehicle={selectedVehicleObj}
            onSelectVehicle={(id) => {
              setSelectedVehicleId(id);
              setSelectedProblem(null);
            }}
            onSelectProblem={(prob) => {
              setSelectedProblem(prob);
              setActiveGuide(null);
              setActiveTab('guides');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onAddProblem={handleAddProblem}
            onOpenPostFix={handleOpenPostFix}
            onNavigateNeedsHelp={() => handleNavigate('needs-help')}
            onRequireAuth={() => setAuthModalOpen(true)}
            isSignedIn={Boolean(firebaseUser)}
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
              onBack={() => setActiveGuide(null)}
              onGuideUpdated={(updated) => {
                setActiveGuide(updated);
                setGuides((prev) =>
                  prev.map((g) => (g.id === updated.id ? updated : g)),
                );
              }}
              onEditGuide={(g) => {
                setEditingGuide(g);
                setPostModalOpen(true);
              }}
              onDeleteGuide={handleDeleteGuide}
              onOpenAuthorProfile={(uid) => {
                setViewingProfileUid(uid);
                setActiveGuide(null);
                setActiveTab('profile');
              }}
              onRequireAuth={() => setAuthModalOpen(true)}
            />
          ) : (
            <GuideListView
              guides={guides}
              selectedVehicle={selectedVehicleObj}
              selectedProblem={selectedProblem}
              walletSavingsSummary={walletSavingsSummary}
              onClearProblemFilter={() => setSelectedProblem(null)}
              onOpenGuide={(g) => {
                setActiveGuide(g);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              isAdmin={isAdmin}
              onEditGuide={(g) => {
                setEditingGuide(g);
                setPostModalOpen(true);
              }}
              onOpenAuthorProfile={(uid) => {
                setViewingProfileUid(uid);
                setActiveTab('profile');
              }}
              onOpenPostFix={handleOpenPostFix}
            />
          )
        ) : activeTab === 'needs-help' ? (
          <NeedsHelpView
            questions={helpQuestions}
            vehicles={vehicles}
            selectedVehicle={selectedVehicleObj}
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
          />
        ) : activeTab === 'garage' ? (
          <MyGarageView
            garageCars={garageCars}
            catalogVehicles={vehicles}
            isSignedIn={Boolean(firebaseUser)}
            onRequireAuth={() => setAuthModalOpen(true)}
            onOpenVehicleProblems={(vehicleId) => {
              setSelectedVehicleId(vehicleId);
              setActiveTab('lookup');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onAddCar={async (input) => {
              if (!firebaseUser) return;
              if (!firebaseUser.emailVerified) {
                throw new Error('Verify your email before saving cars to My Garage.');
              }
              const added = await addCarToMyGarage(firebaseUser.uid, input);
              setGarageCars((prev) => [added, ...prev]);
              notify('Vehicle added to My Garage.');
            }}
            onRemoveCar={async (id) => {
              await removeCarFromMyGarage(id);
              setGarageCars((prev) => prev.filter((c) => c.id !== id));
              notify('Vehicle removed from My Garage.');
            }}
          />
        ) : activeTab === 'profile' ? (
          <ProfileView
            viewingUid={viewingProfileUid}
            guides={guides}
            walletSavingsSummary={walletSavingsSummary}
            onBackToOwnProfile={() => setViewingProfileUid(null)}
            onOpenGuide={(g) => {
              setActiveGuide(g);
              setActiveTab('guides');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onEditGuide={(g) => {
              setEditingGuide(g);
              setPostModalOpen(true);
            }}
            onDeleteGuide={handleDeleteGuide}
            onRequireAuth={() => setAuthModalOpen(true)}
            onOpenAdmin={isAdmin ? () => handleNavigate('admin') : undefined}
            onOpenModerator={isModerator ? () => handleNavigate('moderate') : undefined}
            onOpenQuickTour={() => setManualTourOpen(true)}
          />
        ) : activeTab === 'moderate' ? (
          <ModeratorDashboardView
            vehicles={vehicles}
            problems={problems}
            guides={guides}
            onRefreshCatalog={loadCatalog}
            onOpenGuide={(g) => {
              setActiveGuide(g);
              setActiveTab('guides');
            }}
          />
        ) : (
          <AdminDashboardView
            vehicles={vehicles}
            problems={problems}
            guides={guides}
            siteSettings={siteSettings}
            onRefreshCatalog={loadCatalog}
            onRefreshSettings={loadSettings}
            onOpenGuide={(g) => {
              setActiveGuide(g);
              setActiveTab('guides');
            }}
            onEditGuide={(g) => {
              setEditingGuide(g);
              setPostModalOpen(true);
            }}
            onOpenModeratorTools={() => handleNavigate('moderate')}
          />
        )}
      </main>

      <footer className="border-t border-white/10 mt-auto py-6 px-4 md:px-6 text-xs text-slate-500 print:hidden">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>TorqueBay · Community Vehicle Diagnostics &amp; Photo Repair Guides</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleNavigate('lookup')}
              className="hover:text-slate-300 transition-colors"
            >
              Vehicle Lookup
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('obd-codes')}
              className="hover:text-slate-300 transition-colors"
            >
              OBD2 Codes
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('guides')}
              className="hover:text-slate-300 transition-colors"
            >
              Repair Guides
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('garage')}
              className="hover:text-slate-300 transition-colors"
            >
              My Garage
            </button>
          </div>
        </div>
      </footer>

      <MobileNav
        activeTab={activeTab}
        onNavigate={handleNavigate}
        isAdmin={isAdmin}
        isModerator={isModerator}
      />

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      <OnboardingTourModal
        open={Boolean(firebaseUser && (justSignedUp || manualTourOpen) && !authModalOpen)}
        username={profile?.username || firebaseUser?.displayName || 'Mechanic'}
        isEmailVerified={Boolean(firebaseUser?.emailVerified)}
        onClose={() => {
          dismissWelcomeTour();
          setManualTourOpen(false);
        }}
        onNavigateTab={handleNavigate}
        onOpenPostFix={() => handleOpenPostFix()}
      />

      {postModalOpen && (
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
          onSubmitNew={handleCreateGuide}
          onSubmitEdit={handleEditGuideSubmit}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <TorqueBayShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  BellOff,
  BellRing,
  BookOpen,
  Camera,
  Car,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  Link2,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { DuplicateVehicleError } from '../services/firestoreService';
import {
  getSavedOfflineGuides,
  OFFLINE_GUIDES_EVENT,
  removeGuideOffline,
  type SavedOfflineGuide,
} from '../services/offlineGuidesService';
import {
  type GarageCar,
  type Problem,
  PROBLEM_CATEGORIES,
  PROBLEM_SEVERITIES,
  type ProblemCategory,
  type ProblemSeverity,
  type RepairGuide,
  type ServiceLog,
  type ServiceType,
  type Vehicle,
  type VehicleFollow,
} from '../types/repair';
import {
  collectDueGarageAlerts,
  computeCarServiceIntervals,
} from '../utils/serviceLogbook';
import {
  findMatchingCatalogVehicles,
  formatVehicleTitle,
  resolveCatalogVehicleForGarageCar,
} from '../utils/vehicleMatching';
import {
  ServiceGuideAction,
  type ServiceLogFormPayload,
  ServiceLogbookPanel,
} from './ServiceLogbookPanel';
import { SavedDiagnosticsShelf } from './SavedDiagnosticsShelf';

export interface GarageAddSubmitInput {
  mode: 'catalog' | 'new';
  vehicleId: string;
  year: number;
  make: string;
  model: string;
  engine: string;
  trim: string;
  bodyStyle: string;
  nickname: string;
  mileage: number;
  initialProblem?: {
    category: ProblemCategory;
    title: string;
    symptoms: string;
    dtcCodes: string[];
    severity: ProblemSeverity;
  };
  openPostFixAfter?: boolean;
}

interface MyGarageViewProps {
  garageCars: GarageCar[];
  catalogVehicles: Vehicle[];
  problems: Problem[];
  guides: RepairGuide[];
  serviceLogs: ServiceLog[];
  followedVehicleIds: Set<string>;
  vehicleFollows: VehicleFollow[];
  isSignedIn: boolean;
  isEmailVerified: boolean;
  allowCommunityVehicles: boolean;
  isAdmin: boolean;
  onRequireAuth: () => void;
  onOpenProfile: () => void;
  onOpenVehicleProblems: (vehicleId: string) => void;
  onOpenProblemGuides: (vehicleId: string, problem: Problem) => void;
  onOpenPostFix: (vehicle: Vehicle, problem?: Problem) => void;
  onAddCar: (input: GarageAddSubmitInput) => Promise<void>;
  onAddExistingVehicleToGarage: (
    vehicle: Vehicle,
    options?: { nickname?: string; mileage?: number; openPostFixAfter?: boolean },
  ) => Promise<void>;
  onUpdateCarMileage: (garageCarId: string, mileage: number) => Promise<void>;
  onLinkLegacyCar: (car: GarageCar) => Promise<void>;
  onRemoveCar: (garageCarId: string) => Promise<void>;
  onCreateServiceLog: (car: GarageCar, payload: ServiceLogFormPayload) => Promise<void>;
  onUpdateServiceLog: (
    logId: string,
    car: GarageCar,
    payload: ServiceLogFormPayload,
  ) => Promise<void>;
  onDeleteServiceLog: (logId: string) => Promise<void>;
  onToggleFollowVehicle: (vehicle: Vehicle) => Promise<void>;
  onUnfollowById: (vehicleId: string, vehicleLabel: string) => Promise<void>;
  onOpenGuide: (guide: RepairGuide) => void;
  onOpenPhotoAssistant?: () => void;
}

function OfflineSavedGuidesShelf({
  savedGuides,
  onOpenGuide,
  onRemoveOffline,
}: {
  savedGuides: SavedOfflineGuide[];
  onOpenGuide?: (guide: RepairGuide) => void;
  onRemoveOffline: (guideId: string) => void;
}) {
  return (
    <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-white inline-flex items-center gap-2">
            <Download className="w-4 h-4 text-emerald-400" />
            Offline Saved Guides ({savedGuides.length})
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Cached on this device for zero-signal garages—includes steps, torque specs, and saved photos.
          </p>
        </div>
      </div>

      {savedGuides.length === 0 ? (
        <div className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-slate-400">
          No guides cached offline yet. Open any repair guide and tap <span className="text-white font-medium">Save Offline</span> to keep it in your pocket.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {savedGuides.map(({ guide, savedAt }) => (
            <div
              key={guide.id}
              className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="text-blue-400 font-medium truncate">{guide.vehicleLabel}</span>
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-medium shrink-0">
                    <CheckCircle2 className="w-3 h-3" />
                    Cached
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-white leading-snug line-clamp-2">
                  {guide.title}
                </h3>
                <div className="text-[11px] text-slate-400 tabular-nums">
                  {guide.steps.length} steps · {guide.photos.length} photos · {guide.estimatedTime}
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  Saved {new Date(savedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                {onOpenGuide && (
                  <button
                    type="button"
                    onClick={() => onOpenGuide(guide)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <span>Open Guide</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRemoveOffline(guide.id)}
                  aria-label={`Remove ${guide.title} from offline cache`}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-[#131720] hover:bg-red-500/15 border border-white/10 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function MyGarageView({
  garageCars,
  catalogVehicles,
  problems,
  guides,
  serviceLogs,
  followedVehicleIds,
  vehicleFollows,
  isSignedIn,
  isEmailVerified,
  allowCommunityVehicles,
  isAdmin,
  onRequireAuth,
  onOpenProfile,
  onOpenVehicleProblems,
  onOpenProblemGuides,
  onOpenPostFix,
  onAddCar,
  onAddExistingVehicleToGarage,
  onUpdateCarMileage,
  onLinkLegacyCar,
  onRemoveCar,
  onCreateServiceLog,
  onUpdateServiceLog,
  onDeleteServiceLog,
  onToggleFollowVehicle,
  onUnfollowById,
  onOpenGuide,
  onOpenPhotoAssistant,
}: MyGarageViewProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [entryMode, setEntryMode] = useState<'catalog' | 'new'>(
    catalogVehicles.length > 0 ? 'catalog' : 'new',
  );
  const [catalogSearch, setCatalogSearch] = useState('');
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>(
    catalogVehicles[0]?.id || '',
  );

  // New vehicle fields
  const [customYear, setCustomYear] = useState('2020');
  const [customMake, setCustomMake] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [customEngine, setCustomEngine] = useState('');
  const [customTrim, setCustomTrim] = useState('');
  const [customBodyStyle, setCustomBodyStyle] = useState('Sedan');

  // Linked catalog problem fields (for new vehicles)
  const [customProblemEnabled, setCustomProblemEnabled] = useState(false);
  const [probCategory, setProbCategory] = useState<ProblemCategory>('Engine');
  const [probTitle, setProbTitle] = useState('');
  const [probSymptoms, setProbSymptoms] = useState('');
  const [probCodes, setProbCodes] = useState('');
  const [probSeverity, setProbSeverity] = useState<ProblemSeverity>('Medium');

  const [nickname, setNickname] = useState('');
  const [mileage, setMileage] = useState('65000');
  const [busy, setBusy] = useState(false);
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [togglingAlertId, setTogglingAlertId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [duplicateSuggestion, setDuplicateSuggestion] = useState<Vehicle | null>(null);
  const [savedOfflineGuides, setSavedOfflineGuides] = useState<SavedOfflineGuide[]>(() =>
    getSavedOfflineGuides(),
  );

  // Living Service Logbook state
  const [selectedLogbookCarId, setSelectedLogbookCarId] = useState<string>(
    garageCars[0]?.id || '',
  );
  const [editingMileageCarId, setEditingMileageCarId] = useState<string | null>(null);
  const [draftMileage, setDraftMileage] = useState('');
  const [savingMileageId, setSavingMileageId] = useState<string | null>(null);
  const [externalModalTrigger, setExternalModalTrigger] = useState<{
    carId: string;
    serviceType: ServiceType;
    nonce: number;
  } | null>(null);

  const canCreateCommunityVehicle = allowCommunityVehicles || isAdmin;

  useEffect(() => {
    const syncSaved = () => setSavedOfflineGuides(getSavedOfflineGuides());
    window.addEventListener(OFFLINE_GUIDES_EVENT, syncSaved);
    window.addEventListener('storage', syncSaved);
    return () => {
      window.removeEventListener(OFFLINE_GUIDES_EVENT, syncSaved);
      window.removeEventListener('storage', syncSaved);
    };
  }, []);

  useEffect(() => {
    if (!selectedCatalogId && catalogVehicles.length > 0) {
      setSelectedCatalogId(catalogVehicles[0].id);
    }
  }, [catalogVehicles, selectedCatalogId]);

  const filteredCatalogVehicles = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return catalogVehicles;
    return catalogVehicles.filter((v) =>
      `${v.year} ${v.make} ${v.model} ${v.engine} ${v.trim}`.toLowerCase().includes(q),
    );
  }, [catalogVehicles, catalogSearch]);

  const liveVehicleMatches = useMemo(() => {
    if (entryMode !== 'new') return { exactMatch: null, sameModelMatches: [] };
    return findMatchingCatalogVehicles(catalogVehicles, {
      year: Number(customYear),
      make: customMake,
      model: customModel,
      engine: customEngine,
    });
  }, [entryMode, catalogVehicles, customYear, customMake, customModel, customEngine]);

  useEffect(() => {
    if (!garageCars.some((c) => c.id === selectedLogbookCarId)) {
      setSelectedLogbookCarId(garageCars[0]?.id || '');
    }
  }, [garageCars, selectedLogbookCarId]);

  const dueAlerts = useMemo(
    () =>
      collectDueGarageAlerts(
        garageCars,
        serviceLogs,
        catalogVehicles,
        problems,
        guides,
      ),
    [garageCars, serviceLogs, catalogVehicles, problems, guides],
  );

  const isVehicleAlreadyInGarage = (vehicleId: string) =>
    garageCars.some((g) => g.vehicleId === vehicleId);

  if (!isSignedIn) {
    return (
      <div className="space-y-6 pb-12">
        <div className="max-w-xl mx-auto pt-4">
          <div className="bg-[#131720] border border-white/10 rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mx-auto text-blue-400">
              <Car className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold text-white">Your Personal Garage</h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Sign in to save your daily drivers and project cars for one-click access to common failures, OBD-II fixes, and part numbers.
            </p>
            <button
              type="button"
              onClick={onRequireAuth}
              className="min-h-[48px] px-6 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 font-semibold text-sm transition-colors"
            >
              Sign In to Open My Garage
            </button>
          </div>
        </div>

        <OfflineSavedGuidesShelf
          savedGuides={savedOfflineGuides}
          onOpenGuide={onOpenGuide}
          onRemoveOffline={(id) => removeGuideOffline(id)}
        />
      </div>
    );
  }

  function resetAddModal(defaultMode?: 'catalog' | 'new') {
    setError(null);
    setDuplicateSuggestion(null);
    setCatalogSearch('');
    setSelectedCatalogId(catalogVehicles[0]?.id || '');
    setEntryMode(defaultMode || (catalogVehicles.length > 0 ? 'catalog' : 'new'));
    setCustomYear('2020');
    setCustomMake('');
    setCustomModel('');
    setCustomEngine('');
    setCustomTrim('');
    setCustomBodyStyle('Sedan');
    setCustomProblemEnabled(false);
    setProbCategory('Engine');
    setProbTitle('');
    setProbSymptoms('');
    setProbCodes('');
    setProbSeverity('Medium');
    setNickname('');
    setMileage('65000');
  }

  function openAddModal() {
    resetAddModal();
    setShowAdd(true);
  }

  async function handleSaveWithAction(openPostFixAfter: boolean) {
    setError(null);
    setDuplicateSuggestion(null);

    if (!isEmailVerified) {
      setError('Please verify your email address in Profile before adding vehicles to My Garage.');
      return;
    }

    if (entryMode === 'catalog') {
      const catVeh = catalogVehicles.find((v) => v.id === selectedCatalogId);
      if (!catVeh) {
        setError('Please select a vehicle from the catalog or switch to Add New Vehicle.');
        return;
      }
      if (isVehicleAlreadyInGarage(catVeh.id)) {
        setError(`${formatVehicleTitle(catVeh)} is already in your garage.`);
        return;
      }

      setBusy(true);
      try {
        await onAddCar({
          mode: 'catalog',
          vehicleId: catVeh.id,
          year: catVeh.year,
          make: catVeh.make,
          model: catVeh.model,
          engine: catVeh.engine,
          trim: catVeh.trim,
          bodyStyle: catVeh.bodyStyle,
          nickname: nickname.trim(),
          mileage: Number(mileage) || 0,
          openPostFixAfter,
        });
        setShowAdd(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to save car.');
      } finally {
        setBusy(false);
      }
      return;
    }

    // New vehicle mode
    if (!canCreateCommunityVehicle) {
      setError('Adding unlisted vehicles is currently restricted to administrators. Pick an existing listed vehicle instead.');
      return;
    }
    const yearNum = Number(customYear);
    if (!Number.isFinite(yearNum) || yearNum < 1950 || yearNum > 2030) {
      setError('Please enter a valid model year between 1950 and 2030.');
      return;
    }
    if (!customMake.trim() || !customModel.trim()) {
      setError('Make and Model are required.');
      return;
    }
    if (liveVehicleMatches.exactMatch) {
      setDuplicateSuggestion(liveVehicleMatches.exactMatch);
      setError(
        `${formatVehicleTitle(liveVehicleMatches.exactMatch)} is already listed in the catalog. Add that existing vehicle to your garage below instead of creating a duplicate.`,
      );
      return;
    }
    if (customProblemEnabled && probTitle.trim().length > 0 && probTitle.trim().length < 4) {
      setError('Problem title must be at least 4 characters (or leave blank to link General Maintenance & Repair).');
      return;
    }

    const codes = probCodes
      .split(/[\s,]+/)
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);

    setBusy(true);
    try {
      await onAddCar({
        mode: 'new',
        vehicleId: 'custom',
        year: Math.round(yearNum),
        make: customMake.trim(),
        model: customModel.trim(),
        engine: customEngine.trim(),
        trim: customTrim.trim(),
        bodyStyle: customBodyStyle,
        nickname: nickname.trim(),
        mileage: Number(mileage) || 0,
        initialProblem: {
          category: probCategory,
          title: customProblemEnabled ? probTitle.trim() : '',
          symptoms: customProblemEnabled ? probSymptoms.trim() : '',
          dtcCodes: customProblemEnabled ? codes : [],
          severity: customProblemEnabled ? probSeverity : 'Low',
        },
        openPostFixAfter,
      });
      setShowAdd(false);
    } catch (err) {
      if (err instanceof DuplicateVehicleError) {
        setDuplicateSuggestion(err.existingVehicle);
        setError(
          `${formatVehicleTitle(err.existingVehicle)} is already posted in the catalog. You can add it straight to your garage below.`,
        );
      } else {
        setError(err instanceof Error ? err.message : 'Failed to save car.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleAddMatchedCatalogCar(
    vehicle: Vehicle,
    openPostFixAfter = false,
  ) {
    setError(null);
    if (!isEmailVerified) {
      setError('Please verify your email address in Profile before adding vehicles to My Garage.');
      return;
    }
    setBusy(true);
    try {
      await onAddExistingVehicleToGarage(vehicle, {
        nickname: nickname.trim(),
        mileage: Number(mileage) || 60000,
        openPostFixAfter,
      });
      setShowAdd(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add vehicle to your garage.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">My Garage</h1>
          <p className="text-sm text-slate-400 mt-1">
            Track odometer mileage, log maintenance intervals, and jump straight to matching WrenchItGuide repair guides.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onOpenPhotoAssistant && (
            <button
              type="button"
              onClick={onOpenPhotoAssistant}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#0B0D10] hover:bg-[#1D2432] border border-white/15 text-slate-100 font-semibold text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4 text-[#F97316]" />
              Identify Part
            </button>
          )}
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Vehicle to Garage
          </button>
        </div>
      </div>

      {!isEmailVerified && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span>
              Verify your email address before saving vehicles or logging service history.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenProfile}
            className="min-h-[38px] px-3.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Go to Profile
          </button>
        </div>
      )}

      {/* Clean Due Soon & Overdue Alerts Strip (only visible when attention is needed) */}
      {dueAlerts.length > 0 && (
        <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <h2 className="text-base font-semibold text-white">
                Service Due Soon
              </h2>
              <span className="text-xs text-amber-400 font-medium tabular-nums">
                · {dueAlerts.length} {dueAlerts.length === 1 ? 'item' : 'items'}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#0B0D10] border border-white/10 divide-y divide-white/10">
            {dueAlerts.map(({ car, interval }) => {
              const isOverdue = interval.status === 'overdue';
              return (
                <div
                  key={`${car.id}-${interval.preset.type}`}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium text-white">
                        {car.year} {car.make} {car.model}
                      </span>
                      <span className="text-slate-500" aria-hidden="true">·</span>
                      <span className="text-slate-200">{interval.preset.label}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      <span className={isOverdue ? 'text-red-400 font-semibold' : 'text-amber-400 font-semibold'}>
                        {interval.statusSummary}
                      </span>
                      {interval.nextDueMileage !== null && (
                        <>
                          <span className="text-slate-500" aria-hidden="true">·</span>
                          <span className="text-slate-400">
                            Target {interval.nextDueMileage.toLocaleString()} mi (now {car.mileage.toLocaleString()} mi)
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <ServiceGuideAction
                      car={car}
                      catalogVehicles={catalogVehicles}
                      guideMatch={interval.guideMatch}
                      onOpenGuide={onOpenGuide}
                      onOpenProblemGuides={onOpenProblemGuides}
                      onOpenVehicleProblems={onOpenVehicleProblems}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setExternalModalTrigger({
                          carId: car.id,
                          serviceType: interval.preset.type,
                          nonce: Date.now(),
                        })
                      }
                      className="min-h-[34px] px-3 rounded-lg bg-[#131720] hover:bg-[#1D2432] border border-white/10 text-xs font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Mark Done
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {garageCars.length === 0 ? (
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <p className="text-base font-medium text-white">Your garage bay is empty.</p>
          <p className="text-sm text-slate-400">
            Add your car to track oil changes, spark plugs, brake fluid, timing/DSG intervals, and jump straight to repair guides.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add First Vehicle
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {garageCars.map((car) => {
              const matchedCatalog = resolveCatalogVehicleForGarageCar(car, catalogVehicles);
              const liveProblems = matchedCatalog
                ? problems.filter((p) => p.vehicleId === matchedCatalog.id)
                : [];
              const carLogs = serviceLogs.filter((l) => l.garageCarId === car.id);
              const carIntervals = computeCarServiceIntervals(
                car,
                carLogs,
                catalogVehicles,
                problems,
                guides,
              );
              const carAttention = carIntervals.filter(
                (i) => i.status === 'overdue' || i.status === 'due_soon',
              );
              const isEditingMileage = editingMileageCarId === car.id;
              const isSelectedLogbook = selectedLogbookCarId === car.id;

              return (
                <div
                  key={car.id}
                  className={`bg-[#131720] border rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                    isSelectedLogbook ? 'border-[#F97316]/50' : 'border-white/10'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        {car.nickname && (
                          <div className="text-xs font-medium text-[#F97316] mb-0.5">
                            {car.nickname}
                          </div>
                        )}
                        <h2 className="text-lg font-semibold text-white">
                          {car.year} {car.make} {car.model}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveCar(car.id)}
                        aria-label={`Remove ${car.year} ${car.make} ${car.model}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="text-xs text-slate-400 space-y-1.5">
                      {car.engine && <div className="font-mono text-slate-300">{car.engine}</div>}

                      {isEditingMileage ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            setSavingMileageId(car.id);
                            try {
                              await onUpdateCarMileage(car.id, Number(draftMileage) || 0);
                              setEditingMileageCarId(null);
                            } finally {
                              setSavingMileageId(null);
                            }
                          }}
                          className="flex flex-wrap items-center gap-1.5 pt-0.5"
                        >
                          <input
                            type="number"
                            min={0}
                            max={2000000}
                            value={draftMileage}
                            onChange={(e) => setDraftMileage(e.target.value)}
                            aria-label="Update current odometer mileage"
                            autoFocus
                            className="w-28 min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-blue-500/40 text-xs text-white tabular-nums"
                          />
                          <button
                            type="submit"
                            disabled={savingMileageId === car.id}
                            className="min-h-[34px] px-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                          >
                            {savingMileageId === car.id ? '...' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMileageCarId(null)}
                            className="min-h-[34px] px-2 rounded-lg text-xs text-slate-400 hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center gap-2 tabular-nums">
                          <span>Odometer: {car.mileage.toLocaleString()} mi</span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMileageCarId(car.id);
                              setDraftMileage(String(car.mileage));
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Update</span>
                          </button>
                        </div>
                      )}

                      {/* Quiet single-line service status */}
                      <div className="pt-0.5 tabular-nums">
                        {carAttention.length > 0 ? (
                          <span
                            className={
                              carAttention.some((i) => i.status === 'overdue')
                                ? 'text-red-400 font-medium'
                                : 'text-amber-400 font-medium'
                            }
                          >
                            {carAttention.length} {carAttention.length === 1 ? 'service due' : 'services due'} ·{' '}
                            {carAttention[0].preset.shortLabel}
                          </span>
                        ) : carLogs.length > 0 ? (
                          <span className="text-emerald-400">
                            {carLogs.length} logged {carLogs.length === 1 ? 'service' : 'services'} · Up to date
                          </span>
                        ) : (
                          <span className="text-slate-500">No service history logged yet</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {matchedCatalog ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLogbookCarId(car.id);
                          document
                            .getElementById('garage-service-logbook')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className={`w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          isSelectedLogbook
                            ? 'bg-[#F97316] text-slate-950'
                            : 'bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-white'
                        }`}
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Service Logbook ({carLogs.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenVehicleProblems(matchedCatalog.id)}
                        className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <span>Inspect Problems ({liveProblems.length})</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <div className="pt-1 flex items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => onOpenPostFix(matchedCatalog, liveProblems[0])}
                          className="inline-flex items-center gap-1.5 min-h-[34px] px-2 rounded-lg text-[#F97316] hover:text-amber-300 font-medium transition-colors cursor-pointer"
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          <span>Post a Fix</span>
                        </button>

                        <button
                          type="button"
                          disabled={togglingAlertId === matchedCatalog.id}
                          onClick={async () => {
                            setTogglingAlertId(matchedCatalog.id);
                            try {
                              await onToggleFollowVehicle(matchedCatalog);
                            } finally {
                              setTogglingAlertId(null);
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 min-h-[34px] px-2 rounded-lg font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                            followedVehicleIds.has(matchedCatalog.id)
                              ? 'text-blue-400 hover:text-blue-300'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {followedVehicleIds.has(matchedCatalog.id) ? (
                            <>
                              <BellRing className="w-3.5 h-3.5" />
                              <span>Alerts On</span>
                            </>
                          ) : (
                            <>
                              <BellOff className="w-3.5 h-3.5" />
                              <span>Alerts Muted</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-white/10 space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLogbookCarId(car.id);
                          document
                            .getElementById('garage-service-logbook')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Service Logbook ({carLogs.length})</span>
                      </button>
                      <button
                        type="button"
                        disabled={linkingId === car.id}
                        onClick={async () => {
                          setLinkingId(car.id);
                          try {
                            await onLinkLegacyCar(car);
                          } finally {
                            setLinkingId(null);
                          }
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>
                          {linkingId === car.id
                            ? 'Linking to Catalog...'
                            : 'Link to Catalog & Post Fix'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <ServiceLogbookPanel
            garageCars={garageCars}
            selectedCarId={selectedLogbookCarId}
            onSelectCar={setSelectedLogbookCarId}
            serviceLogs={serviceLogs}
            catalogVehicles={catalogVehicles}
            problems={problems}
            guides={guides}
            isEmailVerified={isEmailVerified}
            onCreateLog={onCreateServiceLog}
            onUpdateLog={onUpdateServiceLog}
            onDeleteLog={onDeleteServiceLog}
            onOpenGuide={onOpenGuide}
            onOpenProblemGuides={onOpenProblemGuides}
            onOpenVehicleProblems={onOpenVehicleProblems}
            externalModalTrigger={externalModalTrigger}
          />
        </>
      )}

      {/* Followed Vehicle Alerts */}
      <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white inline-flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#F97316]" />
              Followed Vehicle Alerts ({vehicleFollows.length})
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              You receive an in-app notification whenever a member publishes a new repair guide or logs money saved on a guide for any of these vehicles.
            </p>
          </div>
        </div>

        {vehicleFollows.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-slate-400">
            Not following any vehicles yet. Save a car to My Garage or tap{' '}
            <span className="text-white font-medium">Follow Vehicle</span> on any vehicle lookup page.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {vehicleFollows.map((follow) => {
              const inGarage = garageCars.some((c) => c.vehicleId === follow.vehicleId);
              return (
                <div
                  key={follow.id}
                  className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenVehicleProblems(follow.vehicleId)}
                    className="min-w-0 text-left space-y-0.5 group cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-white group-hover:text-blue-400 truncate transition-colors">
                      {follow.vehicleLabel}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {inGarage ? 'In My Garage · Alerts Active' : 'Followed · Alerts Active'}
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={togglingAlertId === follow.vehicleId}
                    onClick={async () => {
                      setTogglingAlertId(follow.vehicleId);
                      try {
                        await onUnfollowById(follow.vehicleId, follow.vehicleLabel);
                      } finally {
                        setTogglingAlertId(null);
                      }
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#131720] hover:bg-red-500/15 border border-white/10 text-xs font-medium text-slate-300 hover:text-red-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Unfollow
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <OfflineSavedGuidesShelf
        savedGuides={savedOfflineGuides}
        onOpenGuide={onOpenGuide}
        onRemoveOffline={(id) => removeGuideOffline(id)}
      />

      <SavedDiagnosticsShelf />

      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add car to My Garage"
        >
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-[#131720] border border-white/10 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-white">Add Car to My Garage</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Pick a listed vehicle or add a new one—every car is linked to a catalog problem so you can post fixes right away.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                aria-label="Close modal"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0B0D10] border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setEntryMode('catalog');
                  setError(null);
                  setDuplicateSuggestion(null);
                }}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  entryMode === 'catalog'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Listed Vehicles ({catalogVehicles.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setEntryMode('new');
                  setError(null);
                  setDuplicateSuggestion(null);
                }}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  entryMode === 'new'
                    ? 'bg-[#F97316] text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                + Add Unlisted Vehicle
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200 space-y-2">
                <p>{error}</p>
                {duplicateSuggestion && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {isVehicleAlreadyInGarage(duplicateSuggestion.id) ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAdd(false);
                          onOpenVehicleProblems(duplicateSuggestion.id);
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Already in Garage · Open Vehicle
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAddMatchedCatalogCar(duplicateSuggestion, false)}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Existing Vehicle to My Garage
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveWithAction(false);
              }}
              className="space-y-4"
            >
              {entryMode === 'catalog' ? (
                <div className="space-y-2.5">
                  {catalogVehicles.length > 5 && (
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={catalogSearch}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCatalogSearch(val);
                          const q = val.trim().toLowerCase();
                          const firstMatch = catalogVehicles.find((v) =>
                            `${v.year} ${v.make} ${v.model} ${v.engine} ${v.trim}`
                              .toLowerCase()
                              .includes(q),
                          );
                          if (firstMatch) setSelectedCatalogId(firstMatch.id);
                        }}
                        placeholder="Search listed vehicles..."
                        className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                      />
                    </div>
                  )}

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-300">Select Listed Vehicle</span>
                    <select
                      value={selectedCatalogId}
                      onChange={(e) => setSelectedCatalogId(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                    >
                      {filteredCatalogVehicles.length === 0 ? (
                        <option value="">No listed vehicles match search</option>
                      ) : (
                        filteredCatalogVehicles.map((v) => {
                          const inGarage = isVehicleAlreadyInGarage(v.id);
                          return (
                            <option key={v.id} value={v.id}>
                              {formatVehicleTitle(v)}
                              {inGarage ? ' (Already in My Garage)' : ''}
                            </option>
                          );
                        })
                      )}
                    </select>
                  </label>

                  {selectedCatalogId && isVehicleAlreadyInGarage(selectedCatalogId) && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200">
                      <span>This vehicle is already saved in your garage.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAdd(false);
                          onOpenVehicleProblems(selectedCatalogId);
                        }}
                        className="font-semibold text-white underline cursor-pointer"
                      >
                        Open Problems
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-2">
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">Year</span>
                        <input
                          type="number"
                          required
                          min={1950}
                          max={2030}
                          value={customYear}
                          onChange={(e) => setCustomYear(e.target.value)}
                          placeholder="2020"
                          className="w-full min-h-[42px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">Make</span>
                        <input
                          type="text"
                          required
                          maxLength={50}
                          value={customMake}
                          onChange={(e) => setCustomMake(e.target.value)}
                          placeholder="e.g. Mazda"
                          className="w-full min-h-[42px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">Model</span>
                        <input
                          type="text"
                          required
                          maxLength={60}
                          value={customModel}
                          onChange={(e) => setCustomModel(e.target.value)}
                          placeholder="e.g. CX-5"
                          className="w-full min-h-[42px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-[11px] text-slate-400">Engine</span>
                        <input
                          type="text"
                          maxLength={80}
                          value={customEngine}
                          onChange={(e) => setCustomEngine(e.target.value)}
                          placeholder="e.g. 2.0L Turbo"
                          className="w-full min-h-[42px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-400">Body Style</span>
                        <select
                          value={customBodyStyle}
                          onChange={(e) => setCustomBodyStyle(e.target.value)}
                          className="w-full min-h-[42px] px-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                        >
                          <option value="Sedan">Sedan</option>
                          <option value="SUV">SUV</option>
                          <option value="Truck">Truck</option>
                          <option value="Hatchback">Hatchback</option>
                          <option value="Coupe">Coupe</option>
                          <option value="Wagon">Wagon</option>
                          <option value="Van">Van</option>
                        </select>
                      </label>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Trim (optional)</span>
                      <input
                        type="text"
                        maxLength={60}
                        value={customTrim}
                        onChange={(e) => setCustomTrim(e.target.value)}
                        placeholder="e.g. Quattro / Touring / EX-L"
                        className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                      />
                    </label>
                  </div>

                  {/* Live Duplicate / Already-Posted Detection */}
                  {liveVehicleMatches.sameModelMatches.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30 space-y-2.5">
                      <div className="text-xs font-semibold text-blue-200">
                        {liveVehicleMatches.exactMatch
                          ? 'Already posted in catalog (duplicates are prevented):'
                          : 'Matching vehicle(s) already listed in catalog:'}
                      </div>
                      <div className="space-y-2">
                        {liveVehicleMatches.sameModelMatches.map((match) => {
                          const alreadySaved = isVehicleAlreadyInGarage(match.id);
                          const matchProbCount = problems.filter(
                            (p) => p.vehicleId === match.id,
                          ).length;
                          return (
                            <div
                              key={match.id}
                              className="p-2.5 rounded-lg bg-[#0B0D10] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <div className="text-xs">
                                <div className="font-semibold text-white">
                                  {formatVehicleTitle(match)}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {matchProbCount} problems · {match.guideCount} fixes
                                </div>
                              </div>
                              {alreadySaved ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowAdd(false);
                                    onOpenVehicleProblems(match.id);
                                  }}
                                  className="inline-flex items-center justify-center gap-1 min-h-[36px] px-3 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-200 text-xs font-semibold whitespace-nowrap cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  In My Garage
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleAddMatchedCatalogCar(match, false)}
                                  className="inline-flex items-center justify-center gap-1 min-h-[36px] px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  Add Posted Vehicle to Garage
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Linked Catalog Problem Setup */}
                  <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-semibold text-white block">
                          Linked Catalog Problem
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {customProblemEnabled
                            ? 'Customize the first catalog problem for this vehicle.'
                            : 'Links "General Maintenance & Repair" automatically so you can post a fix right away.'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCustomProblemEnabled((v) => !v)}
                        className="min-h-[34px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-blue-300 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {customProblemEnabled ? 'Use Default' : 'Specify Problem'}
                      </button>
                    </div>

                    {customProblemEnabled && (
                      <div className="space-y-2.5 pt-2 border-t border-white/10">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={probCategory}
                            onChange={(e) => setProbCategory(e.target.value as ProblemCategory)}
                            className="min-h-[40px] px-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                          >
                            {PROBLEM_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <select
                            value={probSeverity}
                            onChange={(e) => setProbSeverity(e.target.value as ProblemSeverity)}
                            className="min-h-[40px] px-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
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
                          maxLength={140}
                          value={probTitle}
                          onChange={(e) => setProbTitle(e.target.value)}
                          placeholder="Problem title (e.g. Coolant leak at water pump)"
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                        />

                        <input
                          type="text"
                          value={probCodes}
                          onChange={(e) => setProbCodes(e.target.value.toUpperCase())}
                          placeholder="OBD-II Code(s) optional (e.g. P0128)"
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 font-mono text-xs text-white"
                        />

                        <textarea
                          rows={2}
                          maxLength={400}
                          value={probSymptoms}
                          onChange={(e) => setProbSymptoms(e.target.value)}
                          placeholder="Symptoms (optional)..."
                          className="w-full p-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Nickname (optional)</span>
                  <input
                    type="text"
                    maxLength={60}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="e.g. Daily Driver"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Current Mileage</span>
                  <input
                    type="number"
                    min={0}
                    max={2000000}
                    value={mileage}
                    onChange={(e) => setMileage(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white tabular-nums"
                  />
                </label>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1D2432] text-slate-200 text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy || (entryMode === 'new' && Boolean(liveVehicleMatches.exactMatch))}
                  onClick={() => handleSaveWithAction(true)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <Wrench className="w-4 h-4" />
                  {busy ? 'Saving...' : 'Save & Post a Fix'}
                </button>
                <button
                  type="submit"
                  disabled={busy || (entryMode === 'new' && Boolean(liveVehicleMatches.exactMatch))}
                  className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {busy ? 'Saving...' : 'Save to Garage'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

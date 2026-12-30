import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  Bookmark,
  Car,
  Check,
  ChevronDown,
  Cpu,
  DollarSign,
  HelpCircle,
  MoreVertical,
  Plus,
  Search,
  Shuffle,
  SlidersHorizontal,
  Wrench,
  X,
} from 'lucide-react';
import { HERO_IMAGE_PATH } from '../data/catalogConstants';
import { useThemeManager } from '../context/ThemeManagerContext';
import { isSafeAssetUrl } from '../utils/themeEngine';
import { DuplicateVehicleError } from '../services/firestoreService';
import {
  type GarageCar,
  inferProblemSymptoms,
  type Problem,
  PROBLEM_CATEGORIES,
  PROBLEM_SEVERITIES,
  type ProblemCategory,
  type ProblemSeverity,
  type RepairGuide,
  type SiteSettings,
  SYMPTOM_TAGS,
  type SymptomTag,
  type Vehicle,
  type WalletSavingsSummary,
} from '../types/repair';
import { RelatedFixesSection } from './RelatedFixesSection';
import { getRelatedGuidesForContext } from '../utils/relatedGuides';
import {
  findMatchingCatalogVehicles,
  formatVehicleTitle,
  normalizeVehicleToken,
  resolveCatalogVehicleForGarageCar,
} from '../utils/vehicleMatching';

interface VehicleLookupViewProps {
  vehicles: Vehicle[];
  problems: Problem[];
  garageCars: GarageCar[];
  followedVehicleIds: Set<string>;
  selectedVehicleId: string | null;
  selectedVehicleFromUrl?: boolean;
  hasSavedLastVehicle?: boolean;
  walletSavingsSummary: WalletSavingsSummary;
  openQuestionsCount: number;
  onSelectVehicle: (vehicleId: string) => void;
  onSelectProblem: (problem: Problem) => void;
  onSaveToGarage: (vehicle: Vehicle) => Promise<void>;
  onToggleFollowVehicle: (vehicle: Vehicle) => Promise<void>;
  onAddProblem: (
    vehicle: Vehicle,
    input: {
      category: ProblemCategory;
      title: string;
      symptoms: string;
      symptomTags?: SymptomTag[];
      dtcCodes: string[];
      severity: ProblemSeverity;
    },
  ) => Promise<Problem | void>;
  onAddVehicle: (input: {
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
  }) => Promise<Vehicle>;
  onOpenPostFix: (vehicle?: Vehicle, problem?: Problem) => void;
  onNavigateNeedsHelp: () => void;
  onNavigateObdCodes: () => void;
  onRequireAuth: () => void;
  isSignedIn: boolean;
  allowCommunityVehicles: boolean;
  siteSettings?: SiteSettings | null;
  guides?: RepairGuide[];
  onOpenGuide?: (guide: RepairGuide) => void;
  isAdmin?: boolean;
  onEditGuide?: (guide: RepairGuide) => void;
}

export function VehicleLookupView({
  vehicles,
  problems,
  garageCars,
  followedVehicleIds,
  selectedVehicleId,
  selectedVehicleFromUrl = false,
  hasSavedLastVehicle = false,
  walletSavingsSummary,
  openQuestionsCount,
  onSelectVehicle,
  onSelectProblem,
  onSaveToGarage,
  onToggleFollowVehicle,
  onAddProblem,
  onAddVehicle,
  onOpenPostFix,
  onNavigateNeedsHelp,
  onNavigateObdCodes,
  onRequireAuth,
  isSignedIn,
  allowCommunityVehicles,
  siteSettings,
  guides = [],
  onOpenGuide,
  isAdmin = false,
  onEditGuide,
}: VehicleLookupViewProps) {
  const { activeTheme, isManagedThemeActive } = useThemeManager();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterYear, setFilterYear] = useState<string>('');
  const [filterMake, setFilterMake] = useState<string>('');
  const [filterModel, setFilterModel] = useState<string>('');
  const [filterEngine, setFilterEngine] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<'All' | ProblemCategory>('All');
  const [activeSymptom, setActiveSymptom] = useState<'All' | SymptomTag>('All');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [vehicleMenuOpen, setVehicleMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [symptomsOpen, setSymptomsOpen] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [workspaceUnlocked, setWorkspaceUnlocked] = useState(
    () => Boolean(selectedVehicleFromUrl || hasSavedLastVehicle || garageCars.length > 0),
  );
  const vehicleMenuRef = useRef<HTMLDivElement | null>(null);
  const actionsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (selectedVehicleFromUrl || hasSavedLastVehicle || garageCars.length > 0) {
      setWorkspaceUnlocked(true);
    }
  }, [selectedVehicleFromUrl, hasSavedLastVehicle, garageCars.length]);

  useEffect(() => {
    setHeroImgFailed(false);
  }, [siteSettings?.heroImageUrl]);

  useEffect(() => {
    if (!vehicleMenuOpen && !actionsMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (vehicleMenuRef.current && !vehicleMenuRef.current.contains(e.target as Node)) {
        setVehicleMenuOpen(false);
      }
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(e.target as Node)) {
        setActionsMenuOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setVehicleMenuOpen(false);
        setActionsMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [vehicleMenuOpen, actionsMenuOpen]);

  // Add Missing Problem modal state
  const [showAddProblem, setShowAddProblem] = useState(false);
  const [newProbCategory, setNewProbCategory] = useState<ProblemCategory>('Engine');
  const [newProbTitle, setNewProbTitle] = useState('');
  const [newProbSymptoms, setNewProbSymptoms] = useState('');
  const [newProbSymptomTags, setNewProbSymptomTags] = useState<SymptomTag[]>([]);
  const [newProbCodes, setNewProbCodes] = useState('');
  const [newProbSeverity, setNewProbSeverity] = useState<ProblemSeverity>('Medium');
  const [probBusy, setProbBusy] = useState(false);
  const [probError, setProbError] = useState<string | null>(null);

  // Add Missing Vehicle modal state
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [vehYear, setVehYear] = useState('2020');
  const [vehMake, setVehMake] = useState('');
  const [vehModel, setVehModel] = useState('');
  const [vehEngine, setVehEngine] = useState('');
  const [vehTrim, setVehTrim] = useState('');
  const [vehBody, setVehBody] = useState('Sedan');
  const [vehAlsoGarage, setVehAlsoGarage] = useState(true);
  const [vehCustomProblem, setVehCustomProblem] = useState(false);
  const [vehProbCategory, setVehProbCategory] = useState<ProblemCategory>('Engine');
  const [vehProbTitle, setVehProbTitle] = useState('');
  const [vehProbCodes, setVehProbCodes] = useState('');
  const [vehDuplicateMatch, setVehDuplicateMatch] = useState<Vehicle | null>(null);
  const [vehBusy, setVehBusy] = useState(false);
  const [vehError, setVehError] = useState<string | null>(null);

  const [savingGarageId, setSavingGarageId] = useState<string | null>(null);
  const [togglingFollowId, setTogglingFollowId] = useState<string | null>(null);

  const years = useMemo(
    () => Array.from(new Set(vehicles.map((v) => v.year))).sort((a, b) => b - a),
    [vehicles],
  );

  const makes = useMemo(() => {
    const base = filterYear ? vehicles.filter((v) => v.year === Number(filterYear)) : vehicles;
    return Array.from(new Set(base.map((v) => v.make))).sort();
  }, [vehicles, filterYear]);

  const models = useMemo(() => {
    const base = vehicles.filter(
      (v) =>
        (!filterYear || v.year === Number(filterYear)) &&
        (!filterMake || v.make === filterMake),
    );
    return Array.from(new Set(base.map((v) => v.model))).sort();
  }, [vehicles, filterYear, filterMake]);

  const engines = useMemo(() => {
    const base = vehicles.filter(
      (v) =>
        (!filterYear || v.year === Number(filterYear)) &&
        (!filterMake || v.make === filterMake) &&
        (!filterModel || v.model === filterModel),
    );
    return Array.from(new Set(base.map((v) => v.engine).filter(Boolean))).sort();
  }, [vehicles, filterYear, filterMake, filterModel]);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (filterYear && v.year !== Number(filterYear)) return false;
      if (filterMake && v.make !== filterMake) return false;
      if (filterModel && v.model !== filterModel) return false;
      if (filterEngine && v.engine !== filterEngine) return false;
      if (!q) return true;
      const hay = `${v.year} ${v.make} ${v.model} ${v.engine} ${v.trim}`.toLowerCase();
      if (hay.includes(q)) return true;
      // Also match OBD-II DTC codes or problem keywords associated with the vehicle
      return problems.some(
        (p) =>
          p.vehicleId === v.id &&
          (p.title.toLowerCase().includes(q) ||
            p.dtcCodes.some((c) => c.toLowerCase().includes(q))),
      );
    });
  }, [vehicles, problems, searchQuery, filterYear, filterMake, filterModel, filterEngine]);

  const problemCountByVehicle = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of problems) {
      map.set(p.vehicleId, (map.get(p.vehicleId) || 0) + 1);
    }
    return map;
  }, [problems]);

  const selectedVehicle = useMemo(() => {
    if (selectedVehicleId) {
      const inFiltered = filteredVehicles.find((v) => v.id === selectedVehicleId);
      if (inFiltered) return inFiltered;
      if (filteredVehicles.length > 0) return filteredVehicles[0];
      return vehicles.find((v) => v.id === selectedVehicleId) || null;
    }
    return filteredVehicles[0] || vehicles[0] || null;
  }, [vehicles, filteredVehicles, selectedVehicleId]);

  const liveVehicleMatches = useMemo(
    () =>
      findMatchingCatalogVehicles(vehicles, {
        year: Number(vehYear),
        make: vehMake,
        model: vehModel,
        engine: vehEngine,
      }),
    [vehicles, vehYear, vehMake, vehModel, vehEngine],
  );

  const vehicleProblems = useMemo(() => {
    if (!selectedVehicle) return [];
    return problems.filter((p) => {
      if (p.vehicleId !== selectedVehicle.id) return false;
      if (activeCategory !== 'All' && p.category !== activeCategory) return false;
      if (activeSymptom !== 'All') {
        const inferred = inferProblemSymptoms(p);
        if (!inferred.includes(activeSymptom)) return false;
      }
      return true;
    });
  }, [problems, selectedVehicle, activeCategory, activeSymptom]);

  const symptomCounts = useMemo(() => {
    const map: Record<string, number> = { All: 0 };
    for (const s of SYMPTOM_TAGS) map[s] = 0;
    if (!selectedVehicle) return map;
    for (const p of problems) {
      if (p.vehicleId !== selectedVehicle.id) continue;
      if (activeCategory !== 'All' && p.category !== activeCategory) continue;
      map.All += 1;
      for (const s of inferProblemSymptoms(p)) {
        map[s] = (map[s] || 0) + 1;
      }
    }
    return map;
  }, [problems, selectedVehicle, activeCategory]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { All: 0 };
    for (const c of PROBLEM_CATEGORIES) map[c] = 0;
    if (!selectedVehicle) return map;
    for (const p of problems) {
      if (p.vehicleId === selectedVehicle.id) {
        map.All += 1;
        map[p.category] = (map[p.category] || 0) + 1;
      }
    }
    return map;
  }, [problems, selectedVehicle]);

  const isSavedInGarage = useMemo(() => {
    if (!selectedVehicle) return false;
    return garageCars.some((g) => g.vehicleId === selectedVehicle.id);
  }, [garageCars, selectedVehicle]);

  const isFollowingSelected = useMemo(() => {
    if (!selectedVehicle) return false;
    return followedVehicleIds.has(selectedVehicle.id);
  }, [followedVehicleIds, selectedVehicle]);

  async function handleAddProblemSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedVehicle) return;
    setProbError(null);

    const existingProb = problems.find(
      (p) =>
        p.vehicleId === selectedVehicle.id &&
        normalizeVehicleToken(p.title) === normalizeVehicleToken(newProbTitle),
    );
    if (existingProb) {
      setProbError(
        `A problem titled "${existingProb.title}" is already listed for this vehicle.`,
      );
      return;
    }

    setProbBusy(true);
    try {
      const codes = newProbCodes
        .split(/[\s,]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      await onAddProblem(selectedVehicle, {
        category: newProbCategory,
        title: newProbTitle,
        symptoms: newProbSymptoms,
        symptomTags: newProbSymptomTags,
        dtcCodes: codes,
        severity: newProbSeverity,
      });
      setNewProbTitle('');
      setNewProbSymptoms('');
      setNewProbSymptomTags([]);
      setNewProbCodes('');
      setShowAddProblem(false);
      setActiveCategory(newProbCategory);
      setActiveSymptom('All');
    } catch (err) {
      setProbError(err instanceof Error ? err.message : 'Failed to add problem.');
    } finally {
      setProbBusy(false);
    }
  }

  async function submitNewVehicle(openPostFixAfter: boolean) {
    setVehError(null);
    setVehDuplicateMatch(null);

    const yearNum = Number(vehYear);
    if (!Number.isFinite(yearNum) || yearNum < 1950 || yearNum > 2030) {
      setVehError('Please enter a valid year between 1950 and 2030.');
      return;
    }
    if (!vehMake.trim() || !vehModel.trim()) {
      setVehError('Make and Model are required.');
      return;
    }
    if (liveVehicleMatches.exactMatch) {
      setVehDuplicateMatch(liveVehicleMatches.exactMatch);
      setVehError(
        `${formatVehicleTitle(liveVehicleMatches.exactMatch)} is already listed in the catalog. Add it to your garage or open it below instead of duplicating.`,
      );
      return;
    }
    if (vehCustomProblem && vehProbTitle.trim().length > 0 && vehProbTitle.trim().length < 4) {
      setVehError('Problem title must be at least 4 characters (or leave blank to link General Maintenance & Repair).');
      return;
    }

    setVehBusy(true);
    try {
      const codes = vehProbCodes
        .split(/[\s,]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      const created = await onAddVehicle({
        year: Math.round(yearNum),
        make: vehMake,
        model: vehModel,
        engine: vehEngine,
        trim: vehTrim,
        bodyStyle: vehBody,
        alsoSaveToGarage: vehAlsoGarage,
        initialProblem: {
          category: vehProbCategory,
          title: vehCustomProblem ? vehProbTitle.trim() : '',
          symptoms: '',
          dtcCodes: vehCustomProblem ? codes : [],
          severity: 'Medium',
        },
        openPostFixAfter,
      });
      setSearchQuery('');
      setFilterYear('');
      setFilterMake('');
      setFilterModel('');
      setFilterEngine('');
      onSelectVehicle(created.id);
      setShowAddVehicle(false);
      setVehMake('');
      setVehModel('');
      setVehEngine('');
      setVehTrim('');
      setVehProbTitle('');
      setVehProbCodes('');
      setVehCustomProblem(false);
    } catch (err) {
      if (err instanceof DuplicateVehicleError) {
        setVehDuplicateMatch(err.existingVehicle);
        setVehError(
          `${formatVehicleTitle(err.existingVehicle)} is already posted in the catalog. You can add it to your garage below.`,
        );
      } else {
        setVehError(err instanceof Error ? err.message : 'Failed to add vehicle.');
      }
    } finally {
      setVehBusy(false);
    }
  }

  async function handleAddVehicleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitNewVehicle(false);
  }

  const activeFilterCount = [filterYear, filterMake, filterModel, filterEngine].filter(Boolean).length;
  const showStartHere =
    !workspaceUnlocked && !searchQuery.trim() && activeFilterCount === 0 && garageCars.length === 0;

  function resetAllFilters() {
    setSearchQuery('');
    setFilterYear('');
    setFilterMake('');
    setFilterModel('');
    setFilterEngine('');
  }

  const managedHero = isManagedThemeActive ? activeTheme.homepage : null;
  const heroVisible = managedHero ? managedHero.heroEnabled : true;
  const heroBgSrc =
    (managedHero?.heroImageUrl && isSafeAssetUrl(managedHero.heroImageUrl)
      ? managedHero.heroImageUrl
      : '') ||
    (isManagedThemeActive && isSafeAssetUrl(activeTheme.assets.heroBgUrl)
      ? activeTheme.assets.heroBgUrl
      : '') ||
    siteSettings?.heroImageUrl?.trim() ||
    HERO_IMAGE_PATH;
  const heroCenter = managedHero?.heroAlign === 'center';
  const heroOverlayPct =
    managedHero && typeof managedHero.heroOverlayOpacity === 'number'
      ? Math.max(0.2, Math.min(0.95, managedHero.heroOverlayOpacity))
      : null;
  const showHeroStats = managedHero ? managedHero.showHeroStats : true;

  return (
    <div className="space-y-6 pb-8">
      {/* Hero & Search Bay */}
      {heroVisible && (
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#131720]">
        {!heroImgFailed ? (
          <img
            src={heroBgSrc}
            alt="Automotive technician inspecting a sedan under shop bay lighting"
            referrerPolicy="no-referrer"
            fetchPriority="high"
            decoding="async"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#161E2E] via-[#0F141D] to-[#0B0D10]" />
        )}
        <div
          style={
            heroOverlayPct !== null
              ? {
                  background: `linear-gradient(to top, rgba(11,13,16,${Math.min(1, heroOverlayPct + 0.15)}), rgba(11,13,16,${heroOverlayPct}), rgba(11,13,16,${Math.max(0.15, heroOverlayPct - 0.2)}))`,
                }
              : undefined
          }
          className="absolute inset-0 bg-gradient-to-t from-[#0B0D10] via-[#0B0D10]/80 to-[#0B0D10]/55"
        />

        <div className={`relative z-10 p-5 sm:p-8 lg:p-10 space-y-6 ${heroCenter ? 'flex flex-col items-center text-center' : ''}`}>
          <div className={`max-w-3xl space-y-3 ${heroCenter ? 'mx-auto flex flex-col items-center' : ''}`}>
            <h1 className="text-2xl min-[380px]:text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.1]">
              {managedHero?.heroHeadline?.trim() ||
                siteSettings?.heroHeadline?.trim() ||
                'Your Guide to Smarter Car Repairs.'}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              {managedHero?.heroSubtitle?.trim() ||
                siteSettings?.heroSubtitle?.trim() ||
                'Diagnose problems, learn how to make repairs, and keep your vehicle running smoothly with practical automotive guides and tools.'}
            </p>

            {/* Site-Wide DIY Wallet Savings & Needs Help Strip */}
            {showHeroStats && (
            <div className={`pt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-slate-300 tabular-nums ${heroCenter ? 'justify-center' : ''}`}>
              {siteSettings?.showWalletSavings !== false && (
                <>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
                    <DollarSign className="w-4 h-4 shrink-0" />
                    ${walletSavingsSummary.siteTotalDollars.toLocaleString()} saved DIY community-wide
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="text-slate-300">
                    {walletSavingsSummary.siteFixCount} wallet claims logged
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                </>
              )}
              <button
                type="button"
                onClick={onNavigateNeedsHelp}
                className="inline-flex items-center gap-1.5 font-medium text-[#F97316] hover:text-amber-300 transition-colors cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 shrink-0" />
                <span>{openQuestionsCount} open questions in Needs Help</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            )}
          </div>

          {/* Unified Smart Search Bar + Collapsible Filters Toggle */}
          <div className={`space-y-3 max-w-4xl w-full ${heroCenter ? 'mx-auto' : ''}`}>
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-5 h-5 text-slate-400 absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (e.target.value.trim()) setWorkspaceUnlocked(true);
                  }}
                  style={
                    managedHero?.heroSearchRadiusPx !== undefined
                      ? { borderRadius: `${managedHero.heroSearchRadiusPx}px` }
                      : undefined
                  }
                  placeholder="Search year, make, model, OBD2 code (P0300), or symptom..."
                  className="w-full min-h-[50px] pl-11 sm:pl-12 pr-4 rounded-xl bg-[#0B0D10]/90 border border-white/15 text-sm sm:text-base text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                />
              </div>

              <button
                type="button"
                aria-expanded={filtersOpen}
                onClick={() => {
                  setFiltersOpen((v) => !v);
                  setWorkspaceUnlocked(true);
                }}
                className={`inline-flex items-center justify-center gap-2 min-h-[50px] px-4 rounded-xl border text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filtersOpen || activeFilterCount > 0
                    ? 'bg-blue-600/20 border-blue-500/50 text-blue-100'
                    : 'bg-[#0B0D10]/90 border-white/15 text-slate-200 hover:bg-[#181D27]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-blue-500 text-white text-[11px] font-bold tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {(searchQuery || activeFilterCount > 0) && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="min-h-[50px] px-3.5 rounded-xl bg-[#1C222E] hover:bg-[#252D3D] text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Active Filter Summary Chips (when collapsed) */}
            {!filtersOpen && activeFilterCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-slate-400 mr-1">Active:</span>
                {filterYear && (
                  <button
                    type="button"
                    onClick={() => setFilterYear('')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-200 cursor-pointer"
                  >
                    {filterYear}
                    <X className="w-3 h-3" />
                  </button>
                )}
                {filterMake && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterMake('');
                      setFilterModel('');
                      setFilterEngine('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-200 cursor-pointer"
                  >
                    {filterMake}
                    <X className="w-3 h-3" />
                  </button>
                )}
                {filterModel && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterModel('');
                      setFilterEngine('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-200 cursor-pointer"
                  >
                    {filterModel}
                    <X className="w-3 h-3" />
                  </button>
                )}
                {filterEngine && (
                  <button
                    type="button"
                    onClick={() => setFilterEngine('')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-200 cursor-pointer"
                  >
                    {filterEngine}
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}

            {/* Collapsible Cascading Vehicle Filters */}
            {filtersOpen && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
                <select
                  aria-label="Filter by Year"
                  value={filterYear}
                  onChange={(e) => {
                    setFilterYear(e.target.value);
                    setFilterMake('');
                    setFilterModel('');
                    setFilterEngine('');
                    setWorkspaceUnlocked(true);
                  }}
                  className="w-full min-w-0 min-h-[44px] px-3 sm:px-3.5 rounded-xl bg-[#0B0D10]/90 border border-white/15 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  <option value="">All Years</option>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by Make"
                  value={filterMake}
                  onChange={(e) => {
                    setFilterMake(e.target.value);
                    setFilterModel('');
                    setFilterEngine('');
                    setWorkspaceUnlocked(true);
                  }}
                  className="w-full min-w-0 min-h-[44px] px-3 sm:px-3.5 rounded-xl bg-[#0B0D10]/90 border border-white/15 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  <option value="">All Makes</option>
                  {makes.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by Model"
                  value={filterModel}
                  onChange={(e) => {
                    setFilterModel(e.target.value);
                    setFilterEngine('');
                    setWorkspaceUnlocked(true);
                  }}
                  className="w-full min-w-0 min-h-[44px] px-3 sm:px-3.5 rounded-xl bg-[#0B0D10]/90 border border-white/15 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  <option value="">All Models</option>
                  {models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by Engine"
                  value={filterEngine}
                  onChange={(e) => {
                    setFilterEngine(e.target.value);
                    setWorkspaceUnlocked(true);
                  }}
                  className="w-full min-w-0 min-h-[44px] px-3 sm:px-3.5 rounded-xl bg-[#0B0D10]/90 border border-white/15 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  <option value="">All Engines</option>
                  {engines.map((eng) => (
                    <option key={eng} value={eng}>
                      {eng}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* One-Click "My Car" Focus Shortcuts */}
            {isSignedIn && garageCars.length > 0 && (
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-400 mr-1">My Garage:</span>
                {garageCars.map((gc) => {
                  const matched = resolveCatalogVehicleForGarageCar(gc, vehicles);
                  return (
                    <button
                      key={gc.id}
                      type="button"
                      onClick={() => {
                        if (matched) {
                          onSelectVehicle(matched.id);
                          setWorkspaceUnlocked(true);
                        }
                      }}
                      disabled={!matched}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        matched && selectedVehicle?.id === matched.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-[#1A202C] text-slate-200 hover:bg-[#232B3A] border border-white/10 disabled:opacity-50'
                      }`}
                    >
                      {gc.nickname ? `${gc.nickname} · ` : ''}
                      {gc.year} {gc.make} {gc.model}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
      )}

      {/* Start Here Quick-Start Cards (shown for new visitors before they pick a car) */}
      {showStartHere ? (
        <section className="space-y-3" aria-label="Quick start choices">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="text-sm font-semibold text-slate-300">Where would you like to start?</h2>
            <span className="text-xs text-slate-500">Pick one to get going</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => {
                setWorkspaceUnlocked(true);
                setFiltersOpen(true);
              }}
              className="group rounded-2xl bg-[#131720] hover:bg-[#181E2B] border border-white/10 hover:border-[#F97316]/50 p-5 sm:p-6 text-left transition-colors cursor-pointer space-y-3"
            >
              <div className="w-11 h-11 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-[#F97316]">
                <Car className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white flex items-center justify-between gap-2">
                  <span>Look Up My Car</span>
                  <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-[#F97316] transition-colors" />
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Browse common problems and step-by-step photo repair guides for your exact vehicle.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onNavigateObdCodes}
              className="group rounded-2xl bg-[#131720] hover:bg-[#181E2B] border border-white/10 hover:border-blue-500/50 p-5 sm:p-6 text-left transition-colors cursor-pointer space-y-3"
            >
              <div className="w-11 h-11 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
                <Cpu className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white flex items-center justify-between gap-2">
                  <span>Check an Engine Code</span>
                  <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 transition-colors" />
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Have a check-engine light? Enter an OBD2 code like P0300 or P0420 to see fixes.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onNavigateNeedsHelp}
              className="group rounded-2xl bg-[#131720] hover:bg-[#181E2B] border border-white/10 hover:border-emerald-500/50 p-5 sm:p-6 text-left transition-colors cursor-pointer space-y-3"
            >
              <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white flex items-center justify-between gap-2">
                  <span>Ask the Community</span>
                  <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition-colors" />
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Not sure what&apos;s wrong? Post symptoms and get diagnostic help from fellow mechanics.
                </p>
              </div>
            </button>
          </div>
        </section>
      ) : (
      /* Merged Single Vehicle Header Bar + Full-Width Problem Inspector */
      <div className="space-y-5">
        <div ref={vehicleMenuRef} className="relative">
          <div className="bg-[#131720] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {/* Left: Clickable Selected Vehicle Switcher */}
            {filteredVehicles.length === 0 ? (
              <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white">No matching vehicles</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Try clearing your search or filters to browse the full catalog.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={vehicleMenuOpen}
                onClick={() => {
                  setActionsMenuOpen(false);
                  setVehicleMenuOpen((prev) => !prev);
                }}
                className="group flex items-center gap-3.5 text-left min-w-0 flex-1 rounded-xl -m-1.5 p-1.5 hover:bg-white/[0.03] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <div className="w-11 h-11 rounded-xl bg-[#0B0D10] border border-white/10 flex items-center justify-center text-[#F97316] shrink-0">
                  <Car className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-blue-400 font-medium tabular-nums">
                    <span>Selected Vehicle</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-400">
                      {filteredVehicles.length} {filteredVehicles.length === 1 ? 'model' : 'models'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className="text-lg sm:text-xl font-bold text-white truncate">
                      {selectedVehicle
                        ? `${selectedVehicle.year} ${selectedVehicle.make} ${selectedVehicle.model}`
                        : 'Select a vehicle'}
                    </h2>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                        vehicleMenuOpen ? 'rotate-180 text-[#F97316]' : 'text-slate-400 group-hover:text-white'
                      }`}
                    />
                  </div>
                  {selectedVehicle && (
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-400 tabular-nums truncate">
                      {selectedVehicle.engine && (
                        <span className="font-mono text-slate-300">{selectedVehicle.engine}</span>
                      )}
                      {selectedVehicle.trim && (
                        <>
                          {selectedVehicle.engine && <span aria-hidden="true">·</span>}
                          <span>{selectedVehicle.trim}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>
                        {problemCountByVehicle.get(selectedVehicle.id) || 0} problems ·{' '}
                        {selectedVehicle.guideCount} fixes
                      </span>
                    </div>
                  )}
                </div>
              </button>
            )}

            {/* Right: Primary "Post a Fix" CTA + Compact Overflow Menu */}
            {filteredVehicles.length > 0 && selectedVehicle && (
              <div className="flex items-center gap-2 shrink-0 justify-end">
                <button
                  type="button"
                  onClick={() => onOpenPostFix(selectedVehicle, vehicleProblems[0])}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <Wrench className="w-4 h-4" />
                  Post a Fix
                </button>

                <div ref={actionsMenuRef} className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={actionsMenuOpen}
                    aria-label="More vehicle actions"
                    onClick={() => {
                      setVehicleMenuOpen(false);
                      setActionsMenuOpen((v) => !v);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      actionsMenuOpen
                        ? 'bg-[#222A3B] border-orange-500/50 text-white'
                        : 'bg-[#191F2C] hover:bg-[#222A3B] border-white/10 text-slate-200'
                    }`}
                  >
                    <MoreVertical className="w-4 h-4" />
                    <span className="hidden sm:inline">More</span>
                  </button>

                  {actionsMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Vehicle actions"
                      className="absolute right-0 top-full mt-2 w-60 rounded-2xl bg-[#131720] border border-white/15 shadow-2xl p-1.5 z-40"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        disabled={savingGarageId === selectedVehicle.id || isSavedInGarage}
                        onClick={async () => {
                          setActionsMenuOpen(false);
                          if (!isSignedIn) {
                            onRequireAuth();
                            return;
                          }
                          setSavingGarageId(selectedVehicle.id);
                          try {
                            await onSaveToGarage(selectedVehicle);
                          } finally {
                            setSavingGarageId(null);
                          }
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-medium text-slate-200 hover:bg-white/[0.06] disabled:text-emerald-300 disabled:hover:bg-transparent cursor-pointer"
                      >
                        {isSavedInGarage ? (
                          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Bookmark className="w-4 h-4 text-blue-400 shrink-0" />
                        )}
                        <span>{isSavedInGarage ? 'Saved in My Garage' : 'Save to My Garage'}</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        disabled={togglingFollowId === selectedVehicle.id}
                        onClick={async () => {
                          setActionsMenuOpen(false);
                          if (!isSignedIn) {
                            onRequireAuth();
                            return;
                          }
                          setTogglingFollowId(selectedVehicle.id);
                          try {
                            await onToggleFollowVehicle(selectedVehicle);
                          } finally {
                            setTogglingFollowId(null);
                          }
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-medium text-slate-200 hover:bg-white/[0.06] cursor-pointer"
                      >
                        {isFollowingSelected ? (
                          <BellRing className="w-4 h-4 text-blue-400 shrink-0" />
                        ) : (
                          <Bell className="w-4 h-4 text-[#F97316] shrink-0" />
                        )}
                        <span>{isFollowingSelected ? 'Following (Mute alerts)' : 'Follow Vehicle Alerts'}</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setActionsMenuOpen(false);
                          if (!isSignedIn) {
                            onRequireAuth();
                            return;
                          }
                          setShowAddProblem(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-medium text-slate-200 hover:bg-white/[0.06] cursor-pointer"
                      >
                        <Plus className="w-4 h-4 text-blue-400 shrink-0" />
                        <span>Add Missing Problem</span>
                      </button>

                      {filteredVehicles.length > 1 && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setActionsMenuOpen(false);
                            const others = filteredVehicles.filter((v) => v.id !== selectedVehicle?.id);
                            const pool = others.length > 0 ? others : filteredVehicles;
                            const withProblems = pool.filter(
                              (v) => (problemCountByVehicle.get(v.id) || 0) > 0,
                            );
                            const candidates = withProblems.length > 0 ? withProblems : pool;
                            const next = candidates[Math.floor(Math.random() * candidates.length)];
                            if (next) {
                              onSelectVehicle(next.id);
                              setActiveCategory('All');
                              setActiveSymptom('All');
                            }
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-medium text-slate-200 hover:bg-white/[0.06] cursor-pointer"
                        >
                          <Shuffle className="w-4 h-4 text-[#F97316] shrink-0" />
                          <span>Pick a Random Car</span>
                        </button>
                      )}

                      {allowCommunityVehicles && (
                        <div className="mt-1 pt-1 border-t border-white/10">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setActionsMenuOpen(false);
                              if (!isSignedIn) {
                                onRequireAuth();
                                return;
                              }
                              setShowAddVehicle(true);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-medium text-slate-200 hover:bg-white/[0.06] cursor-pointer"
                          >
                            <Car className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span>Add New Car to Catalog</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {vehicleMenuOpen && filteredVehicles.length > 0 && (
            <div
              role="listbox"
              aria-label="Matching vehicles"
              className="absolute left-0 right-0 top-full mt-2 z-30 bg-[#131720] border border-white/15 rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-xs text-slate-400 bg-[#0F131B]">
                <span>Switch vehicle ({filteredVehicles.length} matching models)</span>
                <span>Select to view common problems</span>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-white/10">
                {filteredVehicles.map((vehicle) => {
                  const active = selectedVehicle?.id === vehicle.id;
                  const probCount = problemCountByVehicle.get(vehicle.id) || 0;
                  return (
                    <button
                      key={vehicle.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        onSelectVehicle(vehicle.id);
                        setActiveCategory('All');
                        setActiveSymptom('All');
                        setVehicleMenuOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3.5 min-h-[60px] flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        active ? 'bg-[#1A2232]' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-semibold text-white truncate">
                          {vehicle.year} {vehicle.make} {vehicle.model}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                          {vehicle.engine && (
                            <span className="font-mono text-slate-300">{vehicle.engine}</span>
                          )}
                          {vehicle.trim && (
                            <>
                              {vehicle.engine && <span aria-hidden="true">·</span>}
                              <span>{vehicle.trim}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {probCount} common problems · {vehicle.guideCount} fixes
                          </span>
                        </div>
                      </div>
                      {active && <Check className="w-4 h-4 text-[#F97316] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Common Problems Organized by Category */}
        <section className="space-y-4">
          {selectedVehicle ? (
            <>
              {/* Single Filter Row: Category Tabs + Collapsible Symptoms Drawer Toggle */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(['All', ...PROBLEM_CATEGORIES] as const).map((cat) => {
                    const active = activeCategory === cat;
                    const count = categoryCounts[cat] || 0;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveCategory(cat)}
                        className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#F97316] text-slate-950 font-semibold'
                            : 'bg-[#131720] text-slate-300 hover:text-white border border-white/10'
                        }`}
                      >
                        {cat} <span className="tabular-nums opacity-80">({count})</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    aria-expanded={symptomsOpen}
                    onClick={() => setSymptomsOpen((v) => !v)}
                    className={`ml-auto inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                      symptomsOpen || activeSymptom !== 'All'
                        ? 'bg-blue-600/20 border-blue-500/50 text-blue-200'
                        : 'bg-[#131720] border-white/10 text-slate-200 hover:text-white'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {activeSymptom !== 'All' ? `Symptom: ${activeSymptom}` : 'Symptoms'}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-150 ${
                        symptomsOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {/* Collapsible Symptom Drawer */}
                {symptomsOpen && (
                  <div className="bg-[#131720] border border-white/10 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-200">
                        What&apos;s happening?{' '}
                        <span className="font-normal text-slate-400">(Filter by symptom)</span>
                      </span>
                      {activeSymptom !== 'All' && (
                        <button
                          type="button"
                          onClick={() => setActiveSymptom('All')}
                          className="text-blue-400 hover:text-blue-300 font-medium cursor-pointer"
                        >
                          Reset symptom
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveSymptom('All')}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          activeSymptom === 'All'
                            ? 'bg-blue-600 text-white'
                            : 'bg-[#0B0D10] text-slate-300 hover:text-white border border-white/10'
                        }`}
                      >
                        All Symptoms
                      </button>
                      {SYMPTOM_TAGS.map((sym) => {
                        const active = activeSymptom === sym;
                        const count = symptomCounts[sym] || 0;
                        return (
                          <button
                            key={sym}
                            type="button"
                            onClick={() => setActiveSymptom(active ? 'All' : sym)}
                            className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                              active
                                ? 'bg-blue-600 text-white font-semibold'
                                : 'bg-[#0B0D10] text-slate-300 hover:text-white border border-white/10'
                            }`}
                          >
                            {sym} <span className="tabular-nums opacity-75">({count})</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Problems List */}
              <div className="bg-[#131720] border border-white/10 rounded-2xl divide-y divide-white/10 overflow-hidden">
                {vehicleProblems.length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <p className="text-sm text-slate-300">
                      No problems match{' '}
                      {activeSymptom !== 'All'
                        ? `"${activeSymptom}"`
                        : activeCategory === 'All'
                          ? 'this vehicle'
                          : activeCategory}{' '}
                      yet.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      {(activeSymptom !== 'All' || activeCategory !== 'All') && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSymptom('All');
                            setActiveCategory('All');
                          }}
                          className="min-h-[44px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-slate-200 text-sm font-medium transition-colors"
                        >
                          Show All Problems
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!isSignedIn) {
                            onRequireAuth();
                            return;
                          }
                          if (activeCategory !== 'All') setNewProbCategory(activeCategory);
                          setShowAddProblem(true);
                        }}
                        className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        Report First Problem
                      </button>
                    </div>
                  </div>
                ) : (
                  vehicleProblems.map((prob) => (
                    <div
                      key={prob.id}
                      className="p-5 hover:bg-white/[0.02] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span className="font-medium text-blue-400">{prob.category}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              prob.severity === 'Safety Critical'
                                ? 'text-red-400'
                                : prob.severity === 'High'
                                  ? 'text-amber-400'
                                  : 'text-slate-300'
                            }`}
                          >
                            {(prob.severity === 'Safety Critical' || prob.severity === 'High') && (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            )}
                            Severity: {prob.severity}
                          </span>
                          {prob.dtcCodes.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-slate-300">
                                DTC {prob.dtcCodes.join(', ')}
                              </span>
                            </>
                          )}
                        </div>

                        <h3 className="text-base sm:text-lg font-semibold text-white">
                          <button
                            type="button"
                            onClick={() => onSelectProblem(prob)}
                            className="text-left hover:text-[#F97316] transition-colors cursor-pointer"
                          >
                            {prob.title}
                          </button>
                        </h3>

                        {prob.symptoms && (
                          <p className="text-sm text-slate-400 leading-relaxed max-w-2xl">
                            {prob.symptoms}
                          </p>
                        )}

                        <div className="text-xs text-slate-400 tabular-nums pt-0.5">
                          {prob.fixCount} {prob.fixCount === 1 ? 'submitted fix' : 'submitted fixes'}
                          <span aria-hidden="true"> · </span>
                          Logged by {prob.createdByName}
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-stretch sm:items-end gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectProblem(prob)}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#263042] text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                        >
                          <span>View Fixes ({prob.fixCount})</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPostFix(selectedVehicle, prob)}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl text-xs font-medium text-[#F97316] hover:bg-[#F97316]/10 whitespace-nowrap transition-colors cursor-pointer"
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          <span>Post a Fix</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : null}
        </section>

        {selectedVehicle && onOpenGuide && guides.length > 0 && (() => {
          const vehicleRecs = getRelatedGuidesForContext({
            guides,
            vehicles,
            problems,
            targetVehicle: selectedVehicle,
            limit: 6,
          });
          if (vehicleRecs.length === 0) return null;
          return (
            <RelatedFixesSection
              heading="More Repairs for Your Vehicle"
              subtitle={`Recommended guides matched to ${formatVehicleTitle(selectedVehicle)} and related platforms.`}
              matches={vehicleRecs}
              onOpenGuide={onOpenGuide}
              isAdmin={isAdmin}
              onEditGuide={isAdmin ? onEditGuide : undefined}
              placement="vehicle_profile"
            />
          );
        })()}
      </div>
      )}

      {/* Add Missing Problem Modal */}
      {showAddProblem && selectedVehicle && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add missing problem"
        >
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#131720] border border-white/10 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-white">Add Missing Problem</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {selectedVehicle.year} {selectedVehicle.make} {selectedVehicle.model}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddProblem(false)}
                aria-label="Close modal"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {probError && (
              <p className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
                {probError}
              </p>
            )}

            <form onSubmit={handleAddProblemSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">System Category</span>
                  <select
                    value={newProbCategory}
                    onChange={(e) => setNewProbCategory(e.target.value as ProblemCategory)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  >
                    {PROBLEM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Severity</span>
                  <select
                    value={newProbSeverity}
                    onChange={(e) => setNewProbSeverity(e.target.value as ProblemSeverity)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  >
                    {PROBLEM_SEVERITIES.map((sev) => (
                      <option key={sev} value={sev}>
                        {sev}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Problem Title</span>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={140}
                  value={newProbTitle}
                  onChange={(e) => setNewProbTitle(e.target.value)}
                  placeholder="e.g. Failing Purge Valve Causing Hard Start After Refueling"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Common Symptoms</span>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={newProbSymptoms}
                  onChange={(e) => setNewProbSymptoms(e.target.value)}
                  placeholder="Describe noises, warning lights, or when it occurs..."
                  className="w-full p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  Check-Engine / OBD-II Codes (optional, comma separated)
                </span>
                <input
                  type="text"
                  value={newProbCodes}
                  onChange={(e) => setNewProbCodes(e.target.value)}
                  placeholder="e.g. P0456, P0442"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 font-mono text-sm text-white placeholder:text-slate-500"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-300 block">
                  Symptom Tags (optional)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SYMPTOM_TAGS.map((tag) => {
                    const checked = newProbSymptomTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setNewProbSymptomTags((prev) =>
                            checked ? prev.filter((t) => t !== tag) : [...prev, tag],
                          )
                        }
                        className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium transition-colors ${
                          checked
                            ? 'bg-blue-600 text-white'
                            : 'bg-[#0B0D10] text-slate-300 border border-white/10 hover:text-white'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddProblem(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1D2432] text-slate-200 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={probBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-sm font-semibold disabled:opacity-50"
                >
                  {probBusy ? 'Saving...' : 'Save Problem'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Missing Vehicle Modal */}
      {showAddVehicle && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add vehicle to catalog"
        >
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-[#131720] border border-white/10 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-white">Add Vehicle to Catalog</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Add a new car (automatically linked to a catalog problem) or save an already-listed car to your garage.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddVehicle(false);
                  setVehError(null);
                  setVehDuplicateMatch(null);
                }}
                aria-label="Close modal"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {vehError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200 space-y-2">
                <p>{vehError}</p>
                {vehDuplicateMatch && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={savingGarageId === vehDuplicateMatch.id || garageCars.some((g) => g.vehicleId === vehDuplicateMatch.id)}
                      onClick={async () => {
                        setSavingGarageId(vehDuplicateMatch.id);
                        try {
                          await onSaveToGarage(vehDuplicateMatch);
                          onSelectVehicle(vehDuplicateMatch.id);
                          setShowAddVehicle(false);
                        } finally {
                          setSavingGarageId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold disabled:opacity-60 cursor-pointer"
                    >
                      {garageCars.some((g) => g.vehicleId === vehDuplicateMatch.id) ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Already in My Garage
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3.5 h-3.5" />
                          Add to My Garage
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectVehicle(vehDuplicateMatch.id);
                        setShowAddVehicle(false);
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-white font-semibold cursor-pointer"
                    >
                      Open Vehicle
                    </button>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleAddVehicleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Year</span>
                  <input
                    type="number"
                    required
                    min={1950}
                    max={2030}
                    value={vehYear}
                    onChange={(e) => setVehYear(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Body Style</span>
                  <select
                    value={vehBody}
                    onChange={(e) => setVehBody(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Make</span>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={vehMake}
                    onChange={(e) => setVehMake(e.target.value)}
                    placeholder="e.g. Mazda"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Model</span>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={vehModel}
                    onChange={(e) => setVehModel(e.target.value)}
                    placeholder="e.g. CX-5"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Engine</span>
                  <input
                    type="text"
                    maxLength={80}
                    value={vehEngine}
                    onChange={(e) => setVehEngine(e.target.value)}
                    placeholder="e.g. 2.5L Skyactiv-G"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Trim (optional)</span>
                  <input
                    type="text"
                    maxLength={60}
                    value={vehTrim}
                    onChange={(e) => setVehTrim(e.target.value)}
                    placeholder="e.g. Touring AWD"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  />
                </label>
              </div>

              {/* Live Duplicate Detection Banner */}
              {liveVehicleMatches.sameModelMatches.length > 0 && (
                <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30 space-y-2.5">
                  <div className="text-xs font-semibold text-blue-200">
                    {liveVehicleMatches.exactMatch
                      ? 'This vehicle is already posted in the catalog:'
                      : 'Matching vehicle(s) already listed in the catalog:'}
                  </div>
                  <div className="space-y-2">
                    {liveVehicleMatches.sameModelMatches.map((match) => {
                      const inGarage = garageCars.some((g) => g.vehicleId === match.id);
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
                              {problems.filter((p) => p.vehicleId === match.id).length} problems · {match.guideCount} fixes
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={inGarage || savingGarageId === match.id}
                              onClick={async () => {
                                setSavingGarageId(match.id);
                                try {
                                  await onSaveToGarage(match);
                                  onSelectVehicle(match.id);
                                  setShowAddVehicle(false);
                                } finally {
                                  setSavingGarageId(null);
                                }
                              }}
                              className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                inGarage
                                  ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-200'
                                  : 'bg-blue-600 hover:bg-blue-500 text-white'
                              }`}
                            >
                              {inGarage ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  In My Garage
                                </>
                              ) : (
                                <>
                                  <Bookmark className="w-3.5 h-3.5" />
                                  Add to My Garage
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectVehicle(match.id);
                                setShowAddVehicle(false);
                              }}
                              className="min-h-[34px] px-2.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-slate-200 cursor-pointer"
                            >
                              Open
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Also save to garage + optional first problem */}
              <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2.5">
                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vehAlsoGarage}
                    onChange={(e) => setVehAlsoGarage(e.target.checked)}
                    className="rounded border-white/20 bg-[#131720]"
                  />
                  <span>Also save this vehicle to My Garage</span>
                </label>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    {vehCustomProblem
                      ? 'Customize the first catalog problem:'
                      : 'Links "General Maintenance & Repair" automatically.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setVehCustomProblem((v) => !v)}
                    className="text-[11px] font-medium text-blue-300 hover:text-blue-200 whitespace-nowrap cursor-pointer"
                  >
                    {vehCustomProblem ? 'Use Default Problem' : '+ Specify First Problem'}
                  </button>
                </div>

                {vehCustomProblem && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <select
                      value={vehProbCategory}
                      onChange={(e) => setVehProbCategory(e.target.value as ProblemCategory)}
                      className="min-h-[38px] px-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                    >
                      {PROBLEM_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      maxLength={140}
                      value={vehProbTitle}
                      onChange={(e) => setVehProbTitle(e.target.value)}
                      placeholder="First problem title..."
                      className="sm:col-span-2 min-h-[38px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={vehProbCodes}
                      onChange={(e) => setVehProbCodes(e.target.value.toUpperCase())}
                      placeholder="OBD-II code(s) optional (e.g. P0300)"
                      className="sm:col-span-3 min-h-[38px] px-3 rounded-lg bg-[#131720] border border-white/10 font-mono text-xs text-white"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddVehicle(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1D2432] text-slate-200 text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={vehBusy || Boolean(liveVehicleMatches.exactMatch)}
                  onClick={() => submitNewVehicle(true)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <Wrench className="w-4 h-4" />
                  {vehBusy ? 'Saving...' : 'Add & Post Fix'}
                </button>
                <button
                  type="submit"
                  disabled={vehBusy || Boolean(liveVehicleMatches.exactMatch)}
                  className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {vehBusy ? 'Adding...' : 'Add Vehicle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

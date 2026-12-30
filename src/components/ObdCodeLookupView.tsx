import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Car,
  CheckCircle2,
  Cpu,
  HelpCircle,
  Plus,
  Search,
  ShieldAlert,
  Stethoscope,
  Wrench,
  X,
} from 'lucide-react';
import { AUTOMOTIVE_TIPS_LIBRARY } from '../data/automotiveTipsLibrary';
import { DIAGNOSTIC_TOPICS } from '../data/diagnosticsKnowledge';
import { getBundledObdGuide } from '../data/obdCodeGuides';
import { DuplicateVehicleError } from '../services/firestoreService';
import {
  getLiveObdOverrides,
  subscribeOverrideUpdates,
} from '../services/liveOverridesService';
import type { ObdOverrideDoc } from '../types/adminControls';
import {
  OBD_CODE_DICTIONARY,
  type Problem,
  PROBLEM_CATEGORIES,
  PROBLEM_SEVERITIES,
  type ProblemCategory,
  type ProblemSeverity,
  type RepairGuide,
  SYMPTOM_TAGS,
  type SymptomTag,
  type Vehicle,
} from '../types/repair';
import {
  getRelatedGuidesForObdCode,
  getRelatedObdCodes,
} from '../utils/relatedGuides';
import { buildObdCodePath } from '../utils/seoRouting';
import { RelatedFixesSection, type DiagnosticFlowStep } from './RelatedFixesSection';

type CodeSystemFilter = 'All' | 'P' | 'B' | 'C' | 'U';

interface ObdCodeLookupViewProps {
  vehicles: Vehicle[];
  problems: Problem[];
  selectedVehicle: Vehicle | null;
  onSelectVehicle: (vehicleId: string) => void;
  onSelectProblem: (problem: Problem) => void;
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
  onAddVehicle?: (input: {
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
  }) => Promise<Vehicle>;
  onOpenPostFix: (vehicle?: Vehicle, problem?: Problem) => void;
  onNavigateNeedsHelp: () => void;
  onRequireAuth: () => void;
  isSignedIn: boolean;
  initialCodeQuery?: string | null;
  onSelectCode?: (code: string | null) => void;
  guides?: RepairGuide[];
  onOpenGuide?: (guide: RepairGuide) => void;
  isAdmin?: boolean;
  onEditGuide?: (guide: RepairGuide) => void;
}

const SYSTEM_FILTERS: Array<{ id: CodeSystemFilter; label: string }> = [
  { id: 'All', label: 'All Systems' },
  { id: 'P', label: 'Powertrain (P)' },
  { id: 'B', label: 'Body (B)' },
  { id: 'C', label: 'Chassis (C)' },
  { id: 'U', label: 'Network (U)' },
];

const QUICK_SAMPLE_CODES = [
  'P0524',
  'P0520',
  'P0300',
  'P0301',
  'P0299',
  'P0171',
  'P2187',
  'P0420',
  'P0456',
  'P0556',
  'P0016',
] as const;

const TOPIC_BY_ID = new Map(DIAGNOSTIC_TOPICS.map((t) => [t.id, t]));
const TIP_BY_SLUG = new Map(
  AUTOMOTIVE_TIPS_LIBRARY.filter((a) => Boolean(a.slug)).map((a) => [a.slug!, a]),
);

function getSystemLabel(code: string): string {
  const prefix = code.charAt(0).toUpperCase();
  if (prefix === 'P') return 'Powertrain (Engine / Transmission / Emissions)';
  if (prefix === 'B') return 'Body (Airbag / SRS / Cabin Electronics)';
  if (prefix === 'C') return 'Chassis (ABS / Brakes / Suspension)';
  if (prefix === 'U') return 'Network & Vehicle Communication';
  return 'OBD-II Diagnostic Trouble Code';
}

export function ObdCodeLookupView({
  vehicles,
  problems,
  selectedVehicle,
  onSelectVehicle,
  onSelectProblem,
  onAddProblem,
  onAddVehicle,
  onOpenPostFix,
  onNavigateNeedsHelp,
  onRequireAuth,
  isSignedIn,
  initialCodeQuery = null,
  onSelectCode,
  guides = [],
  onOpenGuide,
  isAdmin = false,
  onEditGuide,
}: ObdCodeLookupViewProps) {
  const [codeQuery, setCodeQuery] = useState(initialCodeQuery || '');
  const [systemFilter, setSystemFilter] = useState<CodeSystemFilter>('All');
  const [vehicleFilterId, setVehicleFilterId] = useState<string>('all');
  const [obdOverrides, setObdOverrides] = useState<ObdOverrideDoc[]>([]);

  useEffect(() => {
    setCodeQuery(initialCodeQuery || '');
  }, [initialCodeQuery]);

  useEffect(() => {
    let active = true;
    const loadOverrides = (force = false) => {
      void getLiveObdOverrides(force).then((rows) => {
        if (active) setObdOverrides(rows);
      });
    };
    loadOverrides(false);
    const unsub = subscribeOverrideUpdates('obd_overrides', () => loadOverrides(true));
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const overrideByCode = useMemo(() => {
    const map = new Map<string, ObdOverrideDoc>();
    for (const ov of obdOverrides) {
      if (ov.code) map.set(ov.code.toUpperCase(), ov);
    }
    return map;
  }, [obdOverrides]);

  const mergedDict = useMemo(() => {
    const dict: Record<string, string> = { ...OBD_CODE_DICTIONARY };
    for (const ov of obdOverrides) {
      if (ov.code && ov.title) {
        dict[ov.code.toUpperCase()] = ov.title;
      }
    }
    return dict;
  }, [obdOverrides]);

  // Optional modal to log an uncatalogued code onto the active vehicle
  const [showLogModal, setShowLogModal] = useState(false);
  const [logVehicleId, setLogVehicleId] = useState<string>(
    selectedVehicle?.id || vehicles[0]?.id || '',
  );
  const [logCategory, setLogCategory] = useState<ProblemCategory>('Engine');
  const [logSeverity, setLogSeverity] = useState<ProblemSeverity>('Medium');
  const [logTitle, setLogTitle] = useState('');
  const [logSymptoms, setLogSymptoms] = useState('');
  const [logCodes, setLogCodes] = useState('');
  const [logSymptomTags, setLogSymptomTags] = useState<SymptomTag[]>(['Warning Light']);
  const [logBusy, setLogBusy] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);
  const [showAddNewCar, setShowAddNewCar] = useState(false);
  const [newCarYear, setNewCarYear] = useState('2020');
  const [newCarBody, setNewCarBody] = useState('Sedan');
  const [newCarMake, setNewCarMake] = useState('');
  const [newCarModel, setNewCarModel] = useState('');
  const [newCarEngine, setNewCarEngine] = useState('');
  const [newCarTrim, setNewCarTrim] = useState('');
  const [newCarSaveGarage, setNewCarSaveGarage] = useState(true);
  const [newCarBusy, setNewCarBusy] = useState(false);
  const [newCarError, setNewCarError] = useState<string | null>(null);
  const [newCarDuplicate, setNewCarDuplicate] = useState<Vehicle | null>(null);
  const [newCarSuccess, setNewCarSuccess] = useState<string | null>(null);

  const normalizedQuery = codeQuery.trim().toUpperCase();
  const activeDtcToken = useMemo(() => {
    const cleaned = normalizedQuery.replace(/[^A-Z0-9]/g, '');
    if (/^[PBCU][0-9A-F]{3,4}$/.test(cleaned)) {
      return cleaned;
    }
    const tokenMatch = normalizedQuery.match(/\b([PBCU][0-9A-F]{4})\b/);
    return tokenMatch ? tokenMatch[1] : '';
  }, [normalizedQuery]);

  // Build unified index of dictionary codes + any extra DTC codes reported by community problems
  const codeDirectory = useMemo(() => {
    const map = new Map<
      string,
      {
        code: string;
        description: string;
        problems: Problem[];
      }
    >();

    for (const [code, description] of Object.entries(mergedDict)) {
      map.set(code.toUpperCase(), {
        code: code.toUpperCase(),
        description,
        problems: [],
      });
    }

    for (const prob of problems) {
      if (vehicleFilterId !== 'all' && prob.vehicleId !== vehicleFilterId) continue;
      for (const rawCode of prob.dtcCodes) {
        const upper = rawCode.trim().toUpperCase();
        if (!upper) continue;
        const existing = map.get(upper);
        if (existing) {
          existing.problems.push(prob);
        } else {
          map.set(upper, {
            code: upper,
            description: prob.title,
            problems: [prob],
          });
        }
      }
    }

    const q = codeQuery.trim().toLowerCase();
    return Array.from(map.values())
      .filter((entry) => {
        if (systemFilter !== 'All' && !entry.code.startsWith(systemFilter)) {
          return false;
        }
        if (vehicleFilterId !== 'all' && entry.problems.length === 0) {
          return false;
        }
        if (!q) return true;
        return (
          entry.code.toLowerCase().includes(q) ||
          entry.description.toLowerCase().includes(q) ||
          entry.problems.some((p) => p.title.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (b.problems.length !== a.problems.length) {
          return b.problems.length - a.problems.length;
        }
        return a.code.localeCompare(b.code);
      });
  }, [mergedDict, problems, vehicleFilterId, systemFilter, codeQuery]);

  const matchedProblemsForActiveCode = useMemo(() => {
    if (!activeDtcToken) return [];
    return problems
      .filter((p) => {
        if (vehicleFilterId !== 'all' && p.vehicleId !== vehicleFilterId) return false;
        return p.dtcCodes.some((c) => c.toUpperCase().includes(activeDtcToken));
      })
      .sort((a, b) => {
        const aSelected = selectedVehicle && a.vehicleId === selectedVehicle.id ? 0 : 1;
        const bSelected = selectedVehicle && b.vehicleId === selectedVehicle.id ? 0 : 1;
        return aSelected - bSelected;
      });
  }, [activeDtcToken, problems, vehicleFilterId, selectedVehicle]);

  const totalMappedIssues = useMemo(
    () => problems.filter((p) => p.dtcCodes.length > 0).length,
    [problems],
  );

  const anchorVehicleForSuggestions = useMemo(() => {
    if (vehicleFilterId !== 'all') {
      return vehicles.find((v) => v.id === vehicleFilterId) || null;
    }
    return selectedVehicle;
  }, [vehicleFilterId, vehicles, selectedVehicle]);

  const relatedMatches = useMemo(
    () =>
      getRelatedGuidesForObdCode(
        activeDtcToken || null,
        matchedProblemsForActiveCode,
        guides,
        vehicles,
        problems,
        anchorVehicleForSuggestions,
        3,
      ),
    [
      activeDtcToken,
      matchedProblemsForActiveCode,
      guides,
      vehicles,
      problems,
      anchorVehicleForSuggestions,
    ],
  );

  const relatedObdCodes = useMemo(() => {
    if (!activeDtcToken) return [];
    return getRelatedObdCodes(activeDtcToken, matchedProblemsForActiveCode, problems, 4);
  }, [activeDtcToken, matchedProblemsForActiveCode, problems]);

  const diagnosticSteps = useMemo<DiagnosticFlowStep[]>(() => {
    const firstMatchedProblem = matchedProblemsForActiveCode[0] || null;
    const firstMatchedVehicle = firstMatchedProblem
      ? vehicles.find((v) => v.id === firstMatchedProblem.vehicleId) || null
      : anchorVehicleForSuggestions;

    const codeLabel = activeDtcToken || 'your trouble code';
    const vehShort = firstMatchedVehicle
      ? `${firstMatchedVehicle.year} ${firstMatchedVehicle.make} ${firstMatchedVehicle.model}`
      : 'your vehicle';

    return [
      {
        number: '01',
        title: activeDtcToken ? `Verify ${activeDtcToken} meaning` : 'Decode your scanner code',
        description: activeDtcToken
          ? 'Confirm whether companion codes are stored—often a single vacuum leak or sensor triggers multiple faults together.'
          : 'Enter the exact P, B, C, or U trouble code above to match it against known vehicle issues and fixes.',
        actionLabel:
          !activeDtcToken && relatedObdCodes.length === 0
            ? 'Check P0300'
            : relatedObdCodes[0]
              ? `Check ${relatedObdCodes[0].code}`
              : undefined,
        href:
          !activeDtcToken && relatedObdCodes.length === 0
            ? buildObdCodePath('P0300')
            : relatedObdCodes[0]
              ? buildObdCodePath(relatedObdCodes[0].code)
              : undefined,
        onClick: () => {
          const next = !activeDtcToken ? 'P0300' : relatedObdCodes[0]?.code;
          if (!next) return;
          setCodeQuery(next);
          onSelectCode?.(next);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      },
      {
        number: '02',
        title: `Inspect ${vehShort} guides`,
        description:
          relatedMatches.length > 0
            ? 'Start with direct code matches first, then review common failures on the same engine or chassis.'
            : `No direct guide yet—log ${codeLabel} on your vehicle so mechanics can post a step-by-step fix.`,
        actionLabel: firstMatchedProblem
          ? 'Open matched issue'
          : activeDtcToken
            ? `Log ${activeDtcToken}`
            : undefined,
        onClick: firstMatchedProblem
          ? () => {
              if (firstMatchedVehicle) onSelectVehicle(firstMatchedVehicle.id);
              onSelectProblem(firstMatchedProblem);
            }
          : activeDtcToken
            ? () => openLogCodeModal(activeDtcToken)
            : undefined,
      },
      {
        number: '03',
        title: 'Get a second opinion',
        description:
          'Share freeze-frame data or live symptoms in Needs Help to narrow down the root cause before ordering parts.',
        actionLabel: 'Ask in Needs Help',
        onClick: onNavigateNeedsHelp,
      },
    ];
  }, [
    activeDtcToken,
    matchedProblemsForActiveCode,
    vehicles,
    anchorVehicleForSuggestions,
    relatedObdCodes,
    relatedMatches.length,
    onSelectCode,
    onSelectVehicle,
    onSelectProblem,
    onNavigateNeedsHelp,
  ]);

  function resetNewCarForm() {
    setNewCarYear('2020');
    setNewCarBody('Sedan');
    setNewCarMake('');
    setNewCarModel('');
    setNewCarEngine('');
    setNewCarTrim('');
    setNewCarSaveGarage(true);
    setNewCarError(null);
    setNewCarDuplicate(null);
    setNewCarSuccess(null);
  }

  function validateNewCarFields(): {
    year: number;
    make: string;
    model: string;
    engine: string;
    trim: string;
    bodyStyle: string;
  } | null {
    const yearNum = Number(newCarYear);
    if (!Number.isFinite(yearNum) || yearNum < 1950 || yearNum > 2030) {
      setNewCarError('Please enter a valid year between 1950 and 2030.');
      return null;
    }
    const cleanMake = newCarMake.trim();
    const cleanModel = newCarModel.trim();
    if (!cleanMake || !cleanModel) {
      setNewCarError('Make and Model are required to add a new car.');
      return null;
    }
    return {
      year: Math.round(yearNum),
      make: cleanMake,
      model: cleanModel,
      engine: newCarEngine.trim(),
      trim: newCarTrim.trim(),
      bodyStyle: newCarBody,
    };
  }

  function openLogCodeModal(prefillCode: string) {
    if (!isSignedIn) {
      onRequireAuth();
      return;
    }
    const targetVeh =
      (vehicleFilterId !== 'all' && vehicles.find((v) => v.id === vehicleFilterId)) ||
      selectedVehicle ||
      vehicles[0] ||
      null;
    if (targetVeh) {
      setLogVehicleId(targetVeh.id);
    } else {
      setLogVehicleId('');
    }
    const clean = prefillCode.trim().toUpperCase();
    setLogCodes(clean);
    setLogTitle(
      mergedDict[clean]
        ? `${mergedDict[clean]} (${clean})`
        : '',
    );
    setLogSymptoms('');
    setLogSymptomTags(['Warning Light']);
    setLogError(null);
    resetNewCarForm();
    setShowAddNewCar(Boolean(onAddVehicle && vehicles.length === 0));
    setShowLogModal(true);
  }

  async function handleAddNewCarOnly() {
    if (!onAddVehicle) return;
    setNewCarError(null);
    setNewCarDuplicate(null);
    setNewCarSuccess(null);
    const parsed = validateNewCarFields();
    if (!parsed) return;

    setNewCarBusy(true);
    try {
      const created = await onAddVehicle({
        ...parsed,
        alsoSaveToGarage: newCarSaveGarage,
      });
      setLogVehicleId(created.id);
      onSelectVehicle(created.id);
      setShowAddNewCar(false);
      setNewCarMake('');
      setNewCarModel('');
      setNewCarEngine('');
      setNewCarTrim('');
      setNewCarDuplicate(null);
      setNewCarError(null);
      setNewCarSuccess(
        `Added ${created.year} ${created.make} ${created.model}${created.engine ? ` (${created.engine})` : ''} and selected it.`,
      );
    } catch (err) {
      if (err instanceof DuplicateVehicleError) {
        setNewCarDuplicate(err.existingVehicle);
        setNewCarError(
          `${err.existingVehicle.year} ${err.existingVehicle.make} ${err.existingVehicle.model} is already in the catalog.`,
        );
      } else {
        setNewCarError(err instanceof Error ? err.message : 'Failed to add new car.');
      }
    } finally {
      setNewCarBusy(false);
    }
  }

  async function handleLogSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLogError(null);
    setNewCarError(null);
    setNewCarDuplicate(null);

    const codes = logCodes
      .split(/[\s,]+/)
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);

    if (showAddNewCar && onAddVehicle) {
      const parsed = validateNewCarFields();
      if (!parsed) return;
      setLogBusy(true);
      try {
        const created = await onAddVehicle({
          ...parsed,
          alsoSaveToGarage: newCarSaveGarage,
          initialProblem: {
            category: logCategory,
            title: logTitle,
            symptoms: logSymptoms,
            symptomTags: logSymptomTags,
            dtcCodes: codes,
            severity: logSeverity,
          },
        });
        setLogVehicleId(created.id);
        onSelectVehicle(created.id);
        resetNewCarForm();
        setShowAddNewCar(false);
        setShowLogModal(false);
      } catch (err) {
        if (err instanceof DuplicateVehicleError) {
          setNewCarDuplicate(err.existingVehicle);
          setNewCarError(
            `${err.existingVehicle.year} ${err.existingVehicle.make} ${err.existingVehicle.model} is already in the catalog. Click below to select it.`,
          );
        } else {
          setNewCarError(err instanceof Error ? err.message : 'Failed to add new car.');
        }
      } finally {
        setLogBusy(false);
      }
      return;
    }

    const targetVeh = vehicles.find((v) => v.id === logVehicleId);
    if (!targetVeh) {
      setLogError(
        onAddVehicle
          ? 'Please choose a vehicle or click "+ Add new car".'
          : 'Please choose a vehicle.',
      );
      return;
    }
    setLogBusy(true);
    try {
      await onAddProblem(targetVeh, {
        category: logCategory,
        title: logTitle,
        symptoms: logSymptoms,
        symptomTags: logSymptomTags,
        dtcCodes: codes,
        severity: logSeverity,
      });
      setShowLogModal(false);
    } catch (err) {
      setLogError(err instanceof Error ? err.message : 'Failed to log code issue.');
    } finally {
      setLogBusy(false);
    }
  }

  return (
    <div className="space-y-8 pb-12">
      {/* OBD-II Diagnostic Lookup Header */}
      {!activeDtcToken && (
      <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#F97316]">
              <Cpu className="w-4 h-4 shrink-0" />
              <span>OBD-II Diagnostic Trouble Code Lookup</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white">
              Decode check engine lights &amp; jump straight to fixes
            </h1>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              Enter a trouble code like <span className="font-mono text-slate-200">P0524</span> or{' '}
              <span className="font-mono text-slate-200">P0300</span>, or search by keyword to inspect definitions, real symptoms, and step-by-step checks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-400 tabular-nums shrink-0">
            <span>{Object.keys(mergedDict).length} complete code guides</span>
            <span aria-hidden="true">·</span>
            <span>{totalMappedIssues} catalog issues mapped</span>
          </div>
        </div>

        {/* Search Input + Vehicle Filter */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="relative md:col-span-7 flex gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search OBD-II trouble code or symptom keyword"
                value={codeQuery}
                onChange={(e) => setCodeQuery(e.target.value)}
                placeholder="Enter OBD-II code or keyword (e.g. P0556, misfire)..."
                className="w-full min-h-[50px] pl-11 sm:pl-12 pr-4 rounded-xl bg-[#0B0D10] border border-white/15 font-mono sm:font-sans text-sm sm:text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F97316]"
              />
            </div>
            {codeQuery && (
              <button
                type="button"
                onClick={() => {
                  setCodeQuery('');
                  onSelectCode?.(null);
                }}
                className="min-h-[50px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="md:col-span-5">
            <select
              aria-label="Filter OBD-II results by vehicle"
              value={vehicleFilterId}
              onChange={(e) => setVehicleFilterId(e.target.value)}
              className="w-full min-h-[50px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="all">All Catalog Vehicles ({vehicles.length})</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.year} {v.make} {v.model} ({v.engine})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* System Filter Tabs + Quick Code Shortcuts */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {SYSTEM_FILTERS.map((sys) => {
              const active = systemFilter === sys.id;
              return (
                <button
                  key={sys.id}
                  type="button"
                  onClick={() => setSystemFilter(sys.id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F97316] text-slate-950 font-semibold'
                      : 'bg-[#0B0D10] text-slate-300 hover:text-white border border-white/10'
                  }`}
                >
                  {sys.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400 mr-1">Common:</span>
            {QUICK_SAMPLE_CODES.map((code) => (
              <a
                key={code}
                href={`/obd-codes/${code}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  const next = codeQuery.trim().toUpperCase() === code ? '' : code;
                  setCodeQuery(next);
                  onSelectCode?.(next || null);
                }}
                className={`min-h-[34px] px-2.5 rounded-lg inline-flex items-center font-mono font-medium transition-colors cursor-pointer ${
                  activeDtcToken === code
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'bg-[#0B0D10] border border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {code}
              </a>
            ))}
          </div>
        </div>
      </section>
      )}

      {/* Active Code Dedicated Reference Page (shown whenever a specific code like P0524 is opened) */}
      {activeDtcToken && (
        <article className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-400">
              <a
                href="/obd-codes"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  setCodeQuery('');
                  onSelectCode?.(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All OBD-II Codes</span>
              </a>
              <span aria-hidden="true">/</span>
              <span className="font-mono text-[#F97316] font-semibold">{activeDtcToken}</span>
            </nav>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Look up another OBD-II trouble code"
                value={codeQuery}
                onChange={(e) => setCodeQuery(e.target.value)}
                placeholder="Jump to code (e.g. P0520)..."
                className="w-full min-h-[38px] pl-9 pr-3 rounded-xl bg-[#0B0D10] border border-white/15 font-mono text-xs text-white placeholder:text-slate-500 placeholder:font-sans focus:outline-none focus:border-[#F97316]"
              />
            </div>
          </div>

          {(() => {
            const ov = overrideByCode.get(activeDtcToken);
            const bundled = getBundledObdGuide(activeDtcToken);
            const titleText = ov?.title || bundled?.title || mergedDict[activeDtcToken] || 'Extended / Manufacturer-Specific Trouble Code';
            const systemText = ov?.system || bundled?.system || getSystemLabel(activeDtcToken);
            const severityText = ov?.severity || bundled?.severity || 'Medium';
            const summaryText = ov?.summary || bundled?.summary || '';
            const causesList = ov?.causes?.length ? ov.causes : bundled?.causes || [];
            const nextStepsList = ov?.nextSteps?.length ? ov.nextSteps : bundled?.nextSteps || [];
            const symptomsList = bundled?.symptoms || [];
            const toolsList = bundled?.tools || [];
            const canDriveText = bundled?.canDrive || '';
            const safetyNote = bundled?.safetyNote || '';
            const faqsList = bundled?.faqs || [];
            const relatedTopicItems = (bundled?.relatedTopics || [])
              .map((id) => TOPIC_BY_ID.get(id))
              .filter((t): t is NonNullable<typeof t> => Boolean(t));
            const relatedTipItems = (bundled?.relatedTips || [])
              .map((slug) => TIP_BY_SLUG.get(slug))
              .filter((a): a is NonNullable<typeof a> => Boolean(a));
            const relatedCodeLinks = (bundled?.relatedCodes || []).filter((c) => c !== activeDtcToken);

            const sevColor =
              severityText === 'Safety Critical'
                ? 'text-rose-300 bg-rose-500/15 border-rose-500/35'
                : severityText === 'High'
                  ? 'text-amber-300 bg-amber-500/15 border-amber-500/35'
                  : severityText === 'Low'
                    ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/35'
                    : 'text-blue-300 bg-blue-500/15 border-blue-500/35';

            return (
              <>
                <header className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-white/10">
                  <div className="space-y-2 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-2xl sm:text-4xl font-bold text-[#F97316]">
                        {activeDtcToken}
                      </span>
                      <span className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${sevColor}`}>
                        {severityText}
                      </span>
                      <span className="text-xs text-slate-400">{systemText}</span>
                    </div>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-white tracking-tight">
                      {activeDtcToken}: {titleText}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-400">
                      {matchedProblemsForActiveCode.length > 0
                        ? `${matchedProblemsForActiveCode.length} vehicle ${matchedProblemsForActiveCode.length === 1 ? 'issue' : 'issues'} matched in the catalog.`
                        : 'No vehicle issue is logged for this exact code yet.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openLogCodeModal(activeDtcToken)}
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Log {activeDtcToken} on a Vehicle
                    </button>
                    <button
                      type="button"
                      onClick={onNavigateNeedsHelp}
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-slate-200 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <HelpCircle className="w-4 h-4 text-[#F97316]" />
                      Ask in Needs Help
                    </button>
                  </div>
                </header>

                {canDriveText && (
                  <div
                    className={`rounded-xl border p-4 flex items-start gap-3 ${
                      severityText === 'Safety Critical'
                        ? 'bg-rose-500/10 border-rose-500/35 text-rose-100'
                        : severityText === 'High'
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-100'
                          : 'bg-blue-500/10 border-blue-500/25 text-blue-100'
                    }`}
                  >
                    <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <h2 className="text-xs font-bold uppercase tracking-wide">
                        Can I keep driving with {activeDtcToken}?
                      </h2>
                      <p className="text-sm leading-relaxed">{canDriveText}</p>
                    </div>
                  </div>
                )}

                {summaryText && (
                  <section className="space-y-2">
                    <h2 className="text-base sm:text-lg font-semibold text-white">
                      What {activeDtcToken} actually means
                    </h2>
                    <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-4xl">
                      {summaryText}
                    </p>
                  </section>
                )}

                {(symptomsList.length > 0 || causesList.length > 0) && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {symptomsList.length > 0 && (
                      <section className="rounded-xl bg-[#0B0D10] border border-white/10 p-4 sm:p-5 space-y-2.5">
                        <h2 className="text-sm font-semibold text-white">Symptoms to look for</h2>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-slate-300">
                          {symptomsList.map((s) => (
                            <li key={s} className="flex items-start gap-2">
                              <span className="text-[#F97316] mt-0.5">•</span>
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {causesList.length > 0 && (
                      <section className="rounded-xl bg-[#0B0D10] border border-white/10 p-4 sm:p-5 space-y-2.5">
                        <h2 className="text-sm font-semibold text-white">Most likely causes</h2>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-slate-300">
                          {causesList.map((c) => (
                            <li key={c} className="flex items-start gap-2">
                              <span className="text-[#F97316] mt-0.5">•</span>
                              <span>{c}</span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                  </div>
                )}

                {nextStepsList.length > 0 && (
                  <section className="rounded-xl bg-[#0B0D10] border border-white/10 p-4 sm:p-5 space-y-3">
                    <h2 className="text-sm sm:text-base font-semibold text-white">
                      How to check it before buying parts
                    </h2>
                    <ol className="space-y-2.5 text-xs sm:text-sm text-slate-200">
                      {nextStepsList.map((step, idx) => (
                        <li key={step} className="flex items-start gap-3">
                          <span className="font-mono text-xs text-blue-400 tabular-nums shrink-0 pt-0.5 font-semibold">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="leading-relaxed">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </section>
                )}

                {(toolsList.length > 0 || safetyNote) && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {toolsList.length > 0 && (
                      <section className="rounded-xl bg-[#0B0D10] border border-white/10 p-4 space-y-2">
                        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
                          <Wrench className="w-3.5 h-3.5 text-[#F97316]" />
                          Tools you&apos;ll want handy
                        </h2>
                        <ul className="space-y-1 text-xs sm:text-sm text-slate-300">
                          {toolsList.map((tool) => (
                            <li key={tool} className="flex items-start gap-2">
                              <span className="text-slate-500">–</span>
                              <span>{tool}</span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {safetyNote && (
                      <section className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 space-y-1.5">
                        <h2 className="text-xs font-bold uppercase tracking-wide text-amber-300 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Heads up / safety
                        </h2>
                        <p className="text-xs sm:text-sm text-amber-100 leading-relaxed">
                          {safetyNote}
                        </p>
                      </section>
                    )}
                  </div>
                )}

                {(relatedTopicItems.length > 0 || relatedTipItems.length > 0 || relatedCodeLinks.length > 0) && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2 border-t border-white/10">
                    {relatedCodeLinks.length > 0 && (
                      <div className="space-y-2">
                        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-400">
                          Related Trouble Codes
                        </h2>
                        <div className="space-y-1.5">
                          {relatedCodeLinks.map((rc) => (
                            <a
                              key={rc}
                              href={buildObdCodePath(rc)}
                              onClick={(e) => {
                                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                                e.preventDefault();
                                setCodeQuery(rc);
                                onSelectCode?.(rc);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0B0D10] hover:bg-white/[0.04] border border-white/10 text-xs transition-colors"
                            >
                              <span className="font-mono font-bold text-[#F97316] shrink-0">{rc}</span>
                              <span className="text-slate-300 truncate">{mergedDict[rc] || ''}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {relatedTopicItems.length > 0 && (
                      <div className="space-y-2">
                        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-400 flex items-center gap-1.5">
                          <Stethoscope className="w-3.5 h-3.5 text-blue-400" />
                          Diagnostic Guides
                        </h2>
                        <div className="space-y-1.5">
                          {relatedTopicItems.map((topic) => (
                            <a
                              key={topic.id}
                              href={`/diagnostics/${topic.id}`}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0B0D10] hover:bg-white/[0.04] border border-white/10 text-xs text-slate-200 hover:text-white transition-colors"
                            >
                              <span className="truncate">{topic.title}</span>
                              <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {relatedTipItems.length > 0 && (
                      <div className="space-y-2">
                        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-400 flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                          Helpful Reading
                        </h2>
                        <div className="space-y-1.5">
                          {relatedTipItems.map((tip) => (
                            <a
                              key={tip.slug}
                              href={`/tips/${tip.slug}`}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0B0D10] hover:bg-white/[0.04] border border-white/10 text-xs text-slate-200 hover:text-white transition-colors"
                            >
                              <span className="truncate">{tip.title}</span>
                              <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {faqsList.length > 0 && (
                  <section className="space-y-3 pt-4 border-t border-white/10">
                    <h2 className="text-base font-semibold text-white">
                      Common questions about {activeDtcToken}
                    </h2>
                    <div className="space-y-2.5">
                      {faqsList.map((faq) => (
                        <div
                          key={faq.question}
                          className="rounded-xl bg-[#0B0D10] border border-white/10 p-4 space-y-1"
                        >
                          <h3 className="text-sm font-semibold text-white">{faq.question}</h3>
                          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                            {faq.answer}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            );
          })()}

          {matchedProblemsForActiveCode.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {matchedProblemsForActiveCode.map((prob) => {
                const veh = vehicles.find((v) => v.id === prob.vehicleId);
                return (
                  <div
                    key={prob.id}
                    className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="font-semibold text-blue-400">
                          {veh ? `${veh.year} ${veh.make} ${veh.model}` : 'Catalog Vehicle'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{prob.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            prob.severity === 'Safety Critical'
                              ? 'text-red-400 font-medium'
                              : prob.severity === 'High'
                                ? 'text-amber-400 font-medium'
                                : 'text-slate-300'
                          }
                        >
                          {prob.severity}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-semibold text-white">
                        {prob.title}
                      </h3>
                      {prob.symptoms && (
                        <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                          {prob.symptoms}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <span className="text-xs text-slate-400 tabular-nums">
                        {prob.fixCount} {prob.fixCount === 1 ? 'repair guide' : 'repair guides'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenPostFix(veh, prob)}
                          className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg text-xs font-medium text-[#F97316] hover:bg-[#F97316]/10 whitespace-nowrap transition-colors cursor-pointer"
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          Post Fix
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (veh) onSelectVehicle(veh.id);
                            onSelectProblem(prob);
                          }}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                        >
                          <span>View Fixes</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Have you fixed <span className="font-mono text-white">{activeDtcToken}</span> on your vehicle? Log the issue so mechanics can attach step-by-step guides.
                </span>
              </div>
              <button
                type="button"
                onClick={() => openLogCodeModal(activeDtcToken)}
                className="min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log First Issue for {activeDtcToken}
              </button>
            </div>
          )}
        </article>
      )}

      {/* Full OBD-II Reference Directory */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="text-base sm:text-lg font-semibold text-white">
            OBD-II Code Reference Directory
          </h2>
          <span className="text-xs text-slate-400 tabular-nums">
            Showing {codeDirectory.length} {codeDirectory.length === 1 ? 'code' : 'codes'}
          </span>
        </div>

        <div className="bg-[#131720] border border-white/10 rounded-2xl divide-y divide-white/10 overflow-hidden">
          {codeDirectory.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-slate-300">
                No codes match your current search or vehicle filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCodeQuery('');
                  setSystemFilter('All');
                  setVehicleFilterId('all');
                }}
                className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                Reset Code Filters
              </button>
            </div>
          ) : (
            codeDirectory.map((entry) => {
              const firstProblem = entry.problems[0];
              const firstVeh = firstProblem
                ? vehicles.find((v) => v.id === firstProblem.vehicleId)
                : undefined;
              const isSelected = activeDtcToken === entry.code;

              return (
                <div
                  key={entry.code}
                  className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isSelected ? 'bg-[#192130]' : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <a
                    href={`/obd-codes/${encodeURIComponent(entry.code)}`}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                      e.preventDefault();
                      setCodeQuery(entry.code);
                      onSelectCode?.(entry.code);
                    }}
                    className="flex-1 text-left flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-5 min-w-0 cursor-pointer"
                  >
                    <span className="font-mono text-sm sm:text-base font-bold text-[#F97316] w-20 shrink-0 tabular-nums">
                      {entry.code}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-medium text-white truncate">
                        {entry.description}
                      </div>
                      <div className="text-xs text-slate-400 tabular-nums">
                        {entry.problems.length > 0
                          ? `${entry.problems.length} matched ${entry.problems.length === 1 ? 'vehicle issue' : 'vehicle issues'}`
                          : 'Standard OBD-II definition · No vehicle issue logged yet'}
                      </div>
                    </div>
                  </a>

                  <div className="flex items-center gap-2 shrink-0">
                    {firstProblem ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (firstVeh) onSelectVehicle(firstVeh.id);
                          onSelectProblem(firstProblem);
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <span>
                          {entry.problems.length === 1 && firstVeh
                            ? `Open ${firstVeh.year} ${firstVeh.model} Fixes`
                            : `Inspect ${entry.problems.length} Matches`}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openLogCodeModal(entry.code)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#0B0D10] hover:bg-white/5 border border-white/10 text-slate-300 hover:text-white text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#F97316]" />
                        <span>Log Issue</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Related Fixes & Next-Step Diagnostic Flow */}
      {onOpenGuide && (relatedMatches.length > 0 || Boolean(activeDtcToken)) && (
        <RelatedFixesSection
          placement="obd_code"
          heading={
            activeDtcToken
              ? `Related Fixes & Next Steps for ${activeDtcToken}`
              : 'Next-Step Repair Guides'
          }
          subtitle={
            activeDtcToken
              ? anchorVehicleForSuggestions
                ? `Matching step-by-step guides for ${activeDtcToken} and similar issues on the ${anchorVehicleForSuggestions.year} ${anchorVehicleForSuggestions.make} ${anchorVehicleForSuggestions.model}.`
                : `Matching step-by-step guides linked to ${activeDtcToken} and related engines or systems.`
              : anchorVehicleForSuggestions
                ? `Recommended guides for your ${anchorVehicleForSuggestions.year} ${anchorVehicleForSuggestions.make} ${anchorVehicleForSuggestions.model} (${anchorVehicleForSuggestions.engine}).`
                : 'Jump from trouble codes straight into top-rated community repair guides.'
          }
          matches={relatedMatches}
          diagnosticSteps={diagnosticSteps}
          relatedCodes={relatedObdCodes}
          onOpenGuide={onOpenGuide}
          isAdmin={isAdmin}
          onEditGuide={isAdmin ? onEditGuide : undefined}
          onOpenObdCode={(code) => {
            setCodeQuery(code);
            onSelectCode?.(code);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          emptyMessage={
            activeDtcToken
              ? `No repair guide is linked to ${activeDtcToken} yet. Log the issue above or check a related trouble code below.`
              : undefined
          }
        />
      )}

      {/* Log OBD-II Issue Modal */}
      {showLogModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Log OBD-II trouble code issue"
        >
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#131720] border border-white/10 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-white">Log OBD-II Code Issue</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Attach this trouble code to a vehicle so mechanics can contribute fixes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLogModal(false)}
                aria-label="Close modal"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {logError && (
              <p className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
                {logError}
              </p>
            )}

            <form onSubmit={handleLogSubmit} className="space-y-3.5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-300">Vehicle</span>
                  {onAddVehicle && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewCarError(null);
                        setNewCarDuplicate(null);
                        setNewCarSuccess(null);
                        setShowAddNewCar((prev) => !prev);
                      }}
                      className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-xs font-medium text-[#F97316] transition-colors cursor-pointer"
                    >
                      {showAddNewCar ? (
                        <span>Choose existing car</span>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add new car</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {newCarSuccess && !showAddNewCar && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-200">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span>{newCarSuccess}</span>
                  </div>
                )}

                {!showAddNewCar ? (
                  <select
                    value={logVehicleId}
                    onChange={(e) => {
                      setLogVehicleId(e.target.value);
                      setNewCarSuccess(null);
                    }}
                    aria-label="Vehicle"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  >
                    {vehicles.length === 0 ? (
                      <option value="">No vehicles yet — click + Add new car</option>
                    ) : (
                      vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.year} {v.make} {v.model}
                          {v.engine ? ` (${v.engine})` : ''}
                        </option>
                      ))
                    )}
                  </select>
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-[#F97316]/40 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Car className="w-4 h-4 text-[#F97316] shrink-0" />
                      <span>Add a New Car</span>
                    </div>

                    {newCarError && (
                      <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200 space-y-2">
                        <p>{newCarError}</p>
                        {newCarDuplicate && (
                          <button
                            type="button"
                            onClick={() => {
                              setLogVehicleId(newCarDuplicate.id);
                              onSelectVehicle(newCarDuplicate.id);
                              setShowAddNewCar(false);
                              setNewCarError(null);
                              setNewCarDuplicate(null);
                              setNewCarSuccess(
                                `Selected existing ${newCarDuplicate.year} ${newCarDuplicate.make} ${newCarDuplicate.model}.`,
                              );
                            }}
                            className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-white font-semibold cursor-pointer"
                          >
                            Use Existing Car
                          </button>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-slate-300">Year</span>
                        <input
                          type="number"
                          required={showAddNewCar}
                          min={1950}
                          max={2030}
                          value={newCarYear}
                          onChange={(e) => setNewCarYear(e.target.value)}
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-sm text-white"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-slate-300">Body Style</span>
                        <select
                          value={newCarBody}
                          onChange={(e) => setNewCarBody(e.target.value)}
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-sm text-white"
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-slate-300">Make</span>
                        <input
                          type="text"
                          required={showAddNewCar}
                          maxLength={50}
                          value={newCarMake}
                          onChange={(e) => setNewCarMake(e.target.value)}
                          placeholder="e.g. Honda"
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-sm text-white placeholder:text-slate-500"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-slate-300">Model</span>
                        <input
                          type="text"
                          required={showAddNewCar}
                          maxLength={60}
                          value={newCarModel}
                          onChange={(e) => setNewCarModel(e.target.value)}
                          placeholder="e.g. Accord"
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-sm text-white placeholder:text-slate-500"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-slate-300">
                          Engine (optional)
                        </span>
                        <input
                          type="text"
                          maxLength={80}
                          value={newCarEngine}
                          onChange={(e) => setNewCarEngine(e.target.value)}
                          placeholder="e.g. 2.0T"
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-sm text-white placeholder:text-slate-500"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-slate-300">
                          Trim (optional)
                        </span>
                        <input
                          type="text"
                          maxLength={60}
                          value={newCarTrim}
                          onChange={(e) => setNewCarTrim(e.target.value)}
                          placeholder="e.g. Sport"
                          className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-sm text-white placeholder:text-slate-500"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newCarSaveGarage}
                          onChange={(e) => setNewCarSaveGarage(e.target.checked)}
                          className="rounded border-white/20 bg-[#131720] text-[#F97316]"
                        />
                        <span>Also save to My Garage</span>
                      </label>
                      <button
                        type="button"
                        disabled={newCarBusy || logBusy}
                        onClick={() => void handleAddNewCarOnly()}
                        className="min-h-[36px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                      >
                        {newCarBusy ? 'Adding...' : 'Add & Select Car'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">System Category</span>
                  <select
                    value={logCategory}
                    onChange={(e) => setLogCategory(e.target.value as ProblemCategory)}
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
                    value={logSeverity}
                    onChange={(e) => setLogSeverity(e.target.value as ProblemSeverity)}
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
                <span className="text-xs font-medium text-slate-300">
                  OBD-II Code(s) (comma separated)
                </span>
                <input
                  type="text"
                  required
                  value={logCodes}
                  onChange={(e) => setLogCodes(e.target.value.toUpperCase())}
                  placeholder="e.g. P0420, P0456"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 font-mono text-sm text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Issue Title</span>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={140}
                  value={logTitle}
                  onChange={(e) => setLogTitle(e.target.value)}
                  placeholder="e.g. Catalyst Efficiency Below Threshold (P0420)"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Symptoms &amp; Notes</span>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={logSymptoms}
                  onChange={(e) => setLogSymptoms(e.target.value)}
                  placeholder="Describe when the warning light appears, drivability changes, or freeze-frame clues..."
                  className="w-full p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-300 block">
                  Symptom Tags (optional)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SYMPTOM_TAGS.map((tag) => {
                    const checked = logSymptomTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setLogSymptomTags((prev) =>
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
                  onClick={() => setShowLogModal(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1D2432] text-slate-200 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={logBusy || newCarBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {logBusy
                    ? 'Saving...'
                    : showAddNewCar
                      ? 'Add Car & Save Issue'
                      : 'Save Code Issue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

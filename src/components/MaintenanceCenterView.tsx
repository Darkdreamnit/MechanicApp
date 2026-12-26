import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Car,
  CheckCircle2,
  Clock,
  Info,
  Wrench,
} from 'lucide-react';
import { MAINTENANCE_IMAGE_PATH } from '../data/catalogConstants';
import {
  getLiveIntervalOverrides,
  subscribeOverrideUpdates,
} from '../services/liveOverridesService';
import type { IntervalOverrideDoc } from '../types/adminControls';
import {
  type GarageCar,
  type Problem,
  type RepairGuide,
  SERVICE_INTERVAL_PRESETS,
  type ServiceLog,
  type Vehicle,
} from '../types/repair';
import { collectDueGarageAlerts } from '../utils/serviceLogbook';
import { MediaImage } from './MediaImage';
import {
  type ServiceLogFormPayload,
  ServiceLogbookPanel,
} from './ServiceLogbookPanel';

interface MaintenanceCenterViewProps {
  isSignedIn: boolean;
  isEmailVerified: boolean;
  garageCars: GarageCar[];
  selectedCarId: string;
  onSelectCar: (carId: string) => void;
  serviceLogs: ServiceLog[];
  catalogVehicles: Vehicle[];
  problems: Problem[];
  guides: RepairGuide[];
  onCreateLog: (car: GarageCar, payload: ServiceLogFormPayload) => Promise<void>;
  onUpdateLog: (logId: string, car: GarageCar, payload: ServiceLogFormPayload) => Promise<void>;
  onDeleteLog: (logId: string) => Promise<void>;
  onOpenGuide: (guide: RepairGuide) => void;
  onOpenProblemGuides: (vehicleId: string, problem: Problem) => void;
  onOpenVehicleProblems: (vehicleId: string) => void;
  onOpenGarage: () => void;
  onRequireAuth: () => void;
}

export function MaintenanceCenterView({
  isSignedIn,
  isEmailVerified,
  garageCars,
  selectedCarId,
  onSelectCar,
  serviceLogs,
  catalogVehicles,
  problems,
  guides,
  onCreateLog,
  onUpdateLog,
  onDeleteLog,
  onOpenGuide,
  onOpenProblemGuides,
  onOpenVehicleProblems,
  onOpenGarage,
  onRequireAuth,
}: MaintenanceCenterViewProps) {
  const [intervalOverrides, setIntervalOverrides] = useState<IntervalOverrideDoc[]>([]);

  useEffect(() => {
    let active = true;
    const loadOverrides = (force = false) => {
      void getLiveIntervalOverrides(force).then((rows) => {
        if (active) setIntervalOverrides(rows);
      });
    };
    loadOverrides(false);
    const unsub = subscribeOverrideUpdates('interval_overrides', () => loadOverrides(true));
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const selectedCar = useMemo(
    () => garageCars.find((c) => c.id === selectedCarId) || garageCars[0] || null,
    [garageCars, selectedCarId],
  );

  const selectedCarLabel = selectedCar
    ? `${selectedCar.year} ${selectedCar.make} ${selectedCar.model} ${selectedCar.engine || ''}`.toLowerCase()
    : '';

  const mergedPresets = useMemo(() => {
    const matchedOverrideIds = new Set<string>();
    const pickBestOverride = (label: string, type: string): IntervalOverrideDoc | null => {
      const targetLabel = label.toLowerCase();
      const targetType = type.toLowerCase();
      const candidates = intervalOverrides.filter((ov) => {
        const s = ov.serviceType.trim().toLowerCase();
        return s === targetLabel || s === targetType || s.replace(/\s+/g, '_') === targetType;
      });
      if (candidates.length === 0) return null;
      const carSpecific = selectedCarLabel
        ? candidates.find((ov) => {
            const vm = ov.vehicleMatch.trim().toLowerCase();
            return vm && vm !== 'all' && selectedCarLabel.includes(vm);
          })
        : undefined;
      const fallbackAll = candidates.find((ov) => {
        const vm = ov.vehicleMatch.trim().toLowerCase();
        return !vm || vm === 'all';
      });
      const chosen = carSpecific || fallbackAll || null;
      if (chosen) matchedOverrideIds.add(chosen.id);
      return chosen;
    };

    const presets = SERVICE_INTERVAL_PRESETS.map((preset) => {
      const ov = pickBestOverride(preset.label, preset.type);
      if (!ov) return { ...preset, isVehicleSpecific: false };
      return {
        ...preset,
        defaultIntervalMiles: ov.intervalMiles > 0 ? ov.intervalMiles : preset.defaultIntervalMiles,
        defaultIntervalMonths: ov.intervalMonths > 0 ? ov.intervalMonths : preset.defaultIntervalMonths,
        intervalSource: ov.sourceType === 'oem' ? ('manufacturer' as const) : ('general_guideline' as const),
        sourceNote: ov.sourceNote || preset.sourceNote,
        isVehicleSpecific: ov.vehicleMatch.trim().toLowerCase() !== 'all',
        matchedVehicleLabel: ov.vehicleMatch,
      };
    });

    const extraRules = intervalOverrides.filter((ov) => {
      if (matchedOverrideIds.has(ov.id)) return false;
      const vm = ov.vehicleMatch.trim().toLowerCase();
      return !vm || vm === 'all' || (selectedCarLabel ? selectedCarLabel.includes(vm) : true);
    });

    return { presets, extraRules };
  }, [intervalOverrides, selectedCarLabel]);

  const alerts = useMemo(
    () =>
      isSignedIn && garageCars.length > 0
        ? collectDueGarageAlerts(garageCars, serviceLogs, catalogVehicles, problems, guides)
        : [],
    [isSignedIn, garageCars, serviceLogs, catalogVehicles, problems, guides],
  );

  const overdueCount = alerts.filter((a) => a.interval.status === 'overdue').length;
  const dueSoonCount = alerts.filter((a) => a.interval.status === 'due_soon').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Banner Header */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0F131A]">
        <div className="absolute inset-0">
          <MediaImage
            src={MAINTENANCE_IMAGE_PATH}
            alt="Automotive maintenance service bay"
            className="w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0D10]/95 via-[#0B0D10]/80 to-[#0B0D10]/50" />
        </div>

        <div className="relative p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-orange-400 mb-2">
              <CalendarClock className="w-4 h-4" />
              Vehicle Maintenance Center
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Track Every Fluid, Filter, and Service Interval
            </h1>
            <p className="mt-2.5 text-slate-300 text-sm sm:text-base leading-relaxed">
              Log completed maintenance, monitor overdue and upcoming items across all your vehicles, and stay ahead of costly repairs.
            </p>
          </div>

          {isSignedIn && garageCars.length > 0 ? (
            <div className="flex flex-wrap items-center gap-5 text-white shrink-0">
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">Vehicles</p>
                <p className="font-display text-2xl font-bold tabular-nums">{garageCars.length}</p>
              </div>
              <div className="h-9 w-px bg-white/15" />
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">Overdue</p>
                <p className={`font-display text-2xl font-bold tabular-nums ${overdueCount > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  {overdueCount}
                </p>
              </div>
              <div className="h-9 w-px bg-white/15" />
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">Due Soon</p>
                <p className={`font-display text-2xl font-bold tabular-nums ${dueSoonCount > 0 ? 'text-amber-400' : 'text-slate-200'}`}>
                  {dueSoonCount}
                </p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={isSignedIn ? onOpenGarage : onRequireAuth}
              className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0 transition-colors cursor-pointer"
            >
              <Car className="w-4 h-4" />
              {isSignedIn ? 'Add a Vehicle to My Garage' : 'Sign In to Track Maintenance'}
            </button>
          )}
        </div>
      </div>

      {/* Transparency Notice on Guidelines vs Manufacturer Intervals */}
      <div className="bg-slate-50 dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-500 dark:text-blue-400 shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <strong className="font-semibold text-slate-900 dark:text-white">
            General Guidelines vs. Manufacturer Schedules:
          </strong>{' '}
          Default intervals shown below are clearly marked as <span className="font-medium">general DIY guidelines</span>, not verified OEM specifications for every trim. Always confirm exact fluids, specs, and intervals in your vehicle’s owner’s manual, and customize any log interval when recording service.
        </p>
      </div>

      {/* Interactive Tracker (when signed in with vehicles) */}
      {isSignedIn && garageCars.length > 0 ? (
        <div className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
          <ServiceLogbookPanel
            garageCars={garageCars}
            selectedCarId={selectedCarId}
            onSelectCar={onSelectCar}
            serviceLogs={serviceLogs}
            catalogVehicles={catalogVehicles}
            problems={problems}
            guides={guides}
            isEmailVerified={isEmailVerified}
            onCreateLog={onCreateLog}
            onUpdateLog={onUpdateLog}
            onDeleteLog={onDeleteLog}
            onOpenGuide={onOpenGuide}
            onOpenProblemGuides={onOpenProblemGuides}
            onOpenVehicleProblems={onOpenVehicleProblems}
          />
        </div>
      ) : (
        <div className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-1">
              {isSignedIn
                ? 'Add your first vehicle to unlock reminders'
                : 'Personalize maintenance tracking with a free account'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {isSignedIn
                ? 'Once you add a car in My Garage, every oil change, filter, fluid flush, and tire rotation is tracked automatically by mileage and date.'
                : 'Save your vehicles, record service dates, mileage, and costs, and view overdue items in one clean dashboard.'}
            </p>
          </div>
          <button
            type="button"
            onClick={isSignedIn ? onOpenGarage : onRequireAuth}
            className="min-h-[42px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {isSignedIn ? 'Open My Garage' : 'Sign In / Create Account'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Complete 13-Item Reference Checklist */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Common Maintenance Reference Intervals
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              All 13 tracked items using transparent general DIY guidelines until overridden with your owner’s manual spec.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {mergedPresets.presets.map((preset) => {
            const matchingAlert = alerts.find((a) => a.interval.preset.type === preset.type);
            const status = matchingAlert?.interval.status;
            return (
              <div
                key={preset.type}
                className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <h3 className="font-semibold text-slate-900 dark:text-white leading-snug">
                      {preset.label}
                    </h3>
                    {status === 'overdue' && (
                      <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                    )}
                    {status === 'due_soon' && (
                      <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    )}
                    {!status && isSignedIn && garageCars.length > 0 && (
                      <CheckCircle2 className="w-4 h-4 text-slate-300 dark:text-slate-700 shrink-0 mt-0.5" />
                    )}
                  </div>
                  <p className="text-xs font-medium text-orange-600 dark:text-orange-400 tabular-nums mb-2">
                    Every {preset.defaultIntervalMiles.toLocaleString()} mi · {preset.defaultIntervalMonths} mo
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {preset.sourceNote}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span
                    className={`inline-flex items-center gap-1 ${
                      preset.intervalSource === 'manufacturer'
                        ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                        : ''
                    }`}
                  >
                    <Wrench className="w-3 h-3" />
                    {preset.intervalSource === 'manufacturer'
                      ? 'Manufacturer Recommendation (OEM)'
                      : 'General Guideline'}
                  </span>
                  {matchingAlert && (
                    <span className={matchingAlert.interval.status === 'overdue' ? 'text-red-500 font-semibold' : 'text-amber-500 font-semibold'}>
                      {matchingAlert.interval.statusSummary}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          {mergedPresets.extraRules.map((rule) => (
            <div
              key={rule.id}
              className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <h3 className="font-semibold text-slate-900 dark:text-white leading-snug">
                    {rule.serviceType}
                  </h3>
                  {rule.vehicleMatch && rule.vehicleMatch.toUpperCase() !== 'ALL' && (
                    <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium shrink-0">
                      {rule.vehicleMatch}
                    </span>
                  )}
                </div>
                <p className="text-xs font-medium text-orange-600 dark:text-orange-400 tabular-nums mb-2">
                  Every {rule.intervalMiles.toLocaleString()} mi · {rule.intervalMonths} mo
                </p>
                {rule.sourceNote && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {rule.sourceNote}
                  </p>
                )}
              </div>
              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span
                  className={`inline-flex items-center gap-1 ${
                    rule.sourceType === 'oem'
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      : ''
                  }`}
                >
                  <Wrench className="w-3 h-3" />
                  {rule.sourceType === 'oem' ? 'Manufacturer Recommendation (OEM)' : 'General Guideline'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

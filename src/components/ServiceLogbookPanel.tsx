import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  type GarageCar,
  type Problem,
  type RepairGuide,
  SERVICE_INTERVAL_PRESETS,
  type ServiceLog,
  type ServiceType,
  VALIDATION_LIMITS,
  type Vehicle,
} from '../types/repair';
import {
  computeCarServiceIntervals,
  type GuideMatchResult,
  sortServiceLogsNewestFirst,
} from '../utils/serviceLogbook';

export interface ServiceLogFormPayload {
  serviceType: ServiceType;
  title: string;
  mileage: number;
  intervalMiles: number;
  intervalMonths: number;
  serviceDate: string;
  costDollars: number;
  notes: string;
}

interface ServiceLogbookPanelProps {
  garageCars: GarageCar[];
  selectedCarId: string;
  onSelectCar: (carId: string) => void;
  serviceLogs: ServiceLog[];
  catalogVehicles: Vehicle[];
  problems: Problem[];
  guides: RepairGuide[];
  isEmailVerified: boolean;
  onCreateLog: (car: GarageCar, payload: ServiceLogFormPayload) => Promise<void>;
  onUpdateLog: (logId: string, car: GarageCar, payload: ServiceLogFormPayload) => Promise<void>;
  onDeleteLog: (logId: string) => Promise<void>;
  onOpenGuide: (guide: RepairGuide) => void;
  onOpenProblemGuides: (vehicleId: string, problem: Problem) => void;
  onOpenVehicleProblems: (vehicleId: string) => void;
  externalModalTrigger?: {
    carId: string;
    serviceType: ServiceType;
    nonce: number;
  } | null;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatServiceDate(dateIso: string): string {
  const parsed = new Date(`${dateIso}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateIso;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function ServiceGuideAction({
  car,
  catalogVehicles,
  guideMatch,
  onOpenGuide,
  onOpenProblemGuides,
  onOpenVehicleProblems,
}: {
  car: GarageCar;
  catalogVehicles: Vehicle[];
  guideMatch: GuideMatchResult;
  onOpenGuide: (guide: RepairGuide) => void;
  onOpenProblemGuides: (vehicleId: string, problem: Problem) => void;
  onOpenVehicleProblems: (vehicleId: string) => void;
}) {
  if (guideMatch.guide) {
    const matchedGuide = guideMatch.guide;
    return (
      <button
        type="button"
        onClick={() => onOpenGuide(matchedGuide)}
        className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 transition-colors cursor-pointer whitespace-nowrap"
      >
        <span>
          {guideMatch.matchScope === 'exact_vehicle' ? 'Open Guide' : 'Similar Guide'}
        </span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    );
  }

  if (guideMatch.problem) {
    const prob = guideMatch.problem;
    return (
      <button
        type="button"
        onClick={() => onOpenProblemGuides(prob.vehicleId, prob)}
        className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
      >
        <span>View Topic</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    );
  }

  const hasCatalogVehicle =
    car.vehicleId !== 'custom' && catalogVehicles.some((v) => v.id === car.vehicleId);
  if (hasCatalogVehicle) {
    return (
      <button
        type="button"
        onClick={() => onOpenVehicleProblems(car.vehicleId)}
        className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
      >
        <span>Vehicle Fixes</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    );
  }

  return null;
}

export function ServiceLogbookPanel({
  garageCars,
  selectedCarId,
  onSelectCar,
  serviceLogs,
  catalogVehicles,
  problems,
  guides,
  isEmailVerified,
  onCreateLog,
  onUpdateLog,
  onDeleteLog,
  onOpenGuide,
  onOpenProblemGuides,
  onOpenVehicleProblems,
  externalModalTrigger,
}: ServiceLogbookPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<'intervals' | 'history'>('intervals');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<ServiceLog | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [formType, setFormType] = useState<ServiceType>('oil_change');
  const [formTitle, setFormTitle] = useState('Oil & Filter Change');
  const [formMileage, setFormMileage] = useState('');
  const [formDate, setFormDate] = useState(getTodayIso());
  const [formIntervalMiles, setFormIntervalMiles] = useState('5000');
  const [formIntervalMonths, setFormIntervalMonths] = useState('6');
  const [formCost, setFormCost] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastTriggerNonce, setLastTriggerNonce] = useState<number>(0);

  const activeCar =
    garageCars.find((c) => c.id === selectedCarId) || garageCars[0] || null;

  const carLogs = useMemo(() => {
    if (!activeCar) return [];
    return sortServiceLogsNewestFirst(
      serviceLogs.filter((l) => l.garageCarId === activeCar.id),
    );
  }, [activeCar, serviceLogs]);

  const intervals = useMemo(() => {
    if (!activeCar) return [];
    return computeCarServiceIntervals(
      activeCar,
      carLogs,
      catalogVehicles,
      problems,
      guides,
    );
  }, [activeCar, carLogs, catalogVehicles, problems, guides]);

  const totalCost = useMemo(
    () => carLogs.reduce((sum, l) => sum + (l.costDollars || 0), 0),
    [carLogs],
  );

  const attentionCount = useMemo(
    () => intervals.filter((i) => i.status === 'overdue' || i.status === 'due_soon').length,
    [intervals],
  );

  function openNewLogModal(car: GarageCar, presetType: ServiceType = 'oil_change') {
    const preset = SERVICE_INTERVAL_PRESETS.find((p) => p.type === presetType);
    const existingForType = serviceLogs.find(
      (l) => l.garageCarId === car.id && l.serviceType === presetType,
    );
    setEditingLog(null);
    setFormError(null);
    setFormType(presetType);
    setFormTitle(preset ? preset.label : '');
    setFormMileage(String(car.mileage || 0));
    setFormDate(getTodayIso());
    setFormIntervalMiles(
      String(
        existingForType?.intervalMiles ??
          preset?.defaultIntervalMiles ??
          0,
      ),
    );
    setFormIntervalMonths(
      String(
        existingForType?.intervalMonths ??
          preset?.defaultIntervalMonths ??
          0,
      ),
    );
    setFormCost('');
    setFormNotes('');
    setModalOpen(true);
  }

  function openEditLogModal(log: ServiceLog) {
    setEditingLog(log);
    setFormError(null);
    setFormType(log.serviceType);
    setFormTitle(log.title);
    setFormMileage(String(log.mileage));
    setFormDate(log.serviceDate);
    setFormIntervalMiles(String(log.intervalMiles));
    setFormIntervalMonths(String(log.intervalMonths));
    setFormCost(log.costDollars > 0 ? String(log.costDollars) : '');
    setFormNotes(log.notes);
    setModalOpen(true);
  }

  React.useEffect(() => {
    if (!externalModalTrigger || externalModalTrigger.nonce === lastTriggerNonce) return;
    const targetCar = garageCars.find((c) => c.id === externalModalTrigger.carId);
    if (!targetCar) return;
    setLastTriggerNonce(externalModalTrigger.nonce);
    onSelectCar(targetCar.id);
    const presetType = externalModalTrigger.serviceType;
    const preset = SERVICE_INTERVAL_PRESETS.find((p) => p.type === presetType);
    const existingForType = serviceLogs.find(
      (l) => l.garageCarId === targetCar.id && l.serviceType === presetType,
    );
    setEditingLog(null);
    setFormError(null);
    setFormType(presetType);
    setFormTitle(preset ? preset.label : '');
    setFormMileage(String(targetCar.mileage || 0));
    setFormDate(getTodayIso());
    setFormIntervalMiles(
      String(existingForType?.intervalMiles ?? preset?.defaultIntervalMiles ?? 0),
    );
    setFormIntervalMonths(
      String(existingForType?.intervalMonths ?? preset?.defaultIntervalMonths ?? 0),
    );
    setFormCost('');
    setFormNotes('');
    setModalOpen(true);
  }, [externalModalTrigger, lastTriggerNonce, garageCars, serviceLogs, onSelectCar]);

  if (!activeCar) return null;

  function handleTypeChange(nextType: ServiceType) {
    setFormType(nextType);
    const preset = SERVICE_INTERVAL_PRESETS.find((p) => p.type === nextType);
    if (preset) {
      setFormTitle(preset.label);
      setFormIntervalMiles(String(preset.defaultIntervalMiles));
      setFormIntervalMonths(String(preset.defaultIntervalMonths));
    } else {
      if (SERVICE_INTERVAL_PRESETS.some((p) => p.label === formTitle)) {
        setFormTitle('');
      }
      setFormIntervalMiles('0');
      setFormIntervalMonths('0');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCar) return;
    setFormError(null);

    if (!isEmailVerified) {
      setFormError('Please verify your email address in Profile before saving service logs.');
      return;
    }
    if (formTitle.trim().length < 2) {
      setFormError('Please enter a service name (at least 2 characters).');
      return;
    }

    const parsedMileage = Math.max(0, Math.round(Number(formMileage) || 0));
    const parsedIntMiles = Math.max(0, Math.round(Number(formIntervalMiles) || 0));
    const parsedIntMonths = Math.max(0, Math.round(Number(formIntervalMonths) || 0));
    const parsedCost = Math.max(0, Math.round(Number(formCost) || 0));

    const payload: ServiceLogFormPayload = {
      serviceType: formType,
      title: formTitle.trim(),
      mileage: parsedMileage,
      intervalMiles: parsedIntMiles,
      intervalMonths: parsedIntMonths,
      serviceDate: formDate || getTodayIso(),
      costDollars: parsedCost,
      notes: formNotes.trim(),
    };

    setSaving(true);
    try {
      if (editingLog) {
        await onUpdateLog(editingLog.id, activeCar, payload);
      } else {
        await onCreateLog(activeCar, payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save service entry.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      id="garage-service-logbook"
      className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Vehicle Tabs (only when user has 2+ vehicles) */}
      {garageCars.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {garageCars.map((car) => {
            const selected = car.id === activeCar.id;
            return (
              <button
                key={car.id}
                type="button"
                onClick={() => onSelectCar(car.id)}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  selected
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#0B0D10] text-slate-400 hover:text-white border border-white/10'
                }`}
              >
                {car.nickname ? `${car.nickname} · ` : ''}
                {car.year} {car.make} {car.model}
              </button>
            );
          })}
        </div>
      )}

      {/* Logbook Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#F97316]" />
            <h2 className="text-lg font-semibold text-white">
              {activeCar.year} {activeCar.make} {activeCar.model} Service Logbook
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span>Odometer: {activeCar.mileage.toLocaleString()} mi</span>
            <span aria-hidden="true">·</span>
            <span>
              {carLogs.length} {carLogs.length === 1 ? 'logged entry' : 'logged entries'}
            </span>
            {totalCost > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>${totalCost.toLocaleString()} logged spend</span>
              </>
            )}
            {attentionCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400 font-medium">
                  {attentionCount} {attentionCount === 1 ? 'interval needs attention' : 'intervals need attention'}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#0B0D10] border border-white/10">
            <button
              type="button"
              onClick={() => setActiveSubTab('intervals')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeSubTab === 'intervals'
                  ? 'bg-[#1D2432] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Intervals
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('history')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                activeSubTab === 'history'
                  ? 'bg-[#1D2432] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              History ({carLogs.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => openNewLogModal(activeCar, 'oil_change')}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Log Service</span>
          </button>
        </div>
      </div>

      {/* Sub-tab 1: Clean Hairline Maintenance Intervals */}
      {activeSubTab === 'intervals' ? (
        <div className="rounded-xl bg-[#0B0D10] border border-white/10 divide-y divide-white/10">
          {intervals.map((item) => {
            const statusColor =
              item.status === 'overdue'
                ? 'text-red-400'
                : item.status === 'due_soon'
                  ? 'text-amber-400'
                  : item.status === 'ok'
                    ? 'text-emerald-400'
                    : 'text-slate-400';

            return (
              <div
                key={item.preset.type}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-white">
                      {item.preset.label}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      · Every {item.intervalMiles.toLocaleString()} mi
                      {item.intervalMonths > 0 ? ` / ${item.intervalMonths} mo` : ''}
                    </span>
                  </div>

                  {item.latestLog ? (
                    <div className="text-xs text-slate-400 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>
                        Last done at {item.latestLog.mileage.toLocaleString()} mi on{' '}
                        {formatServiceDate(item.latestLog.serviceDate)}
                      </span>
                      {item.nextDueMileage !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Next at {item.nextDueMileage.toLocaleString()} mi</span>
                        </>
                      )}
                      {item.latestLog.notes && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-300 truncate max-w-xs">
                            {item.latestLog.notes}
                          </span>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500">
                      Not logged yet — log your last service to activate mileage reminders.
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums ${statusColor}`}
                  >
                    {item.status === 'overdue' || item.status === 'due_soon' ? (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    ) : item.status === 'ok' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : null}
                    <span>{item.statusSummary}</span>
                  </span>

                  <ServiceGuideAction
                    car={activeCar}
                    catalogVehicles={catalogVehicles}
                    guideMatch={item.guideMatch}
                    onOpenGuide={onOpenGuide}
                    onOpenProblemGuides={onOpenProblemGuides}
                    onOpenVehicleProblems={onOpenVehicleProblems}
                  />

                  <button
                    type="button"
                    onClick={() => openNewLogModal(activeCar, item.preset.type)}
                    className="min-h-[34px] px-3 rounded-lg bg-[#131720] hover:bg-[#1D2432] border border-white/10 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                  >
                    {item.latestLog ? 'Log Again' : 'Log'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : carLogs.length === 0 ? (
        <div className="p-6 rounded-xl bg-[#0B0D10] border border-white/10 text-center space-y-2">
          <p className="text-sm font-medium text-white">No maintenance history logged yet</p>
          <p className="text-xs text-slate-400">
            Record oil changes, spark plugs, brake fluid flushes, or timing/DSG work to build a permanent service record.
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-[#0B0D10] border border-white/10 divide-y divide-white/10">
          {carLogs.map((log) => (
            <div
              key={log.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-white">{log.title}</span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    · {log.mileage.toLocaleString()} mi
                  </span>
                  <span className="text-xs text-slate-400 tabular-nums inline-flex items-center gap-1">
                    · <Calendar className="w-3 h-3" /> {formatServiceDate(log.serviceDate)}
                  </span>
                  {log.costDollars > 0 && (
                    <span className="text-xs font-medium text-emerald-400 tabular-nums">
                      · ${log.costDollars.toLocaleString()}
                    </span>
                  )}
                </div>
                {(log.notes || log.intervalMiles > 0) && (
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2">
                    {log.intervalMiles > 0 && (
                      <span className="tabular-nums">
                        Interval: every {log.intervalMiles.toLocaleString()} mi
                        {log.intervalMonths > 0 ? ` / ${log.intervalMonths} mo` : ''}
                      </span>
                    )}
                    {log.notes && (
                      <>
                        {log.intervalMiles > 0 && <span aria-hidden="true">·</span>}
                        <span className="text-slate-300">{log.notes}</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditLogModal(log)}
                  aria-label={`Edit ${log.title}`}
                  className="min-h-[34px] min-w-[34px] px-2.5 inline-flex items-center gap-1 rounded-lg bg-[#131720] hover:bg-[#1D2432] border border-white/10 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                {confirmDeleteId === log.id ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteLog(log.id);
                      setConfirmDeleteId(null);
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    Confirm
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(log.id)}
                    aria-label={`Delete ${log.title}`}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Compact Log / Edit Service Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingLog ? 'Edit service log entry' : 'Log maintenance service'}
        >
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-[#131720] border border-white/10 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-[#F97316]" />
                  <span>{editingLog ? 'Edit Service Entry' : 'Log Maintenance Service'}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {activeCar.year} {activeCar.make} {activeCar.model} · Odometer{' '}
                  {activeCar.mileage.toLocaleString()} mi
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close service log dialog"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Service Type</span>
                <select
                  value={formType}
                  onChange={(e) => handleTypeChange(e.target.value as ServiceType)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                >
                  {SERVICE_INTERVAL_PRESETS.map((preset) => (
                    <option key={preset.type} value={preset.type}>
                      {preset.label}
                    </option>
                  ))}
                  <option value="other">Other Maintenance / Repair</option>
                </select>
              </label>

              {formType === 'other' && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Service Description</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={VALIDATION_LIMITS.serviceTitleMax}
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Coolant Flush & Thermostat, Haldex Service"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  />
                </label>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Mileage Done</span>
                  <input
                    type="number"
                    required
                    min={0}
                    max={2000000}
                    value={formMileage}
                    onChange={(e) => setFormMileage(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white tabular-nums"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Date Done</span>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Remind Every (mi)</span>
                  <input
                    type="number"
                    min={0}
                    max={VALIDATION_LIMITS.serviceIntervalMilesMax}
                    value={formIntervalMiles}
                    onChange={(e) => setFormIntervalMiles(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white tabular-nums"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Or Months</span>
                  <input
                    type="number"
                    min={0}
                    max={180}
                    value={formIntervalMonths}
                    onChange={(e) => setFormIntervalMonths(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white tabular-nums"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Parts Cost ($)</span>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    value={formCost}
                    onChange={(e) => setFormCost(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white tabular-nums"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  Parts / Fluid Spec Notes (optional)
                </span>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.serviceNotesMax}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="e.g. 5W-40 Liqui Moly + Mann HU 719/6 x filter"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1D2432] text-slate-200 text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingLog ? 'Save Changes' : 'Save to Logbook'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Cpu,
  Search,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
import { DIAGNOSTICS_IMAGE_PATH } from '../data/catalogConstants';
import {
  DIAGNOSTIC_TOPICS,
  type DiagnosticTopic,
  MECHANICAL_COMPONENTS,
  WARNING_LIGHTS,
} from '../data/diagnosticsKnowledge';
import {
  getLiveDiagnosticTopics,
  getLiveObdOverrides,
  mergeDiagnosticTopics,
  subscribeOverrideUpdates,
} from '../services/liveOverridesService';
import { saveDiagnosticToGarage } from '../services/platformService';
import type { DiagnosticTopicDoc, ObdOverrideDoc } from '../types/adminControls';
import {
  type GarageCar,
  OBD_CODE_DICTIONARY,
  type RepairGuide,
  type Vehicle,
} from '../types/repair';
import { formatVehicleTitle } from '../utils/vehicleMatching';

interface DiagnosticCenterViewProps {
  vehicles: Vehicle[];
  guides: RepairGuide[];
  garageCars: GarageCar[];
  currentUserId: string | null;
  initialTopicId?: string | null;
  onClearInitialTopic?: () => void;
  onOpenGuide: (guide: RepairGuide) => void;
  onOpenObdCode: (code: string) => void;
  onRequireAuth: () => void;
  onSavedToGarage?: () => void;
}

export function DiagnosticCenterView({
  vehicles,
  guides,
  garageCars,
  currentUserId,
  initialTopicId = null,
  onClearInitialTopic,
  onOpenGuide,
  onOpenObdCode,
  onRequireAuth,
  onSavedToGarage,
}: DiagnosticCenterViewProps) {
  const [queryText, setQueryText] = useState('');
  const [selectedComponent, setSelectedComponent] = useState<string>('All');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [activeTopic, setActiveTopic] = useState<DiagnosticTopic | null>(() => {
    if (initialTopicId) {
      return DIAGNOSTIC_TOPICS.find((t) => t.id === initialTopicId) || DIAGNOSTIC_TOPICS[0];
    }
    return DIAGNOSTIC_TOPICS[0];
  });
  const [topicOverrides, setTopicOverrides] = useState<DiagnosticTopicDoc[]>([]);
  const [obdOverrides, setObdOverrides] = useState<ObdOverrideDoc[]>([]);
  const [saveCarId, setSaveCarId] = useState<string>(garageCars[0]?.id || '');
  const [saveNotes, setSaveNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadTopics = (force = false) => {
      void getLiveDiagnosticTopics(force).then((rows) => {
        if (active) setTopicOverrides(rows);
      });
    };
    const loadObd = (force = false) => {
      void getLiveObdOverrides(force).then((rows) => {
        if (active) setObdOverrides(rows);
      });
    };
    loadTopics(false);
    loadObd(false);
    const unsubTopics = subscribeOverrideUpdates('diagnostic_topics', () => loadTopics(true));
    const unsubObd = subscribeOverrideUpdates('obd_overrides', () => loadObd(true));
    return () => {
      active = false;
      unsubTopics();
      unsubObd();
    };
  }, []);

  const topics = useMemo(
    () => mergeDiagnosticTopics(topicOverrides),
    [topicOverrides],
  );

  useEffect(() => {
    setActiveTopic((prev) => {
      if (!prev) return topics[0] || null;
      return topics.find((t) => t.id === prev.id) || topics[0] || null;
    });
  }, [topics]);

  useEffect(() => {
    if (initialTopicId) {
      const found = topics.find((t) => t.id === initialTopicId);
      if (found) setActiveTopic(found);
      onClearInitialTopic?.();
    }
  }, [initialTopicId, onClearInitialTopic, topics]);

  useEffect(() => {
    if (!saveCarId && garageCars[0]?.id) {
      setSaveCarId(garageCars[0].id);
    }
  }, [garageCars, saveCarId]);

  const filteredTopics = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return topics.filter((topic) => {
      if (selectedComponent !== 'All' && topic.component !== selectedComponent) return false;
      if (!q) return true;
      return `${topic.title} ${topic.description} ${topic.component} ${topic.keywords.join(' ')} ${topic.sampleCodes.join(' ')} ${topic.possibleCauses.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [topics, queryText, selectedComponent]);

  const matchedObd = useMemo(() => {
    const q = queryText.trim().toUpperCase();
    if (!/^[PBCU][0-9A-F]{2,4}$/.test(q)) return [];
    const merged: Record<string, string> = { ...OBD_CODE_DICTIONARY };
    for (const ov of obdOverrides) {
      if (ov.code && ov.title) merged[ov.code.toUpperCase()] = ov.title;
    }
    return Object.entries(merged)
      .filter(([code]) => code.startsWith(q))
      .slice(0, 6);
  }, [queryText, obdOverrides]);

  const relatedGuides = useMemo(() => {
    if (!activeTopic) return [];
    return guides
      .filter((g) => {
        if (selectedVehicleId && g.vehicleId !== selectedVehicleId) return false;
        const text = `${g.title} ${g.problemTitle} ${g.category} ${g.summary}`.toLowerCase();
        return (
          g.category === activeTopic.category ||
          activeTopic.keywords.some((kw) => text.includes(kw))
        );
      })
      .slice(0, 4);
  }, [activeTopic, guides, selectedVehicleId]);

  async function handleSaveResult() {
    if (!activeTopic) return;
    if (!currentUserId) {
      onRequireAuth();
      return;
    }
    setSaving(true);
    setSaveFeedback(null);
    setSaveError(null);
    try {
      const selectedCar = garageCars.find((c) => c.id === saveCarId);
      const selectedVeh = vehicles.find((v) => v.id === selectedVehicleId);
      const vehicleLabel = selectedCar
        ? `${selectedCar.year} ${selectedCar.make} ${selectedCar.model}`
        : selectedVeh
          ? formatVehicleTitle(selectedVeh)
          : 'General Vehicle';

      await saveDiagnosticToGarage(currentUserId, {
        garageCarId: selectedCar?.id || '',
        vehicleLabel,
        query: queryText.trim() || activeTopic.title,
        title: activeTopic.title,
        severity: activeTopic.severity,
        dtcCode: activeTopic.sampleCodes[0] || '',
        summary: activeTopic.description,
        possibleCauses: activeTopic.possibleCauses,
        notes: saveNotes,
      });
      setSaveNotes('');
      setSaveFeedback('Saved to My Garage diagnostics.');
      onSavedToGarage?.();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save diagnostic result.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8 pb-16">
      {/* Hero Banner */}
      <section className="relative rounded-3xl overflow-hidden border border-white/10 bg-[#131720]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#F97316]">
              <Activity className="w-4 h-4" />
              <span>Interactive Diagnostic Center</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
              Troubleshoot Symptoms, Codes &amp; Warning Lights
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Search what your car is doing to review possible causes, safety guidance, inspection
              steps, and matching repair guides. Results are troubleshooting guidance—not confirmed
              diagnoses.
            </p>

            {/* Search & Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="relative sm:col-span-2">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Describe symptom or enter code (e.g. P0300, grinding)"
                  className="w-full min-h-[44px] pl-10 pr-9 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F97316]"
                />
                {queryText && (
                  <button
                    type="button"
                    onClick={() => setQueryText('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <select
                value={selectedVehicleId}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                aria-label="Filter by vehicle"
                className="min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-slate-200 focus:outline-none focus:border-[#F97316]"
              >
                <option value="">All Vehicles</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {formatVehicleTitle(v)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="hidden lg:block lg:col-span-5 relative bg-[#0B0D10]">
            <img
              src={DIAGNOSTICS_IMAGE_PATH}
              alt="Technician scanning OBD-II waveforms inside vehicle"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#131720] via-[#131720]/30 to-transparent" />
          </div>
        </div>
      </section>

      {/* Matched OBD Codes if user typed a code */}
      {matchedObd.length > 0 && (
        <section className="bg-[#131720] border border-blue-500/30 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Cpu className="w-4 h-4 text-blue-400" />
            <span>Matching OBD-II Trouble Codes</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {matchedObd.map(([code, desc]) => (
              <button
                key={code}
                type="button"
                onClick={() => onOpenObdCode(code)}
                className="text-left p-3.5 rounded-xl bg-[#0B0D10] hover:bg-[#1D2432] border border-white/10 transition-colors cursor-pointer"
              >
                <div className="font-mono text-sm font-semibold text-blue-400">{code}</div>
                <div className="text-xs text-slate-300 mt-1 line-clamp-2">{desc}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Warning Lights Strip */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-300">Start From a Warning Light</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {WARNING_LIGHTS.map((light) => (
            <button
              key={light.id}
              type="button"
              onClick={() => {
                const match = topics.find((t) => t.id === light.topicId);
                if (match) setActiveTopic(match);
              }}
              className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                activeTopic?.id === light.topicId
                  ? 'bg-orange-500/15 border-[#F97316] text-white'
                  : 'bg-[#131720] hover:bg-[#1D2432] border-white/10 text-slate-200'
              }`}
            >
              <div className="text-xs font-semibold leading-snug">{light.label}</div>
              <div
                className={`text-[11px] mt-1 ${
                  light.severity === 'Safety Critical'
                    ? 'text-rose-400'
                    : light.severity === 'High'
                      ? 'text-amber-400'
                      : 'text-blue-400'
                }`}
              >
                {light.severity}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Component Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {MECHANICAL_COMPONENTS.map((comp) => (
          <button
            key={comp}
            type="button"
            onClick={() => setSelectedComponent(comp)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedComponent === comp
                ? 'bg-[#F97316] text-slate-950 font-semibold'
                : 'bg-[#131720] border border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            {comp}
          </button>
        ))}
      </div>

      {/* Main Split: Topic List + Detailed Report */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-2.5">
          {filteredTopics.length === 0 ? (
            <div className="bg-[#131720] border border-white/10 rounded-2xl p-6 text-xs text-slate-400 text-center">
              No diagnostic topics match your search. Try clearing filters or searching an OBD-II code.
            </div>
          ) : (
            filteredTopics.map((topic) => {
              const isSelected = activeTopic?.id === topic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => {
                    setActiveTopic(topic);
                    setSaveFeedback(null);
                    setSaveError(null);
                  }}
                  className={`w-full text-left p-4 rounded-2xl border transition-colors cursor-pointer space-y-1 ${
                    isSelected
                      ? 'bg-[#1D2432] border-[#F97316]'
                      : 'bg-[#131720] hover:bg-[#191F2C] border-white/10'
                  }`}
                >
                  <div className="text-xs text-slate-400 flex items-center gap-1.5">
                    <span
                      className={
                        topic.severity === 'Safety Critical'
                          ? 'text-rose-400 font-medium'
                          : topic.severity === 'High'
                            ? 'text-amber-400 font-medium'
                            : 'text-blue-400 font-medium'
                      }
                    >
                      {topic.severity}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{topic.component}</span>
                  </div>
                  <div className="text-sm font-semibold text-white">{topic.title}</div>
                </button>
              );
            })
          )}
        </div>

        {/* Detailed Diagnostic Breakdown */}
        <div className="lg:col-span-8">
          {activeTopic && (
            <div className="bg-[#131720] border border-white/10 rounded-3xl p-5 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-white/10 pb-5">
                <div className="space-y-2">
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                    <span
                      className={`font-semibold ${
                        activeTopic.severity === 'Safety Critical'
                          ? 'text-rose-400'
                          : activeTopic.severity === 'High'
                            ? 'text-amber-400'
                            : 'text-blue-400'
                      }`}
                    >
                      {activeTopic.severity}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeTopic.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeTopic.estimatedTime}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeTopic.component}</span>
                  </div>
                  <h2 className="text-2xl font-bold text-white">{activeTopic.title}</h2>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {activeTopic.description}
                  </p>
                </div>
              </div>

              {/* Safety Warning */}
              <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-rose-200">Safety Precaution</div>
                  <p className="text-xs sm:text-sm text-rose-100/90 leading-relaxed">
                    {activeTopic.safetyWarning}
                  </p>
                </div>
              </div>

              {/* Symptoms & Possible Causes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2.5">
                  <h3 className="text-sm font-semibold text-white">Symptoms to Look For</h3>
                  <ul className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {activeTopic.symptomsToLookFor.map((s) => (
                      <li key={s} className="flex items-start gap-2">
                        <span className="text-[#F97316] mt-0.5">•</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-sm font-semibold text-white">
                    Common Possible Causes{' '}
                    <span className="text-xs font-normal text-slate-400">(Not Confirmed)</span>
                  </h3>
                  <ul className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {activeTopic.possibleCauses.map((c) => (
                      <li key={c} className="flex items-start gap-2">
                        <span className="text-blue-400 mt-0.5">•</span>
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Diagnostic Steps */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-white">Recommended Diagnostic Steps</h3>
                <ol className="space-y-2.5">
                  {activeTopic.diagnosticSteps.map((step, i) => (
                    <li
                      key={step}
                      className="flex items-start gap-3 p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs sm:text-sm text-slate-200 leading-relaxed"
                    >
                      <span className="font-mono text-xs font-semibold text-[#F97316] tabular-nums shrink-0 pt-0.5">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Possible Repairs & Tools */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-white inline-flex items-center gap-1.5">
                    <Wrench className="w-4 h-4 text-[#F97316]" />
                    Possible Repairs
                  </h3>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-slate-300">
                    {activeTopic.possibleRepairs.map((r) => (
                      <li key={r}>• {r}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-white">Tools Commonly Needed</h3>
                  <div className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {activeTopic.toolsRequired.join(' · ')}
                  </div>
                  {activeTopic.sampleCodes.length > 0 && (
                    <div className="pt-2 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-400">Related Codes:</span>
                      {activeTopic.sampleCodes.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => onOpenObdCode(code)}
                          className="font-mono text-xs text-blue-400 hover:text-blue-300 underline cursor-pointer"
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* When to see a pro */}
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-amber-200">
                    When Professional Diagnosis Is Necessary
                  </div>
                  <p className="text-xs sm:text-sm text-amber-100/85 leading-relaxed">
                    {activeTopic.whenToSeePro}
                  </p>
                </div>
              </div>

              {/* Save to My Garage */}
              <div className="rounded-2xl bg-[#0B0D10] border border-white/10 p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Bookmark className="w-4 h-4 text-[#F97316]" />
                  <span>Save Diagnostic Result to My Garage</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {garageCars.length > 0 && (
                    <select
                      value={saveCarId}
                      onChange={(e) => setSaveCarId(e.target.value)}
                      className="min-h-[40px] px-3 rounded-xl bg-[#131720] border border-white/15 text-xs text-slate-200 focus:outline-none focus:border-[#F97316]"
                    >
                      {garageCars.map((car) => (
                        <option key={car.id} value={car.id}>
                          {car.nickname || `${car.year} ${car.make} ${car.model}`}
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    type="text"
                    value={saveNotes}
                    onChange={(e) => setSaveNotes(e.target.value)}
                    placeholder="Optional notes (symptoms, code readings...)"
                    className="min-h-[40px] px-3 rounded-xl bg-[#131720] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F97316]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveResult}
                    className="min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-slate-950 text-xs font-semibold cursor-pointer"
                  >
                    {currentUserId
                      ? saving
                        ? 'Saving...'
                        : 'Save to My Garage'
                      : 'Sign In to Save'}
                  </button>
                  {saveFeedback && (
                    <span className="text-xs text-emerald-400 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {saveFeedback}
                    </span>
                  )}
                  {saveError && <span className="text-xs text-rose-400">{saveError}</span>}
                </div>
              </div>

              {/* Related Guides */}
              {relatedGuides.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-white/10">
                  <h3 className="text-sm font-semibold text-white inline-flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-emerald-400" />
                    Related Repair Guides
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {relatedGuides.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => onOpenGuide(g)}
                        className="text-left p-3.5 rounded-xl bg-[#0B0D10] hover:bg-[#1D2432] border border-white/10 flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-medium text-white truncate">
                            {g.title}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            {g.vehicleLabel} · {g.difficulty} · {g.estimatedTime}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

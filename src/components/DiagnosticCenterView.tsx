import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Cpu,
  HelpCircle,
  Search,
  Share2,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
import { DIAGNOSTICS_IMAGE_PATH } from '../data/catalogConstants';
import {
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
import {
  buildDiagnosticPath,
  buildDiagnosticTopicFaqItems,
  buildGuidePath,
  buildObdCodePath,
} from '../utils/seoRouting';
import { formatVehicleTitle } from '../utils/vehicleMatching';

interface DiagnosticCenterViewProps {
  vehicles: Vehicle[];
  guides: RepairGuide[];
  garageCars: GarageCar[];
  currentUserId: string | null;
  initialTopicId?: string | null;
  onSelectTopic?: (topicId: string | null) => void;
  onNavigateHome?: () => void;
  onOpenGuide: (guide: RepairGuide) => void;
  onOpenObdCode: (code: string) => void;
  onRequireAuth: () => void;
  onSavedToGarage?: () => void;
}

function isPlainLeftClick(e: React.MouseEvent): boolean {
  return !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0;
}

function severityTextClass(severity: string): string {
  if (severity === 'Safety Critical') return 'text-rose-400 font-semibold';
  if (severity === 'High') return 'text-amber-400 font-semibold';
  return 'text-blue-400 font-semibold';
}

export function DiagnosticCenterView({
  vehicles,
  guides,
  garageCars,
  currentUserId,
  initialTopicId = null,
  onSelectTopic,
  onNavigateHome,
  onOpenGuide,
  onOpenObdCode,
  onRequireAuth,
  onSavedToGarage,
}: DiagnosticCenterViewProps) {
  const [queryText, setQueryText] = useState('');
  const [selectedComponent, setSelectedComponent] = useState<string>('All');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [topicOverrides, setTopicOverrides] = useState<DiagnosticTopicDoc[]>([]);
  const [obdOverrides, setObdOverrides] = useState<ObdOverrideDoc[]>([]);
  const [saveCarId, setSaveCarId] = useState<string>(garageCars[0]?.id || '');
  const [saveNotes, setSaveNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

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

  const activeTopic: DiagnosticTopic | null = useMemo(() => {
    if (!initialTopicId) return null;
    const slug = initialTopicId.trim().toLowerCase();
    return topics.find((t) => t.id.toLowerCase() === slug) || null;
  }, [initialTopicId, topics]);

  useEffect(() => {
    setSaveFeedback(null);
    setSaveError(null);
    setCopiedUrl(false);
  }, [initialTopicId]);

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
      .slice(0, 6);
  }, [activeTopic, guides, selectedVehicleId]);

  const otherTopics = useMemo(() => {
    if (!activeTopic) return [];
    return topics.filter((t) => t.id !== activeTopic.id);
  }, [activeTopic, topics]);

  const topicFaqs = useMemo(
    () => (activeTopic ? buildDiagnosticTopicFaqItems(activeTopic) : []),
    [activeTopic],
  );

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

  async function handleShareTopic(topic: DiagnosticTopic) {
    const shareUrl = `${window.location.origin}${buildDiagnosticPath(topic.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // Clipboard API unavailable
    }
  }

  function handleTopicLinkClick(e: React.MouseEvent, topicId: string) {
    if (!isPlainLeftClick(e)) return;
    e.preventDefault();
    onSelectTopic?.(topicId);
  }

  function handleHubLinkClick(e: React.MouseEvent) {
    if (!isPlainLeftClick(e)) return;
    e.preventDefault();
    onSelectTopic?.(null);
  }

  // Dedicated SEO Diagnostic Topic Page (/diagnostics/:topicId)
  if (activeTopic) {
    return (
      <article className="space-y-8 pb-16 max-w-5xl mx-auto">
        {/* Breadcrumb Navigation matching BreadcrumbList JSON-LD */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
          <a
            href="/"
            onClick={(e) => {
              if (!isPlainLeftClick(e) || !onNavigateHome) return;
              e.preventDefault();
              onNavigateHome();
            }}
            className="hover:text-white transition-colors"
          >
            Home
          </a>
          <ChevronRight className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
          <a
            href="/diagnostics"
            onClick={handleHubLinkClick}
            className="hover:text-white transition-colors"
          >
            Diagnostic Center
          </a>
          <ChevronRight className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
          <span className="text-slate-200 font-medium" aria-current="page">
            {activeTopic.title}
          </span>
        </nav>

        {/* Main Diagnostic Page Card */}
        <div className="bg-[#131720] border border-white/10 rounded-3xl p-5 sm:p-8 lg:p-10 space-y-8">
          <header className="space-y-4 border-b border-white/10 pb-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <a
                href="/diagnostics"
                onClick={handleHubLinkClick}
                className="inline-flex items-center gap-1.5 min-h-[38px] text-xs font-medium text-slate-300 hover:text-[#F97316] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                All Diagnostic Topics
              </a>

              <button
                type="button"
                onClick={() => handleShareTopic(activeTopic)}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#0B0D10] hover:bg-[#1D2432] border border-white/10 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Link copied
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" />
                    Share guide
                  </>
                )}
              </button>
            </div>

            <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
              <span className={severityTextClass(activeTopic.severity)}>
                {activeTopic.severity}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeTopic.difficulty}</span>
              <span aria-hidden="true">·</span>
              <span>{activeTopic.estimatedTime}</span>
              <span aria-hidden="true">·</span>
              <span>{activeTopic.component}</span>
              {activeTopic.warningLight && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Light: {activeTopic.warningLight}</span>
                </>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
              {activeTopic.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
              {activeTopic.description} Results below are practical troubleshooting guidance—not
              confirmed diagnoses. Always verify with inspection or testing before replacing parts.
            </p>
          </header>

          {/* Safety Warning */}
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-xs font-semibold text-rose-200">Safety Precaution</h2>
              <p className="text-xs sm:text-sm text-rose-100/90 leading-relaxed">
                {activeTopic.safetyWarning}
              </p>
            </div>
          </div>

          {/* Symptoms & Possible Causes */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-white">Symptoms to Look For</h2>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                {activeTopic.symptomsToLookFor.map((s) => (
                  <li key={s} className="flex items-start gap-2">
                    <span className="text-[#F97316] mt-0.5">•</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-white">
                Common Possible Causes{' '}
                <span className="text-xs font-normal text-slate-400">(Not Confirmed)</span>
              </h2>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                {activeTopic.possibleCauses.map((c) => (
                  <li key={c} className="flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">•</span>
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Diagnostic Steps (with #step-N anchors matching HowToStep schema) */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-white">Recommended Diagnostic Steps</h2>
            <ol className="space-y-2.5">
              {activeTopic.diagnosticSteps.map((step, i) => (
                <li
                  key={step}
                  id={`step-${i + 1}`}
                  className="flex items-start gap-3.5 p-3.5 sm:p-4 rounded-xl bg-[#0B0D10] border border-white/10 text-xs sm:text-sm text-slate-200 leading-relaxed scroll-mt-24"
                >
                  <span className="font-mono text-xs font-semibold text-[#F97316] tabular-nums shrink-0 pt-0.5">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Possible Repairs, Tools & Linked OBD-II Codes */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
            <div className="space-y-2.5">
              <h2 className="text-base font-semibold text-white inline-flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-[#F97316]" />
                Possible Repairs
              </h2>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                {activeTopic.possibleRepairs.map((r) => (
                  <li key={r}>• {r}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-white">Tools Commonly Needed</h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {activeTopic.toolsRequired.join(' · ')}
              </p>
              {activeTopic.sampleCodes.length > 0 && (
                <div className="pt-2 space-y-2">
                  <div className="text-xs font-semibold text-slate-400">
                    Related OBD-II Trouble Codes
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeTopic.sampleCodes.map((code) => (
                      <a
                        key={code}
                        href={buildObdCodePath(code)}
                        onClick={(e) => {
                          if (!isPlainLeftClick(e)) return;
                          e.preventDefault();
                          onOpenObdCode(code);
                        }}
                        className="inline-flex items-center min-h-[36px] px-3 rounded-lg bg-[#0B0D10] hover:bg-[#1D2432] border border-blue-500/30 font-mono text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors"
                      >
                        {code}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* When to see a pro */}
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-xs font-semibold text-amber-200">
                When Professional Diagnosis Is Necessary
              </h2>
              <p className="text-xs sm:text-sm text-amber-100/85 leading-relaxed">
                {activeTopic.whenToSeePro}
              </p>
            </div>
          </div>

          {/* Visible FAQ Section matching FAQPage JSON-LD 1:1 */}
          <section className="space-y-3 pt-2 border-t border-white/10">
            <h2 className="text-base font-semibold text-white inline-flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-blue-400" />
              Frequently Asked Questions
            </h2>
            <div className="space-y-3">
              {topicFaqs.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-2xl bg-[#0B0D10] border border-white/10 p-4"
                >
                  <summary className="text-sm font-semibold text-white cursor-pointer list-none flex items-center justify-between gap-3">
                    <span>{faq.question}</span>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 transition-transform group-open:rotate-90" />
                  </summary>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mt-3">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </section>

          {/* Save to My Garage */}
          <section className="rounded-2xl bg-[#0B0D10] border border-white/10 p-4 sm:p-5 space-y-3">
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
          </section>

          {/* Related Guides */}
          {relatedGuides.length > 0 && (
            <section className="space-y-3 pt-2 border-t border-white/10">
              <h2 className="text-base font-semibold text-white inline-flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-emerald-400" />
                Related Repair Guides
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {relatedGuides.map((g) => (
                  <a
                    key={g.id}
                    href={buildGuidePath(g.id)}
                    onClick={(e) => {
                      if (!isPlainLeftClick(e)) return;
                      e.preventDefault();
                      onOpenGuide(g);
                    }}
                    className="text-left p-3.5 rounded-xl bg-[#0B0D10] hover:bg-[#1D2432] border border-white/10 flex items-center justify-between gap-3 transition-colors"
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
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Cross-Link Other Diagnostic Topics */}
        {otherTopics.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-white">Explore Other Diagnostic Guides</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {otherTopics.map((topic) => (
                <a
                  key={topic.id}
                  href={buildDiagnosticPath(topic.id)}
                  onClick={(e) => handleTopicLinkClick(e, topic.id)}
                  className="group bg-[#131720] hover:bg-[#191F2C] border border-white/10 rounded-2xl p-4 flex flex-col justify-between gap-2 transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <span className={severityTextClass(topic.severity)}>{topic.severity}</span>
                      <span aria-hidden="true">·</span>
                      <span>{topic.component}</span>
                    </div>
                    <div className="text-sm font-semibold text-white group-hover:text-[#F97316] transition-colors">
                      {topic.title}
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-2">{topic.description}</p>
                  </div>
                  <div className="text-xs font-medium text-blue-400 inline-flex items-center gap-1 pt-1">
                    <span>Open guide</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}
      </article>
    );
  }

  // Diagnostic Center Hub Page (/diagnostics)
  return (
    <div className="space-y-8 pb-16">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-400">
        <a
          href="/"
          onClick={(e) => {
            if (!isPlainLeftClick(e) || !onNavigateHome) return;
            e.preventDefault();
            onNavigateHome();
          }}
          className="hover:text-white transition-colors"
        >
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
        <span className="text-slate-200 font-medium" aria-current="page">
          Diagnostic Center
        </span>
      </nav>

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
              Choose a dedicated diagnostic guide below to review possible causes, safety guidance,
              step-by-step inspection checks, and matching repair guides. Results are troubleshooting
              guidance—not confirmed diagnoses.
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
              <a
                key={code}
                href={buildObdCodePath(code)}
                onClick={(e) => {
                  if (!isPlainLeftClick(e)) return;
                  e.preventDefault();
                  onOpenObdCode(code);
                }}
                className="text-left p-3.5 rounded-xl bg-[#0B0D10] hover:bg-[#1D2432] border border-white/10 transition-colors"
              >
                <div className="font-mono text-sm font-semibold text-blue-400">{code}</div>
                <div className="text-xs text-slate-300 mt-1 line-clamp-2">{desc}</div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Warning Lights Strip (crawlable links to dedicated diagnostic pages) */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-300">Start From a Warning Light</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {WARNING_LIGHTS.map((light) => (
            <a
              key={light.id}
              href={buildDiagnosticPath(light.topicId)}
              onClick={(e) => handleTopicLinkClick(e, light.topicId)}
              className="text-left p-3 rounded-xl border bg-[#131720] hover:bg-[#1D2432] border-white/10 text-slate-200 transition-colors"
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
            </a>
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

      {/* Directory Grid of Dedicated Diagnostic Pages */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white">Diagnostic Guides</h2>
          <span className="text-xs text-slate-400 tabular-nums">
            {filteredTopics.length} {filteredTopics.length === 1 ? 'guide' : 'guides'}
          </span>
        </div>

        {filteredTopics.length === 0 ? (
          <div className="bg-[#131720] border border-white/10 rounded-2xl p-8 text-sm text-slate-400 text-center">
            No diagnostic topics match your search. Try clearing filters or searching an OBD-II code.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTopics.map((topic) => (
              <a
                key={topic.id}
                href={buildDiagnosticPath(topic.id)}
                onClick={(e) => handleTopicLinkClick(e, topic.id)}
                className="group bg-[#131720] hover:bg-[#191F2C] border border-white/10 hover:border-[#F97316]/50 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-1.5">
                    <span className={severityTextClass(topic.severity)}>{topic.severity}</span>
                    <span aria-hidden="true">·</span>
                    <span>{topic.component}</span>
                    <span aria-hidden="true">·</span>
                    <span>{topic.estimatedTime}</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-[#F97316] transition-colors">
                    {topic.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed line-clamp-3">
                    {topic.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-slate-400 truncate">
                    {topic.sampleCodes.slice(0, 3).join(' · ') || topic.difficulty}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-blue-400 group-hover:text-blue-300 shrink-0">
                    <span>Open guide</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Car,
  CheckCircle2,
  DollarSign,
  Flag,
  Gauge,
  HelpCircle,
  Printer,
  Search,
  Sparkles,
  Star,
  Trophy,
  Wrench,
  X,
} from 'lucide-react';
import type { ActiveTab } from './Header';

interface OnboardingTourModalProps {
  open: boolean;
  isSignedIn: boolean;
  username: string;
  isEmailVerified: boolean;
  onClose: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenPostFix: () => void;
  onOpenAuth: () => void;
}

interface TourStep {
  id: 'lookup' | 'guides' | 'community' | 'garage';
  shortLabel: string;
  badgeText: string;
  title: string;
  subtitle: string;
  encouragement: string;
  icon: React.ComponentType<{ className?: string }>;
  highlights: Array<{
    title: string;
    detail: string;
  }>;
  actionLabel: string;
  actionType: 'tab' | 'post' | 'auth';
  targetTab?: ActiveTab;
}

const SAMPLE_DECODER: Record<
  string,
  { code: string; issue: string; cause: string; time: string }
> = {
  P0300: {
    code: 'P0300 · Random Misfire',
    issue: 'Rough cold start & flashing CEL',
    cause: 'Ignition coils or fouled spark plugs',
    time: '30–60 mins DIY',
  },
  P0556: {
    code: 'P0556 · Brake Booster Sensor',
    issue: 'Hard pedal or vacuum warning',
    cause: 'Check valve hose or pressure sensor',
    time: '15–30 mins DIY',
  },
  IDLE: {
    code: 'Symptom · Hunting Idle',
    issue: 'RPM surges at stoplights',
    cause: 'PCV diaphragm tear or vacuum leak',
    time: '30–60 mins DIY',
  },
};

const TOUR_STEPS: TourStep[] = [
  {
    id: 'lookup',
    shortLabel: '1. Find Fixes',
    badgeText: 'Pit Stop 1 · Diagnose Fast',
    title: 'Pick Your Ride & Decode What’s Wrong',
    subtitle:
      'Skip endless forum threads—jump straight to real fixes organized by your exact car, symptom, or check-engine code.',
    encouragement: 'Tap a sample button below to test the quick decoder!',
    icon: Search,
    highlights: [
      {
        title: 'Clean Vehicles Dropdown',
        detail:
          'Choose your year, make, and model in one tap to see every common failure grouped by Engine, Brakes, Electrical, and more.',
      },
      {
        title: 'Built-In OBD2 Code Decoder',
        detail:
          'Got a scanner code? Open OBD2 Codes to look up what it means and jump straight to proven fixes.',
      },
    ],
    actionLabel: 'Explore Vehicle Lookup',
    actionType: 'tab',
    targetTab: 'lookup',
  },
  {
    id: 'guides',
    shortLabel: '2. Wrench It',
    badgeText: 'Pit Stop 2 · Garage-Ready Guides',
    title: 'Steps, Torque Specs & Shop Printouts',
    subtitle:
      'Every guide is built to work smoothly on your phone under the hood—or printed clean on paper for your workbench.',
    encouragement: 'Try checking off the two practice steps below!',
    icon: BookOpen,
    highlights: [
      {
        title: 'Tap-Off Step Checklists & Torque Callouts',
        detail:
          'Check off steps as you turn wrenches, inspect high-res reference photos, and verify fastener torque specs at a glance.',
      },
      {
        title: 'Offline Guides & Print Shop Sheet',
        detail:
          'Save guides for offline garage access or print a clean black-and-white sheet before your hands get greasy.',
      },
    ],
    actionLabel: 'Browse Repair Guides',
    actionType: 'tab',
    targetTab: 'guides',
  },
  {
    id: 'community',
    shortLabel: '3. Save & Share',
    badgeText: 'Pit Stop 3 · Win Together',
    title: 'Save Cash, Ask Crew & Share Your Fixes',
    subtitle:
      'Stumped on a rattle? Ask in Needs Help. Fixed something yourself? Post a guide with photos and earn Reputation!',
    encouragement: 'Test how DIY wins add up in WrenchItGuide below!',
    icon: DollarSign,
    highlights: [
      {
        title: 'Track Real DIY Savings (My Wallet)',
        detail:
          'Log how much you saved doing a repair yourself instead of paying shop labor—and see what the community saved.',
      },
      {
        title: 'Needs Help Q&A & Post a Fix',
        detail:
          'Upload up to 10 photos (auto-resized, compressed & GPS-stripped) and share exact tools and part numbers.',
      },
    ],
    actionLabel: 'Check Needs Help Q&A',
    actionType: 'tab',
    targetTab: 'needs-help',
  },
  {
    id: 'garage',
    shortLabel: '4. Your Garage',
    badgeText: 'Pit Stop 4 · Make It Yours',
    title: 'Park Your Cars in My Garage',
    subtitle:
      'Keep your daily driver and project builds one tap away, and earn your DIYer or Certified Mechanic badge.',
    encouragement: 'Pick a badge style below—you can switch anytime!',
    icon: Car,
    highlights: [
      {
        title: 'Instant Garage-to-Fix Matching',
        detail:
          'Save vehicles with nicknames and mileage. Adding a new car links it straight to the catalog so you can post fixes right away.',
      },
      {
        title: 'Your Workshop Reputation',
        detail:
          'Every 4–5 star rating, Helpful vote, and accepted Needs Help answer boosts your reputation across WrenchItGuide.',
      },
    ],
    actionLabel: 'Open My Garage',
    actionType: 'tab',
    targetTab: 'garage',
  },
];

export function OnboardingTourModal({
  open,
  isSignedIn,
  username,
  isEmailVerified,
  onClose,
  onNavigateTab,
  onOpenPostFix,
  onOpenAuth,
}: OnboardingTourModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const [stepIndex, setStepIndex] = useState(0);

  // Interactive mini-playground states
  const [selectedDemoCode, setSelectedDemoCode] = useState<string | null>(null);
  const [checkedPracticeSteps, setCheckedPracticeSteps] = useState<Record<number, boolean>>({
    1: false,
    2: false,
  });
  const [demoSavingsLogged, setDemoSavingsLogged] = useState(0);
  const [demoRepEarned, setDemoRepEarned] = useState(0);
  const [demoRole, setDemoRole] = useState<'DIYer' | 'Mechanic'>('DIYer');
  const [visitedStops, setVisitedStops] = useState<Record<number, boolean>>({ 0: true });

  useEffect(() => {
    if (open) {
      setStepIndex(0);
      setVisitedStops({ 0: true });
      setSelectedDemoCode(null);
      setCheckedPracticeSteps({ 1: false, 2: false });
      setDemoSavingsLogged(0);
      setDemoRepEarned(0);
    }
  }, [open]);

  useEffect(() => {
    setVisitedStops((prev) => ({ ...prev, [stepIndex]: true }));
  }, [stepIndex]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const currentStep = TOUR_STEPS[stepIndex];
  const StepIcon = currentStep.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const visitedCount = Object.keys(visitedStops).length;
  const progressPct = Math.round(((stepIndex + 1) / TOUR_STEPS.length) * 100);
  const practiceDoneCount =
    (checkedPracticeSteps[1] ? 1 : 0) + (checkedPracticeSteps[2] ? 1 : 0);

  function handleJumpToTool() {
    onClose();
    if (currentStep.actionType === 'post') {
      onOpenPostFix();
    } else if (currentStep.actionType === 'auth') {
      onOpenAuth();
    } else if (currentStep.targetTab) {
      onNavigateTab(currentStep.targetTab);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-tour-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[#131720] border border-white/15 rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Greeting & Pit-Lane Progress */}
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-[#F97316] tabular-nums">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {currentStep.badgeText} · {stepIndex + 1}/{TOUR_STEPS.length}
                </span>
              </div>
              <h2
                id="onboarding-tour-title"
                className="text-xl sm:text-2xl font-bold text-white leading-tight"
              >
                {isSignedIn
                  ? `Welcome to the Bay, ${username}!`
                  : 'Welcome to WrenchItGuide — Let’s Pop the Hood!'}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close quick tutorial"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Animated Progress Bar */}
          <div className="space-y-1.5">
            <div className="h-2 w-full rounded-full bg-[#0B0D10] border border-white/10 overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-[#F97316] to-amber-400"
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25 }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
              <span>30-second interactive tour</span>
              <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                <Trophy className="w-3 h-3 text-amber-400" />
                {visitedCount}/{TOUR_STEPS.length} stops explored
              </span>
            </div>
          </div>
        </div>

        {/* Email Verification Reminder for New Email/Password Accounts */}
        {isSignedIn && !isEmailVerified && (
          <div className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                We sent a verification link to your inbox. Verify your email whenever you are ready to post guides, vote, or ask questions.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigateTab('profile');
              }}
              className="text-xs font-semibold text-amber-300 hover:text-white underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Verify in Profile
            </button>
          </div>
        )}

        {/* Interactive Step Tabs */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#0B0D10] rounded-xl border border-white/10"
          role="tablist"
          aria-label="Tutorial sections"
        >
          {TOUR_STEPS.map((step, idx) => {
            const active = idx === stepIndex;
            const seen = Boolean(visitedStops[idx]);
            return (
              <button
                key={step.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStepIndex(idx)}
                className={`min-h-[40px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap truncate transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  active
                    ? 'bg-[#1D2432] text-white border border-[#F97316]/50'
                    : seen
                      ? 'text-slate-200 hover:text-white hover:bg-white/[0.04]'
                      : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>{step.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Active Step Card + Interactive Mini-Challenge */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep.id}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.18 }}
            className="bg-[#0B0D10] border border-white/10 rounded-xl p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#F97316]/15 border border-[#F97316]/30 flex items-center justify-center shrink-0">
                <StepIcon className="w-5 h-5 text-[#F97316]" />
              </div>
              <div className="space-y-1 min-w-0">
                <h3 className="text-base sm:text-lg font-semibold text-white">
                  {currentStep.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  {currentStep.subtitle}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-white/10">
              {currentStep.highlights.map((item) => (
                <div key={item.title} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="text-xs sm:text-sm font-semibold text-slate-100">
                      {item.title}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Interactive Mini-Playground */}
            <div className="rounded-xl bg-[#131720] border border-[#F97316]/25 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#F97316]">
                  Try It Right Here
                </span>
                <span className="text-[11px] text-slate-400">{currentStep.encouragement}</span>
              </div>

              {currentStep.id === 'lookup' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(SAMPLE_DECODER).map(([key, item]) => {
                      const picked = selectedDemoCode === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setSelectedDemoCode(key)}
                          className={`min-h-[36px] px-3 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                            picked
                              ? 'bg-[#F97316] border-[#F97316] text-slate-950'
                              : 'bg-[#0B0D10] border-white/15 text-slate-200 hover:border-blue-400/60'
                          }`}
                        >
                          {item.code.split(' · ')[0]}
                        </button>
                      );
                    })}
                  </div>
                  {selectedDemoCode && (
                    <div className="rounded-lg bg-[#0B0D10] border border-emerald-500/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-semibold text-emerald-300">
                          {SAMPLE_DECODER[selectedDemoCode].code}
                        </div>
                        <div className="text-slate-300">
                          Likely fix: {SAMPLE_DECODER[selectedDemoCode].cause}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 rounded-md">
                        {SAMPLE_DECODER[selectedDemoCode].time}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {currentStep.id === 'guides' && (
                <div className="space-y-2">
                  {[
                    { num: 1, text: 'Unplug ignition coil harness & blow out dust' },
                    { num: 2, text: 'Torque coil retaining bolt cleanly', torque: '10 Nm' },
                  ].map((s) => {
                    const checked = Boolean(checkedPracticeSteps[s.num]);
                    return (
                      <button
                        key={s.num}
                        type="button"
                        onClick={() =>
                          setCheckedPracticeSteps((prev) => ({ ...prev, [s.num]: !prev[s.num] }))
                        }
                        className={`w-full text-left px-3 py-2.5 rounded-lg border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          checked
                            ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                            : 'bg-[#0B0D10] border-white/10 text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                              checked
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-[#1D2432] text-slate-300'
                            }`}
                          >
                            {checked ? '✓' : s.num}
                          </span>
                          <span className={`text-xs truncate ${checked ? 'line-through opacity-80' : ''}`}>
                            {s.text}
                          </span>
                        </div>
                        {s.torque && (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-amber-300 shrink-0">
                            <Gauge className="w-3 h-3" />
                            {s.torque}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {practiceDoneCount === 2 && (
                    <div className="text-xs font-medium text-emerald-300 flex items-center gap-1.5 pt-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Nice! Check off steps just like that in every WrenchItGuide guide.
                    </div>
                  )}
                </div>
              )}

              {currentStep.id === 'community' && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDemoSavingsLogged((n) => n + 220)}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <DollarSign className="w-3.5 h-3.5" />
                      Log $220 DIY Win
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoRepEarned((n) => n + 15)}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] border border-white/15 text-amber-300 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      Vote 5★ Helpful (+15 Rep)
                    </button>
                  </div>
                  {(demoSavingsLogged > 0 || demoRepEarned > 0) && (
                    <div className="flex flex-wrap items-center gap-4 rounded-lg bg-[#0B0D10] border border-white/10 px-3 py-2 text-xs tabular-nums">
                      <span className="text-emerald-300 font-semibold">
                        Wallet Saved: ${demoSavingsLogged}
                      </span>
                      <span className="text-amber-300 font-semibold">
                        Mechanic Rep: +{demoRepEarned} pts
                      </span>
                    </div>
                  )}
                </div>
              )}

              {currentStep.id === 'garage' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    {(['DIYer', 'Mechanic'] as const).map((role) => {
                      const active = demoRole === role;
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => setDemoRole(role)}
                          className={`min-h-[44px] px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1D2432] border-[#F97316] text-white'
                              : 'bg-[#0B0D10] border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          <div className="text-xs font-semibold">
                            {role === 'DIYer' ? 'Weekend DIYer' : 'Actual Mechanic'}
                          </div>
                          <div className="text-[11px] opacity-80">
                            {role === 'DIYer'
                              ? 'Learning & saving on repairs'
                              : 'Sharing shop experience'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-xs text-slate-300">
                    Your profile badge preview:{' '}
                    <span className="font-semibold text-[#F97316]">
                      {demoRole === 'DIYer' ? 'DIYer' : 'Actual Mechanic'}
                    </span>{' '}
                    — ready to save vehicles &amp; post fixes!
                  </div>
                </div>
              )}
            </div>

            {/* Quick Feature Legend Strip */}
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Printer className="w-3.5 h-3.5 text-blue-400" />
                Print Shop Sheets
              </span>
              <span className="inline-flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-emerald-400" />
                Needs Help Q&amp;A
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-slate-400" />
                Community Verified
              </span>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            {!isFirst ? (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white whitespace-nowrap transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl bg-[#0B0D10] hover:bg-white/5 border border-white/10 text-xs font-medium text-slate-300 whitespace-nowrap transition-colors cursor-pointer"
              >
                Skip for Now
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isSignedIn && isLast ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                Sign Up Free
              </button>
            ) : (
              <button
                type="button"
                onClick={handleJumpToTool}
                className="min-h-[44px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-xs font-semibold text-blue-300 whitespace-nowrap transition-colors cursor-pointer"
              >
                {currentStep.actionLabel}
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                Next Stop
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                Start Wrenching!
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

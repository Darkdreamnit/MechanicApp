import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Car,
  CheckCircle2,
  Flag,
  Gauge,
  Printer,
  Search,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import type { ActiveTab } from './Header';

interface OnboardingTourModalProps {
  open: boolean;
  username: string;
  isEmailVerified: boolean;
  onClose: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenPostFix: () => void;
}

interface TourStep {
  id: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  highlights: Array<{
    title: string;
    detail: string;
  }>;
  actionLabel: string;
  actionType: 'tab' | 'post';
  targetTab?: ActiveTab;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'lookup',
    shortLabel: '1. Lookup',
    title: 'Vehicle Lookup & Common Problems',
    subtitle: 'Find your exact car and inspect known issues organized by system.',
    icon: Search,
    highlights: [
      {
        title: 'Filter by Year, Make & Model',
        detail:
          'Use the search bar or dropdown filters on the Lookup tab to pull up your engine and trim.',
      },
      {
        title: 'Dedicated OBD2 Codes & Symptoms',
        detail:
          'Open the OBD2 Codes tab to decode check-engine lights like P0556 or P0300, or filter by symptoms inside Lookup.',
      },
      {
        title: 'Add Missing Cars or Issues',
        detail:
          'If your car or symptom is not listed yet, use Add Vehicle or Add Missing Problem so others can contribute fixes.',
      },
    ],
    actionLabel: 'Open Vehicle Lookup',
    actionType: 'tab',
    targetTab: 'lookup',
  },
  {
    id: 'guides',
    shortLabel: '2. Guides & Print',
    title: 'Step Checklists, Torque Specs & Shop Sheets',
    subtitle: 'Built to read cleanly with greasy hands under the hood or on paper.',
    icon: BookOpen,
    highlights: [
      {
        title: 'Interactive Step Checklists',
        detail:
          'Tap any numbered step box in a repair guide to check off completed work as you go.',
      },
      {
        title: 'Torque Spec Quick Reference',
        detail:
          'Guides highlight fastener torque specs inline on each step and in a consolidated reference card.',
      },
      {
        title: 'Print Shop Sheet & Q&A',
        detail:
          'Click Print Shop Sheet for a clean black-on-white garage printout, ask follow-up questions, or flag bad info.',
      },
    ],
    actionLabel: 'Browse Repair Guides',
    actionType: 'tab',
    targetTab: 'guides',
  },
  {
    id: 'post',
    shortLabel: '3. Post a Fix',
    title: 'Share Repair Guides & Build Reputation',
    subtitle: 'Document the exact tools, part numbers, and photos that solved the job.',
    icon: Wrench,
    highlights: [
      {
        title: 'Post a Fix Anywhere',
        detail:
          'Tap the orange Post a Fix button in the header to pick a vehicle, link a problem, and list tools & OEM part numbers.',
      },
      {
        title: 'Upload Reference Photos',
        detail:
          'Attach before-and-after shots or connector locations with short captions under each image.',
      },
      {
        title: 'Earn Reputation Score',
        detail:
          'Other verified members can rate your guide 1–5 stars and vote Helpful, raising your profile reputation.',
      },
    ],
    actionLabel: 'Try Post a Fix',
    actionType: 'post',
  },
  {
    id: 'garage',
    shortLabel: '4. My Garage',
    title: 'My Garage & Mechanic Profile',
    subtitle: 'Keep your vehicles one click away and manage your shop credentials.',
    icon: Car,
    highlights: [
      {
        title: 'Save Your Vehicles',
        detail:
          'Add your daily driver or project cars to My Garage with nicknames and current mileage for instant problem lookup.',
      },
      {
        title: 'Update Role & Certifications',
        detail:
          'Visit your Profile anytime to update your DIYer / Actual Mechanic status, ASE or OEM certifications, and shop bio.',
      },
      {
        title: 'Track Your Contributions',
        detail:
          'Every repair guide you publish and every helpful upvote is tracked automatically on your public profile.',
      },
    ],
    actionLabel: 'Open My Garage',
    actionType: 'tab',
    targetTab: 'garage',
  },
];

export function OnboardingTourModal({
  open,
  username,
  isEmailVerified,
  onClose,
  onNavigateTab,
  onOpenPostFix,
}: OnboardingTourModalProps) {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setStepIndex(0);
    }
  }, [open]);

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

  function handleJumpToTool() {
    onClose();
    if (currentStep.actionType === 'post') {
      onOpenPostFix();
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
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Greeting & Close */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-mono text-[#F97316] tabular-nums">
              Quick Start Guide · Step {stepIndex + 1} of {TOUR_STEPS.length}
            </div>
            <h2
              id="onboarding-tour-title"
              className="text-xl sm:text-2xl font-bold text-white leading-tight"
            >
              Welcome to TorqueBay, {username}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick tutorial"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Email Verification Reminder for New Email/Password Accounts */}
        {!isEmailVerified && (
          <div className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                We sent a verification link to your inbox. Verify your email whenever you are ready to post guides, vote, or flag content.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigateTab('profile');
              }}
              className="text-xs font-semibold text-amber-300 hover:text-white underline whitespace-nowrap shrink-0"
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
            return (
              <button
                key={step.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStepIndex(idx)}
                className={`min-h-[40px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap truncate transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1D2432] text-white border border-white/15'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {step.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Active Tool Card */}
        <div className="bg-[#0B0D10] border border-white/10 rounded-xl p-4 sm:p-5 space-y-4">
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

          <div className="space-y-3 pt-2 border-t border-white/10">
            {currentStep.highlights.map((item) => (
              <div key={item.title} className="flex items-start gap-3">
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

          {/* Quick Icon Legend Strip for Step 2 (Guides) or Step 3 (Post) */}
          {currentStep.id === 'guides' && (
            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-[#F97316]" />
                Torque Specs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Printer className="w-3.5 h-3.5 text-blue-400" />
                Print Shop Sheet
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-slate-400" />
                Flag Inaccurate Steps
              </span>
            </div>
          )}

          {currentStep.id === 'post' && (
            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-[#F97316]" />
                Tools &amp; Part Numbers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 text-amber-400" />
                1–5 Star Ratings &amp; Helpful Votes
              </span>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            {!isFirst ? (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white whitespace-nowrap transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl bg-[#0B0D10] hover:bg-white/5 border border-white/10 text-xs font-medium text-slate-300 whitespace-nowrap transition-colors"
              >
                Skip Tour
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleJumpToTool}
              className="min-h-[44px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] border border-white/10 text-xs font-semibold text-blue-300 whitespace-nowrap transition-colors"
            >
              {currentStep.actionLabel}
            </button>

            {!isLast ? (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold whitespace-nowrap transition-colors"
              >
                Next
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold whitespace-nowrap transition-colors"
              >
                Start Exploring
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

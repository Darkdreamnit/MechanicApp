import React, { useEffect, useState } from 'react';
import { AlertTriangle, Camera, FileText, ShieldAlert, ShieldCheck, X } from 'lucide-react';

export type LegalModalSection = 'safety' | 'privacy';

interface LegalSafetyModalProps {
  open: boolean;
  initialSection?: LegalModalSection;
  onClose: () => void;
}

export function LegalSafetyModal({
  open,
  initialSection = 'safety',
  onClose,
}: LegalSafetyModalProps) {
  const [section, setSection] = useState<LegalModalSection>(initialSection);

  useEffect(() => {
    if (open) {
      setSection(initialSection);
    }
  }, [open, initialSection]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-safety-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90dvh] overflow-y-auto bg-[#131720] border border-white/15 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#F97316]">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>WrenchItGuide Community Guidelines</span>
            </div>
            <h2
              id="legal-safety-modal-title"
              className="text-xl font-bold text-white leading-tight"
            >
              DIY Safety, Terms &amp; Privacy
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Safety, Terms and Privacy dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B0D10] rounded-xl border border-white/10"
          role="tablist"
          aria-label="Safety and Privacy sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === 'safety'}
            onClick={() => setSection('safety')}
            className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              section === 'safety'
                ? 'bg-[#1D2432] text-white border border-[#F97316]/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>Safety &amp; Terms</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'privacy'}
            onClick={() => setSection('privacy')}
            className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              section === 'privacy'
                ? 'bg-[#1D2432] text-white border border-blue-400/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
            <span>Privacy &amp; Photos</span>
          </button>
        </div>

        {section === 'safety' ? (
          <div className="divide-y divide-white/10 text-xs sm:text-sm text-slate-300">
            <section className="pb-4 space-y-2.5">
              <div className="flex items-center gap-2 text-amber-300 font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <h3>Work at Your Own Risk — Essential Garage Safety</h3>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Automotive repair involves heavy components, pressurized fluids, high electrical
                currents, and hazardous systems. Guides on WrenchItGuide are shared by community
                members for informational reference and do not replace certified factory service
                manuals or professional inspection.
              </p>
              <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-5 leading-relaxed">
                <li>
                  <strong className="text-white">Always use rated jack stands</strong> on flat,
                  solid ground with wheel chocks—never work under a vehicle supported only by a
                  hydraulic or scissor jack.
                </li>
                <li>
                  <strong className="text-white">Disconnect the negative battery terminal</strong>{' '}
                  before touching electrical connectors, starters, alternators, or SRS/airbag
                  components.
                </li>
                <li>
                  <strong className="text-white">Wait for hot parts &amp; pressure to drop</strong>{' '}
                  before opening coolant caps, fuel lines, or exhaust hardware, and wear ANSI eye
                  protection and gloves.
                </li>
                <li>
                  <strong className="text-white">Verify critical fasteners &amp; brakes</strong>{' '}
                  with a calibrated torque wrench and test brake/steering feel safely at low speed
                  before entering traffic.
                </li>
              </ul>
            </section>

            <section className="pt-4 space-y-2">
              <div className="flex items-center gap-2 text-white font-semibold">
                <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                <h3>Terms of Use</h3>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-400 list-disc pl-5 leading-relaxed">
                <li>
                  You assume full responsibility for any repair, tool use, part fitment, or
                  diagnostic decision made using content on WrenchItGuide.
                </li>
                <li>
                  WrenchItGuide and its contributors are not liable for personal injury, vehicle
                  damage, voided warranties, or parts/labor costs.
                </li>
                <li>
                  Community posts must be your own original work or photos—no copyrighted service
                  manuals, spam, harassment, or unsafe shortcuts. Moderators may edit or remove
                  flagged content.
                </li>
              </ul>
            </section>
          </div>
        ) : (
          <div className="divide-y divide-white/10 text-xs sm:text-sm text-slate-300">
            <section className="pb-4 space-y-2">
              <div className="flex items-center gap-2 text-blue-300 font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <h3>Account &amp; Garage Data</h3>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-400 list-disc pl-5 leading-relaxed">
                <li>
                  Your email address is kept private for authentication and account security—only
                  your chosen display name, bio, badges, and public posts appear to other users.
                </li>
                <li>
                  Saved vehicles, odometer mileage, service logbook entries, and vehicle follow
                  alerts are scoped strictly to your signed-in account.
                </li>
                <li>
                  Offline saved guides and display preferences are stored locally in your browser so
                  they work even without garage cell reception.
                </li>
              </ul>
            </section>

            <section className="pt-4 space-y-2">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                <Camera className="w-4 h-4 shrink-0" />
                <h3>How Uploaded Repair Photos Are Handled</h3>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-400 list-disc pl-5 leading-relaxed">
                <li>
                  Every repair photo is automatically resized, compressed, and stripped of camera
                  EXIF/GPS location metadata in your browser before upload.
                </li>
                <li>
                  Uploaded photos belong to your repair guides and may be removed anytime by
                  editing or deleting your guide (or by moderators if reported).
                </li>
              </ul>
            </section>
          </div>
        )}

        <div className="flex items-center justify-end pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-orange-500 text-xs font-semibold text-slate-950 transition-colors cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}

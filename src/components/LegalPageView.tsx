import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Database,
  FileText,
  Lock,
  Mail,
  Scale,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

export type LegalPageType = 'terms' | 'privacy';

const CONTACT_EMAIL = 'wrenchitguide@gmail.com';
const LAST_UPDATED = 'December 20, 2026';

interface LegalPageViewProps {
  page: LegalPageType;
  onNavigatePage: (page: LegalPageType) => void;
  onBackHome: () => void;
  termsOverride?: string;
  privacyOverride?: string;
}

export function LegalPageView({
  page,
  onNavigatePage,
  onBackHome,
  termsOverride,
  privacyOverride,
}: LegalPageViewProps) {
  const isTerms = page === 'terms';
  const activeOverride = (isTerms ? termsOverride : privacyOverride)?.trim() || '';

  function handleLegalLinkClick(
    event: React.MouseEvent<HTMLAnchorElement>,
    target: LegalPageType,
  ) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    onNavigatePage(target);
  }

  return (
    <div className="max-w-3xl mx-auto pb-12 space-y-6">
      {/* Top navigation & page switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 self-start min-h-[40px] px-3.5 rounded-xl bg-[#131720] hover:bg-[#1A202C] border border-white/10 text-xs sm:text-sm font-medium text-slate-200 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-slate-400" />
          <span>Back to WrenchItGuide</span>
        </button>

        <nav
          aria-label="Legal pages"
          className="inline-flex self-start sm:self-auto p-1 rounded-xl bg-[#131720] border border-white/10 gap-1"
        >
          <a
            href="/terms"
            onClick={(e) => handleLegalLinkClick(e, 'terms')}
            aria-current={isTerms ? 'page' : undefined}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              isTerms
                ? 'bg-[#1D2432] text-white border border-[#F97316]/50'
                : 'text-slate-400 hover:text-white border border-transparent'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-[#F97316]" />
            <span>Terms of Service</span>
          </a>
          <a
            href="/privacy"
            onClick={(e) => handleLegalLinkClick(e, 'privacy')}
            aria-current={!isTerms ? 'page' : undefined}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              !isTerms
                ? 'bg-[#1D2432] text-white border border-blue-400/50'
                : 'text-slate-400 hover:text-white border border-transparent'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
            <span>Privacy Policy</span>
          </a>
        </nav>
      </div>

      {/* Document container */}
      <article className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-8 space-y-6">
        <header className="space-y-2 pb-5 border-b border-white/10">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#F97316]">
            {isTerms ? (
              <Scale className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            )}
            <span className={isTerms ? 'text-[#F97316]' : 'text-blue-400'}>
              WrenchItGuide Legal Documentation
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {isTerms ? 'Terms of Service' : 'Privacy Policy'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Last updated: <span className="text-slate-200">{LAST_UPDATED}</span>
          </p>
        </header>

        {activeOverride ? (
          <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
            {activeOverride}
          </div>
        ) : isTerms ? (
          <TermsContent />
        ) : (
          <PrivacyContent />
        )}

        <footer className="pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
          <span>
            Questions? Email{' '}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-blue-400 hover:text-blue-300 underline underline-offset-2"
            >
              {CONTACT_EMAIL}
            </a>
          </span>
          <a
            href={isTerms ? '/privacy' : '/terms'}
            onClick={(e) => handleLegalLinkClick(e, isTerms ? 'privacy' : 'terms')}
            className="text-slate-200 hover:text-[#F97316] font-medium transition-colors"
          >
            {isTerms ? 'Read Privacy Policy →' : 'Read Terms of Service →'}
          </a>
        </footer>
      </article>
    </div>
  );
}

function TermsContent() {
  return (
    <div className="divide-y divide-white/10 text-sm text-slate-300 leading-relaxed">
      <section className="pb-5 space-y-2.5">
        <h2 className="text-base sm:text-lg font-semibold text-white">1. Acceptance of Terms</h2>
        <p>
          By accessing or using <strong className="text-white">WrenchItGuide</strong>, creating an
          account, or contributing repair guides, comments, or questions, you agree to these Terms
          of Service and our Privacy Policy. If you do not agree, please discontinue use of the
          application.
        </p>
      </section>

      <section className="py-5 space-y-3">
        <div className="flex items-center gap-2 text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <h2 className="text-base sm:text-lg font-semibold text-amber-300">
            2. Automotive DIY Safety Disclaimer — Work at Your Own Risk
          </h2>
        </div>
        <p>
          Automotive repair involves heavy equipment, pressurized systems, flammable fluids, hot
          surfaces, and high-current electrical circuits. Guides, diagnostic notes, OBD2
          descriptions, torque specs, and community answers on WrenchItGuide are provided for
          informational reference only and do not replace factory service manuals or qualified
          professional inspection.
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
          <li>
            <strong className="text-white">Always use rated jack stands</strong> on flat, solid
            ground with wheel chocks. Never work beneath a vehicle supported solely by a hydraulic
            or scissor jack.
          </li>
          <li>
            <strong className="text-white">Disconnect the negative battery terminal</strong>{' '}
            before working on electrical connectors, starters, alternators, wiring, or SRS/airbag
            systems.
          </li>
          <li>
            <strong className="text-white">Allow hot components and pressure to dissipate</strong>{' '}
            before opening cooling systems, fuel lines, or exhaust hardware, and wear appropriate
            eye protection and gloves.
          </li>
          <li>
            <strong className="text-white">Verify critical fasteners and brake/steering work</strong>{' '}
            against factory specifications using a calibrated torque wrench, and test safely at low
            speed before entering traffic.
          </li>
        </ul>
      </section>

      <section className="py-5 space-y-2.5">
        <h2 className="text-base sm:text-lg font-semibold text-white">
          3. Accounts, Verification &amp; Conduct
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            You are responsible for maintaining the confidentiality of your sign-in credentials and
            for activity performed under your account.
          </li>
          <li>
            Posting guides, adding garage vehicles, logging maintenance, rating guides, and
            uploading photos require a verified email address.
          </li>
          <li>
            Do not attempt to manipulate ratings, reputation scores, or vehicle records, impersonate
            certified technicians, or bypass access controls.
          </li>
        </ul>
      </section>

      <section className="py-5 space-y-2.5">
        <h2 className="text-base sm:text-lg font-semibold text-white">
          4. Community Content &amp; Ownership
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            You retain ownership of the original text and photos you submit to WrenchItGuide.
          </li>
          <li>
            By publishing a guide, photo, problem entry, comment, or answer to a public area of the
            app, you grant WrenchItGuide a non-exclusive, worldwide, royalty-free license to host,
            display, resize, compress, and cache that content within the service.
          </li>
          <li>
            Only upload content you have the right to share. Copyrighted factory service manuals,
            spam, self-promotion, harassment, and knowingly unsafe repair shortcuts are prohibited.
          </li>
        </ul>
      </section>

      <section className="py-5 space-y-2.5">
        <h2 className="text-base sm:text-lg font-semibold text-white">
          5. Moderation &amp; Account Suspension
        </h2>
        <p>
          Community members can flag guides or comments for review. Moderators and administrators
          may edit metadata, remove content that violates these terms or creates a safety hazard,
          revoke verification badges, or suspend accounts that abuse the platform.
        </p>
      </section>

      <section className="py-5 space-y-2.5">
        <h2 className="text-base sm:text-lg font-semibold text-white">
          6. No Warranty &amp; Limitation of Liability
        </h2>
        <p>
          WrenchItGuide is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without
          warranties of any kind, express or implied, including accuracy, completeness, or fitness
          for a particular repair. To the fullest extent permitted by law, WrenchItGuide and its
          contributors are not liable for personal injury, property or vehicle damage, voided
          warranties, diagnostic errors, or parts and labor expenses arising from your use of the
          site.
        </p>
      </section>

      <section className="pt-5 space-y-2.5">
        <h2 className="text-base sm:text-lg font-semibold text-white">7. Updates to These Terms</h2>
        <p>
          We may update these Terms of Service as WrenchItGuide evolves. Material updates will be
          reflected by changing the &ldquo;Last updated&rdquo; date above. Continued use of the
          application after changes are posted constitutes acceptance of the revised terms.
        </p>
      </section>
    </div>
  );
}

function PrivacyContent() {
  return (
    <div className="divide-y divide-white/10 text-sm text-slate-300 leading-relaxed">
      <section className="pb-5 space-y-2.5">
        <h2 className="text-base sm:text-lg font-semibold text-white">1. Overview</h2>
        <p>
          This Privacy Policy explains what information <strong className="text-white">WrenchItGuide</strong>{' '}
          collects, how it is stored and protected, and the choices available to you when you use
          our vehicle diagnostics, repair guides, and personal garage tools. We do not sell your
          personal information.
        </p>
      </section>

      <section className="py-5 space-y-3">
        <div className="flex items-center gap-2 text-blue-300">
          <Database className="w-4 h-4 shrink-0" />
          <h2 className="text-base sm:text-lg font-semibold text-white">
            2. Information We Collect
          </h2>
        </div>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong className="text-white">Account &amp; authentication info:</strong> Email address
            and verification status supplied via Google Sign-In or email/password registration.
          </li>
          <li>
            <strong className="text-white">Public profile details:</strong> Chosen display name,
            optional profile avatar, bio, account type (DIYer or Mechanic), optional certifications,
            guide count, and reputation score.
          </li>
          <li>
            <strong className="text-white">Personal garage &amp; maintenance logs:</strong> Saved
            vehicles, nicknames, odometer mileage, service history, intervals, dates, costs, and
            notes.
          </li>
          <li>
            <strong className="text-white">Community activity:</strong> Published repair guides,
            vehicle problem reports, Q&amp;A questions and answers, comments, ratings, helpful
            votes, vehicle follow subscriptions, DIY savings estimates, and content reports.
          </li>
          <li>
            <strong className="text-white">In-app notifications:</strong> Alerts tied to guides,
            comments, replies, ratings, accepted solutions, and vehicles you follow.
          </li>
        </ul>
      </section>

      <section className="py-5 space-y-3">
        <div className="flex items-center gap-2 text-emerald-300">
          <Camera className="w-4 h-4 shrink-0" />
          <h2 className="text-base sm:text-lg font-semibold text-white">
            3. Repair Photos &amp; Metadata Stripping
          </h2>
        </div>
        <p>
          Every uploaded repair photo and avatar is automatically resized, compressed, and stripped
          of camera EXIF and GPS location metadata inside your browser before it is uploaded to
          cloud storage. Uploaded guide photos are displayed publicly with their associated repair
          guide, and you can remove them anytime by editing or deleting your guide (or updating your
          profile avatar).
        </p>
      </section>

      <section className="py-5 space-y-3">
        <div className="flex items-center gap-2 text-blue-300">
          <Lock className="w-4 h-4 shrink-0" />
          <h2 className="text-base sm:text-lg font-semibold text-white">
            4. Public vs. Private Data
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
          <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-4 space-y-2">
            <div className="font-semibold text-emerald-300">Kept Private to Your Account</div>
            <ul className="list-disc pl-4 space-y-1 text-slate-300">
              <li>Email address &amp; sign-in credentials (visible only to you and verified admins)</li>
              <li>My Garage saved vehicles &amp; odometer readings</li>
              <li>Service logbook entries, costs &amp; notes</li>
              <li>In-app notifications &amp; read status</li>
              <li>Individual guide ratings/helpful vote records</li>
            </ul>
          </div>
          <div className="rounded-xl bg-[#0B0D10] border border-white/10 p-4 space-y-2">
            <div className="font-semibold text-amber-300">Visible to the Community</div>
            <ul className="list-disc pl-4 space-y-1 text-slate-300">
              <li>Username, avatar, bio, DIYer/Mechanic label &amp; badges</li>
              <li>Reputation score &amp; published guide count</li>
              <li>Repair guides, photos, vehicle problems &amp; OBD2 entries</li>
              <li>Guide comments, Needs Help questions &amp; answers</li>
              <li>Aggregated guide ratings &amp; community savings totals</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="py-5 space-y-2.5">
        <h2 className="text-base sm:text-lg font-semibold text-white">
          5. Third-Party Services &amp; Security
        </h2>
        <p>
          WrenchItGuide uses Google Firebase services (Authentication, Cloud Firestore, and Cloud
          Storage) to securely sign you in, store app records, and host uploaded repair photos, as
          well as Google Fonts for typography. Access to user and admin records is enforced by
          server-side database and storage security rules.
        </p>
      </section>

      <section className="py-5 space-y-2.5">
        <h2 className="text-base sm:text-lg font-semibold text-white">
          6. Local Browser Storage &amp; Offline Mode
        </h2>
        <p>
          To support offline garage access and fast loading, WrenchItGuide stores saved offline
          guides, cached repair images, catalog snapshots, and interface preferences (such as
          whether you have dismissed the quick tour or muted a vehicle alert) in your browser&apos;s
          local storage and cache. Clearing your browser data removes these local copies.
        </p>
      </section>

      <section className="py-5 space-y-2.5">
        <div className="flex items-center gap-2 text-blue-300">
          <UserCheck className="w-4 h-4 shrink-0" />
          <h2 className="text-base sm:text-lg font-semibold text-white">
            7. Your Choices &amp; Data Deletion
          </h2>
        </div>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            You can edit your profile details, avatar, garage vehicles, service logs, repair guides,
            and notifications directly inside the app at any time.
          </li>
          <li>
            To request complete deletion of your account and associated records, email{' '}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-blue-400 hover:text-blue-300 underline underline-offset-2"
            >
              {CONTACT_EMAIL}
            </a>{' '}
            from the email address linked to your account.
          </li>
        </ul>
      </section>

      <section className="py-5 space-y-2.5">
        <h2 className="text-base sm:text-lg font-semibold text-white">8. Children&apos;s Privacy</h2>
        <p>
          WrenchItGuide is not directed at children under 13, and we do not knowingly collect
          personal information from children under 13.
        </p>
      </section>

      <section className="pt-5 space-y-2.5">
        <div className="flex items-center gap-2 text-slate-300">
          <Mail className="w-4 h-4 shrink-0" />
          <h2 className="text-base sm:text-lg font-semibold text-white">9. Policy Updates &amp; Contact</h2>
        </div>
        <p>
          We may update this Privacy Policy periodically as features evolve; any updates will be
          posted on this page with an updated effective date. For privacy questions or requests,
          contact{' '}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="text-blue-400 hover:text-blue-300 underline underline-offset-2"
          >
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </section>
    </div>
  );
}

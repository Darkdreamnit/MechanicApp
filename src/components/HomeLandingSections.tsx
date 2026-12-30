import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Cpu,
  Edit3,
  GraduationCap,
  HelpCircle,
  Mail,
  Wrench,
} from 'lucide-react';
import {
  BRAKE_GUIDE_IMAGE_PATH,
  DIAGNOSTICS_IMAGE_PATH,
  MAINTENANCE_IMAGE_PATH,
} from '../data/catalogConstants';
import { DIAGNOSTIC_TOPICS } from '../data/diagnosticsKnowledge';
import { subscribeToNewsletter } from '../services/platformService';
import type { Article, HelpQuestion } from '../types/repair';
import type { ActiveTab } from './Header';
import type { AdSlot, HomepageSectionConfig } from '../types/adminControls';
import { buildDiagnosticPath, buildTabPath } from '../utils/seoRouting';
import { useThemeManager } from '../context/ThemeManagerContext';
import { CommunityPollsAndRequestsSection, SponsorSlotCard } from './CommunityHubWidgets';

interface HomeLandingSectionsProps {
  articles: Article[];
  helpQuestions: HelpQuestion[];
  onNavigate: (tab: ActiveTab) => void;
  onOpenArticle: (article: Article) => void;
  onOpenDiagnosticTopic: (topicId: string) => void;
  onOpenQuestion: (questionId: string) => void;
  homepageSections?: HomepageSectionConfig[];
  sponsorSlots?: AdSlot[];
  pollsEnabled?: boolean;
  newsletterEnabled?: boolean;
  userId?: string;
  username?: string;
  onRequireSignIn?: () => void;
  isAdmin?: boolean;
  onEditArticle?: (article: Article) => void;
}

const FALLBACK_IMAGES = [
  BRAKE_GUIDE_IMAGE_PATH,
  MAINTENANCE_IMAGE_PATH,
  DIAGNOSTICS_IMAGE_PATH,
];

export function HomeLandingSections({
  articles,
  helpQuestions,
  onNavigate,
  onOpenArticle,
  onOpenDiagnosticTopic,
  onOpenQuestion,
  homepageSections,
  sponsorSlots = [],
  pollsEnabled = true,
  newsletterEnabled = true,
  userId,
  username,
  onRequireSignIn,
  isAdmin = false,
  onEditArticle,
}: HomeLandingSectionsProps) {
  const { activeTheme, isManagedThemeActive } = useThemeManager();
  const [email, setEmail] = useState('');
  const [subBusy, setSubBusy] = useState(false);
  const [subSuccess, setSubSuccess] = useState<string | null>(null);
  const [subError, setSubError] = useState<string | null>(null);

  const featuredArticles = articles.slice(0, 3);
  const recentQuestions = helpQuestions.slice(0, 4);

  const isPlainClick = (e: React.MouseEvent) =>
    !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0;

  const quickActions: Array<{
    title: string;
    description: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    action: () => void;
  }> = [
    {
      title: 'Diagnose a Problem',
      description: 'Search by symptoms, warning lights, or components',
      href: buildTabPath('diagnostics'),
      icon: Activity,
      action: () => onNavigate('diagnostics'),
    },
    {
      title: 'Find a Repair Guide',
      description: 'Follow step-by-step photo instructions with torque specs',
      href: buildTabPath('guides'),
      icon: BookOpen,
      action: () => onNavigate('guides'),
    },
    {
      title: 'Vehicle Maintenance',
      description: 'Log oil changes, brakes, filters, fluids & reminders',
      href: buildTabPath('maintenance'),
      icon: CalendarClock,
      action: () => onNavigate('maintenance'),
    },
    {
      title: 'Browse Trouble Codes',
      description: 'Decode P, B, C, and U OBD-II fault codes',
      href: buildTabPath('obd-codes'),
      icon: Cpu,
      action: () => onNavigate('obd-codes'),
    },
    {
      title: 'Explore Automotive Tips',
      description: 'Plain-English guides for beginner DIY mechanics',
      href: buildTabPath('tips'),
      icon: GraduationCap,
      action: () => onNavigate('tips'),
    },
    {
      title: 'Find Parts & Tools',
      description: 'Scanners, hand tools, safety gear & supplies',
      href: buildTabPath('parts-tools'),
      icon: Wrench,
      action: () => onNavigate('parts-tools'),
    },
  ];

  async function handleNewsletterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubError(null);
    setSubSuccess(null);
    setSubBusy(true);
    try {
      await subscribeToNewsletter(email, 'homepage');
      setEmail('');
      setSubSuccess('Thanks for subscribing! Your email is saved for WrenchItGuide updates.');
    } catch (err) {
      setSubError(err instanceof Error ? err.message : 'Unable to save subscription right now.');
    } finally {
      setSubBusy(false);
    }
  }

  const themeSections = isManagedThemeActive ? activeTheme.homepage.sections : null;
  const getThemeSection = (id: string) => themeSections?.find((s) => s.id === id);
  const colClass = (cols: number | undefined, fallback: string) => {
    if (!cols) return fallback;
    if (cols === 1) return 'grid-cols-1';
    if (cols === 2) return 'grid-cols-1 sm:grid-cols-2';
    if (cols === 3) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
    return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
  };
  const wrapSection = (id: string, node: React.ReactNode) => {
    if (!node) return null;
    const cfg = getThemeSection(id);
    if (!cfg) return node;
    const hasBg = Boolean(cfg.bgOverride?.trim());
    return (
      <div
        key={id}
        style={{
          backgroundColor: hasBg ? cfg.bgOverride : undefined,
          paddingTop: cfg.spacingYPx ? `${cfg.spacingYPx}px` : undefined,
          paddingBottom: cfg.spacingYPx ? `${cfg.spacingYPx}px` : undefined,
        }}
        className={hasBg ? 'rounded-2xl px-4 sm:px-6 border border-white/10' : ''}
      >
        {node}
      </div>
    );
  };

  const defaultOrder = ['quick_access', 'common_problems', 'learning_center', 'community', 'polls_requests', 'sponsor_slot', 'newsletter'];
  const orderedIds = themeSections && themeSections.length > 0
    ? [...themeSections].sort((a, b) => a.order - b.order).filter((s) => s.enabled).map((s) => s.id)
    : homepageSections && homepageSections.length > 0
      ? [...homepageSections].sort((a, b) => a.order - b.order).filter((s) => s.enabled).map((s) => s.id)
      : defaultOrder;

  const homeSponsor = sponsorSlots.find((s) => s.placement === 'home_sponsor' && s.enabled);

  const quickCfg = getThemeSection('quick_access');
  const problemsCfg = getThemeSection('common_problems');
  const learningCfg = getThemeSection('learning_center');
  const communityCfg = getThemeSection('community');
  const newsletterCfg = getThemeSection('newsletter');

  const sectionNodes: Record<string, React.ReactNode> = {
    quick_access: (
      <section key="quick_access" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {quickCfg?.heading?.trim() || 'Quick Access Dashboard'}
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              {quickCfg?.description?.trim() ||
                'Jump directly to diagnostics, repair guides, maintenance logs, and tools.'}
            </p>
          </div>
        </div>

        <div className={`grid ${colClass(quickCfg?.columns, 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3')} gap-4`}>
          {quickActions.map((card) => {
            const Icon = card.icon;
            return (
              <a
                key={card.title}
                href={card.href}
                onClick={(e) => {
                  if (!isPlainClick(e)) return;
                  e.preventDefault();
                  card.action();
                }}
                className="group text-left bg-[#131720] hover:bg-[#1A202C] border border-white/10 rounded-2xl p-5 flex items-start justify-between gap-4 transition-colors cursor-pointer"
              >
                <div className="space-y-2 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-orange-500/12 border border-orange-500/25 flex items-center justify-center text-[#F97316]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-semibold text-white group-hover:text-[#F97316] transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                    {card.description}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-[#F97316] group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
              </a>
            );
          })}
        </div>
      </section>
    ),
    common_problems: (
      <section key="common_problems" id="common-problems" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {problemsCfg?.heading?.trim() || 'Common Vehicle Problems'}
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              {problemsCfg?.description?.trim() ||
                'Explore possible causes, warning signs, and safe diagnostic checks.'}
            </p>
          </div>
          <a
            href="/diagnostics"
            onClick={(e) => {
              if (!isPlainClick(e)) return;
              e.preventDefault();
              onNavigate('diagnostics');
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-400 hover:text-blue-300 cursor-pointer whitespace-nowrap"
          >
            <span>Open Diagnostic Center</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        <div className={`grid ${colClass(problemsCfg?.columns, 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4')} gap-4`}>
          {DIAGNOSTIC_TOPICS.map((topic) => (
            <a
              key={topic.id}
              href={buildDiagnosticPath(topic.id)}
              onClick={(e) => {
                if (!isPlainClick(e)) return;
                e.preventDefault();
                onOpenDiagnosticTopic(topic.id);
              }}
              className="group text-left bg-[#131720] hover:bg-[#191F2C] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-2 transition-colors cursor-pointer"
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
                <span>{topic.difficulty}</span>
              </div>
              <h3 className="text-sm sm:text-base font-semibold text-white group-hover:text-[#F97316] transition-colors">
                {topic.shortLabel}
              </h3>
              <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                {topic.description}
              </p>
            </a>
          ))}
        </div>
      </section>
    ),
    learning_center: (
      <section key="learning_center" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {learningCfg?.heading?.trim() || 'Automotive Learning Center'}
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              {learningCfg?.description?.trim() ||
                'Friendly explanations of car systems, tools, and smart maintenance habits.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tips')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#F97316] hover:text-orange-300 cursor-pointer whitespace-nowrap"
          >
            <span>All Automotive Tips</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {featuredArticles.length === 0 ? (
          <div className="bg-[#131720] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-xl">
              <h3 className="text-base font-semibold text-white">
                Beginner Mechanic Tips &amp; Car Care Guides
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Learn how brakes, cooling systems, batteries, and OBD-II diagnostics work before
                picking up a wrench. New articles are added regularly from the Admin Console.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tips')}
              className="min-h-[42px] px-5 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Visit Learning Center
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {featuredArticles.map((art, idx) => (
              <div
                key={art.id}
                className="group text-left bg-[#131720] hover:bg-[#191F2C] border border-white/10 rounded-2xl overflow-hidden flex flex-col transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onOpenArticle(art)}
                  className="aspect-[16/10] w-full bg-[#0B0D10] overflow-hidden cursor-pointer block"
                >
                  <img
                    src={art.imageUrl || FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length]}
                    alt={art.imageAlt || art.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                </button>
                <div className="p-4 sm:p-5 space-y-2 flex-1 flex flex-col">
                  <div className="text-xs text-slate-400 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate">{art.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="whitespace-nowrap">{art.readingMinutes} min read</span>
                    </div>
                    {isAdmin && onEditArticle && (
                      <button
                        type="button"
                        onClick={() => onEditArticle(art)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/30 text-[11px] font-medium text-blue-300 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        aria-label={`Edit ${art.title}`}
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenArticle(art)}
                    className="text-left text-base font-semibold text-white group-hover:text-[#F97316] transition-colors line-clamp-2 cursor-pointer"
                  >
                    {art.title}
                  </button>
                  <p className="text-xs sm:text-sm text-slate-400 line-clamp-2 leading-relaxed">
                    {art.summary}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    ),
    community: (
      <section key="community" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {communityCfg?.heading?.trim() || 'Community Garage'}
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              {communityCfg?.description?.trim() ||
                'Recent troubleshooting questions and answers from fellow car owners.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('needs-help')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-400 hover:text-blue-300 cursor-pointer whitespace-nowrap"
          >
            <span>Join the Community</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {recentQuestions.length === 0 ? (
          <div className="bg-[#131720] border border-white/10 rounded-2xl p-6 text-sm text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <span>Have a stubborn rattle, leak, or warning light? Ask the WrenchItGuide community.</span>
            <button
              type="button"
              onClick={() => onNavigate('needs-help')}
              className="min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              Ask a Question
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentQuestions.map((hq) => (
              <button
                key={hq.id}
                type="button"
                onClick={() => onOpenQuestion(hq.id)}
                className="group text-left bg-[#131720] hover:bg-[#191F2C] border border-white/10 rounded-2xl p-5 flex items-start justify-between gap-4 transition-colors cursor-pointer"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                    <span className={hq.status === 'solved' ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                      {hq.status === 'solved' ? 'Solved' : 'Open'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{hq.vehicleLabel || hq.category}</span>
                    {hq.dtcCode && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-300">{hq.dtcCode}</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-sm sm:text-base font-semibold text-white group-hover:text-blue-400 transition-colors line-clamp-1">
                    {hq.title}
                  </h3>
                  <p className="text-xs text-slate-400 line-clamp-2">{hq.details}</p>
                </div>
                <div className="text-xs text-slate-400 tabular-nums shrink-0 flex items-center gap-1 pt-0.5">
                  <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                  <span>{hq.answerCount}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    ),
    polls_requests: pollsEnabled ? (
      <CommunityPollsAndRequestsSection
        key="polls_requests"
        userId={userId}
        username={username}
        onRequireSignIn={onRequireSignIn || (() => onNavigate('garage'))}
      />
    ) : null,
    sponsor_slot: homeSponsor ? (
      <SponsorSlotCard key="sponsor_slot" slot={homeSponsor} />
    ) : null,
    newsletter: newsletterEnabled ? (
      <section key="newsletter" className="bg-[#131720] border border-white/10 rounded-3xl p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#F97316]">
            <Mail className="w-4 h-4" />
            <span>Weekly Garage Notes</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {newsletterCfg?.heading?.trim() || 'Practical Car Tips & New Repair Guides'}
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            {newsletterCfg?.description?.trim() ||
              'Sign up to receive seasonal maintenance reminders, beginner troubleshooting walkthroughs, and newly published repair tutorials. No spam, ever.'}
          </p>
        </div>

        <form onSubmit={handleNewsletterSubmit} className="w-full max-w-md space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              aria-label="Email address for newsletter"
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F97316]"
            />
            <button
              type="submit"
              disabled={subBusy}
              className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {subBusy ? 'Saving...' : 'Subscribe'}
            </button>
          </div>
          {subSuccess && (
            <p className="text-xs text-emerald-400 inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{subSuccess}</span>
            </p>
          )}
          {subError && <p className="text-xs text-rose-400">{subError}</p>}
          <p className="text-[11px] text-slate-500">
            Stored securely inside WrenchItGuide. Automated email digests are sent manually until an email service is connected.
          </p>
        </form>
      </section>
    ) : null,
  };

  return (
    <div className="space-y-14 sm:space-y-16 pt-2">
      {orderedIds.map((id) => wrapSection(id, sectionNodes[id] || null))}
    </div>
  );
}

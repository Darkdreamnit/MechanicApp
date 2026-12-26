import React, { useEffect, useState } from 'react';
import {
  ArrowUp,
  ExternalLink,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Vote,
  X,
} from 'lucide-react';
import {
  castPollVote,
  createFeatureRequest,
  fetchChangelogEntries,
  fetchCommunityPolls,
  fetchFeatureRequests,
  fetchPollVotes,
  fetchSiteAnnouncements,
  toggleFeatureRequestVote,
} from '../services/adminSuiteService';
import type {
  AdSlot,
  ChangelogEntry,
  CommunityPoll,
  FeatureRequestItem,
  LegalVersionsConfig,
  SiteAnnouncement,
} from '../types/adminControls';

export function SponsorSlotCard({ slot }: { slot: AdSlot }) {
  if (!slot.enabled || !slot.headline) return null;
  return (
    <div className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {slot.disclosureLabel || 'Sponsored'} · {slot.sponsorName}
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-white">{slot.headline}</h3>
        <p className="text-xs text-slate-600 dark:text-slate-400">{slot.body}</p>
      </div>
      {slot.ctaUrl && slot.ctaUrl.startsWith('https://') && (
        <a
          href={slot.ctaUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-orange-400 text-slate-950 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          {slot.ctaLabel || 'Learn More'}
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      )}
    </div>
  );
}

export function TargetedAnnouncementsBar({
  activeTab,
  isSignedIn,
  isAdmin,
  onNavigate,
}: {
  activeTab: string;
  isSignedIn: boolean;
  isAdmin: boolean;
  onNavigate: (tab: string) => void;
}) {
  const [list, setList] = useState<SiteAnnouncement[]>([]);
  const [dismissed, setDismissed] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('wrenchit_dismissed_ann_v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    void fetchSiteAnnouncements(false).then(setList);
  }, []);

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const active = list.find((a) => {
    if (!a.enabled) return false;
    if (dismissed.includes(a.id)) return false;
    if (a.audience === 'guests' && isSignedIn) return false;
    if (a.audience === 'members' && !isSignedIn) return false;
    if (a.audience === 'admins' && !isAdmin) return false;
    if (a.device === 'mobile' && !isMobile) return false;
    if (a.device === 'desktop' && isMobile) return false;
    if (a.targetRoutes.length > 0 && !a.targetRoutes.includes('*') && !a.targetRoutes.includes(activeTab)) {
      return false;
    }
    return true;
  });

  if (!active) return null;

  function dismiss(id: string) {
    const next = [...dismissed, id];
    setDismissed(next);
    try {
      window.localStorage.setItem('wrenchit_dismissed_ann_v1', JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  const toneCls =
    active.style === 'urgent'
      ? 'bg-red-500/15 border-red-500/40 text-red-100'
      : active.style === 'warning'
        ? 'bg-amber-500/15 border-amber-500/40 text-amber-100'
        : active.style === 'success'
          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-100'
          : 'bg-blue-500/15 border-blue-500/40 text-blue-100';

  if (active.format === 'popup') {
    return (
      <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#131720] border border-white/15 rounded-2xl p-6 space-y-4 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-orange-400" />
              {active.title || 'Announcement'}
            </h3>
            {active.dismissible && (
              <button type="button" onClick={() => dismiss(active.id)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{active.message}</p>
          <div className="flex justify-end gap-2">
            {active.ctaLabel && active.ctaUrl && (
              active.ctaUrl.startsWith('http') ? (
                <a href={active.ctaUrl} target="_blank" rel="noopener noreferrer" className="min-h-[38px] px-4 rounded-xl bg-[#F97316] text-slate-950 text-xs font-semibold inline-flex items-center">
                  {active.ctaLabel}
                </a>
              ) : (
                <button type="button" onClick={() => { onNavigate(active.ctaUrl); dismiss(active.id); }} className="min-h-[38px] px-4 rounded-xl bg-[#F97316] text-slate-950 text-xs font-semibold cursor-pointer">
                  {active.ctaLabel}
                </button>
              )
            )}
            {active.dismissible && (
              <button type="button" onClick={() => dismiss(active.id)} className="min-h-[38px] px-4 rounded-xl bg-[#1D2432] text-slate-200 text-xs font-semibold cursor-pointer">
                Got it
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`border-b px-4 py-2.5 text-xs ${toneCls}`}>
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Megaphone className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {active.title ? <strong className="font-semibold mr-1.5">{active.title}:</strong> : null}
            {active.message}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {active.ctaLabel && active.ctaUrl && (
            active.ctaUrl.startsWith('http') ? (
              <a href={active.ctaUrl} target="_blank" rel="noopener noreferrer" className="underline font-semibold whitespace-nowrap">
                {active.ctaLabel}
              </a>
            ) : (
              <button type="button" onClick={() => onNavigate(active.ctaUrl)} className="underline font-semibold whitespace-nowrap cursor-pointer">
                {active.ctaLabel}
              </button>
            )
          )}
          {active.dismissible && (
            <button type="button" onClick={() => dismiss(active.id)} aria-label="Dismiss announcement" className="p-1 opacity-75 hover:opacity-100 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function CommunityPollsAndRequestsSection({
  userId,
  username,
  onRequireSignIn,
}: {
  userId?: string;
  username?: string;
  onRequireSignIn: () => void;
}) {
  const [polls, setPolls] = useState<CommunityPoll[]>([]);
  const [votesMap, setVotesMap] = useState<Record<string, { counts: Record<string, number>; total: number; myOptionId: string | null }>>({});
  const [requests, setRequests] = useState<FeatureRequestItem[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [showForm, setShowForm] = useState(false);

  async function loadAll() {
    const [p, r] = await Promise.all([fetchCommunityPolls(), fetchFeatureRequests()]);
    const enabledPolls = p.filter((x) => x.enabled);
    setPolls(enabledPolls);
    setRequests(r);
    const vEntries = await Promise.all(
      enabledPolls.map(async (poll) => [poll.id, await fetchPollVotes(poll.id, userId)] as const),
    );
    setVotesMap(Object.fromEntries(vEntries));
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (polls.length === 0 && requests.length === 0 && !userId) return null;

  async function handleVote(pollId: string, optionId: string) {
    if (!userId) {
      onRequireSignIn();
      return;
    }
    await castPollVote(pollId, userId, optionId);
    const updated = await fetchPollVotes(pollId, userId);
    setVotesMap((prev) => ({ ...prev, [pollId]: updated }));
  }

  async function handleToggleReqVote(item: FeatureRequestItem) {
    if (!userId) {
      onRequireSignIn();
      return;
    }
    const updated = await toggleFeatureRequestVote(item, userId);
    setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }

  async function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) {
      onRequireSignIn();
      return;
    }
    await createFeatureRequest({
      title: newTitle,
      description: newDesc,
      category: 'Feature',
      authorId: userId,
      authorName: username || 'Member',
    });
    setNewTitle('');
    setNewDesc('');
    setShowForm(false);
    await loadAll();
  }

  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {polls.length > 0 && (
        <div className="bg-white dark:bg-[#131720] border border-slate-200 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-base">
            <Vote className="w-5 h-5 text-orange-500" />
            Community Poll
          </div>
          {polls.slice(0, 1).map((poll) => {
            const stats = votesMap[poll.id] || { counts: {}, total: 0, myOptionId: null };
            return (
              <div key={poll.id} className="space-y-2.5">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{poll.question}</p>
                {poll.options.map((opt) => {
                  const count = stats.counts[opt.id] || 0;
                  const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                  const picked = stats.myOptionId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(stats.myOptionId)}
                      onClick={() => handleVote(poll.id, opt.id)}
                      className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer disabled:cursor-default ${
                        picked
                          ? 'border-orange-500 bg-orange-500/10'
                          : 'border-slate-200 dark:border-white/10 hover:border-orange-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-medium text-slate-900 dark:text-white mb-1">
                        <span>{opt.label}</span>
                        {stats.myOptionId && <span className="tabular-nums text-slate-500">{pct}%</span>}
                      </div>
                      {stats.myOptionId && (
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                          <div className="h-full bg-[#F97316]" style={{ width: `${pct}%` }} />
                        </div>
                      )}
                    </button>
                  );
                })}
                <p className="text-[11px] text-slate-500 tabular-nums">{stats.total} total votes</p>
              </div>
            );
          })}
        </div>
      )}

      <div className={`bg-white dark:bg-[#131720] border border-slate-200 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-4 ${polls.length === 0 ? 'lg:col-span-2' : ''}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-base">
            <Sparkles className="w-5 h-5 text-blue-500" />
            Feature Requests
          </div>
          <button
            type="button"
            onClick={() => (userId ? setShowForm((s) => !s) : onRequireSignIn())}
            className="text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
          >
            {showForm ? 'Cancel' : '+ Suggest Idea'}
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmitRequest} className="space-y-2.5 bg-slate-50 dark:bg-[#0B0D10] p-3.5 rounded-xl border border-slate-200 dark:border-white/10">
            <input
              required
              minLength={3}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Short idea title"
              className="w-full min-h-[38px] px-3 rounded-lg bg-white dark:bg-[#131720] border border-slate-300 dark:border-white/15 text-xs text-slate-900 dark:text-white"
            />
            <textarea
              required
              minLength={5}
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Why would this help DIY mechanics?"
              className="w-full p-2.5 rounded-lg bg-white dark:bg-[#131720] border border-slate-300 dark:border-white/15 text-xs text-slate-900 dark:text-white"
            />
            <button type="submit" className="min-h-[36px] px-4 rounded-lg bg-[#F97316] text-slate-950 text-xs font-semibold cursor-pointer">
              Submit Request
            </button>
          </form>
        )}

        {requests.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No feature requests yet. Suggest the next tool or vehicle feature you want on WrenchItGuide.
          </p>
        ) : (
          <div className="space-y-2">
            {requests.slice(0, 4).map((r) => {
              const voted = Boolean(userId && r.voterIds.includes(userId));
              return (
                <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-white/10 p-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{r.title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">{r.status.replace('_', ' ')}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleReqVote(r)}
                    className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1 tabular-nums cursor-pointer shrink-0 ${
                      voted
                        ? 'bg-orange-500/15 border-orange-500/40 text-orange-600 dark:text-orange-300'
                        : 'border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                    {r.voteCount}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export function ChangelogModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [entries, setEntries] = useState<ChangelogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    void fetchChangelogEntries(false).then((list) => {
      setEntries(list);
      setLoading(false);
    });
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#131720] border border-white/15 rounded-2xl p-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-orange-400" />
            What&apos;s New on WrenchItGuide
          </h2>
          <button type="button" onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        {loading ? (
          <div className="text-xs text-slate-400 py-6 text-center">Loading updates...</div>
        ) : entries.length === 0 ? (
          <div className="text-xs text-slate-400 py-6 text-center">No changelog updates published yet.</div>
        ) : (
          <div className="space-y-3">
            {entries.map((e) => (
              <div key={e.id} className="bg-[#0B0D10] border border-white/10 rounded-xl p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">
                    <span className="font-mono text-orange-400 mr-1.5">{e.version}</span>
                    {e.title}
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">{e.releaseDate}</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">{e.summary}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function LegalReacceptModal({
  legal,
  onAccept,
}: {
  legal: LegalVersionsConfig;
  onAccept: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-[#131720] border border-white/15 rounded-2xl p-6 space-y-4 shadow-2xl">
        <div className="flex items-center gap-2 text-white font-bold text-base">
          <ShieldCheck className="w-5 h-5 text-orange-400" />
          Updated Terms &amp; Safety Policies
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          We updated our policies (Terms v{legal.termsVersion}, Privacy v{legal.privacyVersion}, Safety v{legal.safetyDisclaimerVersion}). Please review and acknowledge to continue.
        </p>
        <div className="bg-[#0B0D10] border border-white/10 rounded-xl p-3 text-[11px] text-slate-400 leading-relaxed">
          {legal.safetyDisclaimerText}
        </div>
        <button
          type="button"
          onClick={onAccept}
          className="w-full min-h-[42px] rounded-xl bg-[#F97316] hover:bg-orange-400 text-slate-950 text-xs font-semibold cursor-pointer"
        >
          I Acknowledge &amp; Continue
        </button>
      </div>
    </div>
  );
}

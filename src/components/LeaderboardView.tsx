import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Cpu,
  DollarSign,
  Flame,
  HelpCircle,
  Loader2,
  ShieldCheck,
  ThumbsUp,
  Trophy,
  Wrench,
} from 'lucide-react';
import {
  ACHIEVEMENT_BADGES,
  type BadgeId,
  buildLeaderboard,
  type CommunityActivitySnapshot,
  fetchCommunityActivitySnapshot,
  type LeaderboardCategory,
  type LeaderboardPeriod,
} from '../services/achievementsService';
import { fetchLeaderboardSnapshots } from '../services/adminControlsService';
import type { HelpQuestion, LeaderboardSnapshot, Problem, RepairGuide } from '../types/repair';

interface LeaderboardViewProps {
  guides: RepairGuide[];
  problems: Problem[];
  helpQuestions: HelpQuestion[];
  currentUserId?: string;
  excludedUids?: string[];
  onOpenProfile: (uid: string) => void;
  onNavigateNeedsHelp: () => void;
  onOpenPostFix: () => void;
}

const BADGE_ICONS: Record<BadgeId, React.ComponentType<{ className?: string }>> = {
  first_fix: Wrench,
  obd_detective: Cpu,
  savings_1k: DollarSign,
  five_solved: CheckCircle2,
  helpful_10: ThumbsUp,
  verified_fix: ShieldCheck,
  torque_master: Flame,
  pit_crew: HelpCircle,
};

const ACCENT_STYLES: Record<string, string> = {
  orange: 'bg-orange-500/15 border-orange-500/35 text-orange-300',
  sky: 'bg-sky-500/15 border-sky-500/35 text-sky-300',
  emerald: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
  purple: 'bg-purple-500/15 border-purple-500/35 text-purple-300',
  amber: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
  rose: 'bg-rose-500/15 border-rose-500/35 text-rose-300',
};

export function LeaderboardView({
  guides,
  problems,
  helpQuestions,
  currentUserId,
  excludedUids = [],
  onOpenProfile,
  onNavigateNeedsHelp,
  onOpenPostFix,
}: LeaderboardViewProps) {
  const [period, setPeriod] = useState<LeaderboardPeriod>('this_month');
  const [category, setCategory] = useState<LeaderboardCategory>('overall');
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<CommunityActivitySnapshot>({
    helpAnswers: [],
    walletSavings: [],
  });
  const [archivedSnapshots, setArchivedSnapshots] = useState<LeaderboardSnapshot[]>([]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.all([fetchCommunityActivitySnapshot(), fetchLeaderboardSnapshots()])
      .then(([data, archived]) => {
        if (!mounted) return;
        setSnapshot(data);
        setArchivedSnapshots(archived);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const { label: periodLabel, entries } = useMemo(
    () =>
      buildLeaderboard({
        guides,
        problems,
        helpQuestions,
        helpAnswers: snapshot.helpAnswers,
        walletSavings: snapshot.walletSavings,
        period,
        category,
        excludedUids,
      }),
    [guides, problems, helpQuestions, snapshot, period, category, excludedUids],
  );

  const scoreFor = (e: (typeof entries)[number]) =>
    category === 'authors' ? e.authorScore : category === 'helpers' ? e.helperScore : e.overallScore;

  const podium = entries.slice(0, 3);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Hero Banner */}
      <section className="bg-[#131720] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-orange-400">
            <Trophy className="w-4 h-4" />
            Monthly Community Rankings
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Top Wrench Leaderboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-xl leading-relaxed">
            Celebrating the DIYers and verified mechanics publishing repair guides and solving check engine light mysteries in Needs Help.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenPostFix}
            className="min-h-[42px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            Post a Fix
          </button>
          <button
            type="button"
            onClick={onNavigateNeedsHelp}
            className="min-h-[42px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-purple-400" />
            Answer Threads
          </button>
        </div>
      </section>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-[#131720] border border-white/10 p-1 self-start">
          {([
            { id: 'overall', label: 'Overall', Icon: Trophy },
            { id: 'authors', label: 'Guide Authors', Icon: BookOpen },
            { id: 'helpers', label: 'Needs Help', Icon: HelpCircle },
          ] as const).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setCategory(id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                category === id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-xl bg-[#131720] border border-white/10 p-1 self-start">
          {([
            { id: 'this_month', label: 'This Month' },
            { id: 'last_month', label: 'Last Month' },
            { id: 'all_time', label: 'All Time' },
          ] as const).map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setPeriod(id)}
              className={`px-3 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                period === id ? 'bg-orange-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Leaderboard Body */}
      {loading ? (
        <div className="rounded-2xl bg-[#131720] border border-white/10 p-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-orange-400" />
          Calculating {periodLabel} rankings...
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl bg-[#131720] border border-white/10 p-10 text-center space-y-3">
          <Trophy className="w-8 h-8 text-slate-600 mx-auto" />
          <div className="text-sm font-bold text-white">No points logged yet for {periodLabel}</div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Be the first on the board! Publish a repair guide or answer an open question in Needs Help to claim the #1 Top Wrench spot.
          </p>
          {period !== 'all_time' && (
            <button
              type="button"
              onClick={() => setPeriod('all_time')}
              className="px-4 py-2 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-white text-xs font-semibold cursor-pointer"
            >
              View All-Time Rankings
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Top 3 Podium */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {podium.map((entry, idx) => {
              const rankColors = [
                'border-amber-400/50 bg-gradient-to-b from-amber-500/15 to-[#131720]',
                'border-slate-300/35 bg-gradient-to-b from-slate-400/10 to-[#131720]',
                'border-orange-500/35 bg-gradient-to-b from-orange-500/10 to-[#131720]',
              ];
              const badgeText = ['#1 Top Wrench', '#2 Runner-Up', '#3 Podium'];
              const isMe = currentUserId === entry.uid;
              return (
                <button
                  key={entry.uid}
                  type="button"
                  onClick={() => onOpenProfile(entry.uid)}
                  className={`rounded-2xl border p-5 text-left transition-transform hover:-translate-y-0.5 cursor-pointer space-y-3 ${rankColors[idx]} ${
                    isMe ? 'ring-2 ring-blue-500/60' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                      {badgeText[idx]}
                    </span>
                    <Award className="w-4 h-4 text-amber-300" />
                  </div>
                  <div>
                    <div className="text-lg font-extrabold text-white truncate flex items-center gap-1.5">
                      <span>{entry.username}</span>
                      {entry.isVerified && <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {entry.unlockedBadgesCount} badge{entry.unlockedBadgesCount === 1 ? '' : 's'} unlocked
                      {isMe ? ' · You' : ''}
                    </div>
                  </div>
                  <div className="flex items-baseline justify-between pt-2 border-t border-white/10">
                    <span className="text-2xl font-extrabold text-orange-400 tabular-nums">
                      {scoreFor(entry)}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {entry.guidesCount}g · {entry.answersPosted}a · {entry.solvedThreads} solved
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Full Table */}
          <div className="rounded-2xl bg-[#131720] border border-white/10 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between text-xs">
              <span className="font-bold text-white">{periodLabel} Standings</span>
              <span className="text-slate-400">{entries.length} ranked contributor{entries.length === 1 ? '' : 's'}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-black/30 text-slate-400 uppercase tracking-wider text-[10px] border-b border-white/10">
                  <tr>
                    <th className="py-3 px-4 w-12">Rank</th>
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4 text-right">Guides</th>
                    <th className="py-3 px-4 text-right">Helpful</th>
                    <th className="py-3 px-4 text-right">Answers</th>
                    <th className="py-3 px-4 text-right">Solved</th>
                    <th className="py-3 px-4 text-right">Badges</th>
                    <th className="py-3 px-4 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {entries.map((entry, idx) => {
                    const isMe = currentUserId === entry.uid;
                    return (
                      <tr
                        key={entry.uid}
                        onClick={() => onOpenProfile(entry.uid)}
                        className={`hover:bg-white/[0.03] cursor-pointer transition-colors ${
                          isMe ? 'bg-blue-500/10' : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-extrabold text-slate-300 tabular-nums">
                          #{idx + 1}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-white flex items-center gap-1.5">
                            <span>{entry.username}</span>
                            {entry.isVerified && (
                              <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                            )}
                            {isMe && (
                              <span className="text-[10px] font-bold text-blue-300">(You)</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-200">
                          {entry.guidesCount}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-sky-300">
                          {entry.helpfulVotes}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-200">
                          {entry.answersPosted}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-emerald-300">
                          {entry.solvedThreads}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-amber-300">
                          {entry.unlockedBadgesCount}/{ACHIEVEMENT_BADGES.length}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-extrabold text-orange-400">
                          {scoreFor(entry)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Archived Monthly Champions */}
      {archivedSnapshots.length > 0 && (
        <section className="space-y-3 pt-2">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              Past Monthly Champions
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Officially archived Top Wrench podium winners from previous months.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {archivedSnapshots.slice(0, 6).map((snap) => (
              <div
                key={snap.id}
                className="rounded-xl bg-[#131720] border border-amber-500/25 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white">{snap.periodLabel}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    {snap.category}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {snap.winners.map((w) => (
                    <button
                      key={`${snap.id}_${w.uid}`}
                      type="button"
                      onClick={() => onOpenProfile(w.uid)}
                      className="w-full flex items-center justify-between text-xs hover:text-orange-400 transition-colors cursor-pointer"
                    >
                      <span className="truncate font-semibold text-slate-200">
                        #{w.rank} {w.username}
                      </span>
                      <span className="tabular-nums font-bold text-orange-400">{w.score}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Unlockable Badges Showcase */}
      <section className="space-y-3 pt-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-orange-400" />
              Unlockable Achievement Badges
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Badges unlock automatically on your profile as you publish fixes, crack OBD2 codes, and help members.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ACHIEVEMENT_BADGES.map((badge) => {
            const Icon = BADGE_ICONS[badge.id];
            const accentClass = ACCENT_STYLES[badge.accent] || ACCENT_STYLES.orange;
            return (
              <div
                key={badge.id}
                className="rounded-xl bg-[#131720] border border-white/10 p-4 space-y-2"
              >
                <div className={`w-9 h-9 rounded-lg border flex items-center justify-center ${accentClass}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="text-xs font-extrabold text-white">{badge.title}</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{badge.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

import { collection, getDocs, limit, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { mapHelpAnswer, mapWalletSaving } from './firestoreService';
import type {
  HelpAnswer,
  HelpQuestion,
  Problem,
  RepairGuide,
  WalletSaving,
} from '../types/repair';

const OBD_REGEX = /\b[PBCU][0-3][0-9A-F]{3}\b/i;

export type BadgeId =
  | 'first_fix'
  | 'obd_detective'
  | 'savings_1k'
  | 'five_solved'
  | 'helpful_10'
  | 'verified_fix'
  | 'torque_master'
  | 'pit_crew';

export interface AchievementBadgeDef {
  id: BadgeId;
  title: string;
  description: string;
  target: number;
  unit: string;
  accent: 'orange' | 'sky' | 'emerald' | 'purple' | 'amber' | 'rose';
}

export const ACHIEVEMENT_BADGES: AchievementBadgeDef[] = [
  {
    id: 'first_fix',
    title: 'First Fix',
    description: 'Publish your first step-by-step repair guide.',
    target: 1,
    unit: 'guide',
    accent: 'orange',
  },
  {
    id: 'obd_detective',
    title: 'OBD Detective',
    description: 'Contribute to 3+ guides or answers tied to OBD2 trouble codes.',
    target: 3,
    unit: 'OBD fixes',
    accent: 'purple',
  },
  {
    id: 'savings_1k',
    title: '$1,000 Saved Club',
    description: 'Help owners save $1,000+ in DIY repairs (authored or logged).',
    target: 1000,
    unit: '$ saved',
    accent: 'emerald',
  },
  {
    id: 'five_solved',
    title: '5 Solved Threads',
    description: 'Have 5+ answers accepted as solutions in Needs Help.',
    target: 5,
    unit: 'solved',
    accent: 'sky',
  },
  {
    id: 'helpful_10',
    title: 'Crowd Favorite',
    description: 'Earn 10+ helpful votes across your repair guides.',
    target: 10,
    unit: 'votes',
    accent: 'amber',
  },
  {
    id: 'verified_fix',
    title: 'Shop-Approved Fix',
    description: 'Author at least one guide verified by our staff.',
    target: 1,
    unit: 'verified',
    accent: 'sky',
  },
  {
    id: 'torque_master',
    title: 'Torque Master',
    description: 'Publish 5+ complete repair guides for the community.',
    target: 5,
    unit: 'guides',
    accent: 'rose',
  },
  {
    id: 'pit_crew',
    title: 'Pit Crew Helper',
    description: 'Post 5+ diagnostic answers in Needs Help threads.',
    target: 5,
    unit: 'answers',
    accent: 'orange',
  },
];

export interface MemberAchievementStats {
  guidesCount: number;
  verifiedGuides: number;
  totalHelpful: number;
  obdContributions: number;
  totalSavingsDollars: number;
  answersPosted: number;
  solvedThreads: number;
}

export interface EvaluatedBadge extends AchievementBadgeDef {
  current: number;
  pct: number;
  unlocked: boolean;
}

export function evaluateMemberBadges(stats: MemberAchievementStats): EvaluatedBadge[] {
  const valueById: Record<BadgeId, number> = {
    first_fix: stats.guidesCount,
    obd_detective: stats.obdContributions,
    savings_1k: Math.round(stats.totalSavingsDollars),
    five_solved: stats.solvedThreads,
    helpful_10: stats.totalHelpful,
    verified_fix: stats.verifiedGuides,
    torque_master: stats.guidesCount,
    pit_crew: stats.answersPosted,
  };

  return ACHIEVEMENT_BADGES.map((def) => {
    const raw = Math.max(0, valueById[def.id] || 0);
    const unlocked = raw >= def.target;
    const pct = Math.min(100, Math.round((raw / def.target) * 100));
    return {
      ...def,
      current: raw,
      pct,
      unlocked,
    };
  });
}

export interface CommunityActivitySnapshot {
  helpAnswers: HelpAnswer[];
  walletSavings: WalletSaving[];
}

export async function fetchCommunityActivitySnapshot(): Promise<CommunityActivitySnapshot> {
  try {
    const [aSnap, wSnap] = await Promise.all([
      getDocs(query(collection(db, 'help_answers'), limit(1000))),
      getDocs(query(collection(db, 'wallet_savings'), limit(1000))),
    ]);
    return {
      helpAnswers: aSnap.docs.map((d) =>
        mapHelpAnswer(d.id, d.data() as Record<string, unknown>),
      ),
      walletSavings: wSnap.docs.map((d) =>
        mapWalletSaving(d.id, d.data() as Record<string, unknown>),
      ),
    };
  } catch {
    return {
      helpAnswers: [],
      walletSavings: [],
    };
  }
}

export function computeSingleMemberStats(params: {
  uid: string;
  guides: RepairGuide[];
  problems?: Problem[];
  helpQuestions: HelpQuestion[];
  helpAnswers: HelpAnswer[];
  walletSavings: WalletSaving[];
}): MemberAchievementStats {
  const { uid, guides, problems = [], helpQuestions, helpAnswers, walletSavings } = params;
  const problemMap = new Map(problems.map((p) => [p.id, p]));
  const questionMap = new Map(helpQuestions.map((q) => [q.id, q]));

  const myGuides = guides.filter((g) => g.authorId === uid);
  const myGuideIds = new Set(myGuides.map((g) => g.id));
  const myAnswers = helpAnswers.filter((a) => a.authorId === uid);

  let verifiedGuides = 0;
  let totalHelpful = 0;
  let obdContributions = 0;

  for (const g of myGuides) {
    if (g.isVerifiedGuide) verifiedGuides += 1;
    totalHelpful += g.helpfulCount || 0;
    const prob = problemMap.get(g.problemId);
    const hasDtc =
      Boolean(prob && prob.dtcCodes && prob.dtcCodes.length > 0) ||
      OBD_REGEX.test(`${g.title} ${g.problemTitle} ${g.summary}`);
    if (hasDtc) obdContributions += 1;
  }

  let solvedThreads = 0;
  for (const q of helpQuestions) {
    if (q.status === 'solved' && q.acceptedSolverId === uid) {
      solvedThreads += 1;
    }
  }

  for (const a of myAnswers) {
    const q = questionMap.get(a.questionId);
    const hasDtc =
      Boolean(q && q.dtcCode) || OBD_REGEX.test(`${q?.title || ''} ${a.body}`);
    if (hasDtc) obdContributions += 1;
  }

  // Savings count both money saved by owners using your guides AND DIY fixes you logged yourself
  let totalSavingsDollars = 0;
  for (const s of walletSavings) {
    if (s.userId === uid || myGuideIds.has(s.guideId)) {
      totalSavingsDollars += Number(s.amountSaved || 0);
    }
  }

  return {
    guidesCount: myGuides.length,
    verifiedGuides,
    totalHelpful,
    obdContributions,
    totalSavingsDollars,
    answersPosted: myAnswers.length,
    solvedThreads,
  };
}

export type LeaderboardPeriod = 'this_month' | 'last_month' | 'all_time';
export type LeaderboardCategory = 'overall' | 'authors' | 'helpers';

export interface LeaderboardEntry {
  uid: string;
  username: string;
  isVerified: boolean;
  guidesCount: number;
  verifiedGuides: number;
  helpfulVotes: number;
  answersPosted: number;
  solvedThreads: number;
  savingsDollars: number;
  authorScore: number;
  helperScore: number;
  overallScore: number;
  unlockedBadgesCount: number;
}

function getPeriodRange(period: LeaderboardPeriod): { startMs: number; endMs: number; label: string } {
  const now = new Date();
  if (period === 'all_time') {
    return { startMs: 0, endMs: Number.POSITIVE_INFINITY, label: 'All Time' };
  }
  const offset = period === 'last_month' ? -1 : 0;
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset + 1, 1));
  const label = start.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return { startMs: start.getTime(), endMs: end.getTime(), label };
}

function inRange(iso: string | undefined, startMs: number, endMs: number): boolean {
  if (startMs === 0 && !Number.isFinite(endMs)) return true;
  if (!iso) return false;
  const ts = Date.parse(iso);
  return Number.isFinite(ts) && ts >= startMs && ts < endMs;
}

export function buildLeaderboard(params: {
  guides: RepairGuide[];
  problems?: Problem[];
  helpQuestions: HelpQuestion[];
  helpAnswers: HelpAnswer[];
  walletSavings: WalletSaving[];
  period: LeaderboardPeriod;
  category: LeaderboardCategory;
  excludedUids?: string[];
}): { label: string; entries: LeaderboardEntry[] } {
  const {
    guides,
    problems = [],
    helpQuestions,
    helpAnswers,
    walletSavings,
    period,
    category,
    excludedUids = [],
  } = params;
  const { startMs, endMs, label } = getPeriodRange(period);
  const excludedSet = new Set(excludedUids);

  const guideAuthorMap = new Map<string, string>();
  for (const g of guides) {
    guideAuthorMap.set(g.id, g.authorId);
  }

  const entryMap = new Map<string, LeaderboardEntry>();
  const ensure = (uid: string, name: string, verified = false): LeaderboardEntry => {
    const existing = entryMap.get(uid);
    if (existing) {
      if (verified) existing.isVerified = true;
      if (!existing.username && name) existing.username = name;
      return existing;
    }
    const created: LeaderboardEntry = {
      uid,
      username: name || 'Community Member',
      isVerified: verified,
      guidesCount: 0,
      verifiedGuides: 0,
      helpfulVotes: 0,
      answersPosted: 0,
      solvedThreads: 0,
      savingsDollars: 0,
      authorScore: 0,
      helperScore: 0,
      overallScore: 0,
      unlockedBadgesCount: 0,
    };
    entryMap.set(uid, created);
    return created;
  };

  for (const g of guides) {
    if (!inRange(g.createdAt, startMs, endMs)) continue;
    const e = ensure(g.authorId, g.authorName, g.authorVerified);
    e.guidesCount += 1;
    if (g.isVerifiedGuide) e.verifiedGuides += 1;
    e.helpfulVotes += g.helpfulCount || 0;
  }

  for (const a of helpAnswers) {
    if (!inRange(a.createdAt, startMs, endMs)) continue;
    const e = ensure(a.authorId, a.authorName, a.authorVerified);
    e.answersPosted += 1;
  }

  for (const q of helpQuestions) {
    if (q.status !== 'solved' || !q.acceptedSolverId) continue;
    if (!inRange(q.updatedAt || q.createdAt, startMs, endMs)) continue;
    const e = ensure(q.acceptedSolverId, q.acceptedSolverName, false);
    e.solvedThreads += 1;
  }

  for (const s of walletSavings) {
    if (!inRange(s.createdAt, startMs, endMs)) continue;
    const ownerId = guideAuthorMap.get(s.guideId);
    if (ownerId && entryMap.has(ownerId)) {
      entryMap.get(ownerId)!.savingsDollars += Number(s.amountSaved || 0);
    }
  }

  const allEntries = Array.from(entryMap.values()).map((e) => {
    const authorScore =
      e.guidesCount * 25 +
      e.helpfulVotes * 4 +
      e.verifiedGuides * 30 +
      Math.floor(e.savingsDollars / 100);
    const helperScore = e.solvedThreads * 35 + e.answersPosted * 10;
    const overallScore = authorScore + helperScore;

    const lifetimeStats = computeSingleMemberStats({
      uid: e.uid,
      guides,
      problems,
      helpQuestions,
      helpAnswers,
      walletSavings,
    });
    const unlockedBadgesCount = evaluateMemberBadges(lifetimeStats).filter((b) => b.unlocked).length;

    return {
      ...e,
      authorScore,
      helperScore,
      overallScore,
      unlockedBadgesCount,
    };
  });

  const filtered = allEntries.filter((e) => {
    if (excludedSet.has(e.uid)) return false;
    if (category === 'authors') return e.guidesCount > 0 || e.helpfulVotes > 0;
    if (category === 'helpers') return e.answersPosted > 0 || e.solvedThreads > 0;
    return e.overallScore > 0;
  });

  filtered.sort((a, b) => {
    const scoreA =
      category === 'authors' ? a.authorScore : category === 'helpers' ? a.helperScore : a.overallScore;
    const scoreB =
      category === 'authors' ? b.authorScore : category === 'helpers' ? b.helperScore : b.overallScore;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return b.unlockedBadgesCount - a.unlockedBadgesCount;
  });

  return { label, entries: filtered.slice(0, 25) };
}

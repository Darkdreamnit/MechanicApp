import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { GuideFeedbackStats, GuideFeedbackVote } from '../types/expansion';
import { trackAnalyticsEvent } from './platformService';

const ANON_VOTER_KEY = 'wig_anon_voter_id_v1';
const LOCAL_VOTES_CACHE_KEY = 'wig_user_guide_votes_v1';

function toIso(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (typeof value === 'string') return value;
  if (typeof (value as { toDate?: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function getAnonymousVoterId(): string {
  if (typeof window === 'undefined') return 'anon_ssr';
  try {
    let id = localStorage.getItem(ANON_VOTER_KEY);
    if (!id) {
      id = `anon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(ANON_VOTER_KEY, id);
    }
    return id.slice(0, 64);
  } catch {
    return 'anon_mem';
  }
}

function readLocalVoteCache(): Record<string, { helpful: boolean; reasons: string[]; comment: string; updatedAt: string }> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LOCAL_VOTES_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalVoteCache(
  guideId: string,
  vote: { helpful: boolean; reasons: string[]; comment: string; updatedAt: string },
): void {
  if (typeof window === 'undefined') return;
  try {
    const cache = readLocalVoteCache();
    cache[guideId] = vote;
    localStorage.setItem(LOCAL_VOTES_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Non-fatal
  }
}

export function buildVoteDocId(guideId: string, userId?: string): string {
  const safeGuide = guideId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
  const voterKey = userId
    ? userId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80)
    : getAnonymousVoterId();
  return `${safeGuide}__${voterKey}`;
}

export async function fetchMyGuideVote(
  guideId: string,
  userId?: string,
): Promise<{ helpful: boolean; reasons: string[]; comment: string } | null> {
  const cached = readLocalVoteCache()[guideId];
  if (!userId) return cached || null;

  const voteId = buildVoteDocId(guideId, userId);
  try {
    const snap = await getDoc(doc(db, 'guide_feedback_votes', voteId));
    if (!snap.exists()) return cached || null;
    const d = snap.data();
    const res = {
      helpful: Boolean(d.helpful),
      reasons: Array.isArray(d.reasons) ? d.reasons.map(String) : [],
      comment: String(d.comment || ''),
    };
    writeLocalVoteCache(guideId, { ...res, updatedAt: toIso(d.updatedAt) });
    return res;
  } catch {
    return cached || null;
  }
}

export async function submitGuideHelpfulVote(params: {
  guideId: string;
  guideTitle: string;
  userId?: string;
  helpful: boolean;
  reasons?: string[];
  comment?: string;
  isUpdate?: boolean;
}): Promise<void> {
  const isAnonymous = !params.userId;
  const voterKey = isAnonymous ? getAnonymousVoterId() : params.userId!;
  const voteId = buildVoteDocId(params.guideId, params.userId);
  const cleanReasons = params.helpful ? [] : (params.reasons || []).slice(0, 8).map((r) => r.slice(0, 100));
  const cleanComment = params.helpful ? '' : (params.comment || '').trim().slice(0, 1000);
  const ref = doc(db, 'guide_feedback_votes', voteId);

  try {
    if (params.isUpdate) {
      await updateDoc(ref, {
        helpful: params.helpful,
        reasons: cleanReasons,
        comment: cleanComment,
        updatedAt: serverTimestamp(),
      });
    } else {
      const payload: Record<string, unknown> = {
        id: voteId,
        guideId: params.guideId,
        guideTitle: params.guideTitle.slice(0, 180),
        voterKey,
        isAnonymous,
        helpful: params.helpful,
        reasons: cleanReasons,
        comment: cleanComment,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (!isAnonymous && params.userId) {
        payload.userId = params.userId;
      }
      await setDoc(ref, payload);
    }

    writeLocalVoteCache(params.guideId, {
      helpful: params.helpful,
      reasons: cleanReasons,
      comment: cleanComment,
      updatedAt: new Date().toISOString(),
    });

    if (!params.isUpdate) {
      trackAnalyticsEvent(
        params.helpful ? 'guide_helpful_yes' : 'guide_helpful_no',
        params.guideId,
        params.guideTitle,
        { userType: isAnonymous ? 'guest' : 'registered' },
      );
    }
  } catch (err) {
    // If doc already exists on first click from another device/tab, safely update it
    const code = (err as { code?: string })?.code || '';
    if (!params.isUpdate && code === 'permission-denied') {
      try {
        await updateDoc(ref, {
          helpful: params.helpful,
          reasons: cleanReasons,
          comment: cleanComment,
          updatedAt: serverTimestamp(),
        });
        writeLocalVoteCache(params.guideId, {
          helpful: params.helpful,
          reasons: cleanReasons,
          comment: cleanComment,
          updatedAt: new Date().toISOString(),
        });
        return;
      } catch {
        // Fall through
      }
    }
    handleFirestoreError(err, OperationType.WRITE, `guide_feedback_votes/${voteId}`);
    throw err;
  }
}

export async function adminFetchAllGuideFeedback(maxItems = 1500): Promise<GuideFeedbackVote[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'guide_feedback_votes'),
        orderBy('updatedAt', 'desc'),
        limit(maxItems),
      ),
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        guideId: String(data.guideId || ''),
        guideTitle: String(data.guideTitle || ''),
        voterKey: String(data.voterKey || ''),
        userId: typeof data.userId === 'string' ? data.userId : undefined,
        isAnonymous: Boolean(data.isAnonymous),
        helpful: Boolean(data.helpful),
        reasons: Array.isArray(data.reasons) ? data.reasons.map(String) : [],
        comment: String(data.comment || ''),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'guide_feedback_votes');
    return [];
  }
}

export function aggregateGuideFeedbackStats(
  votes: GuideFeedbackVote[],
): Map<string, GuideFeedbackStats> {
  const byGuide = new Map<string, GuideFeedbackVote[]>();
  for (const v of votes) {
    if (!v.guideId) continue;
    const list = byGuide.get(v.guideId) || [];
    list.push(v);
    byGuide.set(v.guideId, list);
  }

  const out = new Map<string, GuideFeedbackStats>();
  for (const [guideId, list] of byGuide.entries()) {
    const helpfulVotes = list.filter((v) => v.helpful).length;
    const notHelpfulVotes = list.length - helpfulVotes;
    const helpfulPct = list.length > 0 ? Math.round((helpfulVotes / list.length) * 100) : null;
    const reasonMap = new Map<string, number>();
    for (const v of list) {
      if (v.helpful) continue;
      for (const r of v.reasons) {
        reasonMap.set(r, (reasonMap.get(r) || 0) + 1);
      }
    }
    const reasonCounts = Array.from(reasonMap.entries())
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count);

    const recentFeedback = list
      .filter((v) => !v.helpful || v.comment.trim())
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .slice(0, 10);

    out.set(guideId, {
      guideId,
      totalVotes: list.length,
      helpfulVotes,
      notHelpfulVotes,
      helpfulPct,
      reasonCounts,
      recentFeedback,
    });
  }
  return out;
}

export function formatFeedbackContextForAi(stats: GuideFeedbackStats): string {
  const lines: string[] = [
    `Reader Feedback Summary: ${stats.helpfulVotes} helpful / ${stats.notHelpfulVotes} not helpful (${stats.helpfulPct ?? 0}% helpful across ${stats.totalVotes} votes).`,
  ];
  if (stats.reasonCounts.length > 0) {
    lines.push(
      `Most common issues readers reported: ${stats.reasonCounts
        .slice(0, 5)
        .map((r) => `${r.reason} (${r.count})`)
        .join(', ')}.`,
    );
  }
  const comments = stats.recentFeedback
    .map((f) => f.comment.trim())
    .filter(Boolean)
    .slice(0, 5);
  if (comments.length > 0) {
    lines.push('Written reader feedback:');
    for (const c of comments) {
      lines.push(`- "${c}"`);
    }
  }
  return lines.join('\n');
}

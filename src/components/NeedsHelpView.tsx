import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  acceptHelpAnswer,
  createHelpAnswer,
  createHelpQuestion,
  deleteHelpAnswer,
  deleteHelpQuestion,
  fetchAnswersForQuestion,
} from '../services/firestoreService';
import {
  extractMentionedUsers,
  type MentionCandidate,
  sendMentionNotifications,
} from '../services/messagingService';
import {
  applyMentionSelection,
  MentionAutocomplete,
  MentionText,
} from './MentionTools';
import {
  type HelpAnswer,
  type HelpQuestion,
  OBD_CODE_DICTIONARY,
  PROBLEM_CATEGORIES,
  type ProblemCategory,
  SYMPTOM_TAGS,
  type SymptomTag,
  type UserPublicProfile,
  VALIDATION_LIMITS,
  type Vehicle,
} from '../types/repair';

type QuestionFilterMode = 'unanswered' | 'open' | 'solved' | 'all';

interface NeedsHelpViewProps {
  questions: HelpQuestion[];
  vehicles: Vehicle[];
  selectedVehicle: Vehicle | null;
  focusedQuestionId?: string | null;
  onClearFocusedQuestion?: () => void;
  currentUser: UserPublicProfile | null;
  isEmailVerified: boolean;
  isAdmin: boolean;
  isModerator: boolean;
  onQuestionsChanged: (updater: (prev: HelpQuestion[]) => HelpQuestion[]) => void;
  onSolverRewarded: () => Promise<void>;
  onOpenProfile: (uid: string) => void;
  onRequireAuth: () => void;
  onNotify: (msg: string) => void;
  mentionCandidates?: MentionCandidate[];
}

export function NeedsHelpView({
  questions,
  vehicles,
  selectedVehicle,
  focusedQuestionId,
  onClearFocusedQuestion,
  currentUser,
  isEmailVerified,
  isAdmin,
  isModerator,
  onQuestionsChanged,
  onSolverRewarded,
  onOpenProfile,
  onRequireAuth,
  onNotify,
  mentionCandidates = [],
}: NeedsHelpViewProps) {
  const [filterMode, setFilterMode] = useState<QuestionFilterMode>('open');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ProblemCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [expandedId, setExpandedId] = useState<string | null>(questions[0]?.id || null);
  const [answersByQ, setAnswersByQ] = useState<Record<string, HelpAnswer[]>>({});
  const [loadingAnswersFor, setLoadingAnswersFor] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);
  const [acceptBusyId, setAcceptBusyId] = useState<string | null>(null);
  const [threadError, setThreadError] = useState<string | null>(null);

  // Ask a Question Modal
  const [askOpen, setAskOpen] = useState(false);
  const [askVehicleId, setAskVehicleId] = useState(selectedVehicle?.id || vehicles[0]?.id || '');
  const [askCategory, setAskCategory] = useState<ProblemCategory>('Engine');
  const [askCode, setAskCode] = useState('');
  const [askSymptom, setAskSymptom] = useState<SymptomTag | ''>('');
  const [askTitle, setAskTitle] = useState('');
  const [askDetails, setAskDetails] = useState('');
  const [askBusy, setAskBusy] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const isStaff = isAdmin || isModerator;

  useEffect(() => {
    if (!focusedQuestionId) return;
    const target = questions.find((q) => q.id === focusedQuestionId);
    if (!target) return;

    setFilterMode(target.status === 'solved' ? 'solved' : 'open');
    setCategoryFilter('All');
    setSearchQuery('');
    setExpandedId(target.id);
    setLoadingAnswersFor(target.id);
    fetchAnswersForQuestion(target.id)
      .then((list) => {
        setAnswersByQ((prev) => ({ ...prev, [target.id]: list }));
      })
      .catch(() => {
        // Ignore transient fetch errors
      })
      .finally(() => {
        setLoadingAnswersFor(null);
      });
    onClearFocusedQuestion?.();
  }, [focusedQuestionId, questions, onClearFocusedQuestion]);

  const counts = useMemo(() => {
    let unanswered = 0;
    let open = 0;
    let solved = 0;
    for (const q of questions) {
      if (q.status === 'open') {
        open += 1;
        if (q.answerCount === 0) unanswered += 1;
      } else {
        solved += 1;
      }
    }
    return { unanswered, open, solved, all: questions.length };
  }, [questions]);

  const getQuestionMentionCandidates = (q: HelpQuestion): MentionCandidate[] => {
    const map = new Map<string, MentionCandidate>();
    const push = (uid?: string, username?: string) => {
      if (!uid || !username?.trim()) return;
      if (!map.has(uid)) map.set(uid, { uid, username: username.trim() });
    };
    push(q.authorId, q.authorName);
    for (const ans of answersByQ[q.id] || []) push(ans.authorId, ans.authorName);
    for (const c of mentionCandidates) push(c.uid, c.username);
    return Array.from(map.values());
  };

  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return questions.filter((q) => {
      if (filterMode === 'unanswered' && (q.status !== 'open' || q.answerCount > 0)) return false;
      if (filterMode === 'open' && q.status !== 'open') return false;
      if (filterMode === 'solved' && q.status !== 'solved') return false;
      if (categoryFilter !== 'All' && q.category !== categoryFilter) return false;
      if (!qLower) return true;
      return (
        q.title.toLowerCase().includes(qLower) ||
        q.details.toLowerCase().includes(qLower) ||
        q.vehicleLabel.toLowerCase().includes(qLower) ||
        q.dtcCode.toLowerCase().includes(qLower) ||
        q.symptomTag.toLowerCase().includes(qLower)
      );
    });
  }, [questions, filterMode, categoryFilter, searchQuery]);

  async function toggleExpand(questionId: string) {
    setThreadError(null);
    if (expandedId === questionId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(questionId);
    if (!answersByQ[questionId]) {
      setLoadingAnswersFor(questionId);
      try {
        const list = await fetchAnswersForQuestion(questionId);
        setAnswersByQ((prev) => ({ ...prev, [questionId]: list }));
      } catch {
        setAnswersByQ((prev) => ({ ...prev, [questionId]: [] }));
      } finally {
        setLoadingAnswersFor(null);
      }
    }
  }

  function handleOpenAskModal() {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!isEmailVerified) {
      onNotify('Please verify your email address before asking a troubleshooting question.');
      return;
    }
    if (currentUser.isSuspended) {
      onNotify('Your account is currently suspended.');
      return;
    }
    setAskVehicleId(selectedVehicle?.id || vehicles[0]?.id || '');
    setAskError(null);
    setAskOpen(true);
  }

  async function handleAskSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) return;
    const veh = vehicles.find((v) => v.id === askVehicleId) || vehicles[0];
    if (!veh) {
      setAskError('Select a vehicle first.');
      return;
    }
    setAskError(null);
    setAskBusy(true);
    try {
      const created = await createHelpQuestion(
        {
          vehicle: veh,
          category: askCategory,
          dtcCode: askCode,
          symptomTag: askSymptom,
          title: askTitle,
          details: askDetails,
        },
        currentUser,
      );
      onQuestionsChanged((prev) => [created, ...prev]);
      setAnswersByQ((prev) => ({ ...prev, [created.id]: [] }));
      setExpandedId(created.id);
      setFilterMode('open');
      setAskTitle('');
      setAskDetails('');
      setAskCode('');
      setAskSymptom('');
      setAskOpen(false);
      onNotify('Question posted to the Needs Help feed.');
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Unable to post question.');
    } finally {
      setAskBusy(false);
    }
  }

  async function handleReplySubmit(e: React.FormEvent, q: HelpQuestion) {
    e.preventDefault();
    setThreadError(null);
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!isEmailVerified) {
      setThreadError('Verify your email address before posting diagnostic answers.');
      return;
    }
    if (currentUser.isSuspended) {
      setThreadError('Your account is currently suspended.');
      return;
    }

    const body = replyDrafts[q.id] || '';
    setReplyBusyId(q.id);
    try {
      const created = await createHelpAnswer(q, body, currentUser);
      const mentioned = extractMentionedUsers(
        body,
        getQuestionMentionCandidates(q),
        currentUser.uid,
      );
      if (mentioned.length > 0) {
        void sendMentionNotifications({
          mentioned,
          actor: currentUser,
          targetType: 'help_question',
          targetId: q.id,
          targetTitle: q.title,
          vehicleLabel: q.vehicleLabel,
          body,
        });
      }
      setAnswersByQ((prev) => ({
        ...prev,
        [q.id]: [...(prev[q.id] || []), created],
      }));
      onQuestionsChanged((prev) =>
        prev.map((item) =>
          item.id === q.id ? { ...item, answerCount: item.answerCount + 1 } : item,
        ),
      );
      setReplyDrafts((prev) => ({ ...prev, [q.id]: '' }));
      onNotify('Diagnostic answer posted.');
    } catch (err) {
      setThreadError(err instanceof Error ? err.message : 'Could not post answer.');
    } finally {
      setReplyBusyId(null);
    }
  }

  async function handleAcceptSolution(q: HelpQuestion, ans: HelpAnswer) {
    if (!currentUser || !isEmailVerified) {
      onRequireAuth();
      return;
    }
    setThreadError(null);
    setAcceptBusyId(ans.id);
    try {
      const result = await acceptHelpAnswer(q, ans, currentUser.uid, currentUser.username);
      setAnswersByQ((prev) => ({
        ...prev,
        [q.id]: (prev[q.id] || []).map((a) => (a.id === ans.id ? result.answer : a)),
      }));
      onQuestionsChanged((prev) =>
        prev.map((item) => (item.id === q.id ? result.question : item)),
      );
      await onSolverRewarded();
      onNotify(
        result.awardedRep
          ? `Marked solved! ${ans.authorName} earned +25 Reputation Points.`
          : 'Question marked as solved.',
      );
    } catch (err) {
      setThreadError(err instanceof Error ? err.message : 'Unable to mark solution.');
    } finally {
      setAcceptBusyId(null);
    }
  }

  async function handleDeleteQuestion(q: HelpQuestion) {
    try {
      await deleteHelpQuestion(q.id);
      onQuestionsChanged((prev) => prev.filter((item) => item.id !== q.id));
      onNotify('Question removed.');
    } catch (err) {
      setThreadError(err instanceof Error ? err.message : 'Could not delete question.');
    }
  }

  async function handleDeleteAnswer(q: HelpQuestion, ans: HelpAnswer) {
    try {
      await deleteHelpAnswer(ans);
      setAnswersByQ((prev) => ({
        ...prev,
        [q.id]: (prev[q.id] || []).filter((a) => a.id !== ans.id),
      }));
      onQuestionsChanged((prev) =>
        prev.map((item) =>
          item.id === q.id ? { ...item, answerCount: Math.max(0, item.answerCount - 1) } : item,
        ),
      );
    } catch (err) {
      setThreadError(err instanceof Error ? err.message : 'Could not delete answer.');
    }
  }

  const normalizedAskCode = askCode.trim().toUpperCase();
  const decodedAskCode = OBD_CODE_DICTIONARY[normalizedAskCode];

  return (
    <div className="space-y-6 pb-12">
      {/* Header Card */}
      <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#F97316]">
              <HelpCircle className="w-4 h-4" />
              <span>Community Diagnostic Bench · +25 Reputation per Accepted Solution</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">Needs Help Queue</h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Browse unanswered car troubleshooting questions from owners, share your diagnostic advice, and earn{' '}
              <span className="text-amber-300 font-semibold">+25 reputation points</span> when your reply solves the issue.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenAskModal}
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ask a Question
          </button>
        </div>

        {/* Filter Bar */}
        <div className="pt-3 border-t border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'unanswered', label: 'Unanswered', count: counts.unanswered },
                { id: 'open', label: 'Open', count: counts.open },
                { id: 'solved', label: 'Solved', count: counts.solved },
                { id: 'all', label: 'All', count: counts.all },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  filterMode === tab.id
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'bg-[#0B0D10] text-slate-300 hover:text-white border border-white/10'
                }`}
              >
                {tab.label}{' '}
                <span className="tabular-nums opacity-80">({tab.count})</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <select
              aria-label="Filter questions by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'All' | ProblemCategory)}
              className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-slate-200"
            >
              <option value="All">All Systems</option>
              {PROBLEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search car, OBD-II code, symptom..."
              className="min-h-[40px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500 w-full sm:w-auto sm:min-w-[220px]"
            />
          </div>
        </div>
      </section>

      {threadError && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
          {threadError}
        </div>
      )}

      {/* Question Feed */}
      <div className="space-y-3">
        {filteredQuestions.length === 0 ? (
          <div className="bg-[#131720] border border-white/10 rounded-2xl p-8 text-center space-y-3">
            <p className="text-base font-medium text-white">
              No questions match this filter right now.
            </p>
            <p className="text-sm text-slate-400">
              Stuck on an odd noise or check engine code? Ask verified mechanics and experienced DIYers.
            </p>
            <button
              type="button"
              onClick={handleOpenAskModal}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 font-semibold text-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              Ask the First Question
            </button>
          </div>
        ) : (
          filteredQuestions.map((q) => {
            const isExpanded = expandedId === q.id;
            const answers = answersByQ[q.id] || [];
            const isOwnQuestion = Boolean(currentUser && currentUser.uid === q.authorId);
            const canDeleteQuestion = isStaff || isOwnQuestion;

            return (
              <article
                key={q.id}
                className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden"
              >
                <div className="p-5 space-y-3">
                  {/* Unboxed Metadata Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium text-blue-400">{q.vehicleLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.category}</span>
                      {q.dtcCode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-semibold text-amber-300">
                            {q.dtcCode}
                          </span>
                        </>
                      )}
                      {q.symptomTag && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-300">{q.symptomTag}</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-3 tabular-nums">
                      {q.status === 'solved' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Solved {q.acceptedSolverName ? `by ${q.acceptedSolverName}` : ''}
                        </span>
                      ) : (
                        <span className="text-[#F97316] font-semibold">
                          {q.answerCount === 0 ? 'Unanswered · +25 Rep' : 'Open · +25 Rep'}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleExpand(q.id)}
                    className="w-full text-left flex items-start justify-between gap-4 group cursor-pointer"
                  >
                    <div className="space-y-1.5">
                      <h2 className="text-base sm:text-lg font-semibold text-white group-hover:text-[#F97316] transition-colors">
                        {q.title}
                      </h2>
                      {q.details && (
                        <p className="text-sm text-slate-300 leading-relaxed line-clamp-2">
                          {q.details}
                        </p>
                      )}
                    </div>
                    <span className="min-h-[36px] min-w-[36px] rounded-xl bg-[#0B0D10] border border-white/10 flex items-center justify-center text-slate-400 shrink-0">
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </button>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(q.authorId)}
                        className="font-medium text-slate-200 hover:text-blue-400 inline-flex items-center gap-1"
                      >
                        {q.authorName}
                        {q.authorVerified && (
                          <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                        )}
                      </button>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(q.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleExpand(q.id)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#263042] text-white font-medium whitespace-nowrap cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-blue-400" />
                        <span className="tabular-nums">
                          {q.answerCount} {q.answerCount === 1 ? 'Answer' : 'Answers'}
                        </span>
                      </button>
                      {canDeleteQuestion && (
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q)}
                          aria-label="Delete question"
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Expanded Diagnostic Answers & Reply Box */}
                {isExpanded && (
                  <div className="border-t border-white/10 bg-[#0B0D10]/70 p-5 space-y-4">
                    {q.details && (
                      <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                        {q.details}
                      </p>
                    )}

                    {loadingAnswersFor === q.id ? (
                      <p className="text-xs text-slate-400">Loading diagnostic replies...</p>
                    ) : answers.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        No replies yet. Help diagnose this issue below — accepted answers earn +25 reputation.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {answers.map((ans) => {
                          const canAccept =
                            q.status === 'open' &&
                            currentUser &&
                            (isOwnQuestion || isStaff) &&
                            ans.authorId !== q.authorId &&
                            ans.authorId !== currentUser.uid;
                          const canDeleteAns =
                            isStaff || Boolean(currentUser && currentUser.uid === ans.authorId);

                          return (
                            <div
                              key={ans.id}
                              className={`p-4 rounded-xl border space-y-2 ${
                                ans.isAccepted
                                  ? 'bg-emerald-500/[0.08] border-emerald-500/35'
                                  : 'bg-[#131720] border-white/10'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onOpenProfile(ans.authorId)}
                                    className="font-semibold text-white hover:text-blue-400"
                                  >
                                    {ans.authorName}
                                  </button>

                                  {ans.authorVerified && (
                                    <span className="inline-flex items-center gap-1 text-blue-400 font-semibold">
                                      <ShieldCheck className="w-3.5 h-3.5" />
                                      Verified Mechanic
                                    </span>
                                  )}

                                  {ans.authorCertification && (
                                    <>
                                      <span aria-hidden="true" className="text-slate-500">
                                        ·
                                      </span>
                                      <span className="inline-flex items-center gap-1 text-slate-300">
                                        <Award className="w-3.5 h-3.5 text-amber-400" />
                                        {ans.authorCertification}
                                      </span>
                                    </>
                                  )}

                                  {ans.isAccepted && (
                                    <>
                                      <span aria-hidden="true" className="text-slate-500">
                                        ·
                                      </span>
                                      <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        Accepted Solution (+25 Rep)
                                      </span>
                                    </>
                                  )}
                                </div>

                                <div className="flex items-center gap-2">
                                  {canAccept && (
                                    <button
                                      type="button"
                                      disabled={acceptBusyId === ans.id}
                                      onClick={() => handleAcceptSolution(q, ans)}
                                      className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      {acceptBusyId === ans.id ? 'Saving...' : 'Accept Solution'}
                                    </button>
                                  )}
                                  {canDeleteAns && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteAnswer(q, ans)}
                                      aria-label="Delete answer"
                                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-400"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                                <MentionText
                                  text={ans.body}
                                  candidates={getQuestionMentionCandidates(q)}
                                  onOpenProfile={onOpenProfile}
                                />
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Reply Form */}
                    {q.status === 'open' && (
                      <form
                        onSubmit={(e) => handleReplySubmit(e, q)}
                        className="space-y-2 pt-1"
                      >
                        <div className="flex flex-col sm:flex-row gap-2.5">
                          <textarea
                            rows={2}
                            maxLength={VALIDATION_LIMITS.answerMax}
                            value={replyDrafts[q.id] || ''}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder={
                              currentUser
                                ? 'Share diagnostic steps, checks, or type @name to tag someone...'
                                : 'Sign in to help troubleshoot and earn +25 reputation points...'
                            }
                            className="flex-1 p-3 rounded-xl bg-[#131720] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                          />
                          <button
                            type="submit"
                            disabled={replyBusyId === q.id || !(replyDrafts[q.id] || '').trim()}
                            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                          >
                            <Send className="w-4 h-4" />
                            {replyBusyId === q.id ? 'Posting...' : 'Post Answer'}
                          </button>
                        </div>
                        {currentUser && (
                          <MentionAutocomplete
                            draft={replyDrafts[q.id] || ''}
                            candidates={getQuestionMentionCandidates(q)}
                            excludeUid={currentUser.uid}
                            onInsertMention={(username) =>
                              setReplyDrafts((prev) => ({
                                ...prev,
                                [q.id]: applyMentionSelection(prev[q.id] || '', username),
                              }))
                            }
                          />
                        )}
                      </form>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Ask a Question Modal */}
      {askOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Ask a troubleshooting question"
        >
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#131720] border border-white/10 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-white">Ask for Troubleshooting Help</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Describe what the car is doing so verified mechanics and owners can pinpoint the fix.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAskOpen(false)}
                aria-label="Close modal"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {askError && (
              <p className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
                {askError}
              </p>
            )}

            <form onSubmit={handleAskSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Vehicle</span>
                  <select
                    value={askVehicleId}
                    onChange={(e) => setAskVehicleId(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.year} {v.make} {v.model}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">System</span>
                  <select
                    value={askCategory}
                    onChange={(e) => setAskCategory(e.target.value as ProblemCategory)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  >
                    {PROBLEM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">
                    OBD-II Code (optional)
                  </span>
                  <input
                    type="text"
                    maxLength={12}
                    value={askCode}
                    onChange={(e) => setAskCode(e.target.value.toUpperCase())}
                    placeholder="e.g. P0556"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 font-mono text-sm text-white placeholder:text-slate-500"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">
                    What&apos;s happening? (optional)
                  </span>
                  <select
                    value={askSymptom}
                    onChange={(e) => setAskSymptom(e.target.value as SymptomTag | '')}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
                  >
                    <option value="">Select symptom...</option>
                    {SYMPTOM_TAGS.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {decodedAskCode && (
                <div className="p-3 rounded-xl bg-blue-600/10 border border-blue-500/30 text-xs text-blue-200">
                  <span className="font-mono font-semibold text-white">{normalizedAskCode}:</span>{' '}
                  {decodedAskCode}
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Question Title</span>
                <input
                  type="text"
                  required
                  minLength={VALIDATION_LIMITS.questionTitleMin}
                  maxLength={VALIDATION_LIMITS.questionTitleMax}
                  value={askTitle}
                  onChange={(e) => setAskTitle(e.target.value)}
                  placeholder="e.g. Stiff brake pedal on cold start with P0556 code"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  Details (mileage, when it occurs, what you checked)
                </span>
                <textarea
                  rows={4}
                  maxLength={VALIDATION_LIMITS.questionDetailsMax}
                  value={askDetails}
                  onChange={(e) => setAskDetails(e.target.value)}
                  placeholder="Include engine temp, cold/warm start behavior, and any codes or parts already swapped..."
                  className="w-full p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setAskOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1D2432] text-slate-200 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={askBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-sm font-semibold disabled:opacity-50"
                >
                  {askBusy ? 'Posting...' : 'Post Question'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

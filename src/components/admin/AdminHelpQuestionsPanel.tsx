import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  MessageSquare,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  adminDeleteHelpAnswer,
  adminDeleteHelpQuestion,
  adminUpdateHelpQuestion,
} from '../../services/staffFirestoreService';
import {
  type HelpAnswer,
  type HelpQuestion,
  PROBLEM_CATEGORIES,
  type ProblemCategory,
} from '../../types/repair';

interface AdminHelpQuestionsPanelProps {
  questions: HelpQuestion[];
  answers: HelpAnswer[];
  onRefresh: () => Promise<void>;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminHelpQuestionsPanel({
  questions,
  answers,
  onRefresh,
  onStatus,
  onError,
}: AdminHelpQuestionsPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'solved'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<HelpQuestion | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const answersByQuestion = useMemo(() => {
    const map = new Map<string, HelpAnswer[]>();
    for (const a of answers) {
      const list = map.get(a.questionId) || [];
      list.push(a);
      map.set(a.questionId, list);
    }
    return map;
  }, [answers]);

  const filteredQuestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return questions.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.vehicleLabel.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q) ||
        item.dtcCode.toLowerCase().includes(q) ||
        item.details.toLowerCase().includes(q)
      );
    });
  }, [questions, search, statusFilter]);

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusyId(editing.id);
    try {
      await adminUpdateHelpQuestion(editing.id, {
        title: editing.title,
        details: editing.details,
        category: editing.category,
        dtcCode: editing.dtcCode,
        status: editing.status,
      });
      setEditing(null);
      await onRefresh();
      onStatus('Updated Needs Help thread.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update question.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleStatus(q: HelpQuestion) {
    setBusyId(q.id);
    try {
      const nextStatus = q.status === 'solved' ? 'open' : 'solved';
      await adminUpdateHelpQuestion(q.id, { status: nextStatus });
      await onRefresh();
      onStatus(
        nextStatus === 'open'
          ? `Reopened "${q.title}".`
          : `Marked "${q.title}" as solved/closed.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to change thread status.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteThread(q: HelpQuestion) {
    setBusyId(q.id);
    try {
      await adminDeleteHelpQuestion(q.id, answers);
      if (editing?.id === q.id) setEditing(null);
      await onRefresh();
      onStatus(`Deleted thread "${q.title}" and its replies.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete question.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteAnswer(a: HelpAnswer, q: HelpQuestion) {
    setBusyId(a.id);
    try {
      await adminDeleteHelpAnswer(a, q);
      await onRefresh();
      onStatus(
        a.isAccepted
          ? 'Deleted accepted answer and reopened the thread.'
          : `Deleted reply by ${a.authorName}.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete answer.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">
            Needs Help Q&amp;A ({filteredQuestions.length})
          </h2>
          <p className="text-xs text-slate-400">
            Edit, reopen/close, or remove community troubleshooting questions and replies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'open' | 'solved')}
            className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open Only</option>
            <option value="solved">Solved / Closed</option>
          </select>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, car, DTC, or author..."
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white sm:w-60"
          />
        </div>
      </div>

      {editing && (
        <form
          onSubmit={handleSaveEdit}
          className="bg-[#131720] border border-blue-500/40 rounded-2xl p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Edit Needs Help Thread</h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={editing.category}
              onChange={(e) =>
                setEditing({ ...editing, category: e.target.value as ProblemCategory })
              }
              className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
            >
              {PROBLEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={12}
              value={editing.dtcCode}
              onChange={(e) => setEditing({ ...editing, dtcCode: e.target.value })}
              placeholder="DTC code (optional)"
              className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
            />
            <select
              value={editing.status}
              onChange={(e) =>
                setEditing({ ...editing, status: e.target.value as 'open' | 'solved' })
              }
              className="min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
            >
              <option value="open">Open</option>
              <option value="solved">Solved / Closed</option>
            </select>
          </div>
          <input
            type="text"
            required
            minLength={8}
            maxLength={160}
            value={editing.title}
            onChange={(e) => setEditing({ ...editing, title: e.target.value })}
            placeholder="Question title"
            className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white"
          />
          <textarea
            rows={3}
            maxLength={1000}
            value={editing.details}
            onChange={(e) => setEditing({ ...editing, details: e.target.value })}
            placeholder="Question details"
            className="w-full px-3 py-2 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busyId === editing.id}
              className="min-h-[38px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              Save Changes
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="min-h-[38px] px-4 rounded-xl bg-[#1D2432] text-slate-300 text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="bg-[#131720] border border-white/10 rounded-2xl overflow-hidden divide-y divide-white/10">
        {filteredQuestions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No Needs Help threads match your filters.
          </div>
        ) : (
          filteredQuestions.map((q) => {
            const linkedAnswers = answersByQuestion.get(q.id) || [];
            const isExpanded = expandedId === q.id;
            const isBusy = busyId === q.id;
            return (
              <div key={q.id} className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                      <span
                        className={
                          q.status === 'solved'
                            ? 'text-emerald-400 font-semibold'
                            : 'text-amber-300 font-semibold'
                        }
                      >
                        {q.status === 'solved' ? 'Solved / Closed' : 'Open'}
                      </span>
                      <span>· {q.category}</span>
                      {q.dtcCode && (
                        <span className="font-mono text-[#F97316]">· {q.dtcCode}</span>
                      )}
                      {q.vehicleLabel && <span>· {q.vehicleLabel}</span>}
                    </div>
                    <div className="text-sm font-semibold text-white">{q.title}</div>
                    {q.details && (
                      <p className="text-xs text-slate-300 line-clamp-2">{q.details}</p>
                    )}
                    <div className="text-[11px] text-slate-500">
                      Asked by <span className="text-slate-300">{q.authorName}</span> ·{' '}
                      {new Date(q.createdAt).toLocaleDateString()} ·{' '}
                      <span className="tabular-nums">
                        {linkedAnswers.length} {linkedAnswers.length === 1 ? 'reply' : 'replies'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : q.id)}
                      className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Replies ({linkedAnswers.length})
                      {isExpanded ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setEditing(q)}
                      className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-[#1D2432] text-[11px] text-blue-300 hover:text-white cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleStatus(q)}
                      className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                    >
                      {q.status === 'solved' ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reopen
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Close Solved
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteThread(q)}
                      className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-red-500/10 text-[11px] text-red-300 hover:bg-red-500/20 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="pt-3 border-t border-white/10 space-y-2">
                    {linkedAnswers.length === 0 ? (
                      <div className="text-xs text-slate-500 italic">No replies on this thread.</div>
                    ) : (
                      linkedAnswers.map((a) => (
                        <div
                          key={a.id}
                          className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[#0B0D10] border border-white/10"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="text-[11px] text-slate-400">
                              <span className="font-semibold text-white">{a.authorName}</span>
                              {a.authorVerified ? ' · Verified Mechanic' : ''}
                              {a.isAccepted ? (
                                <span className="text-emerald-400 font-semibold">
                                  {' '}
                                  · Accepted Solution
                                </span>
                              ) : null}{' '}
                              · {new Date(a.createdAt).toLocaleDateString()}
                            </div>
                            <p className="text-xs text-slate-200 whitespace-pre-wrap">{a.body}</p>
                          </div>
                          <button
                            type="button"
                            disabled={busyId === a.id}
                            onClick={() => handleDeleteAnswer(a, q)}
                            className="shrink-0 min-h-[30px] px-2.5 rounded-lg bg-red-500/10 text-[11px] text-red-300 hover:bg-red-500/20 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

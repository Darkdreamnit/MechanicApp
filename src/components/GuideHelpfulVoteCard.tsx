import React, { useEffect, useState } from 'react';
import { CheckCircle2, ThumbsDown, ThumbsUp } from 'lucide-react';
import {
  fetchMyGuideVote,
  submitGuideHelpfulVote,
} from '../services/guideFeedbackService';
import { NEGATIVE_FEEDBACK_REASONS } from '../types/expansion';

interface GuideHelpfulVoteCardProps {
  guideId: string;
  guideTitle: string;
  userId?: string;
}

export function GuideHelpfulVoteCard({
  guideId,
  guideTitle,
  userId,
}: GuideHelpfulVoteCardProps) {
  const [existingVote, setExistingVote] = useState<{
    helpful: boolean;
    reasons: string[];
    comment: string;
  } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [changing, setChanging] = useState(false);
  const [showFollowup, setShowFollowup] = useState(false);
  const [selectedReasons, setSelectedReasons] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    setChanging(false);
    setShowFollowup(false);
    setSavedMsg(null);
    setErrMsg(null);
    fetchMyGuideVote(guideId, userId)
      .then((vote) => {
        if (!active) return;
        setExistingVote(vote);
        if (vote) {
          setSelectedReasons(vote.reasons);
          setComment(vote.comment);
        } else {
          setSelectedReasons([]);
          setComment('');
        }
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [guideId, userId]);

  const handleVote = async (helpful: boolean) => {
    setBusy(true);
    setErrMsg(null);
    setSavedMsg(null);
    const isUpdate = Boolean(existingVote);
    try {
      await submitGuideHelpfulVote({
        guideId,
        guideTitle,
        userId,
        helpful,
        reasons: helpful ? [] : selectedReasons,
        comment: helpful ? '' : comment,
        isUpdate,
      });
      setExistingVote({
        helpful,
        reasons: helpful ? [] : selectedReasons,
        comment: helpful ? '' : comment,
      });
      setChanging(false);
      if (helpful) {
        setShowFollowup(false);
        setSavedMsg('Thanks for letting us know this guide helped!');
      } else {
        setShowFollowup(true);
        setSavedMsg('Thanks for your feedback.');
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to save your vote right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveFollowup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrMsg(null);
    try {
      await submitGuideHelpfulVote({
        guideId,
        guideTitle,
        userId,
        helpful: false,
        reasons: selectedReasons,
        comment,
        isUpdate: true,
      });
      setExistingVote({ helpful: false, reasons: selectedReasons, comment });
      setShowFollowup(false);
      setSavedMsg('Thank you — your feedback helps us improve this guide.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to save feedback details.');
    } finally {
      setBusy(false);
    }
  };

  const toggleReason = (reason: string) => {
    setSelectedReasons((prev) =>
      prev.includes(reason) ? prev.filter((r) => r !== reason) : [...prev, reason],
    );
  };

  if (!loaded) return null;

  const showButtons = !existingVote || changing;

  return (
    <section
      aria-label="Guide helpfulness feedback"
      className="rounded-2xl border border-white/10 bg-[#131720] p-5 sm:p-6 space-y-4 print:hidden"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-white">
            Did this guide help you fix the problem?
          </h2>
          {existingVote && !changing && !showFollowup ? (
            <p className="text-xs text-emerald-300 inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                {savedMsg ||
                  (existingVote.helpful
                    ? 'You voted: Yes, it helped! Thank you.'
                    : 'You voted: No, I still need help. Thank you for letting us know.')}
              </span>
            </p>
          ) : (
            <p className="text-xs text-slate-400">
              Your feedback helps us improve repair steps, photos, and troubleshooting notes.
            </p>
          )}
        </div>

        {showButtons ? (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleVote(true)}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <ThumbsUp className="w-4 h-4 shrink-0" />
              <span>Yes, it helped!</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleVote(false)}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#1D2432] hover:bg-[#273145] border border-white/15 disabled:opacity-60 text-slate-100 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <ThumbsDown className="w-4 h-4 shrink-0" />
              <span>No, I still need help.</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setChanging(true);
              setShowFollowup(false);
            }}
            className="text-xs font-medium text-slate-400 hover:text-white underline self-start sm:self-auto cursor-pointer"
          >
            Change vote
          </button>
        )}
      </div>

      {showFollowup && (
        <form
          onSubmit={handleSaveFollowup}
          className="pt-4 border-t border-white/10 space-y-3"
        >
          <p className="text-xs font-semibold text-white">
            What information were you missing? <span className="text-slate-400 font-normal">(optional)</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {NEGATIVE_FEEDBACK_REASONS.map((reason) => {
              const checked = selectedReasons.includes(reason);
              return (
                <label
                  key={reason}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[#F97316]/15 border-[#F97316]/45 text-white'
                      : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleReason(reason)}
                    className="w-4 h-4 accent-[#F97316]"
                  />
                  <span>{reason}</span>
                </label>
              );
            })}
          </div>
          <textarea
            rows={2}
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Optional note: tell us which step, vehicle detail, or tool was missing..."
            className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F97316]"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowFollowup(false)}
              className="min-h-[36px] px-3 rounded-lg bg-[#1D2432] text-xs text-slate-300 cursor-pointer"
            >
              Skip
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[36px] px-4 rounded-lg bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-slate-950 text-xs font-semibold cursor-pointer"
            >
              {busy ? 'Saving...' : 'Send Feedback'}
            </button>
          </div>
        </form>
      )}

      {errMsg && <p className="text-xs text-rose-300">{errMsg}</p>}
    </section>
  );
}

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Edit3,
  MessageSquare,
  Send,
  ShieldCheck,
  Star,
  ThumbsUp,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  createGuideComment,
  deleteGuideComment,
  fetchCommentsForGuide,
  fetchUserVoteForGuide,
  submitGuideVote,
} from '../services/firestoreService';
import type {
  GuideComment,
  GuideVote,
  RepairGuide,
  UserPublicProfile,
} from '../types/repair';

interface GuideDetailViewProps {
  guide: RepairGuide;
  currentUser: UserPublicProfile | null;
  isEmailVerified: boolean;
  isAdmin: boolean;
  isModerator: boolean;
  onBack: () => void;
  onGuideUpdated: (updated: RepairGuide) => void;
  onEditGuide: (guide: RepairGuide) => void;
  onDeleteGuide: (guide: RepairGuide) => Promise<void>;
  onOpenAuthorProfile: (uid: string) => void;
  onRequireAuth: () => void;
}

export function GuideDetailView({
  guide,
  currentUser,
  isEmailVerified,
  isAdmin,
  isModerator,
  onBack,
  onGuideUpdated,
  onEditGuide,
  onDeleteGuide,
  onOpenAuthorProfile,
  onRequireAuth,
}: GuideDetailViewProps) {
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [userVote, setUserVote] = useState<GuideVote | null>(null);
  const [voteBusy, setVoteBusy] = useState(false);
  const [voteFeedback, setVoteFeedback] = useState<string | null>(null);

  const [comments, setComments] = useState<GuideComment[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [isQuestion, setIsQuestion] = useState(true);
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  const [lightboxUrl, setLightboxUrl] = useState<{ url: string; caption: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isOwnGuide = Boolean(currentUser && currentUser.uid === guide.authorId);
  const isStaff = isAdmin || isModerator;
  const canManage = isOwnGuide || isStaff;

  useEffect(() => {
    let active = true;
    fetchCommentsForGuide(guide.id)
      .then((list) => {
        if (active) setComments(list);
      })
      .catch(() => {
        // Starter preview guide before DB seed
      });

    if (currentUser) {
      fetchUserVoteForGuide(guide.id, currentUser.uid)
        .then((v) => {
          if (active) setUserVote(v);
        })
        .catch(() => {
          // Ignore if unseeded
        });
    } else {
      setUserVote(null);
    }

    return () => {
      active = false;
    };
  }, [guide.id, currentUser]);

  function toggleStep(stepNumber: number) {
    setCheckedSteps((prev) => ({ ...prev, [stepNumber]: !prev[stepNumber] }));
  }

  async function handleVote(nextStars: number, nextHelpful: boolean) {
    setVoteFeedback(null);
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!isEmailVerified) {
      setVoteFeedback('Please verify your email address before rating or voting.');
      return;
    }
    if (isOwnGuide) {
      setVoteFeedback('You cannot rate or upvote your own repair guide.');
      return;
    }
    setVoteBusy(true);
    try {
      const result = await submitGuideVote(guide, currentUser.uid, nextStars, nextHelpful);
      setUserVote(result.vote);
      onGuideUpdated(result.guide);
      setVoteFeedback('Rating saved.');
    } catch (err) {
      setVoteFeedback(err instanceof Error ? err.message : 'Unable to save rating.');
    } finally {
      setVoteBusy(false);
    }
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCommentError(null);
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!isEmailVerified) {
      setCommentError('Please verify your email address before posting questions or comments.');
      return;
    }
    setCommentBusy(true);
    try {
      const created = await createGuideComment(guide, currentUser, commentBody, isQuestion);
      setComments((prev) => [created, ...prev]);
      onGuideUpdated({ ...guide, commentCount: guide.commentCount + 1 });
      setCommentBody('');
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Failed to post comment.');
    } finally {
      setCommentBusy(false);
    }
  }

  async function handleDeleteComment(cmt: GuideComment) {
    try {
      await deleteGuideComment(cmt);
      setComments((prev) => prev.filter((c) => c.id !== cmt.id));
      onGuideUpdated({ ...guide, commentCount: Math.max(0, guide.commentCount - 1) });
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Unable to delete comment.');
    }
  }

  const completedCount = Object.values(checkedSteps).filter(Boolean).length;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl bg-[#131720] hover:bg-[#1B212E] border border-white/10 text-sm font-medium text-slate-200 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Fixes
        </button>

        {canManage && (
          <div className="flex items-center gap-2">
            {isOwnGuide && (
              <button
                type="button"
                onClick={() => onEditGuide(guide)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-[#131720] hover:bg-[#1D2330] border border-white/10 text-xs font-medium text-slate-200"
              >
                <Edit3 className="w-4 h-4 text-blue-400" />
                Edit Guide
              </button>
            )}
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onDeleteGuide(guide)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white"
              >
                Confirm Delete
              </button>
            )}
          </div>
        )}
      </div>

      {/* Guide Header Card */}
      <article className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span className="font-medium text-blue-400">{guide.vehicleLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{guide.category}</span>
          <span aria-hidden="true">·</span>
          <span>{guide.problemTitle}</span>
          {guide.isVerifiedGuide && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Verified Guide
              </span>
            </>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight">{guide.title}</h1>

        {guide.summary && (
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{guide.summary}</p>
        )}

        {/* Specs & Author Strip */}
        <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onOpenAuthorProfile(guide.authorId)}
            className="flex items-center gap-3 text-left group cursor-pointer"
          >
            {guide.authorPhotoUrl ? (
              <img
                src={guide.authorPhotoUrl}
                alt={guide.authorName}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border border-white/15"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-[#1E2533] border border-white/15 flex items-center justify-center text-sm font-semibold text-white">
                {guide.authorName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-white group-hover:text-blue-400 transition-colors">
                <span>{guide.authorName}</span>
                {guide.authorVerified && (
                  <ShieldCheck className="w-4 h-4 text-blue-400" aria-label="Verified Mechanic" />
                )}
              </div>
              <div className="text-xs text-slate-400 tabular-nums">
                Reputation {guide.authorReputation} · Posted{' '}
                {new Date(guide.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </div>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-4 text-sm tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-slate-200 font-medium">
              <Wrench className="w-4 h-4 text-[#F97316]" />
              {guide.difficulty}
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <Clock className="w-4 h-4 text-slate-400" />
              {guide.estimatedTime}
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-400 font-semibold">
              <Star className="w-4 h-4 fill-amber-400" />
              {guide.ratingCount > 0 ? guide.averageRating.toFixed(1) : 'Unrated'} ({guide.ratingCount})
            </span>
          </div>
        </div>
      </article>

      {/* Tools & Parts Grid */}
      {(guide.tools.length > 0 || guide.parts.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-white">Tools Needed</h2>
            {guide.tools.length === 0 ? (
              <p className="text-xs text-slate-400">Basic hand tools only.</p>
            ) : (
              <ul className="space-y-2 text-sm text-slate-200">
                {guide.tools.map((tool, i) => (
                  <li key={`${tool}-${i}`} className="flex items-start gap-2.5">
                    <span className="text-[#F97316] font-mono text-xs mt-1">•</span>
                    <span>{tool}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-semibold text-white">Parts &amp; Part Numbers</h2>
            {guide.parts.length === 0 ? (
              <p className="text-xs text-slate-400">No replacement parts listed.</p>
            ) : (
              <ul className="space-y-2 text-sm text-slate-200">
                {guide.parts.map((part, i) => (
                  <li key={`${part}-${i}`} className="flex items-start gap-2.5">
                    <span className="text-blue-400 font-mono text-xs mt-1">#</span>
                    <span className="font-mono text-[13px] text-slate-100">{part}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* Repair Photos with Captions */}
      {guide.photos.length > 0 && (
        <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              Reference Photos ({guide.photos.length})
            </h2>
            <span className="text-xs text-slate-400">Tap any photo to zoom</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {guide.photos.map((photo, idx) => (
              <figure
                key={`${photo.url}-${idx}`}
                className="bg-[#0B0D10] border border-white/10 rounded-xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setLightboxUrl(photo)}
                  className="w-full aspect-[4/3] block overflow-hidden cursor-zoom-in"
                >
                  <img
                    src={photo.url}
                    alt={photo.caption || `Step photo ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                  />
                </button>
                {photo.caption && (
                  <figcaption className="p-3 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-white/10">
                    {photo.caption}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Step-by-Step Garage Checklist */}
      <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Step-by-Step Instructions</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tap a step number to check it off as you work in the engine bay.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-300 tabular-nums">
            {completedCount}/{guide.steps.length} done
          </span>
        </div>

        <ol className="space-y-3">
          {guide.steps.map((step) => {
            const done = Boolean(checkedSteps[step.stepNumber]);
            return (
              <li
                key={step.stepNumber}
                className={`p-4 sm:p-5 rounded-xl border transition-colors ${
                  done
                    ? 'bg-emerald-500/[0.06] border-emerald-500/30'
                    : 'bg-[#0B0D10] border-white/10'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <button
                    type="button"
                    onClick={() => toggleStep(step.stepNumber)}
                    aria-label={`Mark step ${step.stepNumber} as ${done ? 'incomplete' : 'complete'}`}
                    className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center font-mono text-sm font-bold shrink-0 transition-colors cursor-pointer ${
                      done
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#1A202D] text-[#F97316] border border-white/10 hover:bg-[#232B3C]'
                    }`}
                  >
                    {done ? <Check className="w-5 h-5" /> : step.stepNumber}
                  </button>

                  <div className="space-y-1.5 min-w-0 pt-0.5">
                    <h3
                      className={`text-base font-semibold ${
                        done ? 'text-emerald-200 line-through' : 'text-white'
                      }`}
                    >
                      {step.title}
                    </h3>
                    <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                      {step.instruction}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Rating & Helpful Vote Section */}
      <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">Did this fix solve your issue?</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {isOwnGuide
                ? 'Authors cannot rate or upvote their own repair guides.'
                : 'Rate 1–5 stars or mark Helpful to boost accurate repairs.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1" role="group" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((starVal) => {
                const filled = (userVote?.stars || 0) >= starVal;
                return (
                  <button
                    key={starVal}
                    type="button"
                    disabled={voteBusy || isOwnGuide}
                    onClick={() => handleVote(starVal, userVote?.helpful ?? true)}
                    aria-label={`Rate ${starVal} out of 5 stars`}
                    className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-white/5 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        filled ? 'text-amber-400 fill-amber-400' : 'text-slate-500'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={voteBusy || isOwnGuide}
              onClick={() =>
                handleVote(userVote?.stars || 5, !(userVote?.helpful ?? false))
              }
              className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-50 cursor-pointer ${
                userVote?.helpful
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-[#0B0D10] hover:bg-[#19202D] border-white/10 text-slate-200'
              }`}
            >
              <ThumbsUp className="w-4 h-4" />
              <span>Helpful ({guide.helpfulCount})</span>
            </button>
          </div>
        </div>

        {voteFeedback && (
          <p className="text-xs text-blue-300">{voteFeedback}</p>
        )}
      </section>

      {/* Q&A and Comments */}
      <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white inline-flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-blue-400" />
            Questions &amp; Follow-Ups ({comments.length})
          </h2>
        </div>

        <form onSubmit={handleCommentSubmit} className="space-y-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsQuestion(true)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors ${
                isQuestion
                  ? 'bg-[#F97316] text-slate-950 font-semibold'
                  : 'bg-[#0B0D10] text-slate-300 border border-white/10'
              }`}
            >
              Ask a Question
            </button>
            <button
              type="button"
              onClick={() => setIsQuestion(false)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors ${
                !isQuestion
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'bg-[#0B0D10] text-slate-300 border border-white/10'
              }`}
            >
              Share a Tip
            </button>
          </div>

          {commentError && (
            <p className="text-xs text-red-300">{commentError}</p>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <textarea
              rows={2}
              maxLength={600}
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder={
                currentUser
                  ? isQuestion
                    ? 'Ask about torque specs, tool clearance, or symptoms...'
                    : 'Add a helpful note or confirmation from your own repair...'
                  : 'Sign in to ask a question or share a tip...'
              }
              className="flex-1 p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={commentBusy || !commentBody.trim()}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" />
              Post
            </button>
          </div>
        </form>

        <div className="divide-y divide-white/10">
          {comments.length === 0 ? (
            <p className="text-xs text-slate-400 py-3">
              No questions or tips posted yet. Be the first to ask.
            </p>
          ) : (
            comments.map((cmt) => {
              const canDeleteCmt =
                isStaff || (currentUser && currentUser.uid === cmt.authorId);
              return (
                <div key={cmt.id} className="py-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">{cmt.authorName}</span>
                      {cmt.authorVerified && (
                        <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                      )}
                      <span aria-hidden="true">·</span>
                      <span className={cmt.isQuestion ? 'text-[#F97316]' : 'text-blue-400'}>
                        {cmt.isQuestion ? 'Question' : 'Tip'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(cmt.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>

                    {canDeleteCmt && (
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(cmt)}
                        aria-label="Delete comment"
                        className="text-slate-500 hover:text-red-400 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">{cmt.body}</p>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Photo Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="max-w-3xl w-full bg-[#131720] border border-white/10 rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <span className="text-xs text-slate-300 truncate">{lightboxUrl.caption || 'Repair Photo'}</span>
              <button
                type="button"
                onClick={() => setLightboxUrl(null)}
                aria-label="Close photo zoom"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={lightboxUrl.url}
              alt={lightboxUrl.caption}
              referrerPolicy="no-referrer"
              className="w-full max-h-[75vh] object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}

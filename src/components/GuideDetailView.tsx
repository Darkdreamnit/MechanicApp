import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit3,
  Film,
  Flag,
  Gauge,
  MessageSquare,
  Printer,
  Send,
  ShieldCheck,
  Star,
  ThumbsUp,
  Trash2,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import {
  createGuideComment,
  deleteGuideComment,
  fetchCommentsForGuide,
  fetchUserVoteForGuide,
  fetchUserWalletSaving,
  submitContentReport,
  submitGuideVote,
  submitWalletSaving,
} from '../services/firestoreService';
import {
  type GuideComment,
  type GuideVote,
  REPORT_REASONS,
  type RepairGuide,
  type ReportReason,
  type ReportTargetType,
  type UserPublicProfile,
  VALIDATION_LIMITS,
  type WalletSaving,
  type WalletSavingsSummary,
} from '../types/repair';

interface GuideDetailViewProps {
  guide: RepairGuide;
  currentUser: UserPublicProfile | null;
  isEmailVerified: boolean;
  isAdmin: boolean;
  isModerator: boolean;
  walletSavingsSummary: WalletSavingsSummary;
  onWalletSavingLogged: () => Promise<void>;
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
  walletSavingsSummary,
  onWalletSavingLogged,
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

  const [userWalletSaving, setUserWalletSaving] = useState<WalletSaving | null>(null);
  const [walletAmount, setWalletAmount] = useState<number>(250);
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletFeedback, setWalletFeedback] = useState<string | null>(null);

  const [comments, setComments] = useState<GuideComment[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [isQuestion, setIsQuestion] = useState(true);
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  const [lightboxUrl, setLightboxUrl] = useState<{ url: string; caption: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    targetTitle: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason>(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSuccess, setReportSuccess] = useState<string | null>(null);

  const isOwnGuide = Boolean(currentUser && currentUser.uid === guide.authorId);
  const isStaff = isAdmin || isModerator;
  const canManage = isOwnGuide || isStaff;

  const torqueSpecs = guide.steps.filter((s) => Boolean(s.torqueSpec && s.torqueSpec.trim()));
  const guideVideos = guide.videos || [];
  const guideSavedDollars = walletSavingsSummary.byGuideDollars[guide.id] || 0;
  const guideSavedCount = walletSavingsSummary.byGuideCount[guide.id] || 0;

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
      fetchUserWalletSaving(guide.id, currentUser.uid)
        .then((ws) => {
          if (active) {
            setUserWalletSaving(ws);
            if (ws) setWalletAmount(ws.amountSaved);
          }
        })
        .catch(() => {
          // Ignore if unseeded
        });
    } else {
      setUserVote(null);
      setUserWalletSaving(null);
    }

    return () => {
      active = false;
    };
  }, [guide.id, currentUser]);

  function toggleStep(stepNumber: number) {
    setCheckedSteps((prev) => ({ ...prev, [stepNumber]: !prev[stepNumber] }));
  }

  function openReportDialog(target: {
    targetType: ReportTargetType;
    targetId: string;
    targetTitle: string;
  }) {
    setReportSuccess(null);
    setReportError(null);
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!isEmailVerified) {
      setReportSuccess('Please verify your email address before flagging content.');
      return;
    }
    setReportReason(REPORT_REASONS[0]);
    setReportDetails('');
    setReportTarget(target);
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reportTarget || !currentUser) return;
    setReportBusy(true);
    setReportError(null);
    try {
      await submitContentReport({
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        guideId: guide.id,
        targetTitle: reportTarget.targetTitle,
        reporter: currentUser,
        reason: reportReason,
        details: reportDetails,
      });
      setReportTarget(null);
      setReportDetails('');
      setReportSuccess('Report submitted to the moderation queue. Thank you for keeping TorqueBay safe.');
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setReportBusy(false);
    }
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

  async function handleSaveWalletClaim(e: React.FormEvent) {
    e.preventDefault();
    setWalletFeedback(null);
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!isEmailVerified) {
      setWalletFeedback('Please verify your email address before logging DIY savings.');
      return;
    }
    setWalletBusy(true);
    try {
      const saved = await submitWalletSaving(guide, currentUser.uid, walletAmount);
      setUserWalletSaving(saved);
      await onWalletSavingLogged();
      setWalletFeedback(`Logged $${saved.amountSaved.toLocaleString()} saved to the community wallet counter!`);
    } catch (err) {
      setWalletFeedback(err instanceof Error ? err.message : 'Unable to save wallet estimate.');
    } finally {
      setWalletBusy(false);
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
    <div className="print-sheet max-w-4xl mx-auto space-y-6 pb-16 print:pb-0 print:space-y-4">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl bg-[#131720] hover:bg-[#1B212E] border border-white/10 text-sm font-medium text-slate-200 whitespace-nowrap transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Fixes
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-[#131720] hover:bg-[#1D2330] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#F97316]" />
            Print Shop Sheet
          </button>

          {!isOwnGuide && (
            <button
              type="button"
              onClick={() =>
                openReportDialog({
                  targetType: 'guide',
                  targetId: guide.id,
                  targetTitle: guide.title,
                })
              }
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-[#131720] hover:bg-[#1D2330] border border-white/10 text-xs font-medium text-slate-300 hover:text-amber-300 whitespace-nowrap transition-colors cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              Report
            </button>
          )}

          {canManage && (
            <>
              {(isOwnGuide || isAdmin) && (
                <button
                  type="button"
                  onClick={() => onEditGuide(guide)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-[#131720] hover:bg-[#1D2330] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap"
                >
                  <Edit3 className="w-4 h-4 text-blue-400" />
                  Edit Guide
                </button>
              )}
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300 whitespace-nowrap"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onDeleteGuide(guide)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white whitespace-nowrap"
                >
                  Confirm Delete
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {reportSuccess && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs text-blue-200 print:hidden">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
            <span>{reportSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setReportSuccess(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Printable Shop Sheet Header (Print-only brand label) */}
      <div className="hidden print:flex items-center justify-between border-b border-slate-300 pb-2 text-xs text-slate-600">
        <span className="font-bold text-slate-900">TorqueBay · Printable Garage Shop Sheet</span>
        <span>
          Printed{' '}
          {new Date().toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </span>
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
                className="w-10 h-10 rounded-full object-cover border border-white/15 print:hidden"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-[#1E2533] border border-white/15 flex items-center justify-center text-sm font-semibold text-white print:hidden">
                {guide.authorName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white group-hover:text-blue-400 transition-colors">
                <span>{guide.authorName}</span>
                {guide.authorVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400">
                    <ShieldCheck className="w-4 h-4" />
                    Verified Mechanic
                  </span>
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 print:grid-cols-2">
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

      {/* Torque Specs Quick-Reference Summary */}
      {torqueSpecs.length > 0 && (
        <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white inline-flex items-center gap-2">
              <Gauge className="w-4 h-4 text-[#F97316]" />
              Torque Specs Quick Reference
            </h2>
            <span className="text-xs text-slate-400 tabular-nums">
              {torqueSpecs.length} {torqueSpecs.length === 1 ? 'fastener' : 'fasteners'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {torqueSpecs.map((step) => (
              <div
                key={`torque-summary-${step.stepNumber}`}
                className="print-torque flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#0B0D10] border border-[#F97316]/30"
              >
                <div className="min-w-0">
                  <div className="text-xs text-slate-400 tabular-nums">
                    Step {step.stepNumber}
                  </div>
                  <div className="text-xs sm:text-sm font-medium text-slate-200 truncate">
                    {step.title}
                  </div>
                </div>
                <span className="font-mono text-xs sm:text-sm font-semibold text-[#F97316] shrink-0">
                  {step.torqueSpec}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Video Clips */}
      {guideVideos.length > 0 && (
        <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4 print:hidden">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white inline-flex items-center gap-2">
              <Film className="w-4 h-4 text-[#F97316]" />
              Quick Video Clips ({guideVideos.length})
            </h2>
            <span className="text-xs text-slate-400">15–30s audio &amp; clip walkthroughs</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {guideVideos.map((clip, idx) => (
              <figure
                key={`${clip.url}-${idx}`}
                className="bg-[#0B0D10] border border-white/10 rounded-xl overflow-hidden"
              >
                <div className="aspect-video bg-black">
                  <video
                    src={clip.url}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-contain"
                  />
                </div>
                {(clip.caption || clip.durationSec) && (
                  <figcaption className="p-3 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-white/10 space-y-1">
                    {clip.durationSec ? (
                      <div className="text-[11px] font-mono text-[#F97316]">
                        {clip.durationSec}s clip
                      </div>
                    ) : null}
                    {clip.caption && <div>{clip.caption}</div>}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Repair Photos with Captions */}
      {guide.photos.length > 0 && (
        <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              Reference Photos ({guide.photos.length})
            </h2>
            <span className="text-xs text-slate-400 print:hidden">Tap any photo to zoom</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:grid-cols-2">
            {guide.photos.map((photo, idx) => (
              <figure
                key={`${photo.url}-${idx}`}
                className="bg-[#0B0D10] border border-white/10 rounded-xl overflow-hidden break-inside-avoid"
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
            <p className="text-xs text-slate-400 mt-0.5 print:hidden">
              Tap a step number to check it off as you work in the engine bay.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-300 tabular-nums print:hidden">
            {completedCount}/{guide.steps.length} done
          </span>
        </div>

        <ol className="space-y-3">
          {guide.steps.map((step) => {
            const done = Boolean(checkedSteps[step.stepNumber]);
            return (
              <li
                key={step.stepNumber}
                className={`p-4 sm:p-5 rounded-xl border transition-colors break-inside-avoid ${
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
                    {done ? (
                      <>
                        <Check className="w-5 h-5 print:hidden" />
                        <span className="hidden print:inline">{step.stepNumber}</span>
                      </>
                    ) : (
                      step.stepNumber
                    )}
                  </button>

                  <div className="space-y-2 min-w-0 pt-0.5 flex-1">
                    <h3
                      className={`text-base font-semibold ${
                        done ? 'text-emerald-200 line-through print:no-underline' : 'text-white'
                      }`}
                    >
                      {step.title}
                    </h3>
                    <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                      {step.instruction}
                    </p>
                    {step.torqueSpec && step.torqueSpec.trim() && (
                      <div className="print-torque inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F97316]/10 border border-[#F97316]/30 text-xs text-amber-200">
                        <Gauge className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                        <span>Torque Spec:</span>
                        <span className="font-mono font-semibold text-white">
                          {step.torqueSpec}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Rating & Helpful Vote Section */}
      <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4 print:hidden">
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

      {/* Saved My Wallet DIY Savings Counter */}
      <section className="bg-[#131720] border border-emerald-500/25 rounded-2xl p-5 sm:p-6 space-y-4 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white inline-flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-400" />
              Saved My Wallet Counter
            </h2>
            <p className="text-xs text-slate-400 tabular-nums">
              This fix saved owners{' '}
              <span className="font-semibold text-emerald-400">
                ${guideSavedDollars.toLocaleString()}
              </span>{' '}
              ({guideSavedCount} {guideSavedCount === 1 ? 'claim' : 'claims'})
              <span aria-hidden="true"> · </span>
              Site-wide DIY total:{' '}
              <span className="font-semibold text-white">
                ${walletSavingsSummary.siteTotalDollars.toLocaleString()}
              </span>
            </p>
          </div>
          {userWalletSaving && (
            <span className="text-xs font-semibold text-emerald-300 tabular-nums">
              You logged ${userWalletSaving.amountSaved.toLocaleString()} saved
            </span>
          )}
        </div>

        <form onSubmit={handleSaveWalletClaim} className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {[100, 250, 450, 800].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setWalletAmount(preset)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                  walletAmount === preset
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-[#0B0D10] border border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                ${preset}
              </button>
            ))}

            <div className="relative flex-1 min-w-[140px]">
              <DollarSign className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="number"
                min={VALIDATION_LIMITS.walletSavingMin}
                max={VALIDATION_LIMITS.walletSavingMax}
                aria-label="Estimated dollars saved"
                value={walletAmount}
                onChange={(e) => setWalletAmount(Number(e.target.value))}
                className="w-full min-h-[38px] pl-8 pr-3 rounded-lg bg-[#0B0D10] border border-white/10 font-mono text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={walletBusy}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5" />
              {walletBusy
                ? 'Saving...'
                : userWalletSaving
                  ? 'Update Saved Amount'
                  : 'Saved My Wallet'}
            </button>
          </div>
          {walletFeedback && (
            <p className="text-xs text-emerald-300">{walletFeedback}</p>
          )}
        </form>
      </section>

      {/* Q&A and Comments */}
      <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5 print:hidden">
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
              const isOwnCmt = Boolean(currentUser && currentUser.uid === cmt.authorId);
              const canDeleteCmt = isStaff || isOwnCmt;
              return (
                <div key={cmt.id} className="py-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">{cmt.authorName}</span>
                      {cmt.authorVerified && (
                        <span className="inline-flex items-center gap-1 text-blue-400 font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Verified Mechanic
                        </span>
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

                    <div className="flex items-center gap-1">
                      {!isOwnCmt && (
                        <button
                          type="button"
                          onClick={() =>
                            openReportDialog({
                              targetType: 'comment',
                              targetId: cmt.id,
                              targetTitle: cmt.body.slice(0, 120),
                            })
                          }
                          aria-label="Report comment"
                          title="Report comment"
                          className="text-slate-500 hover:text-amber-300 p-1.5 rounded-lg"
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canDeleteCmt && (
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(cmt)}
                          aria-label="Delete comment"
                          className="text-slate-500 hover:text-red-400 p-1.5 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">{cmt.body}</p>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Report Content Modal */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          onClick={() => setReportTarget(null)}
        >
          <div
            className="w-full max-w-md bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="report-modal-title" className="text-lg font-bold text-white inline-flex items-center gap-2">
                <Flag className="w-4 h-4 text-[#F97316]" />
                Report {reportTarget.targetType === 'guide' ? 'Repair Guide' : 'Q&A Comment'}
              </h2>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                aria-label="Close report modal"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-slate-300 line-clamp-2">
              {reportTarget.targetTitle}
            </div>

            <form onSubmit={handleSubmitReport} className="space-y-4">
              <fieldset className="space-y-2">
                <legend className="text-xs font-medium text-slate-300">
                  Reason for flagging
                </legend>
                <div className="space-y-2">
                  {REPORT_REASONS.map((reason) => {
                    const selected = reportReason === reason;
                    return (
                      <label
                        key={reason}
                        className={`flex items-center gap-3 min-h-[42px] px-3.5 rounded-xl border text-xs sm:text-sm cursor-pointer transition-colors ${
                          selected
                            ? 'bg-blue-600/15 border-blue-500/50 text-white font-medium'
                            : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name="reportReason"
                          value={reason}
                          checked={selected}
                          onChange={() => setReportReason(reason)}
                          className="accent-blue-500"
                        />
                        <span>{reason}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Additional details for moderators (optional)
                </span>
                <textarea
                  rows={3}
                  maxLength={VALIDATION_LIMITS.reportDetailsMax}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Share which step, part number, or safety warning needs attention..."
                  className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </label>

              {reportError && (
                <p className="text-xs text-red-300">{reportError}</p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1D2432] text-xs font-medium text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reportBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
                >
                  {reportBusy ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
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

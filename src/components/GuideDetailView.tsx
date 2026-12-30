import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  Edit3,
  Flag,
  Gauge,
  MessageSquare,
  Plus,
  Printer,
  RefreshCw,
  Reply,
  Send,
  ShieldCheck,
  Star,
  ThumbsUp,
  Trash2,
  Wallet,
  Wrench,
  X,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Share2,
} from 'lucide-react';
import {
  getBookmarkedGuideIds,
  getGuideStepProgress,
  markGuideCompleted,
  recordRecentItem,
  toggleBookmarkedGuide,
  toggleGuideStepDone,
} from '../lib/engagementStore';
import { trackAnalyticsEvent } from '../services/platformService';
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
  isGuideSavedOffline,
  OFFLINE_GUIDES_EVENT,
  removeGuideOffline,
  saveGuideOffline,
} from '../services/offlineGuidesService';
import {
  isLegacyLocalUploadUrl,
  uploadRepairPhotoWithThumb,
} from '../services/uploadService';
import { MediaImage } from './MediaImage';
import {
  applyMentionSelection,
  MentionAutocomplete,
  MentionText,
} from './MentionTools';
import {
  extractMentionedUsers,
  type MentionCandidate,
  sendMentionNotifications,
} from '../services/messagingService';
import { GuideHelpfulVoteCard } from './GuideHelpfulVoteCard';
import { RelatedFixesSection, type DiagnosticFlowStep } from './RelatedFixesSection';
import {
  getRelatedGuidesForGuide,
  getRelatedObdCodes,
} from '../utils/relatedGuides';
import { buildObdCodePath } from '../utils/seoRouting';
import {
  ESTIMATED_TIMES,
  type EstimatedTime,
  GUIDE_DIFFICULTIES,
  type GuideComment,
  type GuideDifficulty,
  type GuidePhoto,
  type GuideStep,
  type GuideVote,
  type Problem,
  PROBLEM_CATEGORIES,
  type ProblemCategory,
  type ProblemSeverity,
  REPORT_REASONS,
  type RepairGuide,
  type ReportReason,
  type ReportTargetType,
  type UserPublicProfile,
  VALIDATION_LIMITS,
  type Vehicle,
  type WalletSaving,
  type WalletSavingsSummary,
} from '../types/repair';

export interface GuideSectionSavePayload {
  title: string;
  summary: string;
  difficulty: GuideDifficulty;
  estimatedTime: EstimatedTime;
  tools: string[];
  parts: string[];
  steps: GuideStep[];
  photos: GuidePhoto[];
  category?: ProblemCategory;
  isVerifiedGuide?: boolean;
}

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
  onSaveGuideSections?: (guideId: string, payload: GuideSectionSavePayload) => Promise<void>;
  onEditGuide: (guide: RepairGuide) => void;
  onDeleteGuide: (guide: RepairGuide) => Promise<void>;
  onOpenAuthorProfile: (uid: string) => void;
  onRequireAuth: () => void;
  problemSeverity?: ProblemSeverity;
  onOpenSafetyModal?: () => void;
  allGuides?: RepairGuide[];
  vehicles?: Vehicle[];
  problems?: Problem[];
  onOpenGuide?: (guide: RepairGuide) => void;
  onSelectVehicleFixes?: (vehicleId: string) => void;
  onOpenObdCode?: (code: string) => void;
  onNavigateNeedsHelp?: () => void;
  onMessageAuthor?: (authorUid: string, guide: RepairGuide) => void;
  onOpenPhotoAssistant?: () => void;
  mentionCandidates?: MentionCandidate[];
  loadingFullGuide?: boolean;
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
  onSaveGuideSections,
  onEditGuide,
  onDeleteGuide,
  onOpenAuthorProfile,
  onRequireAuth,
  problemSeverity,
  onOpenSafetyModal,
  allGuides = [],
  vehicles = [],
  problems = [],
  onOpenGuide,
  onSelectVehicleFixes,
  onOpenObdCode,
  onNavigateNeedsHelp,
  onMessageAuthor,
  onOpenPhotoAssistant,
  mentionCandidates = [],
  loadingFullGuide = false,
}: GuideDetailViewProps) {
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>(() => {
    const saved = getGuideStepProgress(guide.id);
    const map: Record<number, boolean> = {};
    saved.forEach((n) => {
      map[n] = true;
    });
    return map;
  });
  const [isBookmarked, setIsBookmarked] = useState<boolean>(() =>
    getBookmarkedGuideIds().includes(guide.id),
  );
  const [shareCopied, setShareCopied] = useState(false);
  const [readerMode, setReaderMode] = useState(false);
  const [userVote, setUserVote] = useState<GuideVote | null>(null);
  const [voteBusy, setVoteBusy] = useState(false);
  const [voteFeedback, setVoteFeedback] = useState<string | null>(null);

  useEffect(() => {
    const saved = getGuideStepProgress(guide.id);
    const map: Record<number, boolean> = {};
    saved.forEach((n) => {
      map[n] = true;
    });
    setCheckedSteps(map);
    setIsBookmarked(getBookmarkedGuideIds().includes(guide.id));
    recordRecentItem({
      id: guide.id,
      type: 'guide',
      title: guide.title,
      subtitle: `${guide.vehicleLabel} · ${guide.difficulty}`,
    });
    trackAnalyticsEvent('guide_view', guide.id, guide.title);
  }, [guide.id, guide.title, guide.vehicleLabel, guide.difficulty]);

  const activeProblem = useMemo(
    () => problems.find((p) => p.id === guide.problemId) || null,
    [problems, guide.problemId],
  );
  const activeVehicle = useMemo(
    () => vehicles.find((v) => v.id === guide.vehicleId) || null,
    [vehicles, guide.vehicleId],
  );
  const primaryDtcCode = useMemo(() => {
    const first = activeProblem?.dtcCodes?.[0];
    return first ? first.trim().toUpperCase() : '';
  }, [activeProblem]);

  const relatedMatches = useMemo(
    () => getRelatedGuidesForGuide(guide, allGuides, vehicles, problems, 3),
    [guide, allGuides, vehicles, problems],
  );

  const relatedObdCodes = useMemo(() => {
    if (!primaryDtcCode) return [];
    const sameProblems = activeProblem ? [activeProblem] : [];
    return getRelatedObdCodes(primaryDtcCode, sameProblems, problems, 4);
  }, [primaryDtcCode, activeProblem, problems]);

  const diagnosticSteps = useMemo<DiagnosticFlowStep[]>(() => {
    const shortVeh = activeVehicle
      ? `${activeVehicle.year} ${activeVehicle.make} ${activeVehicle.model}`
      : guide.vehicleLabel.split('·')[0].trim();

    const stepOne: DiagnosticFlowStep = primaryDtcCode
      ? {
          number: '01',
          title: `Clear ${primaryDtcCode} & verify`,
          description:
            'After reassembly, clear stored trouble codes and take a short road test to confirm the symptom does not return.',
          actionLabel: onOpenObdCode ? `Inspect ${primaryDtcCode}` : undefined,
          href: onOpenObdCode ? buildObdCodePath(primaryDtcCode) : undefined,
          onClick: onOpenObdCode ? () => onOpenObdCode(primaryDtcCode) : undefined,
        }
      : {
          number: '01',
          title: 'Confirm the symptom is gone',
          description:
            'Double-check fasteners, fluid levels, and connectors, then test drive under the same conditions where the issue appeared.',
        };

    const stepTwo: DiagnosticFlowStep = {
      number: '02',
      title: `Explore more ${shortVeh} fixes`,
      description:
        relatedMatches.length > 0
          ? 'Compare adjacent components or alternative fixes commonly paired with this job.'
          : 'Browse other known issues and DIY repairs logged for this vehicle platform.',
      actionLabel: onSelectVehicleFixes ? `View ${shortVeh}` : undefined,
      onClick: onSelectVehicleFixes ? () => onSelectVehicleFixes(guide.vehicleId) : undefined,
    };

    const stepThree: DiagnosticFlowStep = {
      number: '03',
      title: 'Still chasing a symptom?',
      description:
        'Post your scanner codes, freeze-frame notes, or photos in Needs Help for community diagnostics.',
      actionLabel: onNavigateNeedsHelp ? 'Ask in Needs Help' : undefined,
      onClick: onNavigateNeedsHelp,
    };

    return [stepOne, stepTwo, stepThree];
  }, [
    activeVehicle,
    guide.vehicleId,
    guide.vehicleLabel,
    primaryDtcCode,
    relatedMatches.length,
    onOpenObdCode,
    onSelectVehicleFixes,
    onNavigateNeedsHelp,
  ]);

  const [userWalletSaving, setUserWalletSaving] = useState<WalletSaving | null>(null);
  const [walletAmount, setWalletAmount] = useState<number>(250);
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletFeedback, setWalletFeedback] = useState<string | null>(null);

  const [comments, setComments] = useState<GuideComment[]>([]);
  const combinedMentionCandidates = useMemo<MentionCandidate[]>(() => {
    const map = new Map<string, MentionCandidate>();
    const push = (uid?: string, username?: string) => {
      if (!uid || !username?.trim()) return;
      if (!map.has(uid)) map.set(uid, { uid, username: username.trim() });
    };
    push(guide.authorId, guide.authorName);
    for (const c of comments) push(c.authorId, c.authorName);
    for (const c of mentionCandidates) push(c.uid, c.username);
    return Array.from(map.values());
  }, [guide.authorId, guide.authorName, comments, mentionCandidates]);
  const [commentBody, setCommentBody] = useState('');
  const [isQuestion, setIsQuestion] = useState(true);
  const [replyingTo, setReplyingTo] = useState<GuideComment | null>(null);
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const commentTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  const [lightboxUrl, setLightboxUrl] = useState<{ url: string; caption: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [savedOffline, setSavedOffline] = useState<boolean>(() => isGuideSavedOffline(guide.id));
  const [savingOffline, setSavingOffline] = useState(false);
  const [offlineNotice, setOfflineNotice] = useState<string | null>(null);

  // Admin inline section edit / replace / delete state
  const [adminBusyKey, setAdminBusyKey] = useState<string | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [confirmSectionDelete, setConfirmSectionDelete] = useState<string | null>(null);

  const [editingOverview, setEditingOverview] = useState(false);
  const [draftTitle, setDraftTitle] = useState(guide.title);
  const [draftSummary, setDraftSummary] = useState(guide.summary);
  const [draftDifficulty, setDraftDifficulty] = useState<GuideDifficulty>(guide.difficulty);
  const [draftTime, setDraftTime] = useState<EstimatedTime>(guide.estimatedTime);
  const [draftCategory, setDraftCategory] = useState<ProblemCategory>(guide.category);
  const [draftVerified, setDraftVerified] = useState<boolean>(guide.isVerifiedGuide);

  const [editingTools, setEditingTools] = useState(false);
  const [draftTools, setDraftTools] = useState<string[]>(guide.tools);
  const [newToolLine, setNewToolLine] = useState('');

  const [editingParts, setEditingParts] = useState(false);
  const [draftParts, setDraftParts] = useState<string[]>(guide.parts);
  const [newPartLine, setNewPartLine] = useState('');

  const [editingPhotoIdx, setEditingPhotoIdx] = useState<number | null>(null);
  const [draftPhotoCaption, setDraftPhotoCaption] = useState('');

  const [editingStepIdx, setEditingStepIdx] = useState<number | null>(null);
  const [draftSingleStep, setDraftSingleStep] = useState<GuideStep>({
    stepNumber: 1,
    title: '',
    instruction: '',
    torqueSpec: '',
  });
  const [addingStep, setAddingStep] = useState(false);
  const [draftNewStep, setDraftNewStep] = useState<GuideStep>({
    stepNumber: guide.steps.length + 1,
    title: '',
    instruction: '',
    torqueSpec: '',
  });
  const [editingAllSteps, setEditingAllSteps] = useState(false);
  const [draftAllSteps, setDraftAllSteps] = useState<GuideStep[]>(guide.steps);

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

  useEffect(() => {
    setDraftTitle(guide.title);
    setDraftSummary(guide.summary);
    setDraftDifficulty(guide.difficulty);
    setDraftTime(guide.estimatedTime);
    setDraftCategory(guide.category);
    setDraftVerified(guide.isVerifiedGuide);
    setDraftTools(guide.tools);
    setDraftParts(guide.parts);
    setDraftAllSteps(guide.steps);
    setEditingOverview(false);
    setEditingTools(false);
    setEditingParts(false);
    setEditingPhotoIdx(null);
    setEditingStepIdx(null);
    setAddingStep(false);
    setEditingAllSteps(false);
    setConfirmSectionDelete(null);
    setAdminError(null);
    setReplyingTo(null);
    setSavedOffline(isGuideSavedOffline(guide.id));
    setOfflineNotice(null);
  }, [guide]);

  useEffect(() => {
    const syncSavedState = () => setSavedOffline(isGuideSavedOffline(guide.id));
    window.addEventListener(OFFLINE_GUIDES_EVENT, syncSavedState);
    window.addEventListener('storage', syncSavedState);
    return () => {
      window.removeEventListener(OFFLINE_GUIDES_EVENT, syncSavedState);
      window.removeEventListener('storage', syncSavedState);
    };
  }, [guide.id]);

  async function saveSectionsPatch(
    busyKey: string,
    patch: Partial<GuideSectionSavePayload>,
  ): Promise<boolean> {
    if (!onSaveGuideSections) return false;
    setAdminError(null);
    setAdminBusyKey(busyKey);
    try {
      const payload: GuideSectionSavePayload = {
        title: patch.title ?? guide.title,
        summary: patch.summary ?? guide.summary,
        difficulty: patch.difficulty ?? guide.difficulty,
        estimatedTime: patch.estimatedTime ?? guide.estimatedTime,
        tools: patch.tools ?? guide.tools,
        parts: patch.parts ?? guide.parts,
        steps: patch.steps ?? guide.steps,
        photos: patch.photos ?? guide.photos,
        category: patch.category ?? guide.category,
        isVerifiedGuide:
          typeof patch.isVerifiedGuide === 'boolean'
            ? patch.isVerifiedGuide
            : guide.isVerifiedGuide,
      };
      await onSaveGuideSections(guide.id, payload);
      setConfirmSectionDelete(null);
      return true;
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Unable to update repair section.');
      return false;
    } finally {
      setAdminBusyKey(null);
    }
  }

  async function handleAdminAddPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setAdminError(null);
    setAdminBusyKey('photos-add');
    try {
      const remaining = VALIDATION_LIMITS.photosMax - guide.photos.length;
      const uploaded: GuidePhoto[] = [];
      for (const file of files.slice(0, Math.max(0, remaining))) {
        const { url, thumbnailUrl } = await uploadRepairPhotoWithThumb(file);
        uploaded.push(
          thumbnailUrl && thumbnailUrl !== url
            ? { url, caption: '', thumbnailUrl }
            : { url, caption: '' },
        );
      }
      if (uploaded.length > 0) {
        await saveSectionsPatch('photos-add', { photos: [...guide.photos, ...uploaded] });
      }
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setAdminBusyKey(null);
      e.target.value = '';
    }
  }

  async function handleAdminReplacePhoto(idx: number, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAdminError(null);
    setAdminBusyKey(`photo-replace-${idx}`);
    try {
      const { url, thumbnailUrl } = await uploadRepairPhotoWithThumb(file);
      const nextPhotos = guide.photos.map((p, i) =>
        i === idx
          ? thumbnailUrl && thumbnailUrl !== url
            ? { ...p, url, thumbnailUrl }
            : { url, caption: p.caption }
          : p,
      );
      await saveSectionsPatch(`photo-replace-${idx}`, { photos: nextPhotos });
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Failed to replace photo.');
    } finally {
      setAdminBusyKey(null);
      e.target.value = '';
    }
  }

  function toggleStep(stepNumber: number) {
    const nextList = toggleGuideStepDone(guide.id, stepNumber);
    const nextMap: Record<number, boolean> = {};
    nextList.forEach((n) => {
      nextMap[n] = true;
    });
    setCheckedSteps(nextMap);
    if (guide.steps.length > 0) {
      markGuideCompleted(guide.id, nextList.length >= guide.steps.length);
    }
  }

  function handleToggleBookmark() {
    const saved = toggleBookmarkedGuide(guide.id);
    setIsBookmarked(saved);
  }

  async function handleShareGuide() {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2200);
    } catch {
      // Clipboard unavailable
    }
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
      setReportSuccess('Report submitted to the moderation queue. Thank you for keeping WrenchItGuide safe.');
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
      const result = await submitGuideVote(
        guide,
        currentUser.uid,
        nextStars,
        nextHelpful,
        currentUser.username,
      );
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
      const saved = await submitWalletSaving(
        guide,
        currentUser.uid,
        walletAmount,
        currentUser.username,
      );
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
      const replyPayload = replyingTo
        ? {
            commentId: replyingTo.id,
            authorId: replyingTo.authorId,
            authorName: replyingTo.authorName,
          }
        : undefined;
      const created = await createGuideComment(
        guide,
        currentUser,
        commentBody,
        isQuestion,
        replyPayload,
      );
      const mentioned = extractMentionedUsers(
        commentBody,
        combinedMentionCandidates,
        currentUser.uid,
      );
      if (mentioned.length > 0) {
        void sendMentionNotifications({
          mentioned,
          actor: currentUser,
          targetType: 'guide',
          targetId: guide.id,
          targetTitle: guide.title,
          vehicleLabel: guide.vehicleLabel,
          body: commentBody,
        });
      }
      setComments((prev) => [created, ...prev]);
      onGuideUpdated({ ...guide, commentCount: guide.commentCount + 1 });
      setCommentBody('');
      setReplyingTo(null);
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

  async function handleToggleSaveOffline() {
    setOfflineNotice(null);
    if (savedOffline) {
      removeGuideOffline(guide.id);
      setSavedOffline(false);
      setOfflineNotice('Removed from offline saved guides.');
      return;
    }

    setSavingOffline(true);
    try {
      const { cachedPhotos } = await saveGuideOffline(guide);
      setSavedOffline(true);
      const photoNote =
        cachedPhotos > 0
          ? ` (${cachedPhotos} ${cachedPhotos === 1 ? 'photo' : 'photos'} cached)`
          : '';
      setOfflineNotice(`Saved for offline garage access without cell service${photoNote}.`);
    } finally {
      setSavingOffline(false);
    }
  }

  const completedCount = Object.values(checkedSteps).filter(Boolean).length;
  const totalSteps = guide.steps.length || 1;
  const progressPct = Math.round((completedCount / totalSteps) * 100);

  return (
    <div
      className={`print-sheet max-w-4xl mx-auto space-y-6 pb-16 print:pb-0 print:space-y-4 ${
        readerMode ? 'guide-reader-mode' : ''
      }`}
    >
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
            disabled={savingOffline}
            onClick={handleToggleSaveOffline}
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-60 ${
              savedOffline
                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/35 text-emerald-300'
                : 'bg-[#131720] hover:bg-[#1D2330] border-white/10 text-slate-200'
            }`}
          >
            {savedOffline ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                {savingOffline ? 'Updating...' : 'Saved Offline'}
              </>
            ) : (
              <>
                <Download className="w-4 h-4 text-blue-400" />
                {savingOffline ? 'Saving...' : 'Save Offline'}
              </>
            )}
          </button>

          <button
            type="button"
            aria-pressed={readerMode}
            onClick={() => setReaderMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              readerMode
                ? 'bg-[#F97316] border-[#F97316] text-slate-950'
                : 'bg-[#131720] hover:bg-[#1D2330] border-white/10 text-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            {readerMode ? 'Exit Reader Mode' : 'Reader Mode'}
          </button>

          <button
            type="button"
            onClick={handleToggleBookmark}
            aria-pressed={isBookmarked}
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              isBookmarked
                ? 'bg-orange-500/15 border-orange-500/40 text-orange-300'
                : 'bg-[#131720] hover:bg-[#1D2330] border-white/10 text-slate-200'
            }`}
          >
            {isBookmarked ? (
              <>
                <BookmarkCheck className="w-4 h-4 text-[#F97316]" />
                Saved
              </>
            ) : (
              <>
                <Bookmark className="w-4 h-4" />
                Bookmark
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleShareGuide}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-[#131720] hover:bg-[#1D2330] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors cursor-pointer"
          >
            {shareCopied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                Link Copied
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" />
                Share
              </>
            )}
          </button>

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

      {offlineNotice && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 print:hidden">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{offlineNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setOfflineNotice(null)}
            aria-label="Dismiss offline status"
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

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

      {adminError && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200 print:hidden">
          <span>{adminError}</span>
          <button
            type="button"
            onClick={() => setAdminError(null)}
            aria-label="Dismiss error"
            className="text-red-300 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Sticky Shop-Floor Progress Bar (shown in Reader Mode or once checking steps) */}
      {(readerMode || completedCount > 0) && (
        <div className="sticky top-[56px] md:top-[68px] z-20 rounded-2xl bg-[#131720]/95 backdrop-blur-md border border-white/15 px-4 py-3 shadow-lg print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
            <div className="flex items-center gap-2 font-semibold text-white">
              <Wrench className="w-3.5 h-3.5 text-[#F97316]" />
              <span>
                {readerMode ? 'Hands-Dirty Reader Mode · ' : ''}
                {completedCount} of {guide.steps.length} steps done ({progressPct}%)
              </span>
            </div>
            <div className="flex items-center gap-3">
              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setCheckedSteps({})}
                  className="text-slate-400 hover:text-white font-medium cursor-pointer"
                >
                  Reset Checkmarks
                </button>
              )}
              {readerMode && (
                <button
                  type="button"
                  onClick={() => setReaderMode(false)}
                  className="text-[#F97316] hover:underline font-semibold cursor-pointer"
                >
                  Exit
                </button>
              )}
            </div>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Printable Shop Sheet Header (Print-only brand label) */}
      <div className="hidden print:flex items-center justify-between border-b border-slate-300 pb-2 text-xs text-slate-600">
        <span className="font-bold text-slate-900">WrenchItGuide · Printable Garage Shop Sheet</span>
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
        <div className="flex flex-wrap items-center justify-between gap-3">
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

          {isAdmin && onSaveGuideSections && !editingOverview && (
            <div className="flex items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => {
                  setDraftTitle(guide.title);
                  setDraftSummary(guide.summary);
                  setDraftDifficulty(guide.difficulty);
                  setDraftTime(guide.estimatedTime);
                  setDraftCategory(guide.category);
                  setDraftVerified(guide.isVerifiedGuide);
                  setEditingOverview(true);
                }}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-lg bg-[#0B0D10] hover:bg-white/5 border border-white/10 text-xs font-medium text-blue-300 whitespace-nowrap cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Overview
              </button>
              {guide.summary.trim().length > 0 && (
                <button
                  type="button"
                  disabled={adminBusyKey === 'clear-summary'}
                  onClick={() => saveSectionsPatch('clear-summary', { summary: '' })}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300 whitespace-nowrap disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Summary
                </button>
              )}
            </div>
          )}
        </div>

        {editingOverview ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await saveSectionsPatch('overview', {
                title: draftTitle,
                summary: draftSummary,
                difficulty: draftDifficulty,
                estimatedTime: draftTime,
                category: draftCategory,
                isVerifiedGuide: draftVerified,
              });
              if (ok) setEditingOverview(false);
            }}
            className="p-4 rounded-xl bg-[#0B0D10] border border-blue-500/30 space-y-3.5 print:hidden"
          >
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Guide Title</span>
              <input
                type="text"
                required
                minLength={5}
                maxLength={140}
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-lg bg-[#131720] border border-white/10 text-sm text-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Summary</span>
              <textarea
                rows={3}
                maxLength={500}
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                placeholder="Quick overview of the repair (leave blank to remove summary)..."
                className="w-full p-3 rounded-lg bg-[#131720] border border-white/10 text-sm text-white"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Category</span>
                <select
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value as ProblemCategory)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                >
                  {PROBLEM_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Difficulty</span>
                <select
                  value={draftDifficulty}
                  onChange={(e) => setDraftDifficulty(e.target.value as GuideDifficulty)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                >
                  {GUIDE_DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Time Required</span>
                <select
                  value={draftTime}
                  onChange={(e) => setDraftTime(e.target.value as EstimatedTime)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                >
                  {ESTIMATED_TIMES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={draftVerified}
                onChange={(e) => setDraftVerified(e.target.checked)}
                className="rounded border-white/20 bg-[#131720]"
              />
              <span>Mark as Verified Fix</span>
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingOverview(false)}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#1D2432] text-xs font-medium text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adminBusyKey === 'overview'}
                className="min-h-[38px] px-4 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold disabled:opacity-50"
              >
                {adminBusyKey === 'overview' ? 'Saving...' : 'Save Overview'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight">{guide.title}</h1>
            {guide.summary && (
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{guide.summary}</p>
            )}
          </>
        )}

        {/* Specs & Author Strip */}
        <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onOpenAuthorProfile(guide.authorId)}
            className="flex items-center gap-3 text-left group cursor-pointer"
          >
            {guide.authorPhotoUrl ? (
              <MediaImage
                src={guide.authorPhotoUrl}
                alt={guide.authorName}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border border-white/15 print:hidden"
                fallback={
                  <div className="w-10 h-10 rounded-full bg-[#1E2533] border border-white/15 flex items-center justify-center text-sm font-semibold text-white print:hidden">
                    {guide.authorName.slice(0, 2).toUpperCase()}
                  </div>
                }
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

        {/* Ask the Author Strip */}
        {(!currentUser || currentUser.uid !== guide.authorId) && (
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5 print:hidden">
            <span className="text-xs text-slate-400">
              Have a question for <span className="text-slate-200 font-medium">{guide.authorName}</span> about this fix?
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    onRequireAuth();
                    return;
                  }
                  setIsQuestion(true);
                  setReplyingTo(null);
                  const prefix = `@${guide.authorName} `;
                  setCommentBody((prev) => (prev.startsWith(prefix) ? prev : `${prefix}${prev}`));
                  commentTextareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  setTimeout(() => {
                    commentTextareaRef.current?.focus();
                  }, 250);
                }}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#0B0D10] hover:bg-[#1D2432] border border-white/10 text-xs font-medium text-slate-200 hover:text-white transition-colors cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#F97316]" />
                Ask in Q&amp;A
              </button>
              {onOpenPhotoAssistant && (
                <button
                  type="button"
                  onClick={onOpenPhotoAssistant}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#0B0D10] hover:bg-[#1D2432] border border-white/10 text-xs font-medium text-slate-200 hover:text-white transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#F97316]" />
                  Identify Part by Photo
                </button>
              )}
              {onMessageAuthor && (
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      onRequireAuth();
                      return;
                    }
                    onMessageAuthor(guide.authorId, guide);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/35 text-xs font-semibold text-blue-300 hover:text-blue-200 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Message Author
                </button>
              )}
            </div>
          </div>
        )}
      </article>

      {problemSeverity === 'Safety Critical' && (
        <aside
          role="note"
          aria-label="Safety-critical repair warning"
          className="rounded-2xl border border-red-500/35 bg-red-500/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start gap-3 print:bg-white print:border-slate-400"
        >
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div className="space-y-1.5 text-xs leading-relaxed text-red-100/90 print:text-slate-900">
            <div className="text-sm font-semibold text-white print:text-slate-900">
              Safety-Critical Repair — Take Extra Precautions
            </div>
            <p>
              This job involves critical vehicle safety systems. Work at your own risk: always
              support the vehicle on rated jack stands with wheel chocks, disconnect the negative
              battery terminal before electrical work, verify every fastener torque spec, and test
              brakes or steering slowly in a clear area before driving in traffic.
            </p>
            {onOpenSafetyModal && (
              <button
                type="button"
                onClick={onOpenSafetyModal}
                className="inline-flex items-center gap-1 font-semibold text-red-300 hover:text-white underline underline-offset-2 print:hidden cursor-pointer"
              >
                Read full DIY Safety &amp; Terms
              </button>
            )}
          </div>
        </aside>
      )}

      {/* Tools & Parts Grid */}
      {(guide.tools.length > 0 || guide.parts.length > 0 || isAdmin) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 print:grid-cols-2">
          <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white">Tools Needed</h2>
              {isAdmin && onSaveGuideSections && !editingTools && (
                <div className="flex items-center gap-1.5 print:hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftTools(guide.tools);
                      setNewToolLine('');
                      setEditingTools(true);
                    }}
                    className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-[#0B0D10] hover:bg-white/5 border border-white/10 text-xs font-medium text-blue-300 whitespace-nowrap cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    {guide.tools.length > 0 ? 'Replace' : 'Add Tools'}
                  </button>
                  {guide.tools.length > 0 && (
                    confirmSectionDelete === 'tools' ? (
                      <button
                        type="button"
                        disabled={adminBusyKey === 'tools-clear'}
                        onClick={() => saveSectionsPatch('tools-clear', { tools: [] })}
                        className="min-h-[32px] px-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmSectionDelete('tools')}
                        className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300 whitespace-nowrap cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    )
                  )}
                </div>
              )}
            </div>

            {editingTools ? (
              <div className="space-y-2.5 print:hidden">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newToolLine}
                    onChange={(e) => setNewToolLine(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = newToolLine.trim();
                        if (val && draftTools.length < 25) {
                          setDraftTools((prev) => [...prev, val]);
                          setNewToolLine('');
                        }
                      }
                    }}
                    placeholder="Add tool (e.g. 10mm Socket)..."
                    className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = newToolLine.trim();
                      if (val && draftTools.length < 25) {
                        setDraftTools((prev) => [...prev, val]);
                        setNewToolLine('');
                      }
                    }}
                    className="min-h-[38px] px-3 rounded-lg bg-[#1D2432] text-xs font-medium text-white shrink-0"
                  >
                    Add
                  </button>
                </div>

                {draftTools.map((tool, idx) => (
                  <div key={`edit-tool-${idx}`} className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={120}
                      value={tool}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftTools((prev) => prev.map((t, i) => (i === idx ? val : t)));
                      }}
                      className="flex-1 min-h-[36px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setDraftTools((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove tool"
                      className="p-2 rounded-lg text-slate-400 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingTools(false)}
                    className="min-h-[36px] px-3 rounded-lg bg-[#1D2432] text-xs text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={adminBusyKey === 'tools-save'}
                    onClick={async () => {
                      const ok = await saveSectionsPatch('tools-save', { tools: draftTools });
                      if (ok) setEditingTools(false);
                    }}
                    className="min-h-[36px] px-3.5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold"
                  >
                    {adminBusyKey === 'tools-save' ? 'Saving...' : 'Save Tools'}
                  </button>
                </div>
              </div>
            ) : guide.tools.length === 0 ? (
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
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white">Parts &amp; Part Numbers</h2>
              {isAdmin && onSaveGuideSections && !editingParts && (
                <div className="flex items-center gap-1.5 print:hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftParts(guide.parts);
                      setNewPartLine('');
                      setEditingParts(true);
                    }}
                    className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-[#0B0D10] hover:bg-white/5 border border-white/10 text-xs font-medium text-blue-300 whitespace-nowrap cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    {guide.parts.length > 0 ? 'Replace' : 'Add Parts'}
                  </button>
                  {guide.parts.length > 0 && (
                    confirmSectionDelete === 'parts' ? (
                      <button
                        type="button"
                        disabled={adminBusyKey === 'parts-clear'}
                        onClick={() => saveSectionsPatch('parts-clear', { parts: [] })}
                        className="min-h-[32px] px-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmSectionDelete('parts')}
                        className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300 whitespace-nowrap cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    )
                  )}
                </div>
              )}
            </div>

            {editingParts ? (
              <div className="space-y-2.5 print:hidden">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPartLine}
                    onChange={(e) => setNewPartLine(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = newPartLine.trim();
                        if (val && draftParts.length < 25) {
                          setDraftParts((prev) => [...prev, val]);
                          setNewPartLine('');
                        }
                      }
                    }}
                    placeholder="Add part (e.g. OEM #06H-145-710-D)..."
                    className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 font-mono text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = newPartLine.trim();
                      if (val && draftParts.length < 25) {
                        setDraftParts((prev) => [...prev, val]);
                        setNewPartLine('');
                      }
                    }}
                    className="min-h-[38px] px-3 rounded-lg bg-[#1D2432] text-xs font-medium text-white shrink-0"
                  >
                    Add
                  </button>
                </div>

                {draftParts.map((part, idx) => (
                  <div key={`edit-part-${idx}`} className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={140}
                      value={part}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftParts((prev) => prev.map((p, i) => (i === idx ? val : p)));
                      }}
                      className="flex-1 min-h-[36px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 font-mono text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setDraftParts((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove part"
                      className="p-2 rounded-lg text-slate-400 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingParts(false)}
                    className="min-h-[36px] px-3 rounded-lg bg-[#1D2432] text-xs text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={adminBusyKey === 'parts-save'}
                    onClick={async () => {
                      const ok = await saveSectionsPatch('parts-save', { parts: draftParts });
                      if (ok) setEditingParts(false);
                    }}
                    className="min-h-[36px] px-3.5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold"
                  >
                    {adminBusyKey === 'parts-save' ? 'Saving...' : 'Save Parts'}
                  </button>
                </div>
              </div>
            ) : guide.parts.length === 0 ? (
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
        <section className="bg-[#131720] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-3 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white inline-flex items-center gap-2 min-w-0">
              <Gauge className="w-4 h-4 text-[#F97316] shrink-0" />
              <span>Torque Specs Quick Reference</span>
            </h2>
            <span className="text-xs text-slate-400 tabular-nums shrink-0 whitespace-nowrap">
              {torqueSpecs.length} {torqueSpecs.length === 1 ? 'fastener' : 'fasteners'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {torqueSpecs.map((step) => (
              <div
                key={`torque-summary-${step.stepNumber}`}
                className="print-torque flex flex-col justify-between gap-1.5 min-w-0 px-3.5 py-3 rounded-xl bg-[#0B0D10] border border-[#F97316]/30"
              >
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0 whitespace-nowrap">
                    Step {step.stepNumber}
                  </span>
                  <span className="text-xs sm:text-sm font-medium text-slate-200 leading-snug break-words min-w-0">
                    {step.title}
                  </span>
                </div>
                <div className="font-mono text-xs sm:text-sm font-semibold text-[#F97316] leading-snug break-words">
                  {step.torqueSpec}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Repair Photos with Captions */}
      {(guide.photos.length > 0 || isAdmin) && (
        <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">
                Reference Photos ({guide.photos.length})
              </h2>
              <span className="text-xs text-slate-400 print:hidden">
                Tap any photo to zoom{isAdmin ? ' · Auto-resized & compressed (max 1280px)' : ''}
              </span>
            </div>

            {isAdmin && onSaveGuideSections && (
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <label className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  {adminBusyKey === 'photos-add' ? 'Uploading...' : 'Add Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={Boolean(adminBusyKey) || guide.photos.length >= VALIDATION_LIMITS.photosMax}
                    onChange={handleAdminAddPhotos}
                    className="hidden"
                  />
                </label>

                {guide.photos.length > 0 && (
                  confirmSectionDelete === 'photos' ? (
                    <button
                      type="button"
                      disabled={adminBusyKey === 'photos-clear'}
                      onClick={() => saveSectionsPatch('photos-clear', { photos: [] })}
                      className="min-h-[36px] px-3 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Confirm Delete All
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmSectionDelete('photos')}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Photos Section
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          {isAdmin && guide.photos.some((p) => isLegacyLocalUploadUrl(p.url)) && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed print:hidden">
              One or more photos on this guide point to legacy{' '}
              <code className="text-amber-100">/uploads/...</code> files saved on an earlier published
              server. Use <strong>Replace</strong> below or open{' '}
              <strong>Admin Dashboard → Legacy Uploaded Photos</strong> to save them permanently in
              Google Cloud Storage.
            </div>
          )}

          {guide.photos.length === 0 ? (
            <p className="text-xs text-slate-400">
              No photos attached to this fix. Use Add Photo to upload reference images.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:grid-cols-2">
              {guide.photos.map((photo, idx) => (
                <figure
                  key={`${photo.url}-${idx}`}
                  className="bg-[#0B0D10] border border-white/10 rounded-xl overflow-hidden break-inside-avoid flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxUrl(photo)}
                    className="w-full aspect-[4/3] block overflow-hidden cursor-zoom-in"
                  >
                    <MediaImage
                      src={photo.url}
                      alt={photo.caption || `Step photo ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                    />
                  </button>
                  {(photo.caption || editingPhotoIdx === idx) && (
                    <figcaption className="p-3 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-white/10">
                      {editingPhotoIdx === idx ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={200}
                            value={draftPhotoCaption}
                            onChange={(e) => setDraftPhotoCaption(e.target.value)}
                            placeholder="Photo caption..."
                            className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const nextPhotos = guide.photos.map((p, i) =>
                                i === idx ? { ...p, caption: draftPhotoCaption } : p,
                              );
                              const ok = await saveSectionsPatch(`photo-cap-${idx}`, {
                                photos: nextPhotos,
                              });
                              if (ok) setEditingPhotoIdx(null);
                            }}
                            className="min-h-[34px] px-3 rounded-lg bg-[#F97316] text-slate-950 text-xs font-semibold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPhotoIdx(null)}
                            className="min-h-[34px] px-2.5 rounded-lg bg-[#1D2432] text-xs text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        photo.caption
                      )}
                    </figcaption>
                  )}

                  {isAdmin && onSaveGuideSections && (
                    <div className="px-3 py-2.5 border-t border-white/10 bg-[#11151E] flex flex-wrap items-center justify-between gap-2 print:hidden">
                      <label className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-blue-300 cursor-pointer">
                        <RefreshCw className="w-3 h-3" />
                        {adminBusyKey === `photo-replace-${idx}`
                          ? 'Replacing...'
                          : 'Replace Photo'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={Boolean(adminBusyKey)}
                          onChange={(e) => handleAdminReplacePhoto(idx, e)}
                          className="hidden"
                        />
                      </label>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDraftPhotoCaption(photo.caption);
                            setEditingPhotoIdx(idx);
                          }}
                          className="min-h-[32px] px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-slate-300 hover:text-white cursor-pointer"
                        >
                          Caption
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(adminBusyKey)}
                          onClick={() =>
                            saveSectionsPatch(`photo-del-${idx}`, {
                              photos: guide.photos.filter((_, i) => i !== idx),
                            })
                          }
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </button>
                      </div>
                    </div>
                  )}
                </figure>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Optional Safety Precautions & Cost Estimate */}
      {(guide.safetyPrecautions ||
        (typeof guide.estimatedCostMin === 'number' && guide.estimatedCostMin > 0) ||
        (typeof guide.estimatedCostMax === 'number' && guide.estimatedCostMax > 0)) && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {guide.safetyPrecautions && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 sm:p-5 space-y-1.5">
              <h2 className="text-sm font-semibold text-amber-200 inline-flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                Safety Precautions
              </h2>
              <p className="text-xs sm:text-sm text-amber-100/90 leading-relaxed whitespace-pre-line">
                {guide.safetyPrecautions}
              </p>
            </div>
          )}
          {((guide.estimatedCostMin && guide.estimatedCostMin > 0) ||
            (guide.estimatedCostMax && guide.estimatedCostMax > 0)) && (
            <div className="bg-[#131720] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-1">
              <h2 className="text-sm font-semibold text-white inline-flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-400 shrink-0" />
                Estimated Repair Cost (Estimate)
              </h2>
              <p className="text-lg font-bold text-emerald-300 tabular-nums">
                {guide.estimatedCostMin && guide.estimatedCostMax
                  ? `$${guide.estimatedCostMin.toLocaleString()} – $${guide.estimatedCostMax.toLocaleString()}`
                  : `$${(guide.estimatedCostMin || guide.estimatedCostMax || 0).toLocaleString()}`}
              </p>
              <p className="text-xs text-slate-400">
                Rough parts/DIY estimate only — actual costs vary by vehicle, brand, and region.
              </p>
            </div>
          )}
        </section>
      )}

      {/* Optional Common Mistakes & FAQs */}
      {((guide.commonMistakes && guide.commonMistakes.length > 0) ||
        (guide.faqs && guide.faqs.length > 0)) && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {guide.commonMistakes && guide.commonMistakes.length > 0 && (
            <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-2.5">
              <h2 className="text-base font-semibold text-white">Common Mistakes to Avoid</h2>
              <ul className="space-y-1.5 text-sm text-slate-300 list-disc pl-5">
                {guide.commonMistakes.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}
          {guide.faqs && guide.faqs.length > 0 && (
            <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-semibold text-white">Frequently Asked Questions</h2>
              <div className="space-y-2.5">
                {guide.faqs.map((faq, i) => (
                  <div key={i} className="border-t border-white/10 first:border-t-0 pt-2.5 first:pt-0">
                    <p className="text-sm font-semibold text-white">{faq.question}</p>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Step-by-Step Garage Checklist */}
      <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Step-by-Step Instructions</h2>
            <p className="text-xs text-slate-400 mt-0.5 print:hidden">
              Tap a step number to check it off as you work in the engine bay.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {isAdmin && onSaveGuideSections && !editingAllSteps && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDraftNewStep({
                      stepNumber: guide.steps.length + 1,
                      title: '',
                      instruction: '',
                      torqueSpec: '',
                    });
                    setAddingStep(true);
                  }}
                  className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#F97316]" />
                  Add Step
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftAllSteps(guide.steps.map((s) => ({ ...s })));
                    setEditingStepIdx(null);
                    setAddingStep(false);
                    setEditingAllSteps(true);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#0B0D10] hover:bg-white/5 border border-white/10 text-xs font-medium text-blue-300 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Replace All Steps
                </button>
              </>
            )}

            <span className="text-xs font-mono text-slate-300 tabular-nums">
              {completedCount}/{guide.steps.length} done
            </span>
          </div>
        </div>

        {editingAllSteps ? (
          <div className="space-y-3 p-4 rounded-xl bg-[#0B0D10] border border-blue-500/30 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white">
                Edit or Replace Step-by-Step Instructions
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDraftAllSteps([
                      { stepNumber: 1, title: '', instruction: '', torqueSpec: '' },
                    ])
                  }
                  className="min-h-[34px] px-2.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300 cursor-pointer"
                >
                  Clear &amp; Rewrite
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraftAllSteps((prev) => [
                      ...prev,
                      {
                        stepNumber: prev.length + 1,
                        title: '',
                        instruction: '',
                        torqueSpec: '',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-[#1D2432] text-xs font-medium text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#F97316]" />
                  Add Step
                </button>
              </div>
            </div>

            {draftAllSteps.map((st, idx) => (
              <div
                key={`bulk-step-${idx}`}
                className="p-3 rounded-xl bg-[#131720] border border-white/10 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-[#F97316]">
                    Step {idx + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        const copy = [...draftAllSteps];
                        const [item] = copy.splice(idx, 1);
                        copy.splice(idx - 1, 0, item);
                        setDraftAllSteps(copy.map((s, i) => ({ ...s, stepNumber: i + 1 })));
                      }}
                      aria-label="Move step up"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draftAllSteps.length - 1}
                      onClick={() => {
                        const copy = [...draftAllSteps];
                        const [item] = copy.splice(idx, 1);
                        copy.splice(idx + 1, 0, item);
                        setDraftAllSteps(copy.map((s, i) => ({ ...s, stepNumber: i + 1 })));
                      }}
                      aria-label="Move step down"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    {draftAllSteps.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraftAllSteps((prev) =>
                            prev
                              .filter((_, i) => i !== idx)
                              .map((s, i) => ({ ...s, stepNumber: i + 1 })),
                          )
                        }
                        aria-label="Remove step"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <input
                  type="text"
                  maxLength={120}
                  value={st.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftAllSteps((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, title: val } : s)),
                    );
                  }}
                  placeholder="Step title..."
                  className="w-full min-h-[38px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                />
                <textarea
                  rows={2}
                  maxLength={1500}
                  value={st.instruction}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftAllSteps((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, instruction: val } : s)),
                    );
                  }}
                  placeholder="Step instruction..."
                  className="w-full p-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs sm:text-sm text-white"
                />
                <input
                  type="text"
                  maxLength={80}
                  value={st.torqueSpec || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftAllSteps((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, torqueSpec: val } : s)),
                    );
                  }}
                  placeholder="Torque spec (optional)"
                  className="w-full min-h-[36px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 font-mono text-xs text-amber-200"
                />
              </div>
            ))}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingAllSteps(false)}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#1D2432] text-xs font-medium text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={adminBusyKey === 'steps-all'}
                onClick={async () => {
                  const ok = await saveSectionsPatch('steps-all', { steps: draftAllSteps });
                  if (ok) setEditingAllSteps(false);
                }}
                className="min-h-[38px] px-4 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold"
              >
                {adminBusyKey === 'steps-all' ? 'Saving...' : 'Save All Steps'}
              </button>
            </div>
          </div>
        ) : loadingFullGuide && guide.steps.length === 0 ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading repair steps">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-24 rounded-xl bg-[#0B0D10] border border-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <ol className="space-y-3">
            {guide.steps.map((step, idx) => {
              const done = Boolean(checkedSteps[step.stepNumber]);
              const isEditingThisStep = editingStepIdx === idx;
              return (
                <li
                  key={step.stepNumber}
                  className={`reader-step-card p-4 sm:p-5 rounded-xl border transition-colors break-inside-avoid ${
                    done
                      ? 'bg-emerald-500/[0.06] border-emerald-500/30'
                      : 'bg-[#0B0D10] border-white/10'
                  }`}
                >
                  {isEditingThisStep ? (
                    <div className="space-y-2.5 print:hidden">
                      <div className="text-xs font-mono font-semibold text-[#F97316]">
                        Replace / Edit Step {step.stepNumber}
                      </div>
                      <input
                        type="text"
                        maxLength={120}
                        value={draftSingleStep.title}
                        onChange={(e) =>
                          setDraftSingleStep((prev) => ({ ...prev, title: e.target.value }))
                        }
                        placeholder="Step title..."
                        className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs sm:text-sm text-white"
                      />
                      <textarea
                        rows={3}
                        maxLength={1500}
                        value={draftSingleStep.instruction}
                        onChange={(e) =>
                          setDraftSingleStep((prev) => ({
                            ...prev,
                            instruction: e.target.value,
                          }))
                        }
                        placeholder="Step instruction..."
                        className="w-full p-3 rounded-lg bg-[#131720] border border-white/10 text-xs sm:text-sm text-white"
                      />
                      <input
                        type="text"
                        maxLength={80}
                        value={draftSingleStep.torqueSpec || ''}
                        onChange={(e) =>
                          setDraftSingleStep((prev) => ({
                            ...prev,
                            torqueSpec: e.target.value,
                          }))
                        }
                        placeholder="Torque spec (optional)"
                        className="w-full min-h-[38px] px-3 rounded-lg bg-[#131720] border border-white/10 font-mono text-xs text-amber-200"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingStepIdx(null)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#1D2432] text-xs text-slate-200"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={adminBusyKey === `step-save-${idx}`}
                          onClick={async () => {
                            const nextSteps = guide.steps.map((s, i) =>
                              i === idx ? draftSingleStep : s,
                            );
                            const ok = await saveSectionsPatch(`step-save-${idx}`, {
                              steps: nextSteps,
                            });
                            if (ok) setEditingStepIdx(null);
                          }}
                          className="min-h-[36px] px-4 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold"
                        >
                          {adminBusyKey === `step-save-${idx}` ? 'Saving...' : 'Save Step'}
                        </button>
                      </div>
                    </div>
                  ) : (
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
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3
                            className={`reader-step-title text-base font-semibold ${
                              done ? 'text-emerald-200 line-through print:no-underline' : 'text-white'
                            }`}
                          >
                            {step.title}
                          </h3>

                          {isAdmin && onSaveGuideSections && (
                            <div className="flex items-center gap-1.5 print:hidden shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setDraftSingleStep({ ...step });
                                  setEditingStepIdx(idx);
                                }}
                                className="inline-flex items-center gap-1 min-h-[30px] px-2 rounded-lg bg-[#131720] hover:bg-white/5 border border-white/10 text-xs text-blue-300 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                Replace
                              </button>
                              {guide.steps.length > 1 && (
                                <button
                                  type="button"
                                  disabled={Boolean(adminBusyKey)}
                                  onClick={() =>
                                    saveSectionsPatch(`step-del-${idx}`, {
                                      steps: guide.steps
                                        .filter((_, i) => i !== idx)
                                        .map((s, newIdx) => ({
                                          ...s,
                                          stepNumber: newIdx + 1,
                                        })),
                                    })
                                  }
                                  className="inline-flex items-center gap-1 min-h-[30px] px-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs text-red-300 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Delete
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        <p className="reader-step-body text-sm sm:text-base text-slate-200 leading-relaxed">
                          {step.instruction}
                        </p>
                        {step.torqueSpec && step.torqueSpec.trim() && (
                          <div className="print-torque flex flex-wrap items-start sm:items-center gap-x-2 gap-y-1 w-fit max-w-full px-3 py-1.5 rounded-lg bg-[#F97316]/10 border border-[#F97316]/30 text-xs text-amber-200">
                            <span className="inline-flex items-center gap-1.5 shrink-0">
                              <Gauge className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                              <span>Torque Spec:</span>
                            </span>
                            <span className="font-mono font-semibold text-white leading-snug break-words min-w-0">
                              {step.torqueSpec}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}

            {addingStep && (
              <li className="p-4 sm:p-5 rounded-xl bg-[#0B0D10] border border-blue-500/30 space-y-2.5 print:hidden">
                <div className="text-xs font-mono font-semibold text-[#F97316]">
                  New Step {guide.steps.length + 1}
                </div>
                <input
                  type="text"
                  maxLength={120}
                  value={draftNewStep.title}
                  onChange={(e) =>
                    setDraftNewStep((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="Step title..."
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#131720] border border-white/10 text-xs sm:text-sm text-white"
                />
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={draftNewStep.instruction}
                  onChange={(e) =>
                    setDraftNewStep((prev) => ({ ...prev, instruction: e.target.value }))
                  }
                  placeholder="Step instruction..."
                  className="w-full p-3 rounded-lg bg-[#131720] border border-white/10 text-xs sm:text-sm text-white"
                />
                <input
                  type="text"
                  maxLength={80}
                  value={draftNewStep.torqueSpec || ''}
                  onChange={(e) =>
                    setDraftNewStep((prev) => ({ ...prev, torqueSpec: e.target.value }))
                  }
                  placeholder="Torque spec (optional)"
                  className="w-full min-h-[38px] px-3 rounded-lg bg-[#131720] border border-white/10 font-mono text-xs text-amber-200"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingStep(false)}
                    className="min-h-[36px] px-3 rounded-lg bg-[#1D2432] text-xs text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={adminBusyKey === 'step-add' || !draftNewStep.instruction.trim()}
                    onClick={async () => {
                      const ok = await saveSectionsPatch('step-add', {
                        steps: [...guide.steps, draftNewStep],
                      });
                      if (ok) setAddingStep(false);
                    }}
                    className="min-h-[36px] px-4 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold disabled:opacity-50"
                  >
                    {adminBusyKey === 'step-add' ? 'Adding...' : 'Save New Step'}
                  </button>
                </div>
              </li>
            )}
          </ol>
        )}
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

          {replyingTo && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs text-blue-200">
              <div className="flex items-center gap-2 min-w-0">
                <Reply className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span className="truncate">
                  Replying to <span className="font-semibold text-white">{replyingTo.authorName}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                aria-label="Cancel reply"
                className="text-slate-400 hover:text-white p-1 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {commentError && (
            <p className="text-xs text-red-300">{commentError}</p>
          )}

          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <textarea
                ref={commentTextareaRef}
                rows={2}
                maxLength={600}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder={
                  currentUser
                    ? replyingTo
                      ? `Write your reply to ${replyingTo.authorName}...`
                      : isQuestion
                        ? 'Ask about torque specs, clearance, or type @name to tag someone...'
                        : 'Add a helpful note or type @name to tag someone...'
                    : 'Sign in to ask a question or share a tip...'
                }
                className="flex-1 p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={commentBusy || !commentBody.trim()}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {replyingTo ? 'Reply' : 'Post'}
              </button>
            </div>
            {currentUser && (
              <MentionAutocomplete
                draft={commentBody}
                candidates={combinedMentionCandidates}
                excludeUid={currentUser.uid}
                onInsertMention={(username) =>
                  setCommentBody((prev) => applyMentionSelection(prev, username))
                }
              />
            )}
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
                <div
                  key={cmt.id}
                  className={`py-4 space-y-1.5 ${
                    cmt.parentCommentId ? 'pl-3 sm:pl-4 border-l-2 border-blue-500/30 ml-0.5 sm:ml-1' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white">{cmt.authorName}</span>
                      {cmt.authorVerified && (
                        <span className="inline-flex items-center gap-1 text-blue-400 font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Verified Mechanic
                        </span>
                      )}
                      {cmt.replyToAuthorName && (
                        <span className="inline-flex items-center gap-1 text-blue-300">
                          <Reply className="w-3 h-3" />
                          <span>to {cmt.replyToAuthorName}</span>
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
                      <button
                        type="button"
                        onClick={() => {
                          if (!currentUser) {
                            onRequireAuth();
                            return;
                          }
                          setReplyingTo(cmt);
                          setIsQuestion(false);
                          setTimeout(() => {
                            commentTextareaRef.current?.focus();
                          }, 20);
                        }}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-blue-300 px-2 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                      >
                        <Reply className="w-3.5 h-3.5" />
                        <span>Reply</span>
                      </button>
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
                  <p className="text-sm text-slate-200 leading-relaxed">
                    <MentionText
                      text={cmt.body}
                      candidates={combinedMentionCandidates}
                      onOpenProfile={onOpenAuthorProfile}
                    />
                  </p>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Helpful Guide Voting System */}
      <GuideHelpfulVoteCard
        guideId={guide.id}
        guideTitle={guide.title}
        userId={currentUser?.uid}
      />

      {/* Related Fixes & Next-Step Diagnostic Flow */}
      {onOpenGuide && (
        <RelatedFixesSection
          heading="Related Repairs You May Need"
          placement="guide_detail"
          subtitle={
            activeVehicle
              ? `Keep diagnosing your ${activeVehicle.year} ${activeVehicle.make} ${activeVehicle.model} (${activeVehicle.engine}) with matching community repairs.`
              : `Continue diagnosing with matching repairs for this vehicle and engine family.`
          }
          matches={relatedMatches}
          diagnosticSteps={diagnosticSteps}
          relatedCodes={relatedObdCodes}
          onOpenGuide={onOpenGuide}
          isAdmin={isAdmin}
          onEditGuide={isAdmin ? onEditGuide : undefined}
          onOpenObdCode={onOpenObdCode}
          exploreAllLabel={
            onSelectVehicleFixes && activeVehicle
              ? `All ${activeVehicle.year} ${activeVehicle.model} fixes`
              : undefined
          }
          onExploreAll={
            onSelectVehicleFixes ? () => onSelectVehicleFixes(guide.vehicleId) : undefined
          }
        />
      )}

      {/* Report Content Modal */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          onClick={() => setReportTarget(null)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#131720] border border-white/10 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4"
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
            <MediaImage
              src={lightboxUrl.url}
              alt={lightboxUrl.caption}
              referrerPolicy="no-referrer"
              className="w-full max-h-[75dvh] object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Ban,
  Camera,
  CheckCircle2,
  Compass,
  Cpu,
  DollarSign,
  Edit3,
  ExternalLink,
  Flame,
  HelpCircle,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Star,
  ThumbsUp,
  Trash2,
  Trophy,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  type BadgeId,
  type CommunityActivitySnapshot,
  computeSingleMemberStats,
  evaluateMemberBadges,
  fetchCommunityActivitySnapshot,
} from '../services/achievementsService';
import {
  fetchMyAppeals,
  fetchUserCustomBadges,
  submitMemberAppeal,
} from '../services/adminControlsService';
import { getUserPublicProfile } from '../services/firestoreService';
import { deleteStoredMedia, uploadRepairPhoto } from '../services/uploadService';
import { MediaImage } from './MediaImage';
import { AccountEngagementPanel } from './AccountEngagementPanel';
import {
  type AccountType,
  type AppealType,
  type CustomBadgeAward,
  type DmPrivacyMode,
  type HelpQuestion,
  type MemberAppeal,
  type Problem,
  type RepairGuide,
  type UserContactLinks,
  type UserPublicProfile,
  VALIDATION_LIMITS,
  type WalletSavingsSummary,
} from '../types/repair';

function safeExternalUrl(raw?: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

const SPECIAL_BADGE_STYLES: Record<string, string> = {
  orange: 'bg-orange-500/15 border-orange-500/35 text-orange-300',
  sky: 'bg-sky-500/15 border-sky-500/35 text-sky-300',
  emerald: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
  purple: 'bg-purple-500/15 border-purple-500/35 text-purple-300',
  amber: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
  rose: 'bg-rose-500/15 border-rose-500/35 text-rose-300',
};

const PROFILE_BADGE_ICONS: Record<BadgeId, React.ComponentType<{ className?: string }>> = {
  first_fix: Wrench,
  obd_detective: Cpu,
  savings_1k: DollarSign,
  five_solved: CheckCircle2,
  helpful_10: ThumbsUp,
  verified_fix: ShieldCheck,
  torque_master: Flame,
  pit_crew: HelpCircle,
};

interface ProfileViewProps {
  viewingUid: string | null;
  guides: RepairGuide[];
  problems?: Problem[];
  helpQuestions?: HelpQuestion[];
  walletSavingsSummary?: WalletSavingsSummary;
  onBackToOwnProfile: () => void;
  onOpenGuide: (guide: RepairGuide) => void;
  onEditGuide: (guide: RepairGuide) => void;
  onDeleteGuide: (guide: RepairGuide) => Promise<void>;
  onRequireAuth: () => void;
  onOpenAdmin?: () => void;
  onOpenModerator?: () => void;
  onOpenQuickTour?: () => void;
  onOpenLeaderboard?: () => void;
  blockedUids?: Set<string>;
  onMessageUser?: (recipient: UserPublicProfile) => void;
  onToggleBlockUser?: (uid: string, username: string) => Promise<void>;
}

export function ProfileView({
  viewingUid,
  guides,
  problems = [],
  helpQuestions = [],
  walletSavingsSummary,
  onBackToOwnProfile,
  onOpenGuide,
  onEditGuide,
  onDeleteGuide,
  onRequireAuth,
  onOpenAdmin,
  onOpenModerator,
  onOpenQuickTour,
  onOpenLeaderboard,
  blockedUids,
  onMessageUser,
  onToggleBlockUser,
}: ProfileViewProps) {
  const {
    firebaseUser,
    profile: ownProfile,
    privateInfo,
    isAdmin,
    isModerator,
    resendVerification,
    refreshUserSession,
    signOutUser,
    updateProfileDetails,
  } = useAuth();

  const [viewedProfile, setViewedProfile] = useState<UserPublicProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [communityActivity, setCommunityActivity] = useState<CommunityActivitySnapshot>({
    helpAnswers: [],
    walletSavings: [],
  });

  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const pendingUploadedAvatarRef = useRef<string | null>(null);
  const [bio, setBio] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('DIYer');
  const [certification, setCertification] = useState('');
  const [dmPrivacy, setDmPrivacy] = useState<DmPrivacyMode>('everyone');
  const [contactLinks, setContactLinks] = useState<UserContactLinks>({
    youtube: '',
    instagram: '',
    website: '',
    forumHandle: '',
  });
  const [localHelpEnabled, setLocalHelpEnabled] = useState(false);
  const [localRegion, setLocalRegion] = useState('');
  const [blockBusy, setBlockBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [customBadges, setCustomBadges] = useState<CustomBadgeAward[]>([]);
  const [myAppeals, setMyAppeals] = useState<MemberAppeal[]>([]);
  const [appealOpen, setAppealOpen] = useState(false);
  const [appealType, setAppealType] = useState<AppealType>('general');
  const [appealRefId, setAppealRefId] = useState('');
  const [appealMessage, setAppealMessage] = useState('');
  const [appealBusy, setAppealBusy] = useState(false);
  const [appealFeedback, setAppealFeedback] = useState<string | null>(null);

  const isViewingOwn = !viewingUid || (ownProfile && viewingUid === ownProfile.uid);
  const activeProfile = isViewingOwn ? ownProfile : viewedProfile;

  useEffect(() => {
    if (!viewingUid || (ownProfile && viewingUid === ownProfile.uid)) {
      setViewedProfile(null);
      return;
    }
    let mounted = true;
    setLoadingProfile(true);
    getUserPublicProfile(viewingUid)
      .then((p) => {
        if (mounted) setViewedProfile(p);
      })
      .finally(() => {
        if (mounted) setLoadingProfile(false);
      });
    return () => {
      mounted = false;
    };
  }, [viewingUid, ownProfile]);

  useEffect(() => {
    let mounted = true;
    fetchCommunityActivitySnapshot().then((snap) => {
      if (mounted) setCommunityActivity(snap);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!activeProfile?.uid) {
      setCustomBadges([]);
      return;
    }
    let mounted = true;
    fetchUserCustomBadges(activeProfile.uid).then((list) => {
      if (mounted) setCustomBadges(list);
    });
    return () => {
      mounted = false;
    };
  }, [activeProfile?.uid]);

  useEffect(() => {
    if (!isViewingOwn || !ownProfile?.uid) {
      setMyAppeals([]);
      return;
    }
    let mounted = true;
    fetchMyAppeals(ownProfile.uid).then((list) => {
      if (mounted) setMyAppeals(list);
    });
    if (ownProfile.isSuspended) {
      setAppealType('suspension');
      setAppealOpen(true);
    } else if (ownProfile.isMuted) {
      setAppealType('mute');
      setAppealOpen(true);
    }
    return () => {
      mounted = false;
    };
  }, [isViewingOwn, ownProfile?.uid, ownProfile?.isSuspended, ownProfile?.isMuted]);

  const authoredGuides = useMemo(() => {
    if (!activeProfile) return [];
    return guides
      .filter((g) => g.authorId === activeProfile.uid)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [guides, activeProfile]);

  const evaluatedBadges = useMemo(() => {
    if (!activeProfile) return [];
    const stats = computeSingleMemberStats({
      uid: activeProfile.uid,
      guides,
      problems,
      helpQuestions,
      helpAnswers: communityActivity.helpAnswers,
      walletSavings: communityActivity.walletSavings,
    });
    return evaluateMemberBadges(stats);
  }, [activeProfile, guides, problems, helpQuestions, communityActivity]);

  if (isViewingOwn && !firebaseUser) {
    return (
      <div className="max-w-xl mx-auto py-12">
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <h1 className="text-2xl font-bold text-white">Mechanic Profile &amp; Reputation</h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Sign in with Google or email to track your Reputation Score, edit your shop bio, and manage all the repair guides you have published.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="min-h-[48px] px-6 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 font-semibold text-sm transition-colors"
          >
            Sign In or Create Account
          </button>
        </div>
      </div>
    );
  }

  if (loadingProfile || !activeProfile) {
    return (
      <div className="max-w-4xl mx-auto py-10">
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-8 text-center text-sm text-slate-400">
          {loadingProfile ? 'Loading mechanic profile...' : 'Profile not found.'}
        </div>
      </div>
    );
  }

  function startEditing() {
    if (!activeProfile) return;
    setUsername(activeProfile.username);
    setPhotoUrl(activeProfile.photoUrl);
    setBio(activeProfile.bio);
    setAccountType(activeProfile.accountType);
    setCertification(activeProfile.certification);
    setDmPrivacy(activeProfile.dmPrivacy || 'everyone');
    setContactLinks({
      youtube: activeProfile.contactLinks?.youtube || '',
      instagram: activeProfile.contactLinks?.instagram || '',
      website: activeProfile.contactLinks?.website || '',
      forumHandle: activeProfile.contactLinks?.forumHandle || '',
    });
    setLocalHelpEnabled(Boolean(activeProfile.localHelpEnabled));
    setLocalRegion(activeProfile.localRegion || '');
    setMessage(null);
    setEditing(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarUploading(true);
    setMessage(null);
    try {
      const url = await uploadRepairPhoto(file, { folder: 'avatars', maxDimension: 256 });
      const prevPending = pendingUploadedAvatarRef.current;
      pendingUploadedAvatarRef.current = url;
      setPhotoUrl(url);
      if (prevPending && prevPending !== url) {
        void deleteStoredMedia(prevPending);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not upload avatar.');
    } finally {
      setAvatarUploading(false);
    }
  }

  function handleCancelEditing() {
    if (pendingUploadedAvatarRef.current) {
      const orphan = pendingUploadedAvatarRef.current;
      pendingUploadedAvatarRef.current = null;
      void deleteStoredMedia(orphan);
    }
    setEditing(false);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaveBusy(true);
    setMessage(null);
    try {
      const savedUrl = pendingUploadedAvatarRef.current;
      await updateProfileDetails({
        username,
        photoUrl,
        bio,
        accountType,
        certification,
        dmPrivacy,
        contactLinks,
        localHelpEnabled,
        localRegion: localHelpEnabled ? localRegion.trim() : '',
      });
      if (savedUrl && savedUrl !== photoUrl) {
        void deleteStoredMedia(savedUrl);
      }
      pendingUploadedAvatarRef.current = null;
      setEditing(false);
      setMessage('Profile updated.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSaveBusy(false);
    }
  }

  const totalHelpful = authoredGuides.reduce((acc, g) => acc + g.helpfulCount, 0);
  const totalOwnerSavings = authoredGuides.reduce(
    (acc, g) => acc + (walletSavingsSummary?.byGuideDollars[g.id] || 0),
    0,
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {!isViewingOwn && (
        <button
          type="button"
          onClick={onBackToOwnProfile}
          className="inline-flex items-center gap-2 min-h-[42px] px-3.5 rounded-xl bg-[#131720] border border-white/10 text-xs font-medium text-slate-200 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to My Profile
        </button>
      )}

      {/* Email Verification Notice (for Email/Password Signups) */}
      {isViewingOwn && firebaseUser && !firebaseUser.emailVerified && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-amber-200">
                Verify your email to post repair guides &amp; vote
              </h2>
              <p className="text-xs text-amber-200/80 mt-0.5">
                We sent a verification link to {firebaseUser.email}. Click it, then refresh your status.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                await resendVerification();
                setMessage('Verification email resent.');
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#131720] border border-white/15 text-xs font-medium text-white"
            >
              Resend Link
            </button>
            <button
              type="button"
              onClick={refreshUserSession}
              className="min-h-[40px] px-3.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-semibold"
            >
              I&apos;ve Verified
            </button>
          </div>
        </div>
      )}

      {message && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs text-blue-200">
          <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Profile Header Card */}
      <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            {activeProfile.photoUrl ? (
              <MediaImage
                src={activeProfile.photoUrl}
                alt={activeProfile.username}
                referrerPolicy="no-referrer"
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-white/15 shrink-0"
                fallback={
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#1E2533] border border-white/15 flex items-center justify-center text-xl font-bold text-white shrink-0">
                    {activeProfile.username.slice(0, 2).toUpperCase()}
                  </div>
                }
              />
            ) : (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#1E2533] border border-white/15 flex items-center justify-center text-xl font-bold text-white shrink-0">
                {activeProfile.username.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-white truncate">
                  {activeProfile.username}
                </h1>
                {activeProfile.isVerifiedMechanic && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400">
                    <ShieldCheck className="w-4 h-4" />
                    Verified Mechanic
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
                <span
                  className={
                    activeProfile.accountType === 'Mechanic'
                      ? 'text-[#F97316] font-medium'
                      : 'text-slate-300 font-medium'
                  }
                >
                  {activeProfile.accountType === 'Mechanic' ? 'Actual Mechanic' : 'DIYer'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Joined{' '}
                  {new Date(activeProfile.joinedAt).toLocaleDateString('en-US', {
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
                {isViewingOwn && privateInfo?.email && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{privateInfo.email}</span>
                  </>
                )}
              </div>

              {activeProfile.certification && (
                <div className="flex items-center gap-1.5 text-xs text-blue-300 pt-0.5">
                  <Award className="w-3.5 h-3.5 shrink-0 text-blue-400" />
                  <span>{activeProfile.certification}</span>
                </div>
              )}

              {activeProfile.bio && (
                <p className="text-sm text-slate-300 max-w-xl pt-1">{activeProfile.bio}</p>
              )}

              {/* Opt-in Public Local Garage Help & Contact Links */}
              {(activeProfile.localHelpEnabled ||
                safeExternalUrl(activeProfile.contactLinks?.youtube) ||
                safeExternalUrl(activeProfile.contactLinks?.instagram) ||
                safeExternalUrl(activeProfile.contactLinks?.website) ||
                activeProfile.contactLinks?.forumHandle) && (
                <div className="pt-2 space-y-1.5">
                  {activeProfile.localHelpEnabled && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Open to local tool loans / advice
                        {activeProfile.localRegion ? ` · ${activeProfile.localRegion}` : ''}
                      </span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs">
                    {safeExternalUrl(activeProfile.contactLinks?.youtube) && (
                      <a
                        href={safeExternalUrl(activeProfile.contactLinks?.youtube)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 underline decoration-blue-400/30"
                      >
                        YouTube
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {safeExternalUrl(activeProfile.contactLinks?.instagram) && (
                      <a
                        href={safeExternalUrl(activeProfile.contactLinks?.instagram)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 underline decoration-blue-400/30"
                      >
                        Instagram
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {safeExternalUrl(activeProfile.contactLinks?.website) && (
                      <a
                        href={safeExternalUrl(activeProfile.contactLinks?.website)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 underline decoration-blue-400/30"
                      >
                        Shop / Website
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {activeProfile.contactLinks?.forumHandle && (
                      <span className="text-slate-300">
                        Forum: <span className="font-medium text-white">{activeProfile.contactLinks.forumHandle}</span>
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {!isViewingOwn && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {onMessageUser && (
                <button
                  type="button"
                  onClick={() => {
                    if (!firebaseUser) {
                      onRequireAuth();
                      return;
                    }
                    onMessageUser(activeProfile);
                  }}
                  disabled={Boolean(blockedUids?.has(activeProfile.uid))}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  {activeProfile.dmPrivacy === 'off' && !isAdmin && !isModerator
                    ? 'DMs Disabled'
                    : blockedUids?.has(activeProfile.uid)
                      ? 'Blocked'
                      : 'Message'}
                </button>
              )}
              {firebaseUser && onToggleBlockUser && (
                <button
                  type="button"
                  disabled={blockBusy}
                  onClick={async () => {
                    setBlockBusy(true);
                    try {
                      await onToggleBlockUser(activeProfile.uid, activeProfile.username);
                    } finally {
                      setBlockBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-[#0B0D10] hover:bg-white/5 border border-white/10 text-slate-300 hover:text-rose-300 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Ban className="w-3.5 h-3.5" />
                  {blockedUids?.has(activeProfile.uid) ? 'Unblock' : 'Block'}
                </button>
              )}
            </div>
          )}

          {isViewingOwn && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {isAdmin && onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
                >
                  Admin Console
                </button>
              )}
              {!isAdmin && isModerator && onOpenModerator && (
                <button
                  type="button"
                  onClick={onOpenModerator}
                  className="min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
                >
                  Moderator Tools
                </button>
              )}
              <button
                type="button"
                onClick={editing ? handleCancelEditing : startEditing}
                className={`inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl text-xs font-medium transition-colors ${
                  editing
                    ? 'bg-orange-500/20 border border-orange-500/40 text-orange-200 hover:bg-orange-500/30'
                    : 'bg-[#1D2432] hover:bg-[#273145] text-white'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                {editing ? 'Close Editor' : 'Edit Profile'}
              </button>
              {onOpenQuickTour && (
                <button
                  type="button"
                  onClick={onOpenQuickTour}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#0B0D10] hover:bg-white/5 border border-white/10 text-slate-200 text-xs font-medium transition-colors"
                >
                  <Compass className="w-3.5 h-3.5 text-[#F97316]" />
                  Quick Tour
                </button>
              )}
              <button
                type="button"
                onClick={signOutUser}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[#0B0D10] hover:bg-white/5 border border-white/10 text-slate-300 text-xs font-medium transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>

        {/* Inline Profile Editor */}
        {editing && isViewingOwn && (
          <form
            onSubmit={handleSaveProfile}
            className="rounded-xl bg-[#0B0D10]/70 border border-orange-500/30 p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div>
                <h2 className="text-sm font-bold text-white">Edit Profile Details</h2>
                <p className="text-[11px] text-slate-400">
                  Update your username, photo, role, certifications, and bio.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCancelEditing}
                className="min-h-[34px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-slate-200 text-xs font-medium"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Username</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#131720] border border-white/10 text-sm text-white"
                />
              </label>

              <div className="space-y-1">
                <span className="text-xs font-medium text-slate-300 block">Profile Picture</span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={500}
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="Image URL or upload..."
                    className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-[#131720] border border-white/10 text-xs text-white"
                  />
                  <label className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white cursor-pointer shrink-0">
                    <Camera className="w-4 h-4" />
                    {avatarUploading ? '...' : 'Upload'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <p className="text-[11px] text-slate-400">
                  Auto-resized (max 512px), compressed, &amp; EXIF/GPS stripped.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Experience Role</span>
                <select
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value as AccountType)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#131720] border border-white/10 text-sm text-white"
                >
                  <option value="DIYer">DIYer / Car Owner</option>
                  <option value="Mechanic">Actual Mechanic / Pro Technician</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  Certifications (leave blank if none)
                </span>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.certificationMax}
                  value={certification}
                  onChange={(e) => setCertification(e.target.value)}
                  placeholder="e.g. ASE Master Technician, OEM Certified"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#131720] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Shop Bio &amp; Specialties</span>
              <textarea
                rows={2}
                maxLength={300}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full p-3.5 rounded-xl bg-[#131720] border border-white/10 text-sm text-white"
              />
            </label>

            {/* Messaging Privacy & Local Garage Help */}
            <div className="pt-3 border-t border-white/10 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-300">Who can message me</span>
                  <select
                    value={dmPrivacy}
                    onChange={(e) => setDmPrivacy(e.target.value as DmPrivacyMode)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#131720] border border-white/10 text-sm text-white"
                  >
                    <option value="everyone">Everyone (goes to Message Requests first)</option>
                    <option value="verified_only">Verified mechanics only</option>
                    <option value="off">Off (no new private messages)</option>
                  </select>
                </label>

                <div className="space-y-2">
                  <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={localHelpEnabled}
                      onChange={(e) => setLocalHelpEnabled(e.target.checked)}
                      className="mt-0.5 rounded border-white/20 bg-[#131720] accent-[#F97316]"
                    />
                    <span className="text-xs text-slate-200 leading-snug">
                      <span className="font-semibold block">Open to local garage help &amp; tool loans</span>
                      <span className="text-[11px] text-slate-400">
                        Shows a badge so nearby owners can reach out for parts swaps or advice.
                      </span>
                    </span>
                  </label>
                  {localHelpEnabled && (
                    <input
                      type="text"
                      maxLength={VALIDATION_LIMITS.localRegionMax}
                      value={localRegion}
                      onChange={(e) => setLocalRegion(e.target.value)}
                      placeholder="City / region only (e.g. Austin, TX — never a street address)"
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500"
                    />
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div>
                  <span className="text-xs font-medium text-slate-300">
                    Optional Public Contact Links (opt-in only)
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Your account email always stays private. Share only links you want visible on your profile.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.contactUrlMax}
                    value={contactLinks.youtube || ''}
                    onChange={(e) =>
                      setContactLinks((prev) => ({ ...prev, youtube: e.target.value }))
                    }
                    placeholder="YouTube URL (https://youtube.com/@...)"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.contactUrlMax}
                    value={contactLinks.instagram || ''}
                    onChange={(e) =>
                      setContactLinks((prev) => ({ ...prev, instagram: e.target.value }))
                    }
                    placeholder="Instagram URL (https://instagram.com/...)"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.contactUrlMax}
                    value={contactLinks.website || ''}
                    onChange={(e) =>
                      setContactLinks((prev) => ({ ...prev, website: e.target.value }))
                    }
                    placeholder="Shop / Website URL (https://...)"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.forumHandleMax}
                    value={contactLinks.forumHandle || ''}
                    onChange={(e) =>
                      setContactLinks((prev) => ({ ...prev, forumHandle: e.target.value }))
                    }
                    placeholder="Forum handle (e.g. Audizine: @yourhandle)"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={handleCancelEditing}
                className="min-h-[42px] px-4 rounded-xl bg-[#1D2432] text-slate-200 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saveBusy || avatarUploading}
                className="min-h-[42px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold disabled:opacity-50"
              >
                {saveBusy ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        )}

        {/* Reputation & Post Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-white/10">
          <div>
            <div className="text-xs text-slate-400">Reputation Score</div>
            <div className="text-xl sm:text-2xl font-bold text-[#F97316] tabular-nums mt-0.5">
              {activeProfile.reputationScore}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Published Guides</div>
            <div className="text-xl sm:text-2xl font-bold text-white tabular-nums mt-0.5">
              {authoredGuides.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Helpful Votes</div>
            <div className="text-xl sm:text-2xl font-bold text-blue-400 tabular-nums mt-0.5">
              {totalHelpful}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Owner DIY Savings</div>
            <div className="text-xl sm:text-2xl font-bold text-emerald-400 tabular-nums mt-0.5">
              ${totalOwnerSavings.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Achievement Badges */}
        {evaluatedBadges.length > 0 && (
          <div className="pt-5 border-t border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-orange-400" />
                <h2 className="text-sm font-bold text-white">
                  Achievement Badges ({evaluatedBadges.filter((b) => b.unlocked).length}/
                  {evaluatedBadges.length})
                </h2>
              </div>
              {onOpenLeaderboard && (
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  className="text-xs font-semibold text-orange-400 hover:underline cursor-pointer"
                >
                  View Top Wrench Leaderboard →
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {evaluatedBadges.map((b) => {
                const Icon = PROFILE_BADGE_ICONS[b.id];
                return (
                  <div
                    key={b.id}
                    className={`rounded-xl border p-3 space-y-2 transition-colors ${
                      b.unlocked
                        ? 'bg-orange-500/10 border-orange-500/40'
                        : 'bg-[#0B0D10] border-white/10 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          b.unlocked
                            ? 'bg-orange-500/20 text-orange-300'
                            : 'bg-white/5 text-slate-500'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      {b.unlocked ? (
                        <span className="text-[10px] font-bold text-emerald-300 uppercase">
                          Earned
                        </span>
                      ) : (
                        <Lock className="w-3 h-3 text-slate-600 mt-1" />
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">{b.title}</div>
                      <div className="text-[10px] text-slate-400 leading-snug mt-0.5">
                        {b.description}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="h-1.5 rounded-full bg-black/50 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            b.unlocked ? 'bg-orange-400' : 'bg-slate-600'
                          }`}
                          style={{ width: `${b.pct}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {b.unit === '$ saved'
                          ? `$${b.current.toLocaleString()} / $${b.target.toLocaleString()}`
                          : `${b.current} / ${b.target} ${b.unit}`}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Admin-Awarded Special Badges */}
        {customBadges.length > 0 && (
          <div className="pt-4 border-t border-white/10 space-y-2.5">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-bold text-white">Special Recognition Badges</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {customBadges.map((cb) => (
                <div
                  key={cb.id}
                  title={cb.description || cb.label}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                    SPECIAL_BADGE_STYLES[cb.accent] || SPECIAL_BADGE_STYLES.orange
                  }`}
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>{cb.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Member Appeal & Help Inbox Card (own profile only) */}
        {isViewingOwn && ownProfile && (
          <div
            className={`pt-4 border-t border-white/10 space-y-3 ${
              ownProfile.isSuspended || ownProfile.isMuted ? 'rounded-xl bg-amber-500/5 border border-amber-500/30 p-4 mt-4' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-orange-400" />
                  {ownProfile.isSuspended
                    ? 'Account Suspended — Submit an Appeal'
                    : ownProfile.isMuted
                      ? 'Account Muted — Submit an Appeal'
                      : 'Appeals & Help Inbox'}
                </h2>
                <p className="text-[11px] text-slate-400">
                  Appeal a suspension, mute, or rejected post directly to site staff.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAppealOpen((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-semibold text-white cursor-pointer"
              >
                {appealOpen ? 'Hide Form' : 'Submit Appeal'}
              </button>
            </div>

            {appealFeedback && (
              <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
                {appealFeedback}
              </div>
            )}

            {appealOpen && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAppealBusy(true);
                  setAppealFeedback(null);
                  try {
                    const created = await submitMemberAppeal({
                      userId: ownProfile.uid,
                      username: ownProfile.username,
                      appealType,
                      referenceId: appealRefId.trim(),
                      message: appealMessage.trim(),
                    });
                    setMyAppeals((prev) => [created, ...prev]);
                    setAppealMessage('');
                    setAppealRefId('');
                    setAppealFeedback('Your appeal has been sent to our staff inbox.');
                  } catch (err) {
                    setAppealFeedback(
                      err instanceof Error ? err.message : 'Could not submit appeal.',
                    );
                  } finally {
                    setAppealBusy(false);
                  }
                }}
                className="rounded-xl bg-[#0B0D10] border border-white/10 p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-400">Appeal Type</span>
                    <select
                      value={appealType}
                      onChange={(e) => setAppealType(e.target.value as AppealType)}
                      className="w-full h-10 px-3 rounded-xl bg-[#131720] border border-white/10 text-xs text-white"
                    >
                      <option value="suspension">Suspension Appeal</option>
                      <option value="mute">Mute / Restriction Appeal</option>
                      <option value="rejected_post">Rejected Post Appeal</option>
                      <option value="general">General Help Request</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-400">
                      Reference ID (optional)
                    </span>
                    <input
                      type="text"
                      maxLength={100}
                      value={appealRefId}
                      onChange={(e) => setAppealRefId(e.target.value)}
                      placeholder="Guide or post ID"
                      className="w-full h-10 px-3 rounded-xl bg-[#131720] border border-white/10 text-xs text-white"
                    />
                  </label>
                </div>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  maxLength={800}
                  value={appealMessage}
                  onChange={(e) => setAppealMessage(e.target.value)}
                  placeholder="Briefly explain why this decision should be reviewed..."
                  className="w-full p-3 rounded-xl bg-[#131720] border border-white/10 text-xs text-white placeholder:text-slate-500"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={appealBusy}
                    className="min-h-[38px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    {appealBusy ? 'Sending...' : 'Send Appeal to Staff'}
                  </button>
                </div>
              </form>
            )}

            {myAppeals.length > 0 && (
              <div className="space-y-2">
                {myAppeals.slice(0, 5).map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl bg-[#0B0D10] border border-white/10 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white capitalize">
                        {a.appealType.replace('_', ' ')}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          a.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : a.status === 'dismissed'
                              ? 'bg-slate-500/20 text-slate-300'
                              : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {a.status}
                      </span>
                    </div>
                    <p className="text-slate-400">{a.message}</p>
                    {a.adminReply && (
                      <div className="pt-1.5 border-t border-white/10 text-blue-200">
                        <span className="font-bold">Staff reply:</span> {a.adminReply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </section>

      {/* Post History */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white px-1">
          Published Repair Guides ({authoredGuides.length})
        </h2>

        <div className="bg-[#131720] border border-white/10 rounded-2xl divide-y divide-white/10 overflow-hidden">
          {authoredGuides.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No repair guides published yet.
            </div>
          ) : (
            authoredGuides.map((g) => (
              <div
                key={g.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02]"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-xs text-blue-400 font-medium">
                    {g.vehicleLabel} · {g.category}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenGuide(g)}
                    className="text-base font-semibold text-white hover:text-[#F97316] text-left transition-colors"
                  >
                    {g.title}
                  </button>
                  <div className="flex items-center gap-3 text-xs text-slate-400 tabular-nums">
                    <span className="inline-flex items-center gap-1 text-amber-400">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      {g.ratingCount > 0 ? g.averageRating.toFixed(1) : 'New'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ThumbsUp className="w-3.5 h-3.5 text-blue-400" />
                      {g.helpfulCount}
                    </span>
                    <span>
                      {new Date(g.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenGuide(g)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white"
                  >
                    View
                  </button>
                  {(isViewingOwn || isAdmin) && (
                    <>
                      <button
                        type="button"
                        onClick={() => onEditGuide(g)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#1D2432] hover:bg-[#273145] text-blue-400"
                        aria-label={`Edit ${g.title}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteGuide(g)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400"
                        aria-label={`Delete ${g.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {isViewingOwn && firebaseUser && (
        <AccountEngagementPanel
          uid={firebaseUser.uid}
          guides={guides}
          onOpenGuide={onOpenGuide}
        />
      )}
    </div>
  );
}

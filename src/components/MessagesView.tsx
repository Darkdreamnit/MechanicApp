import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  Flag,
  MessageSquare,
  Send,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import {
  blockUser,
  getOtherParticipantId,
  markDmThreadRead,
  reportDmMessage,
  respondToDmRequest,
  sendDmReply,
  subscribeToThreadMessages,
  unblockUser,
} from '../services/messagingService';
import {
  REPORT_REASONS,
  type DmMessage,
  type DmThread,
  type ReportReason,
  type UserBlock,
  type UserPublicProfile,
  VALIDATION_LIMITS,
} from '../types/repair';
import { MediaImage } from './MediaImage';

type MessagesSubTab = 'inbox' | 'requests' | 'blocked';

interface MessagesViewProps {
  currentUser: UserPublicProfile | null;
  isEmailVerified: boolean;
  threads: DmThread[];
  blocks: UserBlock[];
  selectedThreadId: string | null;
  onSelectThread: (threadId: string | null) => void;
  onBlocksChanged: (updater: (prev: UserBlock[]) => UserBlock[]) => void;
  onOpenProfile: (uid: string) => void;
  onOpenGuideById?: (guideId: string) => void;
  onRequireAuth: () => void;
  onNotify: (msg: string) => void;
}

function formatShortTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function MessagesView({
  currentUser,
  isEmailVerified,
  threads,
  blocks,
  selectedThreadId,
  onSelectThread,
  onBlocksChanged,
  onOpenProfile,
  onOpenGuideById,
  onRequireAuth,
  onNotify,
}: MessagesViewProps) {
  const [subTab, setSubTab] = useState<MessagesSubTab>('inbox');
  const [messages, setMessages] = useState<DmMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [replyBody, setReplyBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reportTarget, setReportTarget] = useState<DmMessage | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason>(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [reportBusy, setReportBusy] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const blockedUidSet = useMemo(
    () => new Set(blocks.map((b) => b.blockedId)),
    [blocks],
  );

  const inboxThreads = useMemo(
    () =>
      threads.filter((t) => {
        if (t.status !== 'accepted') return false;
        if (!currentUser) return true;
        return !blockedUidSet.has(getOtherParticipantId(t, currentUser.uid));
      }),
    [threads, blockedUidSet, currentUser],
  );

  const requestThreads = useMemo(
    () =>
      threads.filter((t) => {
        if (t.status !== 'pending') return false;
        if (!currentUser) return true;
        return !blockedUidSet.has(getOtherParticipantId(t, currentUser.uid));
      }),
    [threads, blockedUidSet, currentUser],
  );

  const activeThread = useMemo(
    () => threads.find((t) => t.id === selectedThreadId) || null,
    [threads, selectedThreadId],
  );

  const visibleList = subTab === 'requests' ? requestThreads : inboxThreads;
  const pendingIncomingCount = useMemo(
    () =>
      requestThreads.filter((t) => currentUser && t.recipientId === currentUser.uid)
        .length,
    [requestThreads, currentUser],
  );
  const unreadInboxCount = useMemo(
    () =>
      inboxThreads.filter((t) => currentUser && t.unreadBy.includes(currentUser.uid))
        .length,
    [inboxThreads, currentUser],
  );

  useEffect(() => {
    if (!activeThread || !currentUser) return;
    if (activeThread.status === 'pending' && subTab === 'inbox') {
      setSubTab('requests');
    }
  }, [activeThread?.id, activeThread?.status]);

  useEffect(() => {
    if (!activeThread || !currentUser) {
      setMessages([]);
      return;
    }
    setLoadingMsgs(true);
    setError(null);
    const unsub = subscribeToThreadMessages(
      activeThread.id,
      (list) => {
        setMessages(list);
        setLoadingMsgs(false);
        setTimeout(() => {
          bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }, 40);
      },
      (err) => {
        setError(err.message);
        setLoadingMsgs(false);
      },
    );
    void markDmThreadRead(activeThread, currentUser.uid);
    return unsub;
  }, [activeThread?.id, currentUser?.uid]);

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto py-12">
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <MessageSquare className="w-8 h-8 text-[#F97316] mx-auto" />
          <h1 className="text-2xl font-bold text-white">Member Messages</h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Sign in to chat directly with mechanics, review message requests, and manage your privacy controls.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="min-h-[46px] px-6 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 font-semibold text-sm cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const otherUid = activeThread ? getOtherParticipantId(activeThread, currentUser.uid) : '';
  const otherName = activeThread ? activeThread.participantNames[otherUid] || 'Member' : '';
  const otherPhoto = activeThread ? activeThread.participantPhotos[otherUid] || '' : '';
  const isBlocked = Boolean(otherUid && blockedUidSet.has(otherUid));
  const isIncomingRequest =
    activeThread?.status === 'pending' && activeThread.recipientId === currentUser.uid;
  const isOutgoingRequest =
    activeThread?.status === 'pending' && activeThread.initiatorId === currentUser.uid;

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeThread || !currentUser || !replyBody.trim()) return;
    if (!isEmailVerified) {
      setError('Please verify your email address before sending messages.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await sendDmReply(activeThread, currentUser, replyBody);
      setReplyBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestDecision(decision: 'accepted' | 'declined') {
    if (!activeThread || !currentUser) return;
    setBusy(true);
    setError(null);
    try {
      await respondToDmRequest(activeThread.id, currentUser.uid, decision);
      if (decision === 'accepted') {
        setSubTab('inbox');
        onNotify(`Accepted message request from ${otherName}.`);
      } else {
        onSelectThread(null);
        onNotify(`Declined message request from ${otherName}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update request.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleBlock(targetUid: string, targetName: string) {
    if (!currentUser) return;
    setBusy(true);
    try {
      if (blockedUidSet.has(targetUid)) {
        await unblockUser(currentUser.uid, targetUid);
        onBlocksChanged((prev) => prev.filter((b) => b.blockedId !== targetUid));
        onNotify(`Unblocked ${targetName}.`);
      } else {
        const record = await blockUser(currentUser.uid, targetUid, targetName);
        onBlocksChanged((prev) => [record, ...prev.filter((b) => b.blockedId !== targetUid)]);
        if (selectedThreadId && otherUid === targetUid) {
          onSelectThread(null);
        }
        onNotify(`Blocked ${targetName}. They can no longer message you.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update block list.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reportTarget || !activeThread || !currentUser) return;
    setReportBusy(true);
    try {
      await reportDmMessage({
        threadId: activeThread.id,
        message: reportTarget,
        reporter: currentUser,
        reason: reportReason,
        details: reportDetails,
      });
      setReportTarget(null);
      setReportDetails('');
      onNotify('Message reported to moderators.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit report.');
    } finally {
      setReportBusy(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Messages
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Private chats, incoming requests, and blocked members. Your email address stays hidden.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#131720] border border-white/10 self-start">
          <button
            type="button"
            onClick={() => setSubTab('inbox')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              subTab === 'inbox'
                ? 'bg-[#F97316] text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Inbox{unreadInboxCount > 0 ? ` (${unreadInboxCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('requests')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              subTab === 'requests'
                ? 'bg-[#F97316] text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Requests{pendingIncomingCount > 0 ? ` (${pendingIncomingCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('blocked')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              subTab === 'blocked'
                ? 'bg-[#F97316] text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Blocked{blocks.length > 0 ? ` (${blocks.length})` : ''}
          </button>
        </div>
      </div>

      {subTab === 'blocked' ? (
        <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3">
          <h2 className="text-sm font-semibold text-white">Blocked Members</h2>
          {blocks.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">
              You haven&apos;t blocked any members.
            </p>
          ) : (
            <div className="divide-y divide-white/10">
              {blocks.map((b) => (
                <div
                  key={b.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {b.blockedName}
                    </div>
                    <div className="text-xs text-slate-400">
                      Blocked {new Date(b.createdAt).toLocaleDateString('en-US')}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleBlock(b.blockedId, b.blockedName)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Unblock
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[480px]">
          {/* Thread List */}
          <aside
            className={`lg:col-span-4 bg-[#131720] border border-white/10 rounded-2xl overflow-hidden flex flex-col ${
              activeThread ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="px-4 py-3 border-b border-white/10 text-xs font-semibold text-slate-300">
              {subTab === 'requests' ? 'Pending Message Requests' : 'Conversations'}
            </div>

            {visibleList.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 space-y-2 my-auto">
                <MessageSquare className="w-6 h-6 text-slate-500 mx-auto" />
                <p>
                  {subTab === 'requests'
                    ? 'No pending message requests.'
                    : 'No conversations yet. Click Message on any member profile or guide author to start one.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/10 overflow-y-auto max-h-[600px]">
                {visibleList.map((thread) => {
                  const peerUid = getOtherParticipantId(thread, currentUser.uid);
                  const peerName = thread.participantNames[peerUid] || 'Member';
                  const peerPhoto = thread.participantPhotos[peerUid] || '';
                  const isUnread = thread.unreadBy.includes(currentUser.uid);
                  const selected = thread.id === selectedThreadId;
                  return (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => onSelectThread(thread.id)}
                      className={`w-full text-left p-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                        selected ? 'bg-[#1D2432]' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      {peerPhoto ? (
                        <MediaImage
                          src={peerPhoto}
                          alt={peerName}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-xl object-cover border border-white/10 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-[#0B0D10] border border-white/10 flex items-center justify-center text-xs font-bold text-slate-200 shrink-0">
                          {peerName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-sm truncate ${
                              isUnread ? 'font-bold text-white' : 'font-semibold text-slate-200'
                            }`}
                          >
                            {peerName}
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                            {formatShortTime(thread.lastMessageAt)}
                          </span>
                        </div>
                        {thread.contextLabel && (
                          <div className="text-[11px] text-[#F97316] truncate">
                            {thread.contextLabel}
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={`text-xs truncate ${
                              isUnread ? 'text-slate-200 font-medium' : 'text-slate-400'
                            }`}
                          >
                            {thread.lastMessageText}
                          </p>
                          {isUnread && (
                            <span className="text-[10px] font-bold text-blue-400 shrink-0">
                              New
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Active Conversation Pane */}
          <section
            className={`lg:col-span-8 bg-[#131720] border border-white/10 rounded-2xl overflow-hidden flex flex-col ${
              activeThread ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {!activeThread ? (
              <div className="p-8 text-center text-sm text-slate-400 my-auto space-y-2">
                <MessageSquare className="w-7 h-7 text-slate-500 mx-auto" />
                <p>Select a conversation to read and reply.</p>
              </div>
            ) : (
              <>
                {/* Conversation Header */}
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectThread(null)}
                      aria-label="Back to conversations"
                      className="lg:hidden min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-white/5 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    {otherPhoto ? (
                      <MediaImage
                        src={otherPhoto}
                        alt={otherName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-xl object-cover border border-white/10 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-[#0B0D10] border border-white/10 flex items-center justify-center text-xs font-bold text-slate-200 shrink-0">
                        {otherName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(otherUid)}
                        className="text-sm font-semibold text-white hover:text-blue-400 truncate block cursor-pointer"
                      >
                        {otherName}
                      </button>
                      {activeThread.contextLabel && (
                        activeThread.contextType === 'guide' && activeThread.contextId && onOpenGuideById ? (
                          <button
                            type="button"
                            onClick={() => onOpenGuideById(activeThread.contextId)}
                            className="text-[11px] text-[#F97316] hover:underline truncate block cursor-pointer"
                          >
                            About: {activeThread.contextLabel}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 truncate block">
                            About: {activeThread.contextLabel}
                          </span>
                        )
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleBlock(otherUid, otherName)}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#0B0D10] hover:bg-white/5 border border-white/10 text-xs text-slate-300 hover:text-red-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{isBlocked ? 'Unblock' : 'Block'}</span>
                  </button>
                </div>

                {/* Safety Notice */}
                <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 flex items-center gap-2 text-[11px] text-amber-200/90">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    Safety reminder: never share passwords, bank details, or unverified off-site payment links.
                  </span>
                </div>

                {/* Messages List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[420px] min-h-[260px]">
                  {loadingMsgs ? (
                    <p className="text-xs text-slate-400 text-center py-8">Loading messages...</p>
                  ) : messages.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">No messages yet.</p>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.senderId === currentUser.uid;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[85%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                              isMine
                                ? 'bg-blue-600 text-white'
                                : 'bg-[#0B0D10] border border-white/10 text-slate-200'
                            }`}
                          >
                            {msg.body}
                          </div>
                          <div className="flex items-center gap-2 mt-1 px-1 text-[11px] text-slate-500 tabular-nums">
                            <span>{isMine ? 'You' : msg.senderName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatShortTime(msg.createdAt)}</span>
                            {!isMine && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReportTarget(msg);
                                  setReportReason(REPORT_REASONS[0]);
                                  setReportDetails('');
                                }}
                                aria-label="Report message"
                                className="inline-flex items-center gap-0.5 text-slate-500 hover:text-amber-300 cursor-pointer ml-1"
                              >
                                <Flag className="w-3 h-3" />
                                <span>Report</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                {error && (
                  <p className="px-4 py-2 text-xs text-red-300 bg-red-500/10 border-t border-red-500/20">
                    {error}
                  </p>
                )}

                {/* Request Action Gate or Reply Composer */}
                {isIncomingRequest ? (
                  <div className="p-4 border-t border-white/10 bg-[#0B0D10]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-slate-300">
                      <span className="font-semibold text-white">{otherName}</span> wants to message you. Accept to reply.
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRequestDecision('declined')}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-slate-200 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Decline
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRequestDecision('accepted')}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Accept Request
                      </button>
                    </div>
                  </div>
                ) : isOutgoingRequest ? (
                  <div className="p-4 border-t border-white/10 bg-[#0B0D10]/60 text-xs text-slate-400">
                    Message request sent. You can send follow-up replies once {otherName} accepts.
                  </div>
                ) : activeThread.status === 'declined' ? (
                  <div className="p-4 border-t border-white/10 bg-[#0B0D10]/60 text-xs text-slate-400">
                    This conversation was declined.
                  </div>
                ) : (
                  <form
                    onSubmit={handleSendReply}
                    className="p-3 sm:p-4 border-t border-white/10 flex items-end gap-2"
                  >
                    <textarea
                      rows={2}
                      maxLength={VALIDATION_LIMITS.dmBodyMax}
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          void handleSendReply(e);
                        }
                      }}
                      placeholder="Write a reply..."
                      className="flex-1 min-w-0 p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none"
                    />
                    <button
                      type="submit"
                      disabled={busy || !replyBody.trim()}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold whitespace-nowrap disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      <Send className="w-4 h-4" />
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </form>
                )}
              </>
            )}
          </section>
        </div>
      )}

      {/* Report DM Message Modal */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Report message"
          onClick={() => setReportTarget(null)}
        >
          <div
            className="w-full max-w-md bg-[#131720] border border-white/15 rounded-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white inline-flex items-center gap-2">
                <Flag className="w-4 h-4 text-[#F97316]" />
                Report Message
              </h2>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                aria-label="Close"
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-slate-300 line-clamp-2">
              {reportTarget.body}
            </div>
            <form onSubmit={handleSubmitReport} className="space-y-3">
              <div className="space-y-1.5">
                {REPORT_REASONS.map((r) => (
                  <label
                    key={r}
                    className={`flex items-center gap-2.5 min-h-[38px] px-3 rounded-xl border text-xs cursor-pointer ${
                      reportReason === r
                        ? 'bg-blue-600/15 border-blue-500/50 text-white'
                        : 'bg-[#0B0D10] border-white/10 text-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="dmReportReason"
                      checked={reportReason === r}
                      onChange={() => setReportReason(r)}
                      className="accent-blue-500"
                    />
                    <span>{r}</span>
                  </label>
                ))}
              </div>
              <textarea
                rows={2}
                maxLength={VALIDATION_LIMITS.reportDetailsMax}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Optional details for moderators..."
                className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="min-h-[40px] px-4 rounded-xl bg-[#1D2432] text-xs text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reportBusy}
                  className="min-h-[40px] px-4 rounded-xl bg-[#F97316] text-slate-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {reportBusy ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

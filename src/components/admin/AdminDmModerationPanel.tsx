import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Eye,
  Flag,
  Loader2,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import {
  type ContentReport,
  type DmMessage,
  type DmThread,
  type DmThreadStatus,
  type UserBlock,
  type UserPublicProfile,
} from '../../types/repair';

interface AdminDmModerationPanelProps {
  reports: ContentReport[];
  users: UserPublicProfile[];
  onResolveReport: (report: ContentReport, status: 'resolved' | 'dismissed') => Promise<void>;
  onOpenUserDossier: (uid: string) => void;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

function toIso(val: unknown): string {
  if (val && typeof (val as { toDate?: unknown }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return typeof val === 'string' ? val : new Date().toISOString();
}

export function AdminDmModerationPanel({
  reports,
  users,
  onResolveReport,
  onOpenUserDossier,
  onStatus,
  onError,
}: AdminDmModerationPanelProps) {
  const [loading, setLoading] = useState(true);
  const [threads, setThreads] = useState<DmThread[]>([]);
  const [blocks, setBlocks] = useState<UserBlock[]>([]);
  const [threadFilter, setThreadFilter] = useState<'all' | DmThreadStatus>('all');
  const [selectedThread, setSelectedThread] = useState<DmThread | null>(null);
  const [threadMessages, setThreadMessages] = useState<DmMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const userNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of users) map.set(u.uid, u.username);
    return map;
  }, [users]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [threadsSnap, blocksSnap] = await Promise.all([
        getDocs(query(collection(db, 'dm_threads'), orderBy('lastMessageAt', 'desc'), limit(60))),
        getDocs(query(collection(db, 'user_blocks'), limit(200))),
      ]);

      setThreads(
        threadsSnap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: String(data.id || d.id),
            participantIds: Array.isArray(data.participantIds) ? data.participantIds.map(String) : [],
            initiatorId: String(data.initiatorId || ''),
            recipientId: String(data.recipientId || ''),
            participantNames: (data.participantNames as Record<string, string>) || {},
            participantPhotos: (data.participantPhotos as Record<string, string>) || {},
            status:
              data.status === 'accepted' || data.status === 'declined' ? data.status : 'pending',
            contextType:
              data.contextType === 'guide' || data.contextType === 'help_question'
                ? data.contextType
                : 'profile',
            contextId: String(data.contextId || ''),
            contextLabel: String(data.contextLabel || ''),
            lastMessageText: String(data.lastMessageText || ''),
            lastMessageSenderId: String(data.lastMessageSenderId || ''),
            lastMessageAt: toIso(data.lastMessageAt),
            unreadBy: Array.isArray(data.unreadBy) ? data.unreadBy.map(String) : [],
            createdAt: toIso(data.createdAt),
            updatedAt: toIso(data.updatedAt),
          };
        }),
      );

      setBlocks(
        blocksSnap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: String(data.id || d.id),
            blockerId: String(data.blockerId || ''),
            blockedId: String(data.blockedId || ''),
            blockedName: String(data.blockedName || 'Member'),
            createdAt: toIso(data.createdAt),
          };
        }),
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to load DMs and blocks.');
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openThreadMessages = async (thread: DmThread) => {
    setSelectedThread(thread);
    setThreadMessages([]);
    setLoadingMessages(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'dm_threads', thread.id, 'messages'), orderBy('createdAt', 'asc'), limit(50)),
      );
      setThreadMessages(
        snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: String(data.id || d.id),
            threadId: String(data.threadId || thread.id),
            senderId: String(data.senderId || ''),
            senderName: String(data.senderName || 'Member'),
            body: String(data.body || ''),
            createdAt: toIso(data.createdAt),
          };
        }),
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not load thread messages.');
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleRemoveBlock = async (block: UserBlock) => {
    setBusyId(block.id);
    try {
      await deleteDoc(doc(db, 'user_blocks', block.id));
      setBlocks((prev) => prev.filter((b) => b.id !== block.id));
      onStatus(`Removed block record for ${block.blockedName}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to remove block.');
    } finally {
      setBusyId(null);
    }
  };

  const dmReports = useMemo(
    () => reports.filter((r) => r.targetType === 'dm_message'),
    [reports],
  );
  const openDmReports = dmReports.filter((r) => r.status === 'open');

  const blockSpikes = useMemo(() => {
    const counts = new Map<string, { uid: string; name: string; count: number; blockers: string[] }>();
    for (const b of blocks) {
      const entry = counts.get(b.blockedId) || {
        uid: b.blockedId,
        name: userNameMap.get(b.blockedId) || b.blockedName || 'Member',
        count: 0,
        blockers: [],
      };
      entry.count += 1;
      entry.blockers.push(userNameMap.get(b.blockerId) || b.blockerId.slice(0, 8));
      counts.set(b.blockedId, entry);
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count);
  }, [blocks, userNameMap]);

  const filteredThreads = useMemo(
    () =>
      threadFilter === 'all' ? threads : threads.filter((t) => t.status === threadFilter),
    [threads, threadFilter],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-orange-400" />
            Direct Messages &amp; Block Monitor
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Review flagged private messages, detect users receiving repeated blocks, and inspect active DM threads.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-2 min-h-[38px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Flagged DMs (Open)', value: openDmReports.length, warn: openDmReports.length > 0 },
          { label: 'Active Blocks', value: blocks.length, warn: false },
          {
            label: 'Repeat Block Targets',
            value: blockSpikes.filter((s) => s.count >= 2).length,
            warn: blockSpikes.some((s) => s.count >= 2),
          },
          { label: 'Recent Threads', value: threads.length, warn: false },
        ].map((stat) => (
          <div
            key={stat.label}
            className={`p-4 rounded-xl border ${
              stat.warn
                ? 'bg-amber-500/10 border-amber-500/35'
                : 'bg-[#131720] border-white/10'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-400">{stat.label}</div>
            <div className={`text-2xl font-bold mt-1 tabular-nums ${stat.warn ? 'text-amber-300' : 'text-white'}`}>
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {/* Flagged DM Reports */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Flag className="w-4 h-4 text-amber-400" />
            Flagged DM Messages ({openDmReports.length} open)
          </h3>
        </div>
        {dmReports.length === 0 ? (
          <div className="text-xs text-slate-400 flex items-center gap-2 py-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            No direct messages have been flagged.
          </div>
        ) : (
          <div className="space-y-2.5">
            {dmReports.map((report) => (
              <div
                key={report.id}
                className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-white">{report.reason}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                        report.status === 'open'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {report.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300 break-words">
                    {report.targetTitle || report.details || 'Reported DM message'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Reported by {report.reporterName} · {new Date(report.createdAt).toLocaleString()}
                  </div>
                </div>
                {report.status === 'open' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onResolveReport(report, 'resolved')}
                      className="min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => void onResolveReport(report, 'dismissed')}
                      className="min-h-[34px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-slate-200 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Block Spike Monitor */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-400" />
          Block Spike Monitor
        </h3>
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-slate-400 py-3">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading block records...
          </div>
        ) : blockSpikes.length === 0 ? (
          <p className="text-xs text-slate-400 py-1">No member blocks recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {blockSpikes.slice(0, 12).map((spike) => (
              <div
                key={spike.uid}
                className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                  spike.count >= 2
                    ? 'bg-rose-500/10 border-rose-500/35'
                    : 'bg-[#0B0D10] border-white/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    {spike.count >= 2 && <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                    <span className="font-semibold text-white truncate">{spike.name}</span>
                    <span className="text-slate-400 tabular-nums">
                      blocked by {spike.count} {spike.count === 1 ? 'member' : 'members'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    Blockers: {spike.blockers.join(', ')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenUserDossier(spike.uid)}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-blue-300 shrink-0 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Inspect User
                </button>
              </div>
            ))}

            <details className="pt-2">
              <summary className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer">
                View all {blocks.length} individual block records
              </summary>
              <div className="mt-2 space-y-1.5 max-h-60 overflow-y-auto pr-1">
                {blocks.map((b) => (
                  <div
                    key={b.id}
                    className="p-2.5 rounded-lg bg-[#0B0D10] border border-white/5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-slate-300 truncate">
                      <span className="font-medium text-white">{userNameMap.get(b.blockerId) || b.blockerId.slice(0, 8)}</span>
                      {' blocked '}
                      <span className="font-medium text-white">{userNameMap.get(b.blockedId) || b.blockedName}</span>
                    </span>
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => void handleRemoveBlock(b)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/5 hover:bg-rose-500/20 text-[11px] text-slate-300 hover:text-rose-200 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </details>
          </div>
        )}
      </div>

      {/* Recent DM Threads */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Ban className="w-4 h-4 text-blue-400 hidden" />
            Recent Message Threads ({filteredThreads.length})
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'pending', 'accepted', 'declined'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setThreadFilter(status)}
                className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-medium capitalize cursor-pointer ${
                  threadFilter === status
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#0B0D10] text-slate-300 border border-white/10'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-xs text-slate-400 py-3">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading threads...
          </div>
        ) : filteredThreads.length === 0 ? (
          <p className="text-xs text-slate-400 py-1">No message threads match this filter.</p>
        ) : (
          <div className="space-y-2">
            {filteredThreads.map((t) => {
              const names = t.participantIds
                .map((uid) => t.participantNames[uid] || userNameMap.get(uid) || uid.slice(0, 8))
                .join(' ↔ ');
              return (
                <div
                  key={t.id}
                  className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-white">{names}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] uppercase text-slate-300">
                        {t.status}
                      </span>
                      {t.contextLabel && (
                        <span className="text-[11px] text-blue-300 truncate max-w-[220px]">
                          {t.contextLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 truncate max-w-xl">
                      {t.lastMessageText || 'No message preview'}
                    </p>
                    <div className="text-[11px] text-slate-500">
                      Updated {new Date(t.lastMessageAt).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void openThreadMessages(t)}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white shrink-0 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Inspect
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Inline Thread Inspector Drawer */}
      {selectedThread && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#131720] border border-white/15 rounded-2xl w-full max-w-xl max-h-[82vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">
                  {selectedThread.participantIds
                    .map((uid) => selectedThread.participantNames[uid] || userNameMap.get(uid) || uid.slice(0, 8))
                    .join(' ↔ ')}
                </div>
                <div className="text-[11px] text-slate-400">
                  Thread status: {selectedThread.status}
                  {selectedThread.contextLabel ? ` · ${selectedThread.contextLabel}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedThread(null)}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                aria-label="Close message inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
              {loadingMessages ? (
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Loading messages...
                </div>
              ) : threadMessages.length === 0 ? (
                <p className="text-xs text-slate-400">No messages found in this thread.</p>
              ) : (
                threadMessages.map((m) => (
                  <div key={m.id} className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedThread(null);
                          onOpenUserDossier(m.senderId);
                        }}
                        className="font-semibold text-blue-300 hover:underline cursor-pointer"
                      >
                        {m.senderName}
                      </button>
                      <span className="text-slate-500">
                        {new Date(m.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 whitespace-pre-wrap break-words">{m.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

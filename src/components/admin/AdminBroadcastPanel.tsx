import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  Megaphone,
  Send,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import {
  type ModerationTemplate,
  type ModeratorRole,
  type UserPublicProfile,
  VALIDATION_LIMITS,
} from '../../types/repair';

type AudienceType = 'single' | 'moderators' | 'all';

interface AdminBroadcastPanelProps {
  users: UserPublicProfile[];
  moderators: Record<string, ModeratorRole>;
  templates?: ModerationTemplate[];
  onSendNotice: (payload: {
    recipientIds: string[];
    audienceLabel: string;
    type: 'admin_notice' | 'admin_warning';
    title: string;
    body: string;
  }) => Promise<number>;
}

export function AdminBroadcastPanel({
  users,
  moderators,
  templates = [],
  onSendNotice,
}: AdminBroadcastPanelProps) {
  const [audience, setAudience] = useState<AudienceType>('single');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [noticeType, setNoticeType] = useState<'admin_notice' | 'admin_warning'>('admin_notice');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const sortedUsers = useMemo(
    () => [...users].sort((a, b) => a.username.localeCompare(b.username)),
    [users],
  );

  const modIds = useMemo(() => Object.keys(moderators), [moderators]);

  const recipientIds = useMemo(() => {
    if (audience === 'single') {
      return selectedUserId ? [selectedUserId] : [];
    }
    if (audience === 'moderators') {
      return modIds;
    }
    return users.map((u) => u.uid);
  }, [audience, selectedUserId, modIds, users]);

  const selectedMemberName = useMemo(
    () => users.find((u) => u.uid === selectedUserId)?.username || 'member',
    [users, selectedUserId],
  );

  const audienceLabel =
    audience === 'single'
      ? `Member: ${selectedMemberName}`
      : audience === 'moderators'
        ? `All moderators (${modIds.length})`
        : `All members (${users.length})`;

  const canSubmit =
    !sending &&
    recipientIds.length > 0 &&
    title.trim().length >= 3 &&
    body.trim().length >= 3;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSending(true);
    setFeedback(null);
    try {
      const sent = await onSendNotice({
        recipientIds,
        audienceLabel,
        type: noticeType,
        title: title.trim(),
        body: body.trim(),
      });
      setFeedback({
        kind: 'ok',
        text: `Sent ${noticeType === 'admin_warning' ? 'warning' : 'notice'} to ${sent} ${
          sent === 1 ? 'account' : 'accounts'
        }.`,
      });
      setTitle('');
      setBody('');
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to send notification.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-orange-400" />
          Send Notifications & Warnings
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Deliver a direct warning or update straight to members&apos; notification bells.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-5 max-w-3xl"
      >
        {/* Audience */}
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
            Audience
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {([
              { key: 'single', label: 'Single Member', sub: 'Direct message or warning', Icon: User },
              {
                key: 'moderators',
                label: `All Moderators (${modIds.length})`,
                sub: 'Staff-only update',
                Icon: ShieldCheck,
              },
              {
                key: 'all',
                label: `All Users (${users.length})`,
                sub: 'Site-wide broadcast',
                Icon: Users,
              },
            ] as const).map(({ key, label, sub, Icon }) => {
              const active = audience === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setAudience(key);
                    setFeedback(null);
                  }}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-orange-500/15 border-orange-500/50 text-white'
                      : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Icon className={`w-4 h-4 ${active ? 'text-orange-400' : 'text-slate-400'}`} />
                    {label}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">{sub}</p>
                </button>
              );
            })}
          </div>
        </div>

        {audience === 'single' && (
          <div className="space-y-1.5">
            <label
              htmlFor="broadcast-recipient"
              className="block text-xs font-bold uppercase tracking-wider text-slate-400"
            >
              Recipient
            </label>
            <select
              id="broadcast-recipient"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500/50"
            >
              <option value="">Choose a member...</option>
              {sortedUsers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.username}
                  {moderators[u.uid] ? ' (Moderator)' : ''}
                  {u.isSuspended ? ' [Suspended]' : ''}
                  {u.isMuted ? ' [Muted]' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Message Type */}
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
            Message Type
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setNoticeType('admin_notice')}
              className={`p-3 rounded-lg border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                noticeType === 'admin_notice'
                  ? 'bg-sky-500/15 border-sky-500/50 text-sky-100'
                  : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:border-white/20'
              }`}
            >
              <Megaphone className="w-4 h-4 text-sky-400 shrink-0" />
              <div>
                <div className="text-xs font-bold">Notice / Update</div>
                <div className="text-[11px] text-slate-400">Announcements, policy notes, or staff updates</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setNoticeType('admin_warning')}
              className={`p-3 rounded-lg border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                noticeType === 'admin_warning'
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-100'
                  : 'bg-[#0B0D10] border-white/10 text-slate-300 hover:border-white/20'
              }`}
            >
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <div className="text-xs font-bold">Official Warning</div>
                <div className="text-[11px] text-slate-400">Rule violation notice or moderation caution</div>
              </div>
            </button>
          </div>
        </div>

        {/* One-Click Canned Templates */}
        {templates.length > 0 && (
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
              Quick-Fill Template
            </label>
            <div className="flex flex-wrap gap-2">
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setTitle(tpl.title.slice(0, VALIDATION_LIMITS.notificationTitleMax));
                    setBody(tpl.body.slice(0, VALIDATION_LIMITS.notificationBodyMax));
                    if (tpl.category === 'warning' || tpl.category === 'unsafe_removal') {
                      setNoticeType('admin_warning');
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0B0D10] hover:bg-orange-500/15 border border-white/10 hover:border-orange-500/40 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Title & Body */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="broadcast-title"
              className="block text-xs font-bold uppercase tracking-wider text-slate-400"
            >
              Title
            </label>
            <span className="text-[11px] text-slate-500">
              {title.length}/{VALIDATION_LIMITS.notificationTitleMax}
            </span>
          </div>
          <input
            id="broadcast-title"
            type="text"
            maxLength={VALIDATION_LIMITS.notificationTitleMax}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              noticeType === 'admin_warning'
                ? 'e.g. Reminder about safety & spam rules'
                : 'e.g. New torque specs added for B9 Audi A4'
            }
            className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="broadcast-body"
              className="block text-xs font-bold uppercase tracking-wider text-slate-400"
            >
              Message
            </label>
            <span className="text-[11px] text-slate-500">
              {body.length}/{VALIDATION_LIMITS.notificationBodyMax}
            </span>
          </div>
          <textarea
            id="broadcast-body"
            rows={4}
            maxLength={VALIDATION_LIMITS.notificationBodyMax}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write a clear, concise message..."
            className="w-full p-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50 resize-none"
          />
        </div>

        {feedback && (
          <div
            className={`px-3.5 py-2.5 rounded-lg text-xs font-semibold border ${
              feedback.kind === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                : 'bg-red-500/10 border-red-500/30 text-red-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
          <span className="text-xs text-slate-400">
            Will deliver to <strong className="text-white">{recipientIds.length}</strong>{' '}
            {recipientIds.length === 1 ? 'member' : 'members'}.
          </span>
          <button
            type="submit"
            disabled={!canSubmit}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors disabled:opacity-40 cursor-pointer ${
              noticeType === 'admin_warning'
                ? 'bg-amber-500 hover:bg-amber-400 text-black'
                : 'bg-orange-500 hover:bg-orange-400 text-white'
            }`}
          >
            {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Send {noticeType === 'admin_warning' ? 'Warning' : 'Notification'}
          </button>
        </div>
      </form>
    </div>
  );
}

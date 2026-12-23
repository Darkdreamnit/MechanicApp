import React, { useState } from 'react';
import { Lock, Send, ShieldAlert, X } from 'lucide-react';
import {
  canUserSendDmTo,
  startOrSendDmThread,
} from '../services/messagingService';
import {
  type DmContextType,
  type DmThread,
  type UserPublicProfile,
  VALIDATION_LIMITS,
} from '../types/repair';

export interface StartMessageTarget {
  recipient: UserPublicProfile;
  contextType: DmContextType;
  contextId?: string;
  contextLabel?: string;
}

interface StartMessageModalProps {
  target: StartMessageTarget;
  sender: UserPublicProfile;
  isStaff: boolean;
  onClose: () => void;
  onSent: (thread: DmThread) => void;
}

export function StartMessageModal({
  target,
  sender,
  isStaff,
  onClose,
  onSent,
}: StartMessageModalProps) {
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const perm = canUserSendDmTo(sender, target.recipient, isStaff);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const thread = await startOrSendDmThread({
        sender,
        recipient: target.recipient,
        body,
        contextType: target.contextType,
        contextId: target.contextId,
        contextLabel: target.contextLabel,
        isStaff,
      });
      onSent(thread);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Message ${target.recipient.username}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#131720] border border-white/15 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <h2 className="text-lg font-semibold text-white truncate">
              Message {target.recipient.username}
            </h2>
            {target.contextLabel ? (
              <p className="text-xs text-slate-400 truncate">
                About: {target.contextLabel}
              </p>
            ) : (
              <p className="text-xs text-slate-400">
                First-time messages arrive as a Message Request.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close message dialog"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!perm.allowed ? (
          <div className="p-4 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2 text-xs text-slate-300">
            <div className="flex items-center gap-2 font-semibold text-amber-300">
              <Lock className="w-4 h-4 shrink-0" />
              <span>Direct messages unavailable</span>
            </div>
            <p className="leading-relaxed text-slate-400">{perm.reason}</p>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 rounded-xl bg-[#1D2432] text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-200/90 leading-relaxed">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Keep your info safe: never share passwords, banking details, or unverified payment links in messages.
              </span>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Your message</span>
              <textarea
                rows={4}
                required
                maxLength={VALIDATION_LIMITS.dmBodyMax}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={
                  target.contextType === 'guide'
                    ? 'Ask a specific question about a step, torque spec, or part number...'
                    : `Hi ${target.recipient.username}, ...`
                }
                className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
              <span className="block text-right text-[11px] text-slate-500 tabular-nums">
                {body.length}/{VALIDATION_LIMITS.dmBodyMax}
              </span>
            </label>

            {error && (
              <p className="text-xs text-red-300">{error}</p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 rounded-xl bg-[#1D2432] text-slate-200 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !body.trim()}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{busy ? 'Sending...' : 'Send Request'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

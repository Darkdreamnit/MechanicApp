import React, { useState } from 'react';
import { CheckCircle2, Send, X } from 'lucide-react';
import { submitSupportTicket } from '../services/adminSuiteService';
import type { SupportTicketKind } from '../types/adminControls';

export function SupportContactModal({
  open,
  onClose,
  defaultEmail = '',
  defaultName = '',
}: {
  open: boolean;
  onClose: () => void;
  defaultEmail?: string;
  defaultName?: string;
}) {
  const [kind, setKind] = useState<SupportTicketKind>('general');
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await submitSupportTicket({ kind, name, email, subject, message });
      setDone(true);
      setSubject('');
      setMessage('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to send message right now.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#131720] border border-white/15 rounded-2xl p-6 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">Contact &amp; Support</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Report a bug, suggest a vehicle, ask a question, or inquire about sponsoring.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact dialog"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {done ? (
          <div className="py-8 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <div className="text-base font-semibold text-white">Message received!</div>
            <p className="text-xs text-slate-400">Your ticket has been saved privately for the WrenchItGuide team.</p>
            <button
              type="button"
              onClick={() => { setDone(false); onClose(); }}
              className="min-h-[40px] px-5 rounded-xl bg-[#F97316] hover:bg-orange-400 text-slate-950 text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as SupportTicketKind)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-xs text-white focus:outline-none focus:border-orange-500"
            >
              <option value="general">General Question</option>
              <option value="bug">Report a Bug</option>
              <option value="vehicle_suggestion">Suggest a Vehicle or Guide</option>
              <option value="sponsor">Sponsor / Partnership Inquiry</option>
            </select>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name *"
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email *"
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
              />
            </div>
            <input
              required
              minLength={2}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject *"
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
            />
            <textarea
              required
              minLength={5}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How can we help?"
              className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
            />
            {err && <p className="text-xs text-red-300">{err}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 rounded-xl bg-[#1D2432] text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 min-h-[40px] px-5 rounded-xl bg-[#F97316] hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {busy ? 'Sending...' : 'Send Message'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

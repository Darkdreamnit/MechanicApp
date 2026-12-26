import React, { useState } from 'react';
import { CheckCircle2, Mail, Wrench } from 'lucide-react';
import { subscribeToNewsletter } from '../services/platformService';
import type { MaintenanceModeConfig } from '../types/adminControls';

export function MaintenanceGateScreen({
  config,
  siteName,
  onAdminSignIn,
}: {
  config: MaintenanceModeConfig;
  siteName: string;
  onAdminSignIn?: () => void;
}) {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleSub(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await subscribeToNewsletter(email, 'maintenance_gate');
      setDone(true);
      setEmail('');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save email right now.');
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0D10] text-slate-100 flex flex-col items-center justify-center p-6">
      <div className="max-w-lg w-full bg-[#131720] border border-white/10 rounded-3xl p-8 text-center space-y-5 shadow-2xl">
        <div className="w-14 h-14 rounded-2xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center mx-auto">
          <Wrench className="w-7 h-7 text-orange-400" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-orange-400">
            {siteName}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">
            {config.headline || 'Scheduled Maintenance'}
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            {config.message || 'We are tuning up the site and will be back shortly.'}
          </p>
          {config.etaText && (
            <p className="text-xs font-semibold text-blue-300 pt-1">{config.etaText}</p>
          )}
        </div>

        {config.allowNewsletter && (
          done ? (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              You&apos;re on the notify list!
            </div>
          ) : (
            <form onSubmit={handleSub} className="flex flex-col sm:flex-row gap-2 pt-2">
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Notify me when we reopen"
                  className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#0B0D10] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
                />
              </div>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-[#F97316] hover:bg-orange-400 text-slate-950 text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                Notify Me
              </button>
            </form>
          )
        )}
        {err && <p className="text-xs text-red-300">{err}</p>}

        {onAdminSignIn && (
          <button
            type="button"
            onClick={onAdminSignIn}
            className="text-xs text-slate-500 hover:text-slate-300 underline cursor-pointer pt-2"
          >
            Admin sign in
          </button>
        )}
      </div>
    </div>
  );
}

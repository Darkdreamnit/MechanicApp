import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, FlaskConical, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { EscalationRule } from '../../types/repair';

interface AdminRuleTesterPanelProps {
  blockedTerms: string[];
  approvalKeywords: string[];
  blockedEmailDomains: string[];
  flagExternalLinks: boolean;
  escalationRules: EscalationRule[];
}

export function AdminRuleTesterPanel({
  blockedTerms,
  approvalKeywords,
  blockedEmailDomains,
  flagExternalLinks,
  escalationRules,
}: AdminRuleTesterPanelProps) {
  const [sampleText, setSampleText] = useState(
    'Replace coil pack on 2018 Audi A4. Check out my parts store at https://example-shop.com for discount codes!',
  );
  const [sampleEmail, setSampleEmail] = useState('new.driver@tempmail.com');
  const [simulatedReports, setSimulatedReports] = useState(3);
  const [simulatedWarnings, setSimulatedWarnings] = useState(2);

  const result = useMemo(() => {
    const textLower = sampleText.toLowerCase();
    const emailLower = sampleEmail.trim().toLowerCase();
    const domain = emailLower.includes('@') ? emailLower.split('@')[1] || '' : emailLower;

    const matchedBlockedTerms = blockedTerms.filter(
      (t) => t.trim() && textLower.includes(t.trim().toLowerCase()),
    );
    const matchedApprovalKeywords = approvalKeywords.filter(
      (t) => t.trim() && textLower.includes(t.trim().toLowerCase()),
    );
    const matchedDomain = blockedEmailDomains.find(
      (d) => d.trim() && (domain === d.trim().toLowerCase() || domain.endsWith(`.${d.trim().toLowerCase()}`)),
    );
    const hasExternalLink = /https?:\/\/|www\./i.test(sampleText);
    const externalLinkFlagged = flagExternalLinks && hasExternalLink;

    const triggeredEscalations = escalationRules.filter((rule) => {
      if (!rule.enabled) return false;
      if (rule.triggerType === 'guide_reports_threshold') {
        return simulatedReports >= rule.threshold;
      }
      if (rule.triggerType === 'user_warnings_30d') {
        return simulatedWarnings >= rule.threshold;
      }
      if (rule.triggerType === 'unsafe_report_flag') {
        return /unsafe|jack stand|brake fail|bypass|airbag/i.test(sampleText);
      }
      return false;
    });

    const isBlocked = matchedBlockedTerms.length > 0 || Boolean(matchedDomain);
    const isHeld = !isBlocked && (matchedApprovalKeywords.length > 0 || externalLinkFlagged);

    return {
      matchedBlockedTerms,
      matchedApprovalKeywords,
      matchedDomain: matchedDomain || null,
      hasExternalLink,
      externalLinkFlagged,
      triggeredEscalations,
      verdict: isBlocked ? 'blocked' : isHeld ? 'held' : 'allowed',
    };
  }, [
    sampleText,
    sampleEmail,
    simulatedReports,
    simulatedWarnings,
    blockedTerms,
    approvalKeywords,
    blockedEmailDomains,
    flagExternalLinks,
    escalationRules,
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
          <FlaskConical className="w-5 h-5 text-orange-400" />
          Filter &amp; Spam Rule Tester
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Test any sample post, email domain, or report count against your live safety filters without affecting real users.
        </p>
      </div>

      {/* Verdict Banner */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 flex items-start gap-3 ${
          result.verdict === 'blocked'
            ? 'bg-red-500/10 border-red-500/40 text-red-100'
            : result.verdict === 'held'
              ? 'bg-amber-500/10 border-amber-500/40 text-amber-100'
              : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-100'
        }`}
      >
        {result.verdict === 'blocked' ? (
          <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
        ) : result.verdict === 'held' ? (
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        )}
        <div className="space-y-1">
          <div className="text-sm font-bold">
            {result.verdict === 'blocked'
              ? 'Verdict: Blocked Automatically'
              : result.verdict === 'held'
                ? 'Verdict: Held for Staff Approval'
                : 'Verdict: Allowed to Publish Immediately'}
          </div>
          <p className="text-xs opacity-90">
            Active rules checked: {blockedTerms.length} blocked terms · {approvalKeywords.length}{' '}
            flagged keywords · {blockedEmailDomains.length} blocked domains ·{' '}
            {escalationRules.filter((r) => r.enabled).length} escalation rules.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Sandbox Inputs */}
        <div className="rounded-2xl bg-[#131720] border border-white/10 p-4 sm:p-5 space-y-4">
          <h3 className="text-sm font-bold text-white">Sample Content</h3>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-300">Post Title / Body / Comment</span>
            <textarea
              rows={5}
              value={sampleText}
              onChange={(e) => setSampleText(e.target.value)}
              placeholder="Paste sample guide text, comment, or URL..."
              className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-300">Test Signup Email / Domain</span>
            <input
              type="text"
              value={sampleEmail}
              onChange={(e) => setSampleEmail(e.target.value)}
              placeholder="user@example.com"
              className="w-full h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Simulated Reports</span>
              <input
                type="number"
                min={0}
                max={50}
                value={simulatedReports}
                onChange={(e) => setSimulatedReports(Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Warnings (30 Days)</span>
              <input
                type="number"
                min={0}
                max={20}
                value={simulatedWarnings}
                onChange={(e) => setSimulatedWarnings(Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white tabular-nums"
              />
            </label>
          </div>
        </div>

        {/* Rule Match Breakdown */}
        <div className="rounded-2xl bg-[#131720] border border-white/10 p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            Match Breakdown
          </h3>

          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1">
              <div className="font-semibold text-slate-200">Blocked Terms</div>
              {result.matchedBlockedTerms.length > 0 ? (
                <div className="text-red-300 font-medium">
                  Matched: {result.matchedBlockedTerms.join(', ')}
                </div>
              ) : (
                <div className="text-slate-500">No blocked terms triggered.</div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1">
              <div className="font-semibold text-slate-200">Flagged Keywords (Approval Queue)</div>
              {result.matchedApprovalKeywords.length > 0 ? (
                <div className="text-amber-300 font-medium">
                  Matched: {result.matchedApprovalKeywords.join(', ')}
                </div>
              ) : (
                <div className="text-slate-500">No flagged keywords matched.</div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1">
              <div className="font-semibold text-slate-200">External Links</div>
              <div
                className={
                  result.externalLinkFlagged ? 'text-amber-300 font-medium' : 'text-slate-500'
                }
              >
                {result.externalLinkFlagged
                  ? 'External URL detected and flagged (Auto-flag ON).'
                  : result.hasExternalLink
                    ? 'External URL detected (Auto-flag currently OFF).'
                    : 'No external links found.'}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1">
              <div className="font-semibold text-slate-200">Disposable / Blocked Email Domain</div>
              <div className={result.matchedDomain ? 'text-red-300 font-medium' : 'text-slate-500'}>
                {result.matchedDomain
                  ? `Blocked domain matched: ${result.matchedDomain}`
                  : 'Email domain is permitted.'}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1">
              <div className="font-semibold text-slate-200">Escalation Rules Triggered</div>
              {result.triggeredEscalations.length > 0 ? (
                <ul className="space-y-1 text-orange-300">
                  {result.triggeredEscalations.map((r) => (
                    <li key={r.id}>
                      • <strong>{r.name}</strong> ({r.actionType.replace(/_/g, ' ')})
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-slate-500">No escalation rules triggered for these values.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

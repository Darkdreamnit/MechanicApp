import React, { useState } from 'react';
import { jsPDF } from 'jspdf';

export const SEO_CARD = 'rounded-2xl bg-[#131720] border border-white/10 p-5';
export const SEO_SUBCARD = 'rounded-xl bg-[#0B0D10] border border-white/10 p-4';
export const SEO_INPUT =
  'w-full min-h-[38px] px-3 rounded-xl bg-[#0B0D10] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/60';
export const SEO_BTN_PRIMARY =
  'inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-[#F97316] hover:bg-orange-400 disabled:opacity-50 text-slate-950 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap';
export const SEO_BTN_SECONDARY =
  'inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border border-white/10';
export const SEO_BTN_GHOST =
  'inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-[#0B0D10] hover:bg-white/5 disabled:opacity-50 text-slate-300 hover:text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border border-white/10';

export function downloadCsvFile(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>): void {
  const esc = (cell: string | number | null | undefined) => {
    const str = cell === null || cell === undefined ? '' : String(cell);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportSeoReportPdf(input: {
  title: string;
  dateRangeLabel: string;
  generatedBy: string;
  summaryRows: Array<{ label: string; value: string }>;
  highlights: string[];
  actionItems: Array<{ severity: string; title: string; targetUrl: string; fix?: string }>;
}): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 48;
  const left = 44;
  const maxWidth = 507;

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 595, 92, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('WrenchItGuide — Website SEO Report', left, 40);
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text(`${input.title} | Range: ${input.dateRangeLabel}`, left, 60);
  doc.text(`Generated: ${new Date().toLocaleString()} | By: ${input.generatedBy || 'Admin'}`, left, 76);

  y = 118;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.text('Key Website SEO Metrics', left, y);
  y += 18;

  doc.setFontSize(10);
  for (const row of input.summaryRows) {
    if (y > 760) {
      doc.addPage();
      y = 48;
    }
    doc.setTextColor(71, 85, 105);
    doc.text(`${row.label}:`, left, y);
    doc.setTextColor(15, 23, 42);
    doc.text(row.value, left + 210, y);
    y += 16;
  }

  y += 12;
  if (input.highlights.length > 0) {
    if (y > 720) {
      doc.addPage();
      y = 48;
    }
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text('Executive Summary & Data Notes', left, y);
    y += 18;
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    for (const h of input.highlights) {
      const wrapped = doc.splitTextToSize(`• ${h}`, maxWidth) as string[];
      if (y + wrapped.length * 14 > 770) {
        doc.addPage();
        y = 48;
      }
      doc.text(wrapped, left, y);
      y += wrapped.length * 14 + 4;
    }
  }

  if (input.actionItems.length > 0) {
    y += 10;
    if (y > 720) {
      doc.addPage();
      y = 48;
    }
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text('Top Priority Action Items', left, y);
    y += 18;
    doc.setFontSize(9.5);
    for (const item of input.actionItems.slice(0, 35)) {
      const text = `[${item.severity.toUpperCase()}] ${item.title} (${item.targetUrl})${item.fix ? ` — ${item.fix}` : ''}`;
      const wrapped = doc.splitTextToSize(text, maxWidth) as string[];
      if (y + wrapped.length * 13 > 775) {
        doc.addPage();
        y = 48;
      }
      doc.setTextColor(30, 41, 59);
      doc.text(wrapped, left, y);
      y += wrapped.length * 13 + 5;
    }
  }

  doc.save(`wrenchitguide-seo-report-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function SeoScoreGauge({
  score,
  label = 'Overall SEO Health',
  subBars,
}: {
  score: number;
  label?: string;
  subBars?: Array<{ label: string; value: number; weight: string }>;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 48;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (clamped / 100) * circ;
  const strokeColor =
    clamped >= 80 ? '#10B981' : clamped >= 55 ? '#F59E0B' : '#EF4444';

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
        <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120" aria-label={`${label}: ${clamped}%`}>
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="10"
          />
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-3xl font-extrabold text-white tabular-nums">{clamped}</span>
          <span className="text-[10px] uppercase tracking-wider text-slate-400">/ 100</span>
        </div>
      </div>

      {subBars && subBars.length > 0 && (
        <div className="flex-1 w-full space-y-2.5">
          <div className="text-xs font-bold text-slate-200">{label} Breakdown</div>
          {subBars.map((b) => {
            const val = Math.max(0, Math.min(100, Math.round(b.value)));
            const colorClass =
              val >= 80 ? 'bg-emerald-500' : val >= 55 ? 'bg-amber-400' : 'bg-red-500';
            return (
              <div key={b.label} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300">
                    {b.label} <span className="text-slate-500">({b.weight})</span>
                  </span>
                  <span className="font-bold text-white tabular-nums">{val}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#0B0D10] overflow-hidden border border-white/5">
                  <div className={`h-full rounded-full ${colorClass}`} style={{ width: `${val}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export interface TrendSeries {
  name: string;
  color: string;
  points: Array<{ label: string; value: number }>;
}

export function SeoTrendChart({
  title,
  subtitle,
  series,
  height = 190,
  emptyText = 'Run audits or connect Google Search Console to view historical trend lines.',
}: {
  title: string;
  subtitle?: string;
  series: TrendSeries[];
  height?: number;
  emptyText?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const activeSeries = series.filter((s) => s.points.length > 0);
  const maxPoints = activeSeries.reduce((m, s) => Math.max(m, s.points.length), 0);

  if (activeSeries.length === 0 || maxPoints === 0) {
    return (
      <div className={SEO_CARD}>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-bold text-white">{title}</h3>
            {subtitle && <p className="text-[11px] text-slate-400">{subtitle}</p>}
          </div>
        </div>
        <div className="h-36 rounded-xl bg-[#0B0D10] border border-white/10 flex items-center justify-center px-4 text-center text-xs text-slate-400">
          {emptyText}
        </div>
      </div>
    );
  }

  const labels = activeSeries[0].points.map((p) => p.label);
  const allValues = activeSeries.flatMap((s) => s.points.map((p) => p.value));
  const rawMax = Math.max(...allValues, 1);
  const rawMin = Math.min(...allValues, 0);
  const span = Math.max(1, rawMax - rawMin);

  const w = 600;
  const h = height;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const getX = (idx: number, len: number) =>
    len <= 1 ? padL + plotW / 2 : padL + (idx / (len - 1)) * plotW;
  const getY = (val: number) => padT + plotH - ((val - rawMin) / span) * plotH;

  return (
    <div className={SEO_CARD}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-bold text-white">{title}</h3>
          {subtitle && <p className="text-[11px] text-slate-400">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          {activeSeries.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto min-w-[360px]">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const yPos = padT + t * plotH;
            const labelVal = Math.round(rawMax - t * span);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={yPos}
                  x2={w - padR}
                  y2={yPos}
                  stroke="rgba(255,255,255,0.07)"
                  strokeDasharray="3 3"
                />
                <text x={padL - 6} y={yPos + 3} textAnchor="end" fill="#64748b" fontSize="10">
                  {labelVal}
                </text>
              </g>
            );
          })}

          {activeSeries.map((s) => {
            const pts = s.points.map((p, idx) => `${getX(idx, s.points.length)},${getY(p.value)}`).join(' ');
            return (
              <g key={s.name}>
                <polyline
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={pts}
                />
                {s.points.map((p, idx) => (
                  <circle
                    key={`${s.name}_${idx}`}
                    cx={getX(idx, s.points.length)}
                    cy={getY(p.value)}
                    r={hoverIdx === idx ? 4.5 : 3}
                    fill={s.color}
                    onMouseEnter={() => setHoverIdx(idx)}
                    onMouseLeave={() => setHoverIdx(null)}
                    className="cursor-pointer"
                  />
                ))}
              </g>
            );
          })}

          {labels.map((lbl, idx) => {
            const step = Math.max(1, Math.ceil(labels.length / 7));
            if (idx % step !== 0 && idx !== labels.length - 1) return null;
            return (
              <text
                key={`${lbl}_${idx}`}
                x={getX(idx, labels.length)}
                y={h - 6}
                textAnchor="middle"
                fill="#64748b"
                fontSize="10"
              >
                {lbl}
              </text>
            );
          })}
        </svg>
      </div>

      {hoverIdx !== null && labels[hoverIdx] && (
        <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center gap-4 text-[11px] text-slate-300">
          <span className="font-bold text-white">{labels[hoverIdx]}:</span>
          {activeSeries.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
              {s.name}:{' '}
              <strong className="text-white tabular-nums">
                {s.points[hoverIdx]?.value ?? '—'}
              </strong>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

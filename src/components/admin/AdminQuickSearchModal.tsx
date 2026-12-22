import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Car,
  Flag,
  HelpCircle,
  Search,
  User,
  Wrench,
  X,
} from 'lucide-react';
import type {
  ContentReport,
  HelpQuestion,
  Problem,
  RepairGuide,
  UserPrivateInfo,
  UserPublicProfile,
  Vehicle,
} from '../../types/repair';

export interface QuickSearchNavItem {
  id: string;
  label: string;
  group: string;
}

export interface QuickSearchResult {
  key: string;
  kind: 'tab' | 'user' | 'guide' | 'vehicle' | 'problem' | 'help' | 'report';
  title: string;
  subtitle: string;
  badge: string;
  onSelect: () => void;
}

interface AdminQuickSearchModalProps {
  open: boolean;
  onClose: () => void;
  navItems: QuickSearchNavItem[];
  users: UserPublicProfile[];
  privateUsers: Record<string, UserPrivateInfo>;
  guides: RepairGuide[];
  vehicles: Vehicle[];
  problems: Problem[];
  helpQuestions: HelpQuestion[];
  reports: ContentReport[];
  onSelectTab: (tabId: string) => void;
  onSelectUser: (user: UserPublicProfile) => void;
  onSelectGuide: (guide: RepairGuide) => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
  onSelectProblem: (problem: Problem) => void;
  onSelectHelp: () => void;
  onSelectReports: () => void;
}

export function AdminQuickSearchModal({
  open,
  onClose,
  navItems,
  users,
  privateUsers,
  guides,
  vehicles,
  problems,
  helpQuestions,
  reports,
  onSelectTab,
  onSelectUser,
  onSelectGuide,
  onSelectVehicle,
  onSelectProblem,
  onSelectHelp,
  onSelectReports,
}: AdminQuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo<QuickSearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const out: QuickSearchResult[] = [];

    // 1. Admin tabs
    for (const tab of navItems) {
      if (!q || tab.label.toLowerCase().includes(q) || tab.group.toLowerCase().includes(q)) {
        out.push({
          key: `tab-${tab.id}`,
          kind: 'tab',
          title: tab.label,
          subtitle: `${tab.group} section`,
          badge: 'Tab',
          onSelect: () => {
            onSelectTab(tab.id);
            onClose();
          },
        });
      }
    }

    if (!q) {
      return out.slice(0, 12);
    }

    // 2. Users (username or private email)
    let uCount = 0;
    for (const u of users) {
      if (uCount >= 5) break;
      const email = privateUsers[u.uid]?.email || '';
      if (
        u.username.toLowerCase().includes(q) ||
        email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      ) {
        uCount += 1;
        out.push({
          key: `user-${u.uid}`,
          kind: 'user',
          title: u.username,
          subtitle: `${email || 'No email'} · Rep ${u.reputationScore} · ${u.guidesCount} guides`,
          badge: 'User',
          onSelect: () => {
            onSelectUser(u);
            onClose();
          },
        });
      }
    }

    // 3. Repair Guides
    let gCount = 0;
    for (const g of guides) {
      if (gCount >= 6) break;
      if (
        g.title.toLowerCase().includes(q) ||
        g.vehicleLabel.toLowerCase().includes(q) ||
        g.authorName.toLowerCase().includes(q) ||
        g.problemTitle.toLowerCase().includes(q)
      ) {
        gCount += 1;
        out.push({
          key: `guide-${g.id}`,
          kind: 'guide',
          title: g.title,
          subtitle: `${g.vehicleLabel} · by ${g.authorName}`,
          badge: 'Guide',
          onSelect: () => {
            onSelectGuide(g);
            onClose();
          },
        });
      }
    }

    // 4. Problems & OBD2 codes
    let pCount = 0;
    for (const p of problems) {
      if (pCount >= 6) break;
      const dtcStr = (p.dtcCodes || []).join(' ').toLowerCase();
      if (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        dtcStr.includes(q)
      ) {
        pCount += 1;
        out.push({
          key: `problem-${p.id}`,
          kind: 'problem',
          title: p.title,
          subtitle: `${p.category}${p.dtcCodes.length > 0 ? ` · ${p.dtcCodes.join(', ')}` : ''} · ${p.fixCount} fixes`,
          badge: p.dtcCodes.length > 0 && dtcStr.includes(q) ? 'OBD' : 'Problem',
          onSelect: () => {
            onSelectProblem(p);
            onClose();
          },
        });
      }
    }

    // 5. Vehicles
    let vCount = 0;
    for (const v of vehicles) {
      if (vCount >= 5) break;
      const label = `${v.year} ${v.make} ${v.model} ${v.engine || ''} ${v.trim || ''}`.trim();
      if (label.toLowerCase().includes(q)) {
        vCount += 1;
        out.push({
          key: `veh-${v.id}`,
          kind: 'vehicle',
          title: `${v.year} ${v.make} ${v.model}`,
          subtitle: `${v.engine || v.bodyStyle} · ${v.problemCount} problems · ${v.guideCount} guides`,
          badge: 'Vehicle',
          onSelect: () => {
            onSelectVehicle(v);
            onClose();
          },
        });
      }
    }

    // 6. Needs Help Q&A
    let hCount = 0;
    for (const hq of helpQuestions) {
      if (hCount >= 4) break;
      const dtcStr = (hq.dtcCode || '').toLowerCase();
      if (
        hq.title.toLowerCase().includes(q) ||
        hq.authorName.toLowerCase().includes(q) ||
        dtcStr.includes(q)
      ) {
        hCount += 1;
        out.push({
          key: `help-${hq.id}`,
          kind: 'help',
          title: hq.title,
          subtitle: `${hq.vehicleLabel} · ${hq.answerCount} answers · ${hq.status}`,
          badge: 'Q&A',
          onSelect: () => {
            onSelectHelp();
            onClose();
          },
        });
      }
    }

    // 7. Reports
    let rCount = 0;
    for (const r of reports) {
      if (rCount >= 4) break;
      if (
        r.reason.toLowerCase().includes(q) ||
        r.targetTitle.toLowerCase().includes(q) ||
        r.reporterName.toLowerCase().includes(q) ||
        r.details.toLowerCase().includes(q)
      ) {
        rCount += 1;
        out.push({
          key: `rep-${r.id}`,
          kind: 'report',
          title: r.targetTitle || r.reason,
          subtitle: `${r.reason} · by ${r.reporterName} · ${r.status}`,
          badge: 'Report',
          onSelect: () => {
            onSelectReports();
            onClose();
          },
        });
      }
    }

    return out.slice(0, 24);
  }, [
    query,
    navItems,
    users,
    privateUsers,
    guides,
    vehicles,
    problems,
    helpQuestions,
    reports,
    onSelectTab,
    onSelectUser,
    onSelectGuide,
    onSelectVehicle,
    onSelectProblem,
    onSelectHelp,
    onSelectReports,
    onClose,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const renderIcon = (kind: QuickSearchResult['kind']) => {
    switch (kind) {
      case 'user':
        return <User className="w-4 h-4 text-sky-400 shrink-0" />;
      case 'guide':
        return <BookOpen className="w-4 h-4 text-orange-400 shrink-0" />;
      case 'vehicle':
        return <Car className="w-4 h-4 text-emerald-400 shrink-0" />;
      case 'problem':
        return <Wrench className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'help':
        return <HelpCircle className="w-4 h-4 text-purple-400 shrink-0" />;
      case 'report':
        return <Flag className="w-4 h-4 text-red-400 shrink-0" />;
      default:
        return <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((idx) => (results.length > 0 ? (idx + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((idx) =>
        results.length > 0 ? (idx - 1 + results.length) % results.length : 0,
      );
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      results[activeIndex].onSelect();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center pt-[10vh] px-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Admin Quick Search"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-2xl rounded-2xl bg-[#131720] border border-white/15 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
          <Search className="w-4 h-4 text-orange-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to tab, or search users, guides, vehicles, OBD codes (e.g. P0299), reports..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
            aria-label="Close quick search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto divide-y divide-white/5">
          {results.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No matches found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.key}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.onSelect}
                  className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                    active ? 'bg-blue-600/20' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  {renderIcon(item.kind)}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white truncate">{item.title}</div>
                    <div className="text-[11px] text-slate-400 truncate">{item.subtitle}</div>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#0B0D10] border border-white/10 text-slate-300 shrink-0">
                    {item.badge}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 bg-[#0B0D10] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
          <span>Use ↑↓ arrows to navigate, Enter to jump, Esc to close</span>
          <span>Ctrl+K / ⌘K anywhere in Admin</span>
        </div>
      </div>
    </div>
  );
}

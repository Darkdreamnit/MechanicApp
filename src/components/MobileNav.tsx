import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Car,
  Cpu,
  HelpCircle,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Shield,
  ShieldCheck,
  Sun,
  Trophy,
  User,
  X,
} from 'lucide-react';
import type { ActiveTab } from './Header';

interface MobileNavProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  isSignedIn?: boolean;
  unreadMessageCount?: number;
  isAdmin: boolean;
  isModerator: boolean;
  showLeaderboard?: boolean;
  themeMode?: 'dark' | 'light';
  onToggleTheme?: () => void;
}

export function MobileNav({
  activeTab,
  onNavigate,
  isSignedIn = false,
  unreadMessageCount = 0,
  isAdmin,
  isModerator,
  showLeaderboard = true,
  themeMode = 'dark',
  onToggleTheme,
}: MobileNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    setMoreOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (!moreOpen) return;
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setMoreOpen(false);
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [moreOpen]);

  const primaryItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'lookup', label: 'Lookup', icon: Search },
    { id: 'guides', label: 'Guides', icon: BookOpen },
    { id: 'needs-help', label: 'Help', icon: HelpCircle },
    { id: 'garage', label: 'Garage', icon: Car },
  ];

  const moreItems: Array<{
    id: ActiveTab;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    ...(isSignedIn
      ? [
          {
            id: 'messages' as ActiveTab,
            label: unreadMessageCount > 0 ? `Messages (${unreadMessageCount})` : 'Messages',
            description: 'Direct chats & message requests',
            icon: MessageSquare,
          },
        ]
      : []),
    {
      id: 'obd-codes',
      label: 'OBD2 Codes',
      description: 'Check-engine fault lookup',
      icon: Cpu,
    },
    ...(showLeaderboard
      ? [
          {
            id: 'leaderboard' as ActiveTab,
            label: 'Top Wrench',
            description: 'Monthly community leaders',
            icon: Trophy,
          },
        ]
      : []),
    {
      id: 'profile',
      label: 'Profile',
      description: 'Badges, bio & your guides',
      icon: User,
    },
  ];

  if (isAdmin) {
    moreItems.push({
      id: 'admin',
      label: 'Admin Console',
      description: 'Site controls & moderation',
      icon: Shield,
    });
  } else if (isModerator) {
    moreItems.push({
      id: 'moderate',
      label: 'Moderator Tools',
      description: 'Review reports & flagged posts',
      icon: ShieldCheck,
    });
  }

  const isMoreActive = moreItems.some((item) => item.id === activeTab);

  return (
    <>
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-40 print:hidden" role="dialog" aria-modal="true" aria-label="More navigation menu">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-black/65 backdrop-blur-xs"
          />
          <div className="absolute left-3 right-3 bottom-[70px] rounded-2xl bg-[#131720] border border-white/15 shadow-2xl p-3 space-y-2 pb-safe">
            <div className="flex items-center justify-between px-2 py-1 border-b border-white/10">
              <span className="text-xs font-semibold text-slate-300">More Tools</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1">
              {moreItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onNavigate(item.id);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-colors ${
                      active
                        ? 'bg-orange-500/15 text-white'
                        : 'text-slate-200 hover:bg-white/[0.06]'
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 shrink-0 ${
                        active ? 'text-[#F97316]' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold leading-tight">{item.label}</div>
                      <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                        {item.description}
                      </div>
                    </div>
                  </button>
                );
              })}

              {onToggleTheme && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleTheme();
                    setMoreOpen(false);
                  }}
                  className="mt-1 pt-2 border-t border-white/10 w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left text-slate-200 hover:bg-white/[0.06] transition-colors"
                >
                  {themeMode === 'dark' ? (
                    <Sun className="w-5 h-5 shrink-0 text-amber-400" />
                  ) : (
                    <Moon className="w-5 h-5 shrink-0 text-slate-500" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold leading-tight">
                      {themeMode === 'dark' ? 'Garage Daylight Mode' : 'Dark Bay Mode'}
                    </div>
                    <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                      {themeMode === 'dark'
                        ? 'High-contrast light theme for outdoors'
                        : 'Switch back to dark workshop theme'}
                    </div>
                  </div>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0D10]/95 backdrop-blur-md border-t border-white/10 pb-safe print:hidden"
        aria-label="Mobile bottom navigation"
      >
        <div className="grid grid-cols-5 h-[58px] items-center overflow-hidden">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !moreOpen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onNavigate(item.id);
                }}
                className={`min-h-[48px] min-w-0 px-1 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[#F97316]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="max-w-full truncate text-[11px] font-medium tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
            className={`relative min-h-[48px] min-w-0 px-1 flex flex-col items-center justify-center gap-0.5 transition-colors ${
              isMoreActive || moreOpen ? 'text-[#F97316]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span className="relative">
              <Menu className="w-5 h-5 shrink-0" />
              {unreadMessageCount > 0 && (
                <span
                  aria-label={`${unreadMessageCount} unread messages`}
                  className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-blue-500"
                />
              )}
            </span>
            <span className="max-w-full truncate text-[11px] font-medium tracking-tight">
              More
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}

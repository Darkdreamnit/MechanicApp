import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  CalendarClock,
  Camera,
  Car,
  Cpu,
  GraduationCap,
  HelpCircle,
  Home,
  Menu,
  MessageSquare,
  Moon,
  Shield,
  ShieldCheck,
  Sun,
  Trophy,
  User,
  Wrench,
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
    { id: 'lookup', label: 'Home', icon: Home },
    { id: 'guides', label: 'Guides', icon: BookOpen },
    { id: 'diagnostics', label: 'Diagnose', icon: Activity },
    { id: 'garage', label: 'Garage', icon: Car },
  ];

  const moreItems: Array<{
    id: ActiveTab;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'maintenance',
      label: 'Maintenance Center',
      description: 'Track oil, brakes, fluids & reminders',
      icon: CalendarClock,
    },
    {
      id: 'obd-codes',
      label: 'OBD-II Codes',
      description: 'Check-engine fault lookup',
      icon: Cpu,
    },
    {
      id: 'photo-assistant',
      label: 'AI Photo Assistant',
      description: 'Identify parts from a photo',
      icon: Camera,
    },
    {
      id: 'tips',
      label: 'Automotive Tips',
      description: 'Learning center & beginner guides',
      icon: GraduationCap,
    },
    {
      id: 'parts-tools',
      label: 'Parts & Tools',
      description: 'Scanners, tools & safety gear',
      icon: Wrench,
    },
    {
      id: 'needs-help',
      label: 'Community Q&A',
      description: 'Ask & answer repair questions',
      icon: HelpCircle,
    },
    ...(isSignedIn
      ? [
          {
            id: 'messages' as ActiveTab,
            label: unreadMessageCount > 0 ? `Messages (${unreadMessageCount})` : 'Messages',
            description: 'Direct chats & requests',
            icon: MessageSquare,
          },
        ]
      : []),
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
      label: 'My Account',
      description: 'Dashboard, collections & preferences',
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
        <div
          className="lg:hidden fixed inset-0 z-40 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="More navigation menu"
        >
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-black/65 backdrop-blur-xs"
          />
          <div className="absolute left-3 right-3 bottom-[68px] max-h-[75vh] overflow-y-auto rounded-2xl bg-[#131720] border border-white/15 shadow-2xl p-3 space-y-2 pb-safe">
            <div className="flex items-center justify-between px-2 py-1 border-b border-white/10">
              <span className="text-xs font-semibold text-slate-300">Explore WrenchItGuide</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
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
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-orange-500/15 text-white'
                        : 'text-slate-200 hover:bg-white/[0.06]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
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
                  className="mt-1 pt-2 border-t border-white/10 w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-slate-200 hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  {themeMode === 'dark' ? (
                    <Sun className="w-4 h-4 shrink-0 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 shrink-0 text-slate-500" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold leading-tight">
                      {themeMode === 'dark' ? 'Daylight Light Mode' : 'Dark Charcoal Mode'}
                    </div>
                    <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                      Switch appearance theme
                    </div>
                  </div>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0D10]/95 backdrop-blur-md border-t border-white/10 pb-safe print:hidden"
        aria-label="Mobile bottom navigation"
      >
        <div className="grid grid-cols-5 h-[56px] items-center overflow-hidden">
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
                className={`min-h-[48px] min-w-0 px-1 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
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
            className={`relative min-h-[48px] min-w-0 px-1 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              isMoreActive || moreOpen ? 'text-[#F97316]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Menu className="w-5 h-5 shrink-0" />
            <span className="max-w-full truncate text-[11px] font-medium tracking-tight">
              More
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Cpu,
  MessageSquare,
  Moon,
  Shield,
  ShieldCheck,
  Sun,
  Trophy,
  User,
  Wrench,
} from 'lucide-react';
import { type AppNotification } from '../types/repair';
import { NotificationsBell } from './NotificationsBell';
import { PWAInstallButton } from './PWAInstallButton';

export type ActiveTab =
  | 'lookup'
  | 'obd-codes'
  | 'guides'
  | 'needs-help'
  | 'messages'
  | 'leaderboard'
  | 'garage'
  | 'profile'
  | 'moderate'
  | 'admin';

interface HeaderProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  onPrimaryAction: () => void;
  isSignedIn: boolean;
  isAdmin: boolean;
  isModerator: boolean;
  notifications: AppNotification[];
  unreadNotificationCount: number;
  unreadMessageCount?: number;
  followedVehicleCount: number;
  onNotificationClick: (notification: AppNotification) => void;
  onMarkAllNotificationsRead: () => void;
  onDeleteNotification: (notificationId: string) => void;
  onManageFollowed: () => void;
  showLeaderboard?: boolean;
  themeMode?: 'dark' | 'light';
  onToggleTheme?: () => void;
}

export function Header({
  activeTab,
  onNavigate,
  onPrimaryAction,
  isSignedIn,
  isAdmin,
  isModerator,
  notifications,
  unreadNotificationCount,
  unreadMessageCount = 0,
  followedVehicleCount,
  onNotificationClick,
  onMarkAllNotificationsRead,
  onDeleteNotification,
  onManageFollowed,
  showLeaderboard = true,
  themeMode = 'dark',
  onToggleTheme,
}: HeaderProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!moreOpen) return;
    function handleOutside(e: MouseEvent) {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setMoreOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [moreOpen]);

  const primaryItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'lookup', label: 'Lookup' },
    { id: 'guides', label: 'Guides' },
    { id: 'needs-help', label: 'Needs Help' },
    { id: 'garage', label: 'My Garage' },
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
      description: 'Decode check-engine fault codes',
      icon: Cpu,
    },
    ...(showLeaderboard
      ? [
          {
            id: 'leaderboard' as ActiveTab,
            label: 'Top Wrench',
            description: 'Monthly community leaderboard',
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
    <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-[#0B0D10]/95 backdrop-blur-md border-b border-white/10 print:hidden">
      <div className="max-w-7xl mx-auto h-full px-3 sm:px-4 md:px-6 flex items-center justify-between gap-2 sm:gap-4 md:gap-8">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('lookup')}
          className="text-base sm:text-lg md:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md px-1"
        >
          Wrench<span className="text-red-500">It</span>Guide
        </button>

        {/* Zone 2: 4 clean primary links + More dropdown */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
          {primaryItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onNavigate(item.id);
                }}
                className={`min-h-[44px] px-1 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-white border-[#F97316]'
                    : 'text-slate-400 border-transparent hover:text-white hover:border-white/30'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <div ref={moreRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((v) => !v)}
              className={`min-h-[44px] px-1 inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                isMoreActive || moreOpen
                  ? 'text-white border-[#F97316]'
                  : 'text-slate-400 border-transparent hover:text-white hover:border-white/30'
              }`}
            >
              <span>More</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  moreOpen ? 'rotate-180 text-[#F97316]' : 'text-slate-500'
                }`}
              />
            </button>

            {moreOpen && (
              <div
                role="menu"
                aria-label="More navigation"
                className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-[#131720] border border-white/15 shadow-2xl p-1.5 z-40"
              >
                {moreItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreOpen(false);
                        onNavigate(item.id);
                      }}
                      className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-orange-500/15 text-white'
                          : 'text-slate-200 hover:bg-white/[0.06]'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          active ? 'text-[#F97316]' : 'text-slate-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium leading-tight">{item.label}</div>
                        <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                          {item.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Zone 3: Theme Switcher + Install App + Notifications Bell + Primary Action CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              title={themeMode === 'dark' ? 'Switch to Garage Daylight (Light)' : 'Switch to Dark Bay (Dark)'}
              aria-label={themeMode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center justify-center w-9 h-9 md:w-10 md:h-10 rounded-xl bg-[#131720] hover:bg-[#1D2432] border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              {themeMode === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>
          )}
          <PWAInstallButton variant="header" />
          {isSignedIn && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('messages')}
                aria-label={
                  unreadMessageCount > 0
                    ? `Messages (${unreadMessageCount} unread)`
                    : 'Messages'
                }
                title="Direct Messages"
                className={`relative hidden sm:inline-flex items-center justify-center min-h-[40px] min-w-[40px] md:min-h-[44px] md:min-w-[44px] rounded-xl border transition-colors cursor-pointer ${
                  activeTab === 'messages'
                    ? 'bg-[#1D2432] border-blue-500/50 text-white'
                    : 'bg-[#131720] hover:bg-[#1D2432] border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                <MessageSquare className="w-4 h-4 md:w-[18px] md:h-[18px]" />
                {unreadMessageCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm">
                    {unreadMessageCount > 9 ? '9+' : unreadMessageCount}
                  </span>
                )}
              </button>
              <NotificationsBell
                notifications={notifications}
                unreadCount={unreadNotificationCount}
                followedVehicleCount={followedVehicleCount}
                onNotificationClick={onNotificationClick}
                onMarkAllRead={onMarkAllNotificationsRead}
                onDeleteNotification={onDeleteNotification}
                onManageFollowed={onManageFollowed}
              />
            </>
          )}
          <button
            type="button"
            onClick={onPrimaryAction}
            className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[40px] md:min-h-[44px] px-2.5 sm:px-3.5 md:px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 font-semibold text-xs md:text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>{isSignedIn ? 'Post a Fix' : 'Sign In'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

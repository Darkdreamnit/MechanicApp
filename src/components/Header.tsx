import React from 'react';
import { Wrench } from 'lucide-react';
import { type AppNotification } from '../types/repair';
import { NotificationsBell } from './NotificationsBell';
import { PWAInstallButton } from './PWAInstallButton';

export type ActiveTab =
  | 'lookup'
  | 'obd-codes'
  | 'guides'
  | 'needs-help'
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
  followedVehicleCount: number;
  onNotificationClick: (notification: AppNotification) => void;
  onMarkAllNotificationsRead: () => void;
  onDeleteNotification: (notificationId: string) => void;
  onManageFollowed: () => void;
  showLeaderboard?: boolean;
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
  followedVehicleCount,
  onNotificationClick,
  onMarkAllNotificationsRead,
  onDeleteNotification,
  onManageFollowed,
  showLeaderboard = true,
}: HeaderProps) {
  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'lookup', label: 'Lookup' },
    { id: 'obd-codes', label: 'OBD2 Codes' },
    { id: 'guides', label: 'Guides' },
    { id: 'needs-help', label: 'Needs Help' },
    ...(showLeaderboard ? [{ id: 'leaderboard' as ActiveTab, label: 'Top Wrench' }] : []),
    { id: 'garage', label: 'My Garage' },
    { id: 'profile', label: 'Profile' },
  ];

  if (isAdmin) {
    navItems.push({ id: 'admin', label: 'Admin' });
  } else if (isModerator) {
    navItems.push({ id: 'moderate', label: 'Moderate' });
  }

  return (
    <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-[#0B0D10]/95 backdrop-blur-md border-b border-white/10 print:hidden">
      <div className="max-w-7xl mx-auto h-full px-3 sm:px-4 md:px-6 flex items-center justify-between gap-2 sm:gap-4 md:gap-8">
        {/* Zone 1: Brand wordmark (single text element) */}
        <button
          type="button"
          onClick={() => onNavigate('lookup')}
          className="text-base sm:text-lg md:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md px-1"
        >
          Wrench<span className="text-red-500">It</span>Guide
        </button>

        {/* Zone 2: 4-5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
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
        </nav>

        {/* Zone 3: Install App + Notifications Bell (when signed in) + Primary Action CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallButton variant="header" />
          {isSignedIn && (
            <NotificationsBell
              notifications={notifications}
              unreadCount={unreadNotificationCount}
              followedVehicleCount={followedVehicleCount}
              onNotificationClick={onNotificationClick}
              onMarkAllRead={onMarkAllNotificationsRead}
              onDeleteNotification={onDeleteNotification}
              onManageFollowed={onManageFollowed}
            />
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

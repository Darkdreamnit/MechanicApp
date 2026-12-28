import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  CalendarClock,
  Camera,
  Car,
  ChevronDown,
  Cpu,
  GraduationCap,
  HelpCircle,
  MessageSquare,
  Moon,
  Search,
  Shield,
  ShieldCheck,
  Sun,
  Trophy,
  User,
  Wrench,
} from 'lucide-react';
import { type AppNotification } from '../types/repair';
import { useThemeManager } from '../context/ThemeManagerContext';
import { isSafeAssetUrl } from '../utils/themeEngine';
import { NotificationsBell } from './NotificationsBell';

export type ActiveTab =
  | 'lookup'
  | 'diagnostics'
  | 'obd-codes'
  | 'photo-assistant'
  | 'guides'
  | 'maintenance'
  | 'tips'
  | 'parts-tools'
  | 'needs-help'
  | 'messages'
  | 'leaderboard'
  | 'garage'
  | 'profile'
  | 'moderate'
  | 'admin';

type DropdownKey = 'learn' | 'diagnostics' | 'garage' | 'community' | 'account' | null;

interface DropdownItem {
  id: ActiveTab;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface HeaderProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  onPrimaryAction: () => void;
  onOpenSearch?: () => void;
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
  onOpenSearch,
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
  const { activeTheme, isManagedThemeActive } = useThemeManager();
  const [openMenu, setOpenMenu] = useState<DropdownKey>(null);
  const navRef = useRef<HTMLDivElement | null>(null);
  const managedHeader = isManagedThemeActive ? activeTheme.header : null;
  const rawLogoUrl = (activeTheme.assets.logoUrl || '').trim();
  const safeLogoUrl =
    isManagedThemeActive && rawLogoUrl && isSafeAssetUrl(rawLogoUrl)
      ? rawLogoUrl
      : '';

  useEffect(() => {
    if (!openMenu) return;
    function handleOutside(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpenMenu(null);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [openMenu]);

  const learnItems: DropdownItem[] = [
    {
      id: 'guides',
      label: 'Repair Guides',
      description: 'Step-by-step photo repair tutorials',
      icon: BookOpen,
    },
    {
      id: 'tips',
      label: 'Automotive Tips',
      description: 'Beginner guides & learning center',
      icon: GraduationCap,
    },
    {
      id: 'parts-tools',
      label: 'Parts & Tools',
      description: 'Curated tools, scanners & supplies',
      icon: Wrench,
    },
  ];

  const diagnosticItems: DropdownItem[] = [
    {
      id: 'diagnostics',
      label: 'Diagnostic Center',
      description: 'Troubleshoot symptoms & warning lights',
      icon: Activity,
    },
    {
      id: 'obd-codes',
      label: 'OBD-II Codes',
      description: 'Decode check-engine fault codes',
      icon: Cpu,
    },
    {
      id: 'photo-assistant',
      label: 'AI Photo Assistant',
      description: 'Identify vehicle parts from a photo',
      icon: Camera,
    },
  ];

  const garageItems: DropdownItem[] = [
    {
      id: 'garage',
      label: 'My Garage',
      description: 'Saved vehicles, repairs & diagnostics',
      icon: Car,
    },
    {
      id: 'maintenance',
      label: 'Maintenance Center',
      description: 'Track oil, brakes, fluids & reminders',
      icon: CalendarClock,
    },
  ];

  const communityItems: DropdownItem[] = [
    {
      id: 'needs-help',
      label: 'Community Q&A',
      description: 'Ask questions & help DIYers',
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
            description: 'Monthly community contributors',
            icon: Trophy,
          },
        ]
      : []),
  ];

  const accountItems: DropdownItem[] = [
    {
      id: 'profile',
      label: 'My Account',
      description: 'Dashboard, collections & preferences',
      icon: User,
    },
    ...(isAdmin
      ? [
          {
            id: 'admin' as ActiveTab,
            label: 'Admin Console',
            description: 'Manage platform content & users',
            icon: Shield,
          },
        ]
      : isModerator
        ? [
            {
              id: 'moderate' as ActiveTab,
              label: 'Moderator Tools',
              description: 'Review reports & flagged posts',
              icon: ShieldCheck,
            },
          ]
        : []),
  ];

  const go = (tab: ActiveTab) => {
    setOpenMenu(null);
    onNavigate(tab);
  };

  const renderDropdown = (
    key: Exclude<DropdownKey, null>,
    label: string,
    items: DropdownItem[],
    alignRight = false,
  ) => {
    const isActive = items.some((item) => item.id === activeTab);
    const isOpen = openMenu === key;
    return (
      <div className="relative">
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={isOpen}
          onClick={() => setOpenMenu(isOpen ? null : key)}
          className={`min-h-[44px] px-1 inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
            isActive || isOpen
              ? 'text-white border-[#F97316]'
              : 'text-slate-400 border-transparent hover:text-white hover:border-white/25'
          }`}
        >
          <span>{label}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-[#F97316]' : 'text-slate-500'
            }`}
          />
        </button>

        {isOpen && (
          <div
            role="menu"
            aria-label={`${label} menu`}
            className={`absolute ${alignRight ? 'right-0' : 'left-0'} top-full mt-2 w-64 rounded-2xl bg-[#131720] border border-white/15 shadow-2xl p-1.5 z-40`}
          >
            {items.map((item) => {
              const Icon = item.icon;
              const itemActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onClick={() => go(item.id)}
                  className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    itemActive
                      ? 'bg-orange-500/15 text-white'
                      : 'text-slate-200 hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      itemActive ? 'text-[#F97316]' : 'text-slate-400'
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
    );
  };

  const orderedNavItems = managedHeader
    ? [...managedHeader.navItems].sort((a, b) => a.order - b.order).filter((item) => item.visible)
    : [
        { id: 'lookup' as const, label: 'Home', visible: true, order: 0 },
        { id: 'learn' as const, label: 'Guides', visible: true, order: 1 },
        { id: 'diagnostics' as const, label: 'Diagnostics', visible: true, order: 2 },
        { id: 'garage' as const, label: 'My Garage', visible: true, order: 3 },
        { id: 'community' as const, label: 'Community', visible: true, order: 4 },
      ];

  const navAlignClass =
    managedHeader?.navAlignment === 'left'
      ? 'mr-auto'
      : managedHeader?.navAlignment === 'right'
        ? 'ml-auto'
        : '';

  const wordmarkText = managedHeader?.brandWordmark?.trim() || 'WrenchItGuide';
  const showSearch = onOpenSearch && (managedHeader ? managedHeader.showSearchButton : true);
  const showThemeBtn = onToggleTheme && (managedHeader ? managedHeader.showThemeToggle : true);
  const isSticky = managedHeader ? managedHeader.sticky : true;
  const primaryBtnClass =
    managedHeader?.authBtnStyle === 'outline'
      ? 'bg-transparent border border-[#F97316] text-[#F97316] hover:bg-orange-500/10'
      : 'bg-[#F97316] hover:bg-[#EA580C] text-slate-950';

  const renderBrandButton = () => (
    <button
      type="button"
      onClick={() => go('lookup')}
      className="inline-flex items-center gap-2 text-lg md:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md px-1"
    >
      {safeLogoUrl && (
        <img
          src={safeLogoUrl}
          alt={wordmarkText}
          referrerPolicy="no-referrer"
          style={{
            height: `${Math.max(20, Math.min(48, managedHeader?.logoSizePx || 28))}px`,
          }}
          className="w-auto object-contain shrink-0"
        />
      )}
      {(!managedHeader || managedHeader.showBrandText || !safeLogoUrl) && (
        <span>
          {wordmarkText === 'WrenchItGuide' ? (
            <>
              Wrench<span className="text-[#F97316]">It</span>Guide
            </>
          ) : (
            wordmarkText
          )}
        </span>
      )}
    </button>
  );

  return (
    <header
      ref={navRef}
      data-wig-header="true"
      style={
        managedHeader
          ? {
              height: `${Math.max(48, Math.min(96, managedHeader.heightPx))}px`,
            }
          : undefined
      }
      className={`${isSticky ? 'sticky top-0' : 'relative'} z-30 h-[56px] md:h-16 bg-[#0B0D10]/95 backdrop-blur-md border-b border-white/10 print:hidden`}
    >
      <div className="max-w-7xl mx-auto h-full px-3 sm:px-4 md:px-6 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Brand wordmark */}
        {managedHeader?.logoPosition === 'center' ? (
          <div className="lg:hidden">{renderBrandButton()}</div>
        ) : (
          renderBrandButton()
        )}

        {/* Zone 2: Single-row grouped navigation dropdowns */}
        <nav
          style={
            managedHeader
              ? { gap: `${Math.max(8, Math.min(44, managedHeader.navSpacingPx))}px` }
              : undefined
          }
          className={`hidden lg:flex items-center gap-6 ${navAlignClass}`}
          aria-label="Primary navigation"
        >
          {orderedNavItems.map((item) => {
            if (item.id === 'lookup') {
              return (
                <button
                  key="lookup"
                  type="button"
                  onClick={() => go('lookup')}
                  className={`min-h-[44px] px-1 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    activeTab === 'lookup'
                      ? 'text-white border-[#F97316]'
                      : 'text-slate-400 border-transparent hover:text-white hover:border-white/25'
                  }`}
                >
                  {item.label}
                </button>
              );
            }
            if (item.id === 'learn') {
              return <React.Fragment key="learn">{renderDropdown('learn', item.label, learnItems)}</React.Fragment>;
            }
            if (item.id === 'diagnostics') {
              return (
                <React.Fragment key="diagnostics">
                  {renderDropdown('diagnostics', item.label, diagnosticItems)}
                </React.Fragment>
              );
            }
            if (item.id === 'garage') {
              return <React.Fragment key="garage">{renderDropdown('garage', item.label, garageItems)}</React.Fragment>;
            }
            return (
              <React.Fragment key="community">
                {renderDropdown('community', item.label, communityItems)}
              </React.Fragment>
            );
          })}
        </nav>

        {managedHeader?.logoPosition === 'center' && (
          <div className="hidden lg:flex absolute left-1/2 -translate-x-1/2 pointer-events-auto">
            {renderBrandButton()}
          </div>
        )}

        {/* Zone 3: Global Search, Theme, Notifications & Account/Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {showSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search WrenchItGuide"
              title="Search (Ctrl+K)"
              className="inline-flex items-center gap-2 min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#131720] hover:bg-[#1D2432] border border-white/10 text-slate-300 hover:text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline whitespace-nowrap">Search</span>
            </button>
          )}

          {showThemeBtn && (
            <button
              type="button"
              onClick={onToggleTheme}
              title={
                themeMode === 'dark'
                  ? 'Switch to Daylight Light theme'
                  : 'Switch to Dark Charcoal theme'
              }
              aria-label={themeMode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#131720] hover:bg-[#1D2432] border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              {themeMode === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>
          )}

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

          {isSignedIn ? (
            <div className="hidden md:block">
              {renderDropdown('account', 'Account', accountItems, true)}
            </div>
          ) : (
            <button
              type="button"
              onClick={onPrimaryAction}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl font-semibold text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${primaryBtnClass}`}
            >
              <span>Sign In</span>
            </button>
          )}

          {isSignedIn && (
            <button
              type="button"
              onClick={onPrimaryAction}
              className={`hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl font-semibold text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${primaryBtnClass}`}
            >
              <Wrench className="w-4 h-4 shrink-0" />
              <span>Post Fix</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

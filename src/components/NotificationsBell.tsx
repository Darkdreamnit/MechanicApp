import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  AtSign,
  Bell,
  CheckCheck,
  CheckCircle2,
  HelpCircle,
  Mail,
  Megaphone,
  MessageSquare,
  ThumbsUp,
  UserPlus,
  UserX,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { type AppNotification, type NotificationType } from '../types/repair';

interface NotificationsBellProps {
  notifications: AppNotification[];
  unreadCount: number;
  followedVehicleCount: number;
  onNotificationClick: (notification: AppNotification) => void;
  onMarkAllRead: () => void;
  onDeleteNotification: (notificationId: string) => void;
  onManageFollowed: () => void;
}

function formatRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function NotificationTypeIcon({ type }: { type: NotificationType }) {
  switch (type) {
    case 'answer_accepted':
      return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />;
    case 'help_answer':
      return <HelpCircle className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'new_guide':
      return <Wrench className="w-4 h-4 text-[#F97316] shrink-0" />;
    case 'guide_vote':
      return <ThumbsUp className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'wallet_saved':
      return <Wallet className="w-4 h-4 text-emerald-400 shrink-0" />;
    case 'admin_warning':
      return <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'admin_notice':
      return <Megaphone className="w-4 h-4 text-sky-400 shrink-0" />;
    case 'signup_completed':
      return <UserPlus className="w-4 h-4 text-emerald-400 shrink-0" />;
    case 'signup_abandoned':
      return <UserX className="w-4 h-4 text-rose-400 shrink-0" />;
    case 'dm_message':
      return <Mail className="w-4 h-4 text-blue-400 shrink-0" />;
    case 'mention':
      return <AtSign className="w-4 h-4 text-[#F97316] shrink-0" />;
    case 'comment_reply':
    case 'guide_comment':
    default:
      return <MessageSquare className="w-4 h-4 text-blue-400 shrink-0" />;
  }
}

export function NotificationsBell({
  notifications,
  unreadCount,
  followedVehicleCount,
  onNotificationClick,
  onMarkAllRead,
  onDeleteNotification,
  onManageFollowed,
}: NotificationsBellProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const badgeLabel = unreadCount > 9 ? '9+' : String(unreadCount);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`relative inline-flex items-center justify-center min-h-[40px] min-w-[40px] md:min-h-[44px] md:min-w-[44px] rounded-xl border transition-colors cursor-pointer ${
          open
            ? 'bg-[#1D2432] border-blue-500/50 text-white'
            : 'bg-[#131720] hover:bg-[#1D2432] border-white/10 text-slate-300 hover:text-white'
        }`}
      >
        <Bell className="w-4 h-4 md:w-[18px] md:h-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F97316] text-slate-950 text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm">
            {badgeLabel}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications feed"
          className="fixed sm:absolute right-4 left-4 sm:left-auto sm:right-0 top-[58px] sm:top-full sm:mt-2 sm:w-96 bg-[#131720] border border-white/15 rounded-2xl shadow-2xl overflow-hidden z-50"
        >
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 bg-[#0F131B]">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-white">Notifications</h2>
              {unreadCount > 0 && (
                <span className="text-[11px] font-semibold text-[#F97316] tabular-nums">
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 min-h-[36px] px-2 -mr-2 rounded-lg text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[min(62dvh,380px)] overflow-y-auto divide-y divide-white/10">
            {notifications.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <Bell className="w-6 h-6 text-slate-500 mx-auto" />
                <p className="text-sm font-medium text-slate-200">You&apos;re all caught up</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  You&apos;ll get alerts here for guide ratings &amp; helpful votes, comment replies, Needs Help answers, and new fixes or money-saving claims on vehicles you saved.
                </p>
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-start gap-2.5 px-4 py-3 transition-colors ${
                    item.isRead
                      ? 'bg-transparent hover:bg-white/[0.03]'
                      : 'bg-blue-500/[0.07] hover:bg-blue-500/[0.12]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onNotificationClick(item);
                    }}
                    className="flex-1 min-w-0 flex items-start gap-3 text-left cursor-pointer"
                  >
                    <div className="mt-0.5 w-8 h-8 rounded-lg bg-[#0B0D10] border border-white/10 flex items-center justify-center shrink-0">
                      <NotificationTypeIcon type={item.type} />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        {!item.isRead && (
                          <span
                            className="w-2 h-2 rounded-full bg-[#F97316] shrink-0"
                            aria-label="Unread"
                          />
                        )}
                        <p className="text-xs font-semibold text-white truncate">{item.title}</p>
                      </div>
                      <p className="text-xs text-slate-300 line-clamp-2 leading-snug">
                        {item.body}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        {item.vehicleLabel && (
                          <>
                            <span className="text-blue-400 truncate max-w-[170px]">
                              {item.vehicleLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className="tabular-nums shrink-0">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteNotification(item.id);
                    }}
                    aria-label={`Dismiss notification: ${item.title}`}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-200 hover:bg-white/5 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-white/10 bg-[#0F131B] flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-400 tabular-nums">
              Following {followedVehicleCount}{' '}
              {followedVehicleCount === 1 ? 'vehicle' : 'vehicles'}
            </span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onManageFollowed();
              }}
              className="min-h-[36px] px-2 -mr-2 font-semibold text-[#F97316] hover:text-amber-300 transition-colors cursor-pointer"
            >
              Manage alerts
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

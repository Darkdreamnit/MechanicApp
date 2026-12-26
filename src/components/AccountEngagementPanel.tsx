import React, { useEffect, useState } from 'react';
import {
  Bell,
  Bookmark,
  CheckCircle2,
  Clock,
  FolderPlus,
  Trash2,
} from 'lucide-react';
import {
  ENGAGEMENT_CHANGE_EVENT,
  getBookmarkedArticleIds,
  getBookmarkedGuideIds,
  getCompletedGuideIds,
  getRecentItems,
  type RecentItem,
} from '../lib/engagementStore';
import {
  DEFAULT_NOTIFICATION_PREFS,
  deleteUserCollection,
  fetchMyCollections,
  fetchUserNotificationPrefs,
  saveUserCollection,
  saveUserNotificationPrefs,
} from '../services/platformService';
import type {
  RepairGuide,
  UserCollection,
  UserNotificationPrefs,
} from '../types/repair';

interface AccountEngagementPanelProps {
  uid: string;
  guides: RepairGuide[];
  onOpenGuide: (guide: RepairGuide) => void;
}

export function AccountEngagementPanel({
  uid,
  guides,
  onOpenGuide,
}: AccountEngagementPanelProps) {
  const [recentItems, setRecentItems] = useState<RecentItem[]>(() => getRecentItems());
  const [completedCount, setCompletedCount] = useState<number>(() => getCompletedGuideIds().length);
  const [bookmarkedGuideIds, setBookmarkedGuideIds] = useState<string[]>(() => getBookmarkedGuideIds());
  const [bookmarkedArticleCount, setBookmarkedArticleCount] = useState<number>(
    () => getBookmarkedArticleIds().length,
  );
  const [collections, setCollections] = useState<UserCollection[]>([]);
  const [newColTitle, setNewColTitle] = useState('');
  const [colBusy, setColBusy] = useState(false);
  const [prefs, setPrefs] = useState<UserNotificationPrefs>(() => DEFAULT_NOTIFICATION_PREFS(uid));
  const [prefsSaved, setPrefsSaved] = useState(false);

  useEffect(() => {
    const syncLocal = () => {
      setRecentItems(getRecentItems());
      setCompletedCount(getCompletedGuideIds().length);
      setBookmarkedGuideIds(getBookmarkedGuideIds());
      setBookmarkedArticleCount(getBookmarkedArticleIds().length);
    };
    window.addEventListener(ENGAGEMENT_CHANGE_EVENT, syncLocal);
    return () => window.removeEventListener(ENGAGEMENT_CHANGE_EVENT, syncLocal);
  }, []);

  useEffect(() => {
    let active = true;
    fetchMyCollections(uid).then((list) => {
      if (active) setCollections(list);
    });
    fetchUserNotificationPrefs(uid).then((loaded) => {
      if (active) setPrefs(loaded);
    });
    return () => {
      active = false;
    };
  }, [uid]);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newColTitle.trim();
    if (!title) return;
    setColBusy(true);
    try {
      const created = await saveUserCollection(uid, {
        title,
        description: '',
        guideIds: [],
        articleIds: [],
      });
      setCollections((prev) => [created, ...prev]);
      setNewColTitle('');
    } finally {
      setColBusy(false);
    }
  };

  const handleDeleteCollection = async (id: string) => {
    try {
      await deleteUserCollection(id);
      setCollections((prev) => prev.filter((c) => c.id !== id));
    } catch {
      // Ignore error cleanly
    }
  };

  const handleTogglePref = async (key: keyof Omit<UserNotificationPrefs, 'uid' | 'updatedAt'>) => {
    const next: UserNotificationPrefs = {
      ...prefs,
      [key]: !prefs[key],
      updatedAt: new Date().toISOString(),
    };
    setPrefs(next);
    try {
      await saveUserNotificationPrefs(next);
      setPrefsSaved(true);
      setTimeout(() => setPrefsSaved(false), 1800);
    } catch {
      // Revert on failure
      setPrefs(prefs);
    }
  };

  const bookmarkedGuides = bookmarkedGuideIds
    .map((id) => guides.find((g) => g.id === id))
    .filter((g): g is RepairGuide => Boolean(g));

  return (
    <div className="space-y-6">
      {/* Progress Milestones */}
      <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Your Garage Progress</h2>
        <div className="grid grid-cols-3 gap-4 text-center sm:text-left">
          <div>
            <p className="text-xs text-slate-400">Guides Completed</p>
            <p className="text-2xl font-bold text-white tabular-nums mt-0.5">{completedCount}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Bookmarked Guides</p>
            <p className="text-2xl font-bold text-white tabular-nums mt-0.5">{bookmarkedGuideIds.length}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Saved Articles</p>
            <p className="text-2xl font-bold text-white tabular-nums mt-0.5">{bookmarkedArticleCount}</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bookmarked Guides & Recently Viewed */}
        <section className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-white inline-flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-orange-400" />
            Bookmarked Guides ({bookmarkedGuides.length})
          </h2>
          {bookmarkedGuides.length === 0 ? (
            <p className="text-xs text-slate-400">
              Tap <span className="text-white font-medium">Bookmark</span> on any repair guide to keep it handy here.
            </p>
          ) : (
            <div className="space-y-2">
              {bookmarkedGuides.slice(0, 6).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onOpenGuide(g)}
                  className="w-full text-left p-3 rounded-xl bg-[#0B0D10] border border-white/10 hover:border-orange-500/40 transition-colors cursor-pointer"
                >
                  <p className="text-sm font-semibold text-white truncate">{g.title}</p>
                  <p className="text-xs text-slate-400 truncate">
                    {g.vehicleLabel} · {g.difficulty}
                  </p>
                </button>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <h3 className="text-sm font-semibold text-white inline-flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-400" />
              Recently Viewed
            </h3>
            {recentItems.length === 0 ? (
              <p className="text-xs text-slate-400">No recent guides or articles yet.</p>
            ) : (
              <div className="space-y-1.5">
                {recentItems.slice(0, 5).map((item) => {
                  const matchedGuide = item.type === 'guide' ? guides.find((g) => g.id === item.id) : null;
                  return (
                    <div
                      key={`${item.type}_${item.id}`}
                      className="flex items-center justify-between gap-2 text-xs text-slate-300"
                    >
                      {matchedGuide ? (
                        <button
                          type="button"
                          onClick={() => onOpenGuide(matchedGuide)}
                          className="truncate hover:text-orange-400 text-left cursor-pointer"
                        >
                          {item.title}
                        </button>
                      ) : (
                        <span className="truncate">{item.title}</span>
                      )}
                      <span className="text-slate-500 shrink-0 capitalize">{item.type}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Personal Collections & Notification Preferences */}
        <section className="space-y-6">
          <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-white inline-flex items-center gap-2">
              <FolderPlus className="w-4 h-4 text-orange-400" />
              Personal Collections
            </h2>
            <form onSubmit={handleCreateCollection} className="flex gap-2">
              <input
                value={newColTitle}
                onChange={(e) => setNewColTitle(e.target.value)}
                placeholder="e.g. Weekend Brake Job"
                maxLength={60}
                className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
              />
              <button
                type="submit"
                disabled={colBusy || !newColTitle.trim()}
                className="min-h-[38px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
              >
                Create
              </button>
            </form>
            {collections.length === 0 ? (
              <p className="text-xs text-slate-400">Organize saved projects into custom folders.</p>
            ) : (
              <div className="space-y-2">
                {collections.map((col) => (
                  <div
                    key={col.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0B0D10] border border-white/10 text-xs"
                  >
                    <span className="font-medium text-white truncate">{col.title}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteCollection(col.id)}
                      className="text-slate-400 hover:text-red-400 p-1 cursor-pointer"
                      aria-label={`Delete ${col.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#131720] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white inline-flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-400" />
                Notification Preferences
              </h2>
              {prefsSaved && (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
            </div>
            {(
              [
                ['upcomingMaintenance', 'Upcoming maintenance reminders'],
                ['savedGuideUpdates', 'Updates to saved repair guides'],
                ['communityReplies', 'Replies to my questions & comments'],
                ['newTutorials', 'New automotive tips & tutorials'],
                ['accountActivity', 'Account & security notices'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-3 text-xs text-slate-300 cursor-pointer">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={() => handleTogglePref(key)}
                  className="accent-orange-500 w-4 h-4"
                />
              </label>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

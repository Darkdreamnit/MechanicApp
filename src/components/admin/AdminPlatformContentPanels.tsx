import React, { useEffect, useMemo, useState } from 'react';
import {
  AdminAnalyticsDashboardUpgrade,
  type AdminAnalyticsDashboardUpgradeProps,
} from './AdminAnalyticsDashboardUpgrade';
import { AdminTipsCreatorView } from './AdminTipsCreatorView';
import {
  BarChart3,
  Download,
  Edit3,
  ExternalLink,
  Mail,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  adminDeleteNewsletterSubscriber,
  adminDeletePartTool,
  adminFetchAllPartsTools,
  adminFetchAnalyticsEvents,
  adminFetchNewsletterSubscribers,
  adminSavePartTool,
} from '../../services/platformService';
import {
  type AnalyticsEvent,
  type NewsletterSubscriber,
  PART_TOOL_CATEGORIES,
  type PartToolCategory,
  type PartToolItem,
} from '../../types/repair';

import type { Article } from '../../types/repair';

// ============================================================================
// 1. ARTICLES MANAGER (Automotive Tips & Learning Center)
// ============================================================================
export function AdminArticlesPanel({
  adminUid,
  adminName,
  onChanged,
  initialEditArticle = null,
  editArticleNonce = 0,
  initialGapPrefill = null,
  gapPrefillNonce = 0,
}: {
  adminUid: string;
  adminName: string;
  onChanged?: () => void;
  initialEditArticle?: Article | null;
  editArticleNonce?: number;
  initialGapPrefill?: {
    topic: string;
    category: string;
    primaryKeyword: string;
    secondaryKeywords: string[];
    outline: string[];
  } | null;
  gapPrefillNonce?: number;
}) {
  return (
    <AdminTipsCreatorView
      adminUid={adminUid}
      adminName={adminName}
      onChanged={onChanged}
      initialEditArticle={initialEditArticle}
      editArticleNonce={editArticleNonce}
      initialGapPrefill={initialGapPrefill}
      gapPrefillNonce={gapPrefillNonce}
    />
  );
}

// ============================================================================
// 2. PARTS & TOOLS MANAGER
// ============================================================================
export function AdminPartsToolsPanel({
  adminUid,
  onChanged,
}: {
  adminUid: string;
  onChanged?: () => void;
}) {
  const [items, setItems] = useState<PartToolItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PartToolItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PartToolCategory>('Common Tools');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [retailerName, setRetailerName] = useState('');
  const [retailerUrl, setRetailerUrl] = useState('');
  const [isAffiliate, setIsAffiliate] = useState(false);
  const [compatibilityNote, setCompatibilityNote] = useState('');
  const [published, setPublished] = useState(true);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await adminFetchAllPartsTools());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load parts & tools.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resetForm = (item?: PartToolItem) => {
    if (item) {
      setEditing(item);
      setTitle(item.title);
      setCategory(item.category);
      setDescription(item.description);
      setImageUrl(item.imageUrl);
      setRetailerName(item.retailerName);
      setRetailerUrl(item.retailerUrl);
      setIsAffiliate(item.isAffiliate);
      setCompatibilityNote(item.compatibilityNote);
      setPublished(item.published);
    } else {
      setEditing(null);
      setTitle('');
      setCategory('Common Tools');
      setDescription('');
      setImageUrl('');
      setRetailerName('');
      setRetailerUrl('');
      setIsAffiliate(false);
      setCompatibilityNote('');
      setPublished(true);
    }
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setError('Title and description are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await adminSavePartTool(
        {
          id: editing?.id,
          title,
          category,
          description,
          imageUrl,
          retailerName,
          retailerUrl,
          isAffiliate,
          compatibilityNote,
          published,
        },
        adminUid,
      );
      setShowForm(false);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save item.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminDeletePartTool(id);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete item.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Parts & Tools Center</h2>
          <p className="text-sm text-slate-400">
            Curate trusted tools, scanners, and parts with transparent fitment notes and affiliate disclosures.
          </p>
        </div>
        <button
          type="button"
          onClick={() => resetForm()}
          className="min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Part / Tool
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-white/10 bg-[#131720] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-white">
              {editing ? 'Edit Item' : 'Add Curated Item'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-sm">
              <span className="text-slate-300">Item Title</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-white"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-slate-300">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PartToolCategory)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-white"
              >
                {PART_TOOL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="text-slate-300">Description</span>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-white"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-sm">
              <span className="text-slate-300">Retailer Name (optional)</span>
              <input
                value={retailerName}
                onChange={(e) => setRetailerName(e.target.value)}
                placeholder="e.g. FCP Euro, RockAuto, Amazon"
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-white"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-slate-300">Retailer URL (optional)</span>
              <input
                value={retailerUrl}
                onChange={(e) => setRetailerUrl(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-sm">
              <span className="text-slate-300">Fitment / Compatibility Note</span>
              <input
                value={compatibilityNote}
                onChange={(e) => setCompatibilityNote(e.target.value)}
                placeholder="Leave blank to show general verify-fitment reminder"
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-white"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-slate-300">Image URL (optional)</span>
              <input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-white"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-200">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
              />
              Published publicly
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isAffiliate}
                onChange={(e) => setIsAffiliate(e.target.checked)}
              />
              Affiliate link (shows disclosure)
            </label>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Item'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[40px] px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-sm cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl border border-white/10 bg-[#131720] overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-slate-400">Loading items...</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-sm text-slate-400">
            No parts or tools added yet. Click “Add Part / Tool” to curate your first listing.
          </p>
        ) : (
          <div className="divide-y divide-white/10">
            {items.map((item) => (
              <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1">
                    <span className="text-orange-400 font-medium">{item.category}</span>
                    <span>·</span>
                    <span>{item.published ? 'Published' : 'Draft'}</span>
                    {item.isAffiliate && (
                      <>
                        <span>·</span>
                        <span className="text-blue-400">Affiliate</span>
                      </>
                    )}
                    {item.retailerName && (
                      <>
                        <span>·</span>
                        <span>{item.retailerName}</span>
                      </>
                    )}
                  </div>
                  <p className="font-semibold text-white truncate">{item.title}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {item.retailerUrl && (
                    <a
                      href={item.retailerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 inline-flex items-center"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => resetForm(item)}
                    className="min-h-[36px] px-3 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="min-h-[36px] px-3 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 3. NEWSLETTER SUBSCRIBERS
// ============================================================================
export function AdminNewsletterPanel() {
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setSubscribers(await adminFetchNewsletterSubscribers());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load subscribers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return subscribers;
    return subscribers.filter(
      (s) => s.email.toLowerCase().includes(q) || s.source.toLowerCase().includes(q),
    );
  }, [subscribers, search]);

  const handleDelete = async (id: string) => {
    try {
      await adminDeleteNewsletterSubscriber(id);
      setSubscribers((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove subscriber.');
    }
  };

  const handleExportCsv = () => {
    const header = 'email,source,subscribed_at\n';
    const rows = filtered
      .map((s) => `"${s.email.replace(/"/g, '""')}","${s.source.replace(/"/g, '""')}","${s.createdAt}"`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wrenchitguide-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-white inline-flex items-center gap-2">
            <Mail className="w-5 h-5 text-orange-400" />
            Newsletter Subscribers
          </h2>
          <p className="text-sm text-slate-400">
            Emails stored securely in Firestore (admin-only read). Automated email campaigns are not connected yet — export CSV anytime.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Export CSV ({filtered.length})
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by email or source..."
          className="w-full min-h-[40px] pl-10 pr-4 rounded-xl bg-[#131720] border border-white/10 text-sm text-white"
        />
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#131720] overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-slate-400">Loading subscribers...</p>
        ) : filtered.length === 0 ? (
          <p className="p-6 text-sm text-slate-400">No newsletter signups recorded yet.</p>
        ) : (
          <div className="divide-y divide-white/10">
            {filtered.map((sub) => (
              <div key={sub.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{sub.email}</p>
                  <p className="text-xs text-slate-400">
                    {sub.source} · {new Date(sub.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(sub.id)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 4. PRIVACY-SAFE ENGAGEMENT ANALYTICS
// ============================================================================
export function AdminEngagementAnalyticsPanel(props: AdminAnalyticsDashboardUpgradeProps = {}) {
  return <AdminAnalyticsDashboardUpgrade {...props} />;
}

import React, { useEffect, useMemo, useState } from 'react';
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
  adminDeleteArticle,
  adminDeleteNewsletterSubscriber,
  adminDeletePartTool,
  adminFetchAllArticles,
  adminFetchAllPartsTools,
  adminFetchAnalyticsEvents,
  adminFetchNewsletterSubscribers,
  adminSaveArticle,
  adminSavePartTool,
} from '../../services/platformService';
import {
  type AnalyticsEvent,
  ARTICLE_CATEGORIES,
  type Article,
  type ArticleCategory,
  type NewsletterSubscriber,
  PART_TOOL_CATEGORIES,
  type PartToolCategory,
  type PartToolItem,
} from '../../types/repair';

// ============================================================================
// 1. ARTICLES MANAGER (Automotive Tips & Learning Center)
// ============================================================================
export function AdminArticlesPanel({
  adminUid,
  adminName,
  onChanged,
}: {
  adminUid: string;
  adminName: string;
  onChanged?: () => void;
}) {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Article | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ArticleCategory>('Beginner Mechanic Tips');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [readingMinutes, setReadingMinutes] = useState(4);
  const [published, setPublished] = useState(true);
  const [featured, setFeatured] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setArticles(await adminFetchAllArticles());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load articles.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resetForm = (item?: Article) => {
    if (item) {
      setEditing(item);
      setTitle(item.title);
      setCategory(item.category);
      setSummary(item.summary);
      setBody(item.body);
      setImageUrl(item.imageUrl);
      setReadingMinutes(item.readingMinutes);
      setPublished(item.published);
      setFeatured(item.featured);
    } else {
      setEditing(null);
      setTitle('');
      setCategory('Beginner Mechanic Tips');
      setSummary('');
      setBody('');
      setImageUrl('');
      setReadingMinutes(4);
      setPublished(true);
      setFeatured(false);
    }
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim() || !body.trim()) {
      setError('Title, summary, and article body are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await adminSaveArticle(
        {
          id: editing?.id,
          title,
          slug: editing?.slug,
          category,
          summary,
          body,
          imageUrl,
          readingMinutes,
          published,
          featured,
        },
        adminUid,
        adminName,
      );
      setShowForm(false);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save article.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminDeleteArticle(id);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete article.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Learning Center Articles</h2>
          <p className="text-sm text-slate-400">
            Publish beginner tips, diagnostics explainers, and car ownership guides.
          </p>
        </div>
        <button
          type="button"
          onClick={() => resetForm()}
          className="min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Article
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
              {editing ? 'Edit Article' : 'Create Article'}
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
              <span className="text-slate-300">Title</span>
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
                onChange={(e) => setCategory(e.target.value as ArticleCategory)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-white"
              >
                {ARTICLE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="text-slate-300">Short Summary</span>
            <textarea
              required
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-white"
            />
          </label>

          <label className="block space-y-1.5 text-sm">
            <span className="text-slate-300">Article Body (supports ## headings and - bullet lists)</span>
            <textarea
              required
              rows={8}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-white font-mono text-xs"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block space-y-1.5 text-sm md:col-span-2">
              <span className="text-slate-300">Image URL (optional)</span>
              <input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... or /src/assets/images/..."
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-white"
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-slate-300">Reading Minutes</span>
              <input
                type="number"
                min={1}
                max={60}
                value={readingMinutes}
                onChange={(e) => setReadingMinutes(Number(e.target.value) || 4)}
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
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
              />
              Featured on homepage
            </label>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Publish Article'}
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
          <p className="p-6 text-sm text-slate-400">Loading articles...</p>
        ) : articles.length === 0 ? (
          <p className="p-6 text-sm text-slate-400">
            No articles created yet. Click “New Article” above to publish your first tip or guide.
          </p>
        ) : (
          <div className="divide-y divide-white/10">
            {articles.map((art) => (
              <div key={art.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1">
                    <span className="text-orange-400 font-medium">{art.category}</span>
                    <span>·</span>
                    <span>{art.published ? 'Published' : 'Draft'}</span>
                    {art.featured && (
                      <>
                        <span>·</span>
                        <span className="text-emerald-400">Featured</span>
                      </>
                    )}
                    <span>·</span>
                    <span className="tabular-nums">{art.readingMinutes} min read</span>
                  </div>
                  <p className="font-semibold text-white truncate">{art.title}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => resetForm(art)}
                    className="min-h-[36px] px-3 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(art.id)}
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
export function AdminEngagementAnalyticsPanel() {
  const [events, setEvents] = useState<AnalyticsEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminFetchAnalyticsEvents(300)
      .then(setEvents)
      .finally(() => setLoading(false));
  }, []);

  const summaries = useMemo(() => {
    const groupTop = (type: AnalyticsEvent['eventType']) => {
      const counts = new Map<string, number>();
      for (const ev of events) {
        if (ev.eventType !== type) continue;
        const key = ev.label || ev.targetId;
        counts.set(key, (counts.get(key) || 0) + 1);
      }
      return Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8);
    };

    return {
      total: events.length,
      searches: groupTop('search'),
      guides: groupTop('guide_view'),
      articles: groupTop('article_view'),
      pages: groupTop('page_view'),
    };
  }, [events]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white inline-flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-orange-400" />
          Engagement Analytics
        </h2>
        <p className="text-sm text-slate-400">
          Aggregate, anonymized insights from the latest {summaries.total.toLocaleString()} recorded actions (no personal user data stored in events).
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">Loading analytics...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[
            { title: 'Top Search Queries', rows: summaries.searches, empty: 'No searches logged yet.' },
            { title: 'Most Viewed Repair Guides', rows: summaries.guides, empty: 'No guide views logged yet.' },
            { title: 'Most Viewed Learning Articles', rows: summaries.articles, empty: 'No article views logged yet.' },
            { title: 'Most Visited Sections', rows: summaries.pages, empty: 'No section visits logged yet.' },
          ].map((card) => (
            <div key={card.title} className="rounded-2xl border border-white/10 bg-[#131720] p-5">
              <h3 className="font-semibold text-white mb-4">{card.title}</h3>
              {card.rows.length === 0 ? (
                <p className="text-sm text-slate-500">{card.empty}</p>
              ) : (
                <div className="space-y-2.5">
                  {card.rows.map(([label, count]) => (
                    <div key={label} className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-slate-300 truncate">{label}</span>
                      <span className="font-mono text-xs text-orange-400 tabular-nums shrink-0">
                        {count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

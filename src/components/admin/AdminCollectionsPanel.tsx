import React, { useMemo, useState } from 'react';
import { BookMarked, Check, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import type { GuideCollection, RepairGuide } from '../../types/repair';

interface AdminCollectionsPanelProps {
  collections: GuideCollection[];
  guides: RepairGuide[];
  saving: boolean;
  onSaveCollections: (next: GuideCollection[]) => Promise<void>;
}

export function AdminCollectionsPanel({
  collections,
  guides,
  saving,
  onSaveCollections,
}: AdminCollectionsPanelProps) {
  const [draft, setDraft] = useState<GuideCollection[]>(collections);
  const [title, setTitle] = useState('');
  const [badge, setBadge] = useState('Starter Pack');
  const [description, setDescription] = useState('');
  const [activeId, setActiveId] = useState<string | null>(collections[0]?.id || null);
  const [guideSearch, setGuideSearch] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const activeCollection = draft.find((c) => c.id === activeId) || null;

  const filteredGuides = useMemo(() => {
    const q = guideSearch.trim().toLowerCase();
    return guides
      .filter((g) =>
        !q ? true : `${g.title} ${g.vehicleLabel} ${g.category}`.toLowerCase().includes(q),
      )
      .slice(0, 30);
  }, [guides, guideSearch]);

  function addCollection(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || draft.length >= 8) return;
    const id = `col_${Date.now()}`;
    const created: GuideCollection = {
      id,
      title: cleanTitle.slice(0, 80),
      description: description.trim().slice(0, 200),
      badge: badge.trim().slice(0, 32),
      guideIds: [],
    };
    setDraft((prev) => [...prev, created]);
    setActiveId(id);
    setTitle('');
    setDescription('');
    setSavedNotice(null);
  }

  function removeCollection(id: string) {
    setDraft((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (activeId === id) setActiveId(next[0]?.id || null);
      return next;
    });
    setSavedNotice(null);
  }

  function toggleGuide(collectionId: string, guideId: string) {
    setDraft((prev) =>
      prev.map((c) => {
        if (c.id !== collectionId) return c;
        const exists = c.guideIds.includes(guideId);
        if (exists) {
          return { ...c, guideIds: c.guideIds.filter((id) => id !== guideId) };
        }
        if (c.guideIds.length >= 12) return c;
        return { ...c, guideIds: [...c.guideIds, guideId] };
      }),
    );
    setSavedNotice(null);
  }

  async function handleSaveAll() {
    await onSaveCollections(draft);
    setSavedNotice('Collections saved & updated on homepage.');
    window.setTimeout(() => setSavedNotice(null), 3000);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <BookMarked className="w-5 h-5 text-orange-400" />
            Curated Guide Collections
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Group guides into themed hubs (like &quot;First-Time Brake Job&quot; or &quot;100k-Mile Maintenance&quot;) shown on the homepage.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveAll}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 text-xs font-bold disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Collections
        </button>
      </div>

      {savedNotice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400" />
          {savedNotice}
        </div>
      )}

      {/* Add new collection form */}
      <form
        onSubmit={addCollection}
        className="rounded-2xl bg-[#131720] border border-white/10 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-3"
      >
        <input
          type="text"
          required
          maxLength={80}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Collection title (e.g. 100k-Mile Maintenance)"
          className="sm:col-span-4 h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
        />
        <input
          type="text"
          maxLength={32}
          value={badge}
          onChange={(e) => setBadge(e.target.value)}
          placeholder="Tag (e.g. Starter Pack)"
          className="sm:col-span-2 h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
        />
        <input
          type="text"
          maxLength={200}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description..."
          className="sm:col-span-4 h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
        />
        <button
          type="submit"
          disabled={draft.length >= 8}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1 h-10 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Hub
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 space-y-2">
          {draft.length === 0 ? (
            <div className="rounded-2xl bg-[#131720] border border-white/10 p-6 text-center text-xs text-slate-400">
              No collections yet. Add your first themed guide hub above.
            </div>
          ) : (
            draft.map((c) => (
              <div
                key={c.id}
                onClick={() => setActiveId(c.id)}
                className={`rounded-xl border p-3.5 flex items-start justify-between gap-2 cursor-pointer transition-colors ${
                  activeId === c.id
                    ? 'bg-orange-500/10 border-orange-500/40'
                    : 'bg-[#131720] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white truncate">{c.title}</span>
                    {c.badge && (
                      <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-semibold text-slate-200 shrink-0">
                        {c.badge}
                      </span>
                    )}
                  </div>
                  {c.description && (
                    <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{c.description}</p>
                  )}
                  <div className="text-[11px] text-orange-300 mt-1 tabular-nums">
                    {c.guideIds.length} {c.guideIds.length === 1 ? 'guide' : 'guides'} attached
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeCollection(c.id);
                  }}
                  aria-label={`Remove ${c.title}`}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-[#131720] border border-white/10 p-4 space-y-3">
          {!activeCollection ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Select a collection on the left to attach or remove repair guides.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Guides in &quot;{activeCollection.title}&quot;
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Click any guide to add or remove it (max 12 per hub).
                  </p>
                </div>
                <input
                  type="search"
                  value={guideSearch}
                  onChange={(e) => setGuideSearch(e.target.value)}
                  placeholder="Filter guides..."
                  className="h-9 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                />
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-white/10 rounded-xl border border-white/10">
                {filteredGuides.map((g) => {
                  const selected = activeCollection.guideIds.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGuide(activeCollection.id, g.id)}
                      className={`w-full px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        selected ? 'bg-orange-500/10' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{g.title}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {g.vehicleLabel} · {g.category}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                          selected
                            ? 'bg-[#F97316] text-slate-950'
                            : 'bg-[#0B0D10] border border-white/10 text-slate-400'
                        }`}
                      >
                        {selected ? 'Added' : 'Add'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

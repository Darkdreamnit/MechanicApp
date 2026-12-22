import React, { useMemo, useState } from 'react';
import {
  Loader2,
  Lock,
  Plus,
  Save,
  StickyNote,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  CONTENT_QUALITY_TAG_OPTIONS,
  type ContentQualityTagRecord,
  type ContentReport,
  type Problem,
  type RepairGuide,
  type StaffNote,
  type StaffNoteTargetType,
  type UserPublicProfile,
} from '../../types/repair';

interface AdminStaffNotesPanelProps {
  notes: StaffNote[];
  qualityTags: ContentQualityTagRecord[];
  users: UserPublicProfile[];
  guides: RepairGuide[];
  problems: Problem[];
  reports: ContentReport[];
  currentUserId: string;
  isAdmin: boolean;
  busyId: string | null;
  onAddNote: (input: {
    targetType: StaffNoteTargetType;
    targetId: string;
    targetLabel: string;
    body: string;
  }) => Promise<void>;
  onDeleteNote: (note: StaffNote) => Promise<void>;
  onSaveQualityTags: (input: {
    targetType: 'guide' | 'problem';
    targetId: string;
    targetLabel: string;
    tags: string[];
  }) => Promise<void>;
}

export function AdminStaffNotesPanel({
  notes,
  qualityTags,
  users,
  guides,
  problems,
  reports,
  currentUserId,
  isAdmin,
  busyId,
  onAddNote,
  onDeleteNote,
  onSaveQualityTags,
}: AdminStaffNotesPanelProps) {
  const [subTab, setSubTab] = useState<'notes' | 'tags'>('notes');

  // Notes state
  const [filterType, setFilterType] = useState<'all' | StaffNoteTargetType>('all');
  const [targetType, setTargetType] = useState<StaffNoteTargetType>('guide');
  const [targetId, setTargetId] = useState('');
  const [body, setBody] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);

  // Quality Tags state
  const [tagTargetType, setTagTargetType] = useState<'guide' | 'problem'>('guide');
  const [tagTargetId, setTagTargetId] = useState(guides[0]?.id || '');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagFilter, setTagFilter] = useState<string>('all');

  const noteTargets = useMemo(() => {
    if (targetType === 'user') return users.map((u) => ({ id: u.uid, label: u.username }));
    if (targetType === 'guide') return guides.map((g) => ({ id: g.id, label: g.title }));
    if (targetType === 'problem') return problems.map((p) => ({ id: p.id, label: p.title }));
    return reports.map((r) => ({ id: r.id, label: `${r.reason}: ${r.targetTitle}` }));
  }, [targetType, users, guides, problems, reports]);

  const effectiveTargetId = targetId && noteTargets.some((t) => t.id === targetId)
    ? targetId
    : noteTargets[0]?.id || '';

  const filteredNotes = useMemo(
    () => (filterType === 'all' ? notes : notes.filter((n) => n.targetType === filterType)),
    [notes, filterType],
  );

  const tagOptions = tagTargetType === 'guide'
    ? guides.map((g) => ({ id: g.id, label: g.title }))
    : problems.map((p) => ({ id: p.id, label: p.title }));

  const effectiveTagTargetId =
    tagTargetId && tagOptions.some((o) => o.id === tagTargetId)
      ? tagTargetId
      : tagOptions[0]?.id || '';

  const tagRecordMap = useMemo(
    () => new Map(qualityTags.map((r) => [`${r.targetType}_${r.targetId}`, r])),
    [qualityTags],
  );

  function loadTagsFor(tType: 'guide' | 'problem', tId: string) {
    const existing = tagRecordMap.get(`${tType}_${tId}`);
    setSelectedTags(existing ? existing.tags : []);
  }

  async function handleSubmitNote(e: React.FormEvent) {
    e.preventDefault();
    setNoteError(null);
    if (!effectiveTargetId) {
      setNoteError('Select a target item.');
      return;
    }
    if (body.trim().length < 2) {
      setNoteError('Write a brief internal note first.');
      return;
    }
    const label = noteTargets.find((t) => t.id === effectiveTargetId)?.label || effectiveTargetId;
    try {
      await onAddNote({
        targetType,
        targetId: effectiveTargetId,
        targetLabel: label,
        body: body.trim(),
      });
      setBody('');
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : 'Failed to save staff note.');
    }
  }

  const flaggedRecords = useMemo(
    () =>
      qualityTags.filter((rec) => {
        if (rec.tags.length === 0) return false;
        if (tagFilter === 'all') return true;
        return rec.tags.includes(tagFilter);
      }),
    [qualityTags, tagFilter],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Lock className="w-5 h-5 text-orange-400" />
            Private Staff Notes &amp; Quality Tags
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Strictly admin &amp; moderator only — never exposed publicly to regular members.
          </p>
        </div>

        <div className="flex bg-[#0B0D10] border border-white/10 rounded-xl p-1 self-start">
          <button
            type="button"
            onClick={() => setSubTab('notes')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'notes' ? 'bg-orange-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            Staff Notes ({notes.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('tags');
              loadTagsFor(tagTargetType, effectiveTagTargetId);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'tags' ? 'bg-orange-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            Quality Tags ({qualityTags.filter((q) => q.tags.length > 0).length})
          </button>
        </div>
      </div>

      {subTab === 'notes' ? (
        <div className="space-y-4">
          <form
            onSubmit={handleSubmitNote}
            className="rounded-2xl bg-[#131720] border border-white/10 p-5 space-y-3"
          >
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-orange-400" />
              Add Internal Note
            </div>
            {noteError && (
              <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-200">
                {noteError}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                value={targetType}
                onChange={(e) => {
                  setTargetType(e.target.value as StaffNoteTargetType);
                  setTargetId('');
                }}
                className="h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
              >
                <option value="guide">Guide</option>
                <option value="user">Member</option>
                <option value="problem">Problem</option>
                <option value="report">Report</option>
              </select>
              <select
                value={effectiveTargetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="md:col-span-2 h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
              >
                {noteTargets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              maxLength={600}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write a private staff-only note (context for future moderators/admins)..."
              className="w-full p-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busyId === 'staff-note-add'}
                className="min-h-[38px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {busyId === 'staff-note-add' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Private Note
              </button>
            </div>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {(['all', 'user', 'guide', 'problem', 'report'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilterType(k)}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold uppercase cursor-pointer ${
                  filterType === k
                    ? 'bg-orange-500 text-slate-950'
                    : 'bg-[#131720] text-slate-400 hover:text-white border border-white/10'
                }`}
              >
                {k}
              </button>
            ))}
          </div>

          {filteredNotes.length === 0 ? (
            <div className="rounded-2xl bg-[#131720] border border-white/10 p-8 text-center text-xs text-slate-500">
              No internal staff notes in this category yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredNotes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-xl bg-[#131720] border border-white/10 p-4 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200 uppercase font-bold text-[10px]">
                        {note.targetType}
                      </span>
                      <span className="font-bold text-white truncate">{note.targetLabel}</span>
                      <span className="text-slate-500">
                        · {note.authorName} ({note.authorRole})
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 whitespace-pre-wrap">{note.body}</p>
                  </div>
                  {(isAdmin || note.authorId === currentUserId) && (
                    <button
                      type="button"
                      disabled={busyId === note.id}
                      onClick={() => onDeleteNote(note)}
                      aria-label="Delete staff note"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-300 hover:bg-red-500/10 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#131720] border border-white/10 p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                value={tagTargetType}
                onChange={(e) => {
                  const nextType = e.target.value as 'guide' | 'problem';
                  setTagTargetType(nextType);
                  const firstId = nextType === 'guide' ? guides[0]?.id || '' : problems[0]?.id || '';
                  setTagTargetId(firstId);
                  loadTagsFor(nextType, firstId);
                }}
                className="h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
              >
                <option value="guide">Repair Guide</option>
                <option value="problem">Problem</option>
              </select>
              <select
                value={effectiveTagTargetId}
                onChange={(e) => {
                  setTagTargetId(e.target.value);
                  loadTagsFor(tagTargetType, e.target.value);
                }}
                className="md:col-span-2 h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white"
              >
                {tagOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              {CONTENT_QUALITY_TAG_OPTIONS.map((opt) => {
                const active = selectedTags.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setSelectedTags((prev) =>
                        prev.includes(opt.id) ? prev.filter((x) => x !== opt.id) : [...prev, opt.id],
                      )
                    }
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                      active ? opt.style : 'bg-[#0B0D10] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {active ? '✓ ' : ''}
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={busyId === 'quality-tags-save' || !effectiveTagTargetId}
                onClick={async () => {
                  const lbl =
                    tagOptions.find((o) => o.id === effectiveTagTargetId)?.label ||
                    effectiveTagTargetId;
                  await onSaveQualityTags({
                    targetType: tagTargetType,
                    targetId: effectiveTagTargetId,
                    targetLabel: lbl,
                    tags: selectedTags,
                  });
                }}
                className="min-h-[38px] px-4 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {busyId === 'quality-tags-save' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Save Quality Flags
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTagFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                tagFilter === 'all'
                  ? 'bg-orange-500 text-slate-950'
                  : 'bg-[#131720] text-slate-400 border border-white/10'
              }`}
            >
              All Flagged
            </button>
            {CONTENT_QUALITY_TAG_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTagFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  tagFilter === opt.id
                    ? 'bg-orange-500 text-slate-950'
                    : 'bg-[#131720] text-slate-400 border border-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {flaggedRecords.length === 0 ? (
            <div className="rounded-2xl bg-[#131720] border border-white/10 p-8 text-center text-xs text-slate-500">
              No guides or problems currently tagged with this quality flag.
            </div>
          ) : (
            <div className="space-y-2.5">
              {flaggedRecords.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-xl bg-[#131720] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200 uppercase font-bold text-[10px]">
                        {rec.targetType}
                      </span>
                      <span className="font-bold text-white">{rec.targetLabel}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {rec.tags.map((tid) => {
                        const def = CONTENT_QUALITY_TAG_OPTIONS.find((o) => o.id === tid);
                        return (
                          <span
                            key={tid}
                            className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                              def?.style || 'bg-white/10 border-white/20 text-slate-200'
                            }`}
                          >
                            {def?.label || tid}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTagTargetType(rec.targetType);
                      setTagTargetId(rec.targetId);
                      setSelectedTags(rec.tags);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-semibold text-white cursor-pointer shrink-0"
                  >
                    Edit Flags
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

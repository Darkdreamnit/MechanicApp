import React, { useState } from 'react';
import {
  FileText,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  type ModerationTemplate,
  type ModerationTemplateCategory,
  VALIDATION_LIMITS,
} from '../../types/repair';

interface AdminTemplatesPanelProps {
  templates: ModerationTemplate[];
  isAdmin: boolean;
  busyId: string | null;
  onSave: (input: {
    id?: string;
    category: ModerationTemplateCategory;
    label: string;
    title: string;
    body: string;
  }) => Promise<void>;
  onDelete: (template: ModerationTemplate) => Promise<void>;
}

const CATEGORY_META: Record<
  ModerationTemplateCategory,
  { label: string; badge: string }
> = {
  warning: {
    label: 'Member Warning',
    badge: 'bg-amber-500/15 border-amber-500/30 text-amber-200',
  },
  report_reject: {
    label: 'Report Rejection',
    badge: 'bg-sky-500/15 border-sky-500/30 text-sky-200',
  },
  unsafe_removal: {
    label: 'Unsafe Repair Removal',
    badge: 'bg-red-500/15 border-red-500/30 text-red-200',
  },
  general: {
    label: 'General Notice',
    badge: 'bg-slate-500/15 border-slate-500/30 text-slate-200',
  },
};

export function AdminTemplatesPanel({
  templates,
  isAdmin,
  busyId,
  onSave,
  onDelete,
}: AdminTemplatesPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<ModerationTemplateCategory>('warning');
  const [label, setLabel] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setCategory('warning');
    setLabel('');
    setTitle('');
    setBody('');
    setError(null);
  };

  const startEdit = (t: ModerationTemplate) => {
    setEditingId(t.id);
    setCategory(t.category);
    setLabel(t.label);
    setTitle(t.title);
    setBody(t.body);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await onSave({
        ...(editingId ? { id: editingId } : {}),
        category,
        label: label.trim(),
        title: title.trim(),
        body: body.trim(),
      });
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save template.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
          <FileText className="w-5 h-5 text-orange-400" />
          Canned Warning &amp; Removal Templates
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Reusable one-click responses for Send Notice, unsafe repair removals, and report rejections.
        </p>
      </div>

      {isAdmin && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-[#131720] border border-white/10 p-5 space-y-4 max-w-3xl"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              {editingId ? <Pencil className="w-4 h-4 text-orange-400" /> : <Plus className="w-4 h-4 text-orange-400" />}
              {editingId ? 'Edit Template' : 'Create Reusable Template'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-400">Button label</label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.templateLabelMax}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Unsafe Jack Support"
                className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-400">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ModerationTemplateCategory)}
                className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white focus:outline-none focus:border-orange-500/50"
              >
                <option value="warning">Member Warning</option>
                <option value="report_reject">Report Rejection</option>
                <option value="unsafe_removal">Unsafe Repair Removal</option>
                <option value="general">General Notice</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-400">Notification / reply title</label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.templateTitleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Guide removed for safety concerns"
              className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-400">Message body</label>
              <span className="text-[11px] text-slate-500">
                {body.length}/{VALIDATION_LIMITS.templateBodyMax}
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={VALIDATION_LIMITS.templateBodyMax}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the standard message staff can drop in with one click..."
              className="w-full p-3 rounded-lg bg-[#0B0D10] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-orange-500/50 resize-none"
            />
          </div>

          {error && (
            <div className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-200 text-xs font-semibold">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busyId === 'template-save'}
            className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {busyId === 'template-save' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            {editingId ? 'Save Changes' : 'Add Template'}
          </button>
        </form>
      )}

      {templates.length === 0 ? (
        <div className="rounded-xl bg-[#131720] border border-white/10 p-8 text-center">
          <FileText className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-300">No saved templates yet.</p>
          <p className="text-xs text-slate-500 mt-1">
            Add reusable templates above so staff can send consistent warnings and removal notes in one click.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {templates.map((t) => (
            <div
              key={t.id}
              className="rounded-xl bg-[#131720] border border-white/10 p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${CATEGORY_META[t.category].badge}`}
                  >
                    {CATEGORY_META[t.category].label}
                  </span>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(t)}
                        className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
                        aria-label="Edit template"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => onDelete(t)}
                        className="p-1 rounded text-slate-400 hover:text-red-300 hover:bg-red-500/10 cursor-pointer"
                        aria-label="Delete template"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="text-sm font-bold text-white">{t.label}</div>
                <div className="text-xs font-semibold text-slate-300">{t.title}</div>
                <p className="text-xs text-slate-400 leading-relaxed whitespace-pre-wrap">{t.body}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

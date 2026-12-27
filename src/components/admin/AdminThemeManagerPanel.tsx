import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Eye,
  EyeOff,
  History,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Loader2,
  Monitor,
  Palette,
  PanelBottom,
  PanelTop,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Smartphone,
  Sparkles,
  Square,
  Tablet,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import { useThemeManager } from '../../context/ThemeManagerContext';
import {
  deleteCustomThemePreset,
  deleteThemeVersion,
  fetchDraftTheme,
  fetchSavedThemePresets,
  fetchThemeVersionHistory,
  getDefaultThemeSnapshot,
  publishThemeConfig,
  saveCustomThemePreset,
  saveDraftTheme,
  savePageLayoutConfig,
} from '../../services/themeManagerService';
import { uploadRepairPhoto } from '../../services/uploadService';
import type { Article, RepairGuide } from '../../types/repair';
import {
  BUILT_IN_THEME_PRESETS,
  DEFAULT_THEME_CONFIG,
  type SavedThemePresetDoc,
  type SiteThemeConfig,
  THEME_COMPONENT_LABELS,
  THEME_FONT_OPTIONS,
  type ThemeComponentKey,
  type ThemeContentWidth,
  type ThemeHomepageSectionItem,
  type ThemeHoverEffect,
  type ThemeImageRatio,
  type ThemeManagerTab,
  type ThemePageLayoutConfig,
  type ThemePageLayoutId,
  type ThemePreviewDevice,
  type ThemeShadowLevel,
  type ThemeVersionSnapshotDoc,
} from '../../types/themeManager';
import {
  deepMergeThemeConfig,
  getContrastRatio,
  hexToRgb,
  isSafeAssetUrl,
  isValidHexColor,
  loadThemeGoogleFonts,
  rgbToHex,
  summarizeThemeDiff,
  validateCustomCss,
} from '../../utils/themeEngine';
import { type PreviewPageKey, ThemeLivePreviewCanvas } from './ThemeLivePreviewCanvas';

interface AdminThemeManagerPanelProps {
  adminUid: string;
  adminName: string;
  sampleGuides?: RepairGuide[];
  sampleArticles?: Article[];
  onPreviewLiveSite?: () => void;
}

const NAV_TABS: Array<{
  id: ThemeManagerTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'presets', label: 'Presets & Themes', icon: Sparkles },
  { id: 'colors', label: 'Colors & Branding', icon: Palette },
  { id: 'typography', label: 'Typography', icon: Type },
  { id: 'header', label: 'Header & Nav', icon: PanelTop },
  { id: 'footer', label: 'Footer Designer', icon: PanelBottom },
  { id: 'buttons-forms', label: 'Buttons & Forms', icon: Square },
  { id: 'components', label: 'Components', icon: Layers },
  { id: 'homepage', label: 'Homepage Builder', icon: LayoutGrid },
  { id: 'pages', label: 'Page Layouts', icon: Layers },
  { id: 'assets', label: 'Brand Assets', icon: ImageIcon },
  { id: 'responsive', label: 'Responsive', icon: Monitor },
  { id: 'custom-css', label: 'Custom CSS', icon: Code2 },
  { id: 'history', label: 'Version History', icon: History },
];

function ColorField({
  label,
  value,
  onChange,
  contrastAgainst,
}: {
  label: string;
  value: string;
  onChange: (nextHex: string) => void;
  contrastAgainst?: string;
}) {
  const rgb = hexToRgb(value);
  const ratio = contrastAgainst ? getContrastRatio(value, contrastAgainst) : null;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-medium text-slate-300 truncate">{label}</label>
        {ratio !== null && (
          <span
            className={`text-[10px] tabular-nums font-medium ${
              ratio >= 4.5 ? 'text-emerald-400' : ratio >= 3 ? 'text-amber-400' : 'text-rose-400'
            }`}
            title="WCAG contrast ratio"
          >
            {ratio}:1
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="color"
          value={isValidHexColor(value) ? value : '#000000'}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          aria-label={`${label} color picker`}
          className="w-9 h-9 rounded-lg border border-white/15 bg-transparent cursor-pointer shrink-0 p-0.5"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label} HEX value`}
          className="flex-1 min-w-0 h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs font-mono text-white uppercase"
        />
      </div>
      {rgb && (
        <div className="flex items-center gap-1 text-[10px] text-slate-400 font-mono">
          <span>RGB</span>
          {(['r', 'g', 'b'] as const).map((ch) => (
            <input
              key={ch}
              type="number"
              min={0}
              max={255}
              value={rgb[ch]}
              onChange={(e) => {
                const n = Math.max(0, Math.min(255, Number(e.target.value) || 0));
                onChange(
                  rgbToHex(
                    ch === 'r' ? n : rgb.r,
                    ch === 'g' ? n : rgb.g,
                    ch === 'b' ? n : rgb.b,
                  ),
                );
              }}
              aria-label={`${label} ${ch.toUpperCase()}`}
              className="w-12 h-6 px-1 rounded bg-[#0B0D10] border border-white/10 text-[10px] text-center text-slate-200 tabular-nums"
            />
          ))}
        </div>
      )}
    </div>
  );
}

const ASSET_SLOTS: Array<{
  key: keyof SiteThemeConfig['assets'];
  label: string;
  description: string;
  folder: 'photos' | 'avatars';
  maxDim: number;
}> = [
  { key: 'logoUrl', label: 'Primary Website Logo', description: 'Header & footer brand mark (PNG/WebP/JPG)', folder: 'avatars', maxDim: 600 },
  { key: 'altLogoUrl', label: 'Alternative Logo (Light/Dark)', description: 'Optional alternate surface logo', folder: 'avatars', maxDim: 600 },
  { key: 'faviconUrl', label: 'Favicon', description: 'Browser tab icon (square image)', folder: 'avatars', maxDim: 256 },
  { key: 'heroBgUrl', label: 'Homepage Hero Background', description: 'Wide banner behind vehicle search', folder: 'photos', maxDim: 1600 },
  { key: 'sectionBgUrl', label: 'Section Background Texture', description: 'Optional subtle background graphic', folder: 'photos', maxDim: 1400 },
  { key: 'defaultArticleImageUrl', label: 'Default Article Image', description: 'Fallback cover for articles without photos', folder: 'photos', maxDim: 1200 },
  { key: 'defaultGuideImageUrl', label: 'Default Repair Guide Image', description: 'Fallback card image for guides', folder: 'photos', maxDim: 1200 },
  { key: 'defaultVehicleImageUrl', label: 'Default Vehicle Image', description: 'Fallback vehicle card thumbnail', folder: 'photos', maxDim: 1000 },
  { key: 'promoBannerImageUrl', label: 'Promotional Graphic', description: 'Optional promo banner artwork', folder: 'photos', maxDim: 1400 },
  { key: 'ogImageUrl', label: 'Social Sharing Image (OG)', description: '1200×630 social preview thumbnail', folder: 'photos', maxDim: 1200 },
];

export function AdminThemeManagerPanel({
  adminUid,
  adminName,
  sampleGuides = [],
  sampleArticles = [],
  onPreviewLiveSite,
}: AdminThemeManagerPanelProps) {
  const {
    publishedTheme,
    pageLayouts,
    updatePublishedThemeInMemory,
    updatePageLayoutInMemory,
    startDraftPreview,
    isDraftPreviewing,
    stopDraftPreview,
  } = useThemeManager();

  const [tab, setTab] = useState<ThemeManagerTab>('presets');
  const [tabFilter, setTabFilter] = useState('');
  const [device, setDevice] = useState<ThemePreviewDevice>('desktop');
  const [previewPage, setPreviewPage] = useState<PreviewPageKey>('home');

  // Undo / Redo state
  const [draft, setDraft] = useState<SiteThemeConfig>(() =>
    deepMergeThemeConfig(publishedTheme || DEFAULT_THEME_CONFIG),
  );
  const [past, setPast] = useState<SiteThemeConfig[]>([]);
  const [future, setFuture] = useState<SiteThemeConfig[]>([]);
  const [lastSavedJson, setLastSavedJson] = useState(() =>
    JSON.stringify(deepMergeThemeConfig(publishedTheme || DEFAULT_THEME_CONFIG)),
  );

  // Selected sub-items
  const [selectedComponent, setSelectedComponent] = useState<ThemeComponentKey>('guideCard');
  const [selectedPageId, setSelectedPageId] = useState<ThemePageLayoutId>('home');
  const [editingPageLayout, setEditingPageLayout] = useState<ThemePageLayoutConfig | null>(null);
  const [draggedSectionIdx, setDraggedSectionIdx] = useState<number | null>(null);

  // Persistence & UI state
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishSummaryNote, setPublishSummaryNote] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Saved presets & versions
  const [customPresets, setCustomPresets] = useState<SavedThemePresetDoc[]>([]);
  const [versions, setVersions] = useState<ThemeVersionSnapshotDoc[]>([]);
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetDesc, setNewPresetDesc] = useState('');
  const [renamingPresetId, setRenamingPresetId] = useState<string | null>(null);
  const [renamingPresetName, setRenamingPresetName] = useState('');
  const [uploadingAssetKey, setUploadingAssetKey] = useState<string | null>(null);

  const importFileRef = useRef<HTMLInputElement | null>(null);

  // Load draft, saved custom presets, and version history once
  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const [loadedDraft, loadedPresets, loadedVersions] = await Promise.all([
          fetchDraftTheme().catch(() => null),
          fetchSavedThemePresets().catch(() => []),
          fetchThemeVersionHistory().catch(() => []),
        ]);
        if (!active) return;
        const base = deepMergeThemeConfig(loadedDraft || publishedTheme || DEFAULT_THEME_CONFIG);
        setDraft(base);
        setLastSavedJson(JSON.stringify(base));
        setCustomPresets(loadedPresets);
        setVersions(loadedVersions);
        loadThemeGoogleFonts(base);
      } finally {
        if (active) setLoadingInitial(false);
      }
    }
    void hydrate();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync fonts in live preview whenever selected font changes
  useEffect(() => {
    loadThemeGoogleFonts(draft);
  }, [draft.typography.headingFontId, draft.typography.bodyFontId, draft.typography.monoFontId]);

  // Sync selected page layout editor
  useEffect(() => {
    const found = pageLayouts.find((p) => p.id === selectedPageId);
    setEditingPageLayout(found ? structuredClone(found) : null);
  }, [selectedPageId, pageLayouts]);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(draft) !== lastSavedJson,
    [draft, lastSavedJson],
  );

  const diffFromPublished = useMemo(
    () => summarizeThemeDiff(deepMergeThemeConfig(publishedTheme || DEFAULT_THEME_CONFIG), draft),
    [publishedTheme, draft],
  );

  const cssValidation = useMemo(
    () => validateCustomCss(draft.customCss.css),
    [draft.customCss.css],
  );

  function flashStatus(msg: string) {
    setStatusMsg(msg);
    setErrorMsg(null);
    setTimeout(() => {
      setStatusMsg((curr) => (curr === msg ? null : curr));
    }, 4500);
  }

  function mutateDraft(updater: (prev: SiteThemeConfig) => SiteThemeConfig) {
    setDraft((prev) => {
      const next = updater(prev);
      setPast((h) => [...h.slice(-39), prev]);
      setFuture([]);
      return next;
    });
  }

  function handleUndo() {
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    setPast((h) => h.slice(0, -1));
    setFuture((f) => [draft, ...f.slice(0, 39)]);
    setDraft(prev);
  }

  function handleRedo() {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((h) => [...h.slice(-39), draft]);
    setDraft(next);
  }

  async function handleSaveDraft() {
    setErrorMsg(null);
    setBusyAction('save-draft');
    try {
      const saved = await saveDraftTheme(draft, adminUid);
      setLastSavedJson(JSON.stringify(deepMergeThemeConfig(saved)));
      flashStatus('Draft saved to Firestore. The live public website was not changed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save draft.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handlePublish() {
    setErrorMsg(null);
    if (draft.customCss.enabled && !cssValidation.valid) {
      setErrorMsg(`Fix custom CSS errors before publishing: ${cssValidation.errors[0]}`);
      return;
    }
    setBusyAction('publish');
    try {
      const summary =
        publishSummaryNote.trim() ||
        (diffFromPublished.length > 0 ? diffFromPublished.join(', ') : 'Theme republished');
      const { published, version } = await publishThemeConfig(draft, adminUid, adminName, summary);
      updatePublishedThemeInMemory(published);
      setDraft(published);
      setLastSavedJson(JSON.stringify(published));
      setVersions((prev) => [version, ...prev].slice(0, 25));
      setShowPublishModal(false);
      setPublishSummaryNote('');
      flashStatus('Theme published live across WrenchItGuide. Previous version archived.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to publish theme.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveCustomPreset(kind: 'theme' | 'palette') {
    const cleanName = newPresetName.trim();
    if (cleanName.length < 2) {
      setErrorMsg('Enter a name (at least 2 characters) before saving.');
      return;
    }
    setBusyAction('save-preset');
    try {
      const payload = kind === 'palette' ? { colors: draft.colors, mode: draft.mode } : draft;
      const saved = await saveCustomThemePreset({
        name: cleanName,
        description: newPresetDesc.trim() || (kind === 'palette' ? 'Saved custom color palette' : 'Saved custom theme'),
        kind,
        payload,
        adminUid,
      });
      setCustomPresets((prev) => [saved, ...prev]);
      setNewPresetName('');
      setNewPresetDesc('');
      flashStatus(`Saved custom ${kind} "${saved.name}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save preset.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDuplicateCustomPreset(preset: SavedThemePresetDoc) {
    try {
      const parsed = JSON.parse(preset.configJson) as Partial<SiteThemeConfig>;
      const saved = await saveCustomThemePreset({
        name: `${preset.name} Copy`.slice(0, 80),
        description: preset.description,
        kind: preset.kind,
        payload: parsed,
        adminUid,
      });
      setCustomPresets((prev) => [saved, ...prev]);
      flashStatus(`Duplicated "${preset.name}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not duplicate preset.');
    }
  }

  async function handleRenameCustomPreset(preset: SavedThemePresetDoc) {
    if (renamingPresetName.trim().length < 2) return;
    try {
      const parsed = JSON.parse(preset.configJson) as Partial<SiteThemeConfig>;
      const updated = await saveCustomThemePreset({
        id: preset.id,
        name: renamingPresetName.trim(),
        description: preset.description,
        kind: preset.kind,
        payload: parsed,
        adminUid,
      });
      setCustomPresets((prev) => prev.map((p) => (p.id === preset.id ? updated : p)));
      setRenamingPresetId(null);
      flashStatus(`Renamed theme to "${updated.name}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not rename theme.');
    }
  }

  async function handleDeleteCustomPreset(id: string) {
    try {
      await deleteCustomThemePreset(id);
      setCustomPresets((prev) => prev.filter((p) => p.id !== id));
      flashStatus('Deleted custom theme preset.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete preset.');
    }
  }

  async function handleUploadAsset(
    key: keyof SiteThemeConfig['assets'],
    file: File,
    folder: 'photos' | 'avatars',
    maxDim: number,
  ) {
    setErrorMsg(null);
    setUploadingAssetKey(key);
    try {
      const url = await uploadRepairPhoto(file, { folder, maxDimension: maxDim });
      mutateDraft((prev) => ({
        ...prev,
        assets: { ...prev.assets, [key]: url },
        ...(key === 'heroBgUrl'
          ? { homepage: { ...prev.homepage, heroImageUrl: url } }
          : {}),
      }));
      flashStatus('Asset uploaded and optimized. Save Draft or Publish to apply live.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload asset.');
    } finally {
      setUploadingAssetKey(null);
    }
  }

  async function handleSavePageLayout() {
    if (!editingPageLayout) return;
    setBusyAction('save-page');
    try {
      const saved = await savePageLayoutConfig(editingPageLayout, adminUid);
      updatePageLayoutInMemory(saved);
      flashStatus(`Saved layout settings for "${saved.label}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save page layout.');
    } finally {
      setBusyAction(null);
    }
  }

  function handleRestoreVersionToDraft(ver: ThemeVersionSnapshotDoc) {
    try {
      const parsed = JSON.parse(ver.configJson) as Partial<SiteThemeConfig>;
      const restored = deepMergeThemeConfig(parsed);
      mutateDraft(() => restored);
      flashStatus(`Loaded snapshot "${ver.label}" into draft. Review and click Publish to apply live.`);
    } catch {
      setErrorMsg('Could not parse this theme version snapshot.');
    }
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wrenchitguide-theme-${draft.presetId || 'custom'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashStatus('Exported theme configuration JSON.');
  }

  function handleImportJson(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as Partial<SiteThemeConfig>;
        mutateDraft(() => deepMergeThemeConfig(parsed));
        flashStatus('Imported theme JSON into draft. Review before publishing.');
      } catch {
        setErrorMsg('Invalid theme JSON file.');
      }
    };
    reader.readAsText(file);
  }

  function moveHomepageSection(index: number, delta: number) {
    const list = [...draft.homepage.sections].sort((a, b) => a.order - b.order);
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const [moved] = list.splice(index, 1);
    list.splice(target, 0, moved);
    const reindexed = list.map((item, idx) => ({ ...item, order: idx }));
    mutateDraft((prev) => ({
      ...prev,
      homepage: { ...prev.homepage, sections: reindexed },
    }));
  }

  function reorderHomepageSection(fromIdx: number, toIdx: number) {
    if (fromIdx === toIdx) return;
    const list = [...draft.homepage.sections].sort((a, b) => a.order - b.order);
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    const reindexed = list.map((item, idx) => ({ ...item, order: idx }));
    mutateDraft((prev) => ({
      ...prev,
      homepage: { ...prev.homepage, sections: reindexed },
    }));
  }

  const filteredTabs = NAV_TABS.filter((item) =>
    item.label.toLowerCase().includes(tabFilter.trim().toLowerCase()),
  );

  const activeCompStyle = draft.components[selectedComponent];
  const sortedHomeSections = useMemo(
    () => [...draft.homepage.sections].sort((a, b) => a.order - b.order),
    [draft.homepage.sections],
  );

  return (
    <div className="space-y-4 pb-10">
      {/* Top Action Bar */}
      <div className="bg-[#131720] border border-white/10 rounded-2xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-white tracking-tight">
              Website Theme &amp; Design Manager
            </h2>
            <span className="text-xs text-slate-400">
              {hasUnsavedChanges
                ? 'Unsaved draft changes'
                : publishedTheme
                  ? `Active: ${publishedTheme.name}`
                  : 'Default theme'}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Customize colors, fonts, header, footer, components, and layouts with live preview before publishing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Device Viewport Selector */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0B0D10] border border-white/10">
            {([
              { id: 'desktop', icon: Monitor, label: 'Desktop' },
              { id: 'tablet', icon: Tablet, label: 'Tablet' },
              { id: 'mobile', icon: Smartphone, label: 'Mobile' },
            ] as const).map((d) => {
              const Icon = d.icon;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDevice(d.id)}
                  title={`${d.label} preview`}
                  aria-label={`${d.label} preview`}
                  className={`p-2 rounded-md cursor-pointer transition-colors ${
                    device === d.id
                      ? 'bg-[#1D2432] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={past.length === 0}
            onClick={handleUndo}
            title="Undo"
            aria-label="Undo change"
            className="p-2 rounded-lg bg-[#0B0D10] border border-white/10 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={future.length === 0}
            onClick={handleRedo}
            title="Redo"
            aria-label="Redo change"
            className="p-2 rounded-lg bg-[#0B0D10] border border-white/10 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (isDraftPreviewing) {
                stopDraftPreview();
                flashStatus('Exited full-site draft preview.');
              } else {
                startDraftPreview(draft);
                onPreviewLiveSite?.();
                flashStatus('Live-site draft preview enabled. Navigate any page to inspect without publishing.');
              }
            }}
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap ${
              isDraftPreviewing
                ? 'bg-blue-500/20 border-blue-500/45 text-blue-200'
                : 'bg-[#0B0D10] border-white/10 text-slate-200 hover:border-white/25'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {isDraftPreviewing ? 'Exit Site Preview' : 'Preview on Live Site'}
          </button>

          <button
            type="button"
            disabled={busyAction === 'save-draft'}
            onClick={() => void handleSaveDraft()}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#1D2432] hover:bg-[#273145] disabled:opacity-50 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
          >
            {busyAction === 'save-draft' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5 text-emerald-400" />
            )}
            Save Draft
          </button>

          {showResetConfirm ? (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  mutateDraft(() => getDefaultThemeSnapshot());
                  setShowResetConfirm(false);
                  flashStatus('Draft reset to default Automotive Performance settings.');
                }}
                className="min-h-[36px] px-3 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="min-h-[36px] px-2.5 rounded-lg border border-white/10 text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-[#0B0D10] border border-white/10 hover:border-white/25 text-xs text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowPublishModal((v) => !v)}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-4 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-xs font-semibold text-slate-950 cursor-pointer whitespace-nowrap"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Publish Theme
          </button>
        </div>
      </div>

      {/* Inline Publish Confirmation & Summary */}
      {showPublishModal && (
        <div className="bg-[#131720] border border-[#F97316]/40 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white">Review Changes Before Publishing Live</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Publishing updates the live WrenchItGuide website immediately and saves a rollback snapshot in Version History.
              </p>
            </div>
          </div>

          <div className="text-xs bg-[#0B0D10] border border-white/10 rounded-xl p-3 space-y-1">
            <div className="font-semibold text-slate-200">
              Changed areas ({diffFromPublished.length}):
            </div>
            <div className="text-slate-300">
              {diffFromPublished.length > 0
                ? diffFromPublished.join(' · ')
                : 'No visual differences detected from the currently published theme.'}
            </div>
          </div>

          <input
            type="text"
            value={publishSummaryNote}
            onChange={(e) => setPublishSummaryNote(e.target.value)}
            placeholder="Optional version note (e.g., Brighter mobile contrast and updated footer)"
            className="w-full h-10 px-3 rounded-xl bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyAction === 'publish'}
              onClick={() => void handlePublish()}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
            >
              {busyAction === 'publish' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              Confirm &amp; Publish Live
            </button>
            <button
              type="button"
              onClick={() => setShowPublishModal(false)}
              className="min-h-[38px] px-3.5 rounded-xl border border-white/10 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {statusMsg && (
        <div role="status" className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {loadingInitial ? (
        <div className="bg-[#131720] border border-white/10 rounded-2xl p-10 flex items-center justify-center gap-2 text-sm text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-[#F97316]" />
          Loading Theme Manager workspace...
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left Settings Sidebar */}
          <div className="xl:col-span-5 bg-[#131720] border border-white/10 rounded-2xl overflow-hidden flex flex-col max-h-[82vh]">
            {/* Tab Navigation Strip */}
            <div className="p-3 border-b border-white/10 space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={tabFilter}
                  onChange={(e) => setTabFilter(e.target.value)}
                  placeholder="Filter design sections..."
                  className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                {filteredTabs.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#F97316]/15 border border-[#F97316]/50 text-[#FDBA74]'
                          : 'bg-[#0B0D10] border border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Control Panel Body */}
            <div className="p-4 overflow-y-auto space-y-5 flex-1 text-xs">
              {/* 1. PRESETS & CUSTOM THEMES */}
              {tab === 'presets' && (
                <div className="space-y-5">
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-semibold text-white">Built-In Automotive Presets</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {BUILT_IN_THEME_PRESETS.map((preset) => {
                        const selected = draft.presetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              mutateDraft((prev) => ({
                                ...prev,
                                presetId: preset.id,
                                name: preset.name,
                                mode: preset.mode,
                                colors: { ...preset.colors },
                                footer: {
                                  ...prev.footer,
                                  bgColor: preset.colors.bgCanvas,
                                  textColor: preset.colors.textMuted,
                                  headingColor: preset.colors.textHeading,
                                  linkColor: preset.colors.textSecondary,
                                },
                                header: {
                                  ...prev.header,
                                  mobileMenuBg: preset.colors.bgCard,
                                },
                                buttonsForms: {
                                  ...prev.buttonsForms,
                                  inputBg: preset.colors.bgCanvas,
                                  inputBorder: preset.colors.borderColor,
                                  inputText: preset.colors.textMain,
                                  labelColor: preset.colors.textSecondary,
                                  focusRingColor: preset.colors.focusOutline,
                                },
                              }));
                              flashStatus(`Applied "${preset.name}" preset to draft.`);
                            }}
                            className={`text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                              selected
                                ? 'bg-[#F97316]/12 border-[#F97316]'
                                : 'bg-[#0B0D10] border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              {preset.swatches.map((hex, i) => (
                                <span
                                  key={i}
                                  className="w-4 h-4 rounded-sm border border-white/20"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                              <span className="ml-auto text-[10px] text-slate-400 uppercase">
                                {preset.mode}
                              </span>
                            </div>
                            <div className="font-semibold text-white">{preset.name}</div>
                            <div className="text-[11px] text-slate-400 leading-snug">
                              {preset.tagline}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Save Current as Custom Theme / Palette */}
                  <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2.5">
                    <div className="text-xs font-semibold text-white">Save Current Configuration</div>
                    <input
                      type="text"
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      placeholder="Theme or palette name"
                      className="w-full h-9 px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={newPresetDesc}
                      onChange={(e) => setNewPresetDesc(e.target.value)}
                      placeholder="Short description (optional)"
                      className="w-full h-9 px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyAction === 'save-preset'}
                        onClick={() => void handleSaveCustomPreset('theme')}
                        className="px-3 py-2 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-xs font-semibold text-slate-950 cursor-pointer"
                      >
                        Save Custom Theme
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === 'save-preset'}
                        onClick={() => void handleSaveCustomPreset('palette')}
                        className="px-3 py-2 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs font-medium text-white cursor-pointer"
                      >
                        Save Color Palette Only
                      </button>
                    </div>
                  </div>

                  {/* Custom Saved Themes List */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-white">
                      Saved Custom Themes &amp; Palettes ({customPresets.length})
                    </div>
                    {customPresets.length === 0 ? (
                      <p className="text-xs text-slate-400">No custom themes saved yet.</p>
                    ) : (
                      customPresets.map((cp) => (
                        <div
                          key={cp.id}
                          className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              {renamingPresetId === cp.id ? (
                                <div className="flex gap-1.5">
                                  <input
                                    type="text"
                                    value={renamingPresetName}
                                    onChange={(e) => setRenamingPresetName(e.target.value)}
                                    className="flex-1 h-8 px-2 rounded bg-[#131720] border border-white/15 text-xs text-white"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => void handleRenameCustomPreset(cp)}
                                    className="px-2.5 rounded bg-emerald-600 text-xs text-white cursor-pointer"
                                  >
                                    Save
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <div className="font-semibold text-white truncate">
                                    {cp.name}{' '}
                                    <span className="text-[10px] text-slate-400 font-normal">
                                      · {cp.kind}
                                    </span>
                                  </div>
                                  {cp.description && (
                                    <div className="text-[11px] text-slate-400">{cp.description}</div>
                                  )}
                                </>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  try {
                                    const parsed = JSON.parse(cp.configJson) as Partial<SiteThemeConfig>;
                                    if (cp.kind === 'palette' && parsed.colors) {
                                      mutateDraft((prev) => ({
                                        ...prev,
                                        mode: parsed.mode || prev.mode,
                                        colors: { ...prev.colors, ...parsed.colors },
                                      }));
                                    } else {
                                      mutateDraft(() => deepMergeThemeConfig(parsed));
                                    }
                                    flashStatus(`Loaded "${cp.name}" into draft.`);
                                  } catch {
                                    setErrorMsg('Could not load saved preset.');
                                  }
                                }}
                                className="px-2.5 py-1 rounded bg-[#1D2432] hover:bg-[#273145] text-[11px] text-white cursor-pointer"
                              >
                                Apply
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingPresetId(cp.id);
                                  setRenamingPresetName(cp.name);
                                }}
                                className="px-2 py-1 rounded border border-white/10 text-[11px] text-slate-300 cursor-pointer"
                              >
                                Rename
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDuplicateCustomPreset(cp)}
                                title="Duplicate"
                                className="p-1.5 rounded text-slate-400 hover:text-white cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteCustomPreset(cp.id)}
                                title="Delete"
                                className="p-1.5 rounded text-slate-400 hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* 2. COLORS & BRANDING */}
              {tab === 'colors' && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white">Surface Mode</h3>
                    <div className="inline-flex p-0.5 rounded-lg bg-[#0B0D10] border border-white/10">
                      {(['dark', 'light'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => mutateDraft((prev) => ({ ...prev, mode: m }))}
                          className={`px-3 py-1 rounded-md text-xs font-medium capitalize cursor-pointer ${
                            draft.mode === m ? 'bg-[#F97316] text-slate-950' : 'text-slate-300'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  {([
                    {
                      title: 'Brand Colors',
                      fields: [
                        ['primary', 'Primary Brand'],
                        ['secondary', 'Secondary Brand'],
                        ['accent', 'Accent'],
                        ['highlight', 'Highlight'],
                      ],
                    },
                    {
                      title: 'Website Backgrounds',
                      fields: [
                        ['bgCanvas', 'Main Background'],
                        ['bgSecondary', 'Secondary Background'],
                        ['bgSection', 'Section Background'],
                        ['bgCard', 'Card Background'],
                        ['bgModal', 'Modal Background'],
                      ],
                    },
                    {
                      title: 'Typography Colors',
                      contrast: draft.colors.bgCard,
                      fields: [
                        ['textMain', 'Main Text'],
                        ['textSecondary', 'Secondary Text'],
                        ['textHeading', 'Headings'],
                        ['textLink', 'Links'],
                        ['textMuted', 'Muted Text'],
                      ],
                    },
                    {
                      title: 'Interactive Elements',
                      fields: [
                        ['primaryBtnBg', 'Primary Button BG'],
                        ['primaryBtnText', 'Primary Button Text'],
                        ['secondaryBtnBg', 'Secondary Button BG'],
                        ['secondaryBtnText', 'Secondary Button Text'],
                        ['hoverColor', 'Hover State'],
                        ['activeColor', 'Active State'],
                        ['disabledColor', 'Disabled State'],
                        ['focusOutline', 'Focus Outline'],
                      ],
                    },
                    {
                      title: 'Navigation & Dropdowns',
                      fields: [
                        ['headerBg', 'Header Background'],
                        ['navText', 'Nav Text'],
                        ['navActive', 'Active Nav Item'],
                        ['dropdownBg', 'Dropdown Background'],
                        ['dropdownText', 'Dropdown Text'],
                      ],
                    },
                    {
                      title: 'Borders & Shadows',
                      fields: [
                        ['borderColor', 'Border Color'],
                        ['borderHoverColor', 'Border Hover'],
                        ['shadowColor', 'Shadow Color'],
                      ],
                    },
                  ] as Array<{
                    title: string;
                    contrast?: string;
                    fields: Array<[keyof SiteThemeConfig['colors'], string]>;
                  }>).map((group) => (
                    <div key={group.title} className="space-y-2.5 pt-3 border-t border-white/10 first:border-t-0 first:pt-0">
                      <h4 className="text-xs font-semibold text-white">{group.title}</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {group.fields.map(([k, lbl]) => (
                          <ColorField
                            key={k}
                            label={lbl}
                            value={draft.colors[k]}
                            contrastAgainst={
                              k === 'primaryBtnText'
                                ? draft.colors.primaryBtnBg
                                : k === 'secondaryBtnText'
                                  ? draft.colors.secondaryBtnBg
                                  : group.contrast
                            }
                            onChange={(nextHex) =>
                              mutateDraft((prev) => ({
                                ...prev,
                                colors: { ...prev.colors, [k]: nextHex },
                              }))
                            }
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 3. TYPOGRAPHY */}
              {tab === 'typography' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {([
                      ['headingFontId', 'Heading Font Family'],
                      ['bodyFontId', 'Main / Body Font Family'],
                      ['monoFontId', 'Monospace / Code Font'],
                    ] as const).map(([key, label]) => (
                      <div key={key} className="space-y-1">
                        <label className="text-[11px] text-slate-300">{label}</label>
                        <select
                          value={draft.typography[key]}
                          onChange={(e) =>
                            mutateDraft((prev) => ({
                              ...prev,
                              typography: { ...prev.typography, [key]: e.target.value },
                            }))
                          }
                          className="w-full h-9 px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                        >
                          {THEME_FONT_OPTIONS.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10">
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-300">Heading Weight</label>
                      <select
                        value={draft.typography.headingWeight}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            typography: {
                              ...prev.typography,
                              headingWeight: Number(e.target.value) as 500 | 600 | 700 | 800,
                            },
                          }))
                        }
                        className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                      >
                        {[500, 600, 700, 800].map((w) => (
                          <option key={w} value={w}>{w}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-300">Body Weight</label>
                      <select
                        value={draft.typography.bodyWeight}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            typography: {
                              ...prev.typography,
                              bodyWeight: Number(e.target.value) as 400 | 500 | 600,
                            },
                          }))
                        }
                        className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                      >
                        {[400, 500, 600].map((w) => (
                          <option key={w} value={w}>{w}</option>
                        ))}
                      </select>
                    </div>

                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between">
                        <span>Line Height</span>
                        <span className="tabular-nums text-white">{draft.typography.lineHeight}</span>
                      </span>
                      <input
                        type="range"
                        min={1.2}
                        max={2}
                        step={0.05}
                        value={draft.typography.lineHeight}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            typography: { ...prev.typography, lineHeight: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#F97316]"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between">
                        <span>Letter Spacing</span>
                        <span className="tabular-nums text-white">{draft.typography.letterSpacingEm}em</span>
                      </span>
                      <input
                        type="range"
                        min={-0.04}
                        max={0.1}
                        step={0.005}
                        value={draft.typography.letterSpacingEm}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            typography: { ...prev.typography, letterSpacingEm: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#F97316]"
                      />
                    </label>

                    <label className="col-span-2 space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between">
                        <span>Paragraph Spacing</span>
                        <span className="tabular-nums text-white">{draft.typography.paragraphSpacingPx}px</span>
                      </span>
                      <input
                        type="range"
                        min={4}
                        max={32}
                        value={draft.typography.paragraphSpacingPx}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            typography: { ...prev.typography, paragraphSpacingPx: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#F97316]"
                      />
                    </label>
                  </div>

                  {/* Responsive Type Sizes */}
                  <div className="space-y-2.5 pt-3 border-t border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">
                        Sizes for {device} viewport
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Use Desktop / Tablet / Mobile buttons above
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {([
                        ['baseSizePx', 'Body Size (px)', 12, 22],
                        ['h1SizePx', 'H1 Size (px)', 22, 64],
                        ['h2SizePx', 'H2 Size (px)', 18, 44],
                        ['h3SizePx', 'H3 Size (px)', 14, 30],
                      ] as const).map(([key, label, min, max]) => (
                        <label key={key} className="space-y-1">
                          <span className="text-[11px] text-slate-300 flex justify-between">
                            <span>{label}</span>
                            <span className="tabular-nums text-white">{draft.typography[device][key]}px</span>
                          </span>
                          <input
                            type="range"
                            min={min}
                            max={max}
                            value={draft.typography[device][key]}
                            onChange={(e) =>
                              mutateDraft((prev) => ({
                                ...prev,
                                typography: {
                                  ...prev.typography,
                                  [device]: {
                                    ...prev.typography[device],
                                    [key]: Number(e.target.value),
                                  },
                                },
                              }))
                            }
                            className="w-full accent-[#F97316]"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 4. HEADER & NAVIGATION */}
              {tab === 'header' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2 space-y-1">
                      <label className="text-[11px] text-slate-300">Brand Wordmark Text</label>
                      <input
                        type="text"
                        value={draft.header.brandWordmark}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            header: { ...prev.header, brandWordmark: e.target.value },
                          }))
                        }
                        className="w-full h-9 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                      />
                    </div>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between">
                        <span>Header Height</span>
                        <span className="tabular-nums">{draft.header.heightPx}px</span>
                      </span>
                      <input
                        type="range"
                        min={48}
                        max={96}
                        value={draft.header.heightPx}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            header: { ...prev.header, heightPx: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#F97316]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between">
                        <span>Logo Size</span>
                        <span className="tabular-nums">{draft.header.logoSizePx}px</span>
                      </span>
                      <input
                        type="range"
                        min={16}
                        max={38}
                        value={draft.header.logoSizePx}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            header: { ...prev.header, logoSizePx: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#F97316]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between">
                        <span>Nav Spacing</span>
                        <span className="tabular-nums">{draft.header.navSpacingPx}px</span>
                      </span>
                      <input
                        type="range"
                        min={8}
                        max={40}
                        value={draft.header.navSpacingPx}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            header: { ...prev.header, navSpacingPx: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-[#F97316]"
                      />
                    </label>
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-300">Header Shadow</label>
                      <select
                        value={draft.header.shadow}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            header: { ...prev.header, shadow: e.target.value as ThemeShadowLevel },
                          }))
                        }
                        className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                      >
                        <option value="none">None</option>
                        <option value="sm">Subtle</option>
                        <option value="md">Medium</option>
                        <option value="lg">Strong</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-300">Logo Position</label>
                      <select
                        value={draft.header.logoPosition}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            header: { ...prev.header, logoPosition: e.target.value as 'left' | 'center' },
                          }))
                        }
                        className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-300">Nav Alignment</label>
                      <select
                        value={draft.header.navAlignment}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            header: { ...prev.header, navAlignment: e.target.value as 'left' | 'center' | 'right' },
                          }))
                        }
                        className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-300">Account / Auth Button</label>
                      <select
                        value={draft.header.authBtnStyle}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            header: { ...prev.header, authBtnStyle: e.target.value as 'solid' | 'outline' },
                          }))
                        }
                        className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white"
                      >
                        <option value="solid">Solid Fill</option>
                        <option value="outline">Outline</option>
                      </select>
                    </div>
                    <ColorField
                      label="Mobile Menu Background"
                      value={draft.header.mobileMenuBg}
                      onChange={(v) =>
                        mutateDraft((prev) => ({
                          ...prev,
                          header: { ...prev.header, mobileMenuBg: v },
                        }))
                      }
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                    {([
                      ['sticky', 'Sticky Header'],
                      ['showSearchButton', 'Show Search Button'],
                      ['showThemeToggle', 'Show Theme Toggle'],
                      ['showBrandText', 'Show Brand Text'],
                    ] as const).map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.header[key]}
                          onChange={(e) =>
                            mutateDraft((prev) => ({
                              ...prev,
                              header: { ...prev.header, [key]: e.target.checked },
                            }))
                          }
                          className="accent-[#F97316]"
                        />
                        {label}
                      </label>
                    ))}
                  </div>

                  <div className="space-y-2 pt-3 border-t border-white/10">
                    <div className="text-xs font-semibold text-white">
                      Navigation Menu Items (Hide/Show &amp; Reorder)
                    </div>
                    {[...draft.header.navItems]
                      .sort((a, b) => a.order - b.order)
                      .map((item, idx, arr) => (
                        <div key={item.id} className="flex items-center gap-2 p-2 rounded-lg bg-[#0B0D10] border border-white/10">
                          <button
                            type="button"
                            onClick={() =>
                              mutateDraft((prev) => ({
                                ...prev,
                                header: {
                                  ...prev.header,
                                  navItems: prev.header.navItems.map((n) =>
                                    n.id === item.id ? { ...n, visible: !n.visible } : n,
                                  ),
                                },
                              }))
                            }
                            aria-label={item.visible ? 'Hide nav item' : 'Show nav item'}
                            className="p-1 text-slate-300 hover:text-white cursor-pointer"
                          >
                            {item.visible ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5 text-slate-500" />}
                          </button>
                          <input
                            type="text"
                            value={item.label}
                            onChange={(e) =>
                              mutateDraft((prev) => ({
                                ...prev,
                                header: {
                                  ...prev.header,
                                  navItems: prev.header.navItems.map((n) =>
                                    n.id === item.id ? { ...n, label: e.target.value } : n,
                                  ),
                                },
                              }))
                            }
                            className="flex-1 h-8 px-2 rounded bg-[#131720] border border-white/10 text-xs text-white"
                          />
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const next = [...arr];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              mutateDraft((prev) => ({
                                ...prev,
                                header: {
                                  ...prev.header,
                                  navItems: next.map((n, i) => ({ ...n, order: i })),
                                },
                              }));
                            }}
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === arr.length - 1}
                            onClick={() => {
                              const next = [...arr];
                              [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                              mutateDraft((prev) => ({
                                ...prev,
                                header: {
                                  ...prev.header,
                                  navItems: next.map((n, i) => ({ ...n, order: i })),
                                },
                              }));
                            }}
                            className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* 5. FOOTER DESIGNER */}
              {tab === 'footer' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <ColorField label="Footer Background" value={draft.footer.bgColor} onChange={(v) => mutateDraft((p) => ({ ...p, footer: { ...p.footer, bgColor: v } }))} />
                    <ColorField label="Footer Text" value={draft.footer.textColor} onChange={(v) => mutateDraft((p) => ({ ...p, footer: { ...p.footer, textColor: v } }))} />
                    <ColorField label="Footer Headings" value={draft.footer.headingColor} onChange={(v) => mutateDraft((p) => ({ ...p, footer: { ...p.footer, headingColor: v } }))} />
                    <ColorField label="Footer Links" value={draft.footer.linkColor} onChange={(v) => mutateDraft((p) => ({ ...p, footer: { ...p.footer, linkColor: v } }))} />
                  </div>
                  <div className="space-y-2">
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-300">Tagline</span>
                      <input type="text" value={draft.footer.tagline} onChange={(e) => mutateDraft((p) => ({ ...p, footer: { ...p.footer, tagline: e.target.value } }))} className="w-full h-9 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white" />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-300">Copyright Text</span>
                      <input type="text" value={draft.footer.copyrightText} onChange={(e) => mutateDraft((p) => ({ ...p, footer: { ...p.footer, copyrightText: e.target.value } }))} className="w-full h-9 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white" />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between">
                        <span>Vertical Padding</span>
                        <span className="tabular-nums">{draft.footer.paddingYPx}px</span>
                      </span>
                      <input type="range" min={16} max={72} value={draft.footer.paddingYPx} onChange={(e) => mutateDraft((p) => ({ ...p, footer: { ...p.footer, paddingYPx: Number(e.target.value) } }))} className="w-full accent-[#F97316]" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300">Alignment</span>
                      <select value={draft.footer.alignment} onChange={(e) => mutateDraft((p) => ({ ...p, footer: { ...p.footer, alignment: e.target.value as 'left' | 'center' | 'split' } }))} className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white">
                        <option value="split">Split Columns</option>
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                      </select>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                    {([
                      ['showLogo', 'Show Logo'],
                      ['showSocial', 'Show Social Icons'],
                      ['showNewsletter', 'Show Newsletter'],
                      ['showSafetyNotice', 'Show Safety Notice'],
                    ] as const).map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                        <input type="checkbox" checked={draft.footer[key]} onChange={(e) => mutateDraft((p) => ({ ...p, footer: { ...p.footer, [key]: e.target.checked } }))} className="accent-[#F97316]" />
                        {label}
                      </label>
                    ))}
                  </div>
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <div className="text-xs font-semibold text-white">Social Links</div>
                    {(['youtube', 'instagram', 'facebook', 'x'] as const).map((net) => (
                      <input
                        key={net}
                        type="url"
                        value={draft.footer.socialLinks[net]}
                        onChange={(e) =>
                          mutateDraft((p) => ({
                            ...p,
                            footer: { ...p.footer, socialLinks: { ...p.footer.socialLinks, [net]: e.target.value } },
                          }))
                        }
                        placeholder={`https://${net}.com/...`}
                        className="w-full h-8 px-2.5 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white placeholder:text-slate-500"
                      />
                    ))}
                  </div>
                  <div className="space-y-3 pt-2 border-t border-white/10">
                    <div className="text-xs font-semibold text-white">Footer Columns &amp; Links</div>
                    {draft.footer.columns.map((col, colIdx) => (
                      <div key={col.id} className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={col.visible}
                            onChange={(e) =>
                              mutateDraft((p) => ({
                                ...p,
                                footer: {
                                  ...p.footer,
                                  columns: p.footer.columns.map((cItem, i) =>
                                    i === colIdx ? { ...cItem, visible: e.target.checked } : cItem,
                                  ),
                                },
                              }))
                            }
                            className="accent-[#F97316]"
                          />
                          <input
                            type="text"
                            value={col.heading}
                            onChange={(e) =>
                              mutateDraft((p) => ({
                                ...p,
                                footer: {
                                  ...p.footer,
                                  columns: p.footer.columns.map((cItem, i) =>
                                    i === colIdx ? { ...cItem, heading: e.target.value } : cItem,
                                  ),
                                },
                              }))
                            }
                            className="flex-1 h-8 px-2 rounded bg-[#131720] border border-white/10 text-xs font-semibold text-white"
                          />
                        </div>
                        {col.links.map((lnk, lnkIdx) => (
                          <div key={lnk.id} className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={lnk.visible}
                              onChange={(e) =>
                                mutateDraft((p) => ({
                                  ...p,
                                  footer: {
                                    ...p.footer,
                                    columns: p.footer.columns.map((cItem, i) =>
                                      i === colIdx
                                        ? {
                                            ...cItem,
                                            links: cItem.links.map((l, j) =>
                                              j === lnkIdx ? { ...l, visible: e.target.checked } : l,
                                            ),
                                          }
                                        : cItem,
                                    ),
                                  },
                                }))
                              }
                              className="accent-[#F97316]"
                            />
                            <input
                              type="text"
                              value={lnk.label}
                              onChange={(e) =>
                                mutateDraft((p) => ({
                                  ...p,
                                  footer: {
                                    ...p.footer,
                                    columns: p.footer.columns.map((cItem, i) =>
                                      i === colIdx
                                        ? {
                                            ...cItem,
                                            links: cItem.links.map((l, j) =>
                                              j === lnkIdx ? { ...l, label: e.target.value } : l,
                                            ),
                                          }
                                        : cItem,
                                    ),
                                  },
                                }))
                              }
                              className="w-28 h-7 px-2 rounded bg-[#131720] border border-white/10 text-[11px] text-white"
                            />
                            <input
                              type="text"
                              value={lnk.href}
                              onChange={(e) =>
                                mutateDraft((p) => ({
                                  ...p,
                                  footer: {
                                    ...p.footer,
                                    columns: p.footer.columns.map((cItem, i) =>
                                      i === colIdx
                                        ? {
                                            ...cItem,
                                            links: cItem.links.map((l, j) =>
                                              j === lnkIdx ? { ...l, href: e.target.value } : l,
                                            ),
                                          }
                                        : cItem,
                                    ),
                                  },
                                }))
                              }
                              className="flex-1 min-w-0 h-7 px-2 rounded bg-[#131720] border border-white/10 text-[11px] font-mono text-slate-300"
                            />
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            mutateDraft((p) => ({
                              ...p,
                              footer: {
                                ...p.footer,
                                columns: p.footer.columns.map((cItem, i) =>
                                  i === colIdx
                                    ? {
                                        ...cItem,
                                        links: [
                                          ...cItem.links,
                                          {
                                            id: `fl-${Date.now()}`,
                                            label: 'New Link',
                                            href: '/',
                                            visible: true,
                                          },
                                        ],
                                      }
                                    : cItem,
                                ),
                              },
                            }))
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Add link
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 6. BUTTONS & FORMS */}
              {tab === 'buttons-forms' && (
                <div className="space-y-4">
                  <div className="text-xs font-semibold text-white">Button Controls</div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300">Shape</span>
                      <select value={draft.buttonsForms.buttonShape} onChange={(e) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, buttonShape: e.target.value as 'rounded' | 'sharp' | 'pill' } }))} className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white">
                        <option value="rounded">Rounded</option>
                        <option value="sharp">Sharp</option>
                        <option value="pill">Pill</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300">Hover Animation</span>
                      <select value={draft.buttonsForms.buttonHoverAnim} onChange={(e) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, buttonHoverAnim: e.target.value as 'none' | 'lift' | 'brighten' } }))} className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white">
                        <option value="brighten">Brighten</option>
                        <option value="lift">Subtle Lift</option>
                        <option value="none">None</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between"><span>Height</span><span>{draft.buttonsForms.buttonHeightPx}px</span></span>
                      <input type="range" min={32} max={56} value={draft.buttonsForms.buttonHeightPx} onChange={(e) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, buttonHeightPx: Number(e.target.value) } }))} className="w-full accent-[#F97316]" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between"><span>Corner Radius</span><span>{draft.buttonsForms.buttonRadiusPx}px</span></span>
                      <input type="range" min={0} max={28} value={draft.buttonsForms.buttonRadiusPx} onChange={(e) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, buttonRadiusPx: Number(e.target.value) } }))} className="w-full accent-[#F97316]" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between"><span>Padding X</span><span>{draft.buttonsForms.buttonPaddingXPx}px</span></span>
                      <input type="range" min={8} max={36} value={draft.buttonsForms.buttonPaddingXPx} onChange={(e) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, buttonPaddingXPx: Number(e.target.value) } }))} className="w-full accent-[#F97316]" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300">Shadow</span>
                      <select value={draft.buttonsForms.buttonShadow} onChange={(e) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, buttonShadow: e.target.value as ThemeShadowLevel } }))} className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white">
                        <option value="none">None</option>
                        <option value="sm">Subtle</option>
                        <option value="md">Medium</option>
                        <option value="lg">Strong</option>
                      </select>
                    </label>
                  </div>

                  <div className="pt-3 border-t border-white/10 space-y-3">
                    <div className="text-xs font-semibold text-white">Form Input Controls</div>
                    <div className="grid grid-cols-2 gap-3">
                      <ColorField label="Input Background" value={draft.buttonsForms.inputBg} onChange={(v) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, inputBg: v } }))} />
                      <ColorField label="Input Border" value={draft.buttonsForms.inputBorder} onChange={(v) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, inputBorder: v } }))} />
                      <ColorField label="Input Text" value={draft.buttonsForms.inputText} contrastAgainst={draft.buttonsForms.inputBg} onChange={(v) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, inputText: v } }))} />
                      <ColorField label="Placeholder" value={draft.buttonsForms.placeholderColor} onChange={(v) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, placeholderColor: v } }))} />
                      <ColorField label="Focus Ring" value={draft.buttonsForms.focusRingColor} onChange={(v) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, focusRingColor: v } }))} />
                      <ColorField label="Label Color" value={draft.buttonsForms.labelColor} onChange={(v) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, labelColor: v } }))} />
                      <ColorField label="Error Message" value={draft.buttonsForms.errorColor} onChange={(v) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, errorColor: v } }))} />
                      <ColorField label="Success Message" value={draft.buttonsForms.successColor} onChange={(v) => mutateDraft((p) => ({ ...p, buttonsForms: { ...p.buttonsForms, successColor: v } }))} />
                    </div>
                  </div>
                </div>
              )}

              {/* 7. REUSABLE COMPONENTS */}
              {tab === 'components' && (
                <div className="space-y-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-white">Select Component to Style</span>
                    <select
                      value={selectedComponent}
                      onChange={(e) => setSelectedComponent(e.target.value as ThemeComponentKey)}
                      className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/15 text-xs text-white"
                    >
                      {Object.entries(THEME_COMPONENT_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between"><span>Corner Radius</span><span>{activeCompStyle.radiusPx}px</span></span>
                      <input type="range" min={0} max={32} value={activeCompStyle.radiusPx} onChange={(e) => mutateDraft((p) => ({ ...p, components: { ...p.components, [selectedComponent]: { ...p.components[selectedComponent], radiusPx: Number(e.target.value) } } }))} className="w-full accent-[#F97316]" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between"><span>Padding</span><span>{activeCompStyle.paddingPx}px</span></span>
                      <input type="range" min={4} max={40} value={activeCompStyle.paddingPx} onChange={(e) => mutateDraft((p) => ({ ...p, components: { ...p.components, [selectedComponent]: { ...p.components[selectedComponent], paddingPx: Number(e.target.value) } } }))} className="w-full accent-[#F97316]" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between"><span>Border Width</span><span>{activeCompStyle.borderWidth}px</span></span>
                      <input type="range" min={0} max={3} value={activeCompStyle.borderWidth} onChange={(e) => mutateDraft((p) => ({ ...p, components: { ...p.components, [selectedComponent]: { ...p.components[selectedComponent], borderWidth: Number(e.target.value) } } }))} className="w-full accent-[#F97316]" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300">Shadow</span>
                      <select value={activeCompStyle.shadow} onChange={(e) => mutateDraft((p) => ({ ...p, components: { ...p.components, [selectedComponent]: { ...p.components[selectedComponent], shadow: e.target.value as ThemeShadowLevel } } }))} className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white">
                        <option value="none">None</option>
                        <option value="sm">Subtle</option>
                        <option value="md">Medium</option>
                        <option value="lg">Strong</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300">Hover Effect</span>
                      <select value={activeCompStyle.hoverEffect} onChange={(e) => mutateDraft((p) => ({ ...p, components: { ...p.components, [selectedComponent]: { ...p.components[selectedComponent], hoverEffect: e.target.value as ThemeHoverEffect } } }))} className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white">
                        <option value="none">None</option>
                        <option value="border">Border Highlight</option>
                        <option value="lift">Card Lift</option>
                        <option value="glow">Soft Glow</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300">Image Aspect Ratio</span>
                      <select value={activeCompStyle.imageRatio} onChange={(e) => mutateDraft((p) => ({ ...p, components: { ...p.components, [selectedComponent]: { ...p.components[selectedComponent], imageRatio: e.target.value as ThemeImageRatio } } }))} className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white">
                        <option value="16/9">16:9 Wide</option>
                        <option value="16/10">16:10 Editorial</option>
                        <option value="4/3">4:3 Standard</option>
                        <option value="1/1">1:1 Square</option>
                      </select>
                    </label>
                    <label className="col-span-2 space-y-1">
                      <span className="text-[11px] text-slate-300">Background Override (optional HEX)</span>
                      <input type="text" value={activeCompStyle.bgOverride} onChange={(e) => mutateDraft((p) => ({ ...p, components: { ...p.components, [selectedComponent]: { ...p.components[selectedComponent], bgOverride: e.target.value } } }))} placeholder="Leave blank to inherit Card Background" className="w-full h-9 px-3 rounded-lg bg-[#0B0D10] border border-white/10 text-xs font-mono text-white" />
                    </label>
                  </div>
                </div>
              )}

              {/* 8. HOMEPAGE VISUAL BUILDER */}
              {tab === 'homepage' && (
                <div className="space-y-4">
                  <div className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">Hero Section</span>
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                        <input type="checkbox" checked={draft.homepage.heroEnabled} onChange={(e) => mutateDraft((p) => ({ ...p, homepage: { ...p.homepage, heroEnabled: e.target.checked } }))} className="accent-[#F97316]" />
                        Visible
                      </label>
                    </div>
                    <input type="text" value={draft.homepage.heroHeadline} onChange={(e) => mutateDraft((p) => ({ ...p, homepage: { ...p.homepage, heroHeadline: e.target.value } }))} placeholder="Hero headline" className="w-full h-9 px-3 rounded-lg bg-[#131720] border border-white/10 text-xs text-white" />
                    <textarea rows={2} value={draft.homepage.heroSubtitle} onChange={(e) => mutateDraft((p) => ({ ...p, homepage: { ...p.homepage, heroSubtitle: e.target.value } }))} placeholder="Supporting description" className="w-full p-2.5 rounded-lg bg-[#131720] border border-white/10 text-xs text-white" />
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-300">Overlay Opacity ({draft.homepage.heroOverlayOpacity}%)</span>
                        <input type="range" min={20} max={98} value={draft.homepage.heroOverlayOpacity} onChange={(e) => mutateDraft((p) => ({ ...p, homepage: { ...p.homepage, heroOverlayOpacity: Number(e.target.value) } }))} className="w-full accent-[#F97316]" />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-slate-300">Alignment</span>
                        <select value={draft.homepage.heroAlign} onChange={(e) => mutateDraft((p) => ({ ...p, homepage: { ...p.homepage, heroAlign: e.target.value as 'left' | 'center' } }))} className="w-full h-8 px-2 rounded bg-[#131720] border border-white/10 text-xs text-white">
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                        </select>
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="text" value={draft.homepage.ctaPrimaryLabel} onChange={(e) => mutateDraft((p) => ({ ...p, homepage: { ...p.homepage, ctaPrimaryLabel: e.target.value } }))} placeholder="Primary CTA" className="h-8 px-2 rounded bg-[#131720] border border-white/10 text-xs text-white" />
                      <input type="text" value={draft.homepage.ctaSecondaryLabel} onChange={(e) => mutateDraft((p) => ({ ...p, homepage: { ...p.homepage, ctaSecondaryLabel: e.target.value } }))} placeholder="Secondary CTA" className="h-8 px-2 rounded bg-[#131720] border border-white/10 text-xs text-white" />
                    </div>
                  </div>

                  {/* Promo Banner */}
                  <div className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">Promotional Banner</span>
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                        <input type="checkbox" checked={draft.homepage.promoBanner.enabled} onChange={(e) => mutateDraft((p) => ({ ...p, homepage: { ...p.homepage, promoBanner: { ...p.homepage.promoBanner, enabled: e.target.checked } } }))} className="accent-[#F97316]" />
                        Enabled
                      </label>
                    </div>
                    <input type="text" value={draft.homepage.promoBanner.text} onChange={(e) => mutateDraft((p) => ({ ...p, homepage: { ...p.homepage, promoBanner: { ...p.homepage.promoBanner, text: e.target.value } } }))} placeholder="Announcement text..." className="w-full h-8 px-2.5 rounded bg-[#131720] border border-white/10 text-xs text-white" />
                    <div className="grid grid-cols-2 gap-2">
                      <ColorField label="Banner BG" value={draft.homepage.promoBanner.bgColor} onChange={(v) => mutateDraft((p) => ({ ...p, homepage: { ...p.homepage, promoBanner: { ...p.homepage.promoBanner, bgColor: v } } }))} />
                      <ColorField label="Banner Text" value={draft.homepage.promoBanner.textColor} onChange={(v) => mutateDraft((p) => ({ ...p, homepage: { ...p.homepage, promoBanner: { ...p.homepage.promoBanner, textColor: v } } }))} />
                    </div>
                  </div>

                  {/* Reorderable Homepage Sections (Drag & Drop + Arrows) */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-white">
                      Homepage Sections (Drag to Reorder)
                    </div>
                    {sortedHomeSections.map((sec: ThemeHomepageSectionItem, idx: number) => (
                      <div
                        key={sec.id}
                        draggable
                        onDragStart={() => setDraggedSectionIdx(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (draggedSectionIdx !== null) {
                            reorderHomepageSection(draggedSectionIdx, idx);
                            setDraggedSectionIdx(null);
                          }
                        }}
                        className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2 cursor-move"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
                            <input
                              type="checkbox"
                              checked={sec.enabled}
                              onChange={(e) =>
                                mutateDraft((p) => ({
                                  ...p,
                                  homepage: {
                                    ...p.homepage,
                                    sections: p.homepage.sections.map((s) =>
                                      s.id === sec.id ? { ...s, enabled: e.target.checked } : s,
                                    ),
                                  },
                                }))
                              }
                              className="accent-[#F97316]"
                            />
                            {sec.label}
                          </label>
                          <div className="flex items-center gap-1">
                            <button type="button" disabled={idx === 0} onClick={() => moveHomepageSection(idx, -1)} className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                            <button type="button" disabled={idx === sortedHomeSections.length - 1} onClick={() => moveHomepageSection(idx, 1)} className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input type="text" value={sec.heading} onChange={(e) => mutateDraft((p) => ({ ...p, homepage: { ...p.homepage, sections: p.homepage.sections.map((s) => s.id === sec.id ? { ...s, heading: e.target.value } : s) } }))} placeholder="Heading" className="h-8 px-2 rounded bg-[#131720] border border-white/10 text-[11px] text-white" />
                          <select value={sec.columns} onChange={(e) => mutateDraft((p) => ({ ...p, homepage: { ...p.homepage, sections: p.homepage.sections.map((s) => s.id === sec.id ? { ...s, columns: Number(e.target.value) as 1 | 2 | 3 | 4 } : s) } }))} className="h-8 px-2 rounded bg-[#131720] border border-white/10 text-[11px] text-white">
                            <option value={1}>1 Column</option>
                            <option value={2}>2 Columns</option>
                            <option value={3}>3 Columns</option>
                            <option value={4}>4 Columns</option>
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 9. PAGE LAYOUT DESIGNER */}
              {tab === 'pages' && (
                <div className="space-y-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-white">Select Page Layout</span>
                    <select
                      value={selectedPageId}
                      onChange={(e) => setSelectedPageId(e.target.value as ThemePageLayoutId)}
                      className="w-full h-10 px-3 rounded-lg bg-[#0B0D10] border border-white/15 text-xs text-white"
                    >
                      {pageLayouts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  {editingPageLayout && (
                    <div className="space-y-3 p-3.5 rounded-xl bg-[#0B0D10] border border-white/10">
                      <p className="text-[11px] text-slate-400">{editingPageLayout.description}</p>
                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-300">Content Width</span>
                          <select value={editingPageLayout.contentWidth} onChange={(e) => setEditingPageLayout({ ...editingPageLayout, contentWidth: e.target.value as ThemeContentWidth })} className="w-full h-8 px-2 rounded bg-[#131720] border border-white/10 text-xs text-white">
                            <option value="narrow">Narrow</option>
                            <option value="default">Default</option>
                            <option value="wide">Wide</option>
                            <option value="full">Full Width</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-300">Grid Columns</span>
                          <select value={editingPageLayout.columns} onChange={(e) => setEditingPageLayout({ ...editingPageLayout, columns: Number(e.target.value) as 1 | 2 | 3 | 4 })} className="w-full h-8 px-2 rounded bg-[#131720] border border-white/10 text-xs text-white">
                            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} Col</option>)}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-300">Image Placement</span>
                          <select value={editingPageLayout.imagePlacement} onChange={(e) => setEditingPageLayout({ ...editingPageLayout, imagePlacement: e.target.value as 'top' | 'left' | 'right' | 'hidden' })} className="w-full h-8 px-2 rounded bg-[#131720] border border-white/10 text-xs text-white">
                            <option value="top">Top</option>
                            <option value="left">Left</option>
                            <option value="right">Right</option>
                            <option value="hidden">Hidden</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-300 flex justify-between"><span>Spacing</span><span>{editingPageLayout.sectionGapPx}px</span></span>
                          <input type="range" min={8} max={72} value={editingPageLayout.sectionGapPx} onChange={(e) => setEditingPageLayout({ ...editingPageLayout, sectionGapPx: Number(e.target.value) })} className="w-full accent-[#F97316]" />
                        </label>
                      </div>
                      <input type="text" value={editingPageLayout.customHeading} onChange={(e) => setEditingPageLayout({ ...editingPageLayout, customHeading: e.target.value })} placeholder="Custom page heading override (optional)" className="w-full h-9 px-3 rounded bg-[#131720] border border-white/10 text-xs text-white" />
                      <textarea rows={2} value={editingPageLayout.customDescription} onChange={(e) => setEditingPageLayout({ ...editingPageLayout, customDescription: e.target.value })} placeholder="Custom page description override (optional)" className="w-full p-2.5 rounded bg-[#131720] border border-white/10 text-xs text-white" />
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold text-slate-300">Page Sections</div>
                        {[...editingPageLayout.sections]
                          .sort((a, b) => a.order - b.order)
                          .map((sec, idx, arr) => (
                            <div key={sec.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#131720] border border-white/10">
                              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                                <input type="checkbox" checked={sec.enabled} onChange={(e) => setEditingPageLayout({ ...editingPageLayout, sections: editingPageLayout.sections.map((s) => s.id === sec.id ? { ...s, enabled: e.target.checked } : s) })} className="accent-[#F97316]" />
                                {sec.label}
                              </label>
                              <div className="flex gap-1">
                                <button type="button" disabled={idx === 0} onClick={() => { const next = [...arr]; [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]]; setEditingPageLayout({ ...editingPageLayout, sections: next.map((s, i) => ({ ...s, order: i })) }); }} className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                                <button type="button" disabled={idx === arr.length - 1} onClick={() => { const next = [...arr]; [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]]; setEditingPageLayout({ ...editingPageLayout, sections: next.map((s, i) => ({ ...s, order: i })) }); }} className="p-1 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                              </div>
                            </div>
                          ))}
                      </div>
                      <button
                        type="button"
                        disabled={busyAction === 'save-page'}
                        onClick={() => void handleSavePageLayout()}
                        className="w-full min-h-[38px] rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-xs font-semibold text-slate-950 cursor-pointer"
                      >
                        {busyAction === 'save-page' ? 'Saving...' : `Save ${editingPageLayout.label} Layout`}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* 10. BRAND ASSETS */}
              {tab === 'assets' && (
                <div className="space-y-3">
                  <p className="text-[11px] text-slate-400">
                    Uploaded images are automatically compressed and stored in Firebase Storage. Existing image URLs stay untouched unless explicitly replaced.
                  </p>
                  {ASSET_SLOTS.map((slot) => {
                    const currentUrl = draft.assets[slot.key];
                    return (
                      <div key={slot.key} className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-white">{slot.label}</div>
                            <div className="text-[11px] text-slate-400">{slot.description}</div>
                          </div>
                          {currentUrl && isSafeAssetUrl(currentUrl) && (
                            <img src={currentUrl} alt={slot.label} referrerPolicy="no-referrer" className="w-12 h-9 rounded object-cover border border-white/15 shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="url"
                            value={currentUrl}
                            onChange={(e) =>
                              mutateDraft((p) => ({
                                ...p,
                                assets: { ...p.assets, [slot.key]: e.target.value },
                                ...(slot.key === 'heroBgUrl'
                                  ? { homepage: { ...p.homepage, heroImageUrl: e.target.value } }
                                  : {}),
                              }))
                            }
                            placeholder="https://... or upload an image"
                            className="flex-1 min-w-0 h-8 px-2.5 rounded bg-[#131720] border border-white/10 text-[11px] text-white"
                          />
                          <label className="inline-flex items-center gap-1 h-8 px-2.5 rounded bg-[#1D2432] hover:bg-[#273145] text-[11px] text-white cursor-pointer shrink-0">
                            {uploadingAssetKey === slot.key ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5 text-[#F97316]" />
                            )}
                            Upload
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) void handleUploadAsset(slot.key, file, slot.folder, slot.maxDim);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {currentUrl && (
                            <button
                              type="button"
                              onClick={() => mutateDraft((p) => ({ ...p, assets: { ...p.assets, [slot.key]: '' } }))}
                              title="Clear asset"
                              className="p-1.5 text-slate-400 hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 11. RESPONSIVE DESIGN CONTROLS */}
              {tab === 'responsive' && (
                <div className="space-y-4">
                  <div className="text-xs font-semibold text-white">
                    Editing Breakpoint: <span className="capitalize text-[#FDBA74]">{device}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between"><span>Max Width</span><span>{draft.responsive[device].contentMaxWidthPx}px</span></span>
                      <input type="range" min={360} max={1600} step={20} value={draft.responsive[device].contentMaxWidthPx} onChange={(e) => mutateDraft((p) => ({ ...p, responsive: { ...p.responsive, [device]: { ...p.responsive[device], contentMaxWidthPx: Number(e.target.value) } } }))} className="w-full accent-[#F97316]" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between"><span>Section Padding</span><span>{draft.responsive[device].sectionPaddingPx}px</span></span>
                      <input type="range" min={8} max={48} value={draft.responsive[device].sectionPaddingPx} onChange={(e) => mutateDraft((p) => ({ ...p, responsive: { ...p.responsive, [device]: { ...p.responsive[device], sectionPaddingPx: Number(e.target.value) } } }))} className="w-full accent-[#F97316]" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300 flex justify-between"><span>Card Gap</span><span>{draft.responsive[device].cardGapPx}px</span></span>
                      <input type="range" min={6} max={32} value={draft.responsive[device].cardGapPx} onChange={(e) => mutateDraft((p) => ({ ...p, responsive: { ...p.responsive, [device]: { ...p.responsive[device], cardGapPx: Number(e.target.value) } } }))} className="w-full accent-[#F97316]" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-300">Grid Columns</span>
                      <select value={draft.responsive[device].gridColumns} onChange={(e) => mutateDraft((p) => ({ ...p, responsive: { ...p.responsive, [device]: { ...p.responsive[device], gridColumns: Number(e.target.value) as 1 | 2 | 3 | 4 } } }))} className="w-full h-9 px-2 rounded-lg bg-[#0B0D10] border border-white/10 text-xs text-white">
                        {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} Columns</option>)}
                      </select>
                    </label>
                  </div>
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input type="checkbox" checked={draft.responsive[device].showHeroImage} onChange={(e) => mutateDraft((p) => ({ ...p, responsive: { ...p.responsive, [device]: { ...p.responsive[device], showHeroImage: e.target.checked } } }))} className="accent-[#F97316]" />
                      Show Hero Background Image on {device}
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input type="checkbox" checked={draft.responsive[device].showHeaderSearch} onChange={(e) => mutateDraft((p) => ({ ...p, responsive: { ...p.responsive, [device]: { ...p.responsive[device], showHeaderSearch: e.target.checked } } }))} className="accent-[#F97316]" />
                      Show Header Search Button on {device}
                    </label>
                  </div>
                </div>
              )}

              {/* 12. ADVANCED CUSTOM CSS */}
              {tab === 'custom-css' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
                      <input type="checkbox" checked={draft.customCss.enabled} onChange={(e) => mutateDraft((p) => ({ ...p, customCss: { ...p.customCss, enabled: e.target.checked } }))} className="accent-[#F97316]" />
                      Enable Custom CSS
                    </label>
                    <select value={draft.customCss.scope} onChange={(e) => mutateDraft((p) => ({ ...p, customCss: { ...p.customCss, scope: e.target.value as 'public' | 'global' } }))} className="h-8 px-2 rounded bg-[#0B0D10] border border-white/10 text-xs text-white">
                      <option value="public">Scope: Public Site Only</option>
                      <option value="global">Scope: Global</option>
                    </select>
                  </div>

                  <p className="text-[11px] text-slate-400">
                    Stored separately from application code. Executable directives (@import, javascript:, expression(), HTML tags, and rules hiding #root/body) are blocked automatically.
                  </p>

                  <textarea
                    rows={12}
                    spellCheck={false}
                    value={draft.customCss.css}
                    onChange={(e) =>
                      mutateDraft((p) => ({
                        ...p,
                        customCss: { ...p.customCss, css: e.target.value },
                      }))
                    }
                    placeholder={`/* Example scoped tweak */\n.custom-banner {\n  letter-spacing: 0.02em;\n}`}
                    className="w-full p-3 rounded-xl bg-[#07090C] border border-white/15 text-xs font-mono text-emerald-300 leading-relaxed resize-y"
                  />

                  {cssValidation.errors.length > 0 && (
                    <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 space-y-1 text-[11px] text-red-200">
                      <div className="font-semibold">Validation Errors (must fix before publishing):</div>
                      {cssValidation.errors.map((err, i) => <div key={i}>• {err}</div>)}
                    </div>
                  )}
                  {cssValidation.warnings.length > 0 && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1 text-[11px] text-amber-200">
                      <div className="font-semibold">Safety Warnings:</div>
                      {cssValidation.warnings.map((w, i) => <div key={i}>• {w}</div>)}
                    </div>
                  )}
                </div>
              )}

              {/* 13. VERSION HISTORY & BACKUP */}
              {tab === 'history' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={handleExportJson} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1D2432] hover:bg-[#273145] text-xs text-white cursor-pointer">
                      <Download className="w-3.5 h-3.5" /> Export JSON Backup
                    </button>
                    <button type="button" onClick={() => importFileRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B0D10] border border-white/10 hover:border-white/25 text-xs text-slate-200 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" /> Import JSON
                    </button>
                    <input
                      ref={importFileRef}
                      type="file"
                      accept="application/json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImportJson(f);
                        e.target.value = '';
                      }}
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-white">
                      Published Version History ({versions.length})
                    </div>
                    {versions.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        No published snapshots yet. Publishing creates an immutable version record you can restore anytime.
                      </p>
                    ) : (
                      versions.map((ver) => (
                        <div key={ver.id} className="p-3 rounded-xl bg-[#0B0D10] border border-white/10 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-semibold text-white truncate">{ver.label}</div>
                              <div className="text-[11px] text-slate-400 tabular-nums">
                                {ver.publishedByName} · {ver.createdAt ? new Date(ver.createdAt).toLocaleString() : '—'}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleRestoreVersionToDraft(ver)}
                                className="px-2.5 py-1 rounded bg-blue-600/20 border border-blue-500/40 text-[11px] font-medium text-blue-200 hover:bg-blue-600/30 cursor-pointer"
                              >
                                Restore to Draft
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteThemeVersion(ver.id);
                                  setVersions((prev) => prev.filter((v) => v.id !== ver.id));
                                }}
                                title="Delete snapshot"
                                className="p-1 text-slate-400 hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          {ver.summary && (
                            <p className="text-[11px] text-slate-300 leading-snug">{ver.summary}</p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Live Preview Canvas */}
          <div className="xl:col-span-7 min-h-[620px]">
            <ThemeLivePreviewCanvas
              theme={draft}
              device={device}
              previewPage={previewPage}
              onChangePreviewPage={setPreviewPage}
              sampleGuides={sampleGuides}
              sampleArticles={sampleArticles}
            />
          </div>
        </div>
      )}
    </div>
  );
}

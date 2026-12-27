import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_PAGE_LAYOUTS,
  DEFAULT_THEME_CONFIG,
  type SiteThemeConfig,
  type ThemePageLayoutConfig,
  type ThemePageLayoutId,
} from '../types/themeManager';
import {
  fetchAllPageLayouts,
  fetchPublishedTheme,
  getCachedPageLayouts,
  getCachedPublishedTheme,
} from '../services/themeManagerService';
import { applySiteThemeToDocument } from '../utils/themeEngine';

interface ThemeManagerContextValue {
  publishedTheme: SiteThemeConfig | null;
  draftPreviewTheme: SiteThemeConfig | null;
  activeTheme: SiteThemeConfig;
  isManagedThemeActive: boolean;
  isDraftPreviewing: boolean;
  pageLayouts: ThemePageLayoutConfig[];
  refreshPublishedTheme: (force?: boolean) => Promise<void>;
  refreshPageLayouts: (force?: boolean) => Promise<void>;
  updatePublishedThemeInMemory: (next: SiteThemeConfig) => void;
  updatePageLayoutInMemory: (layout: ThemePageLayoutConfig) => void;
  startDraftPreview: (draft: SiteThemeConfig) => void;
  stopDraftPreview: () => void;
  getPageLayout: (pageId: ThemePageLayoutId) => ThemePageLayoutConfig | undefined;
}

const ThemeManagerContext = createContext<ThemeManagerContextValue>({
  publishedTheme: null,
  draftPreviewTheme: null,
  activeTheme: DEFAULT_THEME_CONFIG,
  isManagedThemeActive: false,
  isDraftPreviewing: false,
  pageLayouts: DEFAULT_PAGE_LAYOUTS,
  refreshPublishedTheme: async () => {},
  refreshPageLayouts: async () => {},
  updatePublishedThemeInMemory: () => {},
  updatePageLayoutInMemory: () => {},
  startDraftPreview: () => {},
  stopDraftPreview: () => {},
  getPageLayout: () => undefined,
});

export function ThemeManagerProvider({ children }: { children: React.ReactNode }) {
  const [publishedTheme, setPublishedTheme] = useState<SiteThemeConfig | null>(() =>
    getCachedPublishedTheme(),
  );
  const [draftPreviewTheme, setDraftPreviewTheme] = useState<SiteThemeConfig | null>(null);
  const [pageLayouts, setPageLayouts] = useState<ThemePageLayoutConfig[]>(() =>
    getCachedPageLayouts(),
  );

  const isDraftPreviewing = Boolean(draftPreviewTheme);
  const activeTheme = draftPreviewTheme || publishedTheme || DEFAULT_THEME_CONFIG;
  const isManagedThemeActive = Boolean(draftPreviewTheme || publishedTheme);

  // Synchronize CSS tokens whenever active theme changes
  useEffect(() => {
    if (draftPreviewTheme) {
      applySiteThemeToDocument(draftPreviewTheme, { isDefaultUntouched: false });
    } else if (publishedTheme) {
      applySiteThemeToDocument(publishedTheme, { isDefaultUntouched: false });
    } else {
      applySiteThemeToDocument(null, { isDefaultUntouched: true });
    }
  }, [publishedTheme, draftPreviewTheme]);

  // Fetch published theme + page layouts once on mount
  const refreshPublishedTheme = useCallback(async (force = false) => {
    const loaded = await fetchPublishedTheme(force);
    setPublishedTheme(loaded);
  }, []);

  const refreshPageLayouts = useCallback(async (force = false) => {
    const loaded = await fetchAllPageLayouts(force);
    setPageLayouts(loaded);
  }, []);

  useEffect(() => {
    void refreshPublishedTheme(false);
    void refreshPageLayouts(false);
  }, [refreshPublishedTheme, refreshPageLayouts]);

  const updatePublishedThemeInMemory = useCallback((next: SiteThemeConfig) => {
    setPublishedTheme(next);
    setDraftPreviewTheme(null);
  }, []);

  const updatePageLayoutInMemory = useCallback((layout: ThemePageLayoutConfig) => {
    setPageLayouts((prev) => prev.map((item) => (item.id === layout.id ? layout : item)));
  }, []);

  const startDraftPreview = useCallback((draft: SiteThemeConfig) => {
    setDraftPreviewTheme(draft);
  }, []);

  const stopDraftPreview = useCallback(() => {
    setDraftPreviewTheme(null);
  }, []);

  const getPageLayout = useCallback(
    (pageId: ThemePageLayoutId) => pageLayouts.find((p) => p.id === pageId),
    [pageLayouts],
  );

  const value = useMemo<ThemeManagerContextValue>(
    () => ({
      publishedTheme,
      draftPreviewTheme,
      activeTheme,
      isManagedThemeActive,
      isDraftPreviewing,
      pageLayouts,
      refreshPublishedTheme,
      refreshPageLayouts,
      updatePublishedThemeInMemory,
      updatePageLayoutInMemory,
      startDraftPreview,
      stopDraftPreview,
      getPageLayout,
    }),
    [
      publishedTheme,
      draftPreviewTheme,
      activeTheme,
      isManagedThemeActive,
      isDraftPreviewing,
      pageLayouts,
      refreshPublishedTheme,
      refreshPageLayouts,
      updatePublishedThemeInMemory,
      updatePageLayoutInMemory,
      startDraftPreview,
      stopDraftPreview,
      getPageLayout,
    ],
  );

  return (
    <ThemeManagerContext.Provider value={value}>{children}</ThemeManagerContext.Provider>
  );
}

export function useThemeManager(): ThemeManagerContextValue {
  return useContext(ThemeManagerContext);
}

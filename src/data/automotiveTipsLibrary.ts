import { AUTOMOTIVE_TIPS_PART_1 } from './automotiveTipsPart1.ts';
import { AUTOMOTIVE_TIPS_PART_2 } from './automotiveTipsPart2.ts';
import type { Article } from '../types/repair.ts';

/**
 * Curated general automotive Tips & Tricks guides linked across all 14
 * Automotive Tips & Learning Center sections.
 *
 * Firestore documents always take precedence over library entries with the
 * same id or slug (including unpublishing via published: false).
 */
export const AUTOMOTIVE_TIPS_LIBRARY: Article[] = [
  ...AUTOMOTIVE_TIPS_PART_1,
  ...AUTOMOTIVE_TIPS_PART_2,
];

export function isLibraryArticleId(id: string): boolean {
  return id.startsWith('tip_lib_');
}

export function mergeWithTipsLibrary(
  firestoreArticles: Article[],
  includeUnpublished = false,
): Article[] {
  const byId = new Map<string, Article>();
  const bySlug = new Map<string, Article>();

  for (const docItem of firestoreArticles) {
    byId.set(docItem.id, docItem);
    if (docItem.slug) {
      bySlug.set(docItem.slug.trim().toLowerCase(), docItem);
    }
  }

  const combined: Article[] = [];

  for (const item of firestoreArticles) {
    if (includeUnpublished || item.published) {
      combined.push(item);
    }
  }

  for (const libItem of AUTOMOTIVE_TIPS_LIBRARY) {
    const slugKey = libItem.slug.trim().toLowerCase();
    if (byId.has(libItem.id) || bySlug.has(slugKey)) {
      // Firestore version exists (either edited, republished, or unpublished override)
      continue;
    }
    combined.push(libItem);
  }

  return combined.sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

import {
  AlignmentType,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import { jsPDF } from 'jspdf';
import {
  type GeneratedRepairGuide,
  type GuideWriterOutputStyle,
  type GuideWriterRewriteAction,
  type GuideWriterSectionKey,
  PHOTO_STAGE_LABELS,
  type RepairGuideFormInput,
  type RepairGuidePhotoItem,
  type SavedGuideWriterDraft,
} from '../types/guideWriter';

import { auth } from '../lib/firebase';

const DRAFTS_STORAGE_KEY = 'wrenchitguide_ai_writer_drafts_v1';
const MAX_DRAFTS = 20;

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in as an administrator to use the AI Repair Guide Writer.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function generateRepairGuide(
  input: RepairGuideFormInput,
): Promise<GeneratedRepairGuide> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/guide-writer/generate', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => ({}))) as {
    guide?: GeneratedRepairGuide;
    error?: string;
  };
  if (!res.ok || !data.guide) {
    throw new Error(data.error || `Failed to generate repair guide (HTTP ${res.status}).`);
  }
  return data.guide;
}

export async function rewriteRepairGuide(params: {
  action: GuideWriterRewriteAction;
  guide: GeneratedRepairGuide;
  originalDescription: string;
  section?: GuideWriterSectionKey;
  targetStyle?: GuideWriterOutputStyle;
  customInstruction?: string;
  isEditMode?: boolean;
}): Promise<Partial<GeneratedRepairGuide>> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/guide-writer/rewrite', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as {
    result?: Partial<GeneratedRepairGuide>;
    error?: string;
  };
  if (!res.ok || !data.result) {
    throw new Error(data.error || `Failed to update repair guide (HTTP ${res.status}).`);
  }
  return data.result;
}

export function loadGuideWriterDrafts(): SavedGuideWriterDraft[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGuideWriterDraft(draft: SavedGuideWriterDraft): SavedGuideWriterDraft[] {
  const existing = loadGuideWriterDrafts().filter((d) => d.id !== draft.id);
  const next = [draft, ...existing].slice(0, MAX_DRAFTS);
  try {
    window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // If photos exceed quota, retry saving without embedded photo data URLs
    const slim = next.map((item) => ({
      ...item,
      photos: item.id === draft.id ? [] : item.photos,
    }));
    try {
      window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(slim));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
  return next;
}

export function deleteGuideWriterDraft(id: string): SavedGuideWriterDraft[] {
  const next = loadGuideWriterDrafts().filter((d) => d.id !== id);
  try {
    window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

function slugifyFileName(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'repair-guide'
  );
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatGuideAsText(
  guide: GeneratedRepairGuide,
  photos: RepairGuidePhotoItem[] = [],
  includeSeo = true,
): string {
  const lines: string[] = [];
  lines.push(guide.selectedTitle);
  lines.push('='.repeat(Math.min(72, Math.max(20, guide.selectedTitle.length))));
  lines.push(
    `Category: ${guide.category} | Difficulty: ${guide.difficultyRating} | Estimated Time: ${guide.estimatedTime}`,
  );
  if (guide.estimatedTimeNote) lines.push(`Note: ${guide.estimatedTimeNote}`);
  lines.push('');

  lines.push('SAFETY REMINDERS');
  lines.push('----------------');
  for (const s of guide.safetyReminders) lines.push(`- ${s}`);
  if (guide.serviceManualNotice) lines.push(`Notice: ${guide.serviceManualNotice}`);
  lines.push('');

  lines.push('1. REPAIR OVERVIEW');
  lines.push('------------------');
  lines.push(guide.repairOverview);
  lines.push('');

  lines.push('2. VEHICLE / EQUIPMENT INFORMATION');
  lines.push('----------------------------------');
  const eq = guide.equipmentInfo;
  if (eq.label) lines.push(`Label: ${eq.label}`);
  if (eq.year) lines.push(`Year: ${eq.year}`);
  if (eq.make) lines.push(`Make: ${eq.make}`);
  if (eq.model) lines.push(`Model: ${eq.model}`);
  if (eq.engine) lines.push(`Engine / Size: ${eq.engine}`);
  if (eq.category) lines.push(`Category: ${eq.category}`);
  if (eq.troubleCodes) lines.push(`Trouble Codes: ${eq.troubleCodes}`);
  if (eq.additionalDetails) lines.push(`Details: ${eq.additionalDetails}`);
  lines.push('');

  lines.push('3. SYMPTOMS AND INITIAL PROBLEMS');
  lines.push('--------------------------------');
  lines.push(guide.symptomsSummary);
  lines.push('');

  lines.push('4. DIAGNOSIS');
  lines.push('------------');
  lines.push(guide.diagnosisSummary);
  lines.push('');

  lines.push('5. PARTS AND MATERIALS NEEDED');
  lines.push('-----------------------------');
  for (const p of guide.partsAndMaterials) lines.push(`[ ] ${p}`);
  lines.push('');

  lines.push('6. TOOLS REQUIRED');
  lines.push('-----------------');
  for (const t of guide.toolsRequired) {
    lines.push(
      `[ ] ${t.name} (${t.status === 'confirmed' ? 'Confirmed used' : 'Suggested'})${
        t.notes ? ` — ${t.notes}` : ''
      }`,
    );
  }
  lines.push('');

  lines.push('7. STEP-BY-STEP REPAIR INSTRUCTIONS');
  lines.push('-----------------------------------');
  for (const step of guide.steps) {
    lines.push(`Step ${step.stepNumber}: ${step.heading}`);
    lines.push(step.explanation);
    if (step.precautions) lines.push(`Precaution: ${step.precautions}`);
    if (step.installationDetails) lines.push(`Installation detail: ${step.installationDetails}`);
    const stepPhotos = photos.filter((p) => p.placement === `after-step-${step.stepNumber}`);
    for (const ph of stepPhotos) {
      lines.push(
        `[Photo: ${PHOTO_STAGE_LABELS[ph.stage]} — ${ph.caption || ph.fileName}]`,
      );
    }
    lines.push('');
  }

  lines.push('8. FINAL CHECKS');
  lines.push('---------------');
  for (const chk of guide.finalChecks) {
    lines.push(
      `[ ] ${chk.text} (${chk.status === 'confirmed' ? 'Confirmed performed' : 'Recommended'})`,
    );
  }
  lines.push('');

  lines.push('9. REPAIR RESULTS');
  lines.push('-----------------');
  lines.push(guide.repairResults);
  lines.push('');

  lines.push('10. HELPFUL TIPS');
  lines.push('----------------');
  for (const tip of guide.helpfulTips) lines.push(`- ${tip}`);
  lines.push('');

  lines.push('11. FREQUENTLY ASKED QUESTIONS');
  lines.push('------------------------------');
  for (const faq of guide.faqs) {
    lines.push(`Q: ${faq.question}`);
    lines.push(`A: ${faq.answer}`);
    lines.push('');
  }

  if (includeSeo && guide.seoPack) {
    const seo = guide.seoPack;
    lines.push('SEO PUBLISHING DETAILS');
    lines.push('----------------------');
    lines.push(`SEO Title: ${seo.seoTitle}`);
    lines.push(`Meta Description: ${seo.metaDescription}`);
    lines.push(`Suggested URL Slug: /guides/${seo.urlSlug}`);
    lines.push(`H1 Heading: ${seo.h1Heading}`);
    lines.push(`Excerpt: ${seo.articleExcerpt}`);
    lines.push(`Keywords: ${seo.naturalKeywords.join(', ')}`);
    if (seo.internalLinks.length > 0) {
      lines.push('Internal Link Suggestions:');
      for (const link of seo.internalLinks) {
        lines.push(`- ${link.anchorText} (${link.path}) — ${link.reason}`);
      }
    }
    if (seo.imageAltSuggestions.length > 0) {
      lines.push('Image Alt-Text Suggestions:');
      for (const alt of seo.imageAltSuggestions) lines.push(`- ${alt}`);
    }
  }

  return lines.join('\n').trim() + '\n';
}

export function exportGuideAsTxt(
  guide: GeneratedRepairGuide,
  photos: RepairGuidePhotoItem[] = [],
): void {
  const text = formatGuideAsText(guide, photos, true);
  triggerDownload(
    new Blob([text], { type: 'text/plain;charset=utf-8' }),
    `${slugifyFileName(guide.selectedTitle)}.txt`,
  );
}

function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; type: 'png' | 'jpg' } | null {
  try {
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i.exec(dataUrl);
    if (!match) return null;
    const rawExt = match[1].toLowerCase();
    const type: 'png' | 'jpg' = rawExt === 'png' ? 'png' : 'jpg';
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { bytes, type };
  } catch {
    return null;
  }
}

export async function exportGuideAsDocx(
  guide: GeneratedRepairGuide,
  photos: RepairGuidePhotoItem[] = [],
): Promise<void> {
  const children: Paragraph[] = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      children: [new TextRun({ text: guide.selectedTitle, bold: true })],
    }),
    new Paragraph({
      spacing: { after: 180 },
      children: [
        new TextRun({
          text: `Category: ${guide.category}  |  Difficulty: ${guide.difficultyRating}  |  Estimated Time: ${guide.estimatedTime}`,
          italics: true,
          color: '475569',
        }),
      ],
    }),
  ];

  const addHeading = (text: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 220, after: 100 },
        children: [new TextRun({ text, bold: true })],
      }),
    );
  };

  const addBody = (text: string) => {
    if (!text) return;
    children.push(new Paragraph({ spacing: { after: 100 }, text }));
  };

  const addPhotos = (items: RepairGuidePhotoItem[]) => {
    for (const ph of items) {
      const converted = dataUrlToBytes(ph.dataUrl);
      if (converted) {
        try {
          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 120, after: 40 },
              children: [
                new ImageRun({
                  data: converted.bytes,
                  type: converted.type,
                  transformation: { width: 460, height: 280 },
                }),
              ],
            }),
          );
        } catch {
          // Skip unsupported image formats in DOCX
        }
      }
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 120 },
          children: [
            new TextRun({
              text: `${PHOTO_STAGE_LABELS[ph.stage]}: ${ph.caption || ph.fileName}`,
              italics: true,
              size: 18,
              color: '64748B',
            }),
          ],
        }),
      );
    }
  };

  addHeading('Safety Reminders');
  for (const s of guide.safetyReminders) addBody(`• ${s}`);
  if (guide.serviceManualNotice) addBody(`Service Manual Notice: ${guide.serviceManualNotice}`);

  addHeading('1. Repair Overview');
  addBody(guide.repairOverview);

  addHeading('2. Vehicle / Equipment Information');
  const eq = guide.equipmentInfo;
  const eqLines = [
    eq.label && `Label: ${eq.label}`,
    eq.year && `Year: ${eq.year}`,
    eq.make && `Make: ${eq.make}`,
    eq.model && `Model: ${eq.model}`,
    eq.engine && `Engine / Size: ${eq.engine}`,
    eq.category && `Category: ${eq.category}`,
    eq.troubleCodes && `Trouble Codes: ${eq.troubleCodes}`,
    eq.additionalDetails && `Additional Details: ${eq.additionalDetails}`,
  ].filter(Boolean) as string[];
  for (const line of eqLines) addBody(`• ${line}`);

  addHeading('3. Symptoms and Initial Problems');
  addBody(guide.symptomsSummary);

  addHeading('4. Diagnosis');
  addBody(guide.diagnosisSummary);

  addHeading('5. Parts and Materials Needed');
  for (const p of guide.partsAndMaterials) addBody(`☐ ${p}`);

  addHeading('6. Tools Required');
  for (const t of guide.toolsRequired) {
    addBody(
      `☐ ${t.name} (${t.status === 'confirmed' ? 'Confirmed used' : 'Suggested'})${
        t.notes ? ` — ${t.notes}` : ''
      }`,
    );
  }

  addHeading('7. Step-by-Step Repair Instructions');
  addPhotos(photos.filter((p) => p.placement === 'before-steps'));
  for (const step of guide.steps) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 140, after: 60 },
        children: [new TextRun({ text: `Step ${step.stepNumber}: ${step.heading}`, bold: true })],
      }),
    );
    addBody(step.explanation);
    if (step.precautions) {
      children.push(
        new Paragraph({
          spacing: { after: 60 },
          children: [
            new TextRun({ text: 'Precaution: ', bold: true, color: 'B45309' }),
            new TextRun({ text: step.precautions }),
          ],
        }),
      );
    }
    if (step.installationDetails) {
      children.push(
        new Paragraph({
          spacing: { after: 60 },
          children: [
            new TextRun({ text: 'Installation Detail: ', bold: true }),
            new TextRun({ text: step.installationDetails }),
          ],
        }),
      );
    }
    addPhotos(photos.filter((p) => p.placement === `after-step-${step.stepNumber}`));
  }
  addPhotos(photos.filter((p) => p.placement === 'after-steps'));

  addHeading('8. Final Checks');
  for (const c of guide.finalChecks) {
    addBody(`☐ ${c.text} (${c.status === 'confirmed' ? 'Confirmed performed' : 'Recommended'})`);
  }

  addHeading('9. Repair Results');
  addBody(guide.repairResults);

  addHeading('10. Helpful Tips');
  for (const tip of guide.helpfulTips) addBody(`• ${tip}`);

  addHeading('11. Frequently Asked Questions');
  for (const faq of guide.faqs) {
    children.push(
      new Paragraph({
        spacing: { before: 80, after: 20 },
        children: [new TextRun({ text: `Q: ${faq.question}`, bold: true })],
      }),
    );
    addBody(`A: ${faq.answer}`);
  }

  if (guide.seoPack) {
    addHeading('SEO Publishing Pack');
    addBody(`SEO Title: ${guide.seoPack.seoTitle}`);
    addBody(`Meta Description: ${guide.seoPack.metaDescription}`);
    addBody(`URL Slug: /guides/${guide.seoPack.urlSlug}`);
    addBody(`Keywords: ${guide.seoPack.naturalKeywords.join(', ')}`);
    addBody(`Excerpt: ${guide.seoPack.articleExcerpt}`);
  }

  const doc = new Document({
    sections: [{ children }],
  });
  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${slugifyFileName(guide.selectedTitle)}.docx`);
}

export function exportGuideAsPdf(
  guide: GeneratedRepairGuide,
  photos: RepairGuidePhotoItem[] = [],
): void {
  const pdf = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (needed = 24) => {
    if (y + needed > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }
  };

  const writeWrapped = (text: string, size = 10, bold = false, color = [30, 41, 59], gap = 4) => {
    if (!text) return;
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    pdf.setTextColor(color[0], color[1], color[2]);
    const lines = pdf.splitTextToSize(text, maxWidth) as string[];
    const lineHeight = size * 1.38;
    for (const line of lines) {
      ensureSpace(lineHeight);
      pdf.text(line, margin, y);
      y += lineHeight;
    }
    y += gap;
  };

  const addSection = (title: string) => {
    y += 8;
    ensureSpace(28);
    pdf.setDrawColor(203, 213, 225);
    pdf.line(margin, y, pageWidth - margin, y);
    y += 16;
    writeWrapped(title, 12, true, [15, 23, 42], 4);
  };

  const renderPhotos = (items: RepairGuidePhotoItem[]) => {
    for (const ph of items) {
      ensureSpace(170);
      try {
        const format = ph.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        pdf.addImage(ph.dataUrl, format, margin, y, 220, 140);
        y += 148;
      } catch {
        // Skip unsupported image encoding gracefully
      }
      writeWrapped(`${PHOTO_STAGE_LABELS[ph.stage]}: ${ph.caption || ph.fileName}`, 9, false, [100, 116, 139], 8);
    }
  };

  writeWrapped(guide.selectedTitle, 17, true, [15, 23, 42], 6);
  writeWrapped(
    `Category: ${guide.category}  |  Difficulty: ${guide.difficultyRating}  |  Time: ${guide.estimatedTime}`,
    9.5,
    false,
    [71, 85, 105],
    8,
  );

  addSection('Safety Reminders');
  for (const s of guide.safetyReminders) writeWrapped(`• ${s}`, 9.5, false, [146, 64, 14], 2);
  if (guide.serviceManualNotice) writeWrapped(`Notice: ${guide.serviceManualNotice}`, 9, true, [120, 53, 15], 4);

  addSection('1. Repair Overview');
  writeWrapped(guide.repairOverview);

  addSection('2. Vehicle / Equipment Information');
  const eq = guide.equipmentInfo;
  if (eq.label) writeWrapped(`• ${eq.label}`);
  if (eq.year || eq.make || eq.model) {
    writeWrapped(`• ${[eq.year, eq.make, eq.model, eq.engine].filter(Boolean).join(' ')}`);
  }
  if (eq.troubleCodes) writeWrapped(`• Diagnostic Codes: ${eq.troubleCodes}`);
  if (eq.additionalDetails) writeWrapped(`• ${eq.additionalDetails}`);

  addSection('3. Symptoms and Initial Problems');
  writeWrapped(guide.symptomsSummary);

  addSection('4. Diagnosis');
  writeWrapped(guide.diagnosisSummary);

  addSection('5. Parts and Materials Needed');
  for (const p of guide.partsAndMaterials) writeWrapped(`[ ] ${p}`, 9.5, false, [30, 41, 59], 2);

  addSection('6. Tools Required');
  for (const t of guide.toolsRequired) {
    writeWrapped(
      `[ ] ${t.name} (${t.status === 'confirmed' ? 'Confirmed used' : 'Suggested'})${
        t.notes ? ` — ${t.notes}` : ''
      }`,
      9.5,
      false,
      [30, 41, 59],
      2,
    );
  }

  addSection('7. Step-by-Step Repair Instructions');
  renderPhotos(photos.filter((p) => p.placement === 'before-steps'));
  for (const step of guide.steps) {
    ensureSpace(36);
    writeWrapped(`Step ${step.stepNumber}: ${step.heading}`, 10.5, true, [15, 23, 42], 2);
    writeWrapped(step.explanation, 9.5, false, [30, 41, 59], 2);
    if (step.precautions) writeWrapped(`Precaution: ${step.precautions}`, 9, true, [180, 83, 9], 2);
    if (step.installationDetails) writeWrapped(`Detail: ${step.installationDetails}`, 9, false, [51, 65, 85], 4);
    renderPhotos(photos.filter((p) => p.placement === `after-step-${step.stepNumber}`));
  }
  renderPhotos(photos.filter((p) => p.placement === 'after-steps'));

  addSection('8. Final Checks');
  for (const chk of guide.finalChecks) {
    writeWrapped(
      `[ ] ${chk.text} (${chk.status === 'confirmed' ? 'Confirmed' : 'Recommended'})`,
      9.5,
      false,
      [30, 41, 59],
      2,
    );
  }

  addSection('9. Repair Results');
  writeWrapped(guide.repairResults);

  addSection('10. Helpful Tips');
  for (const tip of guide.helpfulTips) writeWrapped(`• ${tip}`, 9.5, false, [30, 41, 59], 2);

  addSection('11. Frequently Asked Questions');
  for (const faq of guide.faqs) {
    writeWrapped(`Q: ${faq.question}`, 9.5, true, [15, 23, 42], 1);
    writeWrapped(`A: ${faq.answer}`, 9.5, false, [51, 65, 85], 5);
  }

  pdf.save(`${slugifyFileName(guide.selectedTitle)}.pdf`);
}

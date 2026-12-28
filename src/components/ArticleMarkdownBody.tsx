import React from 'react';
import { ChevronDown } from 'lucide-react';
import type { TipsFaqItem } from '../types/tipsCreator';
import { isSafeArticleHref, isSafeArticleImageUrl } from '../utils/tipsArticleMarkdown';
import { MediaImage } from './MediaImage';

export type ArticleRenderBlock =
  | { type: 'heading'; text: string; id: string }
  | { type: 'subheading'; text: string; id: string }
  | { type: 'bullet_list'; items: string[] }
  | { type: 'numbered_list'; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'image'; alt: string; url: string; caption?: string }
  | { type: 'paragraph'; text: string };

function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split(/(?<!\\)\|/).map((cell) => cell.replace(/\\\|/g, '|').trim());
}

export function parseArticleBlocks(body: string): ArticleRenderBlock[] {
  const blocks: ArticleRenderBlock[] = [];
  const lines = (body || '').split(/\r?\n/);
  let currentListType: 'bullet' | 'numbered' | null = null;
  let currentList: string[] = [];

  const flushList = () => {
    if (currentList.length > 0 && currentListType) {
      blocks.push({
        type: currentListType === 'numbered' ? 'numbered_list' : 'bullet_list',
        items: currentList,
      });
    }
    currentList = [];
    currentListType = null;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      flushList();
      i++;
      continue;
    }

    if (line.startsWith('## ')) {
      flushList();
      const text = line.slice(3).trim();
      blocks.push({ type: 'heading', text, id: slugifyHeading(text) });
      i++;
      continue;
    }

    if (line.startsWith('### ')) {
      flushList();
      const text = line.slice(4).trim();
      blocks.push({ type: 'subheading', text, id: slugifyHeading(text) });
      i++;
      continue;
    }

    const imgMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(line);
    if (imgMatch && isSafeArticleImageUrl(imgMatch[2])) {
      flushList();
      let caption: string | undefined;
      const nextLine = (lines[i + 1] || '').trim();
      const capMatch = /^\*([^*]+)\*$/.exec(nextLine);
      if (capMatch) {
        caption = capMatch[1].trim();
        i += 2;
      } else {
        i += 1;
      }
      blocks.push({
        type: 'image',
        alt: imgMatch[1].trim() || 'Article illustration',
        url: imgMatch[2].trim(),
        caption,
      });
      continue;
    }

    if (
      line.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:-]+\|[\s|:-]+\|?$/.test(lines[i + 1].trim())
    ) {
      flushList();
      const headers = splitTableRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(splitTableRow(lines[i].trim()));
        i++;
      }
      if (headers.length >= 2 && rows.length >= 1) {
        blocks.push({ type: 'table', headers, rows });
      }
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      if (currentListType !== 'bullet') flushList();
      currentListType = 'bullet';
      currentList.push(line.slice(2).trim());
      i++;
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      if (currentListType !== 'numbered') flushList();
      currentListType = 'numbered';
      currentList.push(line.replace(/^\d+\.\s+/, '').trim());
      i++;
      continue;
    }

    flushList();
    blocks.push({ type: 'paragraph', text: line });
    i++;
  }
  flushList();
  return blocks;
}

function renderInlineMarkdown(
  text: string,
  onNavigatePath?: (path: string) => void,
): React.ReactNode[] {
  const tokenRe = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch && isSafeArticleHref(linkMatch[2])) {
        const href = linkMatch[2].trim();
        const isExternal = /^https?:\/\//i.test(href);
        const isInternalRoute = href.startsWith('/') && !href.startsWith('//');
        parts.push(
          <a
            key={key++}
            href={href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            onClick={(e) => {
              if (
                isInternalRoute &&
                onNavigatePath &&
                e.button === 0 &&
                !e.metaKey &&
                !e.ctrlKey &&
                !e.shiftKey &&
                !e.altKey
              ) {
                e.preventDefault();
                onNavigatePath(href);
              }
            }}
            className="font-medium text-[#BB0A30] dark:text-rose-400 underline underline-offset-2 hover:text-[#9E0828] dark:hover:text-rose-300 transition-colors"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        parts.push(token);
      }
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-slate-900 dark:text-white">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else {
      parts.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export function ArticleMarkdownBody({
  body,
  faqs = [],
  onNavigatePath,
}: {
  body: string;
  faqs?: TipsFaqItem[];
  onNavigatePath?: (path: string) => void;
}) {
  const blocks = parseArticleBlocks(body);

  return (
    <div className="space-y-4">
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          return (
            <h2
              key={idx}
              id={block.id}
              className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white pt-4 scroll-mt-24"
            >
              {block.text}
            </h2>
          );
        }
        if (block.type === 'subheading') {
          return (
            <h3
              key={idx}
              id={block.id}
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 pt-2"
            >
              {block.text}
            </h3>
          );
        }
        if (block.type === 'bullet_list') {
          return (
            <ul
              key={idx}
              className="space-y-2 pl-5 list-disc text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed"
            >
              {block.items.map((item, i) => (
                <li key={i}>{renderInlineMarkdown(item, onNavigatePath)}</li>
              ))}
            </ul>
          );
        }
        if (block.type === 'numbered_list') {
          return (
            <ol
              key={idx}
              className="space-y-2 pl-5 list-decimal text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed"
            >
              {block.items.map((item, i) => (
                <li key={i}>{renderInlineMarkdown(item, onNavigatePath)}</li>
              ))}
            </ol>
          );
        }
        if (block.type === 'table') {
          return (
            <div
              key={idx}
              className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 my-4"
            >
              <table className="w-full text-sm text-left border-collapse">
                <thead className="bg-slate-100 dark:bg-[#0B0D10] text-slate-900 dark:text-white">
                  <tr>
                    {block.headers.map((header, hi) => (
                      <th
                        key={hi}
                        className="px-4 py-2.5 font-semibold border-b border-slate-200 dark:border-slate-800 whitespace-nowrap"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                  {block.rows.map((row, ri) => (
                    <tr key={ri} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                      {block.headers.map((_, ci) => (
                        <td key={ci} className="px-4 py-2.5 align-top">
                          {renderInlineMarkdown(row[ci] || '', onNavigatePath)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (block.type === 'image') {
          return (
            <figure key={idx} className="my-5 space-y-2">
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0D10]">
                <MediaImage
                  src={block.url}
                  alt={block.alt}
                  className="w-full max-h-[460px] object-cover"
                />
              </div>
              {block.caption && (
                <figcaption className="text-xs text-slate-500 dark:text-slate-400 text-center italic">
                  {block.caption}
                </figcaption>
              )}
            </figure>
          );
        }
        return (
          <p key={idx} className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            {renderInlineMarkdown(block.text, onNavigatePath)}
          </p>
        );
      })}

      {faqs.length > 0 && (
        <section className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Frequently Asked Questions
          </h2>
          <div className="space-y-2.5">
            {faqs.map((faq, idx) => (
              <details
                key={idx}
                className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0D10] overflow-hidden"
              >
                <summary className="px-4 py-3.5 text-sm sm:text-base font-semibold text-slate-900 dark:text-white flex items-center justify-between gap-3 cursor-pointer list-none">
                  <span>{faq.question}</span>
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-4 pb-4 pt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {faq.answer}
                </div>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

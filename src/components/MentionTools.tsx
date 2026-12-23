import React, { useMemo } from 'react';
import type { MentionCandidate } from '../services/messagingService';

interface MentionTextProps {
  text: string;
  candidates: MentionCandidate[];
  onOpenProfile?: (uid: string) => void;
}

/**
 * Safely renders text with clickable @username highlights (zero raw HTML injection).
 */
export function MentionText({ text, candidates, onOpenProfile }: MentionTextProps) {
  const parts = useMemo(() => {
    if (!text.includes('@')) return [{ kind: 'text' as const, value: text }];
    const map = new Map<string, MentionCandidate>();
    for (const c of candidates) {
      const key = c.username.trim().toLowerCase();
      if (key.length >= 2) map.set(key, c);
    }

    const tokens = text.split(/(@[a-zA-Z0-9_.\- ]{2,40}?)(?=[\s,.;:!?)}\]]|$)/g);
    const out: Array<
      | { kind: 'text'; value: string }
      | { kind: 'mention'; value: string; uid?: string }
    > = [];

    for (const seg of tokens) {
      if (seg.startsWith('@')) {
        const handle = seg.slice(1).trim().toLowerCase();
        const found = map.get(handle);
        if (found) {
          out.push({ kind: 'mention', value: seg, uid: found.uid });
          continue;
        }
        // Fallback single-token mention styling if user exists in short form
        if (/^@[a-zA-Z0-9_.-]{2,32}$/.test(seg)) {
          const exact = map.get(seg.slice(1).toLowerCase());
          out.push({ kind: 'mention', value: seg, uid: exact?.uid });
          continue;
        }
      }
      out.push({ kind: 'text', value: seg });
    }
    return out;
  }, [text, candidates]);

  return (
    <>
      {parts.map((part, idx) => {
        if (part.kind === 'mention' && part.uid && onOpenProfile) {
          return (
            <button
              key={`${idx}-${part.value}`}
              type="button"
              onClick={() => onOpenProfile(part.uid!)}
              className="font-semibold text-blue-400 hover:text-blue-300 hover:underline cursor-pointer"
            >
              {part.value}
            </button>
          );
        }
        if (part.kind === 'mention') {
          return (
            <span key={`${idx}-${part.value}`} className="font-semibold text-blue-300">
              {part.value}
            </span>
          );
        }
        return <React.Fragment key={idx}>{part.value}</React.Fragment>;
      })}
    </>
  );
}

interface MentionAutocompleteProps {
  draft: string;
  candidates: MentionCandidate[];
  excludeUid?: string;
  onInsertMention: (username: string) => void;
}

/**
 * Compact suggestion bar shown when typing `@...` in Q&A comments or Needs Help replies.
 */
export function MentionAutocomplete({
  draft,
  candidates,
  excludeUid,
  onInsertMention,
}: MentionAutocompleteProps) {
  const suggestions = useMemo(() => {
    const match = draft.match(/(?:^|\s)@([a-zA-Z0-9_.-]{0,24})$/);
    if (!match) return [];
    const query = match[1].toLowerCase();
    const unique = new Map<string, MentionCandidate>();
    for (const c of candidates) {
      if (!c.uid || c.uid === excludeUid) continue;
      const name = c.username.trim();
      if (!name) continue;
      if (query && !name.toLowerCase().includes(query)) continue;
      if (!unique.has(c.uid)) unique.set(c.uid, { uid: c.uid, username: name });
      if (unique.size >= 5) break;
    }
    return Array.from(unique.values());
  }, [draft, candidates, excludeUid]);

  if (suggestions.length === 0) return null;

  return (
    <div
      role="listbox"
      aria-label="Mention suggestions"
      className="flex flex-wrap items-center gap-1.5 pt-1"
    >
      <span className="text-[11px] text-slate-400 mr-0.5">Tag:</span>
      {suggestions.map((cand) => (
        <button
          key={cand.uid}
          type="button"
          onClick={() => onInsertMention(cand.username)}
          className="min-h-[30px] px-2.5 rounded-lg bg-[#1D2432] hover:bg-blue-600/30 border border-white/10 text-xs font-medium text-blue-300 hover:text-white transition-colors cursor-pointer"
        >
          @{cand.username}
        </button>
      ))}
    </div>
  );
}

export function applyMentionSelection(draft: string, username: string): string {
  return draft.replace(/@([a-zA-Z0-9_.-]{0,24})$/, `@${username} `);
}

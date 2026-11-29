import { type NoteLink } from '@kanso/core/note-markdown';
import { resolveWikiLink } from '@kanso/core/wiki-index';
import type { WikiIndex, WikiNote } from '@kanso/types';
import { notePreviewText, wikiLabel } from '@kanso/core/wiki-markdown';

export { notePreviewText };

export type LinkedNote = {
  note: WikiNote;
  count: number;
  references?: { offset: number; context: string }[];
};

type ExternalNoteLink = { href: string; host: string; label: string; count: number };
type UnresolvedNoteLink = { target: string; name: string; detail: string; count: number; wiki: boolean };

function increment<T extends { count: number }>(entries: Map<string, T>, key: string, entry: Omit<T, 'count'>) {
  const existing = entries.get(key);
  if (existing) existing.count++;
  else entries.set(key, { ...entry, count: 1 } as T);
}

export function groupNoteLinks(index: WikiIndex, noteId: string, markdown: NoteLink[]) {
  const outgoing = new Map<string, LinkedNote>();
  const backlinks = new Map<string, LinkedNote>();
  const external = new Map<string, ExternalNoteLink>();
  const unresolved = new Map<string, UnresolvedNoteLink>();

  for (const link of index.outgoing.get(noteId) ?? []) {
    const note = link.targetId ? index.catalog.notes.get(link.targetId) : undefined;
    if (note?.active) {
      increment(outgoing, note.id, { note });
    } else {
      const target = link.target;
      increment(unresolved, 'wiki:' + (note?.id ?? target.normalize('NFC').toLowerCase()), {
        target, name: note?.name ?? wikiLabel(target),
        detail: note?.path ?? target.replace(/^\//, ''),
        wiki: true,
      });
    }
  }

  for (const link of index.incoming.get(noteId) ?? []) {
    const note = index.catalog.notes.get(link.sourceId);
    if (!note?.active) continue;
    const reference = { offset: link.start, context: link.context };
    const group = backlinks.get(note.id);
    if (group) {
      group.count++;
      group.references?.push(reference);
    } else {
      backlinks.set(note.id, { note, count: 1, references: [reference] });
    }
  }

  const origin = 'https://workspace.invalid';
  const sourcePath = index.catalog.notes.get(noteId)?.path ?? '';
  const sourceUrl = origin + '/' + sourcePath.split('/').map(encodeURIComponent).join('/');
  for (const { label, target } of markdown) {
    if (target.startsWith('#')) continue;
    try {
      const url = new URL(target, sourceUrl);
      if (url.origin === origin) {
        const path = decodeURIComponent(url.pathname);
        const note = resolveWikiLink(index.catalog, path);
        if (note?.active) increment(outgoing, note.id, { note });
        else increment(unresolved, 'markdown:' + path, { target, name: label, detail: path.slice(1), wiki: false });
      } else if (['https:', 'http:', 'mailto:'].includes(url.protocol)) {
        const host = url.host || url.pathname;
        increment(external, url.href, { href: url.href, host, label: label === target || label === url.href ? host : label });
      }
    } catch {
      increment(unresolved, 'markdown:' + target, { target, name: label, detail: target, wiki: false });
    }
  }

  return {
    outgoing: [...outgoing.values()],
    backlinks: [...backlinks.values()],
    external: [...external.values()],
    unresolved: [...unresolved.values()],
  };
}

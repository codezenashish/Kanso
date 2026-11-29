import { noteTags, tagKey } from '@kanso/core/note-tags';
import { buildWikiIndex, wikiLinkChanges } from '@kanso/core/wiki-index';
import { buildWorkspaceTags } from '@kanso/core/workspace-tags';
import { availableTree, find, getNoteFormat, listWorkspaceNotes } from '@kanso/core/workspace-tree';
import type { IndexedWikiLink, WikiIndex, WorkspaceNode, WorkspaceSnapshot } from '@kanso/types';

type StoredNode = {
  id: string;
  name: string;
  kind: WorkspaceNode['kind'];
  parent: string | null;
  status: WorkspaceNode['status'] | null;
  content?: string | null;
  tags?: string[];
  properties?: WorkspaceNode['properties'] | null;
  starred?: number;
  template?: number;
  lastOpenedAt?: number | null;
};

export type StoredWorkspace = {
  revision: number;
  legacyDigest: string | null;
  nodes: StoredNode[];
  tabs: { id: string; active: number; pinned?: number }[];
  expanded: string[];
  managedTags?: string[];
  wikiLinks: IndexedWikiLink[] | null;
};

function flattenTree(tree: WorkspaceNode[], catalog: ReturnType<typeof buildWorkspaceTags>, parent: string | null = null): object[] {
  return tree.flatMap((current, position): object[] => {
    const { children, ...node } = current;
    const entry = { ...node, parent, position };
    if (node.kind === 'folder') return [entry, ...flattenTree(children ?? [], catalog, node.id)];
    return [{ ...entry, format: getNoteFormat(node.name), tags: noteTags(current).map((name) => catalog.get(tagKey(name))?.name ?? name) }];
  });
}

function restoreTree(rows: StoredNode[]): WorkspaceNode[] {
  const tree: WorkspaceNode[] = [];
  const folders = new Map<string, WorkspaceNode[]>();
  for (const row of rows) {
    if (row.kind === 'folder') folders.set(row.id, []);
  }
  for (const row of rows) {
    const siblings = row.parent === null ? tree : folders.get(row.parent);
    if (!siblings) throw new Error('Workspace folder could not be found.');
    const node = { id: row.id, name: row.name, kind: row.kind, status: row.status ?? undefined };
    siblings.push(row.kind === 'folder' ? { ...node, children: folders.get(row.id) } : {
      ...node,
      content: row.content ?? undefined,
      properties: row.properties ?? undefined,
      starred: Boolean(row.starred),
      template: Boolean(row.template),
      lastOpenedAt: row.lastOpenedAt ?? undefined,
    });
  }
  return tree;
}

export function encodeWorkspace(snapshot: WorkspaceSnapshot, previousWiki?: WikiIndex) {
  const visible = availableTree(snapshot.tree, true);
  const tabs = snapshot.openFiles.filter((id) => find(visible, id)?.kind === 'file');
  const pinned = new Set(snapshot.pinnedFiles);
  return {
    wikiChanges: wikiLinkChanges(snapshot.wiki, previousWiki),
    nodes: flattenTree(snapshot.tree, buildWorkspaceTags(snapshot.tree, snapshot.managedTags)),
    managedTags: snapshot.managedTags,
    expanded: snapshot.expanded,
    tabs: tabs.map((id) => ({ id, active: Number(id === snapshot.active), pinned: Number(pinned.has(id)) })),
  }
}

export function decodeWorkspace(stored: StoredWorkspace) {
  const tree = restoreTree(stored.nodes);
  const visible = availableTree(tree, true);
  const tabs = stored.tabs.filter(({ id }) => find(visible, id)?.kind === 'file');
  const snapshot: WorkspaceSnapshot = {
    tree,
    wiki: buildWikiIndex(tree, stored.wikiLinks ?? undefined),
    openFiles: tabs.map(({ id }) => id),
    pinnedFiles: tabs.filter(({ pinned }) => pinned === 1).map(({ id }) => id),
    active: tabs.find(({ active }) => active)?.id ?? tabs[tabs.length - 1]?.id ?? '',
    expanded: stored.expanded,
    managedTags: stored.managedTags ?? [],
  };
  const indexedTags = new Map(stored.nodes.filter((node) => node.tags).map(({ id, tags }) => [id, tags ?? []]));
  const tagsNeedRefresh = listWorkspaceNotes(tree).some((note) => {
    const stored = indexedTags.get(note.id);
    return stored !== undefined && JSON.stringify(stored.map(tagKey).sort()) !== JSON.stringify(noteTags(note).map(tagKey).sort());
  });
  return { snapshot, needsReindex: stored.wikiLinks == null || tagsNeedRefresh };
}

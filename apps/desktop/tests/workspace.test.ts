import { describe, expect, it } from 'vitest';
import { planMarkdownExport, planMarkdownImport } from '@kanso/core/markdown-transfer';
import { buildWikiIndex } from '@kanso/core/wiki-index';
import { destinationSiblings, moveWorkspaceNode, nameConflict } from '@kanso/core/workspace-mutation';
import { find } from '@kanso/core/workspace-tree';
import { decodeWorkspace, encodeWorkspace, type StoredWorkspace } from '@kanso/database/workspace';
import type { WorkspaceNode } from '@kanso/types';

describe('workspace file and folder operations', () => {
  const tree: WorkspaceNode[] = [
    { id: 'folder', kind: 'folder', name: 'Projects', children: [{ id: 'child', kind: 'folder', name: 'Child' }] },
    { id: 'note', kind: 'file', name: 'Résumé.md', content: '# Draft' },
    { id: 'trash', kind: 'folder', name: 'Removed', status: 'trashed' },
  ];

  it('moves a note into a folder without changing the source tree', () => {
    const result = moveWorkspaceNode(tree, 'note', 'folder');
    expect(find(result, 'folder')?.children?.map((node) => node.id)).toEqual(['child', 'note']);
    expect(find(result, 'note')?.content).toBe('# Draft');
    expect(tree[1]?.id).toBe('note');
  });

  it('rejects cyclic moves, unavailable destinations and equivalent filenames', () => {
    expect(moveWorkspaceNode(tree, 'folder', 'child')).toBe(tree);
    expect(moveWorkspaceNode(tree, 'note', 'trash')).toBe(tree);
    expect(destinationSiblings(tree, 'note')).toBeNull();
    expect(nameConflict(tree, 'RE\u0301SUME\u0301.md')).toBe(true);
  });

  it('plans portable exports and skips trashed notes', () => {
    const { entries } = planMarkdownExport([
      { id: 'a', kind: 'file', name: 'COM¹.md', content: '# A' },
      { id: 'b', kind: 'file', name: 'aux.md', content: '# B' },
      { id: 'c', kind: 'file', name: '_AUX.md', content: '# C' },
      { id: 'd', kind: 'file', name: 'removed.md', status: 'trashed' },
    ], null);
    expect(entries.map(({ path }) => path)).toEqual([['_COM¹.md'], ['_aux.md'], ['_AUX (2).md']]);
  });

  it('imports nested Markdown and handles a name conflict without overwriting', () => {
    const entries = [
      { source: 0, path: ['Projects'], content: null, propertiesJson: null, assets: [] },
      { source: 0, path: ['Projects', 'Idea.md'], content: '# Idea', propertiesJson: null, assets: [] },
      { source: 0, path: ['Projects', 'Idea.md'], content: '# Second', propertiesJson: null, assets: [] },
    ];
    const result = planMarkdownImport([], null, { entries, issues: [] }, 'rename');
    expect(result.imported.map(({ node }) => [node.name, node.content])).toEqual([
      ['Idea.md', '# Idea'], ['Idea (2).md', '# Second'],
    ]);
  });
});

it('encodes and restores nested notes, pinned tabs, tags and wiki links', () => {
  const note = {
    id: 'note', kind: 'file', name: 'Draft.md', content: '[[Draft]]',
    properties: [{ name: 'tags', value: 'project' }],
  } satisfies WorkspaceNode;
  const tree: WorkspaceNode[] = [{
    id: 'folder', kind: 'folder', name: 'Projects', children: [note],
  }];
  const encoded = encodeWorkspace({
    tree, wiki: buildWikiIndex(tree), active: 'note', openFiles: ['note', 'folder', 'missing'],
    pinnedFiles: ['note'], managedTags: ['Project'], expanded: ['folder'],
  });
  expect(encoded.tabs).toEqual([{ id: 'note', active: 1, pinned: 1 }]);
  expect(encoded.nodes).toMatchObject([
    { id: 'folder', parent: null, position: 0 },
    { id: 'note', parent: 'folder', position: 0, format: 'markdown', tags: ['Project'] },
  ]);

  const stored: StoredWorkspace = {
    ...encoded, revision: 1, legacyDigest: null,
    nodes: [
      { id: 'folder', kind: 'folder', name: 'Projects', parent: null, status: null },
      { ...note, parent: 'folder', status: null, tags: ['Project'] },
    ],
    wikiLinks: encoded.wikiChanges.flatMap(({ links }) => links),
  };
  const { snapshot, needsReindex } = decodeWorkspace(stored);
  expect(needsReindex).toBe(false);
  expect(snapshot).toMatchObject({ tree, active: 'note', openFiles: ['note'], pinnedFiles: ['note'], expanded: ['folder'] });
  expect(snapshot.wiki.outgoing.get('note')?.[0]?.targetId).toBe('note');
  expect(decodeWorkspace({ ...stored, wikiLinks: null }).needsReindex).toBe(true);
});

import { describe, expect, it } from 'vitest';
import { planMarkdownExport, planMarkdownImport } from '../src/lib/markdown-transfer';
import { destinationSiblings, moveWorkspaceNode, nameConflict } from '../src/lib/workspace-mutation';
import { find, type WorkspaceNode } from '../src/lib/workspace-tree';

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

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openWorkspaceDatabase, saveSnapshot } from '../src/lib/database/workspace-database';
import { buildWikiIndex } from '@kanso/core/wiki-index';
import { resetSettings, updateSettings } from '../src/stores/settings-store';
import { saveOnEditorFocusChange, saveOnWindowFocusChange, useWorkspaceStore } from '../src/stores/workspace-store';

vi.mock('../src/lib/database/workspace-database', () => ({
  openWorkspaceDatabase: vi.fn(),
  saveSnapshot: vi.fn(),
}));

const workspace = () => useWorkspaceStore.getState();

beforeEach(async () => {
  vi.useFakeTimers();
  resetSettings();
  const tree = [
    { id: 'first', kind: 'file' as const, name: 'First.md', content: 'Original' },
    { id: 'second', kind: 'file' as const, name: 'Second.md', content: '' },
  ];
  vi.mocked(openWorkspaceDatabase).mockResolvedValue({
    revision: 1,
    recoverySnapshot: null,
    snapshot: { tree, wiki: buildWikiIndex(tree), active: 'first', openFiles: ['first', 'second'], pinnedFiles: [], expanded: [], managedTags: [] },
  });
  vi.mocked(saveSnapshot).mockReset().mockResolvedValue(2);
  await workspace().initialize();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('workspace Auto Save', () => {
  it('waits for the configured delay after the latest edit', async () => {
    updateSettings({ autoSaveDelay: 500 });
    workspace().changeContent('Draft');
    await vi.advanceTimersByTimeAsync(450);
    workspace().changeContent('Latest draft');
    await vi.advanceTimersByTimeAsync(499);
    expect(saveSnapshot).not.toHaveBeenCalled();
    expect(workspace().dirtyFiles.has('first')).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(saveSnapshot).toHaveBeenCalledTimes(1);
    expect(workspace().dirtyFiles.size).toBe(0);
  });

  it('cancels pending Auto Save when switched off and still saves manually', async () => {
    workspace().changeContent('Draft');
    updateSettings({ autoSave: 'off' });
    workspace().activateFile('second');
    saveOnEditorFocusChange();
    saveOnWindowFocusChange();
    await vi.advanceTimersByTimeAsync(1000);
    expect(saveSnapshot).not.toHaveBeenCalled();
    expect([...workspace().dirtyFiles]).toEqual(['first']);
    workspace().saveWorkspace();
    await vi.advanceTimersByTimeAsync(0);
    expect(saveSnapshot).toHaveBeenCalledTimes(1);
    expect(workspace().dirtyFiles.size).toBe(0);
  });

  it('keeps an editor draft unsaved when another note is renamed with Auto Save off', async () => {
    updateSettings({ autoSave: 'off' });
    workspace().changeContent('Draft');
    expect(workspace().renameNode('second', 'Renamed.md')).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    expect(saveSnapshot).not.toHaveBeenCalled();
    expect([...workspace().dirtyFiles]).toEqual(['first']);
    await workspace().flushWorkspace();
    expect(vi.mocked(saveSnapshot).mock.calls[0][0].tree.map(({ name, content }) => [name, content])).toEqual([
      ['First.md', 'Draft'],
      ['Renamed.md', ''],
    ]);
  });

  it('saves on editor focus change, including a tab switch', async () => {
    updateSettings({ autoSave: 'onFocusChange' });
    workspace().changeContent('Draft');
    await vi.advanceTimersByTimeAsync(1000);
    expect(saveSnapshot).not.toHaveBeenCalled();
    workspace().activateFile('second');
    await vi.advanceTimersByTimeAsync(0);
    expect(saveSnapshot).toHaveBeenCalledTimes(1);
    expect(workspace().dirtyFiles.size).toBe(0);
    workspace().changeContent('Second draft');
    saveOnEditorFocusChange();
    await vi.advanceTimersByTimeAsync(0);
    expect(saveSnapshot).toHaveBeenCalledTimes(2);
  });

  it('waits for window focus loss in On Window Change mode', async () => {
    updateSettings({ autoSave: 'onWindowChange' });
    workspace().changeContent('Draft');
    workspace().activateFile('second');
    saveOnEditorFocusChange();
    await vi.advanceTimersByTimeAsync(1000);
    expect(saveSnapshot).not.toHaveBeenCalled();
    saveOnWindowFocusChange();
    await vi.advanceTimersByTimeAsync(0);
    expect(saveSnapshot).toHaveBeenCalledTimes(1);
    expect(workspace().dirtyFiles.size).toBe(0);
  });

  it('keeps the edited tab dirty when a write conflicts', async () => {
    vi.mocked(saveSnapshot).mockResolvedValueOnce(null);
    workspace().changeContent('Draft');
    await vi.advanceTimersByTimeAsync(180);
    expect(workspace().saveStatus).toBe('conflict');
    expect([...workspace().dirtyFiles]).toEqual(['first']);
  });
});

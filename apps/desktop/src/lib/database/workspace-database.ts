import { invoke } from '@tauri-apps/api/core';
import { buildWikiIndex } from '@kanso/core/wiki-index';
import { availableTree, find } from '@kanso/core/workspace-tree';
import { initialTree, parseLegacyWorkspace } from '@kanso/database/legacy-workspace';
import { decodeWorkspace, encodeWorkspace, type StoredWorkspace } from '@kanso/database/workspace';
import type { WikiIndex, WorkspaceSnapshot } from '@kanso/types';

const workspaceStorageKey = 'kanso-tree';

export function saveSnapshot(snapshot: WorkspaceSnapshot, revision: number | null, legacyDigest: string | null = null, previousWiki?: WikiIndex, recordHistory = true) {
  return invoke<number | null>('save_workspace', {
    revision,
    legacyDigest,
    history: recordHistory ? undefined : { enabled: false, snapshotIntervalMs: 0, maxVersionsPerNote: 1, maxAgeDays: null },
    snapshot: encodeWorkspace(snapshot, previousWiki),
  });
}

async function legacyDigest(snapshot: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(snapshot));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function readLegacyBackup(imported: string | null): Promise<string | null> {
  let pending: string | null = null;
  try {
    pending = localStorage.getItem(workspaceStorageKey);
    if (pending === null || imported === null || await legacyDigest(pending) !== imported) return pending;
    const current = localStorage.getItem(workspaceStorageKey);
    if (current !== pending) return current;
    localStorage.removeItem(workspaceStorageKey);
  } catch {
    return pending;
  }
  return null;
}

async function restoreWorkspace(stored: StoredWorkspace) {
  const { snapshot, needsReindex } = decodeWorkspace(stored);
  let revision = stored.revision;
  if (needsReindex) {
    const indexedRevision = await saveSnapshot(snapshot, revision, null, undefined, false);
    if (indexedRevision === null) {
      const current = await invoke<StoredWorkspace | null>('load_workspace');
      if (!current?.wikiLinks) throw new Error('Workspace indexing could not be confirmed.');
      return restoreWorkspace(current);
    }
    revision = indexedRevision;
  }
  return { snapshot, revision, recoverySnapshot: await readLegacyBackup(stored.legacyDigest) };
}

async function loadWorkspace() {
  const stored = await invoke<StoredWorkspace | null>('load_workspace');
  if (stored) return restoreWorkspace(stored);

  const legacy = localStorage.getItem(workspaceStorageKey);
  const imported = legacy === null ? null : parseLegacyWorkspace(legacy);
  const tree = imported ?? initialTree;
  const visible = availableTree(tree);
  const active = find(visible, 'welcome')?.kind === 'file' ? 'welcome' : '';
  const snapshot: WorkspaceSnapshot = {
    tree,
    wiki: buildWikiIndex(tree),
    active,
    openFiles: active ? [active] : [],
    pinnedFiles: [],
    managedTags: [],
    expanded: find(visible, 'journal')?.kind === 'folder' ? ['journal'] : [],
  };
  const migratedLegacy = imported && legacy !== null ? await legacyDigest(legacy) : null;
  await saveSnapshot(snapshot, null, migratedLegacy);
  const current = await invoke<StoredWorkspace | null>('load_workspace');
  if (!current) throw new Error('Workspace initialization could not be confirmed.');
  return restoreWorkspace(current);
}

let pendingLoad: ReturnType<typeof loadWorkspace> | undefined;

export function openWorkspaceDatabase() {
  pendingLoad ??= loadWorkspace().finally(() => { pendingLoad = undefined; });
  return pendingLoad;
}

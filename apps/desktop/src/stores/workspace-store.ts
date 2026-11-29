import { create } from 'zustand';
import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type { EditorLocation } from '@/components/editor/editor-breadcrumb';
import type { WikiLinkPreviewInfo } from '@/components/editor/wiki-link-preview';
import type { WikiCreateSuggestion, WikiSuggestion } from '@/components/editor/wiki-suggestions';
import { restoreNoteVersion } from '@/lib/database/history-database';
import { openWorkspaceDatabase, saveSnapshot } from '@/lib/database/workspace-database';
import type { TabSession, WorkspaceSnapshot } from '@kanso/types';
import { planMarkdownExport, planMarkdownImport } from '@kanso/core/markdown-transfer';
import type { ImportBatch, ImportChoice } from '@kanso/types';
import { noteTags, replaceNoteTags, tagKey, validTagName } from '@kanso/core/note-tags';
import { defaultTemplateNoteName, findFolderAncestorIds, resolveTemplateNotePlan } from '@kanso/core/template-note';
import { ambiguousWikiMatches, buildWikiIndex, editWikiIndex, refreshWikiStructure, resolveWikiLink, wikiNoteLocation, wikiTarget } from '@kanso/core/wiki-index';
import type { WikiIndex, WikiNote } from '@kanso/types';
import { notePreviewText, wikiLabel } from '@kanso/core/wiki-markdown';
import { destinationSiblings, locateWorkspaceNode, moveWorkspaceNode, nameConflict } from '@kanso/core/workspace-mutation';
import { buildWorkspaceSearch } from '@kanso/core/workspace-search';
import { buildWorkspaceTags, planTagMutation, type TagMutation } from '@kanso/core/workspace-tags';
import { availableTree, ensureNoteExtension, find, getNoteFormat, insert, listWorkspaceNotes, noteExtensionPattern, remove, update } from '@kanso/core/workspace-tree';
import type { NoteProperty, WorkspaceNode } from '@kanso/types';
import { getSettings, useSettingsStore } from './settings-store';
import { dismissToastByKey, notifyToast } from './toast-store';

const failedSaveKey = 'workspace-mutation-save';

export type SaveStatus = 'unsaved' | 'saved' | 'saving' | 'failed' | 'conflict' | 'unavailable';
export type RestoreVersionResult = 'restored' | 'saveFailed' | 'conflict' | 'reloadFailed';

export type CreateFromTemplateOptions = {
  name?: string;
  parentId?: string | null;
};

export type FileTabItem = {
  id: string;
  name: string;
  pinned: boolean;
};

type SearchIndex = ReturnType<typeof buildWorkspaceSearch>;
type TagCatalog = ReturnType<typeof buildWorkspaceTags>;

type Feedback = {
  key: string;
  message: string;
  applies: (tree: WorkspaceNode[], managedTags: string[]) => boolean;
  undo?: () => void;
};

type TagState = { tree: WorkspaceSnapshot['tree']; managed: string[] };

export type WorkspaceState = {
  tree: WorkspaceSnapshot['tree'];
  visibleTree: WorkspaceNode[];
  wiki: WikiIndex;
  wikiSuggestions: WikiSuggestion[];
  managedTags: string[];
  searchIndex: SearchIndex;
  tagCatalog: TagCatalog;
  tagNames: string[];
  active: string;
  openFiles: string[];
  pinnedFiles: string[];
  files: FileTabItem[];
  dirtyFiles: ReadonlySet<string>;
  activeNode: WorkspaceNode | undefined;
  editorLocation: EditorLocation | undefined;
  expanded: string[];
  saveStatus: SaveStatus;
  loading: boolean;
  recoverySnapshot: string | null;

  initialize: () => Promise<boolean>;
  flushWorkspace: () => Promise<boolean>;
  saveWorkspace: () => void;
  restoreVersion: (noteId: string, versionId: string) => Promise<RestoreVersionResult>;
  downloadWorkspaceCopy: (original?: boolean) => void;

  setExpanded: (updater: string[] | ((ids: string[]) => string[])) => void;
  openFile: (id: string) => void;
  activateFile: (id: string) => void;
  closeFile: (id: string) => void;
  closeOtherFiles: (id: string) => void;
  closeFilesToRight: (id: string) => void;
  toggleFilePin: (id: string) => void;
  reorderFile: (id: string, targetId: string) => void;
  cycleFile: (direction: -1 | 1) => boolean;

  createNamedNode: (parent: string | null, kind: WorkspaceNode['kind'], rawName: string) => boolean;
  renameNode: (id: string, rawName: string) => boolean;
  move: (id: string, parent: string | null) => void;
  changeNodeStatus: (id: string, status: WorkspaceNode['status']) => void;
  deletePermanently: (id: string) => void;
  toggleNoteFlag: (id: string, flag: 'starred' | 'template') => void;
  createFromTemplate: (id: string, options?: CreateFromTemplateOptions) => WorkspaceNode | null;
  changeContent: (content: string) => void;
  changeProperties: (properties: NoteProperty[]) => void;
  changeNoteTags: (values: string[]) => boolean;
  mutateTags: (mutation: TagMutation) => boolean;

  importMarkdownBatch: (batch: ImportBatch, destination: string | null, choice: ImportChoice) => ReturnType<typeof planMarkdownImport>;
  replaceImportedMarkdown: (id: string, original: string, content: string) => boolean;
  prepareMarkdownExport: (selection: string | string[] | null, includeTrash: boolean) => ReturnType<typeof planMarkdownExport>;

  getWikiNote: (target: string) => WikiNote | undefined;
  canCreateWikiNote: (target: string) => boolean;
  describeCreateWikiNote: (rawTarget: string) => WikiCreateSuggestion | null;
  createWikiNote: (rawTarget: string) => string | null;
  previewWikiLink: (rawTarget: string, alias?: string | null) => WikiLinkPreviewInfo;
  followWikiLink: (target: string) => void;
};

let saved: { snapshot: WorkspaceSnapshot; revision: number } | null = null;
let savedNotes = new Map<string, WorkspaceNode>();
let latest: WorkspaceSnapshot | null = null;
let inFlight: Promise<boolean> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let pendingWikiResetScheduled = false;

const pendingFeedback = new Map<string, Feedback>();
let feedbackScheduled = false;

const latestReversibleChange = new Map<string, symbol>();
const pendingCreatedWikiTargets = new Map<string, string>();

function folderDisplayPath(nodes: WorkspaceNode[], folderId: string, prefix = ''): string | null {
  for (const node of nodes) {
    if (node.kind !== 'folder') continue;
    const path = prefix ? `${prefix}/${node.name}` : node.name;
    if (node.id === folderId) return path;
    const nested = node.children && folderDisplayPath(node.children, folderId, path);
    if (nested) return nested;
  }
  return null;
}

function buildWikiSuggestions(catalog: WikiIndex['catalog']): WikiSuggestion[] {
  return Array.from(catalog.notes.values())
    .flatMap((note) => {
      const target = note.active ? wikiTarget(catalog, note) : null;
      return target ? [{ ...note, target }] : [];
    })
    .sort((left, right) => left.name.localeCompare(right.name) || left.path.localeCompare(right.path));
}

function buildTagNames(tagCatalog: TagCatalog, previousNames: string[]): string[] {
  const nextNames = [...tagCatalog.values()].map(({ name }) => name).sort((a, b) => a.localeCompare(b));
  if (nextNames.length === previousNames.length && nextNames.every((name, index) => name === previousNames[index])) {
    return previousNames;
  }
  return nextNames;
}

function buildFilesList(
  openFiles: string[],
  pinnedFiles: string[],
  searchIndex: SearchIndex,
  previousFiles: FileTabItem[],
): FileTabItem[] {
  const next = openFiles.flatMap((id) => {
    const file = searchIndex.notes.get(id)?.note;
    return file ? [{ id, name: file.name, pinned: pinnedFiles.includes(id) }] : [];
  });
  if (
    next.length === previousFiles.length
    && next.every((item, index) => {
      const prev = previousFiles[index];
      return item.id === prev.id && item.name === prev.name && item.pinned === prev.pinned;
    })
  ) {
    return previousFiles;
  }
  return next;
}

function trackDirtyFiles(searchIndex: SearchIndex, previous: ReadonlySet<string>): ReadonlySet<string> {
  const dirty = new Set<string>();
  for (const [id, { note }] of searchIndex.notes) {
    const persisted = savedNotes.get(id);
    if (!persisted || (note.content ?? '') !== (persisted.content ?? '')
      || (note.properties !== persisted.properties && JSON.stringify(note.properties ?? []) !== JSON.stringify(persisted.properties ?? []))) {
      dirty.add(id);
    }
  }
  return dirty.size === previous.size && [...dirty].every((id) => previous.has(id)) ? previous : dirty;
}

function buildEditorLocation(
  activeId: string,
  searchIndex: SearchIndex,
  previousLocation: EditorLocation | undefined,
): EditorLocation | undefined {
  const activeLocation = activeId ? searchIndex.notes.get(activeId) : undefined;
  if (!activeLocation) return undefined;
  const folders = activeLocation.folders.flatMap((id) => {
    const folder = searchIndex.folders.get(id);
    return folder ? [{ id, name: folder.name, path: folder.path }] : [];
  });
  if (
    previousLocation
    && previousLocation.note.id === activeLocation.note.id
    && previousLocation.note.name === activeLocation.note.name
    && previousLocation.archived === activeLocation.archived
    && previousLocation.folders.length === folders.length
    && previousLocation.folders.every((folder, index) => {
      const nextFolder = folders[index];
      return folder.id === nextFolder.id && folder.name === nextFolder.name && folder.path === nextFolder.path;
    })
  ) {
    return previousLocation;
  }
  return {
    note: { id: activeLocation.note.id, name: activeLocation.note.name },
    archived: activeLocation.archived,
    folders,
  };
}

function toSnapshot(state: Pick<WorkspaceState, 'tree' | 'wiki' | 'managedTags' | 'active' | 'openFiles' | 'pinnedFiles' | 'expanded'>): WorkspaceSnapshot {
  return {
    tree: state.tree,
    wiki: state.wiki,
    managedTags: state.managedTags,
    active: state.active,
    openFiles: state.openFiles,
    pinnedFiles: state.pinnedFiles,
    expanded: state.expanded,
  };
}

function scheduleWikiTargetClear() {
  if (pendingWikiResetScheduled || !pendingCreatedWikiTargets.size) return;
  pendingWikiResetScheduled = true;
  queueMicrotask(() => {
    pendingWikiResetScheduled = false;
    pendingCreatedWikiTargets.clear();
  });
}

function mutationError(message: string) {
  notifyToast({ key: 'workspace-mutation-validation', kind: 'error', message });
}

function publishFeedback(batch: Feedback[]) {
  const { tree, managedTags } = useWorkspaceStore.getState();
  for (const feedback of batch) {
    if (!feedback.applies(tree, managedTags)) continue;
    notifyToast({
      key: feedback.key,
      kind: 'success',
      message: feedback.message,
      action: feedback.undo ? { label: 'Undo', run: feedback.undo } : undefined,
    });
  }
}

function confirmSaved() {
  const confirmed = [...pendingFeedback.values()];
  pendingFeedback.clear();
  dismissToastByKey(failedSaveKey);
  publishFeedback(confirmed);
}

function reportSaveFailure() {
  if (!pendingFeedback.size) return;
  notifyToast({
    key: failedSaveKey,
    kind: 'error',
    message: 'Workspace changes could not be saved.',
    action: { label: 'Retry save', run: () => useWorkspaceStore.getState().saveWorkspace() },
  });
}

function afterSave(feedback: Feedback) {
  pendingFeedback.set(feedback.key, feedback);
  if (feedbackScheduled) return;
  feedbackScheduled = true;
  queueMicrotask(() => {
    feedbackScheduled = false;
    const { dirtyFiles, flushWorkspace } = useWorkspaceStore.getState();
    if (!dirtyFiles.size && pendingFeedback.size) {
      void flushWorkspace();
    }
  });
}

function cancelAutoSave() {
  if (saveTimer !== null) clearTimeout(saveTimer);
  saveTimer = null;
}

function scheduleAutoSave() {
  cancelAutoSave();
  const { autoSave, autoSaveDelay } = getSettings();
  if (autoSave !== 'afterDelay' || !saved || latest === saved.snapshot || inFlight) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void useWorkspaceStore.getState().flushWorkspace();
  }, autoSaveDelay);
}

function deriveAndTrack(
  previous: WorkspaceState,
  patch: Partial<Pick<WorkspaceState, 'tree' | 'wiki' | 'managedTags' | 'active' | 'openFiles' | 'pinnedFiles' | 'expanded'>>,
): Partial<WorkspaceState> {
  const tree = patch.tree ?? previous.tree;
  const wiki = patch.wiki ?? previous.wiki;
  const managedTags = patch.managedTags ?? previous.managedTags;
  const active = patch.active ?? previous.active;
  const openFiles = patch.openFiles ?? previous.openFiles;
  const pinnedFiles = patch.pinnedFiles ?? previous.pinnedFiles;
  const expanded = patch.expanded ?? previous.expanded;

  if (tree !== previous.tree) {
    scheduleWikiTargetClear();
  }

  const visibleTree = tree === previous.tree ? previous.visibleTree : availableTree(tree);
  const searchIndex = tree === previous.tree && managedTags === previous.managedTags
    ? previous.searchIndex
    : buildWorkspaceSearch(tree, managedTags);
  const tagCatalog = tree === previous.tree && managedTags === previous.managedTags
    ? previous.tagCatalog
    : buildWorkspaceTags(tree, managedTags);
  const tagNames = tagCatalog === previous.tagCatalog ? previous.tagNames : buildTagNames(tagCatalog, previous.tagNames);
  const wikiSuggestions = wiki.catalog === previous.wiki.catalog ? previous.wikiSuggestions : buildWikiSuggestions(wiki.catalog);
  const activeNode = searchIndex.notes.get(active)?.note;
  const editorLocation = buildEditorLocation(active, searchIndex, previous.editorLocation);
  const files = buildFilesList(openFiles, pinnedFiles, searchIndex, previous.files);

  const nextSnapshot = toSnapshot({ tree, wiki, managedTags, active, openFiles, pinnedFiles, expanded });
  let nextSaveStatus = previous.saveStatus;

  if (!previous.loading && saved) {
    const savedSnap = saved.snapshot;
    if (
      savedSnap.tree === tree
      && savedSnap.wiki === wiki
      && savedSnap.managedTags === managedTags
      && savedSnap.active === active
      && savedSnap.openFiles === openFiles
      && savedSnap.pinnedFiles === pinnedFiles
      && savedSnap.expanded === expanded
    ) {
      saved.snapshot = nextSnapshot;
    }
    latest = nextSnapshot;
    if (saved.snapshot !== nextSnapshot && !inFlight) {
      nextSaveStatus = previous.saveStatus === 'failed' || previous.saveStatus === 'conflict'
        ? previous.saveStatus
        : 'unsaved';
      scheduleAutoSave();
    }
  }

  return {
    tree,
    visibleTree,
    wiki,
    wikiSuggestions,
    managedTags,
    searchIndex,
    tagCatalog,
    tagNames,
    active,
    openFiles,
    pinnedFiles,
    files,
    dirtyFiles: searchIndex === previous.searchIndex ? previous.dirtyFiles : trackDirtyFiles(searchIndex, previous.dirtyFiles),
    activeNode,
    editorLocation,
    expanded,
    saveStatus: nextSaveStatus,
  };
}

function mutatePersisted(
  recipe: (previous: WorkspaceState) => Partial<Pick<WorkspaceState, 'tree' | 'wiki' | 'managedTags' | 'active' | 'openFiles' | 'pinnedFiles' | 'expanded'>> | null,
) {
  useWorkspaceStore.setState((previous) => {
    const patch = recipe(previous);
    if (!patch) return previous;
    return deriveAndTrack(previous, patch);
  });
}

function setTree(change: (tree: WorkspaceSnapshot['tree']) => WorkspaceSnapshot['tree']) {
  mutatePersisted((previous) => {
    const next = change(previous.tree);
    if (next === previous.tree) return null;
    return refreshWikiStructure(next, previous.wiki);
  });
}

function updateNote(id: string, change: Parameters<typeof update>[2], content?: string) {
  mutatePersisted((previous) => {
    const tree = update(previous.tree, id, change);
    const wiki = content === undefined ? previous.wiki : editWikiIndex(previous.wiki, id, content);
    if (tree === previous.tree && wiki === previous.wiki) return null;
    return { tree, wiki };
  });
}

function applyTagState(change: (state: TagState) => TagState | null) {
  mutatePersisted((previous) => {
    const next = change({ tree: previous.tree, managed: previous.managedTags });
    if (!next) return null;
    return {
      tree: next.tree,
      wiki: next.tree === previous.tree ? previous.wiki : buildWikiIndex(next.tree),
      managedTags: next.managed,
    };
  });
}

function setTabSession(change: (session: TabSession) => TabSession) {
  mutatePersisted((previous) => {
    const session: TabSession = {
      active: previous.active,
      openFiles: previous.openFiles,
      pinnedFiles: previous.pinnedFiles,
    };
    const next = change(session);
    if (next === session) return null;
    return {
      active: next.active,
      openFiles: next.openFiles,
      pinnedFiles: next.pinnedFiles,
    };
  });
}

function closeFiles(shouldClose: (id: string, index: number, files: string[], pinned: string[]) => boolean) {
  setTabSession((session) => {
    const remaining = session.openFiles.filter((id, index, files) => !shouldClose(id, index, files, session.pinnedFiles));
    if (remaining.length === session.openFiles.length) return session;
    const remainingIds = new Set(remaining);
    const activeIndex = session.openFiles.indexOf(session.active);
    const nextActive = session.openFiles.slice(activeIndex + 1).find((id) => remainingIds.has(id))
      ?? session.openFiles.slice(0, activeIndex).reverse().find((id) => remainingIds.has(id));
    return {
      active: remainingIds.has(session.active) ? session.active : nextActive ?? remaining[0] ?? '',
      openFiles: remaining,
      pinnedFiles: session.pinnedFiles.filter((id) => remainingIds.has(id)),
    };
  });
}

function closeNodeFiles(node: WorkspaceNode) {
  const { searchIndex } = useWorkspaceStore.getState();
  const contains = (id: string) => node.id === id || Boolean(find(node.children ?? [], id));
  closeFiles((id) => contains(id) || !searchIndex.notes.has(id));
}

function createWorkspaceNote(node: WorkspaceNode, parent: string | null) {
  setTree((nodes) => insert(nodes, parent, node));
  afterSave({
    key: `created:${node.id}`,
    message: node.kind === 'folder' ? 'Folder created.' : 'Note created.',
    applies: (nodes) => Boolean(find(nodes, node.id)),
  });
}

function expandNoteAncestors(parentId: string | null) {
  if (!parentId) return;
  const { visibleTree, setExpanded } = useWorkspaceStore.getState();
  const ancestors = findFolderAncestorIds(visibleTree, parentId);
  setExpanded((folders) => [...new Set([...folders, ...(ancestors ?? [parentId])])]);
}

function reversibleChange(
  id: string,
  description: string,
  apply: (nodes: WorkspaceNode[]) => WorkspaceNode[],
  stillApplied: (nodes: WorkspaceNode[]) => boolean,
  reverse: (nodes: WorkspaceNode[]) => WorkspaceNode[] | null,
) {
  const original = locateWorkspaceNode(useWorkspaceStore.getState().tree, id);
  if (!original) return;
  const key = `workspace-change:${id}`;
  const change = Symbol();
  latestReversibleChange.set(id, change);
  const applies = (nodes: WorkspaceNode[]) => latestReversibleChange.get(id) === change && stillApplied(nodes);
  setTree(apply);
  afterSave({
    key,
    message: description,
    applies,
    undo() {
      const nodes = useWorkspaceStore.getState().tree;
      if (!applies(nodes) || !reverse(nodes)) {
        mutationError('Undo is unavailable. The item or its destination changed.');
        return;
      }
      latestReversibleChange.delete(id);
      setTree((current) => stillApplied(current) ? reverse(current) ?? current : current);
      afterSave({
        key,
        message: 'Workspace change undone.',
        applies: (current) => {
          const restored = locateWorkspaceNode(current, id);
          return restored?.parent === original.parent && restored.node.status === original.node.status;
        },
      });
    },
  });
}

const initialWiki = buildWikiIndex([]);
const initialSearch = buildWorkspaceSearch([]);
const initialTags = buildWorkspaceTags([], []);

export const useWorkspaceStore = create<WorkspaceState>()((set, get) => ({
  tree: [],
  visibleTree: [],
  wiki: initialWiki,
  wikiSuggestions: [],
  managedTags: [],
  searchIndex: initialSearch,
  tagCatalog: initialTags,
  tagNames: [],
  active: '',
  openFiles: [],
  pinnedFiles: [],
  files: [],
  dirtyFiles: new Set(),
  activeNode: undefined,
  editorLocation: undefined,
  expanded: [],
  saveStatus: 'saved',
  loading: true,
  recoverySnapshot: null,

  async initialize() {
    cancelAutoSave();
    set({ loading: true });
    try {
      const workspace = await openWorkspaceDatabase();
      saved = workspace;
      savedNotes = new Map(listWorkspaceNotes(workspace.snapshot.tree).map((note) => [note.id, note]));
      latest = workspace.snapshot;
      pendingCreatedWikiTargets.clear();

      const { tree, wiki, managedTags, active, openFiles, pinnedFiles, expanded } = workspace.snapshot;
      const visibleTree = availableTree(tree);
      const searchIndex = buildWorkspaceSearch(tree, managedTags);
      const tagCatalog = buildWorkspaceTags(tree, managedTags);
      const tagNames = buildTagNames(tagCatalog, get().tagNames);
      const wikiSuggestions = buildWikiSuggestions(wiki.catalog);
      const activeNode = searchIndex.notes.get(active)?.note;
      const editorLocation = buildEditorLocation(active, searchIndex, get().editorLocation);
      const files = buildFilesList(openFiles, pinnedFiles, searchIndex, get().files);

      set({
        tree,
        visibleTree,
        wiki,
        wikiSuggestions,
        managedTags,
        searchIndex,
        tagCatalog,
        tagNames,
        active,
        openFiles,
        pinnedFiles,
        files,
        dirtyFiles: new Set(),
        activeNode,
        editorLocation,
        expanded,
        recoverySnapshot: workspace.recoverySnapshot,
        saveStatus: 'saved',
        loading: false,
      });
      return true;
    } catch (error) {
      console.error('Could not open the workspace database', error);
      set({ saveStatus: 'unavailable', loading: false });
      return false;
    }
  },

  flushWorkspace() {
    cancelAutoSave();
    if (inFlight) return inFlight;
    const previous = saved;
    const current = latest;
    if (!previous || !current || previous.snapshot === current) {
      if (previous && pendingFeedback.size) confirmSaved();
      return Promise.resolve(true);
    }

    set({ saveStatus: 'saving' });
    inFlight = (async () => {
      let next = current;
      let revision = previous.revision;
      let persistedWiki = previous.snapshot.wiki;
      while (true) {
        try {
          const result = await saveSnapshot(next, revision, null, persistedWiki);
          if (result === null) {
            set({ saveStatus: 'conflict' });
            reportSaveFailure();
            return false;
          }
          revision = result;
          persistedWiki = next.wiki;
          if (next.tree !== saved?.snapshot.tree) {
            savedNotes = new Map(listWorkspaceNotes(next.tree).map((note) => [note.id, note]));
          }
          saved = { snapshot: next, revision };
          set(({ searchIndex, dirtyFiles }) => ({ dirtyFiles: trackDirtyFiles(searchIndex, dirtyFiles) }));
        } catch (error) {
          console.error('Could not save the workspace', error);
          set({ saveStatus: 'failed' });
          reportSaveFailure();
          return false;
        }
        if (!latest || next === latest) {
          set({ saveStatus: 'saved' });
          if (pendingFeedback.size) confirmSaved();
          return true;
        }
        next = latest;
      }
    })().finally(() => {
      inFlight = null;
    });
    return inFlight;
  },

  saveWorkspace() {
    if (saved) {
      void get().flushWorkspace();
    } else {
      void get().initialize();
    }
  },

  async restoreVersion(noteId, versionId) {
    if (!await get().flushWorkspace() || !saved) return 'saveFailed';
    const restored = await restoreNoteVersion(noteId, versionId, saved.revision, true);
    if (restored === null) {
      set({ saveStatus: 'conflict' });
      return 'conflict';
    }
    saved = null;
    return await get().initialize() ? 'restored' : 'reloadFailed';
  },

  downloadWorkspaceCopy(original = false) {
    const { recoverySnapshot, tree } = get();
    const snapshot = original ? recoverySnapshot : JSON.stringify(tree, null, 2);
    if (snapshot === null) return;
    const url = URL.createObjectURL(new Blob([snapshot], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = original ? 'kanso-workspace-recovery.json' : 'kanso-workspace-unsaved.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  setExpanded(updater) {
    mutatePersisted((previous) => {
      const next = typeof updater === 'function' ? updater(previous.expanded) : updater;
      return next === previous.expanded ? null : { expanded: next };
    });
  },

  openFile(id) {
    if (!get().searchIndex.notes.has(id)) return;
    get().activateFile(id);
    const lastOpenedAt = Date.now();
    updateNote(id, (node) => ({ ...node, lastOpenedAt }));
  },

  activateFile(id) {
    setTabSession((session) => session.active === id ? session : {
      ...session,
      active: id,
      openFiles: session.openFiles.includes(id) ? session.openFiles : [...session.openFiles, id],
    });
  },

  closeFile(id) {
    closeFiles((file) => file === id);
  },

  closeOtherFiles(id) {
    closeFiles((file, _index, files, pins) => files.includes(id) && file !== id && !pins.includes(file));
  },

  closeFilesToRight(id) {
    closeFiles((file, index, files, pins) => {
      const target = files.indexOf(id);
      return target !== -1 && index > target && !pins.includes(file);
    });
  },

  toggleFilePin(id) {
    setTabSession((session) => {
      if (!session.openFiles.includes(id)) return session;
      const pinnedFiles = session.pinnedFiles.includes(id)
        ? session.pinnedFiles.filter((file) => file !== id)
        : [...session.pinnedFiles, id];
      return { ...session, pinnedFiles };
    });
  },

  reorderFile(id, targetId) {
    setTabSession((session) => {
      const from = session.openFiles.indexOf(id);
      const to = session.openFiles.indexOf(targetId);
      if (from === -1 || to === -1 || from === to) return session;
      const openFiles = [...session.openFiles];
      openFiles.splice(from, 1);
      openFiles.splice(to, 0, id);
      return { ...session, openFiles };
    });
  },

  cycleFile(direction) {
    const { openFiles, active } = get();
    const index = openFiles.indexOf(active);
    if (openFiles.length < 2 || index === -1) return false;
    get().openFile(openFiles[(index + direction + openFiles.length) % openFiles.length]);
    return true;
  },

  createNamedNode(parent, kind, rawName) {
    const trimmed = rawName.trim();
    if (!trimmed) return true;
    const node: WorkspaceNode = {
      id: crypto.randomUUID(),
      name: kind === 'folder' ? trimmed : ensureNoteExtension(trimmed),
      kind,
      content: '',
      lastOpenedAt: kind === 'file' ? Date.now() : undefined,
      children: kind === 'folder' ? [] : undefined,
    };
    const siblings = destinationSiblings(get().tree, parent);
    if (!siblings || nameConflict(siblings, node.name)) {
      mutationError(siblings ? 'That name is already used in this folder. Enter another name.' : 'The destination folder is unavailable.');
      return false;
    }
    createWorkspaceNote(node, parent);
    if (node.kind === 'file') {
      get().activateFile(node.id);
    }
    return true;
  },

  renameNode(id, rawName) {
    const entry = locateWorkspaceNode(get().tree, id);
    const trimmed = rawName.trim();
    if (!entry || !trimmed) return true;
    const nextName = entry.node.kind === 'file' ? ensureNoteExtension(trimmed) : trimmed;
    if (nextName === entry.node.name) return true;
    const siblings = destinationSiblings(get().tree, entry.parent, true);
    if (!siblings || nameConflict(siblings, nextName, id)) {
      mutationError('Rename failed. Choose a name that is available in this folder.');
      return false;
    }
    setTree((nodes) => update(nodes, id, (node) => ({ ...node, name: nextName })));
    afterSave({ key: `renamed:${id}`, message: `Renamed to “${nextName}”.`, applies: (nodes) => find(nodes, id)?.name === nextName });
    return true;
  },

  move(id, parent) {
    if (!id) return;
    const nodes = get().tree;
    const entry = locateWorkspaceNode(nodes, id);
    if (!entry || entry.parent === parent) return;
    const siblings = destinationSiblings(nodes, parent);
    if (entry.status || !siblings || id === parent || (parent !== null && find(entry.node.children ?? [], parent))) {
      mutationError('Move failed. Choose an available folder outside the item.');
      return;
    }
    if (nameConflict(siblings, entry.node.name)) {
      mutationError('Move failed. That name is already used in the destination folder.');
      return;
    }
    reversibleChange(
      id,
      `Moved “${entry.node.name}”.`,
      (current) => moveWorkspaceNode(current, id, parent),
      (current) => {
        const moved = locateWorkspaceNode(current, id);
        return moved?.parent === parent && !moved.status;
      },
      (current) => {
        const moved = locateWorkspaceNode(current, id);
        const originalSiblings = destinationSiblings(current, entry.parent);
        if (
          !moved
          || !originalSiblings
          || nameConflict(originalSiblings, moved.node.name, id)
          || (entry.parent !== null && find(moved.node.children ?? [], entry.parent))
        ) {
          return null;
        }
        return moveWorkspaceNode(current, id, entry.parent, entry.index);
      },
    );
    if (parent) {
      get().setExpanded((expanded) => (expanded.includes(parent) ? expanded : [...expanded, parent]));
    }
  },

  changeNodeStatus(id, status) {
    const tree = get().tree;
    const entry = locateWorkspaceNode(tree, id);
    if (!entry || entry.node.status === status) return;
    const originalStatus = entry.node.status;
    if (!status) {
      const siblings = destinationSiblings(tree, entry.parent, true);
      if (!siblings || nameConflict(siblings, entry.node.name, id)) {
        mutationError('Restore failed. The original folder or name is unavailable.');
        return;
      }
    }
    const setStatus = (nodes: WorkspaceNode[], nextStatus: WorkspaceNode['status']) =>
      update(nodes, id, (node) => ({ ...node, status: nextStatus }));
    const applies = (nodes: WorkspaceNode[]) => {
      const current = locateWorkspaceNode(nodes, id);
      return current !== undefined && current.parent === entry.parent && current.node.status === status;
    };
    if (status) {
      reversibleChange(
        id,
        status === 'archived' ? `Archived “${entry.node.name}”.` : `Moved “${entry.node.name}” to Trash.`,
        (nodes) => setStatus(nodes, status),
        applies,
        (nodes) => {
          const current = locateWorkspaceNode(nodes, id);
          const siblings = destinationSiblings(nodes, entry.parent, true);
          if (!current || !siblings || (originalStatus !== 'trashed' && nameConflict(siblings, current.node.name, id))) return null;
          return setStatus(nodes, originalStatus);
        },
      );
      closeNodeFiles(entry.node);
    } else {
      latestReversibleChange.delete(id);
      setTree((nodes) => setStatus(nodes, undefined));
      afterSave({ key: `workspace-change:${id}`, message: `Restored “${entry.node.name}”.`, applies });
    }
  },

  deletePermanently(id) {
    const node = find(get().tree, id);
    if (node?.status !== 'trashed' || !confirm(`Permanently delete “${node.name}” and its contents?`)) return;
    latestReversibleChange.delete(id);
    setTree((nodes) => remove(nodes, id));
    closeNodeFiles(node);
    afterSave({ key: `workspace-change:${id}`, message: `Permanently deleted “${node.name}”.`, applies: (nodes) => !find(nodes, id) });
  },

  toggleNoteFlag(id, flag) {
    const note = find(get().tree, id);
    if (note?.kind !== 'file') return;
    const enabled = !note[flag];
    updateNote(id, (node) => (node.kind === 'file' ? { ...node, [flag]: enabled } : node));
    if (flag === 'starred') {
      afterSave({
        key: `starred:${id}`,
        message: `${enabled ? 'Starred' : 'Unstarred'} “${note.name}”.`,
        applies: (nodes) => find(nodes, id)?.starred === enabled,
      });
    }
  },

  createFromTemplate(id, options = {}) {
    const { visibleTree, tree } = get();
    const template = find(visibleTree, id);
    if (!template?.template) return null;
    const destinationParentId = options.parentId ?? null;
    const plan = resolveTemplateNotePlan({
      templateName: template.name,
      rawName: options.name ?? defaultTemplateNoteName(template.name, destinationParentId, tree),
      destinationFolderId: destinationParentId,
      tree,
    });
    if (!plan.valid) return null;

    const ancestorIds = destinationParentId === null ? [] : findFolderAncestorIds(visibleTree, destinationParentId);
    if (ancestorIds === null) return null;

    const note: WorkspaceNode = {
      id: crypto.randomUUID(),
      kind: 'file',
      name: plan.resolvedName,
      content: template.content ?? '',
      properties: template.properties?.map((property) => ({ ...property })),
      lastOpenedAt: Date.now(),
    };
    createWorkspaceNote(note, destinationParentId);
    if (ancestorIds.length > 0) {
      get().setExpanded((current) => [...new Set([...current, ...ancestorIds])]);
    }
    get().activateFile(note.id);
    return note;
  },

  changeContent(content) {
    const { active } = get();
    updateNote(active, (node) => ({ ...node, content }), content);
  },

  changeProperties(properties) {
    const { active } = get();
    updateNote(active, (node) => ({ ...node, properties }));
  },

  changeNoteTags(values) {
    const { tree, active, tagCatalog } = get();
    const note = find(tree, active);
    if (!note || values.some((tag) => !validTagName(tag))) return false;
    const canonical = values.map((tag) => tagCatalog.get(tagKey(tag))?.name ?? tag.trim());
    const next = replaceNoteTags(note, canonical);
    if (!next) {
      mutationError('Edit the YAML tags in Source Mode before changing these tags.');
      return false;
    }
    applyTagState(({ tree: currentTree, managed }) => {
      const current = find(currentTree, active);
      if (!current) return null;
      const updated = current === note ? next : replaceNoteTags(current, canonical);
      return updated ? { tree: update(currentTree, active, () => updated), managed } : null;
    });
    afterSave({
      key: `note-tags:${active}`,
      message: 'Note tags updated.',
      applies: (nodes) => {
        const updated = find(nodes, active);
        return Boolean(updated) && JSON.stringify(noteTags(updated!)) === JSON.stringify(noteTags(next));
      },
    });
    return true;
  },

  mutateTags(mutation) {
    const { tree: originalTree, managedTags: originalManaged } = get();
    const plan = planTagMutation(originalTree, originalManaged, mutation);
    if ('error' in plan) {
      mutationError(plan.error);
      return false;
    }
    applyTagState((current) => {
      if (current.tree === originalTree && current.managed === originalManaged) return plan;
      const refreshed = planTagMutation(current.tree, current.managed, mutation);
      return 'error' in refreshed ? null : refreshed;
    });
    const targetName = mutation.name?.trim() ?? '';
    const targetKey = tagKey(targetName);
    const action = { create: 'created', rename: 'renamed', merge: 'merged', remove: 'removed' }[mutation.kind];
    afterSave({
      key: 'workspace-tags',
      message: `Tag ${action}.`,
      applies: (nodes, retained) => {
        const next = buildWorkspaceTags(nodes, retained);
        const sourceGone = !mutation.source || mutation.source === targetKey || !next.has(mutation.source);
        if (mutation.kind === 'remove') return sourceGone;
        if (mutation.kind === 'merge') return sourceGone && next.has(targetKey);
        return sourceGone && next.get(targetKey)?.name === targetName;
      },
    });
    return true;
  },

  importMarkdownBatch(batch, destination, choice) {
    const plan = planMarkdownImport(get().tree, destination, batch, choice);
    if (plan.imported.length || plan.folderCount) {
      setTree(() => plan.tree);
      if (destination) {
        get().setExpanded((ids) => (ids.includes(destination) ? ids : [...ids, destination]));
      }
    }
    return plan;
  },

  replaceImportedMarkdown(id, original, content) {
    if (find(get().tree, id)?.content !== original) return false;
    updateNote(id, (note) => ({ ...note, content }), content);
    return true;
  },

  prepareMarkdownExport(selection, includeTrash) {
    return planMarkdownExport(get().tree, selection, includeTrash);
  },

  getWikiNote(target) {
    const { wiki, active } = get();
    const linked = wiki.outgoing.get(active)?.find((link) => link.target === target);
    return linked?.targetId ? wiki.catalog.notes.get(linked.targetId) : resolveWikiLink(wiki.catalog, target);
  },

  canCreateWikiNote(target) {
    return Boolean(wikiNoteLocation(get().wiki.catalog, target));
  },

  describeCreateWikiNote(rawTarget) {
    const trimmed = rawTarget.trim();
    if (!trimmed) return null;
    const { wiki, tree } = get();
    if (get().getWikiNote(trimmed) ?? resolveWikiLink(wiki.catalog, trimmed)) return null;
    if (ambiguousWikiMatches(wiki.catalog, trimmed).length > 0) return null;
    const location = wikiNoteLocation(wiki.catalog, trimmed);
    if (!location) return null;
    const siblings = destinationSiblings(tree, location.parent);
    if (!siblings || nameConflict(siblings, location.name)) return null;
    const folderPath = location.parent ? folderDisplayPath(tree, location.parent) : null;
    if (location.parent && !folderPath) return null;
    return {
      target: trimmed,
      name: location.name,
      path: folderPath ? `${folderPath}/${location.name}` : location.name,
    };
  },

  createWikiNote(rawTarget) {
    const trimmed = rawTarget.trim();
    if (!trimmed) return null;
    const { wiki, tree } = get();
    const existing = get().getWikiNote(trimmed) ?? resolveWikiLink(wiki.catalog, trimmed);
    if (existing) {
      return existing.active ? (wikiTarget(wiki.catalog, existing) ?? trimmed) : null;
    }
    if (ambiguousWikiMatches(wiki.catalog, trimmed).length > 0) return null;
    const location = wikiNoteLocation(wiki.catalog, trimmed);
    if (!location) return null;

    const noteStem = location.name.replace(noteExtensionPattern, '');
    const folderPath = location.parent ? folderDisplayPath(tree, location.parent) : null;
    if (location.parent && !folderPath) return null;

    const pendingKey = `${location.parent ?? 'root'}:${location.name.normalize('NFC').toLowerCase()}`;
    const pendingTarget = pendingCreatedWikiTargets.get(pendingKey);
    if (pendingTarget) return pendingTarget;

    const siblings = destinationSiblings(tree, location.parent);
    if (!siblings || nameConflict(siblings, location.name)) {
      mutationError('The linked note could not be created. Its destination or name is unavailable.');
      return null;
    }

    let insertedTarget = noteStem;
    if (folderPath) {
      insertedTarget = `${folderPath}/${noteStem}`;
    } else if (trimmed.startsWith('/')) {
      if (resolveWikiLink(wiki.catalog, noteStem) || ambiguousWikiMatches(wiki.catalog, noteStem).length > 0) {
        insertedTarget = `/${noteStem}`;
      }
    }

    const id = crypto.randomUUID();
    createWorkspaceNote({ id, name: location.name, kind: 'file', content: '', lastOpenedAt: Date.now() }, location.parent);
    expandNoteAncestors(location.parent);
    pendingCreatedWikiTargets.set(pendingKey, insertedTarget);
    return insertedTarget;
  },

  previewWikiLink(rawTarget, alias = null) {
    const trimmedTarget = rawTarget.trim();
    const cleanAlias = alias?.trim() || null;
    const { wiki, tree } = get();
    const note = get().getWikiNote(trimmedTarget) ?? resolveWikiLink(wiki.catalog, trimmedTarget);
    if (note) {
      const workspaceNote = find(tree, note.id);
      const snippet = workspaceNote
        ? notePreviewText(workspaceNote.content ?? '', getNoteFormat(note.path) === 'markdown')
        : '';
      return {
        target: trimmedTarget,
        alias: cleanAlias,
        status: note.active ? 'resolved' : 'inactive',
        title: note.name,
        path: note.path,
        snippet,
        canCreate: false,
      };
    }
    const matches = ambiguousWikiMatches(wiki.catalog, trimmedTarget);
    if (matches.length > 0) {
      return {
        target: trimmedTarget,
        alias: cleanAlias,
        status: 'ambiguous',
        title: wikiLabel(trimmedTarget),
        path: null,
        snippet: '',
        canCreate: false,
        matches: matches.map((match) => match.path),
      };
    }
    const location = wikiNoteLocation(wiki.catalog, trimmedTarget);
    return {
      target: trimmedTarget,
      alias: cleanAlias,
      status: 'missing',
      title: location ? location.name.replace(noteExtensionPattern, '') : wikiLabel(trimmedTarget),
      path: null,
      snippet: '',
      canCreate: Boolean(location),
    };
  },

  followWikiLink(target) {
    const note = get().getWikiNote(target);
    if (note) {
      if (note.active) get().openFile(note.id);
      return;
    }
    const location = wikiNoteLocation(get().wiki.catalog, target);
    if (!location || !confirm(`Create a note named “${location.name}”?`)) return;
    const id = crypto.randomUUID();
    const siblings = destinationSiblings(get().tree, location.parent);
    if (!siblings || nameConflict(siblings, location.name)) {
      mutationError('The linked note could not be created. Its destination or name is unavailable.');
      return;
    }
    createWorkspaceNote({ id, name: location.name, kind: 'file', content: '', lastOpenedAt: Date.now() }, location.parent);
    expandNoteAncestors(location.parent);
    get().activateFile(id);
  },
}));

useSettingsStore.subscribe(({ settings }, previous) => {
  if (settings.autoSave !== previous.settings.autoSave || settings.autoSaveDelay !== previous.settings.autoSaveDelay) {
    if (!useWorkspaceStore.getState().loading) scheduleAutoSave();
  }
});

export function saveOnEditorFocusChange() {
  if (getSettings().autoSave === 'onFocusChange') void useWorkspaceStore.getState().flushWorkspace();
}

useWorkspaceStore.subscribe((state, previous) => {
  if (previous.active && state.active !== previous.active && !state.loading && !previous.loading) saveOnEditorFocusChange();
});

export function saveOnWindowFocusChange() {
  const { autoSave } = getSettings();
  if (autoSave === 'onWindowChange' || autoSave === 'onFocusChange') {
    void useWorkspaceStore.getState().flushWorkspace();
  }
}

export function registerWorkspaceCloseHandler() {
  if (!isTauri()) return () => {};
  const windowHandle = getCurrentWindow();
  let closing = false;
  const listener = windowHandle.onCloseRequested(async (event) => {
    event.preventDefault();
    if (closing) return;
    closing = true;
    try {
      const workspace = useWorkspaceStore.getState();
      if (getSettings().autoSave === 'off' && workspace.dirtyFiles.size
        && !window.confirm('Save unsaved changes and close Kanso?')) return;
      if (await workspace.flushWorkspace() || window.confirm('Changes could not be saved. Close Kanso and discard unsaved changes?')) {
        await windowHandle.destroy();
      }
    } catch (error) {
      console.error('Could not close the workspace window', error);
    } finally {
      closing = false;
    }
  });
  void listener.catch((error) => console.error('Could not register workspace close handler', error));
  return () => {
    void listener.then((unlisten) => unlisten(), () => undefined);
  };
}

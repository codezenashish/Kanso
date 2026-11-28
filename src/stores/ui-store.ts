import { create } from 'zustand';
import type { MarkdownTransferRequest } from '@/components/markdown-transfer/markdown-transfer-dialog';
import { isCurrentSearchResult, type SearchResult } from '@/lib/workspace-search';
import type { WorkspaceNode } from '@/lib/workspace-tree';
import { updateSettings, useSettingsStore } from './settings-store';
import { useWorkspaceStore } from './workspace-store';

export type SidebarSection = 'home' | 'notes' | 'starred' | 'templates' | 'tags' | 'archive' | 'trash';

export type ExplorerDraft = {
  parent: string | null;
  kind: WorkspaceNode['kind'];
};

export type LinkJump = {
  id: string;
  offset: number;
  end?: number;
  content?: string;
};

type BooleanUpdater = boolean | ((previous: boolean) => boolean);

export type UiState = {
  mobileOpen: boolean;
  focusMode: boolean;
  paletteOpen: boolean;
  settingsOpen: boolean;
  graphOpen: boolean;
  transfer: MarkdownTransferRequest | null;
  revealRequest: { id: string } | null;
  linkJump: LinkJump | null;
  activeHeading: { noteId: string; offset: number } | null;
  explorerSection: SidebarSection;
  draft: ExplorerDraft | null;
  draftName: string;
  renaming: string | null;

  setRightSidebarOpen: (updater: BooleanUpdater) => void;
  setMobileOpen: (updater: BooleanUpdater) => void;
  setFocusMode: (updater: BooleanUpdater) => void;
  setPaletteOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setGraphOpen: (open: boolean) => void;
  openGraphPanel: () => void;
  openTransfer: (request: MarkdownTransferRequest) => void;
  closeTransfer: () => void;
  setRevealRequest: (request: { id: string } | null) => void;
  setLinkJump: (jump: LinkJump | null) => void;
  setActiveHeading: (noteId: string, offset: number) => void;
  setExplorerSection: (section: SidebarSection) => void;
  setDraftName: (name: string) => void;
  cancelDraft: () => void;
  setRenaming: (id: string | null) => void;

  revealExplorer: () => void;
  revealExplorerNode: (id: string) => void;

  beginDraft: (parent: string | null, kind: WorkspaceNode['kind']) => void;
  commitDraft: () => void;
  commitRename: (id: string, name: string) => void;

  openLinkedNote: (id: string, offset?: number) => void;
  openSearchResult: (result: SearchResult) => boolean;
};

function resolveUpdater(updater: BooleanUpdater, current: boolean) {
  return typeof updater === 'function' ? updater(current) : updater;
}

function isMobileViewport() {
  return typeof window !== 'undefined' && window.matchMedia('(width < 40rem)').matches;
}

export const useUiStore = create<UiState>()((set, get) => ({
  mobileOpen: false,
  focusMode: false,
  paletteOpen: false,
  settingsOpen: false,
  graphOpen: false,
  transfer: null,
  revealRequest: null,
  linkJump: null,
  activeHeading: null,
  explorerSection: 'notes',
  draft: null,
  draftName: '',
  renaming: null,

  setRightSidebarOpen(updater) {
    updateSettings({ rightSidebarOpen: resolveUpdater(updater, useSettingsStore.getState().settings.rightSidebarOpen) });
  },

  setMobileOpen(updater) {
    set((state) => ({ mobileOpen: resolveUpdater(updater, state.mobileOpen) }));
  },

  setFocusMode(updater) {
    set((state) => ({ focusMode: resolveUpdater(updater, state.focusMode) }));
  },

  setPaletteOpen(paletteOpen) {
    set({ paletteOpen });
  },

  setSettingsOpen(settingsOpen) {
    set({ settingsOpen });
  },

  setGraphOpen(graphOpen) {
    set({ graphOpen });
  },

  openGraphPanel() {
    updateSettings({ sidebarPanel: 'graph', rightSidebarOpen: true });
    set({ graphOpen: true });
  },

  openTransfer(request) {
    if (get().transfer || useWorkspaceStore.getState().loading) return;
    set({ transfer: request });
  },

  closeTransfer() {
    set({ transfer: null });
  },

  setRevealRequest(revealRequest) {
    set({ revealRequest });
  },

  setLinkJump(linkJump) {
    set({ linkJump });
  },

  setActiveHeading(noteId, offset) {
    set((state) => state.activeHeading?.noteId === noteId && state.activeHeading.offset === offset
      ? state : { activeHeading: { noteId, offset } });
  },

  setExplorerSection(explorerSection) {
    set({ explorerSection });
  },

  setDraftName(draftName) {
    set({ draftName });
  },

  cancelDraft() {
    set({ draft: null });
  },

  setRenaming(renaming) {
    set({ renaming });
  },

  revealExplorer() {
    if (isMobileViewport()) set({ mobileOpen: true });
  },

  revealExplorerNode(id) {
    get().revealExplorer();
    set({ revealRequest: { id } });
  },


  beginDraft(parent, kind) {
    const { loading, saveStatus, setExpanded } = useWorkspaceStore.getState();
    if (loading || saveStatus === 'unavailable') return;
    set({
      draft: { parent, kind },
      draftName: kind === 'file' ? 'Untitled.md' : 'New folder',
    });
    if (parent) {
      setExpanded((ids) => (ids.includes(parent) ? ids : [...ids, parent]));
    }
  },

  commitDraft() {
    const { draft, draftName } = get();
    if (!draft) return;
    if (!draftName.trim()) {
      set({ draft: null });
      return;
    }
    if (useWorkspaceStore.getState().createNamedNode(draft.parent, draft.kind, draftName)) {
      set({ draft: null });
    }
  },

  commitRename(id, name) {
    if (useWorkspaceStore.getState().renameNode(id, name)) {
      set({ renaming: null });
    }
  },

  openLinkedNote(id, offset) {
    useWorkspaceStore.getState().openFile(id);
    set({ linkJump: offset === undefined ? null : { id, offset } });
  },

  openSearchResult(result) {
    const { searchIndex, openFile } = useWorkspaceStore.getState();
    if (!isCurrentSearchResult(searchIndex, result)) return false;
    const { entry, range } = result;
    openFile(entry.note.id);
    set({
      linkJump: range ? { id: entry.note.id, offset: range.start, end: range.end, content: entry.note.content } : null,
      mobileOpen: false,
    });
    return true;
  },
}));

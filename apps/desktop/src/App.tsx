import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { EditorHeader, EditorWorkspace, type EditorWorkspaceHandle } from '@/components/editor';
import { LeftSidebar } from '@/components/left-sidebar';
import { RightSidebar } from '@/components/right-sidebar';
import { Button } from '@/components/ui/button';
import { CommandPalette } from '@/components/command-palette/command-palette';
import { MarkdownTransferDialog, type MarkdownTransferRequest } from '@/components/markdown-transfer/markdown-transfer-dialog';
import { executeWorkspaceCommand, matchWorkspaceShortcut, workspaceShortcuts, type WorkspaceCommand } from '@/lib/workspace-commands';
import { updateSettings, useSettingsStore } from '@/stores/settings-store';
import { useUiStore } from '@/stores/ui-store';
import { registerWorkspaceCloseHandler, saveOnEditorFocusChange, saveOnWindowFocusChange, useWorkspaceStore } from '@/stores/workspace-store';

const OVERLAY_SELECTOR = [
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="menu"]',
  '[role="listbox"]',
  '[aria-label="Find and replace in note"]',
  '#editor-slash-menu',
  '#wiki-note-suggestions',
  '#wiki-link-preview',
  '[data-mermaid-editing="true"]',
].join(', ');

function hasVisibleOverlay(): boolean {
  for (const el of document.querySelectorAll<HTMLElement>(OVERLAY_SELECTOR)) {
    if (el.closest('[hidden], [inert], [data-closed]')) continue;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    if (el.getClientRects().length > 0) return true;
  }
  return false;
}

export default function App() {
  const rightSidebarToggleRef = useRef<HTMLButtonElement>(null);
  const editorWorkspaceRef = useRef<EditorWorkspaceHandle>(null);
  const workspaceSearchInput = useRef<HTMLInputElement>(null);
  const paletteReturnFocus = useRef<HTMLElement>(null);
  const transferReturnFocus = useRef<HTMLElement>(null);

  const focusModeShortcut = useSettingsStore((state) => state.settings.focusModeShortcut);

  const {
    loading,
    saveStatus,
    recoverySnapshot,
    activeId,
    activeStarred,
    saveWorkspace,
    downloadWorkspaceCopy,
  } = useWorkspaceStore(
    useShallow((state) => ({
      loading: state.loading,
      saveStatus: state.saveStatus,
      recoverySnapshot: state.recoverySnapshot,
      activeId: state.activeNode?.id,
      activeStarred: Boolean(state.activeNode?.starred),
      saveWorkspace: state.saveWorkspace,
      downloadWorkspaceCopy: state.downloadWorkspaceCopy,
    })),
  );

  const {
    mobileOpen,
    focusMode,
    paletteOpen,
    settingsOpen,
    graphOpen,
    transfer,
    linkJump,
    setRightSidebarOpen,
    setMobileOpen,
    setFocusMode,
    setPaletteOpen,
    setSettingsOpen,
    openGraphPanel,
    openTransfer,
    setLinkJump,
    revealExplorer,
    beginDraft,
    openLinkedNote,
    setActiveHeading,
  } = useUiStore(
    useShallow((state) => ({
      mobileOpen: state.mobileOpen,
      focusMode: state.focusMode,
      paletteOpen: state.paletteOpen,
      settingsOpen: state.settingsOpen,
      graphOpen: state.graphOpen,
      transfer: state.transfer,
      linkJump: state.linkJump,
      setRightSidebarOpen: state.setRightSidebarOpen,
      setMobileOpen: state.setMobileOpen,
      setFocusMode: state.setFocusMode,
      setPaletteOpen: state.setPaletteOpen,
      setSettingsOpen: state.setSettingsOpen,
      openGraphPanel: state.openGraphPanel,
      openTransfer: state.openTransfer,
      setLinkJump: state.setLinkJump,
      revealExplorer: state.revealExplorer,
      beginDraft: state.beginDraft,
      openLinkedNote: state.openLinkedNote,
      setActiveHeading: state.setActiveHeading,
    })),
  );

  useEffect(() => {
    void useWorkspaceStore.getState().initialize();
    const unregisterCloseHandler = registerWorkspaceCloseHandler();
    window.addEventListener('blur', saveOnWindowFocusChange);
    return () => {
      unregisterCloseHandler();
      window.removeEventListener('blur', saveOnWindowFocusChange);
    };
  }, []);

  const hasSaveIssue = saveStatus === 'failed' || saveStatus === 'conflict' || saveStatus === 'unavailable';
  const activeContent = useWorkspaceStore((state) => state.activeNode?.content);

  useLayoutEffect(() => {
    if (!linkJump || activeId !== linkJump.id) return;
    // A newly opened note mounts its editor before accepting the pending selection.
    const frame = requestAnimationFrame(() => {
      if (linkJump.end === undefined || activeContent === linkJump.content) {
        editorWorkspaceRef.current?.navigateToOffset(linkJump.offset, linkJump.end);
      }
      setLinkJump(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [linkJump, activeId, activeContent, setLinkJump]);

  const createWorkspaceItem = useCallback((kind: 'file' | 'folder') => {
    revealExplorer();
    beginDraft(null, kind);
  }, [revealExplorer, beginDraft]);

  const createNote = useCallback(() => {
    createWorkspaceItem('file');
  }, [createWorkspaceItem]);

  const toggleFocusMode = useCallback(() => {
    setFocusMode((focused) => {
      requestAnimationFrame(() => editorWorkspaceRef.current?.focus());
      return !focused;
    });
  }, [setFocusMode]);

  const focusWorkspaceSearch = useCallback(() => {
    revealExplorer();
    requestAnimationFrame(() => workspaceSearchInput.current?.focus());
  }, [revealExplorer]);

  const openPalette = useCallback(() => {
    paletteReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPaletteOpen(true);
  }, [setPaletteOpen]);

  const openMarkdownTransfer = useCallback((request: MarkdownTransferRequest) => {
    if (useUiStore.getState().transfer || useWorkspaceStore.getState().loading) return;
    transferReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    openTransfer(request);
  }, [openTransfer]);

  const openPaletteNote = useCallback((id: string) => {
    if (!useWorkspaceStore.getState().searchIndex.notes.has(id)) return;
    openLinkedNote(id);
    setMobileOpen(false);
    requestAnimationFrame(() => editorWorkspaceRef.current?.focus());
  }, [openLinkedNote, setMobileOpen]);

  const commands = useMemo<WorkspaceCommand[]>(() => {
    const canMutate = () => {
      const ws = useWorkspaceStore.getState();
      return !ws.loading && ws.saveStatus !== 'unavailable' && ws.saveStatus !== 'conflict';
    };
    const canCreate = () => canMutate() && !useUiStore.getState().draft;
    const canChangeNote = () => {
      const ws = useWorkspaceStore.getState();
      const note = ws.activeNode;
      return canMutate() && Boolean(note && !ws.searchIndex.notes.get(note.id)?.archived);
    };

    return [
      { id: 'search', label: 'Search workspace', keywords: 'explorer find', shortcut: workspaceShortcuts.search, run: focusWorkspaceSearch },
      { id: 'new-note', label: 'New note', keywords: 'create file', shortcut: workspaceShortcuts.newNote, available: canCreate, run: createNote },
      { id: 'new-folder', label: 'New folder', keywords: 'create directory', available: canCreate, run: () => createWorkspaceItem('folder') },
      { id: 'save', label: 'Save workspace', shortcut: workspaceShortcuts.save, run: saveWorkspace },
      ...(['light', 'dark', 'system'] as const).map((theme) => ({
        id: `theme-${theme}`, label: `Use ${theme} theme`, keywords: 'appearance color', run: () => updateSettings({ theme }),
      })),
      { id: 'note-sidebar', label: 'Toggle note sidebar', keywords: 'right details outline', run: () => setRightSidebarOpen((open) => !open) },
      { id: 'graph', label: 'Open workspace graph', keywords: 'knowledge links network', run: openGraphPanel },
      {
        id: 'focus-mode',
        label: focusMode ? 'Exit focus mode' : 'Enter focus mode',
        keywords: 'zen distraction free writing',
        shortcut: focusModeShortcut === 'mod-shift-f' ? 'Shift+F' : focusModeShortcut === 'mod-shift-z' ? 'Shift+Z' : undefined,
        available: () => Boolean(useWorkspaceStore.getState().activeNode),
        run: toggleFocusMode,
      },
      { id: 'settings', label: 'Open settings', keywords: 'preferences options', run: () => setSettingsOpen(true) },
      {
        id: 'import-markdown',
        label: 'Import Markdown',
        keywords: 'files folders portable',
        available: canCreate,
        run: () => openMarkdownTransfer({ mode: 'import', destination: null }),
      },
      {
        id: 'export-note',
        label: 'Export active note',
        keywords: 'markdown portable',
        available: () => Boolean(useWorkspaceStore.getState().activeNode),
        run: () => {
          const id = useWorkspaceStore.getState().activeNode?.id;
          if (id) openMarkdownTransfer({ mode: 'export', id });
        },
      },
      {
        id: 'export-folders',
        label: 'Export selected folders',
        keywords: 'markdown portable',
        available: () => useWorkspaceStore.getState().visibleTree.some((node) => node.kind === 'folder'),
        run: () => openMarkdownTransfer({ mode: 'export', id: null, chooseFolders: true }),
      },
      {
        id: 'export-workspace',
        label: 'Export workspace as Markdown',
        keywords: 'files folders portable',
        available: () => useWorkspaceStore.getState().tree.length > 0,
        run: () => openMarkdownTransfer({ mode: 'export', id: null }),
      },
      {
        id: 'star',
        label: activeStarred ? 'Unstar active note' : 'Star active note',
        keywords: 'favorite bookmark',
        available: canChangeNote,
        run: () => {
          const id = useWorkspaceStore.getState().activeNode?.id;
          if (id) useWorkspaceStore.getState().toggleNoteFlag(id, 'starred');
        },
      },
      {
        id: 'archive',
        label: 'Archive active note',
        available: canChangeNote,
        run: () => {
          const id = useWorkspaceStore.getState().activeNode?.id;
          if (id) useWorkspaceStore.getState().changeNodeStatus(id, 'archived');
        },
      },
    ];
  }, [
    activeStarred,
    createNote,
    createWorkspaceItem,
    focusMode,
    focusModeShortcut,
    focusWorkspaceSearch,
    openGraphPanel,
    openMarkdownTransfer,
    saveWorkspace,
    setRightSidebarOpen,
    setSettingsOpen,
    toggleFocusMode,
  ]);

  // Capture app shortcuts before CodeMirror can consume Ctrl+P, Ctrl+N, or Ctrl+K.
  const onWorkspaceShortcut = useEffectEvent((event: KeyboardEvent) => {
    const focusShortcutKey = focusModeShortcut === 'mod-shift-f' ? 'f' : focusModeShortcut === 'mod-shift-z' ? 'z' : null;
    const target = event.target instanceof HTMLElement ? event.target : null;
    const dialogOrPopup = target?.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [data-editor-popup], .tippy-box');
    if (focusShortcutKey && (event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === focusShortcutKey && !event.altKey) {
      if (!dialogOrPopup && !paletteOpen && !settingsOpen && !graphOpen && !transfer) {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat && !loading && activeId) toggleFocusMode();
      }
      return;
    }
    const shortcut = matchWorkspaceShortcut(event);
    const command = shortcut === workspaceShortcuts.palette ? { id: 'palette', label: 'Command palette', run: openPalette }
      : commands.find((entry) => entry.shortcut === shortcut);
    if (!command) return;
    const dialog = event.target instanceof HTMLElement && event.target.closest('[role="dialog"], [role="alertdialog"], [role="menu"]');
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat && !loading && !dialog && !paletteOpen && !settingsOpen && !graphOpen && !transfer) executeWorkspaceCommand(command);
  });

  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (!event.defaultPrevented && event.ctrlKey && !event.altKey && !event.metaKey && (event.key === 'Tab' || event.code === 'Tab')) {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest('[role="dialog"], [role="menu"]')) return;
      const editorFocused = target?.closest('#editor-workspace');
      const tabFocused = target?.closest('[aria-label="Open files"]');
      if (useWorkspaceStore.getState().cycleFile(event.shiftKey ? -1 : 1)) {
        event.preventDefault();
        requestAnimationFrame(() => {
          if (editorFocused) editorWorkspaceRef.current?.focus();
          else if (tabFocused) document.querySelector<HTMLElement>('[data-file-tab][aria-current="true"]')?.focus();
        });
      }
      return;
    }
    if (event.key === 'Escape' && !event.isComposing && !paletteOpen && !settingsOpen && !graphOpen && !transfer) {
      const target = event.target instanceof HTMLElement ? event.target : null;
      // ProseMirror captureKeyDown calls preventDefault() on Escape even when no command handles it.
      if (event.defaultPrevented && !(focusMode && target?.closest('.visual-markdown'))) return;
      if (target?.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [data-editor-popup], .tippy-box')) return;
      if (hasVisibleOverlay()) return;
      if (focusMode) { event.preventDefault(); setFocusMode(false); requestAnimationFrame(() => editorWorkspaceRef.current?.focus()); return; }
      setMobileOpen(false);
    }
  });

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => onShortcut(event);
    const handleWorkspaceKey = (event: KeyboardEvent) => onWorkspaceShortcut(event);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('keydown', handleWorkspaceKey, true);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('keydown', handleWorkspaceKey, true);
    };
  }, []);

  return (
    <div inert={loading}
      onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); }}
      onDrop={(event) => { if (event.dataTransfer.files.length) event.preventDefault(); }}
      className={`relative flex h-dvh w-full min-w-0 gap-1.5 overflow-hidden bg-background p-1.5 font-sans text-foreground sm:gap-1 sm:p-1 ${focusMode ? 'gap-0 p-0 sm:gap-0 sm:p-0' : ''}`}>
      <LeftSidebar
        searchInputRef={workspaceSearchInput}
        onCreatedFromTemplate={() => {
          setMobileOpen(false);
          requestAnimationFrame(() => editorWorkspaceRef.current?.focus());
        }}
      />
      <main className="isolate flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background">
        <EditorHeader
          rightSidebarToggleRef={rightSidebarToggleRef}
          onRememberSelection={() => editorWorkspaceRef.current?.rememberSelection()}
        />
        {(hasSaveIssue || recoverySnapshot !== null) && (
          <div className="shrink-0 border-b border-border bg-sidebar px-3 py-2 text-sm text-sidebar-foreground">
            <p role="status">
              {saveStatus === 'failed' && 'Changes could not be saved. Keep Kanso open and retry or download a copy.'}
              {saveStatus === 'conflict' && 'The saved workspace changed elsewhere. Download the notes JSON before reopening Kanso. It contains note text and metadata.'}
              {saveStatus === 'unavailable' && 'Workspace storage is unavailable. Retry opening the workspace.'}
              {!hasSaveIssue && recoverySnapshot !== null
                && 'Legacy workspace data remains available to download.'}
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {saveStatus === 'failed' && <Button size="xs" onClick={saveWorkspace}>Retry save</Button>}
              {saveStatus === 'unavailable' && <Button size="xs" onClick={saveWorkspace}>Retry opening workspace</Button>}
              {(saveStatus === 'failed' || saveStatus === 'conflict') && (
                <Button size="xs" variant="outline" onClick={() => downloadWorkspaceCopy()}>Download notes JSON</Button>
              )}
              {recoverySnapshot !== null && (
                <Button size="xs" variant="outline" onClick={() => downloadWorkspaceCopy(true)}>Download original data</Button>
              )}
            </div>
          </div>
        )}
        {focusMode && <div className="flex h-10 shrink-0 items-center justify-between border-b border-border bg-sidebar px-3 text-sm text-sidebar-foreground"><span role="status">Focus mode{saveStatus === 'saving' ? ' · Saving…' : saveStatus === 'saved' ? ' · Saved' : saveStatus === 'unsaved' ? ' · Unsaved changes' : ' · Save issue'}</span><div className="flex items-center gap-2">{(saveStatus === 'failed' || saveStatus === 'conflict') && <Button variant="outline" size="sm" onClick={saveWorkspace}>Retry save</Button>}<Button variant="outline" size="sm" aria-label="Exit focus mode" onClick={() => { setFocusMode(false); requestAnimationFrame(() => editorWorkspaceRef.current?.focus()); }}>Exit focus mode <span className="ml-2 text-xs text-muted-foreground">Esc</span></Button></div></div>}
        {(hasSaveIssue || recoverySnapshot !== null) && (focusMode && <div className="shrink-0 border-b border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-foreground" role="status">{saveStatus === 'failed' ? 'Changes could not be saved. Retry from the command palette after leaving focus mode.' : saveStatus === 'conflict' ? 'Workspace save conflict. Your current text remains open.' : saveStatus === 'unavailable' ? 'Workspace storage is unavailable.' : 'Legacy workspace data is available to download.'}</div>)}
        <div className="@container/details relative flex min-h-0 flex-1 overflow-hidden">
          <div className="flex min-w-0 flex-1 overflow-hidden" onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) saveOnEditorFocusChange();
          }}>
            <EditorWorkspace ref={editorWorkspaceRef} onCursorOffset={(offset) => {
              if (activeId) setActiveHeading(activeId, offset);
            }} />
          </div>
          <RightSidebar
            onCollapse={() => {
              setRightSidebarOpen(false);
              rightSidebarToggleRef.current?.focus();
            }}
            onNavigateHeading={(offset) => editorWorkspaceRef.current?.navigateToOffset(offset)}
          />
        </div>
      </main>
      <CommandPalette returnFocus={paletteReturnFocus} commands={commands} onOpenNote={openPaletteNote} />
      {transfer && <MarkdownTransferDialog request={transfer} returnFocus={transferReturnFocus} />}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close explorer"
          className="fixed inset-0 z-5 bg-foreground/40 sm:hidden dark:bg-background/70"
          onClick={() => setMobileOpen(false)}
        />
      )}
    </div>
  );
}

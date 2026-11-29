import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type Ref,
} from 'react';

import {
  ArchiveIcon,
  Delete02Icon,
  FileAddIcon,
  FileTextIcon,
  FolderAddIcon,
  HouseIcon,
  MoreVerticalIcon,
  RefreshIcon,
  SearchIcon,
  SquareMinusIcon,
  StarIcon,
  TagIcon,
  UploadIcon,
} from '@hugeicons/core-free-icons';
import { AppIcon } from '@/components/ui/app-icon';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { availableTree, find, listWorkspaceNotes, listWorkspaceStatus } from '@kanso/core/workspace-tree';
import { defaultSearchFilters } from '@kanso/core/workspace-search';
import { leftSidebarWidthRange, updateSettings, useSettingsStore } from '@/stores/settings-store';
import { useUiStore, type SidebarSection } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { cn } from '@/lib/utils';
import { FileTree } from './file-tree';
import { UseTemplateDialog } from './use-template-dialog';
import { WorkspaceSearchResults } from './workspace-search-results';
import { TagManager } from './tag-manager';
import { readMarkdownDrop } from '@/lib/markdown-transfer';

type LeftSidebarProps = {
  searchInputRef: Ref<HTMLInputElement>;
  onCreatedFromTemplate?: () => void;
};

const sections = [
  ['home', 'Home', HouseIcon],
  ['notes', 'Notes', FileTextIcon],
  ['starred', 'Starred', StarIcon],
  ['templates', 'Templates', FileTextIcon],
  ['tags', 'Tags', TagIcon],
  ['archive', 'Archive', ArchiveIcon],
  ['trash', 'Trash', Delete02Icon],
] as const;

const emptyMessages: Record<SidebarSection, string> = {
  home: 'Open a note to see it here.',
  notes: 'Create a note to get started.',
  starred: 'Star a note from its actions menu.',
  templates: 'Mark a note as a template from its actions menu.',
  tags: 'No tags yet.',
  archive: 'Archived notes and folders appear here.',
  trash: 'Notes and folders moved to Trash appear here.',
};

export function LeftSidebar({ searchInputRef, onCreatedFromTemplate }: LeftSidebarProps) {
  const leftSidebarWidth = useSettingsStore((state) => state.settings.leftSidebarWidth);
  const {
    mobileOpen,
    revealRequest,
    section,
    hasDraft,
    setSection,
    cancelDraft,
    beginDraft,
    openTransfer,
    openSearchResult,
  } = useUiStore(
    useShallow((state) => ({
      mobileOpen: state.mobileOpen,
      revealRequest: state.revealRequest,
      section: state.explorerSection,
      hasDraft: Boolean(state.draft),
      setSection: state.setExplorerSection,
      cancelDraft: state.cancelDraft,
      beginDraft: state.beginDraft,
      openTransfer: state.openTransfer,
      openSearchResult: state.openSearchResult,
    })),
  );
  const { allNodes, visibleTree, activeId, searchIndex, setExpanded } = useWorkspaceStore(
    useShallow((state) => ({
      allNodes: state.tree,
      visibleTree: state.visibleTree,
      activeId: state.active,
      searchIndex: state.searchIndex,
      setExpanded: state.setExpanded,
    })),
  );

  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const width = dragWidth ?? leftSidebarWidth;
  const { min, max } = leftSidebarWidthRange;
  const sidebarRef = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(defaultSearchFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [revealedNode, setRevealedNode] = useState<{ id: string } | null>(null);
  const [templateRequest, setTemplateRequest] = useState<{
    id: string;
    restoreFocusTarget: HTMLElement | null;
  } | null>(null);
  const resizeCleanup = useRef<(() => void) | null>(null);

  const revealNode = useEffectEvent((request: { id: string }) => {
    const { folders, notes } = searchIndex;
    const folder = folders.get(request.id);
    const entry = folder ?? notes.get(request.id);
    if (!entry) return;
    clearSearch();
    setSection(entry.archived ? 'archive' : 'notes');
    const ancestors = entry.folders.filter((id) => folders.get(id)?.archived === entry.archived);
    const toExpand = folder ? [...ancestors, request.id] : ancestors;
    setExpanded((ids) => {
      const missing = toExpand.filter((id) => !ids.includes(id));
      return missing.length ? [...ids, ...missing] : ids;
    });
    setRevealedNode(request);
  });

  useEffect(() => {
    if (revealRequest) revealNode(revealRequest);
  }, [revealRequest]);

  useLayoutEffect(() => {
    if (!revealedNode) return;
    const row = sidebarRef.current?.querySelector<HTMLElement>(
      `[data-explorer-node="${CSS.escape(revealedNode.id)}"]`,
    );
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'nearest' });
  }, [revealedNode]);

  useEffect(() => () => resizeCleanup.current?.(), []);

  function startResize(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return;

    event.preventDefault();
    resizeCleanup.current?.();
    event.currentTarget.focus({ preventScroll: true });

    const { clientX: startX, pointerId } = event;
    const startWidth = sidebarRef.current?.offsetWidth ?? width;
    const controller = new AbortController();
    const { signal } = controller;
    const getWidth = (clientX: number) =>
      Math.min(max, Math.max(min, startWidth + clientX - startX));

    function cleanup() {
      controller.abort();
      resizeCleanup.current = null;
    }

    function cancel() {
      cleanup();
      setDragWidth(null);
    }

    resizeCleanup.current = cleanup;
    window.addEventListener(
      'pointermove',
      (next) => {
        if (next.pointerId !== pointerId) return;
        setDragWidth(next.clientX === startX ? null : getWidth(next.clientX));
      },
      { signal },
    );
    window.addEventListener(
      'pointerup',
      (next) => {
        if (next.pointerId !== pointerId) return;
        if (next.clientX !== startX) updateSettings({ leftSidebarWidth: getWidth(next.clientX) });
        cancel();
      },
      { signal },
    );
    window.addEventListener(
      'pointercancel',
      (next) => {
        if (next.pointerId === pointerId) cancel();
      },
      { signal },
    );
    window.addEventListener('blur', cancel, { signal });
  }

  const browsingNotes = section === 'notes' || hasDraft;
  const searching = (Boolean(query.trim()) || filtersOpen) && !hasDraft;
  const notes = listWorkspaceNotes(visibleTree);
  const sectionNodes = {
    home: notes
      .filter((note) => note.lastOpenedAt || note.id === activeId)
      .sort((first, second) => (second.lastOpenedAt ?? 0) - (first.lastOpenedAt ?? 0)),
    notes: visibleTree,
    starred: notes.filter((note) => note.starred),
    templates: notes.filter((note) => note.template),
    tags: [],
    archive: availableTree(listWorkspaceStatus(allNodes, 'archived'), true),
    trash: listWorkspaceStatus(allNodes, 'trashed'),
  };
  const currentSection = browsingNotes ? 'notes' : section;
  const visibleNodes = sectionNodes[currentSection];
  const listTitle = searching
    ? 'Search results'
    : currentSection === 'notes'
      ? 'Workspace'
      : currentSection === 'home'
        ? 'Recent notes'
        : sections.find(([key]) => key === currentSection)?.[1];

  function clearSearch() {
    setQuery('');
    setFilters(defaultSearchFilters);
    setFiltersOpen(false);
  }

  async function refreshWorkspace() {
    const { flushWorkspace, initialize } = useWorkspaceStore.getState();
    if ((await flushWorkspace()) && !useWorkspaceStore.getState().loading) {
      await initialize();
    }
  }

  function beginWorkspaceItem(kind: 'file' | 'folder') {
    setSection('notes');
    clearSearch();
    beginDraft(null, kind);
  }

  return (
    <aside
      ref={sidebarRef}
      id="workspace-explorer"
      aria-label="Explorer"
      className={cn(
        'relative z-10 flex shrink-0 flex-col rounded-xl border border-sidebar-border bg-sidebar px-3 pt-4 pb-3 text-sidebar-foreground sm:max-w-[calc(100%_-_--spacing(70))]',
        'max-sm:fixed max-sm:inset-y-1.5 max-sm:left-1.5 max-sm:mt-[var(--window-titlebar-height,0px)] max-sm:w-[min(84vw,310px)]! max-sm:shadow-lg',
        mobileOpen ? 'max-sm:visible' : 'max-sm:invisible',
      )}
      style={{ width }}
      onDragOverCapture={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = 'copy';
      }}
      onDropCapture={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        event.stopPropagation();
        const destination =
          event.target instanceof Element
            ? (event.target.closest<HTMLElement>('[data-import-folder]')?.dataset.importFolder ??
              null)
            : null;
        const dropped = readMarkdownDrop(event.dataTransfer).catch(() => ({
          entries: [],
          issues: ['Some dropped items could not be read. Try the file or folder picker.'],
        }));
        openTransfer({ mode: 'import', destination, dropped });
      }}
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="mb-2 flex h-8 shrink-0 items-center px-1 text-sm font-medium">
          Kanso
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          <label className="mb-2 flex h-8 shrink-0 items-center gap-2 rounded-md border border-input bg-background px-2 text-muted-foreground focus-within:border-sidebar-ring">
            <AppIcon icon={SearchIcon} size="regular" />
            <input
              ref={searchInputRef}
              aria-label="Search notes"
              placeholder="Search"
              type="search"
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && searching) {
                  event.preventDefault();
                  clearSearch();
                }
              }}
            />
            <kbd className="shrink-0 rounded-sm border border-sidebar-border px-1 text-xs">
              Ctrl K
            </kbd>
          </label>
          {!query.trim() && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="mb-1 self-start font-normal"
              aria-expanded={filtersOpen}
              onClick={() => {
                if (filtersOpen) clearSearch();
                else setFiltersOpen(true);
              }}
            >
              Search filters
            </Button>
          )}
          <nav aria-label="Workspace sections" className="shrink-0 space-y-0.5">
            {sections.map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                aria-current={!searching && currentSection === key ? 'page' : undefined}
                className="flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-md px-2 text-left text-sm font-normal hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sidebar-ring aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground"
                onClick={() => {
                  cancelDraft();
                  clearSearch();
                  setSection(key);
                }}
              >
                <AppIcon icon={Icon} size="regular" />
                {label}
              </button>
            ))}
          </nav>
          <section
            aria-label={listTitle}
            className="mt-3 flex min-h-0 flex-1 flex-col border-t border-sidebar-border pt-2"
          >
            <div className="flex min-h-8 shrink-0 items-center justify-between gap-1 ps-2 pe-1">
              <h2 className="min-w-0 truncate text-xs font-medium text-muted-foreground">
                {listTitle}
              </h2>
              {browsingNotes && !searching && (
                <div className="flex shrink-0 gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    title="New file"
                    aria-label="New file"
                    onClick={() => beginWorkspaceItem('file')}
                  >
                    <AppIcon icon={FileAddIcon} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    title="New folder"
                    aria-label="New folder"
                    onClick={() => beginWorkspaceItem('folder')}
                  >
                    <AppIcon icon={FolderAddIcon} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    title="Refresh"
                    aria-label="Refresh"
                    onClick={refreshWorkspace}
                  >
                    <AppIcon icon={RefreshIcon} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    title="Collapse all"
                    aria-label="Collapse all"
                    onClick={() => setExpanded((ids) => (ids.length ? [] : ids))}
                  >
                    <AppIcon icon={SquareMinusIcon} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    title="Import Markdown"
                    aria-label="Import Markdown"
                    onClick={() => openTransfer({ mode: 'import', destination: null })}
                  >
                    <AppIcon icon={UploadIcon} />
                  </Button>
                </div>
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {searching ? (
                <WorkspaceSearchResults
                  key={query.trim()}
                  index={searchIndex}
                  query={query}
                  filters={filters}
                  onChangeFilters={setFilters}
                  onOpen={openSearchResult}
                />
              ) : currentSection === 'tags' ? (
                <TagManager />
              ) : (
                <FileTree
                  key={currentSection}
                  nodes={visibleNodes}
                  browseFolders={browsingNotes || currentSection === 'archive'}
                  archiveBrowsing={currentSection === 'archive'}
                  onUseTemplate={(id, restoreFocusTarget) =>
                    setTemplateRequest({ id, restoreFocusTarget })
                  }
                />
              )}
              {!searching && currentSection !== 'tags' && !visibleNodes.length && !hasDraft && (
                <p className="px-2 py-2 text-xs text-muted-foreground">
                  {emptyMessages[currentSection]}
                </p>
              )}
            </div>
          </section>
        </div>
        <footer className="@container mt-2 shrink-0 border-t border-sidebar-border px-1 pt-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm leading-tight font-medium">Local workspace</p>
              <p className="mt-1 text-xs leading-tight text-muted-foreground">Private · on this device</p>
            </div>
            <ThemeToggle variant="cycle" className="shrink-0 border-sidebar-border bg-sidebar-accent/30 @min-[15rem]:hidden" />
            <ThemeToggle className="hidden shrink-0 @min-[15rem]:inline-flex" size="xs" />
          </div>
        </footer>
      </div>
      <UseTemplateDialog
        template={
          templateRequest
            ? (() => {
                const candidate = find(visibleTree, templateRequest.id);
                return candidate?.template ? candidate : null;
              })()
            : null
        }
        restoreFocusTarget={templateRequest?.restoreFocusTarget ?? null}
        onClose={() => setTemplateRequest(null)}
        onCreated={() => onCreatedFromTemplate?.()}
      />
      <div
        role="separator"
        tabIndex={0}
        aria-label="Resize explorer"
        aria-controls="workspace-explorer"
        aria-orientation="vertical"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={width}
        className="group/resize absolute inset-y-0 -right-[7px] w-2 touch-none cursor-col-resize text-muted-foreground hover:text-sidebar-foreground focus-visible:outline-none max-sm:hidden"
        onPointerDown={startResize}
        onKeyDown={(event) => {
          const step = event.shiftKey ? 40 : 10;
          const nextWidth =
            event.key === 'ArrowRight'
              ? width + step
              : event.key === 'ArrowLeft'
                ? width - step
                : event.key === 'Home'
                  ? min
                  : event.key === 'End'
                    ? max
                    : null;
          if (nextWidth === null) return;
          event.preventDefault();
          updateSettings({ leftSidebarWidth: nextWidth });
        }}
      >
        <AppIcon
          icon={MoreVerticalIcon}
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-sm group-focus-visible/resize:outline-1 group-focus-visible/resize:outline-sidebar-ring"
        />
      </div>
    </aside>
  );
}

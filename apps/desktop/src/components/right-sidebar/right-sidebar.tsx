import { lazy, Suspense, useCallback, useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Tabs } from '@base-ui/react/tabs';
import { HorizontalResizeIcon, PanelRightCloseIcon, TextAlignCenterIcon, TextAlignJustifyIcon } from '@hugeicons/core-free-icons';
import { editorLayouts } from '@/components/editor/editor-layout';
import { AppIcon } from '@/components/ui/app-icon';
import { sidebarContentTransition, sidebarSpring } from '@/components/ui/sidebar-motion';
import { useShallow } from 'zustand/react/shallow';
import { NoteHistoryButton } from '@/components/history/note-history';
import { Button } from '@/components/ui/button';
import { AppTooltip, AppTooltipGroup } from '@/components/ui/app-tooltip';
import { readYamlProperties } from '@kanso/core/note-frontmatter';
import { readNoteMarkdown } from '@kanso/core/note-markdown';
import { tagKey } from '@kanso/core/note-tags';
import { cn } from '@/lib/utils';
import { find, isSourceOnlyNote } from '@kanso/core/workspace-tree';
import { updateSettings, useSettingsStore } from '@/stores/settings-store';
import { useUiStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { NoteLinks } from './note-links';
import { NoteOutline } from './note-outline';
import { NoteProperties } from './note-properties';
import { sidebarPanels, useSidebarPreferences } from './sidebar-preferences';
import { SidebarResize, useSidebarWidth } from './sidebar-resize';

const GraphPanel = lazy(() => import('@/components/knowledge-graph/graph-panel'));

type RightSidebarProps = {
  onCollapse: () => void;
  onNavigateHeading: (offset: number) => void;
};

const panelButtonClass = 'grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sidebar-ring data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground';
const panelClass = 'min-w-0 min-h-0 overflow-y-auto overflow-x-hidden bg-sidebar bg-local px-3 pt-1 pb-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sidebar-ring';

const editorLayoutIcons = {
  comfortable: TextAlignCenterIcon,
  wide: TextAlignJustifyIcon,
  'full-width': HorizontalResizeIcon,
};

function EditorWidthControls({ expanded }: { expanded: boolean }) {
  const layout = useSettingsStore((state) => state.settings.editorLayout);

  return (
    <div
      role="group"
      aria-label="Editor page width"
      className={cn(
        'absolute inset-x-0 bottom-0 flex items-center gap-1 border-t border-sidebar-border bg-sidebar',
        expanded ? 'h-10 justify-end px-2' : 'flex-col py-2',
      )}
    >
      <AppTooltipGroup delay={350}>
        {editorLayouts.map(({ id, label }) => (
          <AppTooltip key={id} content={label} side={expanded ? 'top' : 'left'} gap={6}>
            <button
              type="button"
              aria-label={label}
              aria-pressed={layout === id}
              className={cn(panelButtonClass, 'aria-pressed:bg-sidebar-accent aria-pressed:text-sidebar-accent-foreground aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-sidebar-ring')}
              onClick={() => updateSettings({ editorLayout: id })}
            >
              <AppIcon icon={editorLayoutIcons[id]} size="compact" />
            </button>
          </AppTooltip>
        ))}
      </AppTooltipGroup>
    </div>
  );
}

export function RightSidebar({ onCollapse, onNavigateHeading }: RightSidebarProps) {
  const aside = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  const {
    focusMode,
    graphOpen,
    setGraphOpen,
    openLinkedNote,
    activeHeading,
  } = useUiStore(
    useShallow((state) => ({
      focusMode: state.focusMode,
      graphOpen: state.graphOpen,
      setGraphOpen: state.setGraphOpen,
      openLinkedNote: state.openLinkedNote,
      activeHeading: state.activeHeading,
    })),
  );
  const {
    note,
    allNodes,
    wiki,
    tagNames,
    searchIndex,
    tagCatalog,
    restoreVersion,
    changeProperties,
    changeNoteTags,
    followWikiLink,
    canCreateWikiNote,
  } = useWorkspaceStore(
    useShallow((state) => ({
      note: state.activeNode,
      allNodes: state.tree,
      wiki: state.wiki,
      tagNames: state.tagNames,
      searchIndex: state.searchIndex,
      tagCatalog: state.tagCatalog,
      restoreVersion: state.restoreVersion,
      changeProperties: state.changeProperties,
      changeNoteTags: state.changeNoteTags,
      followWikiLink: state.followWikiLink,
      canCreateWikiNote: state.canCreateWikiNote,
    })),
  );
  const getNote = useCallback((id: string) => find(allNodes, id), [allNodes]);

  const { preferences, openPanel, setPanel, setWidth } = useSidebarPreferences();
  const { panel: tab, open } = preferences;
  const activeTab = useRef<HTMLButtonElement>(null);
  const activeRailButton = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (open ? activeTab : activeRailButton).current?.focus({ preventScroll: true });
  }, [open]);
  const title = sidebarPanels.find(({ id }) => id === tab)?.title;
  const bounds = useSidebarWidth(aside, preferences.width);
  const content = note?.content ?? '';
  const isMarkdown = note?.kind === 'file' && !isSourceOnlyNote(note.name);
  const { headings, links, frontmatter } = useMemo(() => readNoteMarkdown(isMarkdown ? content : ''), [content, isMarkdown]);

  const yamlProperties = useMemo(() => frontmatter === null ? null : readYamlProperties(frontmatter), [frontmatter]);
  const graphNoteTags = useMemo(() => {
    const map = new Map<string, readonly string[]>();
    if (tab !== 'graph') return map;
    for (const [id, entry] of searchIndex.notes) {
      if (!entry.archived && entry.tags.length > 0) {
        map.set(id, entry.tags.map((name) => tagCatalog.get(tagKey(name))?.name ?? name));
      }
    }
    return map;
  }, [tab, searchIndex, tagCatalog]);

  return (
    <motion.aside
      ref={aside}
      id="right-sidebar"
      aria-label="Note sidebar"
      hidden={focusMode}
      className={cn(
        'relative w-(--sidebar-visible-width) shrink-0 rounded-xl border border-sidebar-border bg-sidebar text-sidebar-foreground [--rail-width:40px]',
        '[--sidebar-visible-width:calc(var(--rail-width)_+_(var(--sidebar-width)_-_var(--rail-width))_*_var(--sidebar-progress))]',
        // On narrow layouts, keep only the rail in flow as the panel opens over the editor.
        '@max-lg/details:z-10 @max-lg/details:[margin-inline-start:calc(var(--rail-width)_-_var(--sidebar-visible-width))]',
      )}
      initial={false}
      animate={{ '--sidebar-progress': open ? 1 : 0 }}
      transition={reduceMotion ? { duration: 0 } : sidebarSpring}
      style={{ '--sidebar-width': `${bounds.width}px` } as CSSProperties}
    >
      {open && <SidebarResize {...bounds} onResize={setWidth} />}
      <div className="absolute inset-0 overflow-clip rounded-[inherit]">
        <nav
          aria-label="Open note details"
          inert={open}
          className="absolute inset-y-0 end-0 w-(--rail-width)"
        >
          <div className="flex flex-col items-center gap-1 pt-2">
            <AppTooltipGroup delay={350}>
              {sidebarPanels.map(({ id, title, Icon }) => (
                <AppTooltip key={id} content={title} side="left" gap={6}>
                  <button
                    ref={id === tab ? activeRailButton : undefined}
                    type="button"
                    aria-label={title}
                    aria-controls="note-sidebar-content"
                    className={panelButtonClass}
                    onClick={() => {
                      moveFocus.current = true;
                      openPanel(id);
                    }}
                  >
                    <AppIcon icon={Icon} size="compact" />
                  </button>
                </AppTooltip>
              ))}
            </AppTooltipGroup>
          </div>
        </nav>
        {/* Keep panel content at its final width while the sidebar reveals it. */}
        <div id="note-sidebar-content" className="pointer-events-none absolute end-0 top-0 bottom-10 w-(--sidebar-width)" inert={!open}>
          <AnimatePresence initial={false}>
            {open && (
              <motion.div
                key="note-details"
                className="pointer-events-auto relative flex size-full min-h-0 flex-col bg-sidebar"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={reduceMotion ? { duration: 0 } : sidebarContentTransition}
              >
                <Tabs.Root value={tab} onValueChange={setPanel} className="flex h-full min-w-0 flex-col">
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-0.5 px-2 pt-2">
                    <AppTooltipGroup delay={350}>
                      <Tabs.List activateOnFocus aria-label="Note details" className="flex min-w-0 flex-wrap gap-0.5">
                        {sidebarPanels.map(({ id, title, Icon }) => (
                          <AppTooltip key={id} content={title} side="bottom" gap={6}>
                            <Tabs.Tab ref={id === tab ? activeTab : undefined} value={id} aria-label={title} className={panelButtonClass}>
                              <AppIcon icon={Icon} size="compact" />
                            </Tabs.Tab>
                          </AppTooltip>
                        ))}
                      </Tabs.List>
                    </AppTooltipGroup>
                    {note && <NoteHistoryButton key={note.id} note={note} onRestore={restoreVersion} />}
                    <Button variant="ghost" size="icon-xs" className="text-muted-foreground"
                      title="Collapse note sidebar" aria-label="Collapse note sidebar" onClick={() => {
                        moveFocus.current = true;
                        onCollapse();
                      }}>
                      <AppIcon icon={PanelRightCloseIcon} size="compact" />
                    </Button>
                  </div>
                  <h2 className="subheading shrink-0 truncate px-3 pt-2 pb-1">{title}</h2>
                  {note ? (
                    <>
                      <Tabs.Panel value="outline" className={panelClass}>
                        <NoteOutline key={note.id} headings={headings}
                          activeOffset={activeHeading?.noteId === note.id ? activeHeading.offset : undefined}
                          onNavigate={onNavigateHeading} />
                      </Tabs.Panel>
                      <Tabs.Panel value="properties" className={panelClass}>
                        <NoteProperties key={note.id} note={note} frontmatter={yamlProperties} onChange={changeProperties}
                          tagNames={tagNames} onChangeTags={changeNoteTags} />
                      </Tabs.Panel>
                      <Tabs.Panel value="links" className={panelClass}>
                        <NoteLinks key={note.id} links={links} index={wiki} noteId={note.id} getNote={getNote} onOpenNote={openLinkedNote}
                          onFollow={followWikiLink} canCreate={canCreateWikiNote} />
                      </Tabs.Panel>
                    </>
                  ) : sidebarPanels.filter(({ id }) => id !== 'graph').map(({ id: value }) => (
                    <Tabs.Panel key={value} value={value} className={panelClass}>
                      <p className="text-sm text-muted-foreground">
                        {value === 'outline' && 'Open a Markdown document to browse its headings.'}
                        {value === 'properties' && 'Open a document to view or edit its properties and tags.'}
                        {value === 'links' && 'Open a Markdown document to see its links and backlinks.'}
                      </p>
                    </Tabs.Panel>
                  ))}
                  <Tabs.Panel value="graph" className={cn(panelClass, 'flex flex-1 flex-col px-2')}>
                    {tab === 'graph' && (
                      <Suspense fallback={<p role="status" className="px-1 text-xs text-muted-foreground">Loading graph…</p>}>
                        <GraphPanel expanded={graphOpen} setExpanded={setGraphOpen} index={wiki} activeId={note?.id ?? ''} noteTags={graphNoteTags} onOpenNote={openLinkedNote} />
                      </Suspense>
                    )}
                  </Tabs.Panel>
                </Tabs.Root>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <EditorWidthControls expanded={open} />
      </div>
    </motion.aside>
  );
}

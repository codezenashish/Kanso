import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import {
  ArchiveIcon,
  ArrowDown01Icon,
  ArrowRight01Icon,
  CopyIcon,
  Delete02Icon,
  DownloadIcon,
  FileAddIcon,
  FileTextIcon,
  FolderAddIcon,
  FolderIcon,
  FolderOpenIcon,
  MoreHorizontalIcon,
  RotateCcwIcon,
  StarIcon,
  UploadIcon,
} from '@hugeicons/core-free-icons';
import { AppIcon } from '@/components/ui/app-icon';
import { useShallow } from 'zustand/react/shallow';
import type { WorkspaceNode } from '@/lib/workspace-tree';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

type FileTreeProps = {
  nodes: WorkspaceNode[];
  browseFolders: boolean;
  archiveBrowsing?: boolean;
  onUseTemplate?: (id: string, restoreFocusTarget: HTMLElement | null) => void;
};

const rowClass = 'my-px flex h-8 items-center gap-2 rounded-md pr-1 text-sm font-normal';
const iconClass = 'size-4 shrink-0';
const inputClass =
  'h-7 min-w-0 flex-1 rounded-sm border border-input bg-background px-1 text-foreground outline-none focus:border-ring';
const menuItemClass =
  'flex h-8 w-full cursor-pointer items-center gap-2 rounded-sm px-2 text-left hover:bg-accent focus-visible:bg-accent';

export function FileTree({ nodes, browseFolders, archiveBrowsing = false, onUseTemplate }: FileTreeProps) {
  const {
    draft,
    draftName,
    renaming,
    setDraftName,
    cancelDraft,
    commitDraft,
    setRenaming,
    commitRename,
    beginDraft,
    openTransfer,
  } = useUiStore(
    useShallow((state) => ({
      draft: state.draft,
      draftName: state.draftName,
      renaming: state.renaming,
      setDraftName: state.setDraftName,
      cancelDraft: state.cancelDraft,
      commitDraft: state.commitDraft,
      setRenaming: state.setRenaming,
      commitRename: state.commitRename,
      beginDraft: state.beginDraft,
      openTransfer: state.openTransfer,
    })),
  );
  const {
    expanded,
    activeId,
    openFile,
    setExpanded,
    move,
    changeNodeStatus,
    deletePermanently,
    toggleNoteFlag,
    createFromTemplate,
  } = useWorkspaceStore(
    useShallow((state) => ({
      expanded: state.expanded,
      activeId: state.activeNode?.id,
      openFile: state.openFile,
      setExpanded: state.setExpanded,
      move: state.move,
      changeNodeStatus: state.changeNodeStatus,
      deletePermanently: state.deletePermanently,
      toggleNoteFlag: state.toggleNoteFlag,
      createFromTemplate: state.createFromTemplate,
    })),
  );

  const [menu, setMenu] = useState<{ node: WorkspaceNode; x: number; y: number; opener: HTMLElement | null } | null>(null);
  const manageTree = browseFolders && !archiveBrowsing;

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('click', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  function renderDraft(parent: string | null, depth: number) {
    if (draft?.parent !== parent) return null;
    const Icon = draft.kind === 'folder' ? FolderIcon : FileTextIcon;
    return (
      <div className={rowClass} style={{ paddingInlineStart: `calc(var(--spacing) * ${1 + depth * 4})` }}>
        <span className={iconClass} />
        <AppIcon icon={Icon} size="regular" />
        <input
          autoFocus
          aria-label={draft.kind === 'folder' ? 'New folder name' : 'New note name'}
          className={inputClass}
          value={draftName}
          onChange={(event) => setDraftName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commitDraft();
            if (event.key === 'Escape') cancelDraft();
          }}
          onBlur={commitDraft}
        />
      </div>
    );
  }

  function renderNodes(nodes: WorkspaceNode[], depth = 0) {
    return nodes.map((node) => {
      const folder = node.kind === 'folder';
      const open = browseFolders && expanded.includes(node.id);
      const editing = renaming === node.id;
      const selected = activeId === node.id;
      const Icon = folder ? (open ? FolderOpenIcon : FolderIcon) : FileTextIcon;
      const Chevron = open ? ArrowDown01Icon : ArrowRight01Icon;

      return (
        <div key={node.id} data-import-folder={folder && manageTree ? node.id : undefined}>
          <div
            className={cn(
              rowClass,
              'group relative text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
              'data-[drop-target]:bg-sidebar-accent data-[drop-target]:outline-dashed data-[drop-target]:outline-sidebar-ring',
              selected &&
                'bg-sidebar-accent text-sidebar-accent-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-sidebar-primary',
            )}
            style={{ paddingInlineStart: `calc(var(--spacing) * ${1 + depth * 4})` }}
            draggable={manageTree && !editing}
            onDragStart={(event) => event.dataTransfer.setData('node', node.id)}
            onDragOver={(event) => {
              if (!folder || !manageTree) return;
              event.preventDefault();
              event.currentTarget.dataset.dropTarget = '';
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as globalThis.Node)) {
                delete event.currentTarget.dataset.dropTarget;
              }
            }}
            onDrop={(event) => {
              event.preventDefault();
              event.stopPropagation();
              delete event.currentTarget.dataset.dropTarget;
              if (manageTree) move(event.dataTransfer.getData('node'), folder ? node.id : null);
            }}
            onContextMenu={(event) => {
              event.preventDefault();
              const opener = event.currentTarget.querySelector<HTMLElement>('[data-explorer-node]');
              setMenu({ node, x: event.clientX, y: event.clientY, opener });
            }}
          >
            {editing ? (
              <>
                {folder ? <AppIcon icon={Chevron} size="regular" /> : <span className={iconClass} />}
                <AppIcon icon={Icon} size="regular" />
                <input
                  autoFocus
                  aria-label="Rename"
                  defaultValue={node.name}
                  className={inputClass}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') commitRename(node.id, event.currentTarget.value);
                    if (event.key === 'Escape') setRenaming(null);
                  }}
                  onBlur={(event) => commitRename(node.id, event.currentTarget.value)}
                />
              </>
            ) : (
              <button
                type="button"
                className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm text-left"
                aria-expanded={folder && browseFolders ? open : undefined}
                aria-current={selected ? true : undefined}
                data-explorer-node={node.id}
                disabled={Boolean(node.status) && !archiveBrowsing}
                onClick={() => {
                  if (!folder) {
                    openFile(node.id);
                    return;
                  }
                  setExpanded((ids) =>
                    open ? ids.filter((id) => id !== node.id) : [...ids, node.id],
                  );
                }}
              >
                {folder ? <AppIcon icon={Chevron} size="regular" /> : <span className={iconClass} />}
                <AppIcon icon={Icon} size="regular" />
                <span className="truncate">{node.name}</span>
                {node.starred && <AppIcon icon={StarIcon} aria-label="Starred" size="small" className="fill-current" />}
              </button>
            )}
            <button
              type="button"
              aria-label={`Actions for ${node.name}`}
              className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-sm hover:bg-sidebar-border sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
              onClick={(event) => {
                event.stopPropagation();
                const rect = event.currentTarget.getBoundingClientRect();
                setMenu({ node, x: rect.right, y: rect.bottom, opener: event.currentTarget });
              }}
            >
              <AppIcon icon={MoreHorizontalIcon} size="regular" />
            </button>
          </div>
          {folder && open && (
            <div>
              {manageTree && renderDraft(node.id, depth + 1)}
              {renderNodes(node.children ?? [], depth + 1)}
            </div>
          )}
        </div>
      );
    });
  }

  return (
    <>
      <div
        onDragOver={(event) => {
          if (manageTree) event.preventDefault();
        }}
        onDrop={(event) => {
          if (!manageTree) return;
          event.preventDefault();
          move(event.dataTransfer.getData('node'), null);
        }}
      >
        {manageTree && renderDraft(null, 0)}
        {renderNodes(nodes)}
      </div>
      {menu && createPortal(
        <div
          aria-label={`Actions for ${menu.node.name}`}
          className="fixed z-20 max-h-dvh w-48 overflow-auto rounded-lg border border-border bg-popover p-1 text-sm text-popover-foreground shadow-md"
          style={{
            left: Math.max(0, Math.min(menu.x, window.innerWidth - 196)),
            top: Math.max(0, Math.min(menu.y, window.innerHeight - 224)),
          }}
        >
          {menu.node.status !== 'trashed' && (
            <button className={menuItemClass} onClick={() => openTransfer({ mode: 'export', id: menu.node.id })}>
              <AppIcon icon={DownloadIcon} size="regular" /> Export Markdown
            </button>
          )}
          {menu.node.status ? (
            <>
              <button className={menuItemClass} onClick={() => changeNodeStatus(menu.node.id, undefined)}>
                <AppIcon icon={RotateCcwIcon} size="regular" /> Restore
              </button>
              {menu.node.status === 'trashed' && (
                <button className={cn(menuItemClass, 'text-destructive')} onClick={() => deletePermanently(menu.node.id)}>
                  <AppIcon icon={Delete02Icon} size="regular" /> Delete permanently
                </button>
              )}
            </>
          ) : (
            <>
              {menu.node.kind === 'folder' ? (
                <>
                  {!archiveBrowsing && (
                    <button className={menuItemClass} onClick={() => openTransfer({ mode: 'import', destination: menu.node.id })}>
                      <AppIcon icon={UploadIcon} size="regular" /> Import Markdown here
                    </button>
                  )}
                  <button className={menuItemClass} onClick={() => beginDraft(menu.node.id, 'file')}>
                    <AppIcon icon={FileAddIcon} size="regular" /> New note inside
                  </button>
                  <button className={menuItemClass} onClick={() => beginDraft(menu.node.id, 'folder')}>
                    <AppIcon icon={FolderAddIcon} size="regular" /> New folder inside
                  </button>
                </>
              ) : (
                <>
                  <button className={menuItemClass} onClick={() => toggleNoteFlag(menu.node.id, 'starred')}>
                    <AppIcon icon={StarIcon} size="regular" /> {menu.node.starred ? 'Unstar' : 'Star'}
                  </button>
                  <button className={menuItemClass} onClick={() => toggleNoteFlag(menu.node.id, 'template')}>
                    <AppIcon icon={FileTextIcon} size="regular" /> {menu.node.template ? 'Remove from Templates' : 'Mark as template'}
                  </button>
                  {menu.node.template && (
                    <button
                      className={menuItemClass}
                      onClick={() => {
                        if (onUseTemplate) onUseTemplate(menu.node.id, menu.opener);
                        else createFromTemplate(menu.node.id);
                      }}
                    >
                      <AppIcon icon={CopyIcon} size="regular" /> Use template
                    </button>
                  )}
                </>
              )}
              <button className={menuItemClass} onClick={() => setRenaming(menu.node.id)}>
                Rename
              </button>
              <button className={menuItemClass} onClick={() => changeNodeStatus(menu.node.id, 'archived')}>
                <AppIcon icon={ArchiveIcon} size="regular" /> Archive
              </button>
              <button className={cn(menuItemClass, 'text-destructive')} onClick={() => changeNodeStatus(menu.node.id, 'trashed')}>
                <AppIcon icon={Delete02Icon} size="regular" /> Move to Trash
              </button>
            </>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}

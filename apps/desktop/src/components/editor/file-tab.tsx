import { ContextMenu } from '@base-ui/react/context-menu';
import { Cancel01Icon, FileTextIcon, PinIcon } from '@hugeicons/core-free-icons';
import { useRef, type DragEventHandler, type KeyboardEvent, type Ref } from 'react';
import { AppIcon } from '@/components/ui/app-icon';
import { AppTooltip } from '@/components/ui/app-tooltip';
import { menuItemClass, menuPopupClass, menuPositionerClass } from '@/components/ui/menu-styles';
import { cn } from '@/lib/utils';
import type { FileTabItem } from '@/stores/workspace-store';

export type FileTabActions = {
  select: (id: string) => void;
  close: (id: string) => void;
  closeOthers: (id: string) => void;
  closeToRight: (id: string) => void;
  togglePin: (id: string) => void;
  reorder: (id: string, targetId: string) => void;
  reveal: (id: string) => void;
};

type FileTabProps = {
  ref?: Ref<HTMLDivElement>;
  file: FileTabItem;
  active: boolean;
  dirty: boolean;
  draggable: boolean;
  dropSide?: 'before' | 'after';
  previousId?: string;
  nextId?: string;
  canCloseOthers: boolean;
  canCloseToRight: boolean;
  actions: FileTabActions;
  onDragStart: DragEventHandler<HTMLDivElement>;
  onDragEnd: DragEventHandler<HTMLDivElement>;
};

const focusClass = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

function openTabMenu(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
  event.preventDefault();
  const { currentTarget } = event;
  const { left, bottom } = currentTarget.getBoundingClientRect();
  currentTarget.dispatchEvent(new MouseEvent('contextmenu', {
    bubbles: true, cancelable: true, clientX: left, clientY: bottom,
  }));
}

export function FileTab({
  ref, file, active, dirty, draggable, dropSide, previousId, nextId, canCloseOthers, canCloseToRight,
  actions, onDragStart, onDragEnd,
}: FileTabProps) {
  const { id, name, pinned } = file;
  const selectButton = useRef<HTMLButtonElement>(null);
  const revealing = useRef(false);

  return (
    <ContextMenu.Root onOpenChange={(open) => { if (open) revealing.current = false; }}>
      <ContextMenu.Trigger
        ref={ref}
        draggable={draggable}
        data-tab-id={id}
        data-dirty={dirty || undefined}
        data-tab-drop={dropSide}
        className={cn(
          'group/tab relative flex h-9 w-40 max-w-full shrink-0 items-center gap-1 rounded-md border px-1.5 text-sm',
          active
            ? 'border-muted-foreground/40 bg-background font-medium text-foreground'
            : 'border-transparent text-muted-foreground hover:bg-sidebar-accent/65',
        )}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onAuxClick={(event) => {
          if (event.button !== 1) return;
          event.preventDefault();
          actions.close(id);
        }}
        onMouseDown={(event) => {
          if (event.button === 1) event.preventDefault();
        }}
      >
        {dropSide && <span aria-hidden="true" className={cn(
          'pointer-events-none absolute inset-y-1 w-0.5 rounded-full bg-ring',
          dropSide === 'before' ? 'start-0' : 'end-0',
        )} />}
        <AppTooltip content={<span className="wrap-anywhere">{name}</span>} side="bottom">
          <button
            ref={selectButton}
            type="button"
            data-file-tab={id}
            className={cn('flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md px-1 text-start', focusClass)}
            aria-current={active}
            onClick={() => actions.select(id)}
            onKeyDown={openTabMenu}
          >
            <AppIcon icon={pinned ? PinIcon : FileTextIcon} aria-label={pinned ? 'Pinned' : undefined} size="regular" />
            <span className="truncate">{name}</span>
            {dirty && <span className="sr-only">, unsaved changes</span>}
          </button>
        </AppTooltip>
        <button
          type="button"
          className={cn('grid size-6 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-sidebar-border', focusClass)}
          aria-label={`Close ${name}`}
          title={`Close ${name}`}
          onClick={() => actions.close(id)}
        >
          <AppIcon icon={Cancel01Icon} size="regular" className={dirty ? 'hidden group-hover/tab:block group-focus-within/tab:block' : undefined} />
          {dirty && (
            <span aria-hidden="true" className="size-2 rounded-full bg-current group-hover/tab:hidden group-focus-within/tab:hidden" />
          )}
        </button>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner className={menuPositionerClass}>
          <ContextMenu.Popup
            aria-label={`Tab actions for ${name}`}
            className={cn(menuPopupClass, 'w-44')}
            finalFocus={() => revealing.current ? false : selectButton.current}
          >
            <ContextMenu.Item className={menuItemClass} onClick={() => actions.togglePin(id)}>
              {pinned ? 'Unpin tab' : 'Pin tab'}
            </ContextMenu.Item>
            <ContextMenu.Item className={menuItemClass} disabled={!previousId} onClick={() => { if (previousId) actions.reorder(id, previousId); }}>
              Move left
            </ContextMenu.Item>
            <ContextMenu.Item className={menuItemClass} disabled={!nextId} onClick={() => { if (nextId) actions.reorder(id, nextId); }}>
              Move right
            </ContextMenu.Item>
            <ContextMenu.Item className={menuItemClass} onClick={() => {
              revealing.current = true;
              actions.reveal(id);
            }}>Reveal in explorer</ContextMenu.Item>
            <ContextMenu.Separator className="my-1 h-px bg-border" />
            <ContextMenu.Item className={menuItemClass} disabled={!canCloseOthers} onClick={() => actions.closeOthers(id)}>Close others</ContextMenu.Item>
            <ContextMenu.Item className={menuItemClass} disabled={!canCloseToRight} onClick={() => actions.closeToRight(id)}>Close to right</ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

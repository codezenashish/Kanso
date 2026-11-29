import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FileTabItem } from '@/stores/workspace-store';
import { AppTooltipGroup } from '@/components/ui/app-tooltip';
import { FileTab, type FileTabActions } from './file-tab';

export type FileTabsProps = {
  files: FileTabItem[];
  activeId: string;
  dirtyFiles: ReadonlySet<string>;
  actions: FileTabActions;
};

const tabDragType = 'application/x-kanso-editor-tab';
const dragScrollEdge = 44;
const maxDragScrollStep = 16;

type TabDrop = { targetId: string; markerId: string; side: 'before' | 'after' };

function getTabDrop(strip: HTMLDivElement, sourceId: string, pointerX: number): TabDrop | null {
  const tabs = Array.from(strip.querySelectorAll<HTMLElement>('[data-tab-id]'));
  const sourceIndex = tabs.findIndex((tab) => tab.dataset.tabId === sourceId);
  if (sourceIndex === -1 || tabs.length < 2) return null;

  const remainingTabs = tabs.filter((_, index) => index !== sourceIndex);
  const nextIndex = remainingTabs.findIndex((tab) => {
    const { left, width } = tab.getBoundingClientRect();
    return pointerX < left + width / 2;
  });
  const destination = nextIndex === -1 ? remainingTabs.length : nextIndex;
  if (destination === sourceIndex) return null;

  return {
    // The workspace action moves the source to the target's original index.
    targetId: tabs[destination].dataset.tabId!,
    markerId: (remainingTabs[destination] ?? remainingTabs[destination - 1]).dataset.tabId!,
    side: nextIndex === -1 ? 'after' : 'before',
  };
}

export function FileTabs({ files, activeId, dirtyFiles, actions }: FileTabsProps) {
  const tabStrip = useRef<HTMLDivElement>(null);
  const activeTab = useRef<HTMLDivElement>(null);
  const draggedTab = useRef<string>(null);
  const dragFrame = useRef<number | null>(null);
  const dragPointer = useRef(0);
  const [dropTarget, setDropTarget] = useState<TabDrop | null>(null);

  useLayoutEffect(() => {
    const strip = tabStrip.current;
    const tab = activeTab.current;
    if (!strip || !tab) return;

    const revealActiveTab = () => {
      if (draggedTab.current || strip.clientWidth === 0) return;
      const stripBounds = strip.getBoundingClientRect();
      const tabBounds = tab.getBoundingClientRect();
      const left = tabBounds.left - stripBounds.left;
      const right = tabBounds.right - stripBounds.right;
      const distance = tabBounds.width > stripBounds.width || left < 0 ? left : Math.max(0, right);
      strip.scrollTo({ left: strip.scrollLeft + distance });
    };

    revealActiveTab();
    let width = strip.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === strip.clientWidth) return;
      width = strip.clientWidth;
      revealActiveTab();
    });
    observer.observe(strip);
    return () => observer.disconnect();
  }, [activeId, files]);

  useEffect(() => {
    const strip = tabStrip.current;
    if (!strip) return;

    const scrollTabs = (event: WheelEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.deltaX !== 0 || event.deltaY === 0) return;
      const maxScroll = strip.scrollWidth - strip.clientWidth;
      if (event.deltaY < 0 ? strip.scrollLeft <= 0 : strip.scrollLeft >= maxScroll - 0.5) return;
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? strip.clientWidth : 1;
      event.preventDefault();
      strip.scrollBy({ left: event.deltaY * unit, behavior: 'instant' });
    };

    strip.addEventListener('wheel', scrollTabs, { passive: false });
    return () => {
      strip.removeEventListener('wheel', scrollTabs);
      if (dragFrame.current !== null) cancelAnimationFrame(dragFrame.current);
    };
  }, []);

  function stopDragScroll() {
    if (dragFrame.current !== null) cancelAnimationFrame(dragFrame.current);
    dragFrame.current = null;
  }

  function clearDrag() {
    draggedTab.current = null;
    stopDragScroll();
    setDropTarget(null);
  }

  function updateDragPosition(strip: HTMLDivElement, sourceId: string, pointerX: number) {
    dragPointer.current = pointerX;
    function showDropTarget() {
      const next = getTabDrop(strip, sourceId, dragPointer.current);
      setDropTarget((current) => current?.markerId === next?.markerId
        && current?.side === next?.side && current?.targetId === next?.targetId ? current : next);
    }

    showDropTarget();
    function scrollAtEdge() {
      dragFrame.current = null;
      const { left, right, width } = strip.getBoundingClientRect();
      const edge = Math.min(dragScrollEdge, width / 3);
      const pointer = dragPointer.current;
      if (edge === 0 || pointer < left || pointer > right) return;
      const leftInset = pointer - left;
      const rightInset = right - pointer;
      const direction = leftInset < edge ? -1 : rightInset < edge ? 1 : 0;
      if (!direction) return;
      const distance = direction < 0 ? leftInset : rightInset;
      const step = direction * Math.max(1, maxDragScrollStep * (1 - distance / edge));
      const previous = strip.scrollLeft;
      strip.scrollBy({ left: step, behavior: 'instant' });
      if (strip.scrollLeft === previous) return;
      showDropTarget();
      dragFrame.current = requestAnimationFrame(scrollAtEdge);
    }
    if (dragFrame.current === null) dragFrame.current = requestAnimationFrame(scrollAtEdge);
  }

  let closableCount = 0;
  let lastClosableIndex = -1;
  files.forEach(({ pinned }, index) => {
    if (pinned) return;
    closableCount += 1;
    lastClosableIndex = index;
  });

  return (
    <AppTooltipGroup>
      <div
        ref={tabStrip}
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overflow-y-hidden overscroll-x-contain motion-safe:scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Open files"
        onDragOver={(event) => {
          const sourceId = draggedTab.current;
          if (!sourceId) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          updateDragPosition(event.currentTarget, sourceId, event.clientX);
        }}
        onDragLeave={(event) => {
          if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
          stopDragScroll();
          setDropTarget(null);
        }}
        onDrop={(event) => {
          const sourceId = draggedTab.current;
          if (!sourceId || event.dataTransfer.getData(tabDragType) !== sourceId) return;
          event.preventDefault();
          const destination = getTabDrop(event.currentTarget, sourceId, event.clientX);
          clearDrag();
          if (destination) actions.reorder(sourceId, destination.targetId);
        }}
      >
        {files.map((file, index) => (
          <FileTab
            key={file.id}
            ref={activeId === file.id ? activeTab : undefined}
            file={file}
            active={activeId === file.id}
            dirty={dirtyFiles.has(file.id)}
            draggable={files.length > 1}
            dropSide={dropTarget?.markerId === file.id ? dropTarget.side : undefined}
            previousId={files[index - 1]?.id}
            nextId={files[index + 1]?.id}
            canCloseOthers={closableCount > Number(!file.pinned)}
            canCloseToRight={index < lastClosableIndex}
            actions={actions}
            onDragStart={(event) => {
              draggedTab.current = file.id;
              tabStrip.current?.scrollBy({ left: 0, behavior: 'instant' });
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData(tabDragType, file.id);
            }}
            onDragEnd={clearDrag}
          />
        ))}
      </div>
    </AppTooltipGroup>
  );
}

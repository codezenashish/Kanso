import { BracesIcon, ListTreeIcon, NetworkIcon, WorkflowIcon } from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';
import { useShallow } from 'zustand/react/shallow';
import { sidebarMaxWidth, sidebarMinWidth, updateSettings, useSettingsStore, type Settings } from '@/stores/settings-store';

export { sidebarMaxWidth, sidebarMinWidth };

export const sidebarPanels = [
  { id: 'outline', title: 'Outline', Icon: ListTreeIcon },
  { id: 'properties', title: 'Properties', Icon: BracesIcon },
  { id: 'links', title: 'Connections', Icon: WorkflowIcon },
  { id: 'graph', title: 'Graph', Icon: NetworkIcon },
] as const satisfies readonly { id: Settings['sidebarPanel']; title: string; Icon: IconSvgElement }[];

export function clampSidebarWidth(width: number, min = sidebarMinWidth, max = sidebarMaxWidth) {
  return Math.round(Math.max(min, Math.min(max, width)));
}

function setPanel(panel: Settings['sidebarPanel']) {
  updateSettings({ sidebarPanel: panel });
}

function openPanel(panel: Settings['sidebarPanel']) {
  updateSettings({ sidebarPanel: panel, rightSidebarOpen: true });
}

function setWidth(width: number) {
  updateSettings({ sidebarWidth: width });
}

export function useSidebarPreferences() {
  const preferences = useSettingsStore(
    useShallow((state) => ({
      open: state.settings.rightSidebarOpen,
      panel: state.settings.sidebarPanel,
      width: state.settings.sidebarWidth,
    })),
  );
  return { preferences, openPanel, setPanel, setWidth };
}

import type { Ref } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import {
  BracesIcon,
  Cancel01Icon,
  FileTextIcon,
  MinusSignIcon,
  PanelLeftOpenIcon,
  PanelRightIcon,
  Square01Icon,
} from '@hugeicons/core-free-icons';
import { AppIcon } from '@/components/ui/app-icon';
import { useShallow } from 'zustand/react/shallow';
import { SettingsDialog } from '@/components/settings/settings-dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { defaultSettings, updateSettings, useSettingsStore, type Settings } from '@/stores/settings-store';
import { useUiStore } from '@/stores/ui-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { FileTabs } from './file-tabs';
import { EditorBreadcrumb } from './editor-breadcrumb';

export type EditorView = Settings['editorView'];

const windowActions = [
  ['minimize', 'Minimize window', MinusSignIcon],
  ['toggleMaximize', 'Maximize or restore window', Square01Icon],
  ['close', 'Close window', Cancel01Icon],
] as const;

type EditorHeaderProps = {
  rightSidebarToggleRef?: Ref<HTMLButtonElement>;
  onRememberSelection: () => void;
};

async function runWindowAction(action: (typeof windowActions)[number][0]) {
  try {
    await getCurrentWindow()[action]();
  } catch {
    // Window controls are only available inside Tauri.
  }
}

export function EditorHeader({ rightSidebarToggleRef, onRememberSelection }: EditorHeaderProps) {
  const {
    files,
    activeId,
    location,
    loading,
    saveStatus,
    hasRecoverySnapshot,
    saveWorkspace,
    openFile,
    closeFile,
    closeOtherFiles,
    closeFilesToRight,
    toggleFilePin,
    reorderFile,
  } = useWorkspaceStore(
    useShallow((state) => ({
      files: state.files,
      activeId: state.activeNode?.id ?? '',
      location: state.editorLocation,
      loading: state.loading,
      saveStatus: state.saveStatus,
      hasRecoverySnapshot: state.recoverySnapshot !== null,
      saveWorkspace: state.saveWorkspace,
      openFile: state.openFile,
      closeFile: state.closeFile,
      closeOtherFiles: state.closeOtherFiles,
      closeFilesToRight: state.closeFilesToRight,
      toggleFilePin: state.toggleFilePin,
      reorderFile: state.reorderFile,
    })),
  );
  const rightSidebarOpen = useSettingsStore((state) => state.settings.rightSidebarOpen);
  const storedView = useSettingsStore((state) => state.settings.editorView);
  const {
    focusMode,
    toggleRightSidebar,
    setMobileOpen,
    revealExplorerNode,
  } = useUiStore(
    useShallow((state) => ({
      focusMode: state.focusMode,
      toggleRightSidebar: state.setRightSidebarOpen,
      setMobileOpen: state.setMobileOpen,
      revealExplorerNode: state.revealExplorerNode,
    })),
  );

  const sourceOnly = location ? /\.(?:ya?ml)$/i.test(location.note.name) : false;
  const view: EditorView = sourceOnly ? 'source' : storedView;
  const documentMode = view === 'document';
  const saved = saveStatus === 'saved' && !hasRecoverySnapshot;
  const saving = saveStatus === 'saving';
  const unsaved = saveStatus === 'unsaved';
  const modeUnavailableReason = !activeId
    ? 'Open a note to switch editor modes'
    : sourceOnly
      ? 'YAML files use Source mode'
      : undefined;

  function changeEditorView(nextView: EditorView) {
    if (nextView === storedView) return;
    onRememberSelection();
    updateSettings({ editorView: nextView });
  }

  function resetPreferences() {
    if (view !== defaultSettings.editorView) onRememberSelection();
    updateSettings(defaultSettings);
  }

  return (
    <header hidden={focusMode} className="relative z-10 flex h-13 shrink-0 items-center gap-2 border-b border-border bg-sidebar px-2 text-sidebar-foreground sm:px-4">
      <Button
        variant="ghost"
        size="icon-sm"
        className="sm:hidden"
        aria-label="Show explorer"
        onClick={() => setMobileOpen(true)}
      >
        <AppIcon icon={PanelLeftOpenIcon} />
      </Button>
      <FileTabs
        files={files}
        activeId={activeId}
        actions={{
          select: openFile,
          close: closeFile,
          closeOthers: closeOtherFiles,
          closeToRight: closeFilesToRight,
          togglePin: toggleFilePin,
          reorder: reorderFile,
          reveal: revealExplorerNode,
        }}
      />
      {location && <EditorBreadcrumb location={location} onReveal={revealExplorerNode} />}
      <span role="status" className="sr-only lg:not-sr-only lg:w-28 lg:shrink-0 lg:truncate lg:text-xs lg:text-muted-foreground">
        {loading ? 'Opening workspace…' : saved ? 'Saved locally' : saving ? 'Saving…' : unsaved ? 'Unsaved changes' : 'Save issue'}
      </span>
      <Button variant="ghost" size="sm" className="hidden lg:inline-flex" onClick={saveWorkspace} disabled={loading || saved || saving} title="Save workspace (Ctrl/Cmd+S)">Save</Button>
      <div className="flex shrink-0 items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Document mode"
          aria-pressed={documentMode}
          aria-disabled={Boolean(modeUnavailableReason)}
          aria-controls={activeId ? 'editor-workspace' : undefined}
          title={
            modeUnavailableReason ??
            (documentMode ? 'Document mode · Switch to Source' : 'Source mode · Switch to Document')
          }
          className="cursor-pointer border-border text-sidebar-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground aria-disabled:cursor-default aria-disabled:opacity-50"
          onClick={() => {
            if (!modeUnavailableReason) changeEditorView(documentMode ? 'source' : 'document');
          }}
        >
          {documentMode ? <AppIcon icon={FileTextIcon} /> : <AppIcon icon={BracesIcon} />}
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          ref={rightSidebarToggleRef}
          title="Toggle right sidebar"
          aria-label="Toggle right sidebar"
          aria-controls="right-sidebar"
          aria-expanded={rightSidebarOpen}
          className="text-muted-foreground aria-expanded:bg-accent aria-expanded:text-accent-foreground"
          onClick={() => toggleRightSidebar((open) => !open)}
        >
          <AppIcon icon={PanelRightIcon} />
        </Button>
        <SettingsDialog onChangeEditorView={changeEditorView} onResetPreferences={resetPreferences} />
        <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
        {windowActions.map(([action, label, Icon]) => (
          <Button
            key={action}
            variant="ghost"
            size="icon-sm"
            title={label}
            aria-label={label}
            className={cn(
              'text-muted-foreground',
              action === 'close' && 'hover:bg-destructive hover:text-destructive-foreground',
            )}
            onClick={() => void runWindowAction(action)}
          >
            <AppIcon icon={Icon} />
          </Button>
        ))}
      </div>
    </header>
  );
}

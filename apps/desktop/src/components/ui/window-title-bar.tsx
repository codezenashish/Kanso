import { useEffect, useState } from 'react';
import { Cancel01Icon, Copy01Icon, MinusSignIcon, StopIcon } from '@hugeicons/core-free-icons';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { AppIcon } from '@/components/ui/app-icon';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function WindowTitleBar() {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const appWindow = getCurrentWindow();
    let active = true;

    function syncMaximized() {
      void appWindow.isMaximized().then((value) => {
        if (active) setMaximized(value);
      }).catch((error: unknown) => console.error('Read window state', error));
    }

    window.addEventListener('resize', syncMaximized);
    syncMaximized();
    return () => {
      active = false;
      window.removeEventListener('resize', syncMaximized);
    };
  }, []);

  const windowActions = [
    ['minimize', 'Minimize window', MinusSignIcon],
    ['toggleMaximize', maximized ? 'Restore window' : 'Maximize window', maximized ? Copy01Icon : StopIcon],
    ['close', 'Close window', Cancel01Icon],
  ] as const;

  return (
    <div
      data-tauri-drag-region="deep"
      className="relative z-20 grid h-(--window-titlebar-height) shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-border bg-card text-card-foreground select-none"
    >
      <span aria-hidden="true" className="ml-2 grid size-5 place-items-center rounded bg-sidebar-primary font-serif text-xs text-sidebar-primary-foreground italic">
        k
      </span>
      <span className="text-xs font-medium">Kanso</span>
      <div className="flex h-full justify-self-end">
        {windowActions.map(([action, label, icon]) => (
          <Button
            key={action}
            type="button"
            variant="ghost"
            size="icon-sm"
            title={label}
            aria-label={label}
            className={cn(
              'h-full w-10 rounded-none text-card-foreground/70 focus-visible:ring-inset sm:w-13',
              action === 'close' && 'hover:bg-destructive hover:text-destructive-foreground',
            )}
            onClick={() => {
              void getCurrentWindow()[action]().catch((error: unknown) => console.error(label, error));
            }}
          >
            <AppIcon icon={icon} size="compact" />
          </Button>
        ))}
      </div>
    </div>
  );
}

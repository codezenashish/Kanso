import { Tooltip } from '@base-ui/react/tooltip';
import type { ReactElement, ReactNode } from 'react';

type AppTooltipProps = {
  children: ReactElement;
  content: ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  gap?: number;
  disabled?: boolean;
  className?: string;
};

export function AppTooltipGroup({ children, delay = 400 }: { children: ReactNode; delay?: number }) {
  return <Tooltip.Provider delay={delay}>{children}</Tooltip.Provider>;
}

export function AppTooltip({
  children, content, side = 'top', delay, gap = 8, disabled, className,
}: AppTooltipProps) {
  return (
    <Tooltip.Root disabled={disabled}>
      <Tooltip.Trigger render={children} delay={delay} className={className} />
      <Tooltip.Portal>
        <Tooltip.Positioner side={side} sideOffset={gap} className="z-60">
          <Tooltip.Popup className="max-w-72 rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md motion-safe:transition-opacity data-starting-style:opacity-0 data-ending-style:opacity-0">
            {content}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

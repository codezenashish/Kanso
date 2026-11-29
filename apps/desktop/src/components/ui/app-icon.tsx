import { HugeiconsIcon, type HugeiconsIconProps } from '@hugeicons/react';
import { iconSizes, iconStrokeWidth, type IconSize } from '@/lib/icon-style';
import { cn } from '@/lib/utils';

type AppIconProps = Pick<HugeiconsIconProps, 'icon' | 'className' | 'aria-label'> & {
  size?: IconSize;
};

export function AppIcon({ icon, size, className, 'aria-label': label }: AppIconProps) {
  return (
    <HugeiconsIcon
      icon={icon}
      size={iconSizes[size ?? 'regular']}
      strokeWidth={iconStrokeWidth}
      className={cn('shrink-0', className)}
      data-icon-size={size ?? 'auto'}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

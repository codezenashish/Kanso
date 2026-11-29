export const iconSizes = {
  small: 12,
  compact: 14,
  regular: 16,
  large: 24,
} as const;

export type IconSize = keyof typeof iconSizes;

export const iconStrokeWidth = 1.75;

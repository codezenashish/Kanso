import { MonitorIcon, MoonIcon, SunIcon } from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';
import { AppIcon } from '@/components/ui/app-icon';
import { Select } from "@/components/ui/select";
import { useTheme, type Settings } from "@/stores/settings-store";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Types & Constants                                                          */
/* -------------------------------------------------------------------------- */

type Theme = Settings["theme"];

interface ThemeOption {
  value: Theme;
  label: string;
  icon: IconSvgElement;
}

const THEME_OPTIONS: readonly ThemeOption[] = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "system", label: "System", icon: MonitorIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
] as const;

/* -------------------------------------------------------------------------- */
/* ThemeToggle UI Component                                                   */
/* -------------------------------------------------------------------------- */

interface ThemeToggleProps {
  /**
   * Display mode:
   * - "segmented": 3 buttons side-by-side (Light, System, Dark)
   * - "cycle": A single icon button that cycles through themes on click
   * - "dropdown": A button with a popover menu to pick Light, Dark, or System
   */
  variant?: "segmented" | "cycle" | "dropdown";
  /** Collapsed mode (defaults to cycle variant when true) */
  collapsed?: boolean;
  /** Size variant */
  size?: "xs" | "sm" | "default";
  /** Custom wrapper class */
  className?: string;
  /** Whether to show a text label */
  showLabel?: boolean;
}

export function ThemeToggle({
  variant,
  collapsed = false,
  size = "sm",
  className,
  showLabel = false,
}: ThemeToggleProps) {
  const { theme, setTheme, toggleTheme } = useTheme();
  // Determine active icon for single-button / cycle displays
  const CurrentIcon =
    theme === "light" ? SunIcon : theme === "dark" ? MoonIcon : MonitorIcon;

  const nextThemeMap: Record<Theme, Theme> = {
    light: "dark",
    dark: "system",
    system: "light",
  };

  const nextTheme = nextThemeMap[theme];
  const nextThemeLabel =
    nextTheme.charAt(0).toUpperCase() + nextTheme.slice(1);

  // If collapsed is explicitly true, default to compact cycle variant
  const effectiveVariant = variant ?? (collapsed ? "cycle" : "segmented");

  /* --- Variant 1: Cycle Button (Ideal for Collapsed Sidebar / Compact Header) --- */
  if (effectiveVariant === "cycle") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        title={`Theme: ${theme.charAt(0).toUpperCase() + theme.slice(1)} (Click to switch to ${nextThemeLabel})`}
        aria-label={`Current theme is ${theme}. Switch to ${nextThemeLabel}`}
        className={cn(
          "inline-flex items-center justify-center rounded-md border border-transparent text-muted-foreground transition-colors duration-150 outline-none select-none hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
          size === "xs" && "size-6",
          size === "sm" && "size-7",
          size === "default" && "size-8",
          className
        )}
      >
        <AppIcon icon={CurrentIcon} size={size === "xs" ? "small" : "compact"} />
      </button>
    );
  }

  /* --- Variant 2: Dropdown Select --- */
  if (effectiveVariant === "dropdown") {
    return (
      <Select
        value={theme}
        options={THEME_OPTIONS.map((option) => ({ value: option.value, label: option.label, icon: option.icon }))}
        onValueChange={(value) => setTheme(value as Theme)}
        aria-label="Theme"
        className={cn(
          "rounded-lg bg-card text-card-foreground",
          size === "xs" && "h-6 px-2 text-[11px]",
          size === "sm" && "h-7 px-2.5 text-xs",
          size === "default" && "h-8 px-3 text-sm",
          className,
        )}
        triggerClassName="border-border shadow-2xs"
      />
    );
  }

  /* --- Variant 3: Segmented Pill Control (Default for Expanded Sidebar / Toolbars) --- */
  return (
    <div
      role="group"
      aria-label="Theme selection"
      className={cn(
        "inline-flex items-center rounded-lg border border-sidebar-border/60 bg-sidebar-accent/30 p-0.5",
        className
      )}
    >
      {THEME_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const isSelected = theme === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setTheme(opt.value)}
            title={`${opt.label} theme`}
            aria-pressed={isSelected}
            aria-label={`Switch to ${opt.label} theme`}
            className={cn(
              "relative flex items-center justify-center rounded-md text-xs motion-safe:transition-colors duration-150 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/50",
              size === "xs" && "size-6",
              size === "sm" && "size-7",
              size === "default" && "size-8",
              showLabel && "px-2 w-auto gap-1.5",
              isSelected
                ? "bg-background text-foreground shadow-2xs font-medium"
                : "text-muted-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
            )}
          >
            <AppIcon icon={Icon} size={size === "default" ? "regular" : "compact"} />
            {showLabel && <span>{opt.label}</span>}
          </button>
        );
      })}
    </div>
  );
}

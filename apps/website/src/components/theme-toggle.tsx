"use client";

import { Moon, Sun } from "lucide";
import { MorphIcon } from "morphicons/react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function ThemeToggle() {
  const mounted = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const { resolvedTheme, theme, setTheme } = useTheme();
  const ready = mounted && (resolvedTheme === "light" || resolvedTheme === "dark");
  const dark = resolvedTheme === "dark";
  const toggleLabel = dark ? "Switch to light theme" : "Switch to dark theme";

  return (
    <div role="group" aria-label="Appearance" className="inline-flex w-fit items-stretch divide-x divide-border border border-border-strong">
      <button
        type="button"
        aria-label={ready ? toggleLabel : "Toggle theme"}
        title={ready ? toggleLabel : undefined}
        disabled={!ready}
        onClick={() => setTheme(dark ? "light" : "dark")}
        className="grid min-h-11 min-w-11 cursor-pointer place-items-center hover:bg-surface-muted disabled:cursor-default"
      >
        {ready ? (
          <MorphIcon icon={dark ? Moon : Sun} size={18} spring="smooth" reducedMotion="user" aria-hidden="true" />
        ) : (
          <span aria-hidden="true" className="size-[18px]" />
        )}
      </button>
      <button
        type="button"
        aria-pressed={ready && theme === "system"}
        disabled={!ready}
        onClick={() => setTheme("system")}
        className="site-label min-h-11 cursor-pointer px-3 text-muted-foreground hover:bg-surface-muted aria-pressed:text-accent-text disabled:cursor-default"
      >
        System
      </button>
    </div>
  );
}

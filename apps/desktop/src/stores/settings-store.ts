import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

export const editorLayoutIds = ['comfortable', 'wide', 'full-width'] as const;
export const sidebarPanelIds = ['outline', 'properties', 'links', 'graph'] as const;
export const editorFontSizeRange = { min: 10, max: 32 };
export const editorLineHeightRange = { min: 1.2, max: 2.5 };
export const sidebarMinWidth = 220;
export const sidebarMaxWidth = 520;
export const leftSidebarWidthRange = { min: 220, max: 420 };
export const autoSaveModes = [
  { id: 'off', label: 'Off' },
  { id: 'afterDelay', label: 'After Delay' },
  { id: 'onFocusChange', label: 'On Focus Change' },
  { id: 'onWindowChange', label: 'On Window Change' },
] as const;
export const maxAutoSaveDelay = 2_147_483_647;

const themes = ['light', 'dark', 'system'] as const;
const editorViews = ['source', 'document'] as const;
const editorFonts = ['sans', 'serif', 'mono'] as const;

export type Theme = (typeof themes)[number];
export type ResolvedTheme = 'light' | 'dark';

export type Settings = {
  theme: Theme;
  editorView: (typeof editorViews)[number];
  editorLayout: (typeof editorLayoutIds)[number];
  editorFont: (typeof editorFonts)[number];
  editorFontSize: number;
  editorLineHeight: number | null;
  codeBlockLineNumbers: boolean;
  codeBlockWordWrap: boolean;
  focusModeShortcut: 'mod-shift-f' | 'mod-shift-z' | 'off';
  autoSave: (typeof autoSaveModes)[number]['id'];
  autoSaveDelay: number;
  sidebarPanel: (typeof sidebarPanelIds)[number];
  rightSidebarOpen: boolean;
  sidebarWidth: number;
  leftSidebarWidth: number;
};

export const defaultSettings: Readonly<Settings> = Object.freeze({
  theme: 'system',
  editorView: 'source',
  editorLayout: 'comfortable',
  editorFont: 'sans',
  editorFontSize: 16,
  editorLineHeight: null,
  codeBlockLineNumbers: false,
  codeBlockWordWrap: false,
  focusModeShortcut: 'mod-shift-f',
  autoSave: 'afterDelay',
  autoSaveDelay: 180,
  sidebarPanel: 'outline',
  rightSidebarOpen: false,
  sidebarWidth: 256,
  leftSidebarWidth: 272,
});

const storageKey = 'kanso-settings';
const legacyKeys = ['theme', 'kanso-view', 'kanso-editor-layout', 'kanso-right-sidebar'] as const;

function choose<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.find((option) => option === value) ?? fallback;
}

function boundedNumber<Fallback extends number | null>(value: unknown, fallback: Fallback, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

function parseRecord(raw: string | null): Record<string, unknown> {
  try {
    const value: unknown = raw === null ? null : JSON.parse(raw);
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? value as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}

function validateSettings(value: Readonly<Record<string, unknown>>): Readonly<Settings> {
  return Object.freeze({
    theme: choose(value.theme, themes, defaultSettings.theme),
    editorView: choose(value.editorView, editorViews, defaultSettings.editorView),
    editorLayout: choose(value.editorLayout, editorLayoutIds, defaultSettings.editorLayout),
    editorFont: choose(value.editorFont, editorFonts, defaultSettings.editorFont),
    editorFontSize: boundedNumber(value.editorFontSize, defaultSettings.editorFontSize, editorFontSizeRange.min, editorFontSizeRange.max),
    editorLineHeight: boundedNumber(value.editorLineHeight, defaultSettings.editorLineHeight, editorLineHeightRange.min, editorLineHeightRange.max),
    codeBlockLineNumbers: typeof value.codeBlockLineNumbers === 'boolean' ? value.codeBlockLineNumbers : defaultSettings.codeBlockLineNumbers,
    codeBlockWordWrap: typeof value.codeBlockWordWrap === 'boolean' ? value.codeBlockWordWrap : defaultSettings.codeBlockWordWrap,
    focusModeShortcut: choose(value.focusModeShortcut, ['mod-shift-f', 'mod-shift-z', 'off'] as const, defaultSettings.focusModeShortcut),
    autoSave: autoSaveModes.find(({ id }) => id === value.autoSave)?.id ?? defaultSettings.autoSave,
    autoSaveDelay: Math.round(boundedNumber(value.autoSaveDelay, defaultSettings.autoSaveDelay, 0, maxAutoSaveDelay)),
    sidebarPanel: choose(value.sidebarPanel, sidebarPanelIds, defaultSettings.sidebarPanel),
    rightSidebarOpen: value.rightSidebarOpen === true,
    sidebarWidth: Math.round(boundedNumber(value.sidebarWidth, defaultSettings.sidebarWidth, sidebarMinWidth, sidebarMaxWidth)),
    leftSidebarWidth: Math.round(boundedNumber(
      value.leftSidebarWidth, defaultSettings.leftSidebarWidth, leftSidebarWidthRange.min, leftSidebarWidthRange.max,
    )),

  });
}

function settingsEqual(left: Readonly<Settings>, right: Readonly<Settings>) {
  return left.theme === right.theme
    && left.editorView === right.editorView
    && left.editorLayout === right.editorLayout
    && left.editorFont === right.editorFont
    && left.editorFontSize === right.editorFontSize
    && left.editorLineHeight === right.editorLineHeight
    && left.codeBlockLineNumbers === right.codeBlockLineNumbers
    && left.codeBlockWordWrap === right.codeBlockWordWrap
    && left.focusModeShortcut === right.focusModeShortcut
    && left.autoSave === right.autoSave
    && left.autoSaveDelay === right.autoSaveDelay
    && left.sidebarPanel === right.sidebarPanel
    && left.rightSidebarOpen === right.rightSidebarOpen
    && left.sidebarWidth === right.sidebarWidth
    && left.leftSidebarWidth === right.leftSidebarWidth

}

function persistSettings(settings: Readonly<Settings>) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings));
    for (const key of legacyKeys) {
      if (localStorage.getItem(key) !== null) localStorage.removeItem(key);
    }
  } catch {
    // Keep the current session usable and preserve legacy values if saving fails.
  }
}

function loadSettings(): Readonly<Settings> {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored !== null) return validateSettings(parseRecord(stored));

    const legacy = legacyKeys.map((key) => localStorage.getItem(key));
    const [theme, editorView, editorLayout, sidebar] = legacy;
    const { panel: sidebarPanel, width: sidebarWidth } = parseRecord(sidebar ?? null);
    const migrated = validateSettings({ theme, editorView, editorLayout, sidebarPanel, sidebarWidth });
    if (legacy.some((value) => value !== null)) {
      persistSettings(migrated);
    }
    return migrated;
  } catch {
    return defaultSettings;
  }
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(theme: Theme): ResolvedTheme {
  return theme === 'system' ? getSystemTheme() : theme;
}

function disableTransitions() {
  if (typeof document === 'undefined' || !document.body) return () => {};

  const css = document.createElement('style');
  css.setAttribute('type', 'text/css');
  css.appendChild(
    document.createTextNode(
      `*, *::before, *::after {
        -webkit-transition: none !important;
        -moz-transition: none !important;
        -o-transition: none !important;
        -ms-transition: none !important;
        transition: none !important;
      }`,
    ),
  );
  document.head.appendChild(css);

  return () => {
    void window.getComputedStyle(document.body).opacity;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (css.parentNode) document.head.removeChild(css);
      });
    });
  };
}

function applyThemeToDocument(theme: Theme, suppressTransitions: boolean): ResolvedTheme {
  const resolved = resolveTheme(theme);
  if (typeof document === 'undefined') return resolved;

  const root = document.documentElement;
  const cleanup = suppressTransitions ? disableTransitions() : null;

  if (resolved === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
  } else {
    root.classList.remove('dark');
    root.classList.add('light');
  }
  root.style.colorScheme = resolved;
  cleanup?.();
  return resolved;
}

type SettingsStore = {
  settings: Readonly<Settings>;
  resolvedTheme: ResolvedTheme;
  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};

const initialSettings = loadSettings();
const initialResolvedTheme = applyThemeToDocument(initialSettings.theme, false);

export const useSettingsStore = create<SettingsStore>()((set, get) => ({
  settings: initialSettings,
  resolvedTheme: initialResolvedTheme,
  updateSettings(patch) {
    const current = get().settings;
    const next = validateSettings({ ...current, ...patch });
    if (settingsEqual(current, next)) return;

    persistSettings(next);
    const nextResolved = next.theme !== current.theme
      ? applyThemeToDocument(next.theme, true)
      : get().resolvedTheme;
    set({ settings: next, resolvedTheme: nextResolved });
  },
  resetSettings() {
    get().updateSettings(defaultSettings);
  },
  setTheme(theme) {
    get().updateSettings({ theme });
  },
  toggleTheme() {
    const current = get().settings.theme;
    get().updateSettings({ theme: current === 'light' ? 'dark' : current === 'dark' ? 'system' : 'light' });
  },
}));

if (typeof window !== 'undefined') {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  mediaQuery.addEventListener('change', () => {
    const { settings, resolvedTheme } = useSettingsStore.getState();
    if (settings.theme !== 'system') return;
    const nextResolved = applyThemeToDocument('system', true);
    if (nextResolved !== resolvedTheme) {
      useSettingsStore.setState({ resolvedTheme: nextResolved });
    }
  });

  window.addEventListener('storage', (event) => {
    if (event.key !== storageKey && event.key !== null) return;
    const state = useSettingsStore.getState();
    const next = validateSettings(parseRecord(event.newValue));
    if (settingsEqual(state.settings, next)) return;
    const nextResolved = next.theme !== state.settings.theme
      ? applyThemeToDocument(next.theme, true)
      : state.resolvedTheme;
    useSettingsStore.setState({ settings: next, resolvedTheme: nextResolved });
  });
}

export function getSettings(): Readonly<Settings> {
  return useSettingsStore.getState().settings;
}

export function updateSettings(patch: Partial<Settings>) {
  useSettingsStore.getState().updateSettings(patch);
}

export function resetSettings() {
  useSettingsStore.getState().resetSettings();
}

export function useSettings(): Readonly<Settings> {
  return useSettingsStore((state) => state.settings);
}

export function useTheme() {
  return useSettingsStore(
    useShallow((state) => ({
      theme: state.settings.theme,
      resolvedTheme: state.resolvedTheme,
      setTheme: state.setTheme,
      toggleTheme: state.toggleTheme,
    })),
  );
}

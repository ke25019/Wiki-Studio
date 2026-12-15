import { create } from "zustand";
import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_DEFS,
  type ShortcutId,
  type ShortcutMap,
} from "../lib/shortcuts";

export type ThemeMode = "light" | "dark" | "system";

export type CustomColors = {
  appBg: string;
  sidebar: string;
  toolbar: string;
  button: string;
  border: string;
  accent: string;
};

export type AppSettings = {
  themeMode: ThemeMode;
  customEnabled: boolean;
  custom: CustomColors;
  shortcuts: ShortcutMap;
};

export const DEFAULT_CUSTOM: CustomColors = {
  appBg: "#F5F2EA",
  sidebar: "#FBF9F4",
  toolbar: "#FDFCF8",
  button: "#EFE9DC",
  border: "#DED7C7",
  accent: "#B8904A",
};

const SETTINGS_KEY = "wikistudio.settings.v1";

function loadShortcuts(
  parsed: Partial<AppSettings> & {
    shortcutStyleCopy?: string;
    shortcutStylePaste?: string;
  },
): ShortcutMap {
  const shortcuts: ShortcutMap = { ...DEFAULT_SHORTCUTS };
  if (parsed.shortcuts && typeof parsed.shortcuts === "object") {
    SHORTCUT_DEFS.forEach((def) => {
      const value = parsed.shortcuts?.[def.id];
      if (typeof value === "string" && value.trim()) shortcuts[def.id] = value;
    });
  } else {
    // 兼容旧版本的设置
    if (parsed.shortcutStyleCopy) shortcuts.copyStyle = parsed.shortcutStyleCopy;
    if (parsed.shortcutStylePaste) shortcuts.pasteStyle = parsed.shortcutStylePaste;
  }
  return shortcuts;
}

function load(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings> & {
        shortcutStyleCopy?: string;
        shortcutStylePaste?: string;
      };
      return {
        themeMode: parsed.themeMode ?? "light",
        customEnabled: parsed.customEnabled ?? false,
        custom: { ...DEFAULT_CUSTOM, ...(parsed.custom ?? {}) },
        shortcuts: loadShortcuts(parsed),
      };
    }
  } catch {
    /* 忽略损坏的设置 */
  }
  return {
    themeMode: "light",
    customEnabled: false,
    custom: { ...DEFAULT_CUSTOM },
    shortcuts: { ...DEFAULT_SHORTCUTS },
  };
}

type SettingsState = AppSettings & {
  setThemeMode: (mode: ThemeMode) => void;
  setCustomEnabled: (v: boolean) => void;
  setCustomColor: (key: keyof CustomColors, value: string) => void;
  resetCustom: () => void;
  setShortcut: (id: ShortcutId, combo: string) => void;
  resetShortcut: (id: ShortcutId) => void;
  resetShortcuts: () => void;
};

function persist(state: AppSettings) {
  try {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        themeMode: state.themeMode,
        customEnabled: state.customEnabled,
        custom: state.custom,
        shortcuts: state.shortcuts,
      }),
    );
  } catch {
    /* ignore */
  }
}

export const useSettings = create<SettingsState>((set, get) => ({
  ...load(),
  setThemeMode: (mode) => {
    set({ themeMode: mode });
    persist({ ...get(), themeMode: mode });
  },
  setCustomEnabled: (v) => {
    set({ customEnabled: v });
    persist({ ...get(), customEnabled: v });
  },
  setCustomColor: (key, value) => {
    const custom = { ...get().custom, [key]: value };
    set({ custom });
    persist({ ...get(), custom });
  },
  resetCustom: () => {
    set({ custom: { ...DEFAULT_CUSTOM } });
    persist({ ...get(), custom: { ...DEFAULT_CUSTOM } });
  },
  setShortcut: (id, combo) => {
    const shortcuts = { ...get().shortcuts, [id]: combo };
    set({ shortcuts });
    persist({ ...get(), shortcuts });
  },
  resetShortcut: (id) => {
    const def = SHORTCUT_DEFS.find((d) => d.id === id);
    if (!def) return;
    const shortcuts = { ...get().shortcuts, [id]: def.defaultCombo };
    set({ shortcuts });
    persist({ ...get(), shortcuts });
  },
  resetShortcuts: () => {
    const shortcuts = { ...DEFAULT_SHORTCUTS };
    set({ shortcuts });
    persist({ ...get(), shortcuts });
  },
}));

export function applyThemeToDocument(settings: AppSettings) {
  const root = document.documentElement;
  const systemDark =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const effective =
    settings.themeMode === "system"
      ? systemDark
        ? "dark"
        : "light"
      : settings.themeMode;
  root.dataset.theme = effective;
  const derived = [
    "--text",
    "--text-muted",
    "--input-bg",
    "--hover-bg",
    "--workspace-bg",
    "--dots",
    "--accent-contrast",
  ];
  if (settings.customEnabled) {
    const c = settings.custom;
    root.style.setProperty("--app-bg", c.appBg);
    root.style.setProperty("--panel-bg", c.sidebar);
    root.style.setProperty("--toolbar-bg", c.toolbar);
    root.style.setProperty("--titlebar-bg", c.toolbar);
    root.style.setProperty("--btn-bg", c.button);
    root.style.setProperty("--border", c.border);
    root.style.setProperty("--accent", c.accent);
    const bgColor = parseColorInput(c.appBg) ?? "#F5F2EA";
    const bg = bgColor
      .slice(1)
      .match(/../g)!
      .map((h) => parseInt(h, 16) / 255);
    const luminance = 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2];
    const isDark = luminance < 0.45;
    root.style.setProperty("--text", isDark ? "#E8E6E1" : "#2F3E4E");
    root.style.setProperty("--text-muted", isDark ? "#9A9A97" : "#7A7364");
    root.style.setProperty("--input-bg", isDark ? "#1B1C1F" : "#FFFFFF");
    root.style.setProperty("--hover-bg", isDark ? "#303338" : "#F0EADC");
    root.style.setProperty("--workspace-bg", isDark ? "#17181B" : "#E8E3D7");
    root.style.setProperty(
      "--dots",
      isDark ? "rgba(255,255,255,0.06)" : "rgba(47,62,78,0.10)",
    );
    const accent = parseColorInput(c.accent) ?? "#B8904A";
    const a = accent
      .slice(1)
      .match(/../g)!
      .map((h) => parseInt(h, 16) / 255);
    const accentLum = 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
    root.style.setProperty(
      "--accent-contrast",
      accentLum > 0.6 ? "#1E1F22" : "#FFFFFF",
    );
  } else {
    root.style.removeProperty("--app-bg");
    root.style.removeProperty("--panel-bg");
    root.style.removeProperty("--toolbar-bg");
    root.style.removeProperty("--titlebar-bg");
    root.style.removeProperty("--btn-bg");
    root.style.removeProperty("--border");
    root.style.removeProperty("--accent");
    derived.forEach((v) => root.style.removeProperty(v));
  }
}

export function parseColorInput(input: string): string | null {
  const v = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(v)) {
    return (
      "#" +
      v
        .slice(1)
        .split("")
        .map((ch) => ch + ch)
        .join("")
    ).toUpperCase();
  }
  const rgb = v
    .replace(/\s+/g, "")
    .match(/^rgb\((\d{1,3}),(\d{1,3}),(\d{1,3})\)$/i);
  if (rgb) {
    const nums = rgb.slice(1).map((n) => Math.min(255, Number(n)));
    return (
      "#" +
      nums.map((n) => n.toString(16).padStart(2, "0")).join("")
    ).toUpperCase();
  }
  return null;
}

import { create } from "zustand";

const STORAGE_KEY = "wikistudio.colors.v1";
const MAX_RECENT = 12;
const MAX_FAVORITES = 30;

type PaletteState = {
  favorites: string[];
  recent: string[];
  toggleFavorite: (color: string) => boolean;
  removeFavorite: (color: string) => void;
  pushRecent: (color: string) => void;
  clearRecent: () => void;
};

function normalizeHex(color: string): string | null {
  const v = color.trim().toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(v)) return v;
  if (/^#[0-9A-F]{3}$/.test(v)) {
    return (
      "#" +
      v
        .slice(1)
        .split("")
        .map((c) => c + c)
        .join("")
    );
  }
  return null;
}

function loadArrays(): { favorites: string[]; recent: string[] } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        favorites?: unknown;
        recent?: unknown;
      };
      const clean = (v: unknown) =>
        Array.isArray(v)
          ? Array.from(
              new Set(
                v
                  .map((c) => (typeof c === "string" ? normalizeHex(c) : null))
                  .filter((c): c is string => !!c),
              ),
            )
          : [];
      return { favorites: clean(parsed.favorites), recent: clean(parsed.recent) };
    }
  } catch {
    /* 忽略损坏的收藏数据 */
  }
  return { favorites: [], recent: [] };
}

function persistPalette(favorites: string[], recent: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ favorites, recent }));
  } catch {
    /* ignore */
  }
}

export const useColorPalette = create<PaletteState>((set, get) => ({
  ...loadArrays(),
  toggleFavorite: (color) => {
    const hex = normalizeHex(color);
    if (!hex) return false;
    const favorites = get().favorites;
    const exists = favorites.includes(hex);
    const next = exists
      ? favorites.filter((c) => c !== hex)
      : [hex, ...favorites].slice(0, MAX_FAVORITES);
    set({ favorites: next });
    persistPalette(next, get().recent);
    return !exists;
  },
  removeFavorite: (color) => {
    const hex = normalizeHex(color);
    if (!hex) return;
    const favorites = get().favorites.filter((c) => c !== hex);
    set({ favorites });
    persistPalette(favorites, get().recent);
  },
  pushRecent: (color) => {
    const hex = normalizeHex(color);
    if (!hex) return;
    const recent = [hex, ...get().recent.filter((c) => c !== hex)].slice(
      0,
      MAX_RECENT,
    );
    set({ recent });
    persistPalette(get().favorites, recent);
  },
  clearRecent: () => {
    set({ recent: [] });
    persistPalette(get().favorites, []);
  },
}));

export const STANDARD_COLORS: string[] = [
  "#000000", "#262626", "#404040", "#595959", "#737373", "#8C8C8C", "#A6A6A6", "#BFBFBF", "#D9D9D9", "#FFFFFF",
  "#2F3E4E", "#1F4E79", "#2E75B6", "#5B9BD5", "#9DC3E6", "#2F5597", "#4472C4", "#8FAADC", "#B4C7E7", "#D9E2F3",
  "#385723", "#548235", "#70AD47", "#A9D18E", "#C5E0B4", "#2F9E8F", "#5BB8AC", "#A6DAD3", "#D2EFF0", "#E2F0D9",
  "#7F6000", "#BF9000", "#FFC000", "#FFD966", "#FFE699", "#C55A11", "#ED7D31", "#F4B183", "#F8CBAD", "#FCE4D6",
  "#833C0C", "#A33F16", "#C00000", "#E04B4B", "#FF7C80", "#7B2D26", "#B85450", "#D98880", "#F2B8B5", "#FADBD8",
  "#5B2C6F", "#7D3C98", "#8E44AD", "#A569BD", "#BB8FCE", "#3B5B92", "#6C8EBF", "#9DB7D5", "#C9D5E8", "#E8EEF7",
];

import { create } from "zustand";
import type { Project } from "../types";

export type RecentProject = {
  /** 以规范化后的文件路径作为唯一标识 */
  id: string;
  projectId: string;
  name: string;
  filePath: string;
  updatedAt: string;
  pageCount: number;
  mode: "single" | "multi";
};

const RECENT_KEY = "wikistudio.recent.v1";
const MAX_RECENT = 10;

function readRecent(): RecentProject[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentProject =>
          !!item &&
          typeof item === "object" &&
          typeof (item as RecentProject).filePath === "string" &&
          typeof (item as RecentProject).name === "string",
      )
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

function persist(items: RecentProject[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
}

type RecentState = {
  items: RecentProject[];
  rememberProject: (project: Project, filePath: string | null) => void;
  remove: (id: string) => void;
  clear: () => void;
};

export const useRecent = create<RecentState>((set, get) => ({
  items: readRecent(),
  rememberProject: (project, filePath) => {
    if (!filePath) return;
    const id = filePath.toLowerCase();
    const entry: RecentProject = {
      id,
      projectId: project.id,
      name: project.name,
      filePath,
      updatedAt: new Date().toISOString(),
      pageCount: project.pages.length,
      mode: project.mode,
    };
    const items = [
      entry,
      ...get().items.filter(
        (item) =>
          item.id !== id &&
          item.filePath.toLowerCase() !== id &&
          item.projectId !== project.id,
      ),
    ].slice(0, MAX_RECENT);
    set({ items });
    persist(items);
  },
  remove: (id) => {
    const items = get().items.filter((item) => item.id !== id);
    set({ items });
    persist(items);
  },
  clear: () => {
    set({ items: [] });
    persist([]);
  },
}));

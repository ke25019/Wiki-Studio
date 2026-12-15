import { create } from "zustand";
import { idbGet, idbSet } from "../lib/idb";
import { uid } from "../lib/defaults";

export type CloudSource = {
  id: string;
  name: string;
  /** WebDAV 服务器地址（基础目录），如 https://dav.example.com/dav/ */
  url: string;
  username: string;
  /** 密码或第三方 WebDAV 的授权码；仅保存在本机并随 WebDAV 请求发送 */
  password: string;
  /** 同步时在服务器下创建 / 使用的整理文件夹 */
  folder: string;
  createdAt: string;
  lastConnectedAt?: string;
  lastSyncAt?: string;
};

const CLOUD_KEY = "wikistudio.cloud.v1";

type CloudState = {
  sources: CloudSource[];
  loaded: boolean;
  load: () => Promise<void>;
  addSource: (input: Omit<CloudSource, "id" | "createdAt">) => CloudSource;
  updateSource: (
    id: string,
    patch: Partial<Omit<CloudSource, "id" | "createdAt">>,
  ) => void;
  removeSource: (id: string) => void;
  touchSource: (
    id: string,
    patch: Pick<CloudSource, "lastConnectedAt" | "lastSyncAt">,
  ) => void;
};

function persist(sources: CloudSource[]) {
  idbSet(CLOUD_KEY, { sources }).catch((err) =>
    console.error("保存 WebDAV 数据源失败", err),
  );
}

function cleanSource(source: CloudSource): CloudSource {
  return {
    id: source.id || uid("cloud"),
    name: (source.name ?? "").trim() || "WebDAV 数据源",
    url: (source.url ?? "").trim(),
    username: source.username ?? "",
    password: source.password ?? "",
    folder: (source.folder ?? "").trim() || "WikiStudio",
    createdAt: source.createdAt || new Date().toISOString(),
    lastConnectedAt: source.lastConnectedAt,
    lastSyncAt: source.lastSyncAt,
  };
}

export const useCloud = create<CloudState>((set, get) => ({
  sources: [],
  loaded: false,

  load: async () => {
    try {
      const saved = await idbGet<{ sources?: CloudSource[] }>(CLOUD_KEY);
      if (saved && Array.isArray(saved.sources)) {
        set({
          sources: saved.sources.map((item) =>
            cleanSource({
              ...item,
              id: item.id || uid("cloud"),
              createdAt: item.createdAt || new Date().toISOString(),
            }),
          ),
          loaded: true,
        });
        return;
      }
    } catch (err) {
      console.error("读取 WebDAV 数据源失败", err);
    }
    set({ loaded: true });
  },

  addSource: (input) => {
    const source: CloudSource = cleanSource({
      ...input,
      id: uid("cloud"),
      createdAt: new Date().toISOString(),
    });
    const sources = [...get().sources, source];
    set({ sources });
    persist(sources);
    return source;
  },
  updateSource: (id, patch) => {
    const sources = get().sources.map((item) =>
      item.id === id ? cleanSource({ ...item, ...patch, id: item.id }) : item,
    );
    set({ sources });
    persist(sources);
  },
  removeSource: (id) => {
    const sources = get().sources.filter((item) => item.id !== id);
    set({ sources });
    persist(sources);
  },
  touchSource: (id, patch) => {
    const sources = get().sources.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    );
    set({ sources });
    persist(sources);
  },
}));

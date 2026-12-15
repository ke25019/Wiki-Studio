import { create } from "zustand";
import {
  Asset,
  ComponentItem,
  Library,
  MaterialItem,
  TemplateItem,
} from "../types";
import { idbGet, idbSet } from "../lib/idb";
import { uid } from "../lib/defaults";

const LIB_KEY = "wikistudio.library.v1";

const emptyLibrary: Library = {
  components: [],
  templates: [],
  materials: [],
};

type LibraryState = Library & {
  loaded: boolean;
  loadLibrary: () => Promise<void>;
  addComponent: (item: ComponentItem) => void;
  removeComponent: (id: string) => void;
  renameComponent: (id: string, name: string, category: string) => void;
  addTemplate: (item: TemplateItem) => void;
  removeTemplate: (id: string) => void;
  renameTemplate: (id: string, name: string) => void;
  addMaterial: (item: MaterialItem) => void;
  removeMaterial: (id: string) => void;
  renameMaterial: (id: string, name: string, category: string) => void;
};

function persist(lib: Library) {
  idbSet(LIB_KEY, lib).catch((err) => console.error("保存素材库失败", err));
}

export const useLibrary = create<LibraryState>((set, get) => ({
  ...emptyLibrary,
  loaded: false,

  loadLibrary: async () => {
    try {
      const saved = await idbGet<Library>(LIB_KEY);
      if (saved) {
        set({
          components: saved.components ?? [],
          templates: saved.templates ?? [],
          materials: saved.materials ?? [],
          loaded: true,
        });
        return;
      }
    } catch (err) {
      console.error("读取素材库失败", err);
    }
    set({ loaded: true });
  },

  addComponent: (item) => {
    const lib = { ...get(), components: [...get().components, item] };
    set({ components: lib.components });
    persist({ components: lib.components, templates: lib.templates, materials: lib.materials });
  },
  removeComponent: (id) => {
    const components = get().components.filter((c) => c.id !== id);
    set({ components });
    persist({ components, templates: get().templates, materials: get().materials });
  },
  renameComponent: (id, name, category) => {
    const components = get().components.map((c) =>
      c.id === id ? { ...c, name, category } : c,
    );
    set({ components });
    persist({ components, templates: get().templates, materials: get().materials });
  },
  addTemplate: (item) => {
    const templates = [...get().templates, item];
    set({ templates });
    persist({ components: get().components, templates, materials: get().materials });
  },
  removeTemplate: (id) => {
    const templates = get().templates.filter((t) => t.id !== id);
    set({ templates });
    persist({ components: get().components, templates, materials: get().materials });
  },
  renameTemplate: (id, name) => {
    const templates = get().templates.map((t) =>
      t.id === id ? { ...t, name } : t,
    );
    set({ templates });
    persist({ components: get().components, templates, materials: get().materials });
  },
  addMaterial: (item) => {
    const materials = [...get().materials, item];
    set({ materials });
    persist({ components: get().components, templates: get().templates, materials });
  },
  removeMaterial: (id) => {
    const materials = get().materials.filter((m) => m.id !== id);
    set({ materials });
    persist({ components: get().components, templates: get().templates, materials });
  },
  renameMaterial: (id, name, category) => {
    const materials = get().materials.map((m) =>
      m.id === id ? { ...m, name, category } : m,
    );
    set({ materials });
    persist({ components: get().components, templates: get().templates, materials });
  },
}));

export function makeComponent(
  name: string,
  category: string,
  elements: ComponentItem["elements"],
  assets: Record<string, Asset>,
): ComponentItem {
  return {
    format: "wikicomponent",
    formatVersion: 1,
    id: uid("cmp"),
    name,
    category,
    width: 0,
    height: 0,
    elements: JSON.parse(JSON.stringify(elements)),
    assets: JSON.parse(JSON.stringify(assets)),
    createdAt: new Date().toISOString(),
  };
}

export { uid as libraryUid };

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
import {
  DEFAULT_MATERIAL_CATEGORIES,
  normalizeCategoryName,
} from "../lib/materialCategories";

const LIB_KEY = "wikistudio.library.v1";
const MATERIAL_CATEGORY_KEY = "wikistudio.materialCategories.v1";

const emptyLibrary: Library = {
  components: [],
  templates: [],
  materials: [],
};

type LibraryState = Library & {
  loaded: boolean;
  materialCategories: string[];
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
  addMaterialCategory: (name: string) => boolean;
  removeMaterialCategory: (name: string) => boolean;
};

function persist(lib: Library) {
  idbSet(LIB_KEY, lib).catch((err) => console.error("保存素材库失败", err));
}

export const useLibrary = create<LibraryState>((set, get) => ({
  ...emptyLibrary,
  loaded: false,
  materialCategories: [...DEFAULT_MATERIAL_CATEGORIES],

  loadLibrary: async () => {
    let saved: Library | undefined;
    let savedCategories: string[] | undefined;
    try {
      [saved, savedCategories] = await Promise.all([
        idbGet<Library>(LIB_KEY),
        idbGet<string[]>(MATERIAL_CATEGORY_KEY),
      ]);
    } catch (err) {
      console.error("读取素材库失败", err);
    }
    const used = (saved?.materials ?? [])
      .map((m) => normalizeCategoryName(m.category || "未分类"))
      .filter(Boolean);
    const baseCategories =
      Array.isArray(savedCategories) && savedCategories.length
        ? savedCategories
        : DEFAULT_MATERIAL_CATEGORIES;
    const merged = Array.from(
      new Set([
        "未分类",
        ...baseCategories,
        ...used,
      ].map((name) => normalizeCategoryName(name)).filter(Boolean)),
    );
    set({
      ...(saved
        ? {
            components: saved.components ?? [],
            templates: saved.templates ?? [],
            materials: saved.materials ?? [],
          }
        : {}),
      materialCategories: merged.length ? merged : [...DEFAULT_MATERIAL_CATEGORIES],
      loaded: true,
    });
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
    get().addMaterialCategory(item.category);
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
    get().addMaterialCategory(category);
    const materials = get().materials.map((m) =>
      m.id === id ? { ...m, name, category } : m,
    );
    set({ materials });
    persist({ components: get().components, templates: get().templates, materials });
  },
  addMaterialCategory: (name) => {
    const normalized = normalizeCategoryName(name);
    if (!normalized) return false;
    const categories = get().materialCategories;
    if (categories.some((c) => c.toLowerCase() === normalized.toLowerCase())) {
      return false;
    }
    const next = [...categories, normalized];
    set({ materialCategories: next });
    idbSet(MATERIAL_CATEGORY_KEY, next).catch((err) =>
      console.error("保存素材分类失败", err),
    );
    return true;
  },
  removeMaterialCategory: (name) => {
    const normalized = normalizeCategoryName(name);
    if (!normalized || normalized === "未分类") return false;
    const existing = get().materialCategories.find(
      (c) => c.toLowerCase() === normalized.toLowerCase(),
    );
    if (!existing) return false;
    const nextCategories = get().materialCategories.filter(
      (c) => c !== existing,
    );
    const materials = get().materials.map((m) =>
      normalizeCategoryName(m.category || "未分类").toLowerCase() ===
      existing.toLowerCase()
        ? { ...m, category: "未分类" }
        : m,
    );
    set({ materialCategories: nextCategories, materials });
    persist({
      components: get().components,
      templates: get().templates,
      materials,
    });
    idbSet(MATERIAL_CATEGORY_KEY, nextCategories).catch((err) =>
      console.error("保存素材分类失败", err),
    );
    return true;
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

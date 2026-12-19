import { create } from "zustand";
import {
  Asset,
  ComponentItem,
  Element,
  ElementStyleClipboard,
  ElementsClipboard,
  Page,
  PageBackground,
  Project,
  TemplateItem,
  TextElement,
  TextParagraph,
} from "../types";
import {
  clonePageWithNewIds,
  cloneElement,
  createPage,
  createProject,
  ensurePageDefaults,
  newPageName,
  uid,
} from "../lib/defaults";
import {
  applyStyleToAllRuns,
  paragraphStyleWithoutRuns,
} from "../lib/richText";

const HISTORY_LIMIT = 80;

function clonePages(pages: Page[]): Page[] {
  return JSON.parse(JSON.stringify(pages)) as Page[];
}

function snapshotProject(p: Project): Project {
  return { ...p, pages: clonePages(p.pages), assets: { ...p.assets } };
}

function activePage(project: Project): Page {
  return (
    project.pages.find((p) => p.id === project.activePageId) ??
    project.pages[0]
  );
}

export type ColorPickTarget =
  | {
      elementId: string;
      field: "fill" | "borderColor" | "textColor";
    }
  | { pageId: string; field: "background" }
  | null;

export type EditorState = {
  project: Project;
  filePath: string | null;
  dirty: boolean;
  selectedIds: string[];
  zoom: number;
  pan: { x: number; y: number };
  past: Project[];
  future: Project[];
  pendingSnapshot: Project | null;
  styleClipboard: ElementStyleClipboard | null;
  elementClipboard: ElementsClipboard | null;
  showGrid: boolean;
  gridSize: number;
  snapEnabled: boolean;
  editingTextId: string | null;
  viewportW: number;
  viewportH: number;
  tool: "select" | "eyedropper";
  pickTarget: ColorPickTarget;
  lastPickedColor: string | null;

  replaceProject: (project: Project, filePath?: string | null) => void;
  newProject: (mode?: "single" | "multi") => void;
  markSaved: (filePath?: string | null) => void;
  setProjectName: (name: string) => void;
  setMode: (mode: "single" | "multi") => void;
  convertToSingle: (pageId: string) => void;
  addPage: () => void;
  duplicatePage: (pageId: string) => void;
  deletePage: (pageId: string) => void;
  renamePage: (pageId: string, name: string) => void;
  movePage: (from: number, to: number) => void;
  setActivePage: (pageId: string) => void;
  updatePage: (pageId: string, fn: (page: Page) => void) => void;
  setPageBackground: (bg: PageBackground, pageId?: string) => void;
  setPageSize: (width: number, height: number, pageId?: string) => void;
  setAllPageSizes: (width: number, height: number) => void;
  addElement: (el: Element, select?: boolean) => void;
  addElementsWithAssets: (
    elements: Element[],
    assets: Record<string, Asset>,
    select?: boolean,
  ) => void;
  insertComponent: (component: ComponentItem) => void;
  appendTemplate: (template: TemplateItem) => void;
  projectFromTemplate: (template: TemplateItem) => void;
  setBackgroundImage: (asset: Asset) => void;
  replaceBackgroundImage: (asset: Asset) => void;
  updateElement: (id: string, fn: (el: Element) => void, pageId?: string) => void;
  updateElements: (ids: string[], fn: (el: Element) => void) => void;
  liveUpdateElement: (id: string, fn: (el: Element) => void) => void;
  updateSelected: (fn: (el: Element) => void) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  setSelected: (ids: string[]) => void;
  selectAll: () => void;
  bringToFront: () => void;
  sendToBack: () => void;
  bringForward: () => void;
  sendBackward: () => void;
  addAsset: (asset: Asset) => void;
  replaceElementAsset: (elementId: string, asset: Asset) => void;
  copyStyle: () => void;
  pasteStyle: () => void;
  copySelection: () => void;
  pasteSelection: (pageId?: string) => void;
  moveSelectedToPage: (targetPageId: string) => void;
  alignSelection: (
    align: "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom",
  ) => void;
  distributeSelection: (axis: "h" | "v") => void;
  matchSelectionSize: (axis: "w" | "h") => void;
  startEyedropper: (target: ColorPickTarget) => void;
  cancelEyedropper: () => void;
  applyPickedColor: (color: string) => void;

  beginPreview: () => void;
  applyPreview: (fn: (draft: Project) => void) => void;
  commitPreview: () => void;
  cancelPreview: () => void;

  undo: () => void;
  redo: () => void;

  setZoom: (zoom: number) => void;
  fitToWindow: () => void;
  zoomTo100: () => void;
  zoomAt: (nextZoom: number, pointer: { x: number; y: number }) => void;
  setPan: (pan: { x: number; y: number }) => void;
  setShowGrid: (v: boolean) => void;
  setGridSize: (v: number) => void;
  setSnapEnabled: (v: boolean) => void;
  setEditingTextId: (id: string | null) => void;
  setViewport: (w: number, h: number) => void;
};

export const useEditor = create<EditorState>((set, get) => {
  const mutate = (
    fn: (draft: Project) => void,
    opts: { history?: boolean } = {},
  ) => {
    const s = get();
    const next = snapshotProject(s.project);
    fn(next);
    next.updatedAt = new Date().toISOString();
    const history = opts.history !== false;
    if (history) {
      const past = [...s.past, s.pendingSnapshot ?? s.project].slice(
        -HISTORY_LIMIT,
      );
      set({
        project: next,
        past,
        future: [],
        pendingSnapshot: null,
        dirty: true,
      });
    } else {
      set({
        project: next,
        pendingSnapshot: s.pendingSnapshot ?? s.project,
        dirty: true,
      });
    }
  };

  return {
    project: createProject("single"),
    filePath: null,
    dirty: false,
    selectedIds: [],
    zoom: 0.5,
    pan: { x: 0, y: 0 },
    past: [],
    future: [],
    pendingSnapshot: null,
    styleClipboard: null,
    elementClipboard: null,
    showGrid: false,
    gridSize: 20,
    snapEnabled: true,
    editingTextId: null,
    viewportW: 1000,
    viewportH: 700,
    tool: "select",
    pickTarget: null,
    lastPickedColor: null,

    replaceProject: (project, filePath = null) => {
      project.pages.forEach((pg) => ensurePageDefaults(pg));
      set({
        project,
        filePath,
        dirty: false,
        selectedIds: [],
        past: [],
        future: [],
        pendingSnapshot: null,
        editingTextId: null,
      });
    },

    newProject: (mode = "single") => {
      set({
        project: createProject(mode),
        filePath: null,
        dirty: false,
        selectedIds: [],
        past: [],
        future: [],
        pendingSnapshot: null,
        editingTextId: null,
      });
    },

    markSaved: (filePath) => {
      set((s) => ({
        dirty: false,
        filePath: filePath === undefined ? s.filePath : filePath,
      }));
    },

    setProjectName: (name) => mutate((p) => void (p.name = name)),

    setMode: (mode) => mutate((p) => void (p.mode = mode)),

    convertToSingle: (pageId) => {
      const s = get();
      const target = s.project.pages.find((p) => p.id === pageId);
      if (!target) return;
      mutate((p) => {
        p.pages = p.pages.filter((pg) => pg.id === pageId);
        p.activePageId = pageId;
        p.mode = "single";
      });
      set({ selectedIds: [] });
    },

    addPage: () => {
      const s = get();
      const src = activePage(s.project);
      const page = createPage(newPageName(s.project), src.width, src.height);
      page.background = JSON.parse(JSON.stringify(src.background));
      mutate((p) => {
        p.pages.push(page);
        p.activePageId = page.id;
        p.mode = "multi";
      });
      set({ selectedIds: [] });
    },

    duplicatePage: (pageId) => {
      const s = get();
      const src = s.project.pages.find((p) => p.id === pageId);
      if (!src) return;
      const copy = JSON.parse(JSON.stringify(src)) as Page;
      copy.id = uid("page");
      copy.name = `${src.name} 副本`;
      copy.elements.forEach((el) => {
        el.id = uid("el");
        if (el.type === "text") {
          el.paragraphs = el.paragraphs.map((pp) => ({ ...pp, id: uid("p") }));
        }
      });
      mutate((p) => {
        const idx = p.pages.findIndex((pg) => pg.id === pageId);
        p.pages.splice(idx + 1, 0, copy);
        p.activePageId = copy.id;
        p.mode = "multi";
      });
      set({ selectedIds: [] });
    },

    deletePage: (pageId) => {
      const s = get();
      if (s.project.pages.length <= 1) return;
      mutate((p) => {
        const idx = p.pages.findIndex((pg) => pg.id === pageId);
        p.pages = p.pages.filter((pg) => pg.id !== pageId);
        if (p.activePageId === pageId) {
          const next = p.pages[Math.min(idx, p.pages.length - 1)];
          p.activePageId = next.id;
        }
      });
      set({ selectedIds: [] });
    },

    renamePage: (pageId, name) => {
      mutate((p) => {
        const pg = p.pages.find((x) => x.id === pageId);
        if (pg) pg.name = name;
      });
    },

    movePage: (from, to) => {
      mutate((p) => {
        if (
          from < 0 ||
          to < 0 ||
          from >= p.pages.length ||
          to >= p.pages.length ||
          from === to
        )
          return;
        const [item] = p.pages.splice(from, 1);
        p.pages.splice(to, 0, item);
      });
    },

    setActivePage: (pageId) => {
      mutate(
        (p) => {
          if (p.pages.some((x) => x.id === pageId)) p.activePageId = pageId;
        },
        { history: false },
      );
      set({
        selectedIds: [],
        editingTextId: null,
        pendingSnapshot: null,
      });
    },

    updatePage: (pageId, fn) => {
      mutate((p) => {
        const pg = p.pages.find((x) => x.id === pageId);
        if (pg) fn(pg);
      });
    },

    setPageBackground: (bg, pageId) => {
      mutate((p) => {
        const pg = p.pages.find(
          (x) => x.id === (pageId ?? p.activePageId),
        );
        if (pg) pg.background = JSON.parse(JSON.stringify(bg));
      });
    },

    setPageSize: (width, height, pageId) => {
      mutate((p) => {
        const pg = p.pages.find(
          (x) => x.id === (pageId ?? p.activePageId),
        );
        if (pg) {
          pg.width = Math.max(16, Math.round(width));
          pg.height = Math.max(16, Math.round(height));
        }
      });
    },

    setAllPageSizes: (width, height) => {
      mutate((p) => {
        const w = Math.max(16, Math.round(width));
        const h = Math.max(16, Math.round(height));
        p.pages.forEach((pg) => {
          pg.width = w;
          pg.height = h;
        });
      });
    },

    addElement: (el, select = true) => {
      mutate((p) => {
        activePage(p).elements.push(el);
      });
      if (select) set({ selectedIds: [el.id] });
    },

    addElementsWithAssets: (elements, assets, select = true) => {
      if (!elements.length) return;
      mutate((p) => {
        Object.assign(p.assets, assets);
        activePage(p).elements.push(...elements);
      });
      if (select) set({ selectedIds: elements.map((e) => e.id) });
    },

    insertComponent: (component) => {
      const s = get();
      const page = activePage(s.project);
      const clones = component.elements.map((e) => cloneElement(e));
      if (!clones.length) return;
      const minX = Math.min(...clones.map((e) => e.x));
      const minY = Math.min(...clones.map((e) => e.y));
      const maxX = Math.max(...clones.map((e) => e.x + e.width));
      const maxY = Math.max(...clones.map((e) => e.y + e.height));
      const dx = (page.width - (maxX - minX)) / 2 - minX;
      const dy = (page.height - (maxY - minY)) / 2 - minY;
      clones.forEach((e) => {
        e.x += dx;
        e.y += dy;
      });
      mutate((p) => {
        Object.assign(p.assets, component.assets);
        activePage(p).elements.push(...clones);
      });
      set({ selectedIds: clones.map((e) => e.id) });
    },

    appendTemplate: (template) => {
      const s = get();
      const pages = template.pages.map((pg) => clonePageWithNewIds(pg));
      if (!pages.length) return;
      mutate((p) => {
        Object.assign(p.assets, template.assets);
        p.pages.push(...pages);
        p.activePageId = pages[0].id;
        p.mode = "multi";
      });
      set({ selectedIds: [], editingTextId: null });
    },

    projectFromTemplate: (template) => {
      const pages = template.pages.map((pg) => clonePageWithNewIds(pg));
      if (!pages.length) return;
      const now = new Date().toISOString();
      const project: Project = {
        format: "wikistudio",
        formatVersion: 1,
        id: uid("proj"),
        name: template.name,
        mode: pages.length > 1 ? "multi" : "single",
        activePageId: pages[0].id,
        pages,
        assets: { ...template.assets },
        createdAt: now,
        updatedAt: now,
      };
      set({
        project,
        filePath: null,
        dirty: true,
        selectedIds: [],
        past: [],
        future: [],
        pendingSnapshot: null,
        editingTextId: null,
      });
    },

    setBackgroundImage: (asset) => {
      mutate((p) => {
        p.assets[asset.id] = asset;
        const pg = activePage(p);
        pg.background = {
          type: "image",
          assetId: asset.id,
          fit: "cover",
          scale: 1,
          x: 0,
          y: 0,
          opacity: 1,
        };
      });
    },

    replaceBackgroundImage: (asset) => {
      mutate((p) => {
        p.assets[asset.id] = asset;
        const pg = activePage(p);
        if (pg.background.type === "image") {
          pg.background.assetId = asset.id;
        } else {
          pg.background = {
            type: "image",
            assetId: asset.id,
            fit: "cover",
            scale: 1,
            x: 0,
            y: 0,
            opacity: 1,
          };
        }
      });
    },

    updateElement: (id, fn, pageId) => {
      mutate((p) => {
        const pg = p.pages.find(
          (x) => x.id === (pageId ?? p.activePageId),
        );
        if (!pg) return;
        const el = pg.elements.find((e) => e.id === id);
        if (el) fn(el);
      });
    },

    updateElements: (ids, fn) => {
      if (!ids.length) return;
      mutate((p) => {
        activePage(p).elements.forEach((el) => {
          if (ids.includes(el.id)) fn(el);
        });
      });
    },

    liveUpdateElement: (id, fn) => {
      const s = get();
      const next = snapshotProject(s.project);
      const el = activePage(next).elements.find((e) => e.id === id);
      if (!el) return;
      fn(el);
      next.updatedAt = new Date().toISOString();
      set({
        project: next,
        pendingSnapshot: s.pendingSnapshot ?? s.project,
        dirty: true,
      });
    },

    updateSelected: (fn) => {
      const ids = get().selectedIds;
      if (!ids.length) return;
      mutate((p) => {
        const pg = activePage(p);
        pg.elements.forEach((el) => {
          if (ids.includes(el.id)) fn(el);
        });
      });
    },

    deleteSelected: () => {
      const ids = get().selectedIds;
      if (!ids.length) return;
      mutate((p) => {
        const pg = activePage(p);
        pg.elements = pg.elements.filter(
          (el) => !ids.includes(el.id) || el.locked,
        );
      });
      set({ selectedIds: [] });
    },

    duplicateSelected: () => {
      const s = get();
      const ids = s.selectedIds;
      if (!ids.length) return;
      const page = activePage(s.project);
      const copies: Element[] = [];
      page.elements.forEach((el) => {
        if (ids.includes(el.id)) {
          const c = cloneElement(el);
          c.x += 24;
          c.y += 24;
          copies.push(c);
        }
      });
      if (!copies.length) return;
      mutate((p) => {
        activePage(p).elements.push(...copies);
      });
      set({ selectedIds: copies.map((c) => c.id) });
    },

    setSelected: (ids) => {
      if (get().editingTextId && !ids.includes(get().editingTextId!)) {
        get().commitPreview();
        set({ editingTextId: null });
      }
      const s = get();
      const page = activePage(s.project);
      const valid = ids.filter((id) =>
        page.elements.some((e) => e.id === id),
      );
      set({ selectedIds: valid });
    },

    selectAll: () => {
      const page = activePage(get().project);
      set({
        selectedIds: page.elements
          .filter((e) => !e.locked && !e.hidden)
          .map((e) => e.id),
      });
    },

    bringToFront: () => {
      const ids = get().selectedIds;
      if (!ids.length) return;
      mutate((p) => {
        const pg = activePage(p);
        const picked = pg.elements.filter((e) => ids.includes(e.id));
        pg.elements = [
          ...pg.elements.filter((e) => !ids.includes(e.id)),
          ...picked,
        ];
      });
    },

    sendToBack: () => {
      const ids = get().selectedIds;
      if (!ids.length) return;
      mutate((p) => {
        const pg = activePage(p);
        const picked = pg.elements.filter((e) => ids.includes(e.id));
        pg.elements = [
          ...picked,
          ...pg.elements.filter((e) => !ids.includes(e.id)),
        ];
      });
    },

    bringForward: () => {
      const ids = get().selectedIds;
      if (!ids.length) return;
      mutate((p) => {
        const pg = activePage(p);
        for (let i = pg.elements.length - 2; i >= 0; i--) {
          if (
            ids.includes(pg.elements[i].id) &&
            !ids.includes(pg.elements[i + 1].id)
          ) {
            [pg.elements[i], pg.elements[i + 1]] = [
              pg.elements[i + 1],
              pg.elements[i],
            ];
          }
        }
      });
    },

    sendBackward: () => {
      const ids = get().selectedIds;
      if (!ids.length) return;
      mutate((p) => {
        const pg = activePage(p);
        for (let i = 1; i < pg.elements.length; i++) {
          if (
            ids.includes(pg.elements[i].id) &&
            !ids.includes(pg.elements[i - 1].id)
          ) {
            [pg.elements[i], pg.elements[i - 1]] = [
              pg.elements[i - 1],
              pg.elements[i],
            ];
          }
        }
      });
    },

    addAsset: (asset) => {
      mutate((p) => {
        p.assets[asset.id] = asset;
      });
    },

    replaceElementAsset: (elementId, asset) => {
      mutate((p) => {
        p.assets[asset.id] = asset;
        const pg = activePage(p);
        const el = pg.elements.find((e) => e.id === elementId);
        if (el && el.type === "image") {
          el.assetId = asset.id;
          el.name = asset.name;
          el.crop = { x: 0, y: 0, width: 1, height: 1 };
        }
      });
    },

    copyStyle: () => {
      const s = get();
      const el = activePage(s.project).elements.find(
        (e) => e.id === s.selectedIds[0],
      );
      if (!el) return;
      let clip: ElementStyleClipboard;
      if (el.type === "text") {
        clip = {
          type: "text",
          paragraphs: el.paragraphs.map(paragraphStyleWithoutRuns),
          role: el.role,
          fill: el.fill,
          fillOpacity: el.fillOpacity,
          cornerRadius: { ...el.cornerRadius },
          borderColor: el.borderColor,
          borderWidth: el.borderWidth,
          borderOpacity: el.borderOpacity,
          paddingTop: el.paddingTop,
          paddingRight: el.paddingRight,
          paddingBottom: el.paddingBottom,
          paddingLeft: el.paddingLeft,
          verticalAlign: el.verticalAlign,
          shadow: { ...el.shadow },
          backdropBlur: el.backdropBlur,
        };
      } else if (el.type === "image") {
        clip = {
          type: "image",
          fit: el.fit,
          brightness: el.brightness,
          contrast: el.contrast,
          saturation: el.saturation,
          blur: el.blur,
          cornerRadius: { ...el.cornerRadius },
          borderColor: el.borderColor,
          borderWidth: el.borderWidth,
          borderOpacity: el.borderOpacity,
          fill: el.fill,
          fillOpacity: el.fillOpacity,
          paddingTop: el.paddingTop,
          paddingRight: el.paddingRight,
          paddingBottom: el.paddingBottom,
          paddingLeft: el.paddingLeft,
          shadow: { ...el.shadow },
        };
      } else {
        clip = {
          type: "shape",
          fill: el.fill,
          fillOpacity: el.fillOpacity,
          cornerRadius: { ...el.cornerRadius },
          borderColor: el.borderColor,
          borderWidth: el.borderWidth,
          borderOpacity: el.borderOpacity,
          shadow: { ...el.shadow },
        };
      }
      set({ styleClipboard: clip });
    },

    pasteStyle: () => {
      const s = get();
      const clip = s.styleClipboard;
      if (!clip) return;
      const target = activePage(s.project).elements.find(
        (e) => e.id === s.selectedIds[0],
      );
      if (!target) return;
      mutate((p) => {
        const pg = activePage(p);
        const el = pg.elements.find((e) => e.id === target.id);
        if (!el) return;
        const common = {
          cornerRadius: { ...clip.cornerRadius },
          borderColor: clip.borderColor,
          borderWidth: clip.borderWidth,
          borderOpacity: clip.borderOpacity,
          shadow: { ...clip.shadow },
        };
        if (clip.type === "text") {
          if (el.type === "text") {
            Object.assign(el, {
              ...common,
              fill: clip.fill,
              fillOpacity: clip.fillOpacity,
              paddingTop: clip.paddingTop,
              paddingRight: clip.paddingRight,
              paddingBottom: clip.paddingBottom,
              paddingLeft: clip.paddingLeft,
              verticalAlign: clip.verticalAlign,
              backdropBlur: clip.backdropBlur,
              role: clip.role,
            });
            el.paragraphs = el.paragraphs.map((pp, i) => {
              const source =
                clip.paragraphs[Math.min(i, clip.paragraphs.length - 1)];
              const next: TextParagraph = {
                ...pp,
                ...source,
                id: pp.id,
                text: pp.text,
                runs: pp.runs,
              };
              // 复制样式作用于目标全部文字，但不覆盖目标文本和字符范围结构
              applyStyleToAllRuns(next, {
                fontFamily: source.fontFamily,
                fontSize: source.fontSize,
                fontWeight: source.fontWeight,
                italic: source.italic === true,
                underline: source.underline === true,
                color: source.color,
                opacity: source.opacity,
              });
              return next;
            });
          } else {
            Object.assign(el, common);
            if (el.type === "shape") {
              el.fill = clip.fill;
              el.fillOpacity = clip.fillOpacity;
            }
          }
        } else if (clip.type === "image") {
          if (el.type === "image") {
            Object.assign(el, {
              ...common,
              fit: clip.fit,
              brightness: clip.brightness,
              contrast: clip.contrast,
              saturation: clip.saturation,
              blur: clip.blur,
              fill: clip.fill,
              fillOpacity: clip.fillOpacity,
              paddingTop: clip.paddingTop,
              paddingRight: clip.paddingRight,
              paddingBottom: clip.paddingBottom,
              paddingLeft: clip.paddingLeft,
            });
          } else {
            Object.assign(el, common);
          }
        } else {
          if (el.type === "text" || el.type === "shape") {
            Object.assign(el, common, {
              fill: clip.fill,
              fillOpacity: clip.fillOpacity,
            });
          } else {
            Object.assign(el, common);
          }
        }
      });
    },

    copySelection: () => {
      const s = get();
      const page = activePage(s.project);
      const elements = page.elements.filter((e) =>
        s.selectedIds.includes(e.id),
      );
      if (!elements.length) return;
      const assets: Record<string, Asset> = {};
      elements.forEach((el) => {
        if (el.type === "image" && s.project.assets[el.assetId]) {
          assets[el.assetId] = s.project.assets[el.assetId];
        }
      });
      set({
        elementClipboard: {
          elements: JSON.parse(JSON.stringify(elements)),
          assets,
        },
      });
    },

    pasteSelection: (pageId) => {
      const s = get();
      const clip = s.elementClipboard;
      if (!clip) return;
      const copied = clip.elements.map((el) => {
        const c = cloneElement(el);
        c.x += 24;
        c.y += 24;
        return c;
      });
      mutate((p) => {
        Object.assign(p.assets, clip.assets);
        const pg = p.pages.find((x) => x.id === (pageId ?? p.activePageId));
        if (!pg) return;
        pg.elements.push(...copied);
      });
      set({ selectedIds: copied.map((c) => c.id) });
    },

    moveSelectedToPage: (targetPageId) => {
      const s = get();
      const ids = s.selectedIds;
      if (!ids.length) return;
      const current = activePage(s.project);
      if (current.id === targetPageId) return;
      const moving = current.elements.filter((e) => ids.includes(e.id));
      if (!moving.length) return;
      mutate((p) => {
        const src = activePage(p);
        const dst = p.pages.find((pg) => pg.id === targetPageId);
        if (!dst) return;
        src.elements = src.elements.filter((e) => !ids.includes(e.id));
        dst.elements.push(...moving);
        p.activePageId = targetPageId;
      });
      set({ selectedIds: moving.map((e) => e.id) });
    },

    alignSelection: (align) => {
      const s = get();
      const ids = s.selectedIds;
      if (!ids.length) return;
      mutate((p) => {
        const pg = activePage(p);
        const els = pg.elements.filter((e) => ids.includes(e.id));
        els.forEach((el) => {
          switch (align) {
            case "left":
              el.x = 0;
              break;
            case "right":
              el.x = pg.width - el.width;
              break;
            case "hcenter":
              el.x = (pg.width - el.width) / 2;
              break;
            case "top":
              el.y = 0;
              break;
            case "bottom":
              el.y = pg.height - el.height;
              break;
            case "vcenter":
              el.y = (pg.height - el.height) / 2;
              break;
          }
        });
      });
    },

    distributeSelection: (axis) => {
      const s = get();
      const ids = s.selectedIds;
      if (ids.length < 2) return;
      mutate((p) => {
        const pg = activePage(p);
        const els = pg.elements
          .filter((e) => ids.includes(e.id))
          .sort((a, b) => (axis === "h" ? a.x - b.x : a.y - b.y));
        if (els.length < 2) return;
        const start = axis === "h" ? els[0].x + els[0].width / 2 : els[0].y + els[0].height / 2;
        const end =
          axis === "h"
            ? els[els.length - 1].x + els[els.length - 1].width / 2
            : els[els.length - 1].y + els[els.length - 1].height / 2;
        const step = (end - start) / (els.length - 1);
        els.forEach((el, i) => {
          const center = start + step * i;
          if (axis === "h") el.x = center - el.width / 2;
          else el.y = center - el.height / 2;
        });
      });
    },

    matchSelectionSize: (axis) => {
      const s = get();
      const ids = s.selectedIds;
      if (ids.length < 2) return;
      const first = activePage(s.project).elements.find(
        (e) => e.id === ids[0],
      );
      if (!first) return;
      mutate((p) => {
        activePage(p).elements.forEach((el) => {
          if (ids.includes(el.id) && !el.locked) {
            if (axis === "w") el.width = first.width;
            else el.height = first.height;
          }
        });
      });
    },

    startEyedropper: (target) => {
      set({ tool: "eyedropper", pickTarget: target });
    },

    cancelEyedropper: () => {
      set({ tool: "select", pickTarget: null });
    },

    applyPickedColor: (color) => {
      const s = get();
      const target = s.pickTarget;
      let applied = false;
      if (target && "elementId" in target) {
        if (activePage(s.project).elements.some((e) => e.id === target.elementId)) {
          mutate((p) => {
            const pg = activePage(p);
            const el = pg.elements.find((e) => e.id === target.elementId);
            if (!el) return;
            if (el.type === "text") {
              if (target.field === "textColor") {
                el.paragraphs.forEach((para) => {
                  para.color = color;
                  applyStyleToAllRuns(para, { color });
                });
              } else if (target.field === "fill") {
                el.fill = color;
              } else if (target.field === "borderColor") {
                el.borderColor = color;
              }
            } else if (el.type === "shape") {
              if (target.field === "fill") el.fill = color;
              else if (target.field === "borderColor") el.borderColor = color;
            } else if (el.type === "image") {
              if (target.field === "borderColor") el.borderColor = color;
              else if (target.field === "fill") el.fill = color;
            }
          });
          applied = true;
        }
      } else if (target && "pageId" in target) {
        const pg = s.project.pages.find((x) => x.id === target.pageId);
        if (pg) {
          mutate((p) => {
            const page = p.pages.find((x) => x.id === target.pageId);
            if (!page) return;
            if (page.background.type === "color") {
              page.background.color = color;
            } else {
              page.background = { type: "color", color, opacity: 1 };
            }
          });
          applied = true;
        }
      }
      set({ tool: "select", pickTarget: null, lastPickedColor: color });
      if (!applied) {
        try {
          void navigator.clipboard?.writeText(color);
        } catch {
          /* 剪贴板不可用时忽略 */
        }
      }
    },

    beginPreview: () => {
      const s = get();
      if (!s.pendingSnapshot) {
        set({ pendingSnapshot: snapshotProject(s.project) });
      }
    },

    applyPreview: (fn) => {
      const s = get();
      const next = snapshotProject(s.project);
      fn(next);
      next.updatedAt = new Date().toISOString();
      set({
        project: next,
        pendingSnapshot: s.pendingSnapshot ?? s.project,
        dirty: true,
      });
    },

    commitPreview: () => {
      const s = get();
      if (!s.pendingSnapshot) return;
      set({
        past: [...s.past, s.pendingSnapshot].slice(-HISTORY_LIMIT),
        future: [],
        pendingSnapshot: null,
      });
    },

    cancelPreview: () => {
      const s = get();
      if (!s.pendingSnapshot) return;
      set({
        project: s.pendingSnapshot,
        pendingSnapshot: null,
      });
    },

    undo: () => {
      const s = get();
      const prev = s.past[s.past.length - 1];
      if (!prev) return;
      set({
        project: prev,
        past: s.past.slice(0, -1),
        future: [s.pendingSnapshot ?? s.project, ...s.future].slice(0, HISTORY_LIMIT),
        pendingSnapshot: null,
        dirty: true,
        selectedIds: [],
        editingTextId: null,
      });
    },

    redo: () => {
      const s = get();
      const next = s.future[0];
      if (!next) return;
      set({
        project: next,
        past: [...s.past, s.pendingSnapshot ?? s.project].slice(-HISTORY_LIMIT),
        future: s.future.slice(1),
        pendingSnapshot: null,
        dirty: true,
        selectedIds: [],
        editingTextId: null,
      });
    },

    setZoom: (zoom) => set({ zoom: Math.min(4, Math.max(0.05, zoom)) }),
    fitToWindow: () => {
      const s = get();
      const pg = activePage(s.project);
      const vw = s.viewportW;
      const vh = s.viewportH;
      if (vw < 10 || vh < 10) return;
      const z = Math.max(
        0.05,
        Math.min((vw - 80) / pg.width, (vh - 80) / pg.height, 1),
      );
      set({
        zoom: z,
        pan: {
          x: (vw - pg.width * z) / 2,
          y: (vh - pg.height * z) / 2,
        },
      });
    },
    zoomTo100: () => {
      const s = get();
      const pg = activePage(s.project);
      set({
        zoom: 1,
        pan: {
          x: (s.viewportW - pg.width) / 2,
          y: (s.viewportH - pg.height) / 2,
        },
      });
    },
    zoomAt: (nextZoom, pointer) => {
      const s = get();
      const zoom = Math.min(4, Math.max(0.05, nextZoom));
      const factor = zoom / s.zoom;
      set({
        zoom,
        pan: {
          x: pointer.x - (pointer.x - s.pan.x) * factor,
          y: pointer.y - (pointer.y - s.pan.y) * factor,
        },
      });
    },
    setPan: (pan) => set({ pan }),
    setShowGrid: (v) => set({ showGrid: v }),
    setGridSize: (v) => set({ gridSize: Math.max(2, Math.round(v)) }),
    setSnapEnabled: (v) => set({ snapEnabled: v }),
    setEditingTextId: (id) => set({ editingTextId: id }),
    setViewport: (w, h) => set({ viewportW: w, viewportH: h }),
  };
});

export function useActivePage(): Page {
  return useEditor((s) => activePage(s.project));
}

export function useSelectedElement(): Element | undefined {
  return useEditor((s) => {
    const page = activePage(s.project);
    return page.elements.find((e) => e.id === s.selectedIds[0]);
  });
}

export function getActivePage(project: Project): Page {
  return activePage(project);
}

export function paragraphsOf(el: Element): TextParagraph[] {
  return el.type === "text" ? el.paragraphs : [];
}

export function selectedTextElements(): TextElement[] {
  return [];
}

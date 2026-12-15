import { useCallback, useEffect, useState } from "react";
import TitleBar from "./components/TitleBar";
import TopToolbar from "./components/TopToolbar";
import LeftPanel from "./components/LeftPanel";
import Workspace from "./components/Workspace";
import RightPanel from "./components/RightPanel";
import StatusBar from "./components/StatusBar";
import SettingsDialog, {
  type SettingsTab,
} from "./components/SettingsDialog";
import { useEditor } from "./store/editor";
import { useLibrary } from "./store/library";
import {
  applyThemeToDocument,
  useSettings,
} from "./store/settings";
import { useToast, toast } from "./store/toast";
import {
  isTauri,
  pickTextFile,
  savePngBatch,
  savePngToFile,
  sanitizeFileName,
  writeTextToFile,
} from "./lib/files";
import { renderPageToDataUrl } from "./lib/exportImage";
import { Project } from "./types";
import {
  SHORTCUT_DEFS,
  normalizeShortcutEvent,
} from "./lib/shortcuts";
import { ensurePageDefaults } from "./lib/defaults";

const AUTOSAVE_KEY = "wikistudio.autosave.v1";

function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable
  );
}

function isValidProject(raw: unknown): raw is Project {
  const p = raw as Partial<Project> | null;
  return !!(
    p &&
    p.format === "wikistudio" &&
    Array.isArray(p.pages) &&
    p.pages.length > 0 &&
    p.pages.every(
      (pg) =>
        pg &&
        typeof pg.id === "string" &&
        typeof pg.width === "number" &&
        typeof pg.height === "number" &&
        Array.isArray(pg.elements),
    ) &&
    p.assets &&
    typeof p.assets === "object"
  );
}

function normalizeProject(raw: unknown, name: string): Project {
  const p = raw as Project;
  if (!p.id) p.id = `proj_${Date.now()}`;
  if (!p.name) p.name = name.replace(/\.wikistudio$/i, "");
  if (!p.mode) p.mode = p.pages.length > 1 ? "multi" : "single";
  if (!p.pages.some((pg) => pg.id === p.activePageId)) {
    p.activePageId = p.pages[0].id;
  }
  p.pages.forEach((pg) => {
    if (!pg.background) {
      pg.background = { type: "color", color: "#FFFFFF", opacity: 1 };
    }
    ensurePageDefaults(pg);
    pg.elements.forEach((el) => {
      if (el.locked === undefined) el.locked = false;
      if (el.hidden === undefined) el.hidden = false;
      if (el.opacity === undefined) el.opacity = 1;
      if (el.rotation === undefined) el.rotation = 0;
      if (el.type === "text" && (!el.paragraphs || !el.paragraphs.length)) {
        el.paragraphs = [
          {
            id: `p_${Math.random().toString(36).slice(2)}`,
            text: "",
            fontFamily: "Microsoft YaHei",
            fontSize: 18,
            fontWeight: 400,
            color: "#2F3E4E",
            opacity: 1,
            align: "left",
            lineHeight: 1.5,
            spaceAfter: 6,
          },
        ];
      }
    });
  });
  return p;
}

export default function App() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("appearance");
  const [busy, setBusy] = useState<string | null>(null);
  const settings = useSettings();
  const toasts = useToast((s) => s.toasts);
  const removeToast = useToast((s) => s.remove);

  /* 主题应用 */
  useEffect(() => {
    applyThemeToDocument(settings);
    if (settings.themeMode !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyThemeToDocument(useSettings.getState());
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [settings.themeMode, settings.customEnabled, settings.custom]);

  /* 初始化：加载素材库、恢复自动保存 */
  useEffect(() => {
    useLibrary.getState().loadLibrary();
    try {
      const raw = localStorage.getItem(AUTOSAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        const saved = parsed as {
          project?: unknown;
          filePath?: string | null;
          dirty?: boolean;
        };
        if (saved && typeof saved === "object" && "project" in saved) {
          if (isValidProject(saved.project)) {
            const project = normalizeProject(saved.project, "未命名项目");
            useEditor
              .getState()
              .replaceProject(project, saved.filePath ?? null);
            if (saved.dirty) {
              useEditor.setState({ dirty: true });
            }
          }
        } else if (isValidProject(parsed)) {
          const project = normalizeProject(parsed, "未命名项目");
          useEditor.getState().replaceProject(project);
        }
      }
    } catch {
      /* 忽略损坏的自动保存 */
    }
  }, []);

  /* 自动保存到本地 */
  useEffect(() => {
    let timer: number | undefined;
    const unsub = useEditor.subscribe((state, prev) => {
      if (
        state.project === prev.project &&
        state.filePath === prev.filePath &&
        state.dirty === prev.dirty
      ) {
        return;
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        try {
          const latest = useEditor.getState();
          localStorage.setItem(
            AUTOSAVE_KEY,
            JSON.stringify({
              project: latest.project,
              filePath: latest.filePath,
              dirty: latest.dirty,
            }),
          );
        } catch {
          /* 超出本地存储容量时忽略 */
        }
      }, 700);
    });
    return () => {
      unsub();
      window.clearTimeout(timer);
    };
  }, []);

  /* 关闭窗口时提示未保存 */
  useEffect(() => {
    if (!isTauri) {
      const beforeUnload = (e: BeforeUnloadEvent) => {
        if (useEditor.getState().dirty) {
          e.preventDefault();
          e.returnValue = "";
        }
      };
      window.addEventListener("beforeunload", beforeUnload);
      return () => window.removeEventListener("beforeunload", beforeUnload);
    }
    let unlisten: (() => void) | undefined;
    let disposed = false;
    import("@tauri-apps/api/window")
      .then(async ({ getCurrentWindow }) => {
        const win = getCurrentWindow();
        const un = await win.onCloseRequested((event) => {
          if (useEditor.getState().dirty) {
            const ok = window.confirm(
              "当前工程有未保存的修改，仍然关闭吗？",
            );
            if (!ok) event.preventDefault();
          }
        });
        if (disposed) un();
        else unlisten = un;
      })
      .catch((err) => console.warn("窗口关闭监听失败", err));
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  const loadProjectFromText = useCallback(
    (
      content: string,
      name: string,
      path?: string,
      confirmDirty = true,
    ) => {
      try {
        const raw = JSON.parse(content) as unknown;
        if (!isValidProject(raw)) {
          toast("文件格式不正确，不是有效的 .wikistudio 工程", "error");
          return false;
        }
        if (
          confirmDirty &&
          useEditor.getState().dirty &&
          !window.confirm("当前工程有未保存的修改，打开其他工程会丢弃修改，继续？")
        ) {
          return false;
        }
        const project = normalizeProject(raw, name);
        useEditor.getState().replaceProject(project, path ?? null);
        toast(`已打开工程「${project.name}」`, "success");
        return true;
      } catch (err) {
        toast(`工程打开失败：${(err as Error).message}`, "error");
        return false;
      }
    },
    [],
  );

  const openProject = useCallback(async () => {
    try {
      const picked = await pickTextFile([
        { name: "Wiki Studio 工程", extensions: ["wikistudio"] },
      ]);
      if (!picked) return;
      loadProjectFromText(picked.content, picked.name, picked.path);
    } catch (err) {
      toast(`打开失败：${(err as Error).message}`, "error");
    }
  }, [loadProjectFromText]);

  /* Tauri：启动参数与文件关联 */
  useEffect(() => {
    if (!isTauri) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    (async () => {
      try {
        const { invoke } = await import("@tauri-apps/api/core");
        try {
          const startup = await invoke<string | null>("get_startup_file");
          if (startup && !disposed) {
            const content = await invoke<string>("read_text_file", {
              path: startup,
            });
            loadProjectFromText(
              content,
              startup.split(/[\\/]/).pop() ?? startup,
              startup,
              false,
            );
          }
        } catch (err) {
          toast(`打开启动文件失败：${(err as Error).message}`, "error");
        }
        const { listen } = await import("@tauri-apps/api/event");
        const un = await listen<string>("open-project-file", async (event) => {
          try {
            const { invoke: inv } = await import("@tauri-apps/api/core");
            const content = await inv<string>("read_text_file", {
              path: event.payload,
            });
            loadProjectFromText(
              content,
              event.payload.split(/[\\/]/).pop() ?? event.payload,
              event.payload,
            );
          } catch (err) {
            toast(`打开失败：${(err as Error).message}`, "error");
          }
        });
        if (disposed) un();
        else unlisten = un;
      } catch (err) {
        console.warn("初始化文件关联失败", err);
      }
    })();
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [loadProjectFromText]);

  const saveProject = useCallback(async (saveAs: boolean) => {
    const s = useEditor.getState();
    const content = JSON.stringify(
      { ...s.project, updatedAt: new Date().toISOString() },
      null,
      2,
    );
    try {
      if (isTauri && s.filePath && !saveAs) {
        const { invoke } = await import("@tauri-apps/api/core");
        await invoke("write_text_file", { path: s.filePath, contents: content });
        s.markSaved();
        toast("工程已保存", "success");
        return;
      }
      const path = await writeTextToFile(
        `${sanitizeFileName(s.project.name)}.wikistudio`,
        content,
        [{ name: "Wiki Studio 工程", extensions: ["wikistudio"] }],
      );
      if (path) {
        s.markSaved(isTauri ? path : null);
        toast(
          isTauri ? `已保存：${path}` : "工程文件已下载",
          "success",
        );
      }
    } catch (err) {
      toast(`保存失败：${(err as Error).message}`, "error");
    }
  }, []);

  const handleNew = useCallback((mode: "single" | "multi") => {
    if (
      useEditor.getState().dirty &&
      !window.confirm("当前工程有未保存的修改，新建工程会丢弃这些修改，继续？")
    ) {
      return;
    }
    useEditor.getState().newProject(mode);
    toast(mode === "single" ? "已新建单画布工程" : "已新建多画布工程");
  }, []);

  const exportCurrent = useCallback(async () => {
    setBusy("正在导出当前页面…");
    try {
      const s = useEditor.getState();
      s.commitPreview();
      const project = useEditor.getState().project;
      const page =
        project.pages.find((p) => p.id === project.activePageId) ??
        project.pages[0];
      const dataUrl = await renderPageToDataUrl(page, project.assets, 1);
      const path = await savePngToFile(
        `${sanitizeFileName(page.name)}.png`,
        dataUrl,
      );
      if (path) toast(isTauri ? `已导出：${path}` : "PNG 已导出", "success");
    } catch (err) {
      toast(`导出失败：${(err as Error).message}`, "error");
    } finally {
      setBusy(null);
    }
  }, []);

  const exportAll = useCallback(async () => {
    const s = useEditor.getState();
    s.commitPreview();
    const project = useEditor.getState().project;
    if (project.pages.length === 1) {
      await exportCurrent();
      return;
    }
    const files: { name: string; dataUrl: string }[] = [];
    try {
      for (let i = 0; i < project.pages.length; i++) {
        setBusy(`正在导出 ${i + 1} / ${project.pages.length} 页…`);
        const page = project.pages[i];
        const dataUrl = await renderPageToDataUrl(page, project.assets, 1);
        files.push({ name: page.name, dataUrl });
      }
      const dirName = sanitizeFileName(project.name);
      const count = await savePngBatch(files, dirName);
      if (count > 0) toast(`已导出 ${count} 页 PNG`, "success");
    } catch (err) {
      toast(`导出失败：${(err as Error).message}`, "error");
    } finally {
      setBusy(null);
    }
  }, [exportCurrent]);

  /* 全局快捷键 */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector(".modal-overlay")) return;
      const s = useEditor.getState();
      if (e.key === "Escape") {
        if (s.tool === "eyedropper") {
          s.cancelEyedropper();
        } else if (s.editingTextId) {
          s.commitPreview();
          s.setEditingTextId(null);
        } else if (s.selectedIds.length) {
          s.setSelected([]);
        }
        return;
      }
      if (isTypingTarget(e.target)) return;
      const combo = normalizeShortcutEvent(e);
      const shortcuts = useSettings.getState().shortcuts;
      const matched = combo
        ? SHORTCUT_DEFS.find((def) => shortcuts[def.id] === combo)
        : undefined;
      if (matched) {
        e.preventDefault();
        switch (matched.id) {
          case "undo":
            s.undo();
            break;
          case "redo":
            s.redo();
            break;
          case "save":
            void saveProject(false);
            break;
          case "saveAs":
            void saveProject(true);
            break;
          case "open":
            void openProject();
            break;
          case "exportCurrent":
            void exportCurrent();
            break;
          case "duplicate":
            if (s.selectedIds.length) s.duplicateSelected();
            break;
          case "copy":
            if (s.selectedIds.length) s.copySelection();
            break;
          case "cut":
            if (s.selectedIds.length) {
              s.copySelection();
              s.deleteSelected();
            }
            break;
          case "paste":
            s.pasteSelection();
            break;
          case "copyStyle":
            if (s.selectedIds.length) {
              s.copyStyle();
              toast("已复制元素样式");
            }
            break;
          case "pasteStyle":
            if (s.styleClipboard) s.pasteStyle();
            break;
          case "selectAll":
            s.selectAll();
            break;
          case "delete":
            if (s.selectedIds.length) s.deleteSelected();
            break;
          case "fitWindow":
            s.fitToWindow();
            break;
          case "zoom100":
            s.zoomTo100();
            break;
          case "zoomIn":
            s.zoomAt(s.zoom * 1.2, {
              x: s.viewportW / 2,
              y: s.viewportH / 2,
            });
            break;
          case "zoomOut":
            s.zoomAt(s.zoom / 1.2, {
              x: s.viewportW / 2,
              y: s.viewportH / 2,
            });
            break;
        }
        return;
      }
      // Ctrl+Shift+Z 作为重做的固定别名，兼容常见习惯
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "z"
      ) {
        e.preventDefault();
        s.redo();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (s.selectedIds.length) {
          e.preventDefault();
          s.deleteSelected();
        }
        return;
      }
      if (
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight" ||
        e.key === "ArrowUp" ||
        e.key === "ArrowDown"
      ) {
        if (!s.selectedIds.length) return;
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx =
          e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy =
          e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        s.updateElements(s.selectedIds, (el) => {
          if (!el.locked) {
            el.x += dx;
            el.y += dy;
          }
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [saveProject, openProject, exportCurrent]);

  /* 阻止文件拖入时浏览器直接打开文件 */
  useEffect(() => {
    const onDragOver = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => e.preventDefault();
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  /* 禁用 WebView 默认右键菜单 */
  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    window.addEventListener("contextmenu", onContextMenu, true);
    document.addEventListener("contextmenu", onContextMenu, true);
    return () => {
      window.removeEventListener("contextmenu", onContextMenu, true);
      document.removeEventListener("contextmenu", onContextMenu, true);
    };
  }, []);

  return (
    <div className="app">
      <TitleBar />
      <TopToolbar
        onNewProject={handleNew}
        onOpen={() => void openProject()}
        onSave={() => void saveProject(false)}
        onSaveAs={() => void saveProject(true)}
        onExportCurrent={() => void exportCurrent()}
        onExportAll={() => void exportAll()}
        onOpenSettings={(tab) => {
          if (tab) setSettingsTab(tab);
          setSettingsOpen(true);
        }}
      />
      <div className="main-row">
        <LeftPanel />
        <Workspace />
        <RightPanel />
      </div>
      <StatusBar />
      {settingsOpen && (
        <SettingsDialog
          initialTab={settingsTab}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {busy && (
        <div className="busy-overlay">
          <div className="busy-card">{busy}</div>
        </div>
      )}
      <div className="toast-wrap">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast ${t.kind}`}
            onClick={() => removeToast(t.id)}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}

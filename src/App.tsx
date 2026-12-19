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
  saveZipToFile,
  sanitizeFileName,
  writeTextToFile,
} from "./lib/files";
import { renderPageToDataUrl } from "./lib/exportImage";
import {
  SHORTCUT_DEFS,
  normalizeShortcutEvent,
} from "./lib/shortcuts";
import { isValidProject, normalizeProject } from "./lib/project";
import { createZip, dataUrlToBytes } from "./lib/zip";
import Modal from "./components/Modal";
import { useCloud } from "./store/cloud";
import StartPage from "./components/StartPage";
import { useRecent, type RecentProject } from "./store/recent";
import type { TemplateItem } from "./types";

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

export default function App() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("appearance");
  const [busy, setBusy] = useState<string | null>(null);
  const [closePromptOpen, setClosePromptOpen] = useState(false);
  const [closePromptDontAsk, setClosePromptDontAsk] = useState(false);
  const [exportPromptOpen, setExportPromptOpen] = useState(false);
  const [exportPromptDontAsk, setExportPromptDontAsk] = useState(false);
  const [startPageOpen, setStartPageOpen] = useState(true);
  const [hasAutosave, setHasAutosave] = useState(false);
  const settings = useSettings();
  const toasts = useToast((s) => s.toasts);
  const removeToast = useToast((s) => s.remove);
  const pageCount = useEditor((s) => s.project.pages.length);

  const performClose = useCallback(
    async (
      action: "close" | "tray",
      skipDirtyConfirm = false,
    ) => {
      const s = useEditor.getState();
      if (action === "close" && s.dirty && !skipDirtyConfirm) {
        if (
          !window.confirm(
            "当前工程有未保存的修改，关闭应用会丢失这些修改，仍然关闭吗？",
          )
        ) {
          return;
        }
      }
      if (!isTauri) {
        if (action === "tray") {
          toast("浏览器预览无法最小化到系统托盘，请在桌面端使用此功能");
          return;
        }
        window.close();
        return;
      }
      try {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        const win = getCurrentWindow();
        if (action === "tray") await win.hide();
        else await win.destroy();
      } catch (err) {
        toast(`关闭窗口失败：${(err as Error).message}`, "error");
      }
    },
    [],
  );

  const requestClose = useCallback(() => {
    const pref = useSettings.getState();
    if (pref.closeConfirmEnabled) {
      setClosePromptDontAsk(false);
      setClosePromptOpen(true);
      return;
    }
    void performClose(pref.closeAction);
  }, [performClose]);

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
            setHasAutosave(true);
          }
        } else if (isValidProject(parsed)) {
          const project = normalizeProject(parsed, "未命名项目");
          useEditor.getState().replaceProject(project);
          setHasAutosave(true);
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

  /* 加载 WebDAV 数据源（IndexedDB 持久化） */
  useEffect(() => {
    void useCloud.getState().load();
  }, []);

  /* 关闭窗口：系统关闭、Alt+F4 和标题栏按钮统一走关闭行为设置 */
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
          event.preventDefault();
          requestClose();
        });
        if (disposed) un();
        else unlisten = un;
      })
      .catch((err) => console.warn("窗口关闭监听失败", err));
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [requestClose]);

  /* 浏览器预览 / 自动化流程也可以通过事件请求关闭 */
  useEffect(() => {
    const onRequest = () => requestClose();
    window.addEventListener("wikistudio:request-close", onRequest);
    return () =>
      window.removeEventListener("wikistudio:request-close", onRequest);
  }, [requestClose]);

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
        useRecent.getState().rememberProject(project, path ?? null);
        setHasAutosave(true);
        setStartPageOpen(false);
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
      // 正常情况下 filePath 就是当前保存位置；若工程实例被恢复 / 复制后丢失了路径，
      // 从最近工程记录中找回同一工程的已保存路径，避免“保存”误变成“另存为”。
      const recoveredPath =
        !s.filePath && !saveAs
          ? useRecent
              .getState()
              .items.find((item) => item.projectId === s.project.id)?.filePath ??
            null
          : null;
      const targetPath = s.filePath ?? recoveredPath;
      if (isTauri && targetPath && !saveAs) {
        const { invoke } = await import("@tauri-apps/api/core");
        await invoke("write_text_file", { path: targetPath, contents: content });
        s.markSaved(targetPath);
        useRecent
          .getState()
          .rememberProject(useEditor.getState().project, targetPath);
        setHasAutosave(true);
        toast("工程已保存", "success");
        return;
      }
      const path = await writeTextToFile(
        `${sanitizeFileName(s.project.name)}.wikistudio`,
        content,
        [{ name: "Wiki Studio 工程", extensions: ["wikistudio"] }],
      );
      if (path) {
        const savedPath = isTauri ? path : null;
        s.markSaved(savedPath);
        useRecent
          .getState()
          .rememberProject(useEditor.getState().project, savedPath);
        setHasAutosave(true);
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
    setStartPageOpen(false);
    setHasAutosave(false);
    toast(mode === "single" ? "已新建单画布工程" : "已新建多画布工程");
  }, []);

  const openStartTemplate = useCallback((template: TemplateItem) => {
    const s = useEditor.getState();
    if (
      s.dirty &&
      !window.confirm(
        "当前工程有未保存的修改，新建工程会替换当前内容，继续？",
      )
    ) {
      return;
    }
    s.projectFromTemplate(template);
    setStartPageOpen(false);
    setHasAutosave(true);
    toast(`已根据「${template.name}」创建工程`, "success");
  }, []);

  const openRecentProject = useCallback(
    async (entry: RecentProject) => {
      if (!isTauri) {
        toast("浏览器预览无法按路径读取最近工程，请使用“打开已有工程”", "error");
        return;
      }
      try {
        const { invoke } = await import("@tauri-apps/api/core");
        const content = await invoke<string>("read_text_file", {
          path: entry.filePath,
        });
        loadProjectFromText(content, entry.name, entry.filePath);
      } catch (err) {
        toast(`打开最近工程失败：${(err as Error).message}`, "error");
      }
    },
    [loadProjectFromText],
  );

  const returnToStart = useCallback(() => {
    const s = useEditor.getState();
    s.commitPreview();
    s.setEditingTextId(null);
    setStartPageOpen(true);
    setHasAutosave(true);
  }, []);

  const openSettings = useCallback((tab?: SettingsTab) => {
    if (tab) setSettingsTab(tab);
    setSettingsOpen(true);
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

  const runExportAll = useCallback(async (packZip: boolean) => {
    const s = useEditor.getState();
    s.commitPreview();
    const project = useEditor.getState().project;
    if (project.pages.length === 1) {
      await exportCurrent();
      return;
    }
    const files: { name: string; dataUrl: string }[] = [];
    try {
      const used = new Map<string, number>();
      for (let i = 0; i < project.pages.length; i++) {
        setBusy(`正在导出 ${i + 1} / ${project.pages.length} 页…`);
        const page = project.pages[i];
        const dataUrl = await renderPageToDataUrl(page, project.assets, 1);
        const base = sanitizeFileName(page.name);
        const seen = used.get(base) ?? 0;
        used.set(base, seen + 1);
        files.push({ name: seen === 0 ? base : `${base} (${seen + 1})`, dataUrl });
      }
      if (packZip) {
        const zip = createZip(
          files.map((file) => ({
            name: `${file.name}.png`,
            data: dataUrlToBytes(file.dataUrl),
          })),
        );
        const path = await saveZipToFile(
          `${sanitizeFileName(project.name)}.zip`,
          zip,
        );
        if (path) {
          toast(`已导出 ${files.length} 张 PNG（ZIP 压缩包）`, "success");
        }
        return;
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

  const exportAll = useCallback(async () => {
    const s = useEditor.getState();
    s.commitPreview();
    const project = useEditor.getState().project;
    if (project.pages.length === 1) {
      await exportCurrent();
      return;
    }
    const pref = useSettings.getState();
    if (pref.exportAsk) {
      setExportPromptDontAsk(false);
      setExportPromptOpen(true);
      return;
    }
    await runExportAll(pref.exportPackZip);
  }, [exportCurrent, runExportAll]);

  const chooseExport = useCallback(
    (packZip: boolean) => {
      const remember = exportPromptDontAsk;
      setExportPromptOpen(false);
      if (remember) useSettings.getState().rememberExportChoice(packZip);
      void runExportAll(packZip);
    },
    [exportPromptDontAsk, runExportAll],
  );

  const chooseClose = useCallback(
    (action: "close" | "tray") => {
      const remember = closePromptDontAsk;
      setClosePromptOpen(false);
      if (remember) useSettings.getState().rememberCloseChoice(action);
      void performClose(action, true);
    },
    [closePromptDontAsk, performClose],
  );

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
      <TitleBar
        onRequestClose={requestClose}
        onOpenStart={returnToStart}
        startPageOpen={startPageOpen}
      />
      {startPageOpen ? (
        <StartPage
          hasAutosave={hasAutosave}
          onContinue={() => setStartPageOpen(false)}
          onNewBlank={() => handleNew("single")}
          onNewTemplate={openStartTemplate}
          onOpenFile={() => void openProject()}
          onOpenRecent={(entry) => void openRecentProject(entry)}
          onOpenSettings={() => openSettings()}
        />
      ) : (
        <>
          <TopToolbar
            onNewProject={handleNew}
            onOpen={() => void openProject()}
            onSave={() => void saveProject(false)}
            onSaveAs={() => void saveProject(true)}
            onExportCurrent={() => void exportCurrent()}
            onExportAll={() => void exportAll()}
            onOpenStart={returnToStart}
            onOpenSettings={openSettings}
          />
          <div className="main-row">
            <LeftPanel />
            <Workspace />
            <RightPanel />
          </div>
          <StatusBar />
        </>
      )}
      {settingsOpen && (
        <SettingsDialog
          initialTab={settingsTab}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {closePromptOpen && (
        <Modal
          title="关闭 Wiki Studio"
          width={480}
          onClose={() => setClosePromptOpen(false)}
          footer={
            <>
              <button
                className="btn"
                onClick={() => setClosePromptOpen(false)}
              >
                取消
              </button>
              <button className="btn" onClick={() => chooseClose("tray")}>
                最小化到托盘
              </button>
              <button className="btn primary" onClick={() => chooseClose("close")}>
                关闭应用
              </button>
            </>
          }
        >
          <p className="choice-lead">关闭主窗口时，要退出应用还是最小化到系统托盘？</p>
          <div className="choice-cards">
            <button
              type="button"
              className="choice-card"
              onClick={() => chooseClose("close")}
            >
              <strong>关闭应用</strong>
              <span>退出 Wiki Studio。关闭前可保存当前工程。</span>
            </button>
            <button
              type="button"
              className="choice-card"
              onClick={() => chooseClose("tray")}
            >
              <strong>最小化到托盘</strong>
              <span>保留当前工程，在系统托盘的 Wiki Studio 图标上可重新打开或退出。</span>
            </button>
          </div>
          {useEditor.getState().dirty && (
            <p className="form-warning">
              当前工程有未保存的修改：选择“关闭应用”会丢失这些修改；选择“最小化到托盘”不会丢失。
            </p>
          )}
          <label className="choice-remember">
            <input
              type="checkbox"
              checked={closePromptDontAsk}
              onChange={(e) => setClosePromptDontAsk(e.target.checked)}
            />
            <span>记住我的选择，不再询问（之后可在 设置 → 常规 中修改）</span>
          </label>
        </Modal>
      )}
      {exportPromptOpen && (
        <Modal
          title="批量导出图片"
          width={470}
          onClose={() => setExportPromptOpen(false)}
          footer={
            <>
              <button
                className="btn"
                onClick={() => setExportPromptOpen(false)}
              >
                取消
              </button>
              <button className="btn" onClick={() => chooseExport(true)}>
                打包为 ZIP
              </button>
              <button
                className="btn primary"
                autoFocus
                onClick={() => chooseExport(false)}
              >
                分别保存 PNG
              </button>
            </>
          }
        >
          <p className="choice-lead">
            当前工程共 {pageCount} 页，将导出 {pageCount} 张 PNG 图片。
          </p>
          <p className="muted">
            “打包为 ZIP”只生成一个压缩包；“分别保存 PNG”会将每张图片单独写入你选择的文件夹。
          </p>
          <label className="choice-remember">
            <input
              type="checkbox"
              checked={exportPromptDontAsk}
              onChange={(e) => setExportPromptDontAsk(e.target.checked)}
            />
            <span>记住我的选择，不再询问（之后可在 设置 → 常规 中修改）</span>
          </label>
        </Modal>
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

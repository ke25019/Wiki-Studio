import { useEffect, useState } from "react";
import { Copy as RestoreIcon, Minus, Square, X } from "lucide-react";
import { useEditor } from "../store/editor";
import { isTauri } from "../lib/files";

async function getWin() {
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  return getCurrentWindow();
}

export default function TitleBar({
  onRequestClose,
  onOpenStart,
  startPageOpen,
}: {
  onRequestClose: () => void;
  onOpenStart: () => void;
  startPageOpen: boolean;
}) {
  const projectName = useEditor((s) => s.project.name);
  const dirty = useEditor((s) => s.dirty);
  const filePath = useEditor((s) => s.filePath);
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const title = startPageOpen
      ? "Wiki Studio"
      : `${projectName}${dirty ? " *" : ""} - Wiki Studio`;
    document.title = title;
    if (isTauri) {
      getWin()
        .then((w) => w.setTitle(title))
        .catch(() => undefined);
    }
  }, [projectName, dirty, startPageOpen]);

  /* 最大化状态变化时同步“最大化 / 向下还原”图标（含双击标题栏、快捷键、系统菜单） */
  useEffect(() => {
    if (!isTauri) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    (async () => {
      try {
        const w = await getWin();
        const update = async () => {
          try {
            const v = await w.isMaximized();
            if (!disposed) setMaximized(v);
          } catch {
            /* ignore */
          }
        };
        await update();
        const un = await w.onResized(() => {
          void update();
        });
        if (disposed) un();
        else unlisten = un;
      } catch {
        /* 浏览器预览无窗口状态 */
      }
    })();
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  const minimize = () => {
    if (!isTauri) return;
    getWin().then((w) => w.minimize()).catch(() => undefined);
  };
  const toggleMaximize = () => {
    if (!isTauri) return;
    getWin().then((w) => w.toggleMaximize()).catch(() => undefined);
  };
  const close = () => {
    onRequestClose();
  };

  const fileName = filePath ? filePath.split(/[\\/]/).pop() : null;

  return (
    <header
      className="titlebar"
      data-tauri-drag-region
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        toggleMaximize();
      }}
    >
      <div className="titlebar-left" data-tauri-drag-region>
        <button
          type="button"
          className="titlebar-home"
          title={startPageOpen ? "Wiki Studio 开始页" : "返回开始页"}
          onClick={onOpenStart}
        >
          <span className="app-logo">W</span>
          <span className="app-name">Wiki Studio</span>
        </button>
        {!startPageOpen && (
          <>
            <span className="titlebar-sep">/</span>
            <span className="project-title" data-tauri-drag-region>
              {projectName}
              {dirty && <span className="dirty-dot" title="有未保存的修改" />}
            </span>
            {fileName && !isTauri && (
              <span className="file-name" data-tauri-drag-region>
                {fileName}
              </span>
            )}
          </>
        )}
      </div>
      <div className="titlebar-drag" data-tauri-drag-region />
      <div className="titlebar-right">
        {isTauri && (
          <>
            <button className="win-btn" title="最小化" onClick={minimize}>
              <Minus size={16} />
            </button>
            <button
              className="win-btn"
              title={maximized ? "向下还原" : "最大化"}
              aria-label={maximized ? "向下还原" : "最大化"}
              onClick={toggleMaximize}
            >
              {maximized ? (
                <RestoreIcon size={14} className="restore-icon" />
              ) : (
                <Square size={14} />
              )}
            </button>
            <button className="win-btn close" title="关闭" onClick={close}>
              <X size={17} />
            </button>
          </>
        )}
      </div>
    </header>
  );
}

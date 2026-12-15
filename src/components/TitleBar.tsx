import { useEffect } from "react";
import { Minus, Square, X } from "lucide-react";
import { useEditor } from "../store/editor";
import { isTauri } from "../lib/files";

async function getWin() {
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  return getCurrentWindow();
}

export default function TitleBar() {
  const projectName = useEditor((s) => s.project.name);
  const dirty = useEditor((s) => s.dirty);
  const filePath = useEditor((s) => s.filePath);

  useEffect(() => {
    const title = `${projectName}${dirty ? " *" : ""} - Wiki Studio`;
    document.title = title;
    if (isTauri) {
      getWin()
        .then((w) => w.setTitle(title))
        .catch(() => undefined);
    }
  }, [projectName, dirty]);

  const minimize = () => {
    if (!isTauri) return;
    getWin().then((w) => w.minimize()).catch(() => undefined);
  };
  const toggleMaximize = () => {
    if (!isTauri) return;
    getWin().then((w) => w.toggleMaximize()).catch(() => undefined);
  };
  const close = () => {
    if (!isTauri) return;
    getWin()
      .then((w) => w.close())
      .catch(() => undefined);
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
        <span className="app-logo">W</span>
        <span className="app-name" data-tauri-drag-region>
          Wiki Studio
        </span>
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
      </div>
      <div className="titlebar-drag" data-tauri-drag-region />
      <div className="titlebar-right">
        {isTauri && (
          <>
            <button className="win-btn" title="最小化" onClick={minimize}>
              <Minus size={16} />
            </button>
            <button className="win-btn" title="最大化 / 还原" onClick={toggleMaximize}>
              <Square size={14} />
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

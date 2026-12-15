import { useActivePage, useEditor } from "../store/editor";

export default function StatusBar() {
  const page = useActivePage();
  const zoom = useEditor((s) => s.zoom);
  const mode = useEditor((s) => s.project.mode);
  const pageCount = useEditor((s) => s.project.pages.length);
  const dirty = useEditor((s) => s.dirty);
  const snapEnabled = useEditor((s) => s.snapEnabled);
  const showGrid = useEditor((s) => s.showGrid);

  return (
    <footer className="statusbar">
      <div className="status-left">
        <span>{page.name}</span>
        <span className="status-sep">·</span>
        <span>
          {page.width} × {page.height}
        </span>
        <span className="status-sep">·</span>
        <span>{page.elements.length} 个元素</span>
        <span className="status-sep">·</span>
        <span>{mode === "single" ? "单画布" : `多画布（${pageCount} 页）`}</span>
      </div>
      <div className="status-right">
        <span className={showGrid ? "status-on" : ""}>网格</span>
        <span className={snapEnabled ? "status-on" : ""}>吸附</span>
        <span>缩放 {Math.round(zoom * 100)}%</span>
        <span className={dirty ? "status-dirty" : "status-saved"}>
          {dirty ? "未保存" : "已保存"}
        </span>
      </div>
    </footer>
  );
}

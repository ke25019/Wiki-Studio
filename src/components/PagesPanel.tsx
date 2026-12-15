import { useMemo, useRef, useState } from "react";
import {
  Copy,
  FilePlus2,
  Layers,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useEditor } from "../store/editor";
import Modal from "./Modal";
import PageThumbnail from "./PageThumbnail";

export default function PagesPanel() {
  const project = useEditor((s) => s.project);
  const activePageId = project.activePageId;
  const mode = project.mode;
  const setActivePage = useEditor((s) => s.setActivePage);
  const addPage = useEditor((s) => s.addPage);
  const duplicatePage = useEditor((s) => s.duplicatePage);
  const deletePage = useEditor((s) => s.deletePage);
  const renamePage = useEditor((s) => s.renamePage);
  const movePage = useEditor((s) => s.movePage);
  const setMode = useEditor((s) => s.setMode);
  const convertToSingle = useEditor((s) => s.convertToSingle);
  const setProjectName = useEditor((s) => s.setProjectName);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [convertOpen, setConvertOpen] = useState(false);
  const [keepPageId, setKeepPageId] = useState("");
  const dragFrom = useRef<number | null>(null);

  const signatures = useMemo(
    () => project.pages.map((p) => JSON.stringify(p)),
    [project.pages],
  );

  const commitRename = () => {
    if (renamingId) {
      const name = renameText.trim();
      const page = project.pages.find((p) => p.id === renamingId);
      if (name && page && name !== page.name) {
        renamePage(renamingId, name);
      }
    }
    setRenamingId(null);
  };

  const openConvert = () => {
    setKeepPageId(activePageId);
    setConvertOpen(true);
  };

  return (
    <div className="pages-panel">
      <div className="project-name-row">
        <label className="num-label">项目名称</label>
        <input
          className="text-input"
          value={project.name}
          onChange={(e) => setProjectName(e.target.value)}
          onBlur={(e) => {
            if (!e.target.value.trim()) setProjectName("未命名项目");
          }}
        />
      </div>

      <div className="pages-head">
        <div className="pages-title">
          <Layers size={15} />
          <span>页面</span>
          <span className="badge">{mode === "single" ? "单画布" : "多画布"}</span>
        </div>
        <button
          className="btn primary small"
          onClick={addPage}
          title="新建页面"
        >
          <Plus size={14} /> 页面
        </button>
      </div>

      <div className="pages-mode-row">
        {mode === "single" ? (
          <>
            <button className="btn small" onClick={() => setMode("multi")}>
              转换为多画布
            </button>
            <span className="muted small-text">单画布工程也可直接添加页面</span>
          </>
        ) : (
          <button className="btn small" onClick={openConvert}>
            转换为单画布
          </button>
        )}
      </div>

      <div className="page-list">
        {project.pages.map((page, index) => {
          const active = page.id === activePageId;
          return (
            <div
              key={page.id}
              className={`page-card ${active ? "active" : ""}`}
              draggable
              onDragStart={(e) => {
                dragFrom.current = index;
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(index));
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
              }}
              onDrop={(e) => {
                e.preventDefault();
                const fromRaw = e.dataTransfer.getData("text/plain");
                const from =
                  dragFrom.current ?? Number(fromRaw || "-1");
                dragFrom.current = null;
                if (
                  Number.isInteger(from) &&
                  from >= 0 &&
                  from !== index
                ) {
                  movePage(from, index);
                }
              }}
              onClick={() => setActivePage(page.id)}
            >
              <div className="page-thumb-wrap">
                <PageThumbnail
                  page={page}
                  assets={project.assets}
                  signature={signatures[index]}
                />
                <span className="page-index">{index + 1}</span>
              </div>
              <div className="page-meta">
                {renamingId === page.id ? (
                  <input
                    className="page-rename"
                    autoFocus
                    value={renameText}
                    onChange={(e) => setRenameText(e.target.value)}
                    onBlur={commitRename}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitRename();
                      if (e.key === "Escape") setRenamingId(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                ) : (
                  <span
                    className="page-name"
                    title="双击重命名"
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setRenamingId(page.id);
                      setRenameText(page.name);
                    }}
                  >
                    {page.name}
                  </span>
                )}
                <span className="page-size">
                  {page.width}×{page.height}
                </span>
              </div>
              <div className="page-actions">
                <button
                  className="icon-btn small"
                  title="复制页面"
                  onClick={(e) => {
                    e.stopPropagation();
                    duplicatePage(page.id);
                  }}
                >
                  <Copy size={13} />
                </button>
                <button
                  className="icon-btn small danger"
                  title={
                    project.pages.length <= 1
                      ? "至少需要保留一个页面"
                      : "删除页面"
                  }
                  disabled={project.pages.length <= 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    const ok = window.confirm(
                      `确定删除页面「${page.name}」？此操作可以撤销。`,
                    );
                    if (ok) deletePage(page.id);
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {mode === "multi" && (
        <p className="panel-hint">
          <FilePlus2 size={13} /> 拖动页面卡片可调整顺序；双击页面名称可重命名。
        </p>
      )}

      {convertOpen && (
        <Modal
          title="转换为单画布"
          onClose={() => setConvertOpen(false)}
          width={460}
          footer={
            <>
              <button
                className="btn"
                onClick={() => setConvertOpen(false)}
              >
                取消
              </button>
              <button
                className="btn primary"
                disabled={!keepPageId}
                onClick={() => {
                  if (!keepPageId) return;
                  const ok = window.confirm(
                    "转换后将只保留所选页面，其他页面会从工程中移除（可撤销）。继续？",
                  );
                  if (!ok) return;
                  convertToSingle(keepPageId);
                  setConvertOpen(false);
                }}
              >
                确认转换
              </button>
            </>
          }
        >
          <p className="muted">
            多画布转单画布需要选择要保留的页面，软件不会擅自删除其他页面。
          </p>
          <div className="convert-list">
            {project.pages.map((page, i) => (
              <label key={page.id} className="convert-item">
                <input
                  type="radio"
                  name="keep-page"
                  checked={keepPageId === page.id}
                  onChange={() => setKeepPageId(page.id)}
                />
                <span>
                  {i + 1}. {page.name}
                </span>
                <span className="muted small-text">
                  {page.width}×{page.height}
                </span>
              </label>
            ))}
          </div>
          <p className="muted small-text">
            <X size={12} /> 未被选中的页面将被移除，可通过撤销恢复。
          </p>
        </Modal>
      )}
    </div>
  );
}

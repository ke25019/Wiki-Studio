import { useCallback, useEffect, useState } from "react";
import {
  Cloud,
  CloudUpload,
  FileText,
  FolderOpen,
  Lightbulb,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useCloud, type CloudSource } from "../store/cloud";
import { useSettings } from "../store/settings";
import { useEditor } from "../store/editor";
import { toast } from "../store/toast";
import { sanitizeFileName } from "../lib/files";
import { isValidProject, normalizeProject } from "../lib/project";
import {
  cloudErrorMessage,
  deleteCloudProject,
  downloadCloudProject,
  listCloudProjects,
  uploadCloudProject,
  type CloudProjectEntry,
} from "../lib/webdav";
import CloudSourceDialog from "./CloudSourceDialog";

function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "大小未知";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function formatDate(raw: string): string {
  if (!raw) return "时间未知";
  const time = Date.parse(raw);
  if (!Number.isFinite(time)) return raw;
  return new Date(time).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export default function CloudPanel() {
  const loaded = useCloud((s) => s.loaded);
  const sources = useCloud((s) => s.sources);
  const showGuide = useSettings((s) => s.showCloudGuide);
  const setShowGuide = useSettings((s) => s.setShowCloudGuide);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [entriesBySource, setEntriesBySource] = useState<
    Record<string, CloudProjectEntry[]>
  >({});
  const [errorBySource, setErrorBySource] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<CloudSource | "new" | null>(null);

  const activeSource =
    sources.find((s) => s.id === selectedId) ?? sources[0] ?? null;
  const activeId = activeSource?.id ?? null;
  const entries = activeId ? entriesBySource[activeId] : undefined;
  const error = activeId ? errorBySource[activeId] : undefined;
  const loading = activeId !== null && loadingId === activeId;
  const busyAction = activeId !== null && actionId === activeId;

  useEffect(() => {
    if (!sources.length) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !sources.some((s) => s.id === selectedId)) {
      setSelectedId(sources[0].id);
    }
  }, [sources, selectedId]);

  const clearError = (id: string) => {
    setErrorBySource((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const refresh = useCallback(async (source: CloudSource) => {
    setLoadingId(source.id);
    clearError(source.id);
    try {
      const list = await listCloudProjects(source);
      setEntriesBySource((prev) => ({ ...prev, [source.id]: list }));
      useCloud.getState().touchSource(source.id, {
        lastConnectedAt: new Date().toISOString(),
      });
    } catch (err) {
      setEntriesBySource((prev) => ({
        ...prev,
        [source.id]: prev[source.id] ?? [],
      }));
      setErrorBySource((prev) => ({
        ...prev,
        [source.id]: cloudErrorMessage(err),
      }));
    } finally {
      setLoadingId((cur) => (cur === source.id ? null : cur));
    }
  }, []);

  useEffect(() => {
    if (!activeSource) return;
    if (entriesBySource[activeSource.id] !== undefined) return;
    if (loadingId === activeSource.id) return;
    void refresh(activeSource);
  }, [activeSource, entriesBySource, loadingId, refresh]);

  const handleUpload = async () => {
    if (!activeSource || busyAction) return;
    const editor = useEditor.getState();
    editor.commitPreview();
    const project = useEditor.getState().project;
    const fileName = `${sanitizeFileName(project.name)}.wikistudio`;
    const existing = entries?.find(
      (e) => e.fileName.toLowerCase() === fileName.toLowerCase(),
    );
    if (
      existing &&
      !window.confirm(
        `云端已存在工程「${existing.name}」，要用当前工程覆盖它吗？`,
      )
    ) {
      return;
    }
    setActionId(activeSource.id);
    clearError(activeSource.id);
    try {
      const content = JSON.stringify(
        { ...project, updatedAt: new Date().toISOString() },
        null,
        2,
      );
      await uploadCloudProject(activeSource, project.name, content);
      const now = new Date().toISOString();
      useCloud.getState().touchSource(activeSource.id, {
        lastSyncAt: now,
        lastConnectedAt: now,
      });
      toast(`已同步「${project.name}」到「${activeSource.name}」`, "success");
      await refresh(activeSource);
    } catch (err) {
      const message = cloudErrorMessage(err);
      setErrorBySource((prev) => ({ ...prev, [activeSource.id]: message }));
      toast(`云同步失败：${message}`, "error");
    } finally {
      setActionId(null);
    }
  };

  const handleDownload = async (entry: CloudProjectEntry) => {
    if (!activeSource || busyAction) return;
    if (
      useEditor.getState().dirty &&
      !window.confirm(
        "当前工程有未保存的修改，打开云端工程会丢弃这些修改，继续吗？",
      )
    ) {
      return;
    }
    setActionId(activeSource.id);
    clearError(activeSource.id);
    try {
      const content = await downloadCloudProject(activeSource, entry.href);
      let raw: unknown;
      try {
        raw = JSON.parse(content);
      } catch {
        throw new Error("云端文件不是有效的 JSON 工程文件");
      }
      if (!isValidProject(raw)) {
        throw new Error("云端文件不是有效的 Wiki Studio 工程");
      }
      const project = normalizeProject(raw, entry.fileName);
      useEditor.getState().replaceProject(project, null);
      toast(`已从「${activeSource.name}」打开云端工程「${project.name}」`, "success");
    } catch (err) {
      const message = cloudErrorMessage(err);
      setErrorBySource((prev) => ({ ...prev, [activeSource.id]: message }));
      toast(`打开云端工程失败：${message}`, "error");
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (entry: CloudProjectEntry) => {
    if (!activeSource || busyAction) return;
    if (
      !window.confirm(
        `确定删除云端工程「${entry.name}」吗？\n只会删除该数据源上的云端文件，不会删除本地工程。`,
      )
    ) {
      return;
    }
    setActionId(activeSource.id);
    clearError(activeSource.id);
    try {
      await deleteCloudProject(activeSource, entry.href);
      setEntriesBySource((prev) => ({
        ...prev,
        [activeSource.id]: (prev[activeSource.id] ?? []).filter(
          (item) => item.href !== entry.href,
        ),
      }));
      toast(`已删除云端工程「${entry.name}」`, "success");
    } catch (err) {
      const message = cloudErrorMessage(err);
      setErrorBySource((prev) => ({ ...prev, [activeSource.id]: message }));
      toast(`删除云端工程失败：${message}`, "error");
    } finally {
      setActionId(null);
    }
  };

  const onSaved = (saved: CloudSource) => {
    setSelectedId(saved.id);
    setEntriesBySource((prev) => {
      const next = { ...prev };
      delete next[saved.id];
      return next;
    });
    clearError(saved.id);
  };

  return (
    <div className="cloud-panel">
      <div className="cloud-panel-head">
        <div>
          <h4>WebDAV 云空间</h4>
          <p className="muted small-text">每个数据源独立管理，互不混合</p>
        </div>
        <button
          className="btn tiny"
          title="添加新的 WebDAV 数据源"
          onClick={() => setDialog("new")}
        >
          <Plus size={12} /> 添加
        </button>
      </div>

      {!loaded ? (
        <p className="muted">正在读取 WebDAV 数据源…</p>
      ) : sources.length === 0 ? (
        <div className="cloud-empty">
          <Cloud size={30} />
          <strong>还没有 WebDAV 数据源</strong>
          <p className="muted small-text">
            添加你的第三方 WebDAV 服务器地址、账号和授权码，即可把工程同步到云端。应用会在服务器下创建整理文件夹。
          </p>
          <button className="btn primary" onClick={() => setDialog("new")}>
            <Plus size={14} /> 添加 WebDAV 数据源
          </button>
          <p className="muted small-text">
            也可以在「设置 → 云同步」中添加和管理数据源。
          </p>
        </div>
      ) : (
        <>
          {showGuide && (
            <div className="cloud-guide" role="note">
              <div className="cloud-guide-title">
                <Lightbulb size={14} />
                <span>
                  {sources.length === 1
                    ? "已连接 1 个数据源，还可以继续添加"
                    : `已连接 ${sources.length} 个数据源`}
                </span>
              </div>
              <p>
                点击「继续添加」可以接入其他 WebDAV 账号或服务器；不同数据源的工程列表会分开展示。
              </p>
              <div className="cloud-guide-actions">
                <button className="btn tiny" onClick={() => setDialog("new")}>
                  <Plus size={12} /> 继续添加数据源
                </button>
                <button
                  className="btn tiny"
                  title="之后可在 设置 → 云同步 中重新开启"
                  onClick={() => setShowGuide(false)}
                >
                  不再显示
                </button>
              </div>
            </div>
          )}

          <div
            className="cloud-source-list"
            role="tablist"
            aria-label="WebDAV 数据源"
          >
            {sources.map((source) => (
              <div
                key={source.id}
                className={`cloud-source-tab ${source.id === activeId ? "active" : ""}`}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={source.id === activeId}
                  className="cloud-source-main"
                  title={`${source.name} · ${source.url}`}
                  onClick={() => setSelectedId(source.id)}
                >
                  <Cloud size={15} />
                  <span className="cloud-source-copy">
                    <strong>{source.name}</strong>
                    <small>{hostOf(source.url)}</small>
                  </span>
                </button>
                <button
                  type="button"
                  className="icon-btn small"
                  title={`编辑数据源「${source.name}」`}
                  onClick={() => setDialog(source)}
                >
                  <Pencil size={12} />
                </button>
              </div>
            ))}
          </div>

          {activeSource && (
            <div className="cloud-source-content">
              <div className="cloud-source-meta">
                <strong>{activeSource.name}</strong>
                <span className="cloud-url" title={activeSource.url}>
                  {activeSource.url}
                </span>
                <span>
                  云端目录：<code>{activeSource.folder || "WikiStudio"}</code>
                </span>
                <span>
                  上次同步：
                  {activeSource.lastSyncAt
                    ? formatDate(activeSource.lastSyncAt)
                    : "尚未同步"}
                </span>
              </div>

              {error && (
                <div className="cloud-error" role="alert">
                  <span>{error}</span>
                  <button
                    className="btn tiny"
                    onClick={() => void refresh(activeSource)}
                  >
                    重试
                  </button>
                </div>
              )}

              <button
                className="btn primary full cloud-upload-btn"
                disabled={busyAction || !activeSource.url}
                title="将当前工程上传 / 覆盖到该数据源的云端文件夹"
                onClick={() => void handleUpload()}
              >
                <CloudUpload size={15} />
                {busyAction ? "正在处理云端工程…" : "同步当前工程到云端"}
              </button>

              <div className="cloud-list-head">
                <span>云端工程</span>
                <span className="muted small-text">
                  {entries ? `${entries.length} 个` : "—"}
                </span>
                <button
                  type="button"
                  className="icon-btn small"
                  title="刷新云端工程列表"
                  disabled={loading || busyAction}
                  onClick={() => void refresh(activeSource)}
                >
                  <RefreshCw size={13} className={loading ? "spinning" : ""} />
                </button>
              </div>

              {loading && entries === undefined ? (
                <p className="muted small-text cloud-list-hint">
                  正在连接并读取云端工程…
                </p>
              ) : entries && entries.length === 0 ? (
                <p className="muted small-text cloud-list-hint">
                  这个数据源还没有云端工程。点击上方「同步当前工程到云端」即可上传，云端会自动使用「{activeSource.folder || "WikiStudio"}」文件夹整理。
                </p>
              ) : entries ? (
                <div className="cloud-file-list">
                  {entries.map((entry) => (
                    <div className="cloud-file" key={entry.href}>
                      <div className="cloud-file-info">
                        <FileText size={17} />
                        <div className="cloud-file-copy">
                          <strong title={entry.name}>{entry.name}</strong>
                          <small>
                            {formatBytes(entry.size)} · {formatDate(entry.modified)}
                          </small>
                        </div>
                      </div>
                      <div className="cloud-file-actions">
                        <button
                          type="button"
                          className="btn tiny"
                          title="下载并在 Wiki Studio 中打开（不会自动覆盖本地文件）"
                          disabled={busyAction}
                          onClick={() => void handleDownload(entry)}
                        >
                          <FolderOpen size={12} /> 打开
                        </button>
                        <button
                          type="button"
                          className="icon-btn small danger"
                          title={`删除云端工程「${entry.name}」`}
                          disabled={busyAction}
                          onClick={() => void handleDelete(entry)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </>
      )}

      {dialog && (
        <CloudSourceDialog
          initial={dialog === "new" ? undefined : dialog}
          onClose={() => setDialog(null)}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}

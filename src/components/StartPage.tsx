import { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Clock,
  Cloud,
  FilePlus2,
  FileText,
  FolderOpen,
  Home,
  ImagePlus,
  LayoutTemplate,
  Plus,
  RotateCcw,
  Settings,
  Trash2,
} from "lucide-react";
import PageThumbnail from "./PageThumbnail";
import { builtinTemplates } from "../lib/defaults";
import { APP_VERSION } from "../lib/version";
import { useEditor } from "../store/editor";
import { useLibrary } from "../store/library";
import { useRecent, type RecentProject } from "../store/recent";
import type { TemplateItem } from "../types";

type StartSection = "home" | "new";

export default function StartPage({
  hasAutosave,
  onContinue,
  onNewBlank,
  onNewTemplate,
  onOpenFile,
  onOpenRecent,
  onOpenSettings,
}: {
  hasAutosave: boolean;
  onContinue: () => void;
  onNewBlank: () => void;
  onNewTemplate: (template: TemplateItem) => void;
  onOpenFile: () => void;
  onOpenRecent: (entry: RecentProject) => void;
  onOpenSettings: () => void;
}) {
  const project = useEditor((s) => s.project);
  const recent = useRecent((s) => s.items);
  const removeRecent = useRecent((s) => s.remove);
  const userTemplates = useLibrary((s) => s.templates);
  const [section, setSection] = useState<StartSection>("home");
  const scrollRef = useRef<HTMLDivElement>(null);
  const newRef = useRef<HTMLElement>(null);
  const templates = useMemo(
    () => [...userTemplates, ...builtinTemplates()].slice(0, 12),
    [userTemplates],
  );

  const goTop = () => {
    setSection("home");
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const goNew = () => {
    setSection("new");
    newRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="start-page">
      <aside className="start-rail" aria-label="开始页导航">
        <div className="start-rail-brand">
          <span className="start-logo">W</span>
          <strong>Wiki Studio</strong>
        </div>
        <nav className="start-rail-nav">
          <button
            type="button"
            className={section === "home" ? "active" : ""}
            onClick={goTop}
          >
            <Home size={20} />
            <span>开始</span>
          </button>
          <button
            type="button"
            className={section === "new" ? "active" : ""}
            onClick={goNew}
          >
            <FilePlus2 size={20} />
            <span>新建</span>
          </button>
          <button type="button" onClick={onOpenFile}>
            <FolderOpen size={20} />
            <span>打开</span>
          </button>
          <button type="button" onClick={onOpenSettings}>
            <Settings size={20} />
            <span>设置</span>
          </button>
        </nav>
        <div className="start-rail-foot">
          <span>v{APP_VERSION}</span>
          <span>本地运行</span>
        </div>
      </aside>

      <div className="start-main" ref={scrollRef}>
        <header className="start-header">
          <div>
            <div className="start-kicker">WIKI STUDIO · LOCAL DESKTOP</div>
            <h1>开始创作</h1>
            <p className="start-subtitle">
              做 Wiki 图片，不必从空白像素开始。选择一个模板，或者继续上一次的排版。
            </p>
          </div>
          <div className="start-header-actions">
            {hasAutosave && (
              <button className="btn primary start-continue-btn" onClick={onContinue}>
                <RotateCcw size={15} /> 继续上次编辑
              </button>
            )}
            <button className="btn" onClick={onOpenFile}>
              <FolderOpen size={15} /> 打开已有工程
            </button>
          </div>
        </header>

        {hasAutosave && (
          <button type="button" className="start-resume" onClick={onContinue}>
            <span className="start-resume-icon">
              <RotateCcw size={22} />
            </span>
            <span className="start-resume-copy">
              <span className="start-resume-label">上次编辑</span>
              <strong>{project.name}</strong>
              <span className="muted small-text">
                {project.pages.length} 页 ·{" "}
                {project.mode === "multi" ? "多画布" : "单画布"} · 已自动保存到本机
              </span>
            </span>
            <span className="start-resume-action">
              继续编辑 <ArrowRight size={16} />
            </span>
          </button>
        )}

        <section className="start-section" id="start-new" ref={newRef}>
          <div className="start-section-head">
            <h2>新建</h2>
            <span>从空白画布开始，或者用模板快速搭好信息框架</span>
          </div>
          <div className="start-template-grid">
            <button type="button" className="start-tile start-blank" onClick={onNewBlank}>
              <div className="start-tile-preview start-blank-preview">
                <span className="start-blank-plus">
                  <Plus size={28} />
                </span>
              </div>
              <div className="start-tile-info">
                <strong>空白画布</strong>
                <span>单画布 · 1920 × 1080</span>
              </div>
            </button>

            {templates.map((tpl) => (
              <button
                type="button"
                key={tpl.id}
                className="start-tile"
                onClick={() => onNewTemplate(tpl)}
              >
                <div className="start-tile-preview">
                  <PageThumbnail
                    page={tpl.pages[0]}
                    assets={tpl.assets}
                    signature={`start-${tpl.id}-${tpl.createdAt}-${tpl.pages[0]?.id}`}
                    width={150}
                  />
                  <span className="start-tile-badge">
                    <LayoutTemplate size={11} /> {tpl.category}
                  </span>
                </div>
                <div className="start-tile-info">
                  <strong>{tpl.name}</strong>
                  <span>
                    {tpl.pages.length} 页 · {tpl.pages[0]?.width} × {tpl.pages[0]?.height}
                  </span>
                  {tpl.description && (
                    <em title={tpl.description}>{tpl.description}</em>
                  )}
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="start-section start-recent-section">
          <div className="start-section-head">
            <h2>
              <Clock size={18} /> 最近
            </h2>
            <span>本机打开或保存过的工程</span>
          </div>
          {recent.length === 0 ? (
            <div className="start-recent-empty">
              <FileText size={24} />
              <div>
                <strong>还没有最近工程</strong>
                <p className="muted small-text">
                  保存或打开一个 <code>.wikistudio</code>{" "}
                  工程后，它会出现在这里，方便下次直接继续编辑。工程文件始终保存在你的电脑上。
                </p>
              </div>
            </div>
          ) : (
            <div className="start-recent-list" role="list">
              {recent.map((entry) => (
                <div className="start-recent-row" role="listitem" key={entry.id}>
                  <button
                    type="button"
                    className="start-recent-main"
                    title={entry.filePath}
                    onClick={() => onOpenRecent(entry)}
                  >
                    <span className="start-recent-file-icon">
                      <FileText size={20} />
                    </span>
                    <span className="start-recent-copy">
                      <strong>{entry.name}</strong>
                      <span className="muted small-text">
                        {entry.filePath}
                      </span>
                    </span>
                    <span className="start-recent-meta">
                      <span>
                        {entry.pageCount} 页 ·{" "}
                        {entry.mode === "multi" ? "多画布" : "单画布"}
                      </span>
                      <span>{formatTime(entry.updatedAt)}</span>
                    </span>
                    <ArrowRight size={16} className="start-recent-arrow" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn small danger"
                    title="从最近列表中移除"
                    onClick={() => removeRecent(entry.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="start-tips" aria-label="快捷提示">
          <div className="start-tip">
            <span className="start-tip-icon"><ImagePlus size={17} /></span>
            <div>
              <strong>拖入图片</strong>
              <p>图片拖到画布即可添加，拖到左侧「素材」区可以收藏进本地素材库。</p>
            </div>
          </div>
          <div className="start-tip">
            <span className="start-tip-icon"><LayoutTemplate size={17} /></span>
            <div>
              <strong>模板和组件</strong>
              <p>进入编辑器后，在左侧模板 / 组件 / 素材面板里可以继续导入和复用。</p>
            </div>
          </div>
          <div className="start-tip">
            <span className="start-tip-icon"><Cloud size={17} /></span>
            <div>
              <strong>可选 WebDAV 同步</strong>
              <p>默认完全本地运行；需要时可在设置中接入自己的 WebDAV 云空间。</p>
            </div>
          </div>
        </section>

        <footer className="start-footer">
          <span>Wiki Studio {APP_VERSION} · PolyForm Noncommercial 1.0.0</span>
          <span>工程、素材与设置均保存在本机</span>
        </footer>
      </div>
    </div>
  );
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

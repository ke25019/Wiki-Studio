import { useRef } from "react";
import {
  Circle,
  ClipboardPaste,
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  Grid3X3,
  Image as ImageIcon,
  Magnet,
  Maximize,
  Pipette,
  Redo2,
  Save,
  SaveAll,
  Settings,
  Shapes,
  Square,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useActivePage, useEditor } from "../store/editor";
import Menu, { MenuItem } from "./Menu";
import {
  createImageElement,
  createShapeElement,
  createTextElement,
} from "../lib/defaults";
import { readFilesAsAssets } from "../lib/imageFiles";
import { toast } from "../store/toast";
import { TextRole } from "../types";
import type { SettingsTab } from "./SettingsDialog";
import { useSettings } from "../store/settings";

export type TopToolbarProps = {
  onNewProject: (mode: "single" | "multi") => void;
  onOpen: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onExportCurrent: () => void;
  onExportAll: () => void;
  onOpenSettings: (tab?: SettingsTab) => void;
};

const textRoles: { role: TextRole; label: string }[] = [
  { role: "title", label: "主标题" },
  { role: "subtitle", label: "副标题" },
  { role: "body", label: "正文" },
  { role: "note", label: "注释" },
  { role: "tag", label: "标签" },
  { role: "value", label: "数值" },
  { role: "free", label: "自由文本" },
];

export default function TopToolbar(props: TopToolbarProps) {
  const page = useActivePage();
  const zoom = useEditor((s) => s.zoom);
  const selectedIds = useEditor((s) => s.selectedIds);
  const shortcuts = useSettings((s) => s.shortcuts);
  const showGrid = useEditor((s) => s.showGrid);
  const snapEnabled = useEditor((s) => s.snapEnabled);
  const styleClipboard = useEditor((s) => s.styleClipboard);
  const tool = useEditor((s) => s.tool);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const centerPos = (w: number, h: number) => {
    const s = useEditor.getState();
    const pg = s.project.pages.find((p) => p.id === s.project.activePageId)!;
    const n = pg.elements.length;
    return {
      x: Math.round((pg.width - w) / 2 + (n % 6) * 24),
      y: Math.round((pg.height - h) / 2 + (n % 6) * 24),
    };
  };

  const addText = (role: TextRole) => {
    const el = createTextElement(role, 0, 0);
    const pos = centerPos(el.width, el.height);
    el.x = pos.x;
    el.y = pos.y;
    if (role === "free") {
      el.paragraphs[0].text = "";
      el.height = 120;
    }
    useEditor.getState().addElement(el);
    if (role === "free") useEditor.getState().setEditingTextId(el.id);
  };

  const addCard = () => {
    const el = createTextElement("body", 0, 0);
    el.name = "信息卡片";
    el.width = 480;
    el.height = 240;
    el.paragraphs[0].text = "在这里填写卡片内容";
    el.paddingTop = el.paddingRight = el.paddingBottom = el.paddingLeft = 24;
    el.fill = "#F0EBDD";
    el.fillOpacity = 0.92;
    el.cornerRadius = { tl: 16, tr: 16, br: 16, bl: 16 };
    el.radiusLinked = true;
    el.verticalAlign = "top";
    el.shadow = {
      enabled: true,
      color: "#0F172A",
      opacity: 0.16,
      blur: 18,
      offsetX: 0,
      offsetY: 4,
    };
    const pos = centerPos(el.width, el.height);
    el.x = pos.x;
    el.y = pos.y;
    useEditor.getState().addElement(el);
  };

  const addShape = (shape: "rect" | "ellipse") => {
    const el = createShapeElement(shape, 0, 0);
    const pos = centerPos(el.width, el.height);
    el.x = pos.x;
    el.y = pos.y;
    useEditor.getState().addElement(el);
  };

  const addImages = async (files: FileList | null) => {
    if (!files?.length) return;
    const { assets, errors } = await readFilesAsAssets(Array.from(files));
    if (assets.length) {
      const elements = assets.map((asset, i) => {
        const el = createImageElement(asset, 0, 0);
        el.x = Math.round((page.width - el.width) / 2 + i * 32);
        el.y = Math.round((page.height - el.height) / 2 + i * 32);
        return el;
      });
      const assetMap = Object.fromEntries(assets.map((a) => [a.id, a]));
      useEditor.getState().addElementsWithAssets(elements, assetMap);
      toast(`已添加 ${assets.length} 张图片`, "success");
    }
    errors.forEach((err) => toast(err, "error"));
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const zoomAtCenter = (nextZoom: number) => {
    const s = useEditor.getState();
    s.zoomAt(nextZoom, {
      x: s.viewportW / 2,
      y: s.viewportH / 2,
    });
  };

  const toggleEyedropper = () => {
    const s = useEditor.getState();
    if (s.tool === "eyedropper") {
      s.cancelEyedropper();
      return;
    }
    const el = page.elements.find((e) => e.id === s.selectedIds[0]);
    if (!el) {
      s.startEyedropper(null);
      toast("取色器已启用：点击画布取色并复制到剪贴板");
      return;
    }
    if (el.type === "text") {
      s.startEyedropper({ elementId: el.id, field: "textColor" });
    } else if (el.type === "shape") {
      s.startEyedropper({ elementId: el.id, field: "fill" });
    } else {
      s.startEyedropper({ elementId: el.id, field: "borderColor" });
    }
    toast("取色器已启用：点击画布取色并应用到选中元素");
  };

  return (
    <div className="toolbar">
      <div className="toolbar-group">
        <Menu label="新建" icon={<FilePlus2 size={15} />} title="新建工程">
          <MenuItem onClick={() => props.onNewProject("single")}>
            单画布工程
          </MenuItem>
          <MenuItem onClick={() => props.onNewProject("multi")}>
            多画布工程
          </MenuItem>
        </Menu>
        <button className="tool-btn" title={`打开工程 (${shortcuts.open})`} onClick={props.onOpen}>
          <FolderOpen size={16} />
        </button>
        <button className="tool-btn" title={`保存 (${shortcuts.save})`} onClick={props.onSave}>
          <Save size={16} />
        </button>
        <button className="tool-btn" title={`另存为 (${shortcuts.saveAs})`} onClick={props.onSaveAs}>
          <SaveAll size={16} />
        </button>
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-group">
        <button
          className="tool-btn"
          title={`撤销 (${shortcuts.undo})`}
          disabled={!canUndo}
          onClick={() => useEditor.getState().undo()}
        >
          <Undo2 size={16} />
        </button>
        <button
          className="tool-btn"
          title={`重做 (${shortcuts.redo})`}
          disabled={!canRedo}
          onClick={() => useEditor.getState().redo()}
        >
          <Redo2 size={16} />
        </button>
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-group">
        <Menu label="文字" icon={<Type size={15} />} title="添加文字">
          {textRoles.map((t) => (
            <MenuItem key={t.role} onClick={() => addText(t.role)}>
              {t.label}
            </MenuItem>
          ))}
        </Menu>
        <button className="tool-btn" title="添加信息卡片" onClick={addCard}>
          <Square size={15} />
          <span>卡片</span>
        </button>
        <Menu label="形状" icon={<Shapes size={15} />} title="添加形状">
          <MenuItem icon={<Square size={14} />} onClick={() => addShape("rect")}>
            矩形
          </MenuItem>
          <MenuItem icon={<Circle size={14} />} onClick={() => addShape("ellipse")}>
            椭圆
          </MenuItem>
        </Menu>
        <button
          className="tool-btn"
          title="插入图片（支持批量导入 PNG / WebP / JPEG）"
          onClick={() => imageInputRef.current?.click()}
        >
          <ImageIcon size={16} />
          <span>图片</span>
        </button>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/png,image/webp,image/jpeg"
          multiple
          hidden
          onChange={(e) => addImages(e.target.files)}
        />
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-group">
        <button
          className="tool-btn"
          title={`复制样式 (${shortcuts.copyStyle})`}
          disabled={!selectedIds.length}
          onClick={() => {
            useEditor.getState().copyStyle();
            toast("已复制元素样式");
          }}
        >
          <Copy size={15} />
          <span>复制样式</span>
        </button>
        <button
          className="tool-btn"
          title={`粘贴样式 (${shortcuts.pasteStyle})`}
          disabled={!selectedIds.length || !styleClipboard}
          onClick={() => useEditor.getState().pasteStyle()}
        >
          <ClipboardPaste size={15} />
          <span>粘贴样式</span>
        </button>
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-group">
        <button className="tool-btn" title="缩小" onClick={() => zoomAtCenter(zoom / 1.2)}>
          <ZoomOut size={16} />
        </button>
        <span className="zoom-label" title="当前缩放">
          {Math.round(zoom * 100)}%
        </span>
        <button className="tool-btn" title="放大" onClick={() => zoomAtCenter(zoom * 1.2)}>
          <ZoomIn size={16} />
        </button>
        <button className="tool-btn" title={`适应窗口 (${shortcuts.fitWindow})`} onClick={() => useEditor.getState().fitToWindow()}>
          <Maximize size={15} />
        </button>
        <button className="tool-btn text" title={`100% 显示 (${shortcuts.zoom100})`} onClick={() => useEditor.getState().zoomTo100()}>
          1:1
        </button>
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-group">
        <button
          className={`tool-btn ${showGrid ? "active" : ""}`}
          title="显示网格并启用网格吸附"
          onClick={() => useEditor.getState().setShowGrid(!showGrid)}
        >
          <Grid3X3 size={16} />
        </button>
        <button
          className={`tool-btn ${snapEnabled ? "active" : ""}`}
          title="智能吸附：画布边缘 / 中心 / 元素对齐 / 等距"
          onClick={() => useEditor.getState().setSnapEnabled(!snapEnabled)}
        >
          <Magnet size={16} />
        </button>
        <button
          className={`tool-btn ${tool === "eyedropper" ? "active" : ""}`}
          title="取色器：点击画布取色（选中元素时应用到其主色）"
          onClick={toggleEyedropper}
        >
          <Pipette size={16} />
        </button>
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-group">
        <Menu label="导出" icon={<Download size={15} />} title="导出 PNG">
          <MenuItem onClick={props.onExportCurrent}>
            导出当前页面 PNG
          </MenuItem>
          <MenuItem onClick={props.onExportAll}>
            批量导出所有页面 PNG
          </MenuItem>
        </Menu>
        <button
          className="tool-btn"
          title="设置（外观 / 常规 / 云同步 / 快捷键）"
          onClick={() => props.onOpenSettings("appearance")}
        >
          <Settings size={16} />
          <span>设置</span>
        </button>
      </div>
    </div>
  );
}

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Konva from "konva";
import { Group, Layer, Line, Rect, Stage, Transformer } from "react-konva";
import {
  ArrowDown,
  ArrowUp,
  BringToFront,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  Scissors,
  SendToBack,
  Trash2,
  Type,
  Unlock,
} from "lucide-react";
import {
  PageContent,
  type ElementHandlers,
} from "../canvas/PageContent";
import { getActivePage, useActivePage, useEditor } from "../store/editor";
import { computeSnap, type SnapGuide } from "../lib/snap";
import TextEditor from "./TextEditor";
import { computeLayoutGridRects } from "../lib/layout";
import { renderPageToDataUrl } from "../lib/exportImage";
import { toast } from "../store/toast";
import ContextMenu, { type ContextMenuItem } from "./ContextMenu";
import { useSettings } from "../store/settings";
import type { ShortcutId } from "../lib/shortcuts";
import { createImageElement } from "../lib/defaults";
import { isAllowedImage, readFilesAsAssets } from "../lib/imageFiles";

let checkerDataUrl: string | null = null;
function getCheckerDataUrl(): string {
  if (checkerDataUrl) return checkerDataUrl;
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = "#e9e6df";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillRect(16, 16, 16, 16);
  checkerDataUrl = c.toDataURL("image/png");
  return checkerDataUrl;
}

export default function Workspace() {
  const page = useActivePage();
  const assets = useEditor((s) => s.project.assets);
  const zoom = useEditor((s) => s.zoom);
  const pan = useEditor((s) => s.pan);
  const selectedIds = useEditor((s) => s.selectedIds);
  const showGrid = useEditor((s) => s.showGrid);
  const gridSize = useEditor((s) => s.gridSize);
  const snapEnabled = useEditor((s) => s.snapEnabled);
  const viewportW = useEditor((s) => s.viewportW);
  const viewportH = useEditor((s) => s.viewportH);
  const fitToWindow = useEditor((s) => s.fitToWindow);
  const setViewport = useEditor((s) => s.setViewport);
  const setZoomAt = useEditor((s) => s.zoomAt);
  const setPan = useEditor((s) => s.setPan);
  const tool = useEditor((s) => s.tool);
  const shortcuts = useSettings((s) => s.shortcuts);

  const containerRef = useRef<HTMLDivElement>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const registry = useRef(new Map<string, Konva.Group>());
  const [registryVersion, setRegistryVersion] = useState(0);
  const [guides, setGuides] = useState<SnapGuide[]>([]);
  const [fileDragOver, setFileDragOver] = useState(false);
  const fileDragDepth = useRef(0);
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    elementId: string;
  } | null>(null);
  const [checkerImage, setCheckerImage] = useState<HTMLImageElement | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);
  const panning = useRef(false);
  const panStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const fittedKey = useRef("");

  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (alive) setCheckerImage(img);
    };
    img.src = getCheckerDataUrl();
    return () => {
      alive = false;
    };
  }, []);

  const registerNode = useCallback(
    (id: string, node: Konva.Group | null) => {
      if (node) {
        registry.current.set(id, node);
        // 新元素挂载到舞台后重新绑定 Transformer（选中状态可能早于节点注册）
        setRegistryVersion((v) => v + 1);
      } else {
        registry.current.delete(id);
      }
    },
    [],
  );

  // 容器尺寸
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setViewport(Math.round(rect.width), Math.round(rect.height));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [setViewport]);

  // 切换页面 / 画布尺寸变化时自动适应窗口
  useEffect(() => {
    if (viewportW < 10 || viewportH < 10) return;
    const key = `${page.id}:${page.width}x${page.height}`;
    if (fittedKey.current !== key) {
      fittedKey.current = key;
      fitToWindow();
    }
  }, [page.id, page.width, page.height, viewportW, viewportH, fitToWindow]);

  // 空格键平移
  useEffect(() => {
    const isTyping = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        el.isContentEditable
      );
    };
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || isTyping(e.target)) return;
      e.preventDefault();
      setSpaceDown(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpaceDown(false);
    };
    const blur = () => setSpaceDown(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  // 滚轮缩放
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement)?.closest(".no-pan")) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const state = useEditor.getState();
      const factor = Math.exp(-e.deltaY * 0.0015);
      setZoomAt(state.zoom * factor, pointer);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [setZoomAt]);

  // 选中元素变化时更新 Transformer
  useEffect(() => {
    const tr = trRef.current;
    if (!tr) return;
    const nodes = selectedIds
      .map((id) => registry.current.get(id))
      .filter((n): n is Konva.Group => !!n)
      .filter((n) => {
        const el = page.elements.find((e) => e.id === n.id());
        return el && !el.locked && !el.hidden && tool === "select";
      });
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [selectedIds, page, zoom, tool, registryVersion]);

  // 页面内容变化后，确保 Transformer 仍然绑定有效的节点
  useEffect(() => {
    const tr = trRef.current;
    if (!tr) return;
    const id = window.requestAnimationFrame(() => {
      const live = tr
        .nodes()
        .filter((n) => n.getStage() && page.elements.some((e) => e.id === n.id()));
      if (live.length !== tr.nodes().length) tr.nodes(live);
      if (live.length) tr.forceUpdate();
      tr.getLayer()?.batchDraw();
    });
    return () => window.cancelAnimationFrame(id);
  }, [page, zoom, registryVersion]);

  const handlers: ElementHandlers = useMemo(
    () => ({
      registerNode,
      onSelect: (id, evt) => {
        const s = useEditor.getState();
        const mouse = evt as MouseEvent;
        if (mouse.shiftKey || mouse.ctrlKey || mouse.metaKey) {
          const exists = s.selectedIds.includes(id);
          s.setSelected(
            exists
              ? s.selectedIds.filter((x) => x !== id)
              : [...s.selectedIds, id],
          );
        } else {
          s.setSelected([id]);
        }
      },
      onDoubleClick: (id) => {
        const s = useEditor.getState();
        const el = getActivePage(s.project).elements.find(
          (e) => e.id === id,
        );
        if (el && el.type === "text" && !el.locked) {
          s.setSelected([id]);
          s.setEditingTextId(id);
        }
      },
      onDragStart: () => setGuides([]),
      onDragMove: (id, node) => {
        const s = useEditor.getState();
        const pg = getActivePage(s.project);
        const el = pg.elements.find((e) => e.id === id);
        if (!el) return;
        // 元素以中心点作为 Konva 变换原点（图片 / 文字都绕自身中心旋转）
        const left = node.x() - el.width / 2;
        const top = node.y() - el.height / 2;
        const snap = computeSnap({
          page: pg,
          elements: pg.elements,
          movingId: id,
          x: left,
          y: top,
          width: el.width,
          height: el.height,
          zoom: s.zoom,
          snapEnabled: s.snapEnabled,
          showGrid: s.showGrid,
          gridSize: s.gridSize,
        });
        node.position({
          x: snap.x + el.width / 2,
          y: snap.y + el.height / 2,
        });
        setGuides(snap.guides);
        // 拖动过程中即写入预览并显示在属性面板，松手时才合并为一步撤销记录
        s.beginPreview();
        s.applyPreview((p) => {
          const elNow = getActivePage(p).elements.find((e) => e.id === id);
          if (elNow && !elNow.locked) {
            elNow.x = Math.round(snap.x * 10) / 10;
            elNow.y = Math.round(snap.y * 10) / 10;
          }
        });
      },
      onDragEnd: (id, node) => {
        setGuides([]);
        const s = useEditor.getState();
        const pg = getActivePage(s.project);
        const el = pg.elements.find((e) => e.id === id);
        if (!el) return;
        const nx = Math.round((node.x() - el.width / 2) * 10) / 10;
        const ny = Math.round((node.y() - el.height / 2) * 10) / 10;
        if (!s.pendingSnapshot) return;
        // 拖动过程中 el 已经是预览坐标，要拿拖动开始前的快照判断是否真的移动过
        const originEl = getActivePage(s.pendingSnapshot).elements.find(
          (e) => e.id === id,
        );
        if (
          originEl &&
          Math.abs(nx - originEl.x) <= 0.05 &&
          Math.abs(ny - originEl.y) <= 0.05
        ) {
          // 仅单击未移动：撤销预览，不产生撤销记录
          s.cancelPreview();
          return;
        }
        s.applyPreview((p) => {
          const elNow = getActivePage(p).elements.find((e) => e.id === id);
          if (elNow && !elNow.locked) {
            elNow.x = nx;
            elNow.y = ny;
          }
        });
        s.commitPreview();
      },
      onContextMenu: (id, evt) => {
        const s = useEditor.getState();
        if (!s.selectedIds.includes(id)) s.setSelected([id]);
        setMenu({ x: evt.clientX, y: evt.clientY, elementId: id });
      },
    }),
    [registerNode],
  );

  /**
   * 实时变换：把 Konva Transformer 的缩放比例还原为真实宽高，
   * 文字/卡片在原位重排（字号不变），而不是把内容跟着拉大。
   */
  const handleTransform = useCallback(() => {
    const tr = trRef.current;
    if (!tr) return;
    const s = useEditor.getState();
    const pg = getActivePage(s.project);
    const changes: {
      id: string;
      x: number;
      y: number;
      rot: number;
      w: number;
      h: number;
    }[] = [];
    tr.nodes().forEach((node) => {
      const el = pg.elements.find((e) => e.id === node.id());
      if (!el || el.locked) return;
      const sx = node.scaleX();
      const sy = node.scaleY();
      const rot = node.rotation();
      const w = Math.max(4, el.width * Math.abs(sx));
      const h = Math.max(4, el.height * Math.abs(sy));
      // node.x / node.y 是旋转与缩放的原点（元素中心）；存储的仍是未旋转外框左上角
      const x = node.x() - w / 2;
      const y = node.y() - h / 2;
      node.scaleX(1);
      node.scaleY(1);
      changes.push({
        id: el.id,
        x,
        y,
        rot,
        w,
        h,
      });
    });
    if (!changes.length) return;
    s.beginPreview();
    s.applyPreview((p) => {
      const active = getActivePage(p);
      changes.forEach((c) => {
        const el = active.elements.find((e) => e.id === c.id);
        if (!el) return;
        el.x = Math.round(c.x * 10) / 10;
        el.y = Math.round(c.y * 10) / 10;
        el.rotation = Math.round(c.rot * 10) / 10;
        el.width = Math.round(c.w * 10) / 10;
        el.height = Math.round(c.h * 10) / 10;
      });
    });
  }, []);

  const handleTransformEnd = useCallback(() => {
    const tr = trRef.current;
    if (!tr) return;
    const s = useEditor.getState();
    if (!s.pendingSnapshot) return;
    const pg = getActivePage(s.project);
    const changes: {
      id: string;
      x: number;
      y: number;
      rot: number;
      w: number;
      h: number;
    }[] = [];
    tr.nodes().forEach((node) => {
      const el = pg.elements.find((e) => e.id === node.id());
      if (!el) return;
      const sx = node.scaleX();
      const sy = node.scaleY();
      const rot = node.rotation();
      const w = Math.max(4, el.width * Math.abs(sx));
      const h = Math.max(4, el.height * Math.abs(sy));
      const x = node.x() - w / 2;
      const y = node.y() - h / 2;
      node.scaleX(1);
      node.scaleY(1);
      changes.push({
        id: el.id,
        x,
        y,
        rot,
        w,
        h,
      });
    });
    s.applyPreview((p) => {
      const active = getActivePage(p);
      changes.forEach((c) => {
        const el = active.elements.find((e) => e.id === c.id);
        if (!el) return;
        el.x = Math.round(c.x * 10) / 10;
        el.y = Math.round(c.y * 10) / 10;
        el.width = Math.round(c.w * 10) / 10;
        el.height = Math.round(c.h * 10) / 10;
        el.rotation = Math.round(c.rot * 10) / 10;
      });
    });
    s.commitPreview();
  }, []);

  const selectedEl = useMemo(
    () => page.elements.find((e) => e.id === selectedIds[0]),
    [page, selectedIds],
  );

  const onPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest(".no-pan, .text-editor")) return;
    if (tool === "eyedropper" && e.button === 0) {
      e.preventDefault();
      void pickColorAt(e.clientX, e.clientY);
      return;
    }
    if (e.button === 1 || (e.button === 0 && spaceDown)) {
      e.preventDefault();
      panning.current = true;
      panStart.current = {
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!panning.current) return;
    setPan({
      x: panStart.current.panX + (e.clientX - panStart.current.x),
      y: panStart.current.panY + (e.clientY - panStart.current.y),
    });
  };
  const endPan = (e: React.PointerEvent) => {
    if (!panning.current) return;
    panning.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const gridLines: React.ReactNode[] = [];
  if (showGrid && gridSize > 0) {
    for (let x = gridSize; x < page.width; x += gridSize) {
      gridLines.push(
        <Line
          key={`gx${x}`}
          points={[x, 0, x, page.height]}
          stroke="rgba(47,62,78,0.08)"
          strokeWidth={1 / zoom}
          listening={false}
        />,
      );
    }
    for (let y = gridSize; y < page.height; y += gridSize) {
      gridLines.push(
        <Line
          key={`gy${y}`}
          points={[0, y, page.width, y]}
          stroke="rgba(47,62,78,0.08)"
          strokeWidth={1 / zoom}
          listening={false}
        />,
      );
    }
  }

  // 参考线使用当前可见工作区的世界坐标，随平移 / 缩放始终铺满整个窗口（伪无限长度）
  const worldLeft = -pan.x / zoom;
  const worldTop = -pan.y / zoom;
  const worldRight = (viewportW - pan.x) / zoom;
  const worldBottom = (viewportH - pan.y) / zoom;
  const layoutRects = useMemo(() => computeLayoutGridRects(page), [page]);
  const pageGuides = page.guides ?? { v: [], h: [] };

  const menuEl = menu
    ? page.elements.find((e) => e.id === menu.elementId)
    : undefined;
  const menuItems: ContextMenuItem[] = menuEl
    ? (() => {
        const s = useEditor.getState();
        const locked = menuEl.locked;
        const hasClipboard = !!s.elementClipboard;
        const hasStyle = !!s.styleClipboard;
        const selCount = s.selectedIds.length;
        const sc = (id: ShortcutId) => shortcuts[id];
        return [
          ...(menuEl.type === "text"
            ? [
                {
                  label: "编辑文字",
                  icon: <Type size={14} />,
                  disabled: locked,
                  onClick: () => {
                    s.setSelected([menuEl.id]);
                    s.setEditingTextId(menuEl.id);
                  },
                  separatorBefore: true,
                },
              ]
            : []),
          {
            label: "复制",
            icon: <Copy size={14} />,
            shortcut: sc("copy"),
            onClick: () => s.copySelection(),
          },
          {
            label: "剪切",
            icon: <Scissors size={14} />,
            shortcut: sc("cut"),
            disabled: locked,
            onClick: () => {
              s.copySelection();
              s.deleteSelected();
            },
          },
          {
            label: "粘贴",
            icon: <ClipboardPaste size={14} />,
            shortcut: sc("paste"),
            disabled: !hasClipboard,
            onClick: () => s.pasteSelection(),
          },
          {
            label: "复制一份",
            icon: <CopyPlus size={14} />,
            shortcut: sc("duplicate"),
            disabled: locked,
            onClick: () => s.duplicateSelected(),
          },
          {
            label: "复制样式",
            icon: <Copy size={14} />,
            shortcut: sc("copyStyle"),
            onClick: () => s.copyStyle(),
          },
          {
            label: "粘贴样式",
            icon: <ClipboardPaste size={14} />,
            shortcut: sc("pasteStyle"),
            disabled: !hasStyle,
            onClick: () => s.pasteStyle(),
          },
          {
            label: "置于顶层",
            icon: <BringToFront size={14} />,
            disabled: locked,
            separatorBefore: true,
            onClick: () => s.bringToFront(),
          },
          {
            label: "上移一层",
            icon: <ArrowUp size={14} />,
            disabled: locked,
            onClick: () => s.bringForward(),
          },
          {
            label: "下移一层",
            icon: <ArrowDown size={14} />,
            disabled: locked,
            onClick: () => s.sendBackward(),
          },
          {
            label: "置于底层",
            icon: <SendToBack size={14} />,
            disabled: locked,
            onClick: () => s.sendToBack(),
          },
          {
            label: locked ? "解锁" : "锁定",
            icon: locked ? <Unlock size={14} /> : <Lock size={14} />,
            separatorBefore: true,
            onClick: () =>
              s.updateSelected((el) => {
                el.locked = !locked;
              }),
          },
          {
            label: "隐藏",
            icon: <EyeOff size={14} />,
            disabled: selCount === 0,
            onClick: () => {
              s.updateSelected((el) => {
                el.hidden = true;
              });
              s.setSelected([]);
            },
          },
          {
            label: "删除",
            icon: <Trash2 size={14} />,
            shortcut: "Delete",
            danger: true,
            disabled: locked,
            separatorBefore: true,
            onClick: () => s.deleteSelected(),
          },
        ];
      })()
    : [];

  async function pickColorAt(clientX: number, clientY: number) {
    const s = useEditor.getState();
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (clientX - rect.left - s.pan.x) / s.zoom;
    const py = (clientY - rect.top - s.pan.y) / s.zoom;
    if (px < 0 || py < 0 || px >= page.width || py >= page.height) {
      toast("请点击画布内部取色", "error");
      s.cancelEyedropper();
      return;
    }
    try {
      const dataUrl = await renderPageToDataUrl(page, s.project.assets, 1);
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = page.width;
      canvas.height = page.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("无法创建取色画布");
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(
        Math.max(0, Math.min(page.width - 1, Math.floor(px))),
        Math.max(0, Math.min(page.height - 1, Math.floor(py))),
        1,
        1,
      ).data;
      if (data[3] === 0) {
        toast("该位置是透明区域，未取到颜色", "error");
        s.cancelEyedropper();
        return;
      }
      const hex =
        "#" +
        [data[0], data[1], data[2]]
          .map((n) => n.toString(16).padStart(2, "0"))
          .join("")
          .toUpperCase();
      const target = s.pickTarget;
      s.applyPickedColor(hex);
      toast(
        target
          ? `已取色并应用：${hex}`
          : `已取色：${hex}（已复制到剪贴板）`,
        "success",
      );
    } catch (err) {
      toast(`取色失败：${(err as Error).message}`, "error");
      useEditor.getState().cancelEyedropper();
    }
  }

  const hasDraggedFiles = (e: React.DragEvent) =>
    Array.from(e.dataTransfer.types).includes("Files");
  const onFileDragEnter = (e: React.DragEvent) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    fileDragDepth.current += 1;
    setFileDragOver(true);
  };
  const onFileDragOver = (e: React.DragEvent) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };
  const onFileDragLeave = (e: React.DragEvent) => {
    if (!hasDraggedFiles(e)) return;
    fileDragDepth.current = Math.max(0, fileDragDepth.current - 1);
    if (fileDragDepth.current === 0) setFileDragOver(false);
  };
  const onFileDrop = async (e: React.DragEvent) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    fileDragDepth.current = 0;
    setFileDragOver(false);
    const allFiles = Array.from(e.dataTransfer.files);
    const imageFiles = allFiles.filter(isAllowedImage);
    if (!imageFiles.length) {
      toast("仅支持拖入 PNG / WebP / JPEG 图片", "error");
      return;
    }
    const { assets, errors } = await readFilesAsAssets(imageFiles);
    errors.forEach((message) => toast(message, "error"));
    if (!assets.length) return;
    const s = useEditor.getState();
    const rect = containerRef.current?.getBoundingClientRect();
    const dropX = (e.clientX - (rect?.left ?? 0) - s.pan.x) / s.zoom;
    const dropY = (e.clientY - (rect?.top ?? 0) - s.pan.y) / s.zoom;
    const elements = assets.map((asset, i) => {
      const el = createImageElement(asset, 0, 0);
      el.x = Math.round(dropX - el.width / 2 + (i % 6) * 24);
      el.y = Math.round(dropY - el.height / 2 + Math.floor(i / 6) * 24);
      return el;
    });
    const assetMap = Object.fromEntries(assets.map((a) => [a.id, a]));
    s.addElementsWithAssets(elements, assetMap);
    toast(`已拖入 ${elements.length} 张图片到画布`, "success");
    if (imageFiles.length < allFiles.length) {
      toast(
        `已忽略 ${allFiles.length - imageFiles.length} 个非图片文件`,
        "error",
      );
    }
  };

  const moveGuideLive = (
    axis: "v" | "h",
    index: number,
    rawValue: number,
  ) => {
    const s = useEditor.getState();
    s.beginPreview();
    const value = Math.round(rawValue * 10) / 10;
    s.applyPreview((p) => {
      const pg = getActivePage(p);
      const list = pg.guides?.[axis];
      if (list && list[index] !== undefined) list[index] = value;
    });
  };
  const endGuideDrag = (
    axis: "v" | "h",
    index: number,
    rawValue: number,
  ) => {
    const s = useEditor.getState();
    if (!s.pendingSnapshot) return;
    const value = Math.round(rawValue * 10) / 10;
    const origin = getActivePage(s.pendingSnapshot).guides?.[axis]?.[index];
    if (origin !== undefined && Math.abs(origin - value) <= 0.05) {
      s.cancelPreview();
      return;
    }
    s.applyPreview((p) => {
      const pg = getActivePage(p);
      const list = pg.guides?.[axis];
      if (list && list[index] !== undefined) list[index] = value;
    });
    s.commitPreview();
  };

  return (
    <div
      ref={containerRef}
      className="workspace"
      style={{
        cursor: tool === "eyedropper" ? "crosshair" : spaceDown ? "grab" : "default",
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPan}
      onPointerCancel={endPan}
      onContextMenu={(e) => e.preventDefault()}
      onDragEnter={onFileDragEnter}
      onDragOver={onFileDragOver}
      onDragLeave={onFileDragLeave}
      onDrop={(e) => void onFileDrop(e)}
    >
      {fileDragOver && (
        <div className="workspace-drop-overlay">
          <ImagePlus size={28} />
          <strong>释放图片以添加到画布</strong>
          <span>PNG / WebP / JPEG，可一次拖入多张</span>
        </div>
      )}
      <Stage
        width={viewportW}
        height={viewportH}
        x={pan.x}
        y={pan.y}
        scaleX={zoom}
        scaleY={zoom}
        onMouseDown={(e) => {
          if (tool === "select" && e.target === e.target.getStage()) {
            useEditor.getState().setSelected([]);
          }
        }}
        onTouchStart={(e) => {
          if (tool === "select" && e.target === e.target.getStage()) {
            useEditor.getState().setSelected([]);
          }
        }}
      >
        <Layer>
          <Rect
            x={0}
            y={0}
            width={page.width}
            height={page.height}
            fill={checkerImage ? undefined : "#FFFFFF"}
            fillPatternImage={checkerImage ?? undefined}
            fillPatternRepeat="repeat"
            shadowEnabled
            shadowColor="#000000"
            shadowBlur={40 / zoom}
            shadowOpacity={0.22}
            shadowOffsetY={6 / zoom}
            listening={false}
          />
          <PageContent
            page={page}
            assets={assets}
            interactive={tool === "select"}
            handlers={handlers}
          />
          {gridLines}
          {layoutRects.columns.length > 0 && layoutRects.rows.length > 0 && (
            <Group listening={false}>
              {layoutRects.columns.map((col) =>
                layoutRects.rows.map((row) => (
                  <Rect
                    key={`layout-${col.x}-${row.y}`}
                    x={col.x}
                    y={row.y}
                    width={col.width}
                    height={row.height}
                    fill="rgba(184,144,74,0.06)"
                    stroke="rgba(184,144,74,0.28)"
                    strokeWidth={1 / zoom}
                  />
                )),
              )}
            </Group>
          )}
          {page.safeMargin > 0 && (
            <Rect
              x={page.safeMargin}
              y={page.safeMargin}
              width={Math.max(0, page.width - page.safeMargin * 2)}
              height={Math.max(0, page.height - page.safeMargin * 2)}
              stroke="#E07A5F"
              strokeWidth={1.5 / zoom}
              dash={[8 / zoom, 6 / zoom]}
              listening={false}
            />
          )}
          {pageGuides.v.map((pos, i) => (
            <Line
              key={`page-guide-v-${i}`}
              x={pos}
              y={0}
              points={[0, worldTop, 0, worldBottom]}
              stroke="#2F9E8F"
              strokeWidth={1.5 / zoom}
              hitStrokeWidth={12 / zoom}
              draggable={tool === "select"}
              listening={tool === "select"}
              /*
               * dragBoundFunc 接收的是舞台绝对坐标。竖线保持局部 y=0 时，
               * 其绝对 y 是 pan.y 而不是 0；否则拖动会把无限参考线整体平移错位。
               */
              dragBoundFunc={(p) => ({ x: p.x, y: pan.y })}
              onDragStart={() => useEditor.getState().beginPreview()}
              onDragMove={(e) => moveGuideLive("v", i, e.target.x())}
              onDragEnd={(e) => endGuideDrag("v", i, e.target.x())}
              onDblClick={() => {
                useEditor.getState().updatePage(page.id, (pg) => {
                  pg.guides?.v.splice(i, 1);
                });
              }}
            />
          ))}
          {pageGuides.h.map((pos, i) => (
            <Line
              key={`page-guide-h-${i}`}
              x={0}
              y={pos}
              points={[worldLeft, 0, worldRight, 0]}
              stroke="#2F9E8F"
              strokeWidth={1.5 / zoom}
              hitStrokeWidth={12 / zoom}
              draggable={tool === "select"}
              listening={tool === "select"}
              dragBoundFunc={(p) => ({ x: pan.x, y: p.y })}
              onDragStart={() => useEditor.getState().beginPreview()}
              onDragMove={(e) => moveGuideLive("h", i, e.target.y())}
              onDragEnd={(e) => endGuideDrag("h", i, e.target.y())}
              onDblClick={() => {
                useEditor.getState().updatePage(page.id, (pg) => {
                  pg.guides?.h.splice(i, 1);
                });
              }}
            />
          ))}
          {guides.map((g, i) =>
            g.orientation === "v" ? (
              <Line
                key={`guide-${i}`}
                points={[g.position, worldTop, g.position, worldBottom]}
                stroke="#C9A96A"
                strokeWidth={1.5 / zoom}
                dash={[8 / zoom, 6 / zoom]}
                listening={false}
              />
            ) : (
              <Line
                key={`guide-${i}`}
                points={[worldLeft, g.position, worldRight, g.position]}
                stroke="#C9A96A"
                strokeWidth={1.5 / zoom}
                dash={[8 / zoom, 6 / zoom]}
                listening={false}
              />
            ),
          )}
          <Transformer
            ref={trRef}
            rotateEnabled
            keepRatio={
              selectedEl?.type === "image"
                ? selectedEl.aspectLocked !== false
                : false
            }
            rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
            rotationSnapTolerance={6}
            anchorSize={9 / zoom}
            anchorCornerRadius={2 / zoom}
            anchorStroke="#C9A96A"
            anchorFill="#FFFFFF"
            borderStroke="#C9A96A"
            borderStrokeWidth={1.5 / zoom}
            padding={2 / zoom}
            ignoreStroke
            boundBoxFunc={(oldBox, newBox) => {
              if (
                Math.abs(newBox.width) < 4 ||
                Math.abs(newBox.height) < 4
              ) {
                return oldBox;
              }
              return newBox;
            }}
            onTransformEnd={handleTransformEnd}
            onTransform={handleTransform}
          />
        </Layer>
      </Stage>

      {page.elements.length === 0 && (
        <div className="empty-hint">
          空白画布：从顶部工具栏添加文字、卡片或图片
        </div>
      )}

      <TextEditor />
      {menu && menuEl && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          title={`${menuEl.name || "元素"} · 快捷操作`}
          items={menuItems}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
}

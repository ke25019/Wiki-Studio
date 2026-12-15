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
  PageContent,
  type ElementHandlers,
} from "../canvas/PageContent";
import { getActivePage, useActivePage, useEditor } from "../store/editor";
import { computeSnap, type SnapGuide } from "../lib/snap";
import TextEditor from "./TextEditor";
import { computeLayoutGridRects } from "../lib/layout";
import { renderPageToDataUrl } from "../lib/exportImage";
import { toast } from "../store/toast";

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

  const containerRef = useRef<HTMLDivElement>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const registry = useRef(new Map<string, Konva.Group>());
  const [guides, setGuides] = useState<SnapGuide[]>([]);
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
      if (node) registry.current.set(id, node);
      else registry.current.delete(id);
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
  }, [selectedIds, page, zoom, tool]);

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
  }, [page, zoom]);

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
        const snap = computeSnap({
          page: pg,
          elements: pg.elements,
          movingId: id,
          x: node.x(),
          y: node.y(),
          width: el.width,
          height: el.height,
          zoom: s.zoom,
          snapEnabled: s.snapEnabled,
          showGrid: s.showGrid,
          gridSize: s.gridSize,
        });
        node.position({ x: snap.x, y: snap.y });
        setGuides(snap.guides);
      },
      onDragEnd: (id, node) => {
        setGuides([]);
        const s = useEditor.getState();
        const pg = getActivePage(s.project);
        const el = pg.elements.find((e) => e.id === id);
        if (!el) return;
        const nx = Math.round(node.x() * 10) / 10;
        const ny = Math.round(node.y() * 10) / 10;
        if (Math.abs(nx - el.x) > 0.05 || Math.abs(ny - el.y) > 0.05) {
          s.updateElement(id, (d) => {
            d.x = nx;
            d.y = ny;
          });
        }
      },
    }),
    [registerNode],
  );

  const handleTransformEnd = useCallback(() => {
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
      if (!el) return;
      const sx = node.scaleX();
      const sy = node.scaleY();
      const x = node.x();
      const y = node.y();
      const rot = node.rotation();
      node.scaleX(1);
      node.scaleY(1);
      changes.push({
        id: el.id,
        x,
        y,
        rot,
        w: Math.max(4, el.width * Math.abs(sx)),
        h: Math.max(4, el.height * Math.abs(sy)),
      });
    });
    changes.forEach((c) => {
      useEditor.getState().updateElement(c.id, (el) => {
        el.x = Math.round(c.x * 10) / 10;
        el.y = Math.round(c.y * 10) / 10;
        el.width = Math.round(c.w * 10) / 10;
        el.height = Math.round(c.h * 10) / 10;
        el.rotation = Math.round(c.rot * 10) / 10;
      });
    });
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

  const ext = 2000 / zoom;
  const layoutRects = useMemo(() => computeLayoutGridRects(page), [page]);
  const pageGuides = page.guides ?? { v: [], h: [] };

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
    >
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
              points={[0, -20 / zoom, 0, page.height + 20 / zoom]}
              stroke="#2F9E8F"
              strokeWidth={1.5 / zoom}
              hitStrokeWidth={12 / zoom}
              draggable={tool === "select"}
              listening={tool === "select"}
              dragBoundFunc={(p) => ({ x: p.x, y: 0 })}
              onDragEnd={(e) => {
                const value = Math.round(e.target.x() * 10) / 10;
                useEditor.getState().updatePage(page.id, (pg) => {
                  if (pg.guides?.v[i] !== undefined) pg.guides.v[i] = value;
                });
              }}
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
              points={[-20 / zoom, 0, page.width + 20 / zoom, 0]}
              stroke="#2F9E8F"
              strokeWidth={1.5 / zoom}
              hitStrokeWidth={12 / zoom}
              draggable={tool === "select"}
              listening={tool === "select"}
              dragBoundFunc={(p) => ({ x: 0, y: p.y })}
              onDragEnd={(e) => {
                const value = Math.round(e.target.y() * 10) / 10;
                useEditor.getState().updatePage(page.id, (pg) => {
                  if (pg.guides?.h[i] !== undefined) pg.guides.h[i] = value;
                });
              }}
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
                points={[g.position, -ext, g.position, page.height + ext]}
                stroke="#C9A96A"
                strokeWidth={1.5 / zoom}
                dash={[8 / zoom, 6 / zoom]}
                listening={false}
              />
            ) : (
              <Line
                key={`guide-${i}`}
                points={[-ext, g.position, page.width + ext, g.position]}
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
          />
        </Layer>
      </Stage>

      {page.elements.length === 0 && (
        <div className="empty-hint">
          空白画布：从顶部工具栏添加文字、卡片或图片
        </div>
      )}

      <TextEditor />
    </div>
  );
}

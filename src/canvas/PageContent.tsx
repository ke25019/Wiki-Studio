import React, { useEffect, useMemo, useRef } from "react";
import Konva from "konva";
import {
  Ellipse,
  Group,
  Image as KImage,
  Layer,
  Rect,
  Stage,
  Text as KText,
} from "react-konva";
import {
  Asset,
  CornerRadius,
  Element,
  ImageElement,
  Page,
  PageBackground,
  ShadowStyle,
  ShapeElement,
  TextElement,
} from "../types";
import { layoutTextBlock } from "../lib/textLayout";
import { withAlpha } from "../lib/color";
import { useAssetImage } from "../lib/useAssetImage";

export type ElementHandlers = {
  onSelect?: (id: string, evt: MouseEvent | TouchEvent) => void;
  onDoubleClick?: (id: string) => void;
  onDragStart?: (id: string) => void;
  onDragMove?: (id: string, node: Konva.Group) => void;
  onDragEnd?: (id: string, node: Konva.Group) => void;
  registerNode?: (id: string, node: Konva.Group | null) => void;
};

export type PageContentProps = {
  page: Page;
  assets: Record<string, Asset>;
  interactive?: boolean;
  handlers?: ElementHandlers;
};

function clampRadius(r: CornerRadius, w: number, h: number) {
  const max = Math.min(w, h) / 2;
  return [
    Math.min(r.tl, max),
    Math.min(r.tr, max),
    Math.min(r.br, max),
    Math.min(r.bl, max),
  ];
}

function shadowProps(s: ShadowStyle) {
  if (!s.enabled) return { shadowEnabled: false };
  return {
    shadowEnabled: true,
    shadowColor: s.color,
    shadowBlur: s.blur,
    shadowOffsetX: s.offsetX,
    shadowOffsetY: s.offsetY,
    shadowOpacity: s.opacity,
  };
}

function roundedRectPath(
  ctx: Konva.Context,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number[],
) {
  const [tl, tr, br, bl] = radius;
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  if (tr > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  if (br > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  if (bl > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  if (tl > 0) ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

/* --------------------------- 背景图片布局计算 --------------------------- */

export type BgImageLayout = {
  asset: Asset;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
};

export function getBackgroundImageLayout(
  page: Page,
  assets: Record<string, Asset>,
): BgImageLayout | null {
  const bg = page.background;
  if (bg.type !== "image") return null;
  const asset = assets[bg.assetId];
  if (!asset) return null;
  const iw = asset.width;
  const ih = asset.height;
  if (!iw || !ih) return null;
  let scale = 1;
  let x = 0;
  let y = 0;
  if (bg.fit === "contain") {
    scale = Math.min(page.width / iw, page.height / ih);
    x = (page.width - iw * scale) / 2;
    y = (page.height - ih * scale) / 2;
  } else if (bg.fit === "cover") {
    scale = Math.max(page.width / iw, page.height / ih);
    x = (page.width - iw * scale) / 2;
    y = (page.height - ih * scale) / 2;
  } else {
    const base = Math.min(page.width / iw, page.height / ih);
    scale = base * bg.scale;
    x = (page.width - iw * scale) / 2 + bg.x;
    y = (page.height - ih * scale) / 2 + bg.y;
  }
  return {
    asset,
    x,
    y,
    width: iw * scale,
    height: ih * scale,
    opacity: bg.opacity,
  };
}

/* ------------------------------ 背景节点 ------------------------------ */

export const PageBackgroundNode = React.memo(function PageBackgroundNode({
  page,
  assets,
}: {
  page: Page;
  assets: Record<string, Asset>;
}) {
  const bg: PageBackground = page.background;
  const layout = getBackgroundImageLayout(page, assets);
  const image = useAssetImage(layout?.asset);

  if (bg.type === "color") {
    return (
      <Rect
        x={0}
        y={0}
        width={page.width}
        height={page.height}
        fill={withAlpha(bg.color, bg.opacity)}
        listening={false}
      />
    );
  }
  if (bg.type === "image" && layout && image) {
    return (
      <Group
        listening={false}
        clipX={0}
        clipY={0}
        clipWidth={page.width}
        clipHeight={page.height}
      >
        <KImage
          image={image}
          x={layout.x}
          y={layout.y}
          width={layout.width}
          height={layout.height}
          opacity={layout.opacity}
        />
      </Group>
    );
  }
  return null;
});

/* --------------------------- 卡片背景模糊层 --------------------------- */

function BackdropBlurLayer({
  el,
  page,
  assets,
}: {
  el: TextElement;
  page: Page;
  assets: Record<string, Asset>;
}) {
  const layout = getBackgroundImageLayout(page, assets);
  const image = useAssetImage(layout?.asset);
  const imageRef = useRef<Konva.Image>(null);
  const radius = useMemo(
    () => clampRadius(el.cornerRadius, el.width, el.height),
    [el.cornerRadius, el.width, el.height],
  );

  useEffect(() => {
    const node = imageRef.current;
    if (!node) return;
    if (image && layout) {
      node.cache({ pixelRatio: 1 });
      node.filters([Konva.Filters.Blur]);
      node.blurRadius(Math.max(1, el.backdropBlur * 2));
      node.getLayer()?.batchDraw();
    } else {
      node.clearCache();
    }
  }, [
    image,
    layout?.x,
    layout?.y,
    layout?.width,
    layout?.height,
    el.backdropBlur,
    el.width,
    el.height,
  ]);

  if (!image || !layout) return null;
  return (
    <Group
      listening={false}
      clipFunc={(ctx) =>
        roundedRectPath(ctx, 0, 0, el.width, el.height, radius)
      }
    >
      <KImage
        ref={imageRef}
        image={image}
        x={layout.x - el.x}
        y={layout.y - el.y}
        width={layout.width}
        height={layout.height}
      />
    </Group>
  );
}

/* ------------------------------ 文本节点 ------------------------------ */

const TextBody = React.memo(function TextBody({
  el,
  page,
  assets,
}: {
  el: TextElement;
  page: Page;
  assets: Record<string, Asset>;
}) {
  const innerW = Math.max(1, el.width - el.paddingLeft - el.paddingRight);
  const innerH = Math.max(0, el.height - el.paddingTop - el.paddingBottom);
  const block = useMemo(
    () => layoutTextBlock(el.paragraphs, innerW),
    [el.paragraphs, innerW],
  );

  let startY = el.paddingTop;
  if (el.verticalAlign === "middle") {
    startY += Math.max(0, (innerH - block.totalHeight) / 2);
  } else if (el.verticalAlign === "bottom") {
    startY += Math.max(0, innerH - block.totalHeight);
  }

  const radius = clampRadius(el.cornerRadius, el.width, el.height);
  const fill = withAlpha(el.fill, el.fillOpacity);
  const stroke = withAlpha(el.borderColor, el.borderOpacity);
  const shadow = shadowProps(el.shadow);
  const hasBlur = el.backdropBlur > 0 && page.background.type === "image";

  return (
    <>
      {hasBlur ? (
        <>
          <Rect
            x={0}
            y={0}
            width={el.width}
            height={el.height}
            fill={fill}
            cornerRadius={radius}
            {...shadow}
            listening={false}
          />
          <BackdropBlurLayer el={el} page={page} assets={assets} />
          <Rect
            x={0}
            y={0}
            width={el.width}
            height={el.height}
            fill={fill}
            cornerRadius={radius}
            listening={false}
          />
        </>
      ) : (
        <Rect
          x={0}
          y={0}
          width={el.width}
          height={el.height}
          fill={fill}
          cornerRadius={radius}
          {...shadow}
          listening={false}
        />
      )}
      {el.borderWidth > 0 && (
        <Rect
          x={0}
          y={0}
          width={el.width}
          height={el.height}
          stroke={stroke}
          strokeWidth={el.borderWidth}
          cornerRadius={radius}
          listening={false}
        />
      )}
      <Group
        x={el.paddingLeft}
        y={el.paddingTop}
        clipX={0}
        clipY={0}
        clipWidth={innerW}
        clipHeight={innerH}
        listening={false}
      >
        {block.paragraphs.map(({ paragraph, layout, y }) => {
          const lineH = paragraph.fontSize * paragraph.lineHeight;
          return (
            <React.Fragment key={paragraph.id}>
              {layout.lines.map((line, i) => (
                <KText
                  key={i}
                  text={line.text}
                  x={line.x}
                  y={startY - el.paddingTop + y + i * lineH}
                  width={Math.max(1, innerW)}
                  height={lineH}
                  fontSize={paragraph.fontSize}
                  fontFamily={`"${paragraph.fontFamily}"`}
                  fontStyle={
                    paragraph.fontWeight === 400
                      ? "normal"
                      : String(paragraph.fontWeight)
                  }
                  fill={paragraph.color}
                  opacity={paragraph.opacity}
                  verticalAlign="middle"
                  lineHeight={1}
                  wrap="none"
                  listening={false}
                />
              ))}
            </React.Fragment>
          );
        })}
      </Group>
    </>
  );
});

/* ------------------------------ 图片节点 ------------------------------ */

function ImageVisual({
  el,
  assets,
}: {
  el: ImageElement;
  assets: Record<string, Asset>;
}) {
  const asset = assets[el.assetId];
  const image = useAssetImage(asset);
  const imageRef = useRef<Konva.Image>(null);
  const radius = clampRadius(el.cornerRadius, el.width, el.height);
  const shadow = shadowProps(el.shadow);

  const hasFilters =
    el.brightness !== 1 ||
    el.contrast !== 1 ||
    el.saturation !== 1 ||
    el.blur > 0;

  useEffect(() => {
    const node = imageRef.current;
    if (!node) return;
    if (!image) return;
    if (hasFilters) {
      const filters: Array<(imageData: ImageData) => void> = [];
      if (el.brightness !== 1) filters.push(Konva.Filters.Brighten);
      if (el.contrast !== 1) filters.push(Konva.Filters.Contrast);
      if (el.saturation !== 1) filters.push(Konva.Filters.HSL);
      if (el.blur > 0) filters.push(Konva.Filters.Blur);
      node.cache({ pixelRatio: 1 });
      node.filters(filters);
      node.brightness(el.brightness - 1);
      node.contrast((el.contrast - 1) * 100);
      node.saturation(Math.log2(Math.max(0.01, el.saturation)));
      if (el.blur > 0) node.blurRadius(el.blur);
      node.getLayer()?.batchDraw();
    } else {
      node.clearCache();
      node.filters([]);
    }
  }, [
    image,
    el.brightness,
    el.contrast,
    el.saturation,
    el.blur,
    el.width,
    el.height,
    el.fit,
    el.assetId,
  ]);

  if (!image || !asset) return null;

  const iw = asset.width;
  const ih = asset.height;
  const w = el.width;
  const h = el.height;

  if (el.fit === "cover") {
    const s = Math.max(w / iw, h / ih);
    const cw = w / s;
    const ch = h / s;
    return (
      <KImage
        ref={imageRef}
        image={image}
        x={0}
        y={0}
        width={w}
        height={h}
        cropX={(iw - cw) / 2}
        cropY={(ih - ch) / 2}
        cropWidth={cw}
        cropHeight={ch}
        cornerRadius={radius}
        {...shadow}
        listening={false}
      />
    );
  }
  let dw = w;
  let dh = h;
  let dx = 0;
  let dy = 0;
  if (el.fit === "contain") {
    const s = Math.min(w / iw, h / ih);
    dw = iw * s;
    dh = ih * s;
    dx = (w - dw) / 2;
    dy = (h - dh) / 2;
  }
  return (
    <KImage
      ref={imageRef}
      image={image}
      x={dx}
      y={dy}
      width={dw}
      height={dh}
      cornerRadius={radius}
      {...shadow}
      listening={false}
    />
  );
}

/* ------------------------------ 形状节点 ------------------------------ */

function ShapeVisual({ el }: { el: ShapeElement }) {
  const radius = clampRadius(el.cornerRadius, el.width, el.height);
  const fill = withAlpha(el.fill, el.fillOpacity);
  const stroke = withAlpha(el.borderColor, el.borderOpacity);
  const shadow = shadowProps(el.shadow);
  if (el.shape === "ellipse") {
    return (
      <Ellipse
        x={el.width / 2}
        y={el.height / 2}
        radiusX={el.width / 2}
        radiusY={el.height / 2}
        fill={fill}
        stroke={el.borderWidth > 0 ? stroke : undefined}
        strokeWidth={el.borderWidth}
        {...shadow}
        listening={false}
      />
    );
  }
  return (
    <Rect
      x={0}
      y={0}
      width={el.width}
      height={el.height}
      fill={fill}
      stroke={el.borderWidth > 0 ? stroke : undefined}
      strokeWidth={el.borderWidth}
      cornerRadius={radius}
      {...shadow}
      listening={false}
    />
  );
}

/* ------------------------------ 元素包装 ------------------------------ */

const ElementView = React.memo(function ElementView({
  el,
  page,
  assets,
  interactive,
  handlers,
}: {
  el: Element;
  page: Page;
  assets: Record<string, Asset>;
  interactive?: boolean;
  handlers?: ElementHandlers;
}) {
  const groupRef = useRef<Konva.Group>(null);
  const register = handlers?.registerNode;

  useEffect(() => {
    if (!register) return;
    register(el.id, groupRef.current);
    return () => register(el.id, null);
  }, [el.id, register]);

  if (el.hidden) return null;

  return (
    <Group
      ref={groupRef}
      id={el.id}
      x={el.x}
      y={el.y}
      rotation={el.rotation}
      opacity={el.opacity}
      draggable={!!interactive && !el.locked}
      listening={!!interactive}
      onMouseDown={(e) => {
        if (!interactive || el.locked) return;
        e.cancelBubble = true;
        handlers?.onSelect?.(el.id, e.evt);
      }}
      onTouchStart={(e) => {
        if (!interactive || el.locked) return;
        e.cancelBubble = true;
        handlers?.onSelect?.(el.id, e.evt);
      }}
      onDblClick={(e) => {
        if (!interactive || el.locked) return;
        e.cancelBubble = true;
        handlers?.onDoubleClick?.(el.id);
      }}
      onDblTap={(e) => {
        if (!interactive || el.locked) return;
        e.cancelBubble = true;
        handlers?.onDoubleClick?.(el.id);
      }}
      onDragStart={() => handlers?.onDragStart?.(el.id)}
      onDragMove={(e) =>
        handlers?.onDragMove?.(el.id, e.target as Konva.Group)
      }
      onDragEnd={(e) => handlers?.onDragEnd?.(el.id, e.target as Konva.Group)}
    >
      {el.type === "text" && (
        <TextBody el={el} page={page} assets={assets} />
      )}
      {el.type === "image" && (
        <>
          <ImageVisual el={el} assets={assets} />
          <Rect
            x={0}
            y={0}
            width={el.width}
            height={el.height}
            fill="rgba(0,0,0,0.001)"
            listening={!!interactive}
          />
        </>
      )}
      {el.type === "shape" && <ShapeVisual el={el} />}
      {el.type === "text" && (
        <Rect
          x={0}
          y={0}
          width={el.width}
          height={el.height}
          fill="rgba(0,0,0,0.001)"
          listening={!!interactive}
        />
      )}
    </Group>
  );
});

/* ------------------------------ 页面内容 ------------------------------ */

export const PageContent = React.memo(function PageContent({
  page,
  assets,
  interactive,
  handlers,
}: PageContentProps) {
  return (
    <>
      <PageBackgroundNode page={page} assets={assets} />
      {page.elements.map((el) => (
        <ElementView
          key={el.id}
          el={el}
          page={page}
          assets={assets}
          interactive={interactive}
          handlers={handlers}
        />
      ))}
    </>
  );
});

/* ------------------------------ 导出渲染 ------------------------------ */

export function ExportStage({
  page,
  assets,
  onReady,
}: {
  page: Page;
  assets: Record<string, Asset>;
  onReady: (stage: Konva.Stage) => void;
}) {
  const stageRef = useRef<Konva.Stage>(null);
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (stageRef.current) onReady(stageRef.current);
    }, 120);
    return () => window.clearTimeout(t);
  }, [page, assets, onReady]);
  return (
    <Stage
      ref={stageRef}
      width={page.width}
      height={page.height}
      listening={false}
    >
      <Layer listening={false}>
        <PageContent page={page} assets={assets} />
      </Layer>
    </Stage>
  );
}

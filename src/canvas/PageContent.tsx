import React, { useEffect, useMemo, useRef } from "react";
import Konva from "konva";
import {
  Ellipse,
  Group,
  Image as KImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text as KText,
} from "react-konva";
import {
  Asset,
  CornerRadius,
  Element,
  ImageElement,
  ImageMask,
  Page,
  PageBackground,
  ShadowStyle,
  ShapeElement,
  TextElement,
} from "../types";
import { layoutTextBlock } from "../lib/textLayout";
import { withAlpha } from "../lib/color";
import { useAssetImage } from "../lib/useAssetImage";
import { CARD_FILL } from "../lib/defaults";

export type ElementHandlers = {
  onSelect?: (id: string, evt: MouseEvent | TouchEvent) => void;
  onDoubleClick?: (id: string) => void;
  onContextMenu?: (id: string, evt: MouseEvent) => void;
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

function maskPolygonPoints(mask: ImageMask, w: number, h: number): number[] {
  if (mask === "diamond") {
    return [w / 2, 0, w, h / 2, w / 2, h, 0, h / 2];
  }
  if (mask === "triangle") {
    return [w / 2, 0, w, h, 0, h];
  }
  if (mask === "star") {
    const points: number[] = [];
    const cx = w / 2;
    const cy = h / 2;
    const outerX = w / 2;
    const outerY = h / 2;
    const inner = 0.42;
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const k = i % 2 === 0 ? 1 : inner;
      points.push(cx + Math.cos(angle) * outerX * k, cy + Math.sin(angle) * outerY * k);
    }
    return points;
  }
  return [];
}

function drawMaskPath(
  ctx: Konva.Context,
  w: number,
  h: number,
  mask: ImageMask,
  radius: number[],
) {
  ctx.beginPath();
  if (mask === "ellipse") {
    ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2, false);
    ctx.closePath();
    return;
  }
  if (mask === "rounded") {
    roundedRectPath(ctx, 0, 0, w, h, radius);
    return;
  }
  const points = maskPolygonPoints(mask, w, h);
  if (points.length >= 4) {
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) {
      ctx.lineTo(points[i], points[i + 1]);
    }
    ctx.closePath();
  } else {
    ctx.rect(0, 0, w, h);
  }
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
          return (
            <React.Fragment key={paragraph.id}>
              {layout.lines.map((line, i) => (
                <React.Fragment key={i}>
                  {line.segments.map((segment, j) => (
                    <KText
                      key={j}
                      text={segment.text}
                      x={segment.x}
                      y={startY - el.paddingTop + y + line.y}
                      width={Math.max(1, segment.width + 1)}
                      height={line.height}
                      fontSize={segment.style.fontSize}
                      fontFamily={`"${segment.style.fontFamily}"`}
                      fontStyle={`${segment.style.italic ? "italic " : ""}${segment.style.fontWeight}`.trim()}
                      textDecoration={
                        segment.style.underline ? "underline" : undefined
                      }
                      fill={segment.style.color}
                      opacity={segment.style.opacity}
                      verticalAlign="middle"
                      lineHeight={1}
                      wrap="none"
                      listening={false}
                    />
                  ))}
                </React.Fragment>
              ))}
            </React.Fragment>
          );
        })}
      </Group>
    </>
  );
});

/* ------------------------------ 图片节点 ------------------------------ */

function ImageLayer({
  el,
  assets,
  width,
  height,
  shadow,
}: {
  el: ImageElement;
  assets: Record<string, Asset>;
  width: number;
  height: number;
  shadow?: ReturnType<typeof shadowProps>;
}) {
  const asset = assets[el.assetId];
  const image = useAssetImage(asset);
  const imageRef = useRef<Konva.Image>(null);
  const radius = clampRadius(el.cornerRadius, width, height);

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
    width,
    height,
    el.fit,
    el.assetId,
    el.crop?.x,
    el.crop?.y,
    el.crop?.width,
    el.crop?.height,
  ]);

  if (!image || !asset) return null;

  const iw = asset.width;
  const ih = asset.height;
  const w = width;
  const h = height;
  const mask: ImageMask = el.mask ?? "none";
  const crop = el.crop ?? { x: 0, y: 0, width: 1, height: 1 };
  const sx = Math.max(0, Math.min(Math.max(0, iw - 1), crop.x * iw));
  const sy = Math.max(0, Math.min(Math.max(0, ih - 1), crop.y * ih));
  const sw = Math.max(1, Math.min(iw - sx, Math.max(0.01, crop.width || 1) * iw));
  const sh = Math.max(1, Math.min(ih - sy, Math.max(0.01, crop.height || 1) * ih));

  let geometry = {
    x: 0,
    y: 0,
    width: w,
    height: h,
    cropX: sx,
    cropY: sy,
    cropWidth: sw,
    cropHeight: sh,
  };
  if (el.fit === "cover") {
    const s = Math.max(w / sw, h / sh);
    const cw = w / s;
    const ch = h / s;
    geometry = {
      x: 0,
      y: 0,
      width: w,
      height: h,
      cropX: sx + (sw - cw) / 2,
      cropY: sy + (sh - ch) / 2,
      cropWidth: cw,
      cropHeight: ch,
    };
  } else if (el.fit === "contain") {
    const s = Math.min(w / sw, h / sh);
    const dw = sw * s;
    const dh = sh * s;
    geometry = {
      x: (w - dw) / 2,
      y: (h - dh) / 2,
      width: dw,
      height: dh,
      cropX: sx,
      cropY: sy,
      cropWidth: sw,
      cropHeight: sh,
    };
  }

  const imageNode = (
    <KImage
      ref={imageRef}
      image={image}
      {...geometry}
      cornerRadius={mask === "none" ? radius : undefined}
      {...(mask === "none" ? shadow ?? {} : {})}
      listening={false}
    />
  );

  if (mask === "none") return imageNode;

  return (
    <Group
      listening={false}
      clipFunc={(ctx) => drawMaskPath(ctx, w, h, mask, radius)}
    >
      {imageNode}
    </Group>
  );
}

function ImageVisual({
  el,
  assets,
}: {
  el: ImageElement;
  assets: Record<string, Asset>;
}) {
  const w = Math.max(1, el.width);
  const h = Math.max(1, el.height);
  const padLeft = Math.max(0, el.paddingLeft ?? 0);
  const padRight = Math.max(0, el.paddingRight ?? 0);
  const padTop = Math.max(0, el.paddingTop ?? 0);
  const padBottom = Math.max(0, el.paddingBottom ?? 0);
  const innerW = Math.max(1, w - padLeft - padRight);
  const innerH = Math.max(1, h - padTop - padBottom);
  const radius = clampRadius(el.cornerRadius, w, h);
  const shadow = shadowProps(el.shadow);
  const fillOpacity = Math.max(0, el.fillOpacity ?? 0);
  const hasFrame = fillOpacity > 0 || padLeft + padRight + padTop + padBottom > 0;
  const stroke = withAlpha(el.borderColor, el.borderOpacity);
  const mask: ImageMask = el.mask ?? "none";

  const backgroundNode =
    fillOpacity > 0 ? (
      <Rect
        x={0}
        y={0}
        width={w}
        height={h}
        fill={withAlpha(el.fill ?? CARD_FILL, fillOpacity)}
        cornerRadius={radius}
        {...shadow}
        listening={false}
      />
    ) : null;

  const imageNode = (
    <Group x={padLeft} y={padTop} listening={false}>
      <ImageLayer
        el={el}
        assets={assets}
        width={innerW}
        height={innerH}
        shadow={fillOpacity > 0 ? undefined : shadow}
      />
    </Group>
  );

  if (hasFrame) {
    return (
      <>
        {backgroundNode}
        {imageNode}
        {el.borderWidth > 0 && (
          <Rect
            x={0}
            y={0}
            width={w}
            height={h}
            stroke={stroke}
            strokeWidth={el.borderWidth}
            cornerRadius={radius}
            listening={false}
          />
        )}
      </>
    );
  }

  let legacyBorder: React.ReactNode = null;
  if (el.borderWidth > 0) {
    if (mask === "none") {
      legacyBorder = (
        <Rect
          x={0}
          y={0}
          width={w}
          height={h}
          stroke={stroke}
          strokeWidth={el.borderWidth}
          cornerRadius={radius}
          listening={false}
        />
      );
    } else if (mask === "ellipse") {
      legacyBorder = (
        <Ellipse
          x={w / 2}
          y={h / 2}
          radiusX={w / 2}
          radiusY={h / 2}
          stroke={stroke}
          strokeWidth={el.borderWidth}
          listening={false}
        />
      );
    } else if (mask === "rounded") {
      legacyBorder = (
        <Rect
          x={0}
          y={0}
          width={w}
          height={h}
          cornerRadius={radius}
          stroke={stroke}
          strokeWidth={el.borderWidth}
          listening={false}
        />
      );
    } else {
      legacyBorder = (
        <Line
          points={maskPolygonPoints(mask, w, h)}
          closed
          stroke={stroke}
          strokeWidth={el.borderWidth}
          listening={false}
        />
      );
    }
  }
  return (
    <>
      {imageNode}
      {legacyBorder}
    </>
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
      x={el.x + el.width / 2}
      y={el.y + el.height / 2}
      offsetX={el.width / 2}
      offsetY={el.height / 2}
      width={el.width}
      height={el.height}
      rotation={el.rotation}
      opacity={el.type === "image" ? el.opacity : 1}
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
      onContextMenu={(e) => {
        if (!interactive) return;
        e.cancelBubble = true;
        e.evt.preventDefault();
        handlers?.onContextMenu?.(el.id, e.evt as MouseEvent);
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

import { Element, Page } from "../types";
import { computeLayoutSnapLines } from "./layout";

export type SnapGuide = { orientation: "v" | "h"; position: number };

type SnapInput = {
  page: Page;
  elements: Element[];
  movingId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zoom: number;
  snapEnabled: boolean;
  showGrid: boolean;
  gridSize: number;
};

type SnapOutput = {
  x: number;
  y: number;
  guides: SnapGuide[];
};

function nearest(
  deltas: { delta: number; target: number }[],
  threshold: number,
): { delta: number; target: number } | null {
  let best: { delta: number; target: number } | null = null;
  for (const d of deltas) {
    if (Math.abs(d.delta) <= threshold) {
      if (!best || Math.abs(d.delta) < Math.abs(best.delta)) best = d;
    }
  }
  return best;
}

export function computeSnap(input: SnapInput): SnapOutput {
  const {
    page,
    elements,
    movingId,
    width,
    height,
    zoom,
    snapEnabled,
    showGrid,
    gridSize,
  } = input;
  let x = input.x;
  let y = input.y;
  const guides: SnapGuide[] = [];
  if (!snapEnabled) return { x, y, guides };

  const threshold = 8 / Math.max(zoom, 0.01);
  const others = elements.filter(
    (e) => e.id !== movingId && !e.hidden,
  );

  // X 轴：画布边缘 / 画布中心 / 其他元素边缘与中心
  const xTargets: number[] = [0, page.width / 2, page.width];
  const layoutLines = computeLayoutSnapLines(page);
  xTargets.push(...layoutLines.xs);
  others.forEach((e) => {
    xTargets.push(e.x, e.x + e.width / 2, e.x + e.width);
  });
  const movingX: number[] = [x, x + width / 2, x + width];
  const xDeltas: { delta: number; target: number }[] = [];
  movingX.forEach((m) => {
    xTargets.forEach((t) => {
      xDeltas.push({ delta: t - m, target: t });
    });
  });
  let xBest = nearest(xDeltas, threshold);
  if (showGrid && gridSize > 0) {
    const g = Math.round(x / gridSize) * gridSize;
    const d = { delta: g - x, target: g };
    if (
      Math.abs(d.delta) <= threshold &&
      (!xBest || Math.abs(d.delta) < Math.abs(xBest.delta))
    ) {
      xBest = d;
    }
  }
  if (xBest) {
    x += xBest.delta;
    guides.push({ orientation: "v", position: xBest.target });
  }

  // Y 轴
  const yTargets: number[] = [0, page.height / 2, page.height];
  yTargets.push(...layoutLines.ys);
  others.forEach((e) => {
    yTargets.push(e.y, e.y + e.height / 2, e.y + e.height);
  });
  const movingY = [y, y + height / 2, y + height];
  const yDeltas: { delta: number; target: number }[] = [];
  movingY.forEach((m) => {
    yTargets.forEach((t) => {
      yDeltas.push({ delta: t - m, target: t });
    });
  });
  let yBest = nearest(yDeltas, threshold);
  if (showGrid && gridSize > 0) {
    const g = Math.round(y / gridSize) * gridSize;
    const d = { delta: g - y, target: g };
    if (
      Math.abs(d.delta) <= threshold &&
      (!yBest || Math.abs(d.delta) < Math.abs(yBest.delta))
    ) {
      yBest = d;
    }
  }
  if (yBest) {
    y += yBest.delta;
    guides.push({ orientation: "h", position: yBest.target });
  }

  // 等距分布吸附：在左右（或上下）两个邻居之间居中
  const leftNeighbors = others
    .filter((e) => e.x + e.width <= x)
    .sort((a, b) => b.x + b.width - (a.x + a.width));
  const rightNeighbors = others
    .filter((e) => e.x >= x + width)
    .sort((a, b) => a.x - b.x);
  if (leftNeighbors.length && rightNeighbors.length) {
    const l = leftNeighbors[0];
    const r = rightNeighbors[0];
    const desired = (l.x + l.width + r.x - width) / 2;
    if (Math.abs(desired - x) <= threshold && desired !== x) {
      x = desired;
    }
  }
  const topNeighbors = others
    .filter((e) => e.y + e.height <= y)
    .sort((a, b) => b.y + b.height - (a.y + a.height));
  const bottomNeighbors = others
    .filter((e) => e.y >= y + height)
    .sort((a, b) => a.y - b.y);
  if (topNeighbors.length && bottomNeighbors.length) {
    const t = topNeighbors[0];
    const b = bottomNeighbors[0];
    const desired = (t.y + t.height + b.y - height) / 2;
    if (Math.abs(desired - y) <= threshold && desired !== y) {
      y = desired;
    }
  }

  return { x, y, guides };
}

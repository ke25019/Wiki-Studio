import { Page } from "../types";

export type LayoutGridRects = {
  columns: { x: number; width: number }[];
  rows: { y: number; height: number }[];
};

export function computeLayoutGridRects(page: Page): LayoutGridRects {
  const grid = page.layoutGrid;
  if (!grid || !grid.enabled) return { columns: [], rows: [] };
  const cols = Math.max(1, Math.floor(grid.columns));
  const rows = Math.max(1, Math.floor(grid.rows));
  const margin = Math.max(0, grid.margin);
  const gutter = Math.max(0, grid.gutter);
  const innerW = page.width - margin * 2;
  const innerH = page.height - margin * 2;
  const colW = (innerW - gutter * (cols - 1)) / cols;
  const rowH = (innerH - gutter * (rows - 1)) / rows;
  if (colW <= 0 || rowH <= 0) return { columns: [], rows: [] };
  return {
    columns: Array.from({ length: cols }, (_, i) => ({
      x: margin + i * (colW + gutter),
      width: colW,
    })),
    rows: Array.from({ length: rows }, (_, i) => ({
      y: margin + i * (rowH + gutter),
      height: rowH,
    })),
  };
}

/** 用于智能吸附的网格线与安全边距线 */
export function computeLayoutSnapLines(page: Page): {
  xs: number[];
  ys: number[];
} {
  const xs: number[] = [];
  const ys: number[] = [];
  const grid = computeLayoutGridRects(page);
  grid.columns.forEach((c) => {
    xs.push(c.x, c.x + c.width / 2, c.x + c.width);
  });
  grid.rows.forEach((r) => {
    ys.push(r.y, r.y + r.height / 2, r.y + r.height);
  });
  const guides = page.guides ?? { v: [], h: [] };
  guides.v?.forEach((v) => xs.push(v));
  guides.h?.forEach((h) => ys.push(h));
  if (page.safeMargin > 0) {
    xs.push(page.safeMargin, page.width - page.safeMargin);
    ys.push(page.safeMargin, page.height - page.safeMargin);
  }
  return { xs, ys };
}

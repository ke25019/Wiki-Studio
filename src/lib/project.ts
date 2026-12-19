import { Project } from "../types";
import { ensurePageDefaults } from "./defaults";

export function isValidProject(raw: unknown): raw is Project {
  const p = raw as Partial<Project> | null;
  return !!(
    p &&
    p.format === "wikistudio" &&
    Array.isArray(p.pages) &&
    p.pages.length > 0 &&
    p.pages.every(
      (pg) =>
        pg &&
        typeof pg.id === "string" &&
        typeof pg.width === "number" &&
        typeof pg.height === "number" &&
        Array.isArray(pg.elements),
    ) &&
    p.assets &&
    typeof p.assets === "object"
  );
}

/**
 * 统一整理工程数据，兼容旧工程：
 * - 补齐页面和元素的新字段
 * - 文字统一为一个可含换行的富文本段落，字符范围样式保存在 runs 中
 */
export function normalizeProject(raw: unknown, name: string): Project {
  const p = raw as Project;
  if (!p.id) p.id = `proj_${Date.now()}`;
  if (!p.name) p.name = name.replace(/\.wikistudio$/i, "");
  if (!p.mode) p.mode = p.pages.length > 1 ? "multi" : "single";
  if (!p.pages.some((pg) => pg.id === p.activePageId)) {
    p.activePageId = p.pages[0].id;
  }
  p.pages.forEach((pg) => {
    if (!pg.background) {
      pg.background = { type: "color", color: "#FFFFFF", opacity: 1 };
    }
    ensurePageDefaults(pg);
    pg.elements.forEach((el) => {
      if (el.locked === undefined) el.locked = false;
      if (el.hidden === undefined) el.hidden = false;
      if (el.opacity === undefined) el.opacity = 1;
      if (el.rotation === undefined) el.rotation = 0;
    });
  });
  return p;
}

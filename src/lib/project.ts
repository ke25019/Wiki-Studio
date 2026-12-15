import { Project, TextParagraph } from "../types";
import { createParagraph, ensurePageDefaults } from "./defaults";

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
 * - 文本框 / 卡片只保留一个文本块，旧版多段落的文字以换行合并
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
      if (el.type !== "text") return;
      const source = Array.isArray(el.paragraphs) ? el.paragraphs : [];
      if (!source.length) {
        el.paragraphs = [createParagraph({ text: "", spaceAfter: 0 })];
        return;
      }
      const normalized: TextParagraph[] = source.map((para) =>
        createParagraph({
          ...para,
          id: para.id || createParagraph().id,
          spaceAfter: 0,
        }),
      );
      const first = normalized[0];
      el.paragraphs = [
        {
          ...first,
          text: normalized.map((para) => para.text ?? "").join("\n"),
          spaceAfter: 0,
        },
      ];
    });
  });
  return p;
}

/** 将文本框统一成单文本块（不改变外部传入的对象） */
export function flattenTextParagraphs(el: {
  paragraphs?: TextParagraph[];
}): TextParagraph[] {
  const source = Array.isArray(el.paragraphs) ? el.paragraphs : [];
  if (source.length <= 1) {
    return source.length
      ? [{ ...source[0], spaceAfter: 0 }]
      : [createParagraph({ text: "", spaceAfter: 0 })];
  }
  const first = source[0];
  return [
    {
      ...first,
      text: source.map((para) => para.text ?? "").join("\n"),
      spaceAfter: 0,
    },
  ];
}

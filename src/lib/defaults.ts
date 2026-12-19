import {
  Asset,
  CornerRadius,
  Element,
  ImageElement,
  Page,
  Project,
  ShadowStyle,
  ShapeElement,
  TemplateItem,
  TextElement,
  TextParagraph,
  TextRole,
} from "../types";
import { paragraphsToRichParagraph } from "./richText";

export const uid = (prefix = "id") =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

export const FONT_FAMILIES = [
  "Microsoft YaHei",
  "Microsoft YaHei UI",
  "SimSun",
  "SimHei",
  "KaiTi",
  "FangSong",
  "DengXian",
  "Noto Sans SC",
  "Source Han Sans SC",
  "Arial",
  "Segoe UI",
  "Georgia",
  "Times New Roman",
];

export const DEFAULT_FONT = "Microsoft YaHei";

export const CARD_FILL = "#F0EBDD";
export const TEXT_COLOR = "#2F3E4E";
export const ACCENT_COLOR = "#C9A96A";

export const radius = (n: number): CornerRadius => ({
  tl: n,
  tr: n,
  br: n,
  bl: n,
});

export const noShadow = (): ShadowStyle => ({
  enabled: false,
  color: "#0F172A",
  opacity: 0.25,
  blur: 16,
  offsetX: 0,
  offsetY: 4,
});

export const cardShadow = (): ShadowStyle => ({
  enabled: true,
  color: "#0F172A",
  opacity: 0.16,
  blur: 18,
  offsetX: 0,
  offsetY: 4,
});

export function createParagraph(
  overrides: Partial<TextParagraph> = {},
): TextParagraph {
  return {
    id: uid("p"),
    text: "文本内容",
    fontFamily: DEFAULT_FONT,
    fontSize: 18,
    fontWeight: 400,
    italic: false,
    underline: false,
    color: TEXT_COLOR,
    opacity: 1,
    align: "left",
    lineHeight: 1.5,
    spaceAfter: 6,
    ...overrides,
  };
}

type RoleDefaults = {
  label: string;
  width: number;
  height: number;
  paragraph: Partial<TextParagraph>;
  fill: string;
  fillOpacity: number;
  radius: number;
  padding: number;
  shadow: boolean;
  verticalAlign: TextElement["verticalAlign"];
};

const ROLE_DEFAULTS: Record<TextRole, RoleDefaults> = {
  title: {
    label: "主标题",
    width: 720,
    height: 76,
    paragraph: { text: "主标题", fontSize: 44, fontWeight: 700 },
    fill: CARD_FILL,
    fillOpacity: 0,
    radius: 14,
    padding: 10,
    shadow: false,
    verticalAlign: "middle",
  },
  subtitle: {
    label: "副标题",
    width: 560,
    height: 56,
    paragraph: { text: "副标题", fontSize: 28, fontWeight: 600 },
    fill: CARD_FILL,
    fillOpacity: 0,
    radius: 12,
    padding: 8,
    shadow: false,
    verticalAlign: "middle",
  },
  body: {
    label: "正文",
    width: 460,
    height: 120,
    paragraph: { text: "在这里输入正文内容。" },
    fill: CARD_FILL,
    fillOpacity: 0.92,
    radius: 14,
    padding: 18,
    shadow: true,
    verticalAlign: "top",
  },
  note: {
    label: "注释",
    width: 360,
    height: 64,
    paragraph: {
      text: "注释说明",
      fontSize: 14,
      color: "#6B7280",
    },
    fill: CARD_FILL,
    fillOpacity: 0.85,
    radius: 12,
    padding: 12,
    shadow: false,
    verticalAlign: "middle",
  },
  tag: {
    label: "标签",
    width: 120,
    height: 40,
    paragraph: {
      text: "标签",
      fontSize: 15,
      fontWeight: 600,
      align: "center",
      color: "#6B4E1F",
    },
    fill: "#F3E7CF",
    fillOpacity: 0.95,
    radius: 999,
    padding: 8,
    shadow: false,
    verticalAlign: "middle",
  },
  value: {
    label: "数值",
    width: 180,
    height: 64,
    paragraph: { text: "0", fontSize: 34, fontWeight: 700, color: "#8A5A1E" },
    fill: CARD_FILL,
    fillOpacity: 0.9,
    radius: 12,
    padding: 12,
    shadow: false,
    verticalAlign: "middle",
  },
  free: {
    label: "自由文本",
    width: 420,
    height: 80,
    paragraph: { text: "" },
    fill: CARD_FILL,
    fillOpacity: 0,
    radius: 12,
    padding: 8,
    shadow: false,
    verticalAlign: "top",
  },
};

export function createTextElement(
  role: TextRole,
  x = 0,
  y = 0,
): TextElement {
  const d = ROLE_DEFAULTS[role];
  return {
    id: uid("el"),
    type: "text",
    name: d.label,
    role,
    x,
    y,
    width: d.width,
    height: d.height,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    paragraphs: [createParagraph(d.paragraph)],
    fill: d.fill,
    fillOpacity: d.fillOpacity,
    cornerRadius: radius(d.radius),
    radiusLinked: true,
    borderColor: "#D8CDB4",
    borderWidth: 0,
    borderOpacity: 1,
    paddingTop: d.padding,
    paddingRight: d.padding,
    paddingBottom: d.padding,
    paddingLeft: d.padding,
    verticalAlign: d.verticalAlign,
    shadow: d.shadow ? cardShadow() : noShadow(),
    backdropBlur: 0,
  };
}

export function createImageElement(
  asset: Asset,
  x = 0,
  y = 0,
): ImageElement {
  const maxW = 520;
  const maxH = 520;
  const padding = 18;
  const scale = Math.min(maxW / asset.width, maxH / asset.height, 1.5);
  return {
    id: uid("el"),
    type: "image",
    name: asset.name,
    assetId: asset.id,
    x,
    y,
    width: Math.max(40, Math.round(asset.width * scale)) + padding * 2,
    height: Math.max(40, Math.round(asset.height * scale)) + padding * 2,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    fit: "contain",
    crop: { x: 0, y: 0, width: 1, height: 1 },
    aspectLocked: true,
    mask: "none",
    brightness: 1,
    contrast: 1,
    saturation: 1,
    blur: 0,
    cornerRadius: radius(14),
    radiusLinked: true,
    borderColor: "#D8CDB4",
    borderWidth: 0,
    borderOpacity: 1,
    fill: CARD_FILL,
    fillOpacity: 0.92,
    paddingTop: padding,
    paddingRight: padding,
    paddingBottom: padding,
    paddingLeft: padding,
    shadow: cardShadow(),
  };
}

export function createShapeElement(
  shape: ShapeElement["shape"] = "rect",
  x = 0,
  y = 0,
): ShapeElement {
  return {
    id: uid("el"),
    type: "shape",
    name: shape === "rect" ? "矩形卡片" : "椭圆",
    shape,
    x,
    y,
    width: 320,
    height: 180,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    fill: CARD_FILL,
    fillOpacity: 0.92,
    cornerRadius: radius(14),
    radiusLinked: true,
    borderColor: "#D8CDB4",
    borderWidth: 0,
    borderOpacity: 1,
    shadow: cardShadow(),
  };
}

export function createPage(name = "页面 1", width = 1920, height = 1080): Page {
  return {
    id: uid("page"),
    name,
    width,
    height,
    background: { type: "color", color: "#FFFFFF", opacity: 1 },
    elements: [],
    guides: { v: [], h: [] },
    safeMargin: 0,
    layoutGrid: {
      enabled: false,
      columns: 12,
      rows: 8,
      margin: 80,
      gutter: 24,
    },
  };
}

/**
 * 兼容旧工程 / 旧模板 / 旧组件：
 * 文字统一为一个富文本段落（Enter 直接换行），可选字符范围样式保存在 runs。
 */
export function ensureElementDefaults(el: Element): Element {
  if (el.type === "image") {
    if (!el.crop) el.crop = { x: 0, y: 0, width: 1, height: 1 };
    if (el.aspectLocked === undefined) el.aspectLocked = true;
    if (!el.mask) el.mask = "none";
    // 旧工程默认保持原始图片外观；新添加的图片由 createImageElement 赋予卡片样式
    if (el.fill === undefined) el.fill = CARD_FILL;
    if (el.fillOpacity === undefined) el.fillOpacity = 0;
    if (el.paddingTop === undefined) el.paddingTop = 0;
    if (el.paddingRight === undefined) el.paddingRight = 0;
    if (el.paddingBottom === undefined) el.paddingBottom = 0;
    if (el.paddingLeft === undefined) el.paddingLeft = 0;
  }
  if (el.type === "text") {
    if (!Array.isArray(el.paragraphs) || !el.paragraphs.length) {
      el.paragraphs = [createParagraph({ text: "", spaceAfter: 0 })];
    } else {
      /*
       * 文字统一为一个可包含换行的富文本段落：
       * 旧的每个段落（以及单个含换行的文本块）都会转换为带样式的 run，
       * 段内可再对任意字符范围单独设置样式。
       */
      const normalized = el.paragraphs.map((p) => ({
        ...p,
        text: String(p.text ?? "").replace(/\r\n?/g, "\n"),
        italic: p.italic === true,
        underline: p.underline === true,
        spaceAfter: 0,
        runs: Array.isArray(p.runs)
          ? p.runs.map((r) => ({
              ...r,
              text: String(r.text ?? "").replace(/\r\n?/g, "\n"),
            }))
          : undefined,
      }));
      const rich = paragraphsToRichParagraph(normalized);
      el.paragraphs = [
        createParagraph({
          ...rich,
          id: rich.id,
          text: rich.text,
          runs: rich.runs,
          spaceAfter: 0,
        }),
      ];
    }
  }
  return el;
}

/** 兼容旧工程/旧模板：补齐新增字段的默认值 */
export function ensurePageDefaults(page: Page): Page {
  if (!page.guides || !Array.isArray(page.guides.v) || !Array.isArray(page.guides.h)) {
    page.guides = { v: [], h: [] };
  }
  if (typeof page.safeMargin !== "number") page.safeMargin = 0;
  if (!page.layoutGrid) {
    page.layoutGrid = {
      enabled: false,
      columns: 12,
      rows: 8,
      margin: 80,
      gutter: 24,
    };
  }
  page.elements.forEach((el) => {
    if (el) ensureElementDefaults(el);
  });
  return page;
}

export function createProject(mode: "single" | "multi" = "single"): Project {
  const page = createPage("页面 1");
  const now = new Date().toISOString();
  return {
    format: "wikistudio",
    formatVersion: 1,
    id: uid("proj"),
    name: "未命名项目",
    mode,
    activePageId: page.id,
    pages: [page],
    assets: {},
    createdAt: now,
    updatedAt: now,
  };
}

export function newPageName(project: Project): string {
  let i = project.pages.length + 1;
  const names = new Set(project.pages.map((p) => p.name));
  while (names.has(`页面 ${i}`)) i++;
  return `页面 ${i}`;
}

export function clonePageWithNewIds(page: Page): Page {
  const copy = JSON.parse(JSON.stringify(page)) as Page;
  ensurePageDefaults(copy);
  copy.id = uid("page");
  copy.elements.forEach((el) => {
    el.id = uid("el");
    if (el.type === "text") {
      el.paragraphs = el.paragraphs.map((pp) => ({ ...pp, id: uid("p") }));
    }
  });
  return copy;
}

export function cloneElement(el: Element): Element {
  const copy = JSON.parse(JSON.stringify(el)) as Element;
  copy.id = uid("el");
  ensureElementDefaults(copy);
  if (copy.type === "text") {
    copy.paragraphs = copy.paragraphs.map((p) => ({ ...p, id: uid("p") }));
  }
  return copy;
}

/* ------------------------------ 内置模板 ------------------------------ */

function tplPage(name: string): Page {
  return createPage(name);
}

function addText(
  page: Page,
  role: TextRole,
  x: number,
  y: number,
  opts: Partial<TextElement> = {},
  paragraphs?: Partial<TextParagraph>[],
): TextElement {
  const el = createTextElement(role, x, y);
  Object.assign(el, opts);
  if (paragraphs) {
    el.paragraphs = paragraphs.map((p) => createParagraph(p));
  }
  page.elements.push(el);
  return el;
}

function addBlock(page: Page, x: number, y: number, w: number, h: number) {
  const el = createShapeElement("rect", x, y);
  el.width = w;
  el.height = h;
  el.fill = CARD_FILL;
  el.fillOpacity = 0.94;
  el.cornerRadius = radius(16);
  el.shadow = cardShadow();
  page.elements.push(el);
  return el;
}

function placeholder(page: Page, x: number, y: number, w: number, h: number) {
  const el = createShapeElement("rect", x, y);
  el.width = w;
  el.height = h;
  el.name = "图片占位";
  el.fill = "#E7E0D0";
  el.fillOpacity = 1;
  el.cornerRadius = radius(16);
  el.borderColor = ACCENT_COLOR;
  el.borderWidth = 2;
  el.borderOpacity = 0.8;
  el.shadow = noShadow();
  page.elements.push(el);
  addText(page, "note", x + w / 2 - 80, y + h / 2 - 20, {
    width: 160,
    height: 40,
    fillOpacity: 0,
    name: "占位说明",
  }, [{ text: "在此插入图片", align: "center", fontSize: 16 }]);
}

function makeTemplate(
  id: string,
  name: string,
  description: string,
  category: string,
  pages: Page[],
): TemplateItem {
  return {
    format: "wikitpl",
    formatVersion: 1,
    id,
    name,
    description,
    category,
    pages,
    assets: {},
    createdAt: new Date().toISOString(),
  };
}

export function builtinTemplates(): TemplateItem[] {
  // 角色介绍
  const p1 = tplPage("角色基本信息");
  addText(p1, "title", 96, 76, { width: 600, height: 88 }, [{ text: "角色名称", fontSize: 52, fontWeight: 700 }]);
  addText(p1, "tag", 96, 180, {}, [{ text: "稀有度", align: "center" }]);
  addText(p1, "tag", 226, 180, { fill: "#E8DED0" }, [{ text: "定位", align: "center" }]);
  placeholder(p1, 96, 250, 560, 720);
  addBlock(p1, 720, 250, 1100, 720);
  addText(p1, "subtitle", 760, 290, {}, [{ text: "角色档案", fontSize: 32, fontWeight: 700 }]);
  addText(p1, "body", 760, 360, { width: 1020, height: 560, fillOpacity: 0, shadow: noShadow() }, [
    { text: "姓名：角色名称", fontWeight: 600 },
    { text: "阵营：所属阵营" },
    { text: "武器：武器类型" },
    { text: "简介：在这里填写角色背景故事与定位说明，文字可以自由增删。" },
  ]);
  addText(p1, "note", 760, 900, { width: 1020, height: 36, fillOpacity: 0, paddingTop: 0, paddingBottom: 0 }, [
    { text: "数据版本：v1.0 · 更新日期：2026-01-01", fontSize: 14, color: "#8A7E68" },
  ]);
  const p2 = tplPage("角色技能");
  addText(p2, "title", 96, 76, { width: 500, height: 88 }, [{ text: "技能介绍", fontSize: 52, fontWeight: 700 }]);
  const skills = ["普通攻击", "元素战技", "元素爆发", "被动天赋"];
  skills.forEach((s, i) => {
    const x = 96 + (i % 2) * 876;
    const y = 240 + Math.floor(i / 2) * 380;
    addBlock(p2, x, y, 840, 340);
    addText(p2, "tag", x + 32, y + 32, {}, [{ text: s, align: "center" }]);
    addText(p2, "subtitle", x + 32, y + 96, { width: 776, height: 52, fillOpacity: 0, shadow: noShadow() }, [
      { text: "技能名称", fontSize: 30, fontWeight: 700 },
    ]);
    addText(p2, "body", x + 32, y + 168, { width: 776, height: 130, fillOpacity: 0, shadow: noShadow(), paddingTop: 0 }, [
      { text: "在这里填写技能效果、冷却时间与倍率说明。可以继续添加段落。" },
    ]);
  });
  const tplIntro = makeTemplate("tpl_character", "角色介绍", "角色基本信息 + 技能介绍双页模板", "角色", [p1, p2]);

  // 角色技能（单页）
  const sp = tplPage("技能详情");
  addText(sp, "title", 96, 76, { width: 600, height: 88 }, [{ text: "技能详情", fontSize: 52, fontWeight: 700 }]);
  addBlock(sp, 96, 220, 820, 760);
  addText(sp, "subtitle", 140, 260, { width: 700, fillOpacity: 0, shadow: noShadow() }, [{ text: "技能名称", fontSize: 34, fontWeight: 700 }, { text: "技能类型", fontSize: 18, fontWeight: 400, color: "#8A7E68" }]);
  addText(sp, "body", 140, 400, { width: 732, height: 520, fillOpacity: 0, shadow: noShadow(), paddingTop: 0 }, [
    { text: "技能描述：在这里填写技能效果说明。" },
    { text: "冷却时间：0 秒" },
    { text: "能量消耗：0" },
  ]);
  addBlock(sp, 980, 220, 840, 360);
  addText(sp, "subtitle", 1020, 260, { width: 760, fillOpacity: 0, shadow: noShadow() }, [{ text: "倍率数据", fontSize: 30, fontWeight: 700 }]);
  addText(sp, "value", 1020, 350, { width: 220, height: 80 }, [{ text: "100%", fontSize: 36, fontWeight: 700 }]);
  addText(sp, "value", 1260, 350, { width: 220, height: 80 }, [{ text: "200%", fontSize: 36, fontWeight: 700 }]);
  addText(sp, "note", 1020, 460, { width: 760, height: 60, fillOpacity: 0 }, [{ text: "倍率随等级变化，以上为满级数据。", fontSize: 15 }]);
  addBlock(sp, 980, 620, 840, 360);
  addText(sp, "subtitle", 1020, 660, { width: 760, fillOpacity: 0, shadow: noShadow() }, [{ text: "培养建议", fontSize: 30, fontWeight: 700 }]);
  addText(sp, "body", 1020, 740, { width: 760, height: 200, fillOpacity: 0, shadow: noShadow(), paddingTop: 0 }, [
    { text: "• 优先提升核心技能等级" },
    { text: "• 根据队伍配置选择天赋" },
  ]);

  // 武器装备
  const wp = tplPage("武器装备");
  addText(wp, "title", 96, 76, { width: 600, height: 88 }, [{ text: "武器装备", fontSize: 52, fontWeight: 700 }]);
  placeholder(wp, 96, 220, 760, 760);
  addBlock(wp, 920, 220, 900, 760);
  addText(wp, "tag", 960, 260, {}, [{ text: "武器类型", align: "center" }]);
  addText(wp, "subtitle", 960, 330, { width: 820, fillOpacity: 0, shadow: noShadow() }, [{ text: "武器名称", fontSize: 40, fontWeight: 700 }]);
  addText(wp, "value", 960, 440, { width: 240, height: 86 }, [{ text: "基础攻击", fontSize: 16, fontWeight: 400 }, { text: "608", fontSize: 38, fontWeight: 700 }]);
  addText(wp, "value", 1230, 440, { width: 240, height: 86 }, [{ text: "副属性", fontSize: 16, fontWeight: 400 }, { text: "暴击率 33.1%", fontSize: 26, fontWeight: 700 }]);
  addText(wp, "body", 960, 580, { width: 820, height: 320, fillOpacity: 0, shadow: noShadow(), paddingTop: 0 }, [
    { text: "武器特效：在这里填写武器特效说明与触发条件。" },
    { text: "适用角色：在这里填写推荐角色。" },
  ]);

  // 游戏攻略
  const gp1 = tplPage("攻略步骤");
  addText(gp1, "title", 96, 76, { width: 700, height: 88 }, [{ text: "攻略流程", fontSize: 52, fontWeight: 700 }]);
  for (let i = 0; i < 3; i++) {
    addBlock(gp1, 96 + i * 576, 220, 540, 400);
    addText(gp1, "value", 136 + i * 576, 260, { width: 90, height: 60 }, [{ text: `0${i + 1}`, fontSize: 34 }]);
    addText(gp1, "subtitle", 136 + i * 576, 350, { width: 460, fillOpacity: 0, shadow: noShadow() }, [{ text: "步骤标题", fontSize: 28, fontWeight: 700 }]);
    addText(gp1, "body", 136 + i * 576, 430, { width: 460, height: 150, fillOpacity: 0, shadow: noShadow(), paddingTop: 0 }, [{ text: "在这里填写这一阶段的要点与注意事项。" }]);
  }
  addBlock(gp1, 96, 670, 1692, 310);
  addText(gp1, "subtitle", 136, 710, { width: 500, fillOpacity: 0, shadow: noShadow() }, [{ text: "注意事项", fontSize: 30, fontWeight: 700 }]);
  addText(gp1, "body", 136, 790, { width: 1600, height: 160, fillOpacity: 0, shadow: noShadow(), paddingTop: 0 }, [
    { text: "• 在这里填写注意事项" },
    { text: "• 可以继续添加更多条目" },
  ]);
  const gp2 = tplPage("奖励一览");
  addText(gp2, "title", 96, 76, { width: 700, height: 88 }, [{ text: "奖励一览", fontSize: 52, fontWeight: 700 }]);
  for (let i = 0; i < 4; i++) {
    addBlock(gp2, 96 + (i % 2) * 876, 220 + Math.floor(i / 2) * 380, 840, 340);
    addText(gp2, "tag", 128 + (i % 2) * 876, 252 + Math.floor(i / 2) * 380, {}, [{ text: "奖励", align: "center" }]);
    addText(gp2, "subtitle", 128 + (i % 2) * 876, 320 + Math.floor(i / 2) * 380, { width: 760, fillOpacity: 0, shadow: noShadow() }, [{ text: "奖励名称", fontSize: 28, fontWeight: 700 }]);
    addText(gp2, "body", 128 + (i % 2) * 876, 400 + Math.floor(i / 2) * 380, { width: 760, height: 120, fillOpacity: 0, shadow: noShadow(), paddingTop: 0 }, [{ text: "数量 × 0 · 获取方式说明" }]);
  }

  // 数据对比
  const cp = tplPage("数据对比");
  addText(cp, "title", 96, 76, { width: 700, height: 88 }, [{ text: "数据对比", fontSize: 52, fontWeight: 700 }]);
  addBlock(cp, 96, 220, 820, 820);
  addBlock(cp, 980, 220, 820, 820);
  for (let side = 0; side < 2; side++) {
    const x = 96 + side * 884;
    addText(cp, "subtitle", x + 40, 260, { width: 740, fillOpacity: 0, shadow: noShadow() }, [{ text: side === 0 ? "方案 A" : "方案 B", fontSize: 34, fontWeight: 700 }]);
    const rows = ["生命值", "攻击力", "防御力", "评分"];
    rows.forEach((r, i) => {
      addText(cp, "body", x + 40, 360 + i * 130, { width: 360, height: 80, fillOpacity: 0, shadow: noShadow(), paddingTop: 0 }, [{ text: r, fontSize: 22 }]);
      addText(cp, "value", x + 420, 360 + i * 130, { width: 320, height: 80 }, [{ text: "000", fontSize: 38, fontWeight: 700 }]);
    });
  }

  // 版本更新公告
  const np = tplPage("版本更新");
  addText(np, "title", 96, 76, { width: 900, height: 96 }, [{ text: "版本更新公告", fontSize: 56, fontWeight: 700 }]);
  addText(np, "note", 96, 190, { width: 420, height: 44, fillOpacity: 0 }, [{ text: "版本号 v0.0 · 更新日期 2026-01-01", fontSize: 16 }]);
  addBlock(np, 96, 270, 1692, 380);
  addText(np, "subtitle", 140, 310, { width: 600, fillOpacity: 0, shadow: noShadow() }, [{ text: "新增内容", fontSize: 30, fontWeight: 700 }]);
  addText(np, "body", 140, 390, { width: 1580, height: 220, fillOpacity: 0, shadow: noShadow(), paddingTop: 0 }, [
    { text: "• 新增角色 / 新增玩法说明" },
    { text: "• 新增活动说明" },
  ]);
  addBlock(np, 96, 690, 1692, 300);
  addText(np, "subtitle", 140, 730, { width: 600, fillOpacity: 0, shadow: noShadow() }, [{ text: "调整与修复", fontSize: 30, fontWeight: 700 }]);
  addText(np, "body", 140, 810, { width: 1580, height: 140, fillOpacity: 0, shadow: noShadow(), paddingTop: 0 }, [
    { text: "• 修复问题说明" },
    { text: "• 平衡性调整说明" },
  ]);

  // 角色培养
  const fp1 = tplPage("培养材料");
  addText(fp1, "title", 96, 76, { width: 700, height: 88 }, [{ text: "培养材料", fontSize: 52, fontWeight: 700 }]);
  for (let i = 0; i < 4; i++) {
    placeholder(fp1, 96 + (i % 4) * 428, 240, 380, 380);
    addText(fp1, "body", 96 + (i % 4) * 428, 650, { width: 380, height: 120, fillOpacity: 0, shadow: noShadow() }, [{ text: `材料 ${i + 1}`, fontSize: 22, fontWeight: 600 }, { text: "数量 × 0", fontSize: 16 }]);
  }
  addBlock(fp1, 96, 810, 1692, 200);
  addText(fp1, "body", 140, 850, { width: 1600, height: 120, fillOpacity: 0, shadow: noShadow(), paddingTop: 0 }, [{ text: "总消耗：在这里填写材料汇总。" }]);
  const fp2 = tplPage("推荐配置");
  addText(fp2, "title", 96, 76, { width: 700, height: 88 }, [{ text: "推荐配置", fontSize: 52, fontWeight: 700 }]);
  addBlock(fp2, 96, 240, 1692, 300);
  addText(fp2, "subtitle", 140, 280, { width: 800, fillOpacity: 0, shadow: noShadow() }, [{ text: "武器推荐", fontSize: 30, fontWeight: 700 }]);
  addText(fp2, "body", 140, 360, { width: 1580, height: 140, fillOpacity: 0, shadow: noShadow(), paddingTop: 0 }, [{ text: "首选武器：武器名称 · 次选武器：武器名称" }]);
  addBlock(fp2, 96, 600, 1692, 380);
  addText(fp2, "subtitle", 140, 640, { width: 800, fillOpacity: 0, shadow: noShadow() }, [{ text: "队伍搭配", fontSize: 30, fontWeight: 700 }]);
  addText(fp2, "body", 140, 720, { width: 1580, height: 220, fillOpacity: 0, shadow: noShadow(), paddingTop: 0 }, [{ text: "队友 1：名称 · 定位" }, { text: "队友 2：名称 · 定位" }, { text: "队友 3：名称 · 定位" }]);

  return [
    tplIntro,
    makeTemplate("tpl_skill", "角色技能", "技能详情、倍率数据与培养建议", "角色", [sp]),
    makeTemplate("tpl_weapon", "武器装备", "武器外观、属性与特效说明", "装备", [wp]),
    makeTemplate("tpl_guide", "游戏攻略", "攻略流程与奖励一览双页模板", "攻略", [gp1, gp2]),
    makeTemplate("tpl_compare", "数据对比", "角色/装备双栏数据对比", "数据", [cp]),
    makeTemplate("tpl_notice", "版本更新公告", "版本新增内容与调整修复", "公告", [np]),
    makeTemplate("tpl_growth", "角色培养", "培养材料与推荐配置双页模板", "角色", [fp1, fp2]),
  ];
}

export { ROLE_DEFAULTS };

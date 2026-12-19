import type { TextParagraph, TextRun } from "../types";

export type TextStylePatch = Partial<
  Pick<
    TextRun,
    | "fontFamily"
    | "fontSize"
    | "fontWeight"
    | "italic"
    | "underline"
    | "color"
    | "opacity"
  >
>;

export function styleFromParagraph(
  p: TextParagraph,
): Omit<TextRun, "text"> {
  return {
    fontFamily: p.fontFamily ?? "Microsoft YaHei",
    fontSize: p.fontSize ?? 18,
    fontWeight: p.fontWeight ?? 400,
    italic: p.italic === true,
    underline: p.underline === true,
    color: p.color ?? "#2F3E4E",
    opacity: typeof p.opacity === "number" ? p.opacity : 1,
  };
}

function normalizeRun(run: Partial<TextRun>, p: TextParagraph): TextRun {
  const base = styleFromParagraph(p);
  return {
    text: String(run.text ?? ""),
    fontFamily: run.fontFamily ?? base.fontFamily,
    fontSize: run.fontSize ?? base.fontSize,
    fontWeight: run.fontWeight ?? base.fontWeight,
    italic: run.italic === undefined ? base.italic : run.italic === true,
    underline:
      run.underline === undefined ? base.underline : run.underline === true,
    color: run.color ?? base.color,
    opacity: typeof run.opacity === "number" ? run.opacity : base.opacity,
  };
}

function sameStyle(a: TextRun, b: TextRun): boolean {
  return (
    a.fontFamily === b.fontFamily &&
    a.fontSize === b.fontSize &&
    a.fontWeight === b.fontWeight &&
    a.italic === b.italic &&
    a.underline === b.underline &&
    a.color === b.color &&
    a.opacity === b.opacity
  );
}

export function mergeRuns(runs: TextRun[]): TextRun[] {
  const out: TextRun[] = [];
  runs.forEach((run) => {
    if (!run.text) return;
    const last = out[out.length - 1];
    if (last && sameStyle(last, run)) last.text += run.text;
    else out.push({ ...run });
  });
  return out;
}

export function getParagraphRuns(p: TextParagraph): TextRun[] {
  const text = String(p.text ?? "");
  if (
    Array.isArray(p.runs) &&
    p.runs.length > 0 &&
    p.runs.map((r) => r.text ?? "").join("") === text
  ) {
    return p.runs.map((r) => normalizeRun(r, p));
  }
  return [{ ...styleFromParagraph(p), text }];
}

function sliceRuns(
  runs: TextRun[],
  start: number,
  end: number,
): TextRun[] {
  if (end <= start) return [];
  const out: TextRun[] = [];
  let pos = 0;
  runs.forEach((run) => {
    const runStart = pos;
    const runEnd = pos + run.text.length;
    pos = runEnd;
    if (runEnd <= start || runStart >= end) return;
    const localStart = Math.max(0, start - runStart);
    const localEnd = Math.min(run.text.length, end - runStart);
    if (localEnd > localStart) {
      out.push({ ...run, text: run.text.slice(localStart, localEnd) });
    }
  });
  return out;
}

function syncBaseFromRuns(p: TextParagraph) {
  const first = p.runs?.[0] ?? getParagraphRuns(p)[0];
  p.fontFamily = first.fontFamily;
  p.fontSize = first.fontSize;
  p.fontWeight = first.fontWeight;
  p.italic = first.italic;
  p.underline = first.underline;
  p.color = first.color;
  p.opacity = first.opacity;
}

/** 给文本范围 [start,end) 应用样式，段内其它字符样式不变 */
export function applyStyleToRange(
  p: TextParagraph,
  start: number,
  end: number,
  patch: TextStylePatch,
) {
  const text = String(p.text ?? "");
  const from = Math.max(0, Math.min(text.length, start));
  const to = Math.max(from, Math.min(text.length, end));
  if (to <= from) return;
  const clean: TextStylePatch = {};
  (Object.keys(patch) as (keyof TextStylePatch)[]).forEach((key) => {
    if (patch[key] !== undefined) (clean as Record<string, unknown>)[key] = patch[key];
  });
  if (!Object.keys(clean).length) return;
  const runs = getParagraphRuns(p);
  const out: TextRun[] = [];
  let pos = 0;
  runs.forEach((run) => {
    const runStart = pos;
    const runEnd = pos + run.text.length;
    pos = runEnd;
    if (runEnd <= from || runStart >= to) {
      out.push({ ...run });
      return;
    }
    const localStart = Math.max(0, from - runStart);
    const localEnd = Math.min(run.text.length, to - runStart);
    if (localStart > 0) {
      out.push({ ...run, text: run.text.slice(0, localStart) });
    }
    out.push({
      ...run,
      ...clean,
      text: run.text.slice(localStart, localEnd),
    });
    if (localEnd < run.text.length) {
      out.push({ ...run, text: run.text.slice(localEnd) });
    }
  });
  p.runs = mergeRuns(out);
  syncBaseFromRuns(p);
}

/** 给整段（全部文字片段）应用样式，供右侧属性面板统一设置使用 */
export function applyStyleToAllRuns(
  p: TextParagraph,
  patch: TextStylePatch,
) {
  const runs = getParagraphRuns(p).map((run) => ({ ...run, ...patch }));
  p.runs = mergeRuns(runs);
  const base = styleFromParagraph(p);
  Object.assign(base, patch);
  p.fontFamily = base.fontFamily;
  p.fontSize = base.fontSize;
  p.fontWeight = base.fontWeight;
  p.italic = base.italic;
  p.underline = base.underline;
  p.color = base.color;
  p.opacity = base.opacity;
}

/** 取得某个字符位置所使用的样式（offset 在末尾时取最后一个字符的样式） */
export function styleAtOffset(
  p: TextParagraph,
  offset: number,
): Omit<TextRun, "text"> {
  const runs = getParagraphRuns(p);
  const textLen = String(p.text ?? "").length;
  const target = Math.max(0, Math.min(textLen - 1, offset));
  let pos = 0;
  for (const run of runs) {
    const end = pos + run.text.length;
    if (target < end) {
      const { text: _text, ...style } = run;
      return style;
    }
    pos = end;
  }
  const last = runs[runs.length - 1] ?? { ...styleFromParagraph(p), text: "" };
  const { text: _text, ...style } = last;
  return style;
}

/**
 * 文本框内容变化时保留已有局部样式：
 * 用最长公共前后缀定位修改点，新增字符继承插入位置的样式，删除文本后剩余片段保留原样式。
 */
export function replaceTextPreserveRuns(p: TextParagraph, newText: string) {
  const oldText = String(p.text ?? "");
  if (oldText === newText) return;
  const oldRuns = getParagraphRuns(p);
  const oldLen = oldText.length;
  let prefix = 0;
  while (
    prefix < oldLen &&
    prefix < newText.length &&
    oldText[prefix] === newText[prefix]
  ) {
    prefix++;
  }
  let suffix = 0;
  while (
    suffix < oldLen - prefix &&
    suffix < newText.length - prefix &&
    oldText[oldLen - 1 - suffix] === newText[newText.length - 1 - suffix]
  ) {
    suffix++;
  }
  const removedEnd = oldLen - suffix;
  const insertedText = newText.slice(prefix, newText.length - suffix);
  const insertStyle = styleAtOffset(p, prefix > 0 ? prefix - 1 : prefix);
  const left = sliceRuns(oldRuns, 0, prefix);
  const right = sliceRuns(oldRuns, removedEnd, oldLen);
  const inserted: TextRun[] = insertedText
    ? [{ ...insertStyle, text: insertedText }]
    : [];
  p.text = newText;
  p.runs = mergeRuns([...left, ...inserted, ...right]);
  if (!p.runs.length) p.runs = [{ ...insertStyle, text: "" }];
  syncBaseFromRuns(p);
}

/** 旧的多段落数据合并成一个富文本段落：每个旧段落变成同样式的 run，段间补换行 */
export function paragraphsToRichParagraph(paragraphs: TextParagraph[]): TextParagraph {
  const first = paragraphs[0];
  const allRuns: TextRun[] = [];
  paragraphs.forEach((p, index) => {
    const base = styleFromParagraph(p);
    const text = String(p.text ?? "");
    const runs =
      Array.isArray(p.runs) &&
      p.runs.length > 0 &&
      p.runs.map((r) => r.text ?? "").join("") === text
        ? p.runs.map((r) => normalizeRun(r, p))
        : [{ ...base, text }];
    if (index > 0) allRuns.push({ ...base, text: "\n" });
    allRuns.push(...runs);
  });
  const merged = mergeRuns(allRuns);
  const style = styleFromParagraph(first);
  return {
    ...first,
    ...style,
    id: first.id || `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    text: merged.map((r) => r.text).join(""),
    runs: merged.length ? merged : [{ ...style, text: "" }],
    spaceAfter: 0,
  };
}

/** 复制样式时复制基础段落样式，不带源文本的局部 runs */
export function paragraphStyleWithoutRuns(
  p: TextParagraph,
): Omit<TextParagraph, "id" | "text"> {
  const { runs: _runs, id: _id, text: _text, ...rest } = p;
  return rest;
}

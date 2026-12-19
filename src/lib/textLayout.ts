import { TextParagraph } from "../types";

export type TextLine = {
  text: string;
  x: number;
  width: number;
};

export type ParagraphLayout = {
  lines: TextLine[];
  height: number;
};

const measureCanvas =
  typeof document !== "undefined" ? document.createElement("canvas") : null;
const measureCtx = measureCanvas ? measureCanvas.getContext("2d") : null;

const cache = new Map<string, ParagraphLayout>();

const CJK_RE =
  /[\u1100-\u11FF\u2E80-\u2FFF\u3000-\u303F\u3040-\u30FF\u3100-\u312F\u3200-\u32FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/;

function measureText(text: string, p: TextParagraph): number {
  if (!measureCtx) return text.length * p.fontSize * 0.6;
  measureCtx.font = `${p.italic ? "italic " : ""}${p.fontWeight} ${p.fontSize}px "${p.fontFamily}", "Microsoft YaHei", sans-serif`;
  return measureCtx.measureText(text).width;
}

function tokenize(line: string): string[] {
  const tokens: string[] = [];
  let buf = "";
  for (const ch of line) {
    if (CJK_RE.test(ch) || /\s/.test(ch)) {
      if (buf) {
        tokens.push(buf);
        buf = "";
      }
      if (/\s/.test(ch)) {
        if (tokens.length && /^\s+$/.test(tokens[tokens.length - 1])) {
          tokens[tokens.length - 1] += ch;
        } else {
          tokens.push(ch);
        }
      } else {
        tokens.push(ch);
      }
    } else {
      buf += ch;
    }
  }
  if (buf) tokens.push(buf);
  return tokens;
}

function wrapExplicitLine(line: string, maxWidth: number, p: TextParagraph): string[] {
  if (line === "") return [""];
  const tokens = tokenize(line);
  const result: string[] = [];
  let current = "";

  const pushCurrent = () => {
    result.push(current.replace(/\s+$/, ""));
    current = "";
  };

  for (const token of tokens) {
    if (/^\s+$/.test(token)) {
      if (current !== "") current += token;
      continue;
    }
    if (measureText(current + token, p) <= maxWidth) {
      current += token;
      continue;
    }
    if (current !== "") {
      pushCurrent();
    }
    if (measureText(token, p) <= maxWidth) {
      current = token;
      continue;
    }
    // 单个 token 超宽时按字符拆分
    let buf = "";
    for (const ch of token) {
      if (buf && measureText(buf + ch, p) > maxWidth) {
        result.push(buf);
        buf = ch;
      } else {
        buf += ch;
      }
    }
    current = buf;
  }
  if (current !== "" || result.length === 0) {
    result.push(current.replace(/\s+$/, ""));
  }
  return result;
}

export function layoutParagraph(
  p: TextParagraph,
  maxWidth: number,
): ParagraphLayout {
  const width = Math.max(1, maxWidth);
  const key = `${p.fontFamily}|${p.fontSize}|${p.fontWeight}|${p.italic ? 1 : 0}|${p.lineHeight}|${p.align}|${width}|${p.text}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const lineHeightPx = p.fontSize * p.lineHeight;
  const explicit = p.text.replace(/\r\n?/g, "\n").split("\n");
  const lines: TextLine[] = [];
  explicit.forEach((raw) => {
    wrapExplicitLine(raw, width, p).forEach((textPart) => {
      const w = measureText(textPart, p);
      let x = 0;
      if (p.align === "center") x = (width - w) / 2;
      else if (p.align === "right") x = width - w;
      lines.push({ text: textPart, x, width: w });
    });
  });

  const layout: ParagraphLayout = {
    lines,
    height: Math.max(1, lines.length) * lineHeightPx,
  };
  if (cache.size > 3000) cache.clear();
  cache.set(key, layout);
  return layout;
}

export type TextBlockLayout = {
  paragraphs: { layout: ParagraphLayout; y: number; paragraph: TextParagraph }[];
  totalHeight: number;
};

export function layoutTextBlock(
  paragraphs: TextParagraph[],
  maxWidth: number,
): TextBlockLayout {
  let y = 0;
  const out: TextBlockLayout["paragraphs"] = [];
  paragraphs.forEach((paragraph) => {
    const layout = layoutParagraph(paragraph, maxWidth);
    out.push({ layout, y, paragraph });
    y += layout.height + paragraph.spaceAfter;
  });
  const totalHeight = Math.max(0, y - (paragraphs.length ? paragraphs[paragraphs.length - 1].spaceAfter : 0));
  return { paragraphs: out, totalHeight };
}

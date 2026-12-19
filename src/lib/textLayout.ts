import type { TextParagraph, TextRun } from "../types";
import { getParagraphRuns } from "./richText";

export type RichTextSegment = {
  text: string;
  x: number;
  width: number;
  style: Omit<TextRun, "text">;
};

export type RichTextLine = {
  segments: RichTextSegment[];
  width: number;
  height: number;
  y: number;
};

export type RichParagraphLayout = {
  lines: RichTextLine[];
  height: number;
};

export type RichTextBlockLayout = {
  paragraphs: {
    paragraph: TextParagraph;
    layout: RichParagraphLayout;
    y: number;
  }[];
  totalHeight: number;
};

const measureCanvas =
  typeof document !== "undefined" ? document.createElement("canvas") : null;
const measureCtx = measureCanvas ? measureCanvas.getContext("2d") : null;

const CJK_RE =
  /[\u1100-\u11FF\u2E80-\u2FFF\u3000-\u303F\u3040-\u30FF\u3100-\u312F\u3200-\u32FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/;

function styleFont(style: Omit<TextRun, "text">): string {
  return `${style.italic ? "italic " : ""}${style.fontWeight} ${style.fontSize}px "${style.fontFamily}", "Microsoft YaHei", sans-serif`;
}

function measureText(text: string, style: Omit<TextRun, "text">): number {
  if (!measureCtx) return text.length * style.fontSize * 0.6;
  measureCtx.font = styleFont(style);
  return measureCtx.measureText(text).width;
}

function sameStyle(
  a: Omit<TextRun, "text">,
  b: Omit<TextRun, "text">,
): boolean {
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

type Token =
  | { newline: true; style: Omit<TextRun, "text"> }
  | { newline?: false; text: string; style: Omit<TextRun, "text"> };

function tokenizeRuns(runs: TextRun[]): Token[] {
  const tokens: Token[] = [];
  let word = "";
  let wordStyle: Omit<TextRun, "text"> | null = null;
  const flush = () => {
    if (word && wordStyle) tokens.push({ text: word, style: wordStyle });
    word = "";
    wordStyle = null;
  };
  runs.forEach((run) => {
    const { text: _text, ...style } = run;
    for (const ch of run.text) {
      if (ch === "\n") {
        flush();
        tokens.push({ newline: true, style });
      } else if (/\s/.test(ch)) {
        flush();
        tokens.push({ text: ch, style });
      } else if (CJK_RE.test(ch)) {
        flush();
        tokens.push({ text: ch, style });
      } else {
        if (wordStyle && !sameStyle(wordStyle, style)) flush();
        wordStyle = style;
        word += ch;
      }
    }
    flush();
  });
  return tokens;
}

type DraftSegment = { text: string; width: number; style: Omit<TextRun, "text"> };
type DraftLine = { segments: DraftSegment[]; width: number; height: number };

export function layoutRichParagraph(
  paragraph: TextParagraph,
  maxWidth: number,
): RichParagraphLayout {
  const width = Math.max(1, maxWidth);
  const runs = getParagraphRuns(paragraph);
  const tokens = tokenizeRuns(runs);
  const rawLines: DraftLine[] = [];
  let current: DraftSegment[] = [];
  let currentWidth = 0;

  const addToCurrent = (text: string, style: Omit<TextRun, "text">) => {
    const last = current[current.length - 1];
    if (last && sameStyle(last.style, style)) {
      last.text += text;
      last.width = measureText(last.text, style);
    } else {
      current.push({ text, width: measureText(text, style), style });
    }
    currentWidth = current.reduce((sum, seg) => sum + seg.width, 0);
  };

  const trimTrailingWhitespace = () => {
    while (current.length) {
      const last = current[current.length - 1];
      const trimmed = last.text.replace(/\s+$/, "");
      if (trimmed === last.text) break;
      if (!trimmed) current.pop();
      else {
        last.text = trimmed;
        last.width = measureText(trimmed, last.style);
        break;
      }
    }
    currentWidth = current.reduce((sum, seg) => sum + seg.width, 0);
  };

  const pushLine = () => {
    trimTrailingWhitespace();
    const height =
      (current.reduce(
        (max, seg) => Math.max(max, seg.style.fontSize),
        0,
      ) || paragraph.fontSize) * Math.max(0.5, paragraph.lineHeight);
    rawLines.push({ segments: current, width: currentWidth, height });
    current = [];
    currentWidth = 0;
  };

  tokens.forEach((token) => {
    if (token.newline) {
      pushLine();
      return;
    }
    if (!token.text) return;
    if (!current.length && /^\s+$/.test(token.text)) return;
    const tokenWidth = measureText(token.text, token.style);
    if (current.length > 0 && currentWidth + tokenWidth > width + 0.01) {
      pushLine();
    }
    if (tokenWidth > width + 0.01 && token.text.length > 1) {
      // 超长单词（或连续字符）按字符换行
      for (const ch of token.text) {
        const cw = measureText(ch, token.style);
        if (current.length > 0 && currentWidth + cw > width + 0.01) {
          pushLine();
        }
        addToCurrent(ch, token.style);
      }
    } else {
      addToCurrent(token.text, token.style);
    }
  });
  pushLine();

  let y = 0;
  const lines: RichTextLine[] = rawLines.map((line) => {
    let offset = 0;
    if (paragraph.align === "center") offset = (width - line.width) / 2;
    else if (paragraph.align === "right") offset = width - line.width;
    let cursor = offset;
    const segments = line.segments.map((seg) => {
      const out: RichTextSegment = {
        text: seg.text,
        x: cursor,
        width: seg.width,
        style: seg.style,
      };
      cursor += seg.width;
      return out;
    });
    const outLine: RichTextLine = {
      segments,
      width: line.width,
      height: line.height,
      y,
    };
    y += line.height;
    return outLine;
  });

  return { lines, height: y };
}

export function layoutTextBlock(
  paragraphs: TextParagraph[],
  maxWidth: number,
): RichTextBlockLayout {
  let y = 0;
  const out: RichTextBlockLayout["paragraphs"] = [];
  paragraphs.forEach((paragraph, index) => {
    const layout = layoutRichParagraph(paragraph, maxWidth);
    out.push({ paragraph, layout, y });
    y += layout.height;
    if (index < paragraphs.length - 1) y += Math.max(0, paragraph.spaceAfter);
  });
  return { paragraphs: out, totalHeight: y };
}

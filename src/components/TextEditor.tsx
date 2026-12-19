import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { useActivePage, useEditor } from "../store/editor";
import { FONT_FAMILIES, uid } from "../lib/defaults";
import {
  ColorField,
  FontSizePicker,
  TextAlignField,
  TextStyleField,
} from "./fields";
import { TextElement, TextParagraph } from "../types";

export default function TextEditor() {
  const page = useActivePage();
  const editingTextId = useEditor((s) => s.editingTextId);
  const updateElement = useEditor((s) => s.updateElement);
  const liveUpdateElement = useEditor((s) => s.liveUpdateElement);
  const commitPreview = useEditor((s) => s.commitPreview);
  const beginPreview = useEditor((s) => s.beginPreview);
  const setEditingTextId = useEditor((s) => s.setEditingTextId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    id: string;
    position: number | "end";
  } | null>(null);
  const inputRefs = useRef(new Map<string, HTMLInputElement>());

  const el = useMemo(
    () =>
      page.elements.find(
        (e) => e.id === editingTextId && e.type === "text",
      ) as TextElement | undefined,
    [page, editingTextId],
  );
  const paragraphs = el?.paragraphs ?? [];

  useEffect(() => {
    if (!paragraphs.length) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !paragraphs.some((p) => p.id === selectedId)) {
      setSelectedId(paragraphs[0].id);
    }
  }, [paragraphs, selectedId]);

  useEffect(() => {
    if (editingTextId) {
      setSelectedId(null);
      setFocusRequest(null);
    }
  }, [editingTextId]);

  useEffect(() => {
    if (!focusRequest) return;
    const input = inputRefs.current.get(focusRequest.id);
    if (input) {
      input.focus();
      const pos =
        focusRequest.position === "end"
          ? input.value.length
          : Math.min(focusRequest.position, input.value.length);
      input.setSelectionRange(pos, pos);
      input.scrollIntoView({ block: "nearest" });
    }
    setFocusRequest(null);
  }, [focusRequest, paragraphs]);

  if (!el) return null;
  const paragraph = paragraphs.find((p) => p.id === selectedId) ?? paragraphs[0];
  if (!paragraph) return null;

  const close = () => {
    commitPreview();
    setEditingTextId(null);
  };

  const updateParagraph = (id: string, fn: (p: TextParagraph) => void) => {
    updateElement(el.id, (d) => {
      if (d.type !== "text") return;
      const current = d.paragraphs.find((p) => p.id === id);
      if (!current) return;
      fn(current);
      current.spaceAfter = 0;
    });
  };

  const setParagraphText = (id: string, value: string) => {
    liveUpdateElement(el.id, (d) => {
      if (d.type !== "text") return;
      const current = d.paragraphs.find((p) => p.id === id);
      if (current) current.text = value;
    });
  };

  const toggleBold = (p: TextParagraph) =>
    updateParagraph(p.id, (q) => {
      q.fontWeight = q.fontWeight >= 600 ? 400 : 700;
    });
  const toggleItalic = (p: TextParagraph) =>
    updateParagraph(p.id, (q) => {
      q.italic = q.italic !== true;
    });
  const toggleUnderline = (p: TextParagraph) =>
    updateParagraph(p.id, (q) => {
      q.underline = q.underline !== true;
    });

  const splitParagraph = (id: string, start: number, end = start) => {
    const current = el.paragraphs.find((p) => p.id === id);
    if (!current) return;
    const before = current.text.slice(0, start);
    const after = current.text.slice(end);
    const newId = uid("p");
    updateElement(el.id, (d) => {
      if (d.type !== "text") return;
      const index = d.paragraphs.findIndex((p) => p.id === id);
      if (index < 0) return;
      const old = d.paragraphs[index];
      const { id: _id, text: _text, ...style } = old;
      d.paragraphs.splice(
        index,
        1,
        { ...old, text: before, spaceAfter: 0 },
        {
          ...style,
          id: newId,
          text: after,
          spaceAfter: 0,
          italic: old.italic === true,
          underline: old.underline === true,
        },
      );
    });
    setSelectedId(newId);
    setFocusRequest({ id: newId, position: 0 });
  };

  const removeParagraph = (id: string) => {
    if (el.paragraphs.length <= 1) return;
    const index = el.paragraphs.findIndex((p) => p.id === id);
    if (index < 0) return;
    const target = el.paragraphs[index - 1] ?? el.paragraphs[index + 1];
    updateElement(el.id, (d) => {
      if (d.type !== "text" || d.paragraphs.length <= 1) return;
      d.paragraphs = d.paragraphs.filter((p) => p.id !== id);
    });
    if (target) {
      setSelectedId(target.id);
      setFocusRequest({ id: target.id, position: "end" });
    }
  };

  return (
    <div
      className="text-editor no-pan"
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="text-editor-head">
        <span>
          编辑文本
          <small className="text-editor-count">
            {" "}· 共 {el.paragraphs.length} 段
          </small>
        </span>
        <button className="icon-btn" onClick={close} title="完成编辑">
          <X size={16} />
        </button>
      </div>

      <div className="text-editor-format">
        <label className="text-editor-font">
          <span className="num-label">字体</span>
          <select
            className="mini-select"
            value={paragraph.fontFamily}
            title="当前段落字体"
            onChange={(e) =>
              updateParagraph(paragraph.id, (p) => {
                p.fontFamily = e.target.value;
              })
            }
          >
            {!FONT_FAMILIES.includes(paragraph.fontFamily) && (
              <option value={paragraph.fontFamily}>
                {paragraph.fontFamily}
              </option>
            )}
            {FONT_FAMILIES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <FontSizePicker
          value={paragraph.fontSize}
          onChange={(v) =>
            updateParagraph(paragraph.id, (p) => {
              p.fontSize = v;
            })
          }
        />
      </div>

      <div className="text-editor-format">
        <TextStyleField
          bold={paragraph.fontWeight >= 600}
          italic={paragraph.italic === true}
          underline={paragraph.underline === true}
          onToggleBold={() => toggleBold(paragraph)}
          onToggleItalic={() => toggleItalic(paragraph)}
          onToggleUnderline={() => toggleUnderline(paragraph)}
        />
        <TextAlignField
          label=""
          value={paragraph.align}
          onChange={(v) =>
            updateParagraph(paragraph.id, (p) => {
              p.align = v;
            })
          }
        />
        <label className="text-editor-lineheight">
          <span className="num-label">行高</span>
          <input
            className="mini-num"
            type="number"
            min={0.5}
            max={5}
            step={0.05}
            value={paragraph.lineHeight}
            onChange={(e) =>
              updateParagraph(paragraph.id, (p) => {
                p.lineHeight = Math.max(
                  0.5,
                  Number(e.target.value) || 1.2,
                );
              })
            }
          />
        </label>
      </div>

      <div className="text-editor-format">
        <ColorField
          label="字体颜色"
          value={paragraph.color}
          onChange={(v) =>
            updateParagraph(paragraph.id, (p) => {
              p.color = v;
            })
          }
        />
      </div>

      <div className="paragraph-list" role="list" aria-label="文本段落">
        {el.paragraphs.map((p, idx) => {
          const active = p.id === paragraph.id;
          return (
            <div
              key={p.id}
              role="listitem"
              className={`paragraph-row ${active ? "active" : ""}`}
              onMouseDown={() => setSelectedId(p.id)}
            >
              <span className="paragraph-index" title={`第 ${idx + 1} 段`}>
                {idx + 1}
              </span>
              <input
                ref={(node) => {
                  if (node) inputRefs.current.set(p.id, node);
                  else inputRefs.current.delete(p.id);
                }}
                className="paragraph-input"
                value={p.text}
                placeholder={
                  idx === 0 ? "输入文字，按 Enter 新建下一段…" : "新段落…"
                }
                aria-label={`第 ${idx + 1} 段文字`}
                autoFocus={idx === 0}
                onFocus={() => {
                  setSelectedId(p.id);
                  beginPreview();
                }}
                onChange={(e) => setParagraphText(p.id, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    close();
                    return;
                  }
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const input = e.currentTarget;
                    splitParagraph(
                      p.id,
                      input.selectionStart ?? input.value.length,
                      input.selectionEnd ?? input.value.length,
                    );
                    return;
                  }
                  if (
                    e.key === "Backspace" &&
                    e.currentTarget.value === "" &&
                    el.paragraphs.length > 1
                  ) {
                    e.preventDefault();
                    removeParagraph(p.id);
                    return;
                  }
                  if (e.key === "Escape") {
                    e.stopPropagation();
                    close();
                    return;
                  }
                  if (
                    (e.ctrlKey || e.metaKey) &&
                    !e.altKey &&
                    e.key.toLowerCase() === "b"
                  ) {
                    e.preventDefault();
                    toggleBold(p);
                  } else if (
                    (e.ctrlKey || e.metaKey) &&
                    !e.altKey &&
                    e.key.toLowerCase() === "i"
                  ) {
                    e.preventDefault();
                    toggleItalic(p);
                  } else if (
                    (e.ctrlKey || e.metaKey) &&
                    !e.altKey &&
                    e.key.toLowerCase() === "u"
                  ) {
                    e.preventDefault();
                    toggleUnderline(p);
                  }
                }}
              />
              {el.paragraphs.length > 1 && (
                <button
                  type="button"
                  className="icon-btn small paragraph-remove-btn"
                  title="删除该段落"
                  aria-label={`删除第 ${idx + 1} 段`}
                  onClick={() => removeParagraph(p.id)}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-editor-hint">
        点击段落可单独设置字体、字号、颜色、对齐和加粗 / 倾斜 / 下划线；按 Enter 新建下一段，空段落按 Backspace 删除，Ctrl + Enter 完成编辑。
      </p>
    </div>
  );
}

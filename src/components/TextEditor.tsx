import { useMemo } from "react";
import { X } from "lucide-react";
import { useActivePage, useEditor } from "../store/editor";
import { FONT_FAMILIES, createParagraph } from "../lib/defaults";
import { toHex } from "../lib/color";
import { TextElement } from "../types";

export default function TextEditor() {
  const page = useActivePage();
  const editingTextId = useEditor((s) => s.editingTextId);
  const updateElement = useEditor((s) => s.updateElement);
  const liveUpdateElement = useEditor((s) => s.liveUpdateElement);
  const commitPreview = useEditor((s) => s.commitPreview);
  const beginPreview = useEditor((s) => s.beginPreview);
  const setEditingTextId = useEditor((s) => s.setEditingTextId);

  const el = useMemo(
    () =>
      page.elements.find(
        (e) => e.id === editingTextId && e.type === "text",
      ) as TextElement | undefined,
    [page, editingTextId],
  );

  if (!el) return null;

  const close = () => {
    commitPreview();
    setEditingTextId(null);
  };

  return (
    <div className="text-editor" onMouseDown={(e) => e.stopPropagation()}>
      <div className="text-editor-head">
        <span>编辑文本</span>
        <button className="icon-btn" onClick={close} title="关闭">
          <X size={16} />
        </button>
      </div>
      <div className="text-editor-body">
        {el.paragraphs.map((p, idx) => (
          <div key={p.id} className="text-editor-para">
            <div className="text-editor-meta">
              <span className="muted">段落 {idx + 1}</span>
              <input
                className="mini-num"
                type="number"
                min={4}
                max={400}
                value={p.fontSize}
                title="字号"
                onChange={(e) =>
                  updateElement(el.id, (d) => {
                    if (d.type === "text" && d.paragraphs[idx]) {
                      d.paragraphs[idx].fontSize = Math.max(
                        4,
                        Number(e.target.value) || 4,
                      );
                    }
                  })
                }
              />
              <input
                className="mini-color"
                type="color"
                value={toHex(p.color)}
                title="文字颜色"
                onChange={(e) =>
                  liveUpdateElement(el.id, (d) => {
                    if (d.type === "text" && d.paragraphs[idx]) {
                      d.paragraphs[idx].color = e.target.value;
                    }
                  })
                }
              />
              <select
                className="mini-select"
                value={p.align}
                title="对齐方式"
                onChange={(e) =>
                  updateElement(el.id, (d) => {
                    if (d.type === "text" && d.paragraphs[idx]) {
                      d.paragraphs[idx].align = e.target.value as
                        | "left"
                        | "center"
                        | "right";
                    }
                  })
                }
              >
                <option value="left">左对齐</option>
                <option value="center">居中</option>
                <option value="right">右对齐</option>
              </select>
              <select
                className="mini-select"
                value={p.fontWeight}
                title="字体粗细"
                onChange={(e) =>
                  updateElement(el.id, (d) => {
                    if (d.type === "text" && d.paragraphs[idx]) {
                      d.paragraphs[idx].fontWeight = Number(e.target.value);
                    }
                  })
                }
              >
                {[300, 400, 500, 600, 700, 800, 900].map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
              <button
                className="icon-btn"
                title="删除段落"
                disabled={el.paragraphs.length <= 1}
                onClick={() =>
                  updateElement(el.id, (d) => {
                    if (d.type === "text") {
                      d.paragraphs = d.paragraphs.filter(
                        (pp) => pp.id !== p.id,
                      );
                    }
                  })
                }
              >
                <X size={14} />
              </button>
            </div>
            <div className="text-editor-meta">
              <select
                className="mini-select"
                style={{ flex: 1, minWidth: 0 }}
                value={p.fontFamily}
                title="字体"
                onChange={(e) =>
                  updateElement(el.id, (d) => {
                    if (d.type === "text" && d.paragraphs[idx]) {
                      d.paragraphs[idx].fontFamily = e.target.value;
                    }
                  })
                }
              >
                {!FONT_FAMILIES.includes(p.fontFamily) && (
                  <option value={p.fontFamily}>{p.fontFamily}</option>
                )}
                {FONT_FAMILIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <span className="muted small-text">行高</span>
              <input
                className="mini-num"
                type="number"
                min={0.5}
                max={5}
                step={0.05}
                value={p.lineHeight}
                onChange={(e) =>
                  updateElement(el.id, (d) => {
                    if (d.type === "text" && d.paragraphs[idx]) {
                      d.paragraphs[idx].lineHeight = Math.max(
                        0.5,
                        Number(e.target.value) || 1.2,
                      );
                    }
                  })
                }
              />
              <span className="muted small-text">段后</span>
              <input
                className="mini-num"
                type="number"
                min={0}
                max={400}
                value={p.spaceAfter}
                onChange={(e) =>
                  updateElement(el.id, (d) => {
                    if (d.type === "text" && d.paragraphs[idx]) {
                      d.paragraphs[idx].spaceAfter = Math.max(
                        0,
                        Number(e.target.value) || 0,
                      );
                    }
                  })
                }
              />
            </div>
            <textarea
              className="text-editor-area"
              value={p.text}
              placeholder="输入文字…"
              onFocus={() => beginPreview()}
              onChange={(e) => {
                const value = e.target.value;
                liveUpdateElement(el.id, (d) => {
                  if (d.type === "text" && d.paragraphs[idx]) {
                    d.paragraphs[idx].text = value;
                  }
                });
              }}
            />
          </div>
        ))}
      </div>
      <button
        className="btn small full"
        onClick={() =>
          updateElement(el.id, (d) => {
            if (d.type === "text") {
              const last = d.paragraphs[d.paragraphs.length - 1];
              const base = last
                ? {
                    fontFamily: last.fontFamily,
                    fontSize: last.fontSize,
                    fontWeight: last.fontWeight,
                    color: last.color,
                    opacity: last.opacity,
                    align: last.align,
                    lineHeight: last.lineHeight,
                    spaceAfter: last.spaceAfter,
                  }
                : {};
              d.paragraphs.push(createParagraph({ ...base, text: "" }));
            }
          })
        }
      >
        + 添加段落
      </button>
    </div>
  );
}

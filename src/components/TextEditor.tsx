import { useMemo } from "react";
import { X } from "lucide-react";
import { useActivePage, useEditor } from "../store/editor";
import { FONT_FAMILIES } from "../lib/defaults";
import { ColorField, FontSizePicker, TextAlignField } from "./fields";
import { TextElement, TextParagraph } from "../types";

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
  const paragraph = el.paragraphs[0];
  if (!paragraph) return null;

  const close = () => {
    commitPreview();
    setEditingTextId(null);
  };

  /** 卡片只保留一个文本块，所有格式调整都作用在这一块上 */
  const updateTextStyle = (fn: (p: TextParagraph) => void) => {
    updateElement(el.id, (d) => {
      if (d.type !== "text") return;
      const current = d.paragraphs[0];
      if (!current) return;
      fn(current);
      d.paragraphs = [{ ...current, spaceAfter: 0 }];
    });
  };
  const setText = (value: string) => {
    liveUpdateElement(el.id, (d) => {
      if (d.type !== "text") return;
      const current = d.paragraphs[0];
      if (!current) return;
      d.paragraphs = [{ ...current, text: value, spaceAfter: 0 }];
    });
  };

  return (
    <div
      className="text-editor no-pan"
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="text-editor-head">
        <span>编辑文本</span>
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
            title="字体"
            onChange={(e) =>
              updateTextStyle((p) => {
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
            updateTextStyle((p) => {
              p.fontSize = v;
            })
          }
        />
      </div>

      <div className="text-editor-format">
        <TextAlignField
          value={paragraph.align}
          onChange={(v) =>
            updateTextStyle((p) => {
              p.align = v;
            })
          }
        />
        <label className="text-editor-weight">
          <span className="num-label">粗细</span>
          <select
            className="mini-select"
            value={paragraph.fontWeight}
            title="字体粗细"
            onChange={(e) =>
              updateTextStyle((p) => {
                p.fontWeight = Number(e.target.value);
              })
            }
          >
            {[300, 400, 500, 600, 700, 800, 900].map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </label>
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
              updateTextStyle((p) => {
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
            updateTextStyle((p) => {
              p.color = v;
            })
          }
        />
      </div>

      <textarea
        className="text-editor-area main"
        value={paragraph.text}
        placeholder="输入文字，按 Enter 换行…"
        autoFocus
        onFocus={() => beginPreview()}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            close();
          }
        }}
      />
      <p className="text-editor-hint">
        按 Enter 直接换行；Ctrl + Enter 或点击右上角 × 完成编辑。
      </p>
    </div>
  );
}

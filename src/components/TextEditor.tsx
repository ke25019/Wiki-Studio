import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { useActivePage, useEditor } from "../store/editor";
import { FONT_FAMILIES } from "../lib/defaults";
import {
  ColorField,
  FontSizePicker,
  TextAlignField,
  TextStyleField,
} from "./fields";
import { TextElement } from "../types";
import {
  applyStyleToRange,
  replaceTextPreserveRuns,
  styleAtOffset,
  type TextStylePatch,
} from "../lib/richText";
import { toast } from "../store/toast";

export default function TextEditor() {
  const page = useActivePage();
  const editingTextId = useEditor((s) => s.editingTextId);
  const updateElement = useEditor((s) => s.updateElement);
  const liveUpdateElement = useEditor((s) => s.liveUpdateElement);
  const commitPreview = useEditor((s) => s.commitPreview);
  const beginPreview = useEditor((s) => s.beginPreview);
  const setEditingTextId = useEditor((s) => s.setEditingTextId);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const rangeRef = useRef({ start: 0, end: 0 });
  const [range, setRange] = useState({ start: 0, end: 0 });

  const el = useMemo(
    () =>
      page.elements.find(
        (e) => e.id === editingTextId && e.type === "text",
      ) as TextElement | undefined,
    [page, editingTextId],
  );
  const paragraph = el?.paragraphs[0];

  useEffect(() => {
    if (editingTextId) {
      rangeRef.current = { start: 0, end: 0 };
      setRange({ start: 0, end: 0 });
    }
  }, [editingTextId]);

  if (!el || !paragraph) return null;

  const close = () => {
    commitPreview();
    setEditingTextId(null);
  };

  const syncSelection = () => {
    const area = areaRef.current;
    if (!area) return;
    const next = {
      start: area.selectionStart ?? 0,
      end: area.selectionEnd ?? 0,
    };
    rangeRef.current = next;
    setRange(next);
  };

  const activeStyle = styleAtOffset(paragraph, range.start);
  const selectedCount = Math.max(0, range.end - range.start);

  /** 选中文本范围后，仅给选中的字符应用样式；未选中时提示先选择文字 */
  const applySelected = (patch: TextStylePatch) => {
    const { start, end } = rangeRef.current;
    if (start === end) {
      toast("请先在文本框中选中要修改的文字，再设置字体、字号、颜色或字形", "error");
      return;
    }
    updateElement(el.id, (d) => {
      if (d.type !== "text") return;
      const p = d.paragraphs[0];
      if (p) applyStyleToRange(p, start, end, patch);
    });
  };

  const setAlign = (align: "left" | "center" | "right") =>
    updateElement(el.id, (d) => {
      if (d.type !== "text") return;
      d.paragraphs.forEach((p) => {
        p.align = align;
      });
    });
  const setLineHeight = (lineHeight: number) =>
    updateElement(el.id, (d) => {
      if (d.type !== "text") return;
      d.paragraphs.forEach((p) => {
        p.lineHeight = lineHeight;
      });
    });

  const toggleBold = () =>
    applySelected({ fontWeight: activeStyle.fontWeight >= 600 ? 400 : 700 });
  const toggleItalic = () => applySelected({ italic: !activeStyle.italic });
  const toggleUnderline = () =>
    applySelected({ underline: !activeStyle.underline });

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
            value={activeStyle.fontFamily}
            title="选中文字的字体"
            onChange={(e) => applySelected({ fontFamily: e.target.value })}
          >
            {!FONT_FAMILIES.includes(activeStyle.fontFamily) && (
              <option value={activeStyle.fontFamily}>
                {activeStyle.fontFamily}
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
          value={activeStyle.fontSize}
          onChange={(v) => applySelected({ fontSize: v })}
        />
      </div>

      <div className="text-editor-format">
        <TextStyleField
          bold={activeStyle.fontWeight >= 600}
          italic={activeStyle.italic}
          underline={activeStyle.underline}
          onToggleBold={toggleBold}
          onToggleItalic={toggleItalic}
          onToggleUnderline={toggleUnderline}
        />
        <TextAlignField
          label=""
          value={paragraph.align}
          onChange={setAlign}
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
              setLineHeight(Math.max(0.5, Number(e.target.value) || 1.2))
            }
          />
        </label>
      </div>

      <div className="text-editor-format">
        <ColorField
          label="字体颜色"
          value={activeStyle.color}
          onChange={(v) => applySelected({ color: v })}
        />
      </div>

      <textarea
        ref={areaRef}
        className="text-editor-area main"
        value={paragraph.text}
        placeholder="输入文字，按 Enter 换行…"
        autoFocus
        spellCheck={false}
        onFocus={() => beginPreview()}
        onSelect={syncSelection}
        onKeyUp={syncSelection}
        onMouseUp={syncSelection}
        onChange={(e) => {
          const value = e.target.value;
          liveUpdateElement(el.id, (d) => {
            if (d.type !== "text") return;
            const p = d.paragraphs[0];
            if (p) replaceTextPreserveRuns(p, value);
          });
          const next = {
            start: e.target.selectionStart ?? 0,
            end: e.target.selectionEnd ?? 0,
          };
          rangeRef.current = next;
          setRange(next);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            close();
            return;
          }
          if (e.key === "Escape") {
            e.stopPropagation();
            close();
            return;
          }
          if ((e.ctrlKey || e.metaKey) && !e.altKey) {
            const key = e.key.toLowerCase();
            if (key === "b") {
              e.preventDefault();
              toggleBold();
            } else if (key === "i") {
              e.preventDefault();
              toggleItalic();
            } else if (key === "u") {
              e.preventDefault();
              toggleUnderline();
            }
          }
        }}
      />

      <div className="text-editor-selection-info">
        {selectedCount > 0
          ? `已选中 ${selectedCount} 个字符 · 上方字体 / 字号 / 颜色 / 字形只作用于选区，对齐和行高作用于整段文字`
          : "在文本框中拖选或双击选中一段文字，再用上方按钮单独设置样式；按 Enter 换行，Ctrl + Enter 完成"}
      </div>
    </div>
  );
}

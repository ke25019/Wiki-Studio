import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignHorizontalSpaceAround,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignVerticalSpaceAround,
  ArrowDown,
  ArrowUp,
  BringToFront,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Lock,
  SendToBack,
  Square,
  Trash2,
  Type,
  Unlock,
} from "lucide-react";
import { useActivePage, useEditor, useSelectedElement } from "../store/editor";
import {
  CARD_FILL,
  FONT_FAMILIES,
  cardShadow,
  createParagraph,
} from "../lib/defaults";
import {
  ColorField,
  FontSizePicker,
  Grid2,
  NumberField,
  Section,
  Segmented,
  SliderField,
  TextAlignField,
  TextStyleField,
  ToggleRow,
} from "./fields";
import { fileToAsset } from "../lib/imageFiles";
import { toHex } from "../lib/color";
import {
  applyStyleToAllRuns,
  styleFromParagraph,
  type TextStylePatch,
} from "../lib/richText";
import { toast } from "../store/toast";
import Modal from "./Modal";
import {
  CornerRadius,
  Element,
  ImageCrop,
  ImageElement,
  ImageMask,
  PageBackground,
  ShadowStyle,
  ShapeElement,
  TextElement,
} from "../types";

type RightTab = "props" | "canvas" | "layers";

export default function RightPanel() {
  const [tab, setTab] = useState<RightTab>("props");
  const selectedIds = useEditor((s) => s.selectedIds);
  const prevSelection = useRef("");

  // 在「画布」标签下选中新元素时，自动切到属性页，避免看不到元素属性
  useEffect(() => {
    const sig = selectedIds.join(",");
    if (sig && sig !== prevSelection.current) {
      setTab((t) => (t === "canvas" ? "props" : t));
    }
    prevSelection.current = sig;
  }, [selectedIds]);

  return (
    <aside className="right-panel">
      <div className="side-tabs">
        <button
          className={`side-tab ${tab === "props" ? "active" : ""}`}
          onClick={() => setTab("props")}
        >
          <span>属性</span>
        </button>
        <button
          className={`side-tab ${tab === "canvas" ? "active" : ""}`}
          onClick={() => setTab("canvas")}
        >
          <span>画布</span>
        </button>
        <button
          className={`side-tab ${tab === "layers" ? "active" : ""}`}
          onClick={() => setTab("layers")}
        >
          <span>图层</span>
        </button>
      </div>
      <div className="right-body">
        {tab === "props" ? (
          <PropsTab />
        ) : tab === "canvas" ? (
          <CanvasTab />
        ) : (
          <LayersTab />
        )}
      </div>
    </aside>
  );
}

function CommitInput({
  value,
  onCommit,
  className = "text-input",
  placeholder,
}: {
  value: string;
  onCommit: (v: string) => void;
  className?: string;
  placeholder?: string;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const commit = () => {
    const v = text.trim();
    if (v && v !== value) onCommit(v);
    else setText(value);
  };
  return (
    <input
      className={className}
      value={text}
      placeholder={placeholder}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") {
          setText(value);
          (e.target as HTMLInputElement).blur();
        }
      }}
    />
  );
}

/* ------------------------------- 属性页 ------------------------------- */

function PropsTab() {
  const el = useSelectedElement();
  const selectedIds = useEditor((s) => s.selectedIds);
  if (!el) return <CanvasTab />;
  return (
    <div>
      {selectedIds.length > 1 && (
        <p className="panel-hint">
          已选中 {selectedIds.length} 个元素，下方显示第一个元素的属性；对齐与层级按钮会作用于全部选中元素。
        </p>
      )}
      <ElementProps el={el} />
    </div>
  );
}

const textPresets: {
  key: string;
  label: string;
  apply: (d: TextElement) => void;
}[] = [
  {
    key: "card",
    label: "信息卡片",
    apply: (d) => {
      d.fill = CARD_FILL;
      d.fillOpacity = 0.92;
      d.cornerRadius = { tl: 14, tr: 14, br: 14, bl: 14 };
      d.radiusLinked = true;
      d.borderColor = "#D8CDB4";
      d.borderWidth = 1;
      d.borderOpacity = 0.5;
      d.shadow = cardShadow();
      d.paddingTop = d.paddingRight = d.paddingBottom = d.paddingLeft = 18;
      d.verticalAlign = "top";
      d.backdropBlur = 0;
    },
  },
  {
    key: "glass",
    label: "浅色卡片",
    apply: (d) => {
      d.fill = "#FFFFFF";
      d.fillOpacity = 0.82;
      d.cornerRadius = { tl: 16, tr: 16, br: 16, bl: 16 };
      d.radiusLinked = true;
      d.borderColor = "#FFFFFF";
      d.borderWidth = 1;
      d.borderOpacity = 0.7;
      d.shadow = {
        enabled: true,
        color: "#0F172A",
        opacity: 0.14,
        blur: 24,
        offsetX: 0,
        offsetY: 6,
      };
      d.paddingTop = d.paddingRight = d.paddingBottom = d.paddingLeft = 20;
      d.verticalAlign = "top";
      d.backdropBlur = 0;
    },
  },
  {
    key: "plain",
    label: "无背景",
    apply: (d) => {
      d.fillOpacity = 0;
      d.borderWidth = 0;
      d.shadow = { ...d.shadow, enabled: false };
      d.backdropBlur = 0;
      d.paddingTop = d.paddingRight = d.paddingBottom = d.paddingLeft = 8;
    },
  },
  {
    key: "tag",
    label: "标签胶囊",
    apply: (d) => {
      d.fill = "#F3E7CF";
      d.fillOpacity = 0.95;
      d.cornerRadius = { tl: 999, tr: 999, br: 999, bl: 999 };
      d.radiusLinked = true;
      d.borderWidth = 0;
      d.shadow = { ...d.shadow, enabled: false };
      d.paddingTop = d.paddingRight = d.paddingBottom = d.paddingLeft = 8;
      d.verticalAlign = "middle";
      d.backdropBlur = 0;
    },
  },
  {
    key: "dark",
    label: "深色卡片",
    apply: (d) => {
      d.fill = "#2F3E4E";
      d.fillOpacity = 0.92;
      d.cornerRadius = { tl: 14, tr: 14, br: 14, bl: 14 };
      d.radiusLinked = true;
      d.borderWidth = 0;
      d.shadow = cardShadow();
      d.paragraphs.forEach((p) => {
        p.color = "#F5EFE3";
        applyStyleToAllRuns(p, { color: "#F5EFE3" });
      });
      d.paddingTop = d.paddingRight = d.paddingBottom = d.paddingLeft = 18;
      d.verticalAlign = "top";
    },
  },
];

const imagePresets: {
  key: string;
  label: string;
  apply: (d: ImageElement) => void;
}[] = [
  {
    key: "default",
    label: "默认卡片",
    apply: (d) => {
      d.fill = CARD_FILL;
      d.fillOpacity = 0.92;
      d.cornerRadius = { tl: 14, tr: 14, br: 14, bl: 14 };
      d.radiusLinked = true;
      d.paddingTop = d.paddingRight = d.paddingBottom = d.paddingLeft = 18;
      d.borderColor = "#D8CDB4";
      d.borderWidth = 0;
      d.borderOpacity = 1;
      d.shadow = cardShadow();
    },
  },
  {
    key: "rounded",
    label: "圆角",
    apply: (d) => {
      d.cornerRadius = { tl: 16, tr: 16, br: 16, bl: 16 };
      d.radiusLinked = true;
      d.borderWidth = 0;
      d.shadow = { ...d.shadow, enabled: false };
    },
  },
  {
    key: "round",
    label: "大圆角",
    apply: (d) => {
      d.cornerRadius = { tl: 999, tr: 999, br: 999, bl: 999 };
      d.radiusLinked = true;
      d.borderWidth = 0;
      d.shadow = { ...d.shadow, enabled: false };
    },
  },
  {
    key: "frame",
    label: "白边卡片",
    apply: (d) => {
      d.cornerRadius = { tl: 12, tr: 12, br: 12, bl: 12 };
      d.radiusLinked = true;
      d.fill = "#FFFFFF";
      d.fillOpacity = 0.82;
      d.paddingTop = d.paddingRight = d.paddingBottom = d.paddingLeft = 16;
      d.borderColor = "#FFFFFF";
      d.borderWidth = 1;
      d.borderOpacity = 1;
      d.shadow = {
        enabled: true,
        color: "#0F172A",
        opacity: 0.2,
        blur: 20,
        offsetX: 0,
        offsetY: 6,
      };
    },
  },
  {
    key: "plain",
    label: "原图",
    apply: (d) => {
      d.cornerRadius = { tl: 0, tr: 0, br: 0, bl: 0 };
      d.radiusLinked = true;
      d.fillOpacity = 0;
      d.paddingTop = d.paddingRight = d.paddingBottom = d.paddingLeft = 0;
      d.borderWidth = 0;
      d.shadow = { ...d.shadow, enabled: false };
    },
  },
];

const shapePresets: {
  key: string;
  label: string;
  apply: (d: ShapeElement) => void;
}[] = [
  {
    key: "card",
    label: "卡片底",
    apply: (d) => {
      d.fill = CARD_FILL;
      d.fillOpacity = 0.94;
      d.cornerRadius = { tl: 16, tr: 16, br: 16, bl: 16 };
      d.radiusLinked = true;
      d.borderWidth = 0;
      d.shadow = cardShadow();
    },
  },
  {
    key: "accent",
    label: "强调条",
    apply: (d) => {
      d.fill = "#C9A96A";
      d.fillOpacity = 1;
      d.cornerRadius = { tl: 6, tr: 6, br: 6, bl: 6 };
      d.radiusLinked = true;
      d.borderWidth = 0;
      d.shadow = { ...d.shadow, enabled: false };
    },
  },
  {
    key: "outline",
    label: "描边",
    apply: (d) => {
      d.fillOpacity = 0;
      d.borderColor = "#C9A96A";
      d.borderWidth = 2;
      d.borderOpacity = 1;
      d.shadow = { ...d.shadow, enabled: false };
    },
  },
  {
    key: "divider",
    label: "分隔条",
    apply: (d) => {
      d.fill = "#2F3E4E";
      d.fillOpacity = 0.12;
      d.cornerRadius = { tl: 2, tr: 2, br: 2, bl: 2 };
      d.radiusLinked = true;
      d.borderWidth = 0;
      d.shadow = { ...d.shadow, enabled: false };
    },
  },
];

function RadiusFields({
  value,
  linked,
  onChange,
}: {
  value: CornerRadius;
  linked: boolean;
  onChange: (r: CornerRadius, linked: boolean) => void;
}) {
  return (
    <>
      <ToggleRow
        label="统一圆角"
        checked={linked}
        onChange={(v) => onChange(v ? { tl: value.tl, tr: value.tl, br: value.tl, bl: value.tl } : value, v)}
      />
      {linked ? (
        <NumberField
          label="圆角"
          value={value.tl}
          min={0}
          max={999}
          onChange={(v) => onChange({ tl: v, tr: v, br: v, bl: v }, true)}
        />
      ) : (
        <Grid2>
          <NumberField label="左上" value={value.tl} min={0} max={999} onChange={(v) => onChange({ ...value, tl: v }, false)} />
          <NumberField label="右上" value={value.tr} min={0} max={999} onChange={(v) => onChange({ ...value, tr: v }, false)} />
          <NumberField label="左下" value={value.bl} min={0} max={999} onChange={(v) => onChange({ ...value, bl: v }, false)} />
          <NumberField label="右下" value={value.br} min={0} max={999} onChange={(v) => onChange({ ...value, br: v }, false)} />
        </Grid2>
      )}
    </>
  );
}

function ShadowFields({
  shadow,
  onChange,
}: {
  shadow: ShadowStyle;
  onChange: (s: ShadowStyle) => void;
}) {
  return (
    <>
      <ToggleRow
        label="启用阴影"
        checked={shadow.enabled}
        onChange={(v) => onChange({ ...shadow, enabled: v })}
      />
      {shadow.enabled && (
        <>
          <ColorField
            label="阴影颜色"
            value={shadow.color}
            onChange={(v) => onChange({ ...shadow, color: v })}
          />
          <SliderField
            label="阴影透明度"
            value={shadow.opacity}
            onChange={(v) => onChange({ ...shadow, opacity: v })}
          />
          <Grid2>
            <NumberField label="模糊" value={shadow.blur} min={0} max={200} onChange={(v) => onChange({ ...shadow, blur: v })} />
            <NumberField label="X 偏移" value={shadow.offsetX} min={-200} max={200} onChange={(v) => onChange({ ...shadow, offsetX: v })} />
            <NumberField label="Y 偏移" value={shadow.offsetY} min={-200} max={200} onChange={(v) => onChange({ ...shadow, offsetY: v })} />
          </Grid2>
        </>
      )}
    </>
  );
}

function ElementProps({ el }: { el: Element }) {
  const updateElement = useEditor((s) => s.updateElement);
  const replaceElementAsset = useEditor((s) => s.replaceElementAsset);
  const setSelected = useEditor((s) => s.setSelected);
  const setEditingTextId = useEditor((s) => s.setEditingTextId);
  const selectedIds = useEditor((s) => s.selectedIds);
  const alignSelection = useEditor((s) => s.alignSelection);
  const distributeSelection = useEditor((s) => s.distributeSelection);
  const bringToFront = useEditor((s) => s.bringToFront);
  const sendToBack = useEditor((s) => s.sendToBack);
  const bringForward = useEditor((s) => s.bringForward);
  const sendBackward = useEditor((s) => s.sendBackward);
  const duplicateSelected = useEditor((s) => s.duplicateSelected);
  const deleteSelected = useEditor((s) => s.deleteSelected);
  const moveSelectedToPage = useEditor((s) => s.moveSelectedToPage);
  const matchSelectionSize = useEditor((s) => s.matchSelectionSize);
  const startEyedropper = useEditor((s) => s.startEyedropper);
  const project = useEditor((s) => s.project);
  const activePage = useActivePage();
  const [moveOpen, setMoveOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const updateEl = (fn: (d: Element) => void) => updateElement(el.id, fn);
  const live = (fn: (d: Element) => void) =>
    useEditor.getState().liveUpdateElement(el.id, fn);
  const begin = () => useEditor.getState().beginPreview();
  const commit = () => useEditor.getState().commitPreview();

  const typeLabel =
    el.type === "text" ? "文本" : el.type === "image" ? "图片" : "形状";
  const isText = el.type === "text";
  const isImage = el.type === "image";
  const isShape = el.type === "shape";

  const firstParagraph = isText
    ? (el as TextElement).paragraphs[0] ??
      createParagraph({ text: "" })
    : null;

  const applyAllParagraphs = (
    fn: (p: TextElement["paragraphs"][number]) => void,
  ) =>
    updateEl((d) => {
      if (d.type !== "text") return;
      d.paragraphs.forEach((p) => {
        const before = styleFromParagraph(p);
        fn(p);
        const after = styleFromParagraph(p);
        const patch: TextStylePatch = {};
        (Object.keys(after) as (keyof typeof after)[]).forEach((key) => {
          if (after[key] !== before[key]) {
            (patch as Record<string, unknown>)[key] = after[key];
          }
        });
        if (Object.keys(patch).length) {
          applyStyleToAllRuns(p, patch);
        }
      });
    });

  const applyPreset = (key: string) => {
    if (el.type === "text") {
      const preset = textPresets.find((p) => p.key === key);
      updateEl((d) => {
        if (d.type === "text" && preset) preset.apply(d);
      });
    } else if (el.type === "image") {
      const preset = imagePresets.find((p) => p.key === key);
      updateEl((d) => {
        if (d.type === "image" && preset) preset.apply(d);
      });
    } else {
      const preset = shapePresets.find((p) => p.key === key);
      updateEl((d) => {
        if (d.type === "shape" && preset) preset.apply(d);
      });
    }
  };

  const presets =
    el.type === "text"
      ? textPresets
      : el.type === "image"
        ? imagePresets
        : shapePresets;

  const asset = isImage ? project.assets[(el as ImageElement).assetId] : null;
  const imageCrop: ImageCrop =
    el.type === "image"
      ? el.crop ?? { x: 0, y: 0, width: 1, height: 1 }
      : { x: 0, y: 0, width: 1, height: 1 };

  const pickElementColor = (
    field: "fill" | "borderColor" | "textColor",
  ) => startEyedropper({ elementId: el.id, field });

  const setImageCrop = (patch: Partial<ImageCrop>, isLive = false) => {
    const apply = (d: Element) => {
      if (d.type !== "image") return;
      const c = d.crop ?? { x: 0, y: 0, width: 1, height: 1 };
      const next = { ...c, ...patch };
      next.width = Math.min(1, Math.max(0.01, next.width));
      next.height = Math.min(1, Math.max(0.01, next.height));
      next.x = Math.min(1 - next.width, Math.max(0, next.x));
      next.y = Math.min(1 - next.height, Math.max(0, next.y));
      d.crop = next;
    };
    if (isLive) live(apply);
    else updateEl(apply);
  };

  return (
    <div className="props">
      <div className="props-head">
        <span className="badge">{typeLabel}</span>
        <CommitInput
          value={el.name}
          onCommit={(v) => updateEl((d) => void (d.name = v))}
        />
        <button
          className="icon-btn"
          title={el.hidden ? "显示" : "隐藏"}
          onClick={() => updateEl((d) => void (d.hidden = !d.hidden))}
        >
          {el.hidden ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
        <button
          className="icon-btn"
          title={el.locked ? "解锁" : "锁定"}
          onClick={() => updateEl((d) => void (d.locked = !d.locked))}
        >
          {el.locked ? <Lock size={15} /> : <Unlock size={15} />}
        </button>
        <button
          className="icon-btn"
          title="复制元素 (Ctrl+D)"
          onClick={duplicateSelected}
        >
          <Copy size={15} />
        </button>
        <button
          className="icon-btn danger"
          title="删除元素 (Delete)"
          onClick={deleteSelected}
        >
          <Trash2 size={15} />
        </button>
      </div>

      <Section title="样式预设">
        <div className="chip-row">
          {presets.map((p) => (
            <button key={p.key} className="chip" onClick={() => applyPreset(p.key)}>
              {p.label}
            </button>
          ))}
        </div>
        <p className="muted small-text">预设只是快速起点，应用后仍可自由修改所有参数。</p>
      </Section>

      <Section title="位置与尺寸">
        <Grid2>
          <NumberField label="X" value={el.x} onChange={(v) => updateEl((d) => void (d.x = v))} />
          <NumberField label="Y" value={el.y} onChange={(v) => updateEl((d) => void (d.y = v))} />
          <NumberField label="宽" value={el.width} min={4} onChange={(v) => updateEl((d) => void (d.width = v))} />
          <NumberField label="高" value={el.height} min={4} onChange={(v) => updateEl((d) => void (d.height = v))} />
          <NumberField label="旋转" value={el.rotation} step={0.5} onChange={(v) => updateEl((d) => void (d.rotation = v))} />
        </Grid2>
        {el.type === "image" && (
          <SliderField
            label="元素透明度"
            value={el.opacity}
            onBegin={begin}
            onEnd={commit}
            onChange={(v) => live((d) => void (d.opacity = v))}
          />
        )}
      </Section>

      {isText && firstParagraph && (
        <Section
          title="文字"
          right={
            <button
              className="btn tiny"
              onClick={() => {
                setSelected([el.id]);
                setEditingTextId(el.id);
              }}
            >
              编辑文本…
            </button>
          }
        >
          <p className="muted small-text">
            按 Enter 换行；在「编辑文本…」面板中拖选任意文字范围，可单独设置字体、字号、颜色、加粗、倾斜和下划线，右侧样式作用于全部文字。
          </p>
          <label className="select-row">
            <span>字体</span>
            <select
              className="mini-select wide"
              value={firstParagraph.fontFamily}
              onChange={(e) =>
                applyAllParagraphs((p) => void (p.fontFamily = e.target.value))
              }
            >
              {!FONT_FAMILIES.includes(firstParagraph.fontFamily) && (
                <option value={firstParagraph.fontFamily}>
                  {firstParagraph.fontFamily}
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
            value={firstParagraph.fontSize}
            onChange={(v) => applyAllParagraphs((p) => void (p.fontSize = v))}
          />
          <ColorField
            label="字体颜色"
            value={firstParagraph.color}
            onChange={(v) => applyAllParagraphs((p) => void (p.color = v))}
            onPick={() => pickElementColor("textColor")}
          />
          <TextStyleField
            bold={firstParagraph.fontWeight >= 600}
            italic={firstParagraph.italic === true}
            underline={firstParagraph.underline === true}
            onToggleBold={() =>
              applyAllParagraphs(
                (p) => void (p.fontWeight = p.fontWeight >= 600 ? 400 : 700),
              )
            }
            onToggleItalic={() =>
              applyAllParagraphs((p) => void (p.italic = !p.italic))
            }
            onToggleUnderline={() =>
              applyAllParagraphs((p) => void (p.underline = !p.underline))
            }
          />
          <SliderField
            label="文字透明度"
            value={firstParagraph.opacity}
            onBegin={begin}
            onEnd={commit}
            onChange={(v) => live((d) => {
              if (d.type === "text") d.paragraphs.forEach((p) => {
                p.opacity = v;
                applyStyleToAllRuns(p, { opacity: v });
              });
            })}
          />
          <TextAlignField
            value={firstParagraph.align}
            onChange={(v) =>
              applyAllParagraphs((p) => void (p.align = v))
            }
          />
          <Grid2>
            <NumberField
              label="行高"
              value={firstParagraph.lineHeight}
              step={0.05}
              min={0.5}
              max={5}
              onChange={(v) => applyAllParagraphs((p) => void (p.lineHeight = v))}
            />
          </Grid2>
        </Section>
      )}

      {(el.type === "text" || el.type === "image") && (
        <Section title="卡片外观">
          <ColorField
            label="背景颜色"
            value={el.fill}
            onChange={(v) => updateEl((d) => { if (d.type === "text" || d.type === "image") d.fill = v; })}
            onPick={() => pickElementColor("fill")}
          />
          <SliderField
            label="背景不透明度"
            value={el.fillOpacity}
            onBegin={begin}
            onEnd={commit}
            onChange={(v) => live((d) => { if (d.type === "text" || d.type === "image") d.fillOpacity = v; })}
          />
          <ColorField
            label="边框颜色"
            value={el.borderColor}
            onChange={(v) => updateEl((d) => void (d.borderColor = v))}
            onPick={() => pickElementColor("borderColor")}
          />
          <Grid2>
            <NumberField label="边框粗细" value={el.borderWidth} min={0} max={100} onChange={(v) => updateEl((d) => void (d.borderWidth = v))} />
            <NumberField label="边框透明度 %" value={Math.round(el.borderOpacity * 100)} min={0} max={100} onChange={(v) => updateEl((d) => void (d.borderOpacity = v / 100))} />
          </Grid2>
          <RadiusFields
            value={el.cornerRadius}
            linked={el.radiusLinked}
            onChange={(r, linked) =>
              updateEl((d) => {
                d.cornerRadius = r;
                d.radiusLinked = linked;
              })
            }
          />
          <div className="sub-title">内边距</div>
          <Grid2>
            <NumberField label="上" value={el.paddingTop} min={0} onChange={(v) => updateEl((d) => { if (d.type === "text" || d.type === "image") d.paddingTop = v; })} />
            <NumberField label="右" value={el.paddingRight} min={0} onChange={(v) => updateEl((d) => { if (d.type === "text" || d.type === "image") d.paddingRight = v; })} />
            <NumberField label="下" value={el.paddingBottom} min={0} onChange={(v) => updateEl((d) => { if (d.type === "text" || d.type === "image") d.paddingBottom = v; })} />
            <NumberField label="左" value={el.paddingLeft} min={0} onChange={(v) => updateEl((d) => { if (d.type === "text" || d.type === "image") d.paddingLeft = v; })} />
          </Grid2>
          {el.type === "text" && (
            <>
              <label className="select-row">
                <span>垂直对齐</span>
                <Segmented
                  value={el.verticalAlign}
                  options={[
                    { label: "顶部", value: "top" },
                    { label: "居中", value: "middle" },
                    { label: "底部", value: "bottom" },
                  ]}
                  onChange={(v) =>
                    updateEl((d) => {
                      if (d.type === "text") d.verticalAlign = v;
                    })
                  }
                />
              </label>
              <NumberField
                label="背景模糊"
                value={el.backdropBlur}
                min={0}
                max={80}
                onChange={(v) => updateEl((d) => { if (d.type === "text") d.backdropBlur = v; })}
              />
              <p className="muted small-text">背景模糊仅在页面背景为图片时生效，数值越大越模糊。</p>
            </>
          )}
        </Section>
      )}

      {el.type === "image" && (
        <Section
          title="图片"
          right={
            <button className="btn tiny" onClick={() => fileRef.current?.click()}>
              更换图片
            </button>
          }
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/webp,image/jpeg"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                const newAsset = await fileToAsset(file);
                replaceElementAsset(el.id, newAsset);
                toast("已更换图片，位置、尺寸与旋转保持不变", "success");
              } catch (err) {
                toast((err as Error).message, "error");
              }
            }}
          />
          <p className="muted small-text">
            当前图片：{asset ? asset.name : "（素材缺失）"}
            {asset ? ` · ${asset.width}×${asset.height}` : ""}
          </p>
          <p className="muted small-text">PNG 透明区域会保留，可显示下方图层内容。</p>
          <label className="select-row">
            <span>适配方式</span>
            <Segmented
              value={el.fit}
              options={[
                { label: "完整", value: "contain" },
                { label: "铺满", value: "cover" },
                { label: "拉伸", value: "stretch" },
              ]}
              onChange={(v) =>
                updateEl((d) => {
                  if (d.type === "image") d.fit = v;
                })
              }
            />
          </label>
          <ToggleRow
            label="锁定宽高比（关闭后可自由拉伸缩放）"
            checked={el.aspectLocked !== false}
            onChange={(v) =>
              updateEl((d) => {
                if (d.type === "image") {
                  d.aspectLocked = v;
                  if (!v) d.fit = "stretch";
                  else if (d.fit === "stretch") d.fit = "contain";
                }
              })
            }
          />
          <label className="select-row">
            <span>形状蒙版</span>
            <select
              className="mini-select wide"
              value={el.mask ?? "none"}
              onChange={(e) =>
                updateEl((d) => {
                  if (d.type === "image") d.mask = e.target.value as ImageMask;
                })
              }
            >
              <option value="none">无</option>
              <option value="rounded">圆角矩形</option>
              <option value="ellipse">椭圆</option>
              <option value="diamond">菱形</option>
              <option value="triangle">三角形</option>
              <option value="star">星形</option>
            </select>
          </label>
        </Section>
      )}

      {el.type === "image" && (
        <Section
          title="图片裁剪"
          right={
            <button
              className="btn tiny"
              onClick={() =>
                updateEl((d) => {
                  if (d.type === "image") {
                    d.crop = { x: 0, y: 0, width: 1, height: 1 };
                  }
                })
              }
            >
              重置裁剪
            </button>
          }
        >
          <p className="muted small-text">
            按原图比例非破坏性裁剪，原始图片文件不会被修改。
          </p>
          <SliderField
            label="裁剪左边界"
            value={imageCrop.x}
            min={0}
            max={Math.max(0, 1 - imageCrop.width)}
            step={0.005}
            onBegin={begin}
            onEnd={commit}
            onChange={(v) => setImageCrop({ x: v }, true)}
          />
          <SliderField
            label="裁剪上边界"
            value={imageCrop.y}
            min={0}
            max={Math.max(0, 1 - imageCrop.height)}
            step={0.005}
            onBegin={begin}
            onEnd={commit}
            onChange={(v) => setImageCrop({ y: v }, true)}
          />
          <SliderField
            label="裁剪宽度"
            value={imageCrop.width}
            min={0.01}
            max={1 - imageCrop.x}
            step={0.005}
            onBegin={begin}
            onEnd={commit}
            onChange={(v) => setImageCrop({ width: v }, true)}
          />
          <SliderField
            label="裁剪高度"
            value={imageCrop.height}
            min={0.01}
            max={1 - imageCrop.y}
            step={0.005}
            onBegin={begin}
            onEnd={commit}
            onChange={(v) => setImageCrop({ height: v }, true)}
          />
          <p className="muted small-text">
            当前裁剪区域：左 {Math.round(imageCrop.x * 100)}% · 上{" "}
            {Math.round(imageCrop.y * 100)}% · 宽 {Math.round(imageCrop.width * 100)}% · 高{" "}
            {Math.round(imageCrop.height * 100)}%
          </p>
        </Section>
      )}

      {el.type === "image" && (
        <Section
          title="图片调整"
          right={
            <button
              className="btn tiny"
              onClick={() =>
                updateEl((d) => {
                  if (d.type === "image") {
                    d.brightness = 1;
                    d.contrast = 1;
                    d.saturation = 1;
                    d.blur = 0;
                  }
                })
              }
            >
              重置
            </button>
          }
        >
          <SliderField
            label="亮度"
            value={el.brightness}
            min={0}
            max={2}
            step={0.01}
            percent={false}
            onBegin={begin}
            onEnd={commit}
            onChange={(v) => live((d) => { if (d.type === "image") d.brightness = v; })}
          />
          <SliderField
            label="对比度"
            value={el.contrast}
            min={0}
            max={2}
            step={0.01}
            percent={false}
            onBegin={begin}
            onEnd={commit}
            onChange={(v) => live((d) => { if (d.type === "image") d.contrast = v; })}
          />
          <SliderField
            label="饱和度"
            value={el.saturation}
            min={0}
            max={2}
            step={0.01}
            percent={false}
            onBegin={begin}
            onEnd={commit}
            onChange={(v) => live((d) => { if (d.type === "image") d.saturation = v; })}
          />
          <SliderField
            label="模糊"
            value={el.blur}
            min={0}
            max={80}
            step={1}
            percent={false}
            onBegin={begin}
            onEnd={commit}
            onChange={(v) => live((d) => { if (d.type === "image") d.blur = v; })}
          />
          <p className="muted small-text">以上调整均为非破坏性处理，不会修改原始图片文件。</p>
        </Section>
      )}

      {el.type === "shape" && (
        <Section title="形状外观">
          <label className="select-row">
            <span>形状</span>
            <Segmented
              value={(el as ShapeElement).shape}
              options={[
                { label: "矩形", value: "rect" },
                { label: "椭圆", value: "ellipse" },
              ]}
              onChange={(v) =>
                updateEl((d) => {
                  if (d.type === "shape") d.shape = v;
                })
              }
            />
          </label>
          <ColorField
            label="填充颜色"
            value={el.fill}
            onChange={(v) => updateEl((d) => { if (d.type === "shape") d.fill = v; })}
            onPick={() => pickElementColor("fill")}
          />
          <SliderField
            label="填充不透明度"
            value={el.fillOpacity}
            onBegin={begin}
            onEnd={commit}
            onChange={(v) => live((d) => { if (d.type === "shape") d.fillOpacity = v; })}
          />
          <ColorField
            label="边框颜色"
            value={el.borderColor}
            onChange={(v) => updateEl((d) => void (d.borderColor = v))}
            onPick={() => pickElementColor("borderColor")}
          />
          <Grid2>
            <NumberField label="边框粗细" value={el.borderWidth} min={0} max={100} onChange={(v) => updateEl((d) => void (d.borderWidth = v))} />
            <NumberField label="边框透明度 %" value={Math.round(el.borderOpacity * 100)} min={0} max={100} onChange={(v) => updateEl((d) => void (d.borderOpacity = v / 100))} />
          </Grid2>
          <RadiusFields
            value={el.cornerRadius}
            linked={el.radiusLinked}
            onChange={(r, linked) =>
              updateEl((d) => {
                d.cornerRadius = r;
                d.radiusLinked = linked;
              })
            }
          />
        </Section>
      )}

      <Section title="阴影">
        <ShadowFields
          shadow={el.shadow}
          onChange={(s) => updateEl((d) => void (d.shadow = s))}
        />
      </Section>

      <Section title="排列与对齐">
        <div className="sub-title">对画布对齐</div>
        <div className="icon-row">
          <button className="tool-btn" title="左对齐" onClick={() => alignSelection("left")}>
            <AlignHorizontalJustifyStart size={17} />
          </button>
          <button className="tool-btn" title="水平居中" onClick={() => alignSelection("hcenter")}>
            <AlignHorizontalJustifyCenter size={17} />
          </button>
          <button className="tool-btn" title="右对齐" onClick={() => alignSelection("right")}>
            <AlignHorizontalJustifyEnd size={17} />
          </button>
          <button className="tool-btn" title="顶对齐" onClick={() => alignSelection("top")}>
            <AlignVerticalJustifyStart size={17} />
          </button>
          <button className="tool-btn" title="垂直居中" onClick={() => alignSelection("vcenter")}>
            <AlignVerticalJustifyCenter size={17} />
          </button>
          <button className="tool-btn" title="底对齐" onClick={() => alignSelection("bottom")}>
            <AlignVerticalJustifyEnd size={17} />
          </button>
        </div>
        <div className="sub-title">等距分布（需选中 2 个以上元素）</div>
        <div className="icon-row">
          <button className="tool-btn" title="水平等距分布" onClick={() => distributeSelection("h")}>
            <AlignHorizontalSpaceAround size={17} />
          </button>
          <button className="tool-btn" title="垂直等距分布" onClick={() => distributeSelection("v")}>
            <AlignVerticalSpaceAround size={17} />
          </button>
        </div>
        <div className="sub-title">
          相同尺寸（需选中 2 个以上元素，以第一个选中的元素为准）
        </div>
        <div className="btn-row">
          <button
            className="btn small"
            disabled={selectedIds.length < 2}
            onClick={() => matchSelectionSize("w")}
          >
            相同宽度
          </button>
          <button
            className="btn small"
            disabled={selectedIds.length < 2}
            onClick={() => matchSelectionSize("h")}
          >
            相同高度
          </button>
        </div>
        <div className="sub-title">图层顺序</div>
        <div className="icon-row">
          <button className="tool-btn" title="置顶" onClick={bringToFront}>
            <BringToFront size={17} />
          </button>
          <button className="tool-btn" title="上移一层" onClick={bringForward}>
            <ArrowUp size={17} />
          </button>
          <button className="tool-btn" title="下移一层" onClick={sendBackward}>
            <ArrowDown size={17} />
          </button>
          <button className="tool-btn" title="置底" onClick={sendToBack}>
            <SendToBack size={17} />
          </button>
        </div>
        <p className="muted small-text">
          当前选中 {selectedIds.length} 个元素，未锁定的元素可拖动、缩放和旋转。
        </p>
        {project.pages.length > 1 && (
          <button
            className="btn small full"
            onClick={() => setMoveOpen(true)}
          >
            移动到其他页面…
          </button>
        )}
      </Section>

      {moveOpen && (
        <Modal
          title="移动选中元素到页面"
          onClose={() => setMoveOpen(false)}
        >
          <p className="muted">
            元素将被移动到目标页面，并保留原位置、样式与素材。当前页面共选中{" "}
            {selectedIds.length} 个元素。
          </p>
          <div className="convert-list">
            {project.pages
              .filter((pg) => pg.id !== activePage.id)
              .map((pg) => (
                <button
                  key={pg.id}
                  className="convert-item"
                  onClick={() => {
                    moveSelectedToPage(pg.id);
                    setMoveOpen(false);
                    toast(`已移动到页面「${pg.name}」`, "success");
                  }}
                >
                  <span>{pg.name}</span>
                  <span className="muted small-text">
                    {pg.width}×{pg.height}
                  </span>
                </button>
              ))}
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ------------------------------- 画布页 ------------------------------- */

function CanvasTab() {
  const page = useActivePage();
  const project = useEditor((s) => s.project);
  const renamePage = useEditor((s) => s.renamePage);
  const setPageSize = useEditor((s) => s.setPageSize);
  const setAllPageSizes = useEditor((s) => s.setAllPageSizes);
  const setPageBackground = useEditor((s) => s.setPageBackground);
  const setBackgroundImage = useEditor((s) => s.setBackgroundImage);
  const replaceBackgroundImage = useEditor((s) => s.replaceBackgroundImage);
  const updatePage = useEditor((s) => s.updatePage);
  const startEyedropper = useEditor((s) => s.startEyedropper);
  const bgInputRef = useRef<HTMLInputElement>(null);

  const bg: PageBackground = page.background;
  const bgAsset = bg.type === "image" ? project.assets[bg.assetId] : null;
  const guides = page.guides ?? { v: [], h: [] };
  const layout = page.layoutGrid ?? {
    enabled: false,
    columns: 12,
    rows: 8,
    margin: 80,
    gutter: 24,
  };

  const updateGuides = (
    fn: (g: { v: number[]; h: number[] }) => void,
  ) => {
    updatePage(page.id, (pg) => {
      if (!pg.guides) pg.guides = { v: [], h: [] };
      fn(pg.guides);
    });
  };
  const addGuide = (axis: "v" | "h") => {
    updateGuides((g) => {
      g[axis].push(
        axis === "v"
          ? Math.round(page.width / 2)
          : Math.round(page.height / 2),
      );
    });
  };
  const updateLayout = (
    fn: (g: NonNullable<typeof page.layoutGrid>) => void,
  ) => {
    updatePage(page.id, (pg) => {
      if (!pg.layoutGrid) {
        pg.layoutGrid = {
          enabled: false,
          columns: 12,
          rows: 8,
          margin: 80,
          gutter: 24,
        };
      }
      fn(pg.layoutGrid);
    });
  };

  const begin = () => useEditor.getState().beginPreview();
  const commit = () => useEditor.getState().commitPreview();

  const liveBg = (fn: (b: PageBackground) => void) => {
    useEditor.getState().applyPreview((p) => {
      const pg = p.pages.find((x) => x.id === page.id);
      if (pg) fn(pg.background);
    });
  };

  const applyBgImageFile = async (file: File, replace: boolean) => {
    try {
      const asset = await fileToAsset(file);
      if (replace) replaceBackgroundImage(asset);
      else setBackgroundImage(asset);
      toast("背景图片已更新，原有排版保持不变", "success");
    } catch (err) {
      toast((err as Error).message, "error");
    }
  };

  const sizePresets = [
    { key: "16:9", w: 1920, h: 1080, label: "16:9（1920×1080）" },
    { key: "16:10", w: 1920, h: 1200, label: "16:10（1920×1200）" },
    { key: "4:3", w: 1440, h: 1080, label: "4:3（1440×1080）" },
    { key: "1:1", w: 1080, h: 1080, label: "1:1（1080×1080）" },
  ];
  const matched = sizePresets.find(
    (p) => p.w === page.width && p.h === page.height,
  );

  return (
    <div className="props">
      <Section title="页面">
        <label className="select-row">
          <span>页面名称</span>
          <CommitInput
            value={page.name}
            onCommit={(v) => renamePage(page.id, v)}
          />
        </label>
        <p className="muted small-text">
          当前模式：{project.mode === "single" ? "单画布" : "多画布"} · 工程共{" "}
          {project.pages.length} 页。模式转换与页面管理在左侧「页面」面板。
        </p>
      </Section>

      <Section title="画布尺寸">
        <label className="select-row">
          <span>常用比例</span>
          <select
            className="mini-select wide"
            value={matched?.key ?? "custom"}
            onChange={(e) => {
              const preset = sizePresets.find((p) => p.key === e.target.value);
              if (preset) setPageSize(preset.w, preset.h);
            }}
          >
            {!matched && <option value="custom">自定义</option>}
            {sizePresets.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <Grid2>
          <NumberField
            label="宽度"
            value={page.width}
            min={16}
            max={20000}
            onChange={(v) => setPageSize(v, page.height)}
          />
          <NumberField
            label="高度"
            value={page.height}
            min={16}
            max={20000}
            onChange={(v) => setPageSize(page.width, v)}
          />
        </Grid2>
        <p className="muted small-text">
          画布实际尺寸与预览缩放相互独立，调整窗口大小或缩放预览不会改变作品实际尺寸。
        </p>
        {project.mode === "multi" && project.pages.length > 1 && (
          <button
            className="btn small full"
            onClick={() => {
              if (
                window.confirm(
                  `将尺寸 ${page.width}×${page.height} 同步到全部 ${project.pages.length} 个页面？`,
                )
              ) {
                setAllPageSizes(page.width, page.height);
              }
            }}
          >
            同步尺寸到所有页面
          </button>
        )}
      </Section>

      <Section title="页面背景">
        <Segmented
          value={bg.type}
          options={[
            { label: "透明", value: "none" },
            { label: "纯色", value: "color" },
            { label: "图片", value: "image" },
          ]}
          onChange={(v) => {
            if (v === bg.type) return;
            if (v === "image") {
              bgInputRef.current?.click();
            } else if (v === "color") {
              setPageBackground({ type: "color", color: "#FFFFFF", opacity: 1 });
            } else {
              setPageBackground({ type: "none" });
            }
          }}
        />
        <input
          ref={bgInputRef}
          type="file"
          accept="image/png,image/webp,image/jpeg"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            await applyBgImageFile(file, bg.type === "image");
          }}
        />

        {bg.type === "none" && (
          <p className="muted small-text">
            当前为透明背景。可以添加文字、卡片和图片；导出 PNG 时透明区域会保留。
          </p>
        )}

        {bg.type === "color" && (
          <>
            <ColorField
              label="背景颜色"
              value={bg.color}
              onChange={(v) => setPageBackground({ ...bg, color: v })}
              onPick={() =>
                startEyedropper({ pageId: page.id, field: "background" })
              }
            />
            <SliderField
              label="背景不透明度"
              value={bg.opacity}
              onBegin={begin}
              onEnd={commit}
              onChange={(v) => liveBg((b) => { if (b.type === "color") b.opacity = v; })}
            />
          </>
        )}

        {bg.type === "image" && (
          <>
            <p className="muted small-text">
              当前背景图片：{bgAsset ? `${bgAsset.name}（${bgAsset.width}×${bgAsset.height}）` : "素材缺失"}
            </p>
            <div className="btn-row">
              <button className="btn small" onClick={() => bgInputRef.current?.click()}>
                更换背景图片
              </button>
              <button
                className="btn small danger-outline"
                onClick={() => {
                  setPageBackground({ type: "none" });
                  toast("已移除背景图片");
                }}
              >
                移除背景图
              </button>
            </div>
            <label className="select-row">
              <span>适配方式</span>
              <Segmented
                value={bg.fit}
                options={[
                  { label: "Contain", value: "contain" },
                  { label: "Cover", value: "cover" },
                  { label: "Custom", value: "custom" },
                ]}
                onChange={(v) => {
                  if (v === bg.fit) return;
                  setPageBackground({
                    ...bg,
                    fit: v,
                    scale: v === "custom" ? bg.scale || 1 : bg.scale,
                  });
                }}
              />
            </label>
            {bg.fit === "custom" && (
              <>
                <Grid2>
                  <NumberField
                    label="缩放"
                    value={bg.scale}
                    min={0.05}
                    max={20}
                    step={0.05}
                    onChange={(v) => {
                      if (bg.type === "image") setPageBackground({ ...bg, scale: v });
                    }}
                  />
                  <NumberField
                    label="水平偏移"
                    value={bg.x}
                    onChange={(v) => {
                      if (bg.type === "image") setPageBackground({ ...bg, x: v });
                    }}
                  />
                  <NumberField
                    label="垂直偏移"
                    value={bg.y}
                    onChange={(v) => {
                      if (bg.type === "image") setPageBackground({ ...bg, y: v });
                    }}
                  />
                </Grid2>
                <p className="muted small-text">
                  缩放以“完整显示”为基准倍数，偏移为相对画布中心的像素值。
                </p>
              </>
            )}
            <SliderField
              label="背景不透明度"
              value={bg.opacity}
              onBegin={begin}
              onEnd={commit}
              onChange={(v) => liveBg((b) => { if (b.type === "image") b.opacity = v; })}
            />
            <p className="muted small-text">
              背景只作装饰，建议适当降低不透明度，让文字与卡片保持主体地位。更换背景不会改变已有元素的布局。
            </p>
          </>
        )}
      </Section>

      <Section
        title="参考线"
        right={
          guides.v.length + guides.h.length > 0 ? (
            <button
              className="btn tiny"
              onClick={() =>
                updateGuides((g) => {
                  g.v = [];
                  g.h = [];
                })
              }
            >
              清空
            </button>
          ) : undefined
        }
      >
        <div className="btn-row">
          <button className="btn small" onClick={() => addGuide("v")}>
            + 垂直参考线
          </button>
          <button className="btn small" onClick={() => addGuide("h")}>
            + 水平参考线
          </button>
        </div>
        {guides.v.length + guides.h.length === 0 ? (
          <p className="muted small-text">
            添加后可在画布上拖动调整位置，双击参考线可删除；元素拖动时会吸附到参考线。
          </p>
        ) : (
          <div className="guide-list">
            {guides.v.map((pos, idx) => (
              <div className="guide-row" key={`v-${idx}`}>
                <span className="guide-type">垂直</span>
                <NumberField
                  value={pos}
                  min={0}
                  max={page.width}
                  onChange={(v) =>
                    updateGuides((g) => {
                      g.v[idx] = v;
                    })
                  }
                />
                <span className="muted small-text">px</span>
                <button
                  className="icon-btn small danger"
                  title="删除参考线"
                  onClick={() =>
                    updateGuides((g) => {
                      g.v.splice(idx, 1);
                    })
                  }
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
            {guides.h.map((pos, idx) => (
              <div className="guide-row" key={`h-${idx}`}>
                <span className="guide-type">水平</span>
                <NumberField
                  value={pos}
                  min={0}
                  max={page.height}
                  onChange={(v) =>
                    updateGuides((g) => {
                      g.h[idx] = v;
                    })
                  }
                />
                <span className="muted small-text">px</span>
                <button
                  className="icon-btn small danger"
                  title="删除参考线"
                  onClick={() =>
                    updateGuides((g) => {
                      g.h.splice(idx, 1);
                    })
                  }
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="布局辅助">
        <ToggleRow
          label="显示多列布局网格"
          checked={layout.enabled}
          onChange={(v) => updateLayout((g) => (g.enabled = v))}
        />
        <div className={layout.enabled ? "" : "dim"}>
          <Grid2>
            <NumberField
              label="列数"
              value={layout.columns}
              min={1}
              max={64}
              onChange={(v) => updateLayout((g) => (g.columns = v))}
            />
            <NumberField
              label="行数"
              value={layout.rows}
              min={1}
              max={64}
              onChange={(v) => updateLayout((g) => (g.rows = v))}
            />
            <NumberField
              label="边距"
              value={layout.margin}
              min={0}
              onChange={(v) => updateLayout((g) => (g.margin = v))}
            />
            <NumberField
              label="间距"
              value={layout.gutter}
              min={0}
              onChange={(v) => updateLayout((g) => (g.gutter = v))}
            />
          </Grid2>
        </div>
        <NumberField
          label="安全边距"
          value={page.safeMargin ?? 0}
          min={0}
          max={Math.min(page.width, page.height) / 2}
          onChange={(v) =>
            updatePage(page.id, (pg) => {
              pg.safeMargin = v;
            })
          }
        />
        <p className="muted small-text">
          布局网格、安全边距和参考线只用于编辑辅助和吸附，不会出现在导出的 PNG 中。
        </p>
      </Section>
    </div>
  );
}

/* ------------------------------- 图层页 ------------------------------- */

function LayersTab() {
  const page = useActivePage();
  const selectedIds = useEditor((s) => s.selectedIds);
  const setSelected = useEditor((s) => s.setSelected);
  const updateElement = useEditor((s) => s.updateElement);
  const bringToFront = useEditor((s) => s.bringToFront);
  const sendToBack = useEditor((s) => s.sendToBack);
  const bringForward = useEditor((s) => s.bringForward);
  const sendBackward = useEditor((s) => s.sendBackward);

  const layers = useMemo(() => [...page.elements].reverse(), [page.elements]);

  return (
    <div className="props">
      <Section title={`图层（${page.elements.length}）`}>
        {!layers.length && (
          <p className="panel-hint">
            当前页面还没有元素。从顶部工具栏添加文字、卡片或图片后，会在这里显示图层。
          </p>
        )}
        <div className="layer-list">
          {layers.map((el) => {
            const selected = selectedIds.includes(el.id);
            return (
              <div
                key={el.id}
                className={`layer-row ${selected ? "active" : ""} ${el.hidden ? "dim" : ""}`}
                onClick={(e) => {
                  if (e.shiftKey) {
                    setSelected(
                      selected
                        ? selectedIds.filter((x) => x !== el.id)
                        : [...selectedIds, el.id],
                    );
                  } else {
                    setSelected([el.id]);
                  }
                }}
              >
                <button
                  className="icon-btn small"
                  title={el.hidden ? "显示图层" : "隐藏图层"}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateElement(el.id, (d) => void (d.hidden = !d.hidden));
                  }}
                >
                  {el.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
                <button
                  className="icon-btn small"
                  title={el.locked ? "解锁图层" : "锁定图层"}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateElement(el.id, (d) => void (d.locked = !d.locked));
                  }}
                >
                  {el.locked ? <Lock size={14} /> : <Unlock size={14} />}
                </button>
                <span className="layer-icon">
                  {el.type === "text" ? (
                    <Type size={14} />
                  ) : el.type === "image" ? (
                    <ImageIcon size={14} />
                  ) : (
                    <Square size={14} />
                  )}
                </span>
                <span className="layer-name" title={el.name}>
                  {el.name || "（未命名）"}
                </span>
                <span className="layer-type">
                  {el.type === "text"
                    ? (el as TextElement).paragraphs[0]?.text.slice(0, 10) ||
                      "文本"
                    : el.type === "image"
                      ? "图片"
                      : "形状"}
                </span>
              </div>
            );
          })}
        </div>
        <div className="icon-row">
          <button className="tool-btn" title="置顶" disabled={!selectedIds.length} onClick={bringToFront}>
            <BringToFront size={17} />
          </button>
          <button className="tool-btn" title="上移一层" disabled={!selectedIds.length} onClick={bringForward}>
            <ArrowUp size={17} />
          </button>
          <button className="tool-btn" title="下移一层" disabled={!selectedIds.length} onClick={sendBackward}>
            <ArrowDown size={17} />
          </button>
          <button className="tool-btn" title="置底" disabled={!selectedIds.length} onClick={sendToBack}>
            <SendToBack size={17} />
          </button>
        </div>
        <p className="muted small-text">
          列表按从上到下的图层顺序排列。隐藏的图层不会显示也不会导出；锁定的图层不能在画布上拖动，但可以在这里解锁。
        </p>
      </Section>
    </div>
  );
}

/* 保留引用避免未使用告警 */
void toHex;
void (0 as unknown as ShadowStyle);
void (0 as unknown as TextElement);

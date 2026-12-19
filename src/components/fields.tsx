import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  Italic,
  Pipette,
  Star,
  Underline,
  X,
} from "lucide-react";
import { parseColorInput } from "../store/settings";
import { toHex } from "../lib/color";
import {
  STANDARD_COLORS,
  useColorPalette,
} from "../store/colorPalette";

export function Section({
  title,
  children,
  right,
}: {
  title: string;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <section className="section">
      <div className="section-head">
        <h4>{title}</h4>
        {right}
      </div>
      <div className="section-body">{children}</div>
    </section>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  min = -1e7,
  max = 1e7,
  step = 1,
}: {
  label?: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  const [text, setText] = useState(formatNum(value));
  useEffect(() => {
    setText(formatNum(value));
  }, [value]);
  const commit = () => {
    const n = Number(text);
    if (text.trim() === "" || Number.isNaN(n)) {
      setText(formatNum(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, n));
    setText(formatNum(clamped));
    if (clamped !== value) onChange(clamped);
  };
  return (
    <label className="num-field">
      {label && <span className="num-label">{label}</span>}
      <input
        type="number"
        step={step}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
      />
    </label>
  );
}

function formatNum(n: number): string {
  return String(Math.round(n * 100) / 100);
}

export function ColorField({
  label,
  value,
  onChange,
  onPick,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  onPick?: () => void;
}) {
  const [text, setText] = useState(toHex(value));
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const favorites = useColorPalette((s) => s.favorites);
  const recent = useColorPalette((s) => s.recent);
  const toggleFavorite = useColorPalette((s) => s.toggleFavorite);
  const removeFavorite = useColorPalette((s) => s.removeFavorite);
  const pushRecent = useColorPalette((s) => s.pushRecent);
  const clearRecent = useColorPalette((s) => s.clearRecent);
  const hex = toHex(value);

  useEffect(() => {
    setText(hex);
  }, [hex]);

  const updatePosition = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const pop = popRef.current;
    const width = pop?.offsetWidth || 270;
    const height = pop?.offsetHeight || 380;
    const margin = 8;
    let left = rect.left;
    if (left + width > window.innerWidth - margin) {
      left = Math.max(margin, rect.right - width);
    }
    let top = rect.bottom + 4;
    if (top + height > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - 4 - height);
    }
    setPos({ left, top });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    return () => window.cancelAnimationFrame(raf);
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        wrapRef.current?.contains(target) ||
        popRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  const applyColor = (raw: string) => {
    const parsed = parseColorInput(raw) ?? toHex(raw);
    pushRecent(parsed);
    setText(parsed);
    if (parsed.toUpperCase() !== hex.toUpperCase()) onChange(parsed);
  };
  const commit = () => {
    const parsed = parseColorInput(text);
    if (parsed) {
      applyColor(parsed);
    } else {
      setText(hex);
    }
  };
  const isFavorite = favorites.includes(hex);

  return (
    <div className="color-field" ref={wrapRef}>
      {label && <span className="num-label">{label}</span>}
      <button
        ref={buttonRef}
        type="button"
        className="color-trigger"
        aria-label={`${label ?? "颜色"}：${hex}，打开颜色面板`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="color-current" style={{ background: hex }} />
        <span className="color-trigger-text">{text.toUpperCase()}</span>
        <ChevronDown size={12} />
      </button>
      {onPick && (
        <button
          type="button"
          className="eyedropper-btn"
          title="从画布取色"
          onClick={() => {
            setOpen(false);
            onPick();
          }}
        >
          <Pipette size={13} />
        </button>
      )}
      {open &&
        createPortal(
          <div
            ref={popRef}
            className="color-pop"
            role="dialog"
            aria-label="颜色面板"
            style={{ position: "fixed", left: pos.left, top: pos.top }}
          >
            <div className="color-pop-title">
              <span>标准色</span>
              <span className="color-pop-note">{hex}</span>
            </div>
            <div className="color-grid" role="group" aria-label="标准色">
              {STANDARD_COLORS.map((color, i) => (
                <button
                  key={`${color}-${i}`}
                  type="button"
                  className={`color-cell ${hex === color ? "active" : ""}`}
                  style={{ background: color }}
                  title={color}
                  aria-label={`标准色 ${color}`}
                  onClick={() => applyColor(color)}
                />
              ))}
            </div>

            <div className="color-pop-divider" />
            <div className="color-pop-title">
              <span>最近使用</span>
              {recent.length > 0 && (
                <button
                  type="button"
                  className="color-link-btn"
                  onClick={clearRecent}
                >
                  清除
                </button>
              )}
            </div>
            {recent.length > 0 ? (
              <div className="color-grid recent" role="group" aria-label="最近使用">
                {recent.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`color-cell ${hex === color ? "active" : ""}`}
                    style={{ background: color }}
                    title={color}
                    aria-label={`最近使用 ${color}`}
                    onClick={() => applyColor(color)}
                  />
                ))}
              </div>
            ) : (
              <p className="color-pop-empty">使用过的颜色会出现在这里。</p>
            )}

            <div className="color-pop-title">
              <span>我的收藏</span>
              <button
                type="button"
                className={`color-favorite-toggle ${isFavorite ? "active" : ""}`}
                title={isFavorite ? "将当前颜色移出收藏" : "将当前颜色加入收藏"}
                onClick={() => toggleFavorite(hex)}
              >
                <Star size={12} fill={isFavorite ? "currentColor" : "none"} />
                {isFavorite ? "取消收藏" : "收藏当前颜色"}
              </button>
            </div>
            {favorites.length > 0 ? (
              <div className="color-grid favorites" role="group" aria-label="我的收藏">
                {favorites.map((color) => (
                  <span className="color-fav-item" key={color}>
                    <button
                      type="button"
                      className={`color-cell ${hex === color ? "active" : ""}`}
                      style={{ background: color }}
                      title={color}
                      aria-label={`收藏颜色 ${color}`}
                      onClick={() => applyColor(color)}
                    />
                    <button
                      type="button"
                      className="color-fav-remove"
                      title={`移除收藏 ${color}`}
                      aria-label={`移除收藏 ${color}`}
                      onClick={() => removeFavorite(color)}
                    >
                      <X size={9} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="color-pop-empty">
                把常用的品牌色或自定义颜色收藏起来，下次可以快速使用。
              </p>
            )}

            <div className="color-pop-divider" />
            <div className="color-custom-row">
              <label className="color-native" title="打开系统自定义颜色">
                <input
                  type="color"
                  value={hex}
                  aria-label="自定义颜色"
                  onChange={(e) => applyColor(e.target.value)}
                />
                <span>自定义颜色…</span>
              </label>
              <input
                type="text"
                className="color-hex-input"
                spellCheck={false}
                value={text}
                aria-label="颜色 HEX 或 RGB"
                placeholder="#RRGGBB / rgb(…)"
                onChange={(e) => setText(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    commit();
                    setOpen(false);
                  }
                  if (e.key === "Escape") {
                    setText(hex);
                    setOpen(false);
                  }
                }}
              />
            </div>
            <p className="color-pop-hint">
              支持 HEX（如 #B8904A）或 RGB（如 rgb(184,144,74)）
            </p>
          </div>,
          document.body,
        )}
    </div>
  );
}

export const FONT_SIZE_PRESETS = [
  8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 32, 36, 42, 48, 54,
  60, 72, 96,
];

/** Word 式字号组合框：可直接输入，也可从常用字号中选择 */
export function FontSizePicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const [text, setText] = useState(formatNum(value));
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setText(formatNum(value));
  }, [value]);

  const updatePosition = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const pop = popRef.current;
    const width = pop?.offsetWidth || 216;
    const height = pop?.offsetHeight || 250;
    const margin = 8;
    let left = rect.left;
    if (left + width > window.innerWidth - margin) {
      left = Math.max(margin, rect.right - width);
    }
    let top = rect.bottom + 4;
    if (top + height > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - 4 - height);
    }
    setPos({ left, top });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    return () => window.cancelAnimationFrame(raf);
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        wrapRef.current?.contains(target) ||
        popRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  const apply = (n: number) => {
    const clamped = Math.min(600, Math.max(4, Math.round(n * 10) / 10));
    setText(formatNum(clamped));
    if (clamped !== value) onChange(clamped);
  };
  const commit = () => {
    const n = Number(text);
    if (text.trim() === "" || Number.isNaN(n)) {
      setText(formatNum(value));
      return;
    }
    apply(n);
  };

  return (
    <div className="font-size-field" ref={wrapRef}>
      <span className="num-label">字号</span>
      <div className="font-size-combo">
        <input
          type="number"
          step={1}
          min={4}
          max={600}
          value={text}
          aria-label="字号"
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
        />
        <button
          ref={buttonRef}
          type="button"
          className="font-size-caret"
          title="选择常用字号"
          aria-label="选择常用字号"
          aria-haspopup="listbox"
          aria-expanded={open}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpen((v) => !v)}
        >
          <ChevronDown size={12} />
        </button>
      </div>
      {open &&
        createPortal(
          <div
            ref={popRef}
            className="font-size-pop"
            role="listbox"
            aria-label="常用字号"
            style={{ position: "fixed", left: pos.left, top: pos.top }}
          >
            {FONT_SIZE_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                role="option"
                aria-selected={value === n}
                className={value === n ? "active" : ""}
                style={{ fontSize: Math.min(20, Math.max(11, n * 0.42)) }}
                onClick={() => {
                  apply(n);
                  setOpen(false);
                }}
              >
                {n}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}

/** Word 式段落对齐按钮：只改变文字在固定文本框内的位置，不改变文本框尺寸 */
export function TextAlignField({
  value,
  onChange,
  label = "对齐方式",
}: {
  value: "left" | "center" | "right";
  onChange: (v: "left" | "center" | "right") => void;
  label?: string;
}) {
  const options = [
    { value: "left" as const, label: "左对齐", icon: <AlignLeft size={15} /> },
    { value: "center" as const, label: "居中", icon: <AlignCenter size={15} /> },
    { value: "right" as const, label: "右对齐", icon: <AlignRight size={15} /> },
  ];
  return (
    <div className="text-align-field">
      {label && <span className="num-label">{label}</span>}
      <div className="text-align-buttons" role="group" aria-label={label || "文本对齐"}>
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className={value === opt.value ? "active" : ""}
            title={opt.label}
            aria-label={opt.label}
            aria-pressed={value === opt.value}
            onClick={() => onChange(opt.value)}
          >
            {opt.icon}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Word 式字形按钮：加粗、倾斜、下划线各自独立切换 */
export function TextStyleField({
  bold,
  italic,
  underline,
  onToggleBold,
  onToggleItalic,
  onToggleUnderline,
  label = "字形",
}: {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  onToggleBold: () => void;
  onToggleItalic: () => void;
  onToggleUnderline: () => void;
  label?: string | null;
}) {
  return (
    <div className="text-style-field">
      {label && <span className="num-label">{label}</span>}
      <div className="text-style-buttons" role="group" aria-label="字形">
        <button
          type="button"
          className={bold ? "active" : ""}
          title="加粗 (Ctrl+B)"
          aria-label="加粗"
          aria-pressed={bold}
          onClick={onToggleBold}
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          className={italic ? "active" : ""}
          title="倾斜 (Ctrl+I)"
          aria-label="倾斜"
          aria-pressed={italic}
          onClick={onToggleItalic}
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          className={underline ? "active" : ""}
          title="下划线 (Ctrl+U)"
          aria-label="下划线"
          aria-pressed={underline}
          onClick={onToggleUnderline}
        >
          <Underline size={15} />
        </button>
      </div>
    </div>
  );
}

export function SliderField({
  label,
  value,
  onChange,
  min = 0,
  max = 1,
  step = 0.01,
  percent = true,
  onBegin,
  onEnd,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  percent?: boolean;
  onBegin?: () => void;
  onEnd?: () => void;
}) {
  return (
    <label className="slider-field">
      <span className="num-label">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={onBegin}
        onPointerUp={onEnd}
        onTouchStart={onBegin}
        onTouchEnd={onEnd}
        onBlur={onEnd}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="slider-value">
        {percent ? `${Math.round(value * 100)}%` : formatNum(value)}
      </span>
    </label>
  );
}

export function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="segmented">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={opt.value === value ? "active" : ""}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function Grid2({ children }: { children: React.ReactNode }) {
  return <div className="grid2">{children}</div>;
}

import React, { useEffect, useState } from "react";
import { Pipette } from "lucide-react";
import { parseColorInput } from "../store/settings";
import { toHex } from "../lib/color";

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
  useEffect(() => {
    setText(toHex(value));
  }, [value]);
  const commit = () => {
    const parsed = parseColorInput(text);
    if (parsed) {
      if (parsed.toUpperCase() !== toHex(value).toUpperCase()) onChange(parsed);
      setText(parsed);
    } else {
      setText(toHex(value));
    }
  };
  return (
    <div className="color-field">
      {label && <span className="num-label">{label}</span>}
      <span className="color-box">
        <input
          type="color"
          value={toHex(value)}
          onChange={(e) => onChange(e.target.value)}
        />
        <input
          type="text"
          spellCheck={false}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
        />
      </span>
      {onPick && (
        <button
          type="button"
          className="eyedropper-btn"
          title="从画布取色"
          onClick={onPick}
        >
          <Pipette size={13} />
        </button>
      )}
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

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

export default function Menu({
  label,
  icon,
  title,
  children,
  className = "",
}: {
  label: React.ReactNode;
  icon?: React.ReactNode;
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ left: 0, top: 0, minWidth: 150 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const pop = popRef.current;
    const width = Math.max(150, pop?.offsetWidth ?? 150);
    const height = pop?.offsetHeight ?? 0;
    const margin = 8;
    let left = rect.left;
    if (left + width > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - margin - width);
    }
    let top = rect.bottom + 4;
    if (height > 0 && top + height > window.innerHeight - margin) {
      const above = rect.top - 4 - height;
      top = above >= margin ? above : Math.max(margin, window.innerHeight - margin - height);
    }
    setPos({ left, top, minWidth: Math.max(150, rect.width) });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    // 字体/滚动条导致尺寸变化后再校正一次
    const raf = window.requestAnimationFrame(updatePosition);
    return () => window.cancelAnimationFrame(raf);
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (wrapRef.current?.contains(target) || popRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onViewportChange = () => updatePosition();
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [open, updatePosition]);

  return (
    <div className={`menu ${className}`} ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`tool-btn ${open ? "active" : ""}`}
        title={title}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {icon}
        {label}
        <span className="caret">▾</span>
      </button>
      {open &&
        createPortal(
          <div
            ref={popRef}
            className="menu-pop"
            role="menu"
            style={{
              position: "fixed",
              left: pos.left,
              top: pos.top,
              minWidth: pos.minWidth,
            }}
            onClick={() => setOpen(false)}
          >
            {children}
          </div>,
          document.body,
        )}
    </div>
  );
}

export function MenuItem({
  children,
  onClick,
  icon,
}: {
  children: React.ReactNode;
  onClick: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <button type="button" className="menu-item" role="menuitem" onClick={onClick}>
      {icon}
      <span>{children}</span>
    </button>
  );
}

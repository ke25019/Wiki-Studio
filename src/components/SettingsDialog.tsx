import { useEffect, useMemo, useState } from "react";
import { Keyboard, Palette, RotateCcw, Info } from "lucide-react";
import Modal from "./Modal";
import { ColorField, Section, Segmented, ToggleRow } from "./fields";
import { CustomColors, useSettings } from "../store/settings";
import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_DEFS,
  findShortcutConflict,
  isAcceptableShortcut,
  normalizeShortcutEvent,
  type ShortcutId,
} from "../lib/shortcuts";
import { APP_VERSION } from "../lib/version";

export type SettingsTab = "appearance" | "shortcuts" | "about";

const colorItems: { key: keyof CustomColors; label: string }[] = [
  { key: "appBg", label: "主背景颜色" },
  { key: "sidebar", label: "侧边栏颜色" },
  { key: "toolbar", label: "工具栏 / 标题栏颜色" },
  { key: "button", label: "按钮颜色" },
  { key: "border", label: "边框颜色" },
  { key: "accent", label: "强调色" },
];

export default function SettingsDialog({
  onClose,
  initialTab = "appearance",
}: {
  onClose: () => void;
  initialTab?: SettingsTab;
}) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  return (
    <Modal title="设置" onClose={onClose} width={560}>
      <div className="settings-tabs">
        <button
          className={`settings-tab ${tab === "appearance" ? "active" : ""}`}
          onClick={() => setTab("appearance")}
        >
          <Palette size={14} /> 外观
        </button>
        <button
          className={`settings-tab ${tab === "shortcuts" ? "active" : ""}`}
          onClick={() => setTab("shortcuts")}
        >
          <Keyboard size={14} /> 快捷键
        </button>
        <button
          className={`settings-tab ${tab === "about" ? "active" : ""}`}
          onClick={() => setTab("about")}
        >
          <Info size={14} /> 关于
        </button>
      </div>
      {tab === "appearance" && <AppearanceSettings />}
      {tab === "shortcuts" && <ShortcutSettings />}
      {tab === "about" && <AboutSettings />}
    </Modal>
  );
}

function AppearanceSettings() {
  const settings = useSettings();
  return (
    <>
      <Section title="界面主题">
        <Segmented
          value={settings.themeMode}
          options={[
            { label: "浅色", value: "light" },
            { label: "深色", value: "dark" },
            { label: "跟随系统", value: "system" },
          ]}
          onChange={settings.setThemeMode}
        />
      </Section>

      <Section
        title="应用颜色配置"
        right={
          <button
            className="btn tiny"
            onClick={settings.resetCustom}
            title="恢复默认自定义颜色"
          >
            <RotateCcw size={12} /> 重置
          </button>
        }
      >
        <ToggleRow
          label="启用自定义颜色"
          checked={settings.customEnabled}
          onChange={settings.setCustomEnabled}
        />
        <div className={settings.customEnabled ? "" : "dim"}>
          {colorItems.map((item) => (
            <ColorField
              key={item.key}
              label={item.label}
              value={settings.custom[item.key]}
              onChange={(v) => settings.setCustomColor(item.key, v)}
            />
          ))}
        </div>
        <p className="muted small-text">
          支持 HEX（如 #F5F2EA）和 RGB（如 rgb(245,242,234)）输入。自定义颜色会同步到窗口标题栏并保存在本地。
        </p>
      </Section>

      <p className="muted small-text">
        软件界面主题与作品视觉样式完全独立：修改主题不会影响画布内容和导出图片。
      </p>
    </>
  );
}

function ShortcutSettings() {
  const settings = useSettings();
  const [recordingId, setRecordingId] = useState<ShortcutId | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, typeof SHORTCUT_DEFS>();
    SHORTCUT_DEFS.forEach((def) => {
      const list = map.get(def.group) ?? [];
      list.push(def);
      map.set(def.group, list);
    });
    return Array.from(map.entries());
  }, []);

  useEffect(() => {
    if (!recordingId) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (e.key === "Escape") {
        setRecordingId(null);
        setMessage(null);
        return;
      }
      const combo = normalizeShortcutEvent(e);
      if (!combo) return; // 只按下了修饰键，继续等待
      if (!isAcceptableShortcut(combo, e)) {
        setMessage("请包含 Ctrl / Alt / Shift，或使用 Delete、F1-F12 等功能键。");
        return;
      }
      const conflict = findShortcutConflict(settings.shortcuts, combo, recordingId);
      if (conflict) {
        setMessage(`快捷键 ${combo} 已被「${conflict.label}」占用。`);
        return;
      }
      settings.setShortcut(recordingId, combo);
      setRecordingId(null);
      setMessage(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [recordingId, settings]);

  return (
    <div>
      <p className="muted small-text">
        点击右侧按键后按下新的组合键，Esc 取消录制。快捷键保存在本地，全局生效（输入框内除外）。
      </p>
      {message && <p className="form-warning">{message}</p>}
      {groups.map(([group, defs]) => (
        <Section
          key={group}
          title={group}
          right={
            group === groups[0][0] ? (
              <button
                className="btn tiny"
                onClick={settings.resetShortcuts}
              >
                <RotateCcw size={12} /> 全部恢复默认
              </button>
            ) : undefined
          }
        >
          <div className="shortcut-list">
            {defs.map((def) => {
              const combo = settings.shortcuts[def.id];
              const changed = combo !== DEFAULT_SHORTCUTS[def.id];
              return (
                <div className="shortcut-row" key={def.id}>
                  <span>{def.label}</span>
                  <button
                    className={`shortcut-combo ${recordingId === def.id ? "recording" : ""}`}
                    onClick={() => {
                      setMessage(null);
                      setRecordingId(def.id);
                    }}
                  >
                    {recordingId === def.id ? "请按下快捷键…" : combo}
                  </button>
                  <button
                    className="icon-btn small"
                    title="恢复默认"
                    disabled={!changed}
                    onClick={() => settings.resetShortcut(def.id)}
                  >
                    <RotateCcw size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        </Section>
      ))}
    </div>
  );
}

function AboutSettings() {
  const licenseUrl = "https://polyformproject.org/licenses/noncommercial/1.0.0";
  return (
    <>
      <Section title="Wiki Studio">
        <p className="muted">
          版本 {APP_VERSION} · 本地运行的 Windows Wiki 图片编辑与排版工具
        </p>
        <p className="muted small-text">
          技术栈：Tauri 2 + React + TypeScript + Konva.js + Rust
        </p>
      </Section>
      <Section title="许可协议">
        <p className="muted small-text">
          本项目基于 PolyForm Noncommercial License 1.0.0 发布：允许为非商业目的使用、修改和分发，禁止任何商业用途，且必须保留版权声明。
        </p>
        <p className="muted small-text">Copyright (c) 2026 ke25019</p>
        <p className="muted small-text">
          许可全文：
          <a href={licenseUrl} target="_blank" rel="noreferrer">
            {licenseUrl}
          </a>
        </p>
      </Section>
      <Section title="AI 辅助开发说明">
        <p className="muted small-text">
          本项目在需求整理、编码实现、问题修复和文档编写过程中使用了 AI 编程助手辅助，最终代码、发布物与许可由项目维护者审核并负责。
        </p>
      </Section>
    </>
  );
}

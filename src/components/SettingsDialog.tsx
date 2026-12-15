import React, { useEffect, useMemo, useState } from "react";
import {
  Cloud,
  Info,
  Keyboard,
  Palette,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Pencil,
  PlugZap,
} from "lucide-react";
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
import { useCloud, type CloudSource } from "../store/cloud";
import CloudSourceDialog from "./CloudSourceDialog";
import {
  cloudErrorMessage,
  testCloudConnection,
} from "../lib/webdav";
import { toast } from "../store/toast";

export type SettingsTab =
  | "appearance"
  | "general"
  | "cloud"
  | "shortcuts"
  | "about";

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
  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: "appearance", label: "外观", icon: <Palette size={14} /> },
    { id: "general", label: "常规", icon: <SlidersHorizontal size={14} /> },
    { id: "cloud", label: "云同步", icon: <Cloud size={14} /> },
    { id: "shortcuts", label: "快捷键", icon: <Keyboard size={14} /> },
    { id: "about", label: "关于", icon: <Info size={14} /> },
  ];
  return (
    <Modal title="设置" onClose={onClose} width={620}>
      <div className="settings-tabs" role="tablist" aria-label="设置分类">
        {tabs.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            className={`settings-tab ${tab === item.id ? "active" : ""}`}
            onClick={() => setTab(item.id)}
          >
            {item.icon} {item.label}
          </button>
        ))}
      </div>
      {tab === "appearance" && <AppearanceSettings />}
      {tab === "general" && <GeneralSettings />}
      {tab === "cloud" && <CloudSettings />}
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
          支持 HEX（如 #F5F2EA）和 RGB（如 rgb(245,245,240)）输入。点击颜色面板中的“收藏当前颜色”可以保存自定义颜色。
        </p>
      </Section>

      <p className="muted small-text">
        软件界面主题与作品视觉样式完全独立：修改主题不会影响画布内容和导出图片。
      </p>
    </>
  );
}

function GeneralSettings() {
  const settings = useSettings();
  return (
    <>
      <Section title="关闭主窗口时">
        <Segmented
          value={settings.closeAction}
          options={[
            { label: "关闭应用", value: "close" },
            { label: "最小化到托盘", value: "tray" },
          ]}
          onChange={settings.setCloseAction}
        />
        <ToggleRow
          label="关闭前先询问我"
          checked={settings.closeConfirmEnabled}
          onChange={settings.setCloseConfirmEnabled}
        />
        <p className="muted small-text">
          首次关闭时会询问“关闭应用”还是“最小化到托盘”。在弹窗中勾选“记住我的选择，不再询问”后会按这里的选择直接执行，不再弹窗；没有勾选时会一直询问。随时可以回到这里更改。
        </p>
        {settings.closeAction === "tray" && (
          <p className="muted small-text">
            最小化到托盘后，Wiki Studio 会保留在运行中。左键点击系统托盘图标可重新打开主窗口，右键菜单可以显示主窗口或彻底退出。
          </p>
        )}
      </Section>

      <Section title="批量导出多张图片">
        <Segmented
          value={settings.exportPackZip ? "zip" : "folder"}
          options={[
            { label: "分别保存 PNG", value: "folder" },
            { label: "打包为 ZIP", value: "zip" },
          ]}
          onChange={(v) => settings.setExportPackZip(v === "zip")}
        />
        <ToggleRow
          label="多图导出前先询问我"
          checked={settings.exportAsk}
          onChange={settings.setExportAsk}
        />
        <p className="muted small-text">
          默认不打包，分别保存为多张 PNG。开启询问后，每次批量导出都会先确认“分别保存 PNG / 打包为 ZIP”；勾选“记住我的选择，不再询问”会保存为这里的默认方式。
        </p>
      </Section>
    </>
  );
}

function CloudSettings() {
  const settings = useSettings();
  const loaded = useCloud((s) => s.loaded);
  const sources = useCloud((s) => s.sources);
  const [dialog, setDialog] = useState<CloudSource | "new" | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);

  const testSource = async (source: CloudSource) => {
    setTestingId(source.id);
    try {
      const list = await testCloudConnection(source);
      useCloud.getState().touchSource(source.id, {
        lastConnectedAt: new Date().toISOString(),
      });
      toast(
        `连接成功：在「${source.folder}」中找到 ${list.length} 个云端工程`,
        "success",
      );
    } catch (err) {
      toast(`连接失败：${cloudErrorMessage(err)}`, "error");
    } finally {
      setTestingId(null);
    }
  };

  const removeSource = (source: CloudSource) => {
    if (
      !window.confirm(
        `从 Wiki Studio 移除数据源「${source.name}」吗？\n这只会删除本机的连接配置，不会删除该 WebDAV 服务器上的云端文件。`,
      )
    ) {
      return;
    }
    useCloud.getState().removeSource(source.id);
    toast(`已移除数据源「${source.name}」`, "success");
  };

  return (
    <>
      <Section
        title="WebDAV 数据源"
        right={
          <button className="btn tiny primary" onClick={() => setDialog("new")}>
            <Plus size={12} /> 添加数据源
          </button>
        }
      >
        <p className="muted small-text">
          可以同时添加多个第三方 WebDAV 服务器或账号。每个数据源在「云空间」中分开显示，并各自使用独立的云端整理文件夹。服务器地址、账号与授权码只保存在本机。
        </p>
        {!loaded ? (
          <p className="muted small-text">正在读取数据源…</p>
        ) : sources.length === 0 ? (
          <p className="muted small-text">
            尚未配置数据源。点击右上角“添加数据源”，支持坚果云、Nextcloud、NAS 等任何兼容 WebDAV 的服务。
          </p>
        ) : (
          <div className="settings-cloud-list">
            {sources.map((source) => (
              <div className="settings-cloud-row" key={source.id}>
                <div className="settings-cloud-copy">
                  <strong>{source.name}</strong>
                  <span title={source.url}>{source.url}</span>
                  <small>
                    账号：{source.username || "（未填写）"} · 云端目录：
                    {source.folder || "WikiStudio"}
                  </small>
                </div>
                <div className="settings-cloud-actions">
                  <button
                    className="btn tiny"
                    title="测试连接并读取云端列表"
                    disabled={testingId === source.id}
                    onClick={() => void testSource(source)}
                  >
                    <PlugZap size={12} />
                    {testingId === source.id ? "测试中…" : "测试"}
                  </button>
                  <button
                    className="icon-btn small"
                    title="编辑数据源"
                    onClick={() => setDialog(source)}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    className="icon-btn small danger"
                    title="移除本机数据源（不会删除云端文件）"
                    onClick={() => removeSource(source)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="云空间引导">
        <ToggleRow
          label="显示“可以继续添加数据源”的引导"
          checked={settings.showCloudGuide}
          onChange={settings.setShowCloudGuide}
        />
        <p className="muted small-text">
          开启后，只要已经有一个数据源，云空间顶部就会显示引导和“继续添加数据源”按钮。关闭后只隐藏引导，不影响已有数据源，也不影响顶部的“添加”按钮。
        </p>
      </Section>

      {dialog && (
        <CloudSourceDialog
          initial={dialog === "new" ? undefined : dialog}
          onClose={() => setDialog(null)}
        />
      )}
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

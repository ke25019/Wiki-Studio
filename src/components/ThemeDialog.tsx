import { RotateCcw } from "lucide-react";
import Modal from "./Modal";
import { ColorField, Section, Segmented, ToggleRow } from "./fields";
import { CustomColors, useSettings } from "../store/settings";

const colorItems: { key: keyof CustomColors; label: string }[] = [
  { key: "appBg", label: "主背景颜色" },
  { key: "sidebar", label: "侧边栏颜色" },
  { key: "toolbar", label: "工具栏 / 标题栏颜色" },
  { key: "button", label: "按钮颜色" },
  { key: "border", label: "边框颜色" },
  { key: "accent", label: "强调色" },
];

export default function ThemeDialog({ onClose }: { onClose: () => void }) {
  const settings = useSettings();
  return (
    <Modal title="主题与外观" onClose={onClose} width={420}>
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
        title="自定义主题颜色"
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
    </Modal>
  );
}

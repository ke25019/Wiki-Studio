export type ShortcutId =
  | "undo"
  | "redo"
  | "save"
  | "saveAs"
  | "open"
  | "exportCurrent"
  | "duplicate"
  | "copy"
  | "cut"
  | "paste"
  | "copyStyle"
  | "pasteStyle"
  | "selectAll"
  | "delete"
  | "fitWindow"
  | "zoom100"
  | "zoomIn"
  | "zoomOut";

export type ShortcutMap = Record<ShortcutId, string>;

export type ShortcutDef = {
  id: ShortcutId;
  label: string;
  group: string;
  defaultCombo: string;
  hint?: string;
};

export const SHORTCUT_DEFS: ShortcutDef[] = [
  { id: "undo", label: "撤销", group: "编辑", defaultCombo: "Ctrl+Z" },
  { id: "redo", label: "重做", group: "编辑", defaultCombo: "Ctrl+Y" },
  { id: "delete", label: "删除选中元素", group: "编辑", defaultCombo: "Delete" },
  { id: "duplicate", label: "复制选中元素", group: "编辑", defaultCombo: "Ctrl+D" },
  { id: "copy", label: "复制元素", group: "编辑", defaultCombo: "Ctrl+C" },
  { id: "cut", label: "剪切元素", group: "编辑", defaultCombo: "Ctrl+X" },
  { id: "paste", label: "粘贴元素", group: "编辑", defaultCombo: "Ctrl+V" },
  { id: "selectAll", label: "全选元素", group: "编辑", defaultCombo: "Ctrl+A" },
  { id: "copyStyle", label: "复制样式", group: "样式", defaultCombo: "Ctrl+Shift+C" },
  { id: "pasteStyle", label: "粘贴样式", group: "样式", defaultCombo: "Ctrl+Shift+V" },
  { id: "save", label: "保存工程", group: "文件", defaultCombo: "Ctrl+S" },
  { id: "saveAs", label: "另存工程", group: "文件", defaultCombo: "Ctrl+Shift+S" },
  { id: "open", label: "打开工程", group: "文件", defaultCombo: "Ctrl+O" },
  { id: "exportCurrent", label: "导出当前页面 PNG", group: "文件", defaultCombo: "Ctrl+E" },
  { id: "fitWindow", label: "适应窗口", group: "视图", defaultCombo: "Ctrl+0" },
  { id: "zoom100", label: "100% 显示", group: "视图", defaultCombo: "Ctrl+1" },
  { id: "zoomIn", label: "放大", group: "视图", defaultCombo: "Ctrl+=" },
  { id: "zoomOut", label: "缩小", group: "视图", defaultCombo: "Ctrl+-" },
];

export const DEFAULT_SHORTCUTS: ShortcutMap = SHORTCUT_DEFS.reduce(
  (acc, def) => {
    acc[def.id] = def.defaultCombo;
    return acc;
  },
  {} as ShortcutMap,
);

const MODIFIER_KEYS = new Set([
  "Control",
  "Shift",
  "Alt",
  "Meta",
  "AltGraph",
  "CapsLock",
  "OS",
]);

/** 根据键盘事件生成统一的快捷键字符串；只按下修饰键时返回 null。 */
export function normalizeShortcutEvent(e: KeyboardEvent): string | null {
  if (MODIFIER_KEYS.has(e.key)) return null;
  let key = e.key;
  if (key === " ") key = "Space";
  if (key.length === 1) key = key.toUpperCase();
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  parts.push(key);
  return parts.join("+");
}

export function isAcceptableShortcut(combo: string, e: KeyboardEvent): boolean {
  const hasModifier = e.ctrlKey || e.metaKey || e.altKey || e.shiftKey;
  if (hasModifier) return true;
  const key = combo.split("+").pop() ?? "";
  // 没有修饰键时只允许功能键、Delete、方向键等特殊键，避免单字符误触
  return key.length > 1;
}

export function findShortcutConflict(
  shortcuts: ShortcutMap,
  combo: string,
  excludeId: ShortcutId,
): ShortcutDef | undefined {
  return SHORTCUT_DEFS.find(
    (def) => def.id !== excludeId && shortcuts[def.id] === combo,
  );
}

export const DEFAULT_MATERIAL_CATEGORIES = [
  "未分类",
  "角色",
  "场景",
  "道具",
  "背景",
  "图标",
  "文字",
  "其他",
];

export function normalizeCategoryName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, 24);
}

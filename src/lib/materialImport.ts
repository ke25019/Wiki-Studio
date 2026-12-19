import { MaterialItem } from "../types";
import { uid } from "./defaults";
import { fileToAsset } from "./imageFiles";
import { useLibrary } from "../store/library";
import { normalizeCategoryName } from "./materialCategories";

/** 把用户选择或拖入的图片保存到本地素材库，失败项逐条返回错误 */
export async function importMaterialFiles(
  files: File[],
  category = "未分类",
): Promise<{ added: number; errors: string[] }> {
  const target = normalizeCategoryName(category) || "未分类";
  useLibrary.getState().addMaterialCategory(target);
  let added = 0;
  const errors: string[] = [];
  for (const file of files) {
    try {
      const asset = await fileToAsset(file);
      const material: MaterialItem = {
        id: uid("mat"),
        name: asset.name,
        category: target,
        dataUrl: asset.dataUrl,
        width: asset.width,
        height: asset.height,
        createdAt: new Date().toISOString(),
      };
      useLibrary.getState().addMaterial(material);
      added++;
    } catch (err) {
      errors.push((err as Error).message);
    }
  }
  return { added, errors };
}

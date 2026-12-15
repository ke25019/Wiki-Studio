import { Asset } from "../types";
import { uid } from "./defaults";

const ALLOWED = ["image/png", "image/webp", "image/jpeg"];

export function isAllowedImage(file: File): boolean {
  if (ALLOWED.includes(file.type)) return true;
  return /\.(png|webp|jpe?g)$/i.test(file.name);
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function loadImageSize(dataUrl: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () =>
      resolve({ width: img.naturalWidth || 1, height: img.naturalHeight || 1 });
    img.onerror = () => reject(new Error("图片尺寸读取失败"));
    img.src = dataUrl;
  });
}

export async function dataUrlToAsset(
  name: string,
  dataUrl: string,
  prefix = "asset",
): Promise<Asset> {
  const { width, height } = await loadImageSize(dataUrl);
  return {
    id: uid(prefix),
    name: name.replace(/\.[^.]+$/, "") || name,
    dataUrl,
    width,
    height,
  };
}

export async function fileToAsset(file: File): Promise<Asset> {
  if (!isAllowedImage(file)) {
    throw new Error(`不支持的图片格式：${file.name}`);
  }
  const dataUrl = await readAsDataURL(file);
  return dataUrlToAsset(file.name, dataUrl);
}

export function readFilesAsAssets(files: File[]): Promise<{ assets: Asset[]; errors: string[] }> {
  return new Promise(async (resolve) => {
    const assets: Asset[] = [];
    const errors: string[] = [];
    for (const file of files) {
      try {
        assets.push(await fileToAsset(file));
      } catch (err) {
        errors.push((err as Error).message);
      }
    }
    resolve({ assets, errors });
  });
}

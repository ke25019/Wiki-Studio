import { useEffect, useState } from "react";
import { Asset } from "../types";

const imageCache = new Map<string, HTMLImageElement>();
const loading = new Map<string, Promise<HTMLImageElement>>();

export function loadImageElement(asset: Asset): Promise<HTMLImageElement> {
  const cached = imageCache.get(asset.id);
  if (cached && cached.src === asset.dataUrl) return Promise.resolve(cached);
  const pending = loading.get(asset.id);
  if (pending) return pending;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      imageCache.set(asset.id, img);
      loading.delete(asset.id);
      resolve(img);
    };
    img.onerror = () => {
      loading.delete(asset.id);
      reject(new Error(`图片加载失败: ${asset.name}`));
    };
    img.src = asset.dataUrl;
  });
  loading.set(asset.id, promise);
  return promise;
}

export function preloadAssetsForPage(
  assets: Record<string, Asset>,
  usedIds: string[],
): Promise<void> {
  const tasks = usedIds
    .map((id) => assets[id])
    .filter(Boolean)
    .map((a) => loadImageElement(a).catch(() => undefined));
  return Promise.all(tasks).then(() => undefined);
}

export function useAssetImage(
  asset: Asset | undefined,
): HTMLImageElement | null {
  const [image, setImage] = useState<HTMLImageElement | null>(() =>
    asset ? imageCache.get(asset.id) ?? null : null,
  );

  useEffect(() => {
    if (!asset) {
      setImage(null);
      return;
    }
    const cached = imageCache.get(asset.id);
    if (cached && cached.src === asset.dataUrl) {
      setImage(cached);
      return;
    }
    let cancelled = false;
    loadImageElement(asset)
      .then((img) => {
        if (!cancelled) setImage(img);
      })
      .catch(() => {
        if (!cancelled) setImage(null);
      });
    return () => {
      cancelled = true;
    };
  }, [asset?.id, asset?.dataUrl]);

  return image;
}

export function clearImageCache() {
  imageCache.clear();
  loading.clear();
}

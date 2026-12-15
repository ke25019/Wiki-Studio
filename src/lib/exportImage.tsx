import { createRoot } from "react-dom/client";
import Konva from "konva";
import { ExportStage } from "../canvas/PageContent";
import { Asset, Page } from "../types";
import { preloadAssetsForPage } from "./useAssetImage";

function usedAssetIds(page: Page): string[] {
  const ids: string[] = [];
  if (page.background.type === "image") ids.push(page.background.assetId);
  page.elements.forEach((el) => {
    if (el.type === "image") ids.push(el.assetId);
  });
  return Array.from(new Set(ids));
}

export async function renderPageToDataUrl(
  page: Page,
  assets: Record<string, Asset>,
  scale = 1,
): Promise<string> {
  await preloadAssetsForPage(assets, usedAssetIds(page));
  const container = document.createElement("div");
  container.style.cssText =
    "position:fixed;left:-100000px;top:0;pointer-events:none;opacity:0;";
  document.body.appendChild(container);
  const root = createRoot(container);
  let stage: Konva.Stage | null = null;
  try {
    await new Promise<void>((resolve) => {
      root.render(
        <ExportStage
          page={page}
          assets={assets}
          onReady={(s) => {
            stage = s;
            resolve();
          }}
        />,
      );
    });
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    await new Promise((resolve) => setTimeout(resolve, 120));
    if (!stage) throw new Error("导出渲染失败");
    return (stage as Konva.Stage).toDataURL({
      pixelRatio: scale,
      mimeType: "image/png",
    });
  } finally {
    root.unmount();
    container.remove();
  }
}

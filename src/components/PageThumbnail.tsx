import { useEffect, useRef, useState } from "react";
import { Group, Layer, Stage } from "react-konva";
import { PageContent } from "../canvas/PageContent";
import { Asset, Page } from "../types";

export default function PageThumbnail({
  page,
  assets,
  signature,
  width = 168,
}: {
  page: Page;
  assets: Record<string, Asset>;
  signature: string;
  width?: number;
}) {
  const latest = useRef({ page, assets });
  latest.current = { page, assets };
  const [shown, setShown] = useState({ page, assets, signature });
  const shownSig = useRef(signature);

  useEffect(() => {
    if (signature === shownSig.current) return;
    const timer = window.setTimeout(() => {
      shownSig.current = signature;
      setShown({ ...latest.current, signature });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [signature]);

  const scale = width / Math.max(1, shown.page.width);
  const height = Math.max(1, Math.round(shown.page.height * scale));

  return (
    <div
      className="thumb-stage"
      style={{
        width,
        height,
        backgroundImage:
          "linear-gradient(45deg,#e9e6df 25%,transparent 25%,transparent 75%,#e9e6df 75%),linear-gradient(45deg,#e9e6df 25%,#fff 25%,#fff 75%,#e9e6df 75%)",
        backgroundSize: "12px 12px",
        backgroundPosition: "0 0, 6px 6px",
      }}
    >
      <Stage width={width} height={height} listening={false}>
        <Layer listening={false}>
          <Group scaleX={scale} scaleY={scale}>
            <PageContent page={shown.page} assets={shown.assets} />
          </Group>
        </Layer>
      </Stage>
    </div>
  );
}

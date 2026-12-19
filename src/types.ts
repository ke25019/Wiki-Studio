export type CornerRadius = { tl: number; tr: number; br: number; bl: number };

export type ImageFit = "contain" | "cover" | "stretch";

export type ImageMask =
  | "none"
  | "rounded"
  | "ellipse"
  | "diamond"
  | "triangle"
  | "star";

/** 非破坏性裁剪：使用原图的比例坐标（0~1） */
export type ImageCrop = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type ShadowStyle = {
  enabled: boolean;
  color: string;
  opacity: number;
  blur: number;
  offsetX: number;
  offsetY: number;
};

export type PageBackground =
  | { type: "none" }
  | { type: "color"; color: string; opacity: number }
  | {
      type: "image";
      assetId: string;
      fit: "contain" | "cover" | "custom";
      scale: number;
      x: number;
      y: number;
      opacity: number;
    };

export type TextRole =
  | "title"
  | "subtitle"
  | "body"
  | "note"
  | "tag"
  | "value"
  | "free";

export type TextAlign = "left" | "center" | "right";

/** 富文本局部样式片段：同一段文字中选中的字符范围可拥有独立样式 */
export type TextRun = {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  italic: boolean;
  underline: boolean;
  color: string;
  opacity: number;
};

export type TextParagraph = {
  id: string;
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  /** Word 式字形：加粗由 fontWeight >= 600 表示，倾斜与下划线独立开关 */
  italic?: boolean;
  underline?: boolean;
  color: string;
  opacity: number;
  align: TextAlign;
  lineHeight: number;
  spaceAfter: number;
  /** 与 text 完全对应的带样式片段；缺省时按整段基础样式渲染 */
  runs?: TextRun[];
};

export type TextElement = {
  id: string;
  type: "text";
  name: string;
  role: TextRole;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  hidden: boolean;
  paragraphs: TextParagraph[];
  fill: string;
  fillOpacity: number;
  cornerRadius: CornerRadius;
  radiusLinked: boolean;
  borderColor: string;
  borderWidth: number;
  borderOpacity: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  verticalAlign: "top" | "middle" | "bottom";
  shadow: ShadowStyle;
  backdropBlur: number;
};

export type ImageElement = {
  id: string;
  type: "image";
  name: string;
  assetId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  hidden: boolean;
  fit: ImageFit;
  crop: ImageCrop;
  aspectLocked: boolean;
  mask: ImageMask;
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  cornerRadius: CornerRadius;
  radiusLinked: boolean;
  borderColor: string;
  borderWidth: number;
  borderOpacity: number;
  /** 图片所在卡片的背景与内边距（与文本框卡片外观一致） */
  fill: string;
  fillOpacity: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  shadow: ShadowStyle;
};

export type ShapeKind = "rect" | "ellipse";

export type ShapeElement = {
  id: string;
  type: "shape";
  name: string;
  shape: ShapeKind;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  hidden: boolean;
  fill: string;
  fillOpacity: number;
  cornerRadius: CornerRadius;
  radiusLinked: boolean;
  borderColor: string;
  borderWidth: number;
  borderOpacity: number;
  shadow: ShadowStyle;
};

export type Element = TextElement | ImageElement | ShapeElement;
export type ElementType = Element["type"];

export type Page = {
  id: string;
  name: string;
  width: number;
  height: number;
  background: PageBackground;
  elements: Element[];
  guides: { v: number[]; h: number[] };
  safeMargin: number;
  layoutGrid: {
    enabled: boolean;
    columns: number;
    rows: number;
    margin: number;
    gutter: number;
  };
};

export type Asset = {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
};

export type Project = {
  format: "wikistudio";
  formatVersion: 1;
  id: string;
  name: string;
  mode: "single" | "multi";
  activePageId: string;
  pages: Page[];
  assets: Record<string, Asset>;
  createdAt: string;
  updatedAt: string;
};

export type ComponentItem = {
  format: "wikicomponent";
  formatVersion: 1;
  id: string;
  name: string;
  category: string;
  width: number;
  height: number;
  elements: Element[];
  assets: Record<string, Asset>;
  createdAt: string;
};

export type TemplateItem = {
  format: "wikitpl";
  formatVersion: 1;
  id: string;
  name: string;
  description: string;
  category: string;
  pages: Page[];
  assets: Record<string, Asset>;
  createdAt: string;
};

export type MaterialItem = {
  id: string;
  name: string;
  category: string;
  dataUrl: string;
  width: number;
  height: number;
  createdAt: string;
};

export type Library = {
  components: ComponentItem[];
  templates: TemplateItem[];
  materials: MaterialItem[];
};

export type ElementStyleClipboard =
  | {
      type: "text";
      paragraphs: Omit<TextParagraph, "id" | "text">[];
      role: TextRole;
      fill: string;
      fillOpacity: number;
      cornerRadius: CornerRadius;
      borderColor: string;
      borderWidth: number;
      borderOpacity: number;
      paddingTop: number;
      paddingRight: number;
      paddingBottom: number;
      paddingLeft: number;
      verticalAlign: "top" | "middle" | "bottom";
      shadow: ShadowStyle;
      backdropBlur: number;
    }
  | {
      type: "image";
      fit: ImageFit;
      brightness: number;
      contrast: number;
      saturation: number;
      blur: number;
      cornerRadius: CornerRadius;
      borderColor: string;
      borderWidth: number;
      borderOpacity: number;
      fill: string;
      fillOpacity: number;
      paddingTop: number;
      paddingRight: number;
      paddingBottom: number;
      paddingLeft: number;
      shadow: ShadowStyle;
    }
  | {
      type: "shape";
      fill: string;
      fillOpacity: number;
      cornerRadius: CornerRadius;
      borderColor: string;
      borderWidth: number;
      borderOpacity: number;
      shadow: ShadowStyle;
    };

export type ElementsClipboard = {
  elements: Element[];
  assets: Record<string, Asset>;
};

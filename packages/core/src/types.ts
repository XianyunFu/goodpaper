export type CategoryId = "study" | "work" | "calendar" | "journal";
export type Orientation = "portrait" | "landscape";
export type FontRole = string;
export type FontWeight = 400 | 500 | 600 | 700;

export interface DevicePreset {
  id: string;
  name: string;
  family: "ipad" | "eink" | "paper";
  widthPx: number;
  heightPx: number;
  dpi: number;
  widthMm: number;
  heightMm: number;
  kaleido?: boolean;
  note?: string;
}

export interface PageSpec {
  widthPx: number;
  heightPx: number;
  dpi: number;
  orientation: Orientation;
  deviceId: string;
  deviceName: string;
  kaleido: boolean;
}

export interface Theme {
  id: string;
  name: string;
  nameEn: string;
  paper: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  accentSoft: string;
  tab: string;
  tabInk: string;
  kaleido: boolean;
}

export type ParamValue = number | string | boolean;
export type PaperStockId = "white" | "ivory" | "cream" | "kraft" | "watercolor" | "laid" | "recycled" | "dark";
export type FillTextureId = PaperStockId | "check" | "dots";
export type LineStyle = "solid" | "dashed" | "dotted";
export type DotShape = "circle" | "cross" | "square";
export type ImageFit = "cover" | "tile" | "center";
export type FillKind = "none" | "color" | "texture" | "image";

export interface RegionFill {
  kind: FillKind;
  color: string;
  opacity: number;
  texture: FillTextureId;
  textureIntensity: number;
  imageSrc: string;
  imageFit: ImageFit;
}

export interface ParamField {
  key: string;
  label: string;
  kind: "number" | "color" | "toggle" | "text" | "choice";
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: { value: string; label: string }[];
}

export interface PaperModule {
  id: string;
  name: string;
  summary: string;
  categories: CategoryId[];
  schema: ParamField[];
  defaults: Record<string, ParamValue>;
  draw: (page: PageBuilder, params: Record<string, ParamValue>) => void;
}

export interface StickerPlacement {
  id: string;
  assetId: string;
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  z: number;
}

export interface LinkArea {
  x: number;
  y: number;
  w: number;
  h: number;
  targetPage: number;
}

export type DrawOp =
  | { t: "rect"; x: number; y: number; w: number; h: number; fill?: string; stroke?: string; sw?: number; r?: number; opacity?: number; dash?: number[] }
  | { t: "line"; x1: number; y1: number; x2: number; y2: number; color: string; sw: number; dash?: number[]; opacity?: number }
  | { t: "circle"; x: number; y: number; r: number; fill?: string; stroke?: string; sw?: number; opacity?: number }
  | { t: "texture"; kind: FillTextureId; intensity: number; seed: number; x?: number; y?: number; w?: number; h?: number; opacity?: number; patternOnly?: boolean }
  | {
      t: "text";
      x: number;
      y: number;
      text: string;
      size: number;
      color: string;
      font: FontRole;
      slot?: string;
      weight?: FontWeight;
      align?: "left" | "center" | "right";
      tracking?: number;
      opacity?: number;
      rotation?: number;
      boxId?: string;
    }
  | { t: "image"; src: string; x: number; y: number; w: number; h: number; rotation: number; opacity?: number; fit?: ImageFit | "stretch"; clip?: boolean }
  | { t: "poly"; points: { x: number; y: number }[]; fill?: string; stroke?: string; sw?: number; opacity?: number };

export interface PageModel {
  id: string;
  title: string;
  width: number;
  height: number;
  background: string;
  ops: DrawOp[];
  links: LinkArea[];
}

export interface PageStyle {
  titles: Record<string, string>;
  hidden: string[];
  titleFont: string;
  bodyFont: string;
  titleScale: number;
  bodyScale: number;
  titleColor: string;
  bodyColor: string;
  borderOn: boolean;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  cueRatio: number;
  summaryRatio: number;
  ruleColor: string;
}

export interface PageBuilder {
  spec: PageSpec;
  theme: Theme;
  style: PageStyle;
  width: number;
  height: number;
  ops: DrawOp[];
  links: LinkArea[];
  mm: (value: number) => number;
  rect: (op: Extract<DrawOp, { t: "rect" }>) => void;
  line: (op: Extract<DrawOp, { t: "line" }>) => void;
  circle: (op: Extract<DrawOp, { t: "circle" }>) => void;
  text: (op: Extract<DrawOp, { t: "text" }>) => void;
  image: (op: Extract<DrawOp, { t: "image" }>) => void;
  link: (area: LinkArea) => void;
}

export type FontPack = Record<string, ArrayBuffer>;

export interface NotebookOptions {
  category: CategoryId;
  year: number;
  dated: boolean;
  weekStartsOn: 0 | 1;
  title: string;
  owner: string;
  includeDaily: boolean;
  stock?: PaperStockId;
  texture?: number;
  style?: PageStyle;
  coverLayout?: "illustration" | "painting" | "band" | "minimal";
  coverImage?: string;
  subtitle?: string;
  bandText?: string;
  spineColor?: string;
  tocCount?: 10 | 20 | 30;
  logoSrc?: string;
  logoPos?: "tl" | "tc" | "tr" | "ml" | "mc" | "mr" | "bl" | "bc" | "br";
  logoSize?: number;
  logoOpacity?: number;
  logoScope?: "inner" | "all";
  showHeader?: boolean;
  layoutId?: string;
  layoutParams?: Record<string, ParamValue>;
  chapterName?: string;
  seriesName?: string;
  headerAlign?: "left" | "center";
  coverImageBottom?: string;
}

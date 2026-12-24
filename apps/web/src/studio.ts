import {
  LAYOUT_DEFAULTS,
  getLayout,
  type PaperStockId,
  type ParamValue,
  type RegionFill,
  type ShapePlacement,
  type StickerPlacement,
  type TextBox,
} from "@goodpaper/core";

export const STUDIO_KEY = "goodpaper.studio.v6";
export const GROUP_KEY = "goodpaper.groups.v6";

export type BookKind = "cover" | "inner" | "back";
export type GroupId = "paper" | "lines" | "border" | "dividers" | "fill" | "theme";
export type GroupState = Record<GroupId, boolean>;

export interface SheetConfig {
  layoutId: string;
  params: Record<string, ParamValue>;
  stock: PaperStockId;
  texture: number;
  fills: Record<string, RegionFill>;
  textBoxes: TextBox[];
  shapes: ShapePlacement[];
  stickers: StickerPlacement[];
}

export interface BookEntry {
  id: string;
  kind: BookKind;
  count: number;
  checked: boolean;
  config: SheetConfig;
}

export interface StudioState {
  layoutId: string;
  activeBookId: string | null;
  drafts: Record<string, SheetConfig>;
  book: BookEntry[];
}

export function defaultParams(layoutId: string): Record<string, ParamValue> {
  const layout = getLayout(layoutId);
  return { ...LAYOUT_DEFAULTS, splitRatio: layout.split === "half" ? 0.5 : 0.32 };
}

export function defaultSheet(layoutId: string): SheetConfig {
  return {
    layoutId,
    params: defaultParams(layoutId),
    stock: "cream",
    texture: 0.4,
    fills: {},
    textBoxes: [],
    shapes: [],
    stickers: [],
  };
}

export function cloneSheet(config: SheetConfig): SheetConfig {
  return JSON.parse(JSON.stringify(config)) as SheetConfig;
}

export function readStudio(): StudioState {
  try {
    const parsed = JSON.parse(localStorage.getItem(STUDIO_KEY) || "") as Partial<StudioState>;
    return {
      layoutId: parsed.layoutId || "grid-full",
      activeBookId: parsed.activeBookId ?? null,
      drafts: parsed.drafts ?? {},
      book: Array.isArray(parsed.book) ? parsed.book : [],
    };
  } catch {
    return { layoutId: "grid-full", activeBookId: null, drafts: {}, book: [] };
  }
}

export function readGroups(): GroupState {
  try {
    const parsed = JSON.parse(localStorage.getItem(GROUP_KEY) || "") as Partial<GroupState>;
    return {
      paper: parsed.paper !== false,
      lines: parsed.lines !== false,
      border: Boolean(parsed.border),
      dividers: Boolean(parsed.dividers),
      fill: Boolean(parsed.fill),
      theme: Boolean(parsed.theme),
    };
  } catch {
    return { paper: true, lines: true, border: false, dividers: false, fill: false, theme: false };
  }
}

export function bookLabel(entry: BookEntry, layoutName: string) {
  if (entry.kind === "cover") return "封面";
  if (entry.kind === "back") return "结尾页";
  return `${layoutName} ×${entry.count}`;
}

export function expandedCount(book: BookEntry[]) {
  return book.reduce((sum, entry) => sum + (entry.kind === "inner" ? Math.max(1, entry.count) : 1), 0);
}

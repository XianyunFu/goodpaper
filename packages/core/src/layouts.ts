import type { FillTextureId, ImageFit, PageBuilder, ParamValue, RegionFill } from "./types";

export type Ruling = "grid" | "lined" | "dot" | "blank";
export type Split = "full" | "half" | "left" | "cornell" | "right" | "mirror";

export const RULINGS: { id: Ruling; name: string }[] = [
  { id: "grid", name: "方格" },
  { id: "lined", name: "横线" },
  { id: "dot", name: "点阵" },
  { id: "blank", name: "空白" },
];

export const SPLITS: { id: Split; name: string }[] = [
  { id: "full", name: "全幅" },
  { id: "half", name: "左右对半" },
  { id: "left", name: "左窄右宽" },
  { id: "cornell", name: "康奈尔" },
  { id: "right", name: "左宽右窄" },
  { id: "mirror", name: "镜像康奈尔" },
];

export interface LayoutSpec {
  id: string;
  ruling: Ruling;
  split: Split;
  name: string;
}

const INDEX_ORDER: { ruling: Ruling; split: Split; name: string }[] = [
  { ruling: "grid", split: "full", name: "方格全幅" },
  { ruling: "lined", split: "full", name: "横线全幅" },
  { ruling: "dot", split: "full", name: "点阵全幅" },
  { ruling: "blank", split: "full", name: "空白全幅" },
  { ruling: "grid", split: "half", name: "方格左右对半" },
  { ruling: "lined", split: "half", name: "横线左右对半" },
  { ruling: "dot", split: "half", name: "点阵左右对半" },
  { ruling: "blank", split: "half", name: "空白左右对半" },
  { ruling: "grid", split: "left", name: "左窄栏+方格" },
  { ruling: "grid", split: "cornell", name: "康奈尔方格" },
  { ruling: "lined", split: "left", name: "左窄栏+横线" },
  { ruling: "lined", split: "cornell", name: "康奈尔横线" },
  { ruling: "dot", split: "left", name: "左窄栏+点阵" },
  { ruling: "dot", split: "cornell", name: "康奈尔点阵" },
  { ruling: "blank", split: "left", name: "左窄栏+空白" },
  { ruling: "blank", split: "cornell", name: "康奈尔空白" },
  { ruling: "grid", split: "right", name: "方格+右窄栏" },
  { ruling: "grid", split: "mirror", name: "镜像康奈尔方格" },
  { ruling: "lined", split: "right", name: "横线+右窄栏" },
  { ruling: "lined", split: "mirror", name: "镜像康奈尔横线" },
  { ruling: "dot", split: "right", name: "点阵+右窄栏" },
  { ruling: "dot", split: "mirror", name: "镜像康奈尔点阵" },
  { ruling: "blank", split: "right", name: "空白+右窄栏" },
  { ruling: "blank", split: "mirror", name: "镜像康奈尔空白" },
];

export const LAYOUTS: LayoutSpec[] = INDEX_ORDER.map((item) => ({
  id: `${item.ruling}-${item.split}`,
  ruling: item.ruling,
  split: item.split,
  name: item.name,
}));

export function getLayout(id: string): LayoutSpec {
  return LAYOUTS.find((item) => item.id === id) ?? LAYOUTS[0];
}

export function isLayoutId(id: string) {
  return LAYOUTS.some((item) => item.id === id);
}

export const LAYOUT_DEFAULTS: Record<string, ParamValue> = {
  marginMm: 12,
  spacingMm: 6,
  lineWidth: 1.1,
  lineOpacity: 0.9,
  lineColor: "",
  lineStyle: "solid",
  dotShape: "circle",
  summaryRatio: 0.18,
  borderOn: true,
  borderInsetMm: 6,
  borderTopMm: 0,
  borderRightMm: 0,
  borderBottomMm: 0,
  borderLeftMm: 0,
  borderWidth: 1.4,
  borderRadiusMm: 3.5,
  borderColor: "",
  borderStyle: "solid",
  borderOpacity: 0.95,
  splitColor: "",
  splitWidth: 1.4,
  splitStyle: "solid",
  splitOpacity: 0.95,
  summaryColor: "",
  summaryWidth: 1.4,
  summaryStyle: "solid",
  summaryOpacity: 0.95,
};

export const EMPTY_FILL: RegionFill = {
  kind: "none",
  color: "#E7C7B4",
  opacity: 0.45,
  texture: "watercolor",
  textureIntensity: 0.55,
  imageSrc: "",
  imageFit: "cover",
};

export const FILL_TEXTURES: { id: FillTextureId; name: string }[] = [
  { id: "watercolor", name: "水彩" },
  { id: "laid", name: "横纹" },
  { id: "recycled", name: "再生纸" },
  { id: "kraft", name: "牛皮纸" },
  { id: "check", name: "格纹" },
  { id: "dots", name: "波点" },
];

function splitRatioOf(layout: LayoutSpec, params: Record<string, ParamValue>) {
  if (typeof params.splitRatio === "number") return params.splitRatio;
  return layout.split === "half" ? 0.5 : 0.32;
}

export interface IndexCell {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function indexCells(width: number, height: number, mm: (value: number) => number, reserveBottomMm = 12): IndexCell[] {
  const left = mm(10);
  const top = mm(10);
  const bottom = height - mm(reserveBottomMm);
  const gapX = mm(5);
  const gapY = mm(4.5);
  const cols = 4;
  const rows = 6;
  const maxW = (width - left * 2 - gapX * (cols - 1)) / cols;
  const maxH = (bottom - top - gapY * (rows - 1)) / rows;
  const size = Math.min(maxW, maxH);
  const gridW = size * cols + gapX * (cols - 1);
  const gridH = size * rows + gapY * (rows - 1);
  const originX = (width - gridW) / 2;
  const originY = top + Math.max(0, (bottom - top - gridH) / 2);
  return LAYOUTS.map((layout, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    return {
      id: layout.id,
      x: originX + col * (size + gapX),
      y: originY + row * (size + gapY),
      w: size,
      h: size,
    };
  });
}

function num(params: Record<string, ParamValue>, key: string, fallback: number) {
  const value = params[key];
  return typeof value === "number" ? value : fallback;
}

export interface LayoutRegion {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  ruling: Ruling;
}

export function layoutRegions(width: number, height: number, layoutId: string, params: Record<string, ParamValue>, mm: (value: number) => number): LayoutRegion[] {
  const layout = getLayout(layoutId);
  const margin = mm(num(params, "marginMm", 12));
  const topMargin = mm(num(params, "marginTopMm", num(params, "marginMm", 12)));
  const box = { x: margin, y: topMargin, w: width - margin * 2, h: height - topMargin - margin };
  const ratio = splitRatioOf(layout, params);
  const summary = num(params, "summaryRatio", 0.18);
  const regions: LayoutRegion[] = [{ id: "header", name: "页眉区", x: box.x, y: 0, w: box.w, h: box.y, ruling: "blank" }];
  if (layout.split === "full") {
    regions.push({ id: "main", name: "主区", ...box, ruling: layout.ruling });
  } else if (layout.split === "half") {
    const leftW = box.w * ratio;
    regions.push({ id: "left", name: "左半区", x: box.x, y: box.y, w: leftW, h: box.h, ruling: layout.ruling });
    regions.push({ id: "right", name: "右半区", x: box.x + leftW, y: box.y, w: box.w - leftW, h: box.h, ruling: layout.ruling });
  } else if (layout.split === "left" || layout.split === "cornell") {
    const leftW = box.w * ratio;
    const bodyH = layout.split === "cornell" ? box.h * (1 - summary) : box.h;
    regions.push({ id: "left", name: "左窄栏", x: box.x, y: box.y, w: leftW, h: bodyH, ruling: "blank" });
    regions.push({ id: "main", name: "主区", x: box.x + leftW, y: box.y, w: box.w - leftW, h: bodyH, ruling: layout.ruling });
    if (layout.split === "cornell") regions.push({ id: "summary", name: "总结栏", x: box.x, y: box.y + bodyH, w: box.w, h: box.h - bodyH, ruling: "lined" });
  } else {
    const rightW = box.w * ratio;
    const bodyH = layout.split === "mirror" ? box.h * (1 - summary) : box.h;
    regions.push({ id: "main", name: "主区", x: box.x, y: box.y, w: box.w - rightW, h: bodyH, ruling: layout.ruling });
    regions.push({ id: "right", name: "右窄栏", x: box.x + box.w - rightW, y: box.y, w: rightW, h: bodyH, ruling: "blank" });
    if (layout.split === "mirror") regions.push({ id: "summary", name: "总结栏", x: box.x, y: box.y + bodyH, w: box.w, h: box.h - bodyH, ruling: "lined" });
  }
  return regions;
}

export function borderBox(width: number, height: number, params: Record<string, ParamValue>, mm: (value: number) => number) {
  const inset = mm(num(params, "borderInsetMm", 6));
  const left = inset + mm(num(params, "borderLeftMm", 0));
  const right = inset + mm(num(params, "borderRightMm", 0));
  const top = inset + mm(num(params, "borderTopMm", 0));
  const bottom = inset + mm(num(params, "borderBottomMm", 0));
  return { x: left, y: top, w: width - left - right, h: height - top - bottom };
}

export function drawPageBorder(page: PageBuilder, params: Record<string, ParamValue>) {
  if (params.borderOn === false) return;
  const box = borderBox(page.width, page.height, params, page.mm);
  if (box.w <= 0 || box.h <= 0) return;
  const color = (typeof params.borderColor === "string" && params.borderColor) || "#C4A48A";
  page.rect({
    t: "rect",
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    stroke: color,
    sw: page.mm(num(params, "borderWidth", 1.4) * 0.22),
    r: page.mm(num(params, "borderRadiusMm", 3.5)),
    opacity: num(params, "borderOpacity", 0.95),
    dash: dashForStyle(page, String(params.borderStyle || "solid")),
  });
}

export function drawLayout(page: PageBuilder, layoutId: string, params: Record<string, ParamValue>, fills: Record<string, RegionFill> = {}) {
  const layout = getLayout(layoutId);
  const gap = page.mm(num(params, "spacingMm", layout.ruling === "grid" ? 6 : layout.ruling === "dot" ? 5.5 : 8));
  const color = (typeof params.lineColor === "string" && params.lineColor) || page.theme.line;
  const sw = page.mm(num(params, "lineWidth", 1.1) * 0.22);
  const opacity = num(params, "lineOpacity", 0.9);
  const dash = dashFor(page, params);
  const regions = layoutRegions(page.width, page.height, layoutId, params, page.mm);
  const guides = layoutGuides(page.width, page.height, layoutId, params, page.mm);

  for (const region of regions) paintFill(page, region, fills[region.id]);

  if (guides.splitX != null) {
    const y2 = guides.summaryY ?? guides.box.y + guides.box.h;
    page.line({
      t: "line",
      x1: guides.splitX,
      y1: guides.box.y,
      x2: guides.splitX,
      y2,
      color: lineColor(params, "splitColor", page.theme.accent),
      sw: page.mm(num(params, "splitWidth", 1.4) * 0.22),
      opacity: num(params, "splitOpacity", 0.95),
      dash: dashForStyle(page, String(params.splitStyle || "solid")),
    });
  }
  if (guides.summaryY != null) {
    page.line({
      t: "line",
      x1: guides.box.x,
      y1: guides.summaryY,
      x2: guides.box.x + guides.box.w,
      y2: guides.summaryY,
      color: lineColor(params, "summaryColor", page.theme.accent),
      sw: page.mm(num(params, "summaryWidth", 1.4) * 0.22),
      opacity: num(params, "summaryOpacity", 0.95),
      dash: dashForStyle(page, String(params.summaryStyle || "solid")),
    });
  }

  for (const region of regions) {
    if (region.id === "header") continue;
    paintRuling(page, region, gap, color, sw, opacity, dash, String(params.dotShape || "circle"));
  }
}

function paintFill(page: PageBuilder, region: LayoutRegion, fill?: RegionFill) {
  if (!fill || fill.kind === "none" || region.w <= 0 || region.h <= 0) return;
  if (fill.kind === "color") {
    page.rect({ t: "rect", x: region.x, y: region.y, w: region.w, h: region.h, fill: fill.color, opacity: fill.opacity });
    return;
  }
  if (fill.kind === "texture") {
    const wash = fill.texture === "kraft" ? "#CDB892" : fill.texture === "recycled" ? "#E7E1D4" : fill.texture === "laid" ? "#F3E6D2" : fill.texture === "check" ? "#E7D3C4" : fill.texture === "dots" ? "#E4D7EA" : "#E7D7C4";
    page.rect({ t: "rect", x: region.x, y: region.y, w: region.w, h: region.h, fill: wash, opacity: Math.min(0.72, fill.opacity) });
    page.ops.push({
      t: "texture",
      kind: fill.texture,
      intensity: Math.max(0.45, fill.textureIntensity),
      seed: 31,
      x: region.x,
      y: region.y,
      w: region.w,
      h: region.h,
      opacity: fill.opacity,
      patternOnly: true,
    });
    return;
  }
  if (fill.kind === "image" && fill.imageSrc) {
    page.image({
      t: "image",
      src: fill.imageSrc,
      x: region.x,
      y: region.y,
      w: region.w,
      h: region.h,
      rotation: 0,
      opacity: fill.opacity,
      fit: fill.imageFit as ImageFit,
      clip: true,
    });
  }
}

function lineColor(params: Record<string, ParamValue>, key: string, fallback: string) {
  return (typeof params[key] === "string" && params[key]) || fallback;
}

export function layoutGuides(width: number, height: number, layoutId: string, params: Record<string, ParamValue>, mm: (value: number) => number) {
  const layout = getLayout(layoutId);
  const margin = mm(num(params, "marginMm", 12));
  const topMargin = mm(num(params, "marginTopMm", num(params, "marginMm", 12)));
  const box = { x: margin, y: topMargin, w: width - margin * 2, h: height - topMargin - margin };
  const ratio = splitRatioOf(layout, params);
  const summary = num(params, "summaryRatio", 0.18);
  const splitX = layout.split === "full"
    ? null
    : layout.split === "right" || layout.split === "mirror"
      ? box.x + box.w * (1 - ratio)
      : box.x + box.w * ratio;
  const summaryY = layout.split === "cornell" || layout.split === "mirror" ? box.y + box.h * (1 - summary) : null;
  return { box, splitX, summaryY, ratio, summary };
}

export function drawLayoutInBox(
  page: PageBuilder,
  layoutId: string,
  box: { x: number; y: number; w: number; h: number },
  params: Record<string, ParamValue> = {},
) {
  const layout = getLayout(layoutId);
  const inset = Math.max(3, box.w * 0.06);
  const inner = { x: box.x + inset, y: box.y + inset, w: box.w - inset * 2, h: box.h - inset * 2 };
  const span = Math.min(inner.w, inner.h);
  const gap = Math.max(3.2, span / (layout.ruling === "lined" ? 14 : layout.ruling === "dot" ? 12 : 15));
  const color = (typeof params.lineColor === "string" && params.lineColor) || "#C3CAB4";
  const sw = Math.max(0.45, span * 0.0048);
  const ratio = splitRatioOf(layout, {});
  const summary = 0.2;
  page.rect({ t: "rect", x: box.x, y: box.y, w: box.w, h: box.h, stroke: "#C9D0BE", sw: Math.max(0.8, sw), r: Math.min(box.w, box.h) * 0.08 });

  const regions: { x: number; y: number; w: number; h: number; ruling: Ruling }[] = [];
  if (layout.split === "full") {
    regions.push({ ...inner, ruling: layout.ruling });
  } else if (layout.split === "half") {
    const leftW = inner.w * ratio;
    regions.push({ x: inner.x, y: inner.y, w: leftW, h: inner.h, ruling: layout.ruling });
    regions.push({ x: inner.x + leftW, y: inner.y, w: inner.w - leftW, h: inner.h, ruling: layout.ruling });
    page.line({ t: "line", x1: inner.x + leftW, y1: inner.y, x2: inner.x + leftW, y2: inner.y + inner.h, color, sw });
  } else if (layout.split === "left" || layout.split === "cornell") {
    const leftW = inner.w * ratio;
    const bodyH = layout.split === "cornell" ? inner.h * (1 - summary) : inner.h;
    regions.push({ x: inner.x, y: inner.y, w: leftW, h: bodyH, ruling: "blank" });
    regions.push({ x: inner.x + leftW, y: inner.y, w: inner.w - leftW, h: bodyH, ruling: layout.ruling });
    page.line({ t: "line", x1: inner.x + leftW, y1: inner.y, x2: inner.x + leftW, y2: inner.y + bodyH, color, sw });
    if (layout.split === "cornell") {
      regions.push({ x: inner.x, y: inner.y + bodyH, w: inner.w, h: inner.h - bodyH, ruling: "lined" });
      page.line({ t: "line", x1: inner.x, y1: inner.y + bodyH, x2: inner.x + inner.w, y2: inner.y + bodyH, color, sw });
    }
  } else {
    const rightW = inner.w * ratio;
    const bodyH = layout.split === "mirror" ? inner.h * (1 - summary) : inner.h;
    regions.push({ x: inner.x, y: inner.y, w: inner.w - rightW, h: bodyH, ruling: layout.ruling });
    regions.push({ x: inner.x + inner.w - rightW, y: inner.y, w: rightW, h: bodyH, ruling: "blank" });
    page.line({ t: "line", x1: inner.x + inner.w - rightW, y1: inner.y, x2: inner.x + inner.w - rightW, y2: inner.y + bodyH, color, sw });
    if (layout.split === "mirror") {
      regions.push({ x: inner.x, y: inner.y + bodyH, w: inner.w, h: inner.h - bodyH, ruling: "lined" });
      page.line({ t: "line", x1: inner.x, y1: inner.y + bodyH, x2: inner.x + inner.w, y2: inner.y + bodyH, color, sw });
    }
  }
  for (const region of regions) paintRuling(page, region, gap, color, sw, 0.85, undefined, "circle");
}

function dashFor(page: PageBuilder, params: Record<string, ParamValue>) {
  return dashForStyle(page, String(params.lineStyle || "solid"));
}

function dashForStyle(page: PageBuilder, style: string) {
  if (style === "dashed") return [page.mm(1.6), page.mm(1.1)];
  if (style === "dotted") return [page.mm(0.35), page.mm(1.1)];
  return undefined;
}

function paintRuling(
  page: PageBuilder,
  box: { x: number; y: number; w: number; h: number; ruling: Ruling },
  gap: number,
  color: string,
  sw: number,
  opacity: number,
  dash?: number[],
  dotShape = "circle",
) {
  if (box.ruling === "blank" || gap <= 0) return;
  if (box.ruling === "lined") {
    for (let y = box.y + gap; y < box.y + box.h; y += gap) {
      page.line({ t: "line", x1: box.x, y1: y, x2: box.x + box.w, y2: y, color, sw, opacity, dash });
    }
    return;
  }
  if (box.ruling === "grid") {
    for (let x = box.x; x <= box.x + box.w + 0.5; x += gap) {
      page.line({ t: "line", x1: x, y1: box.y, x2: x, y2: box.y + box.h, color, sw, opacity, dash });
    }
    for (let y = box.y; y <= box.y + box.h + 0.5; y += gap) {
      page.line({ t: "line", x1: box.x, y1: y, x2: box.x + box.w, y2: y, color, sw, opacity, dash });
    }
    return;
  }
  const r = Math.max(page.mm(0.22), sw * 0.7);
  for (let y = box.y; y <= box.y + box.h; y += gap) {
    for (let x = box.x; x <= box.x + box.w; x += gap) {
      if (dotShape === "square") page.rect({ t: "rect", x: x - r, y: y - r, w: r * 2, h: r * 2, fill: color, opacity });
      else if (dotShape === "cross") {
        page.line({ t: "line", x1: x - r * 1.6, y1: y, x2: x + r * 1.6, y2: y, color, sw: Math.max(0.6, r * 0.7), opacity });
        page.line({ t: "line", x1: x, y1: y - r * 1.6, x2: x, y2: y + r * 1.6, color, sw: Math.max(0.6, r * 0.7), opacity });
      } else page.circle({ t: "circle", x, y, r, fill: color, opacity });
    }
  }
}

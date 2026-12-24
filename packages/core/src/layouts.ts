import type { PageBuilder, ParamValue } from "./types";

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

export const LAYOUTS: LayoutSpec[] = SPLITS.flatMap((split) =>
  RULINGS.map((ruling) => ({
    id: `${ruling.id}-${split.id}`,
    ruling: ruling.id,
    split: split.id,
    name: `${ruling.name} · ${split.name}`,
  })),
);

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
  summaryRatio: 0.18,
};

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

export function indexCells(width: number, height: number, mm: (value: number) => number): IndexCell[] {
  const left = mm(14);
  const top = mm(28);
  const bottom = height - mm(22);
  const gapX = mm(6);
  const gapY = mm(5);
  const cols = 4;
  const rows = 6;
  const cellW = (width - left * 2 - gapX * (cols - 1)) / cols;
  const cellH = (bottom - top - gapY * (rows - 1)) / rows;
  return LAYOUTS.map((layout, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    return {
      id: layout.id,
      x: left + col * (cellW + gapX),
      y: top + row * (cellH + gapY),
      w: cellW,
      h: cellH,
    };
  });
}

function num(params: Record<string, ParamValue>, key: string, fallback: number) {
  const value = params[key];
  return typeof value === "number" ? value : fallback;
}

export function drawLayout(page: PageBuilder, layoutId: string, params: Record<string, ParamValue>) {
  const layout = getLayout(layoutId);
  const margin = page.mm(num(params, "marginMm", 12));
  const topMargin = page.mm(num(params, "marginTopMm", num(params, "marginMm", 12)));
  const gap = page.mm(num(params, "spacingMm", layout.ruling === "grid" ? 6 : layout.ruling === "dot" ? 5.5 : 8));
  const color = (typeof params.lineColor === "string" && params.lineColor) || page.theme.line;
  const sw = page.mm(num(params, "lineWidth", 1.1) * 0.22);
  const opacity = num(params, "lineOpacity", 0.9);
  const box = { x: margin, y: topMargin, w: page.width - margin * 2, h: page.height - topMargin - margin };
  const ratio = splitRatioOf(layout, params);
  const summary = num(params, "summaryRatio", 0.18);

  const regions: { x: number; y: number; w: number; h: number; ruling: Ruling }[] = [];
  if (layout.split === "full") {
    regions.push({ ...box, ruling: layout.ruling });
  } else if (layout.split === "half") {
    const leftW = box.w * ratio;
    regions.push({ x: box.x, y: box.y, w: leftW, h: box.h, ruling: layout.ruling });
    regions.push({ x: box.x + leftW, y: box.y, w: box.w - leftW, h: box.h, ruling: layout.ruling });
    page.line({ t: "line", x1: box.x + leftW, y1: box.y, x2: box.x + leftW, y2: box.y + box.h, color: page.theme.accent, sw: sw + 0.4 });
  } else if (layout.split === "left" || layout.split === "cornell") {
    const leftW = box.w * ratio;
    const bodyH = layout.split === "cornell" ? box.h * (1 - summary) : box.h;
    regions.push({ x: box.x, y: box.y, w: leftW, h: bodyH, ruling: "blank" });
    regions.push({ x: box.x + leftW, y: box.y, w: box.w - leftW, h: bodyH, ruling: layout.ruling });
    page.line({ t: "line", x1: box.x + leftW, y1: box.y, x2: box.x + leftW, y2: box.y + bodyH, color: page.theme.accent, sw: sw + 0.4 });
    if (layout.split === "cornell") {
      regions.push({ x: box.x, y: box.y + bodyH, w: box.w, h: box.h - bodyH, ruling: "lined" });
      page.line({ t: "line", x1: box.x, y1: box.y + bodyH, x2: box.x + box.w, y2: box.y + bodyH, color: page.theme.accent, sw: sw + 0.4 });
    }
  } else {
    const rightW = box.w * ratio;
    const bodyH = layout.split === "mirror" ? box.h * (1 - summary) : box.h;
    regions.push({ x: box.x, y: box.y, w: box.w - rightW, h: bodyH, ruling: layout.ruling });
    regions.push({ x: box.x + box.w - rightW, y: box.y, w: rightW, h: bodyH, ruling: "blank" });
    page.line({ t: "line", x1: box.x + box.w - rightW, y1: box.y, x2: box.x + box.w - rightW, y2: box.y + bodyH, color: page.theme.accent, sw: sw + 0.4 });
    if (layout.split === "mirror") {
      regions.push({ x: box.x, y: box.y + bodyH, w: box.w, h: box.h - bodyH, ruling: "lined" });
      page.line({ t: "line", x1: box.x, y1: box.y + bodyH, x2: box.x + box.w, y2: box.y + bodyH, color: page.theme.accent, sw: sw + 0.4 });
    }
  }

  for (const region of regions) paintRuling(page, region, gap, color, sw, opacity);
}

export function drawLayoutInBox(
  page: PageBuilder,
  layoutId: string,
  box: { x: number; y: number; w: number; h: number },
  params: Record<string, ParamValue> = {},
) {
  const layout = getLayout(layoutId);
  const gap = Math.max(5, Math.min(box.w, box.h) / (layout.ruling === "grid" ? 6 : layout.ruling === "dot" ? 5.5 : 7));
  const color = (typeof params.lineColor === "string" && params.lineColor) || page.theme.muted;
  const sw = Math.max(1, Math.min(box.w, box.h) * 0.012);
  const inset = Math.max(3, box.w * 0.08);
  const inner = { x: box.x + inset, y: box.y + inset, w: box.w - inset * 2, h: box.h - inset * 2 };
  const ratio = splitRatioOf(layout, params);
  const summary = typeof params.summaryRatio === "number" ? params.summaryRatio : 0.22;
  page.rect({ t: "rect", x: box.x, y: box.y, w: box.w, h: box.h, stroke: page.theme.line, sw, r: Math.min(box.w, box.h) * 0.08 });

  const regions: { x: number; y: number; w: number; h: number; ruling: Ruling }[] = [];
  if (layout.split === "full") {
    regions.push({ ...inner, ruling: layout.ruling });
  } else if (layout.split === "half") {
    const leftW = inner.w * ratio;
    regions.push({ x: inner.x, y: inner.y, w: leftW, h: inner.h, ruling: layout.ruling });
    regions.push({ x: inner.x + leftW, y: inner.y, w: inner.w - leftW, h: inner.h, ruling: layout.ruling });
    page.line({ t: "line", x1: inner.x + leftW, y1: inner.y, x2: inner.x + leftW, y2: inner.y + inner.h, color: page.theme.accent, sw: sw + 0.6 });
  } else if (layout.split === "left" || layout.split === "cornell") {
    const leftW = inner.w * ratio;
    const bodyH = layout.split === "cornell" ? inner.h * (1 - summary) : inner.h;
    regions.push({ x: inner.x, y: inner.y, w: leftW, h: bodyH, ruling: "blank" });
    regions.push({ x: inner.x + leftW, y: inner.y, w: inner.w - leftW, h: bodyH, ruling: layout.ruling });
    page.line({ t: "line", x1: inner.x + leftW, y1: inner.y, x2: inner.x + leftW, y2: inner.y + bodyH, color: page.theme.accent, sw });
    if (layout.split === "cornell") {
      regions.push({ x: inner.x, y: inner.y + bodyH, w: inner.w, h: inner.h - bodyH, ruling: "lined" });
      page.line({ t: "line", x1: inner.x, y1: inner.y + bodyH, x2: inner.x + inner.w, y2: inner.y + bodyH, color: page.theme.accent, sw });
    }
  } else {
    const rightW = inner.w * ratio;
    const bodyH = layout.split === "mirror" ? inner.h * (1 - summary) : inner.h;
    regions.push({ x: inner.x, y: inner.y, w: inner.w - rightW, h: bodyH, ruling: layout.ruling });
    regions.push({ x: inner.x + inner.w - rightW, y: inner.y, w: rightW, h: bodyH, ruling: "blank" });
    page.line({ t: "line", x1: inner.x + inner.w - rightW, y1: inner.y, x2: inner.x + inner.w - rightW, y2: inner.y + bodyH, color: page.theme.accent, sw });
    if (layout.split === "mirror") {
      regions.push({ x: inner.x, y: inner.y + bodyH, w: inner.w, h: inner.h - bodyH, ruling: "lined" });
      page.line({ t: "line", x1: inner.x, y1: inner.y + bodyH, x2: inner.x + inner.w, y2: inner.y + bodyH, color: page.theme.accent, sw });
    }
  }
  for (const region of regions) paintRuling(page, region, gap, color, sw, 0.9);
  if (layout.split === "half") {
    const x = inner.x + inner.w * ratio;
    page.line({ t: "line", x1: x, y1: inner.y, x2: x, y2: inner.y + inner.h, color: page.theme.ink, sw: sw + 0.8 });
  } else if (layout.split === "left" || layout.split === "cornell") {
    const x = inner.x + inner.w * ratio;
    const bodyH = layout.split === "cornell" ? inner.h * (1 - summary) : inner.h;
    page.line({ t: "line", x1: x, y1: inner.y, x2: x, y2: inner.y + bodyH, color: page.theme.accent, sw: sw + 0.6 });
    if (layout.split === "cornell") page.line({ t: "line", x1: inner.x, y1: inner.y + bodyH, x2: inner.x + inner.w, y2: inner.y + bodyH, color: page.theme.accent, sw: sw + 0.6 });
  } else if (layout.split === "right" || layout.split === "mirror") {
    const x = inner.x + inner.w * (1 - ratio);
    const bodyH = layout.split === "mirror" ? inner.h * (1 - summary) : inner.h;
    page.line({ t: "line", x1: x, y1: inner.y, x2: x, y2: inner.y + bodyH, color: page.theme.accent, sw: sw + 0.6 });
    if (layout.split === "mirror") page.line({ t: "line", x1: inner.x, y1: inner.y + bodyH, x2: inner.x + inner.w, y2: inner.y + bodyH, color: page.theme.accent, sw: sw + 0.6 });
  }
}

function paintRuling(
  page: PageBuilder,
  box: { x: number; y: number; w: number; h: number; ruling: Ruling },
  gap: number,
  color: string,
  sw: number,
  opacity: number,
) {
  if (box.ruling === "blank" || gap <= 0) return;
  if (box.ruling === "lined") {
    for (let y = box.y + gap; y < box.y + box.h; y += gap) {
      page.line({ t: "line", x1: box.x, y1: y, x2: box.x + box.w, y2: y, color, sw, opacity });
    }
    return;
  }
  if (box.ruling === "grid") {
    for (let x = box.x; x <= box.x + box.w + 0.5; x += gap) {
      page.line({ t: "line", x1: x, y1: box.y, x2: x, y2: box.y + box.h, color, sw, opacity });
    }
    for (let y = box.y; y <= box.y + box.h + 0.5; y += gap) {
      page.line({ t: "line", x1: box.x, y1: y, x2: box.x + box.w, y2: y, color, sw, opacity });
    }
    return;
  }
  const r = Math.max(page.mm(0.28), sw);
  for (let y = box.y; y <= box.y + box.h; y += gap) {
    for (let x = box.x; x <= box.x + box.w; x += gap) {
      page.circle({ t: "circle", x, y, r, fill: color, opacity });
    }
  }
}

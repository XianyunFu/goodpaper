import type { DotShape, LineStyle, PageBuilder, PaperModule, PaperStockId, ParamValue } from "./types";
import { contentBox } from "./page";
import { getStock } from "./texture";
import { applyVariant } from "./variants";

function num(params: Record<string, ParamValue>, key: string, fallback: number): number {
  const value = params[key];
  return typeof value === "number" ? value : fallback;
}

function str(params: Record<string, ParamValue>, key: string, fallback: string): string {
  const value = params[key];
  return typeof value === "string" ? value : fallback;
}

const spacingField = { key: "spacingMm", label: "间距", kind: "number" as const, min: 4, max: 14, step: 0.5, unit: "mm" };
const lineField = { key: "lineWidth", label: "线宽", kind: "number" as const, min: 0.6, max: 3, step: 0.1, unit: "" };
const marginField = { key: "marginMm", label: "边距", kind: "number" as const, min: 6, max: 22, step: 0.5, unit: "mm" };
const colorField = { key: "lineColor", label: "线色", kind: "color" as const };
const opacityField = { key: "lineOpacity", label: "透明度", kind: "number" as const, min: 0.2, max: 1, step: 0.05, unit: "" };
const styleField = {
  key: "lineStyle",
  label: "线型",
  kind: "choice" as const,
  options: [
    { value: "solid", label: "实线" },
    { value: "dashed", label: "虚线" },
    { value: "dotted", label: "点线" },
  ],
};
const dotField = {
  key: "dotShape",
  label: "点形",
  kind: "choice" as const,
  options: [
    { value: "circle", label: "圆点" },
    { value: "cross", label: "十字" },
    { value: "square", label: "小方块" },
  ],
};
const dotSizeField = { key: "dotSize", label: "点大小", kind: "number" as const, min: 0.2, max: 1.2, step: 0.05, unit: "mm" };
const majorField = { key: "gridMajor", label: "主次格", kind: "toggle" as const };
const lineBits = [opacityField, styleField];

function frame(page: PageBuilder, params: Record<string, ParamValue>) {
  const margin = page.mm(num(params, "marginMm", 12));
  return {
    x: margin,
    y: margin + page.mm(10),
    w: page.width - margin * 2,
    h: page.height - margin * 2 - page.mm(10),
    margin,
  };
}

function label(page: PageBuilder, slot: string, fallback: string) {
  if (page.style.hidden.includes(slot)) return "";
  return page.style.titles[slot] ?? fallback;
}

function write(
  page: PageBuilder,
  slot: string,
  fallback: string,
  x: number,
  y: number,
  size: number,
  role: "title" | "body",
  extra: { align?: "left" | "center" | "right"; tracking?: number; weight?: 400 | 500 | 600 | 700 } = {},
) {
  const text = label(page, slot, fallback);
  if (!text) return;
  const scale = role === "title" ? page.style.titleScale : page.style.bodyScale;
  page.text({
    t: "text",
    x,
    y,
    text,
    size: size * scale,
    color: (role === "title" ? page.style.titleColor : page.style.bodyColor) || page.theme.ink,
    font: role === "title" ? page.style.titleFont : page.style.bodyFont,
    weight: extra.weight ?? (role === "title" ? 500 : 400),
    align: extra.align,
    tracking: extra.tracking,
    slot,
  });
}

function header(page: PageBuilder, title: string, params: Record<string, ParamValue>) {
  const box = frame(page, params);
  write(page, "title", title, box.x, box.margin + page.mm(2), page.mm(4.2), "title", { tracking: page.mm(0.35) });
  page.line({
    t: "line",
    x1: box.x,
    y1: box.y - page.mm(2.2),
    x2: box.x + box.w,
    y2: box.y - page.mm(2.2),
    color: page.theme.accent,
    sw: Math.max(1.2, page.mm(0.28)),
  });
  return box;
}

function lineColor(page: PageBuilder, params: Record<string, ParamValue>) {
  return str(params, "lineColor", "") || page.theme.line;
}

function opacity(params: Record<string, ParamValue>) {
  return num(params, "lineOpacity", 0.9);
}

function dashFor(page: PageBuilder, params: Record<string, ParamValue>) {
  const style = str(params, "lineStyle", "solid") as LineStyle;
  if (style === "dashed") return [page.mm(1.6), page.mm(1.1)];
  if (style === "dotted") return [page.mm(0.35), page.mm(1.1)];
  return undefined;
}

function rule(
  page: PageBuilder,
  params: Record<string, ParamValue>,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  sw: number,
) {
  page.line({ t: "line", x1, y1, x2, y2, color, sw, dash: dashFor(page, params), opacity: opacity(params) });
}

function stroke(page: PageBuilder, params: Record<string, ParamValue>) {
  const base = num(params, "lineWidth", 1.1);
  const px = page.mm(base * 0.22);
  return page.theme.kaleido ? Math.max(px, page.mm(0.28)) : px;
}

export const PAPERS: PaperModule[] = [
  {
    id: "lined",
    name: "横线",
    summary: "适合长段笔记和日记",
    categories: ["study", "work", "journal"],
    schema: [spacingField, lineField, marginField, colorField, ...lineBits],
    defaults: { spacingMm: 8, lineWidth: 1.1, marginMm: 12, lineColor: "", lineOpacity: 0.9, lineStyle: "solid" },
    draw(page, params) {
      const box = header(page, "横线笔记", params);
      const gap = page.mm(num(params, "spacingMm", 8));
      const color = lineColor(page, params);
      for (let y = box.y + gap; y < box.y + box.h; y += gap) {
        rule(page, params, box.x, y, box.x + box.w, y, color, stroke(page, params));
      }
    },
  },
  {
    id: "grid",
    name: "方格",
    summary: "适合公式、表格和手帐排版",
    categories: ["study", "journal"],
    schema: [spacingField, lineField, marginField, colorField, ...lineBits, majorField],
    defaults: { spacingMm: 6, lineWidth: 1, marginMm: 12, lineColor: "", lineOpacity: 0.9, lineStyle: "solid", gridMajor: false },
    draw(page, params) {
      const box = header(page, "方格笔记", params);
      const gap = page.mm(num(params, "spacingMm", 6));
      const color = lineColor(page, params);
      const sw = stroke(page, params);
      const major = params.gridMajor === true;
      let index = 0;
      for (let x = box.x; x <= box.x + box.w + 0.5; x += gap) {
        rule(page, params, x, box.y, x, box.y + box.h, color, major && index % 5 === 0 ? sw * 1.8 : sw);
        index += 1;
      }
      index = 0;
      for (let y = box.y; y <= box.y + box.h + 0.5; y += gap) {
        rule(page, params, box.x, y, box.x + box.w, y, color, major && index % 5 === 0 ? sw * 1.8 : sw);
        index += 1;
      }
    },
  },
  {
    id: "dot",
    name: "点阵",
    summary: "留白更多，适合子弹笔记",
    categories: ["journal", "calendar"],
    schema: [spacingField, lineField, marginField, colorField, opacityField, dotField, dotSizeField],
    defaults: { spacingMm: 5.5, lineWidth: 1.6, marginMm: 12, lineColor: "", lineOpacity: 0.9, dotShape: "circle", dotSize: 0.38 },
    draw(page, params) {
      const box = header(page, "点阵笔记", params);
      const gap = page.mm(num(params, "spacingMm", 5.5));
      const color = str(params, "lineColor", "") || page.theme.muted;
      const r = page.mm(num(params, "dotSize", 0.38));
      const shape = str(params, "dotShape", "circle") as DotShape;
      const alpha = opacity(params);
      for (let y = box.y; y <= box.y + box.h; y += gap) {
        for (let x = box.x; x <= box.x + box.w; x += gap) {
          if (shape === "square") {
            page.rect({ t: "rect", x: x - r, y: y - r, w: r * 2, h: r * 2, fill: color, opacity: alpha });
          } else if (shape === "cross") {
            page.line({ t: "line", x1: x - r * 1.6, y1: y, x2: x + r * 1.6, y2: y, color, sw: Math.max(1, r * 0.7), opacity: alpha });
            page.line({ t: "line", x1: x, y1: y - r * 1.6, x2: x, y2: y + r * 1.6, color, sw: Math.max(1, r * 0.7), opacity: alpha });
          } else {
            page.circle({ t: "circle", x, y, r, fill: color, opacity: alpha });
          }
        }
      }
    },
  },
  {
    id: "cornell",
    name: "康奈尔",
    summary: "线索栏、笔记栏和底部总结",
    categories: ["study"],
    schema: [spacingField, lineField, marginField, colorField],
    defaults: { spacingMm: 8, lineWidth: 1.1, marginMm: 12, lineColor: "" },
    draw(page, params) {
      const box = header(page, "康奈尔笔记", params);
      const color = lineColor(page, params) || page.theme.line;
      const sw = stroke(page, params);
      const cue = box.w * page.style.cueRatio;
      const summary = box.h * page.style.summaryRatio;
      const bodyBottom = box.y + box.h - summary;
      const rule = page.style.ruleColor || page.theme.accent;
      page.rect({ t: "rect", x: box.x, y: box.y, w: box.w, h: box.h, stroke: rule, sw: sw + 0.4 });
      page.line({ t: "line", x1: box.x + cue, y1: box.y, x2: box.x + cue, y2: bodyBottom, color: rule, sw });
      page.line({ t: "line", x1: box.x, y1: bodyBottom, x2: box.x + box.w, y2: bodyBottom, color: rule, sw });
      write(page, "cue", "线索", box.x + page.mm(2), box.y + page.mm(2), page.mm(3.2), "body", { tracking: page.mm(0.4) });
      write(page, "notes", "笔记", box.x + cue + page.mm(2), box.y + page.mm(2), page.mm(3.2), "body", { tracking: page.mm(0.4) });
      write(page, "summary", "总结", box.x + page.mm(2), bodyBottom + page.mm(2), page.mm(3.2), "body", { tracking: page.mm(0.4) });
      const gap = page.mm(num(params, "spacingMm", 8));
      for (let y = box.y + gap + page.mm(4); y < bodyBottom - page.mm(2); y += gap) {
        page.line({ t: "line", x1: box.x + cue + page.mm(2), y1: y, x2: box.x + box.w - page.mm(2), y2: y, color, sw });
      }
    },
  },
  {
    id: "mistake",
    name: "错题本",
    summary: "题目、错因、订正分栏",
    categories: ["study"],
    schema: [lineField, marginField, colorField],
    defaults: { lineWidth: 1.1, marginMm: 12, lineColor: "" },
    draw(page, params) {
      const box = header(page, "错题整理", params);
      const color = lineColor(page, params) || page.theme.line;
      const sw = stroke(page, params);
      const labels = [
        ["q", "题目"],
        ["cause", "错因"],
        ["fix", "订正"],
      ] as const;
      const rowH = box.h / 3;
      labels.forEach(([slot, fallback], index) => {
        const y = box.y + rowH * index;
        page.rect({
          t: "rect",
          x: box.x,
          y,
          w: box.w,
          h: rowH - page.mm(2),
          stroke: color,
          sw,
          r: page.mm(1.2),
        });
        page.rect({
          t: "rect",
          x: box.x,
          y,
          w: page.mm(16),
          h: page.mm(7),
          fill: page.theme.accentSoft,
        });
        write(page, slot, fallback, box.x + page.mm(2.2), y + page.mm(1.4), page.mm(3.1), "body", { weight: 600 });
      });
    },
  },
  {
    id: "meeting",
    name: "会议记录",
    summary: "议题、出席、决议和待办",
    categories: ["work"],
    schema: [spacingField, lineField, marginField, colorField],
    defaults: { spacingMm: 8, lineWidth: 1.1, marginMm: 12, lineColor: "" },
    draw(page, params) {
      const box = header(page, "会议记录", params);
      const color = lineColor(page, params) || page.theme.line;
      const sw = stroke(page, params);
      const meta = [["meet", "会议"], ["time", "时间"], ["attend", "出席"]] as const;
      meta.forEach(([slot, fallback], index) => {
        const y = box.y + index * page.mm(9);
        write(page, slot, fallback, box.x, y, page.mm(3.2), "body");
        page.line({ t: "line", x1: box.x + page.mm(14), y1: y + page.mm(4.2), x2: box.x + box.w, y2: y + page.mm(4.2), color, sw });
      });
      const top = box.y + page.mm(30);
      write(page, "discuss", "讨论", box.x, top, page.mm(3.4), "title", { tracking: page.mm(0.3) });
      const gap = page.mm(num(params, "spacingMm", 8));
      const split = box.y + box.h - page.mm(42);
      for (let y = top + gap; y < split; y += gap) {
        page.line({ t: "line", x1: box.x, y1: y, x2: box.x + box.w, y2: y, color, sw });
      }
      write(page, "decision", "决议与待办", box.x, split + page.mm(3), page.mm(3.4), "title");
      for (let i = 0; i < 4; i += 1) {
        const y = split + page.mm(12) + i * page.mm(7);
        page.rect({ t: "rect", x: box.x, y, w: page.mm(4.2), h: page.mm(4.2), stroke: page.theme.accent, sw });
        page.line({ t: "line", x1: box.x + page.mm(7), y1: y + page.mm(3.6), x2: box.x + box.w, y2: y + page.mm(3.6), color, sw });
      }
    },
  },
  {
    id: "todo",
    name: "待办",
    summary: "今日重点和可勾选清单",
    categories: ["work", "calendar"],
    schema: [lineField, marginField, colorField],
    defaults: { lineWidth: 1.1, marginMm: 12, lineColor: "" },
    draw(page, params) {
      const box = header(page, "今日待办", params);
      const color = lineColor(page, params) || page.theme.line;
      const sw = stroke(page, params);
      page.rect({ t: "rect", x: box.x, y: box.y, w: box.w, h: page.mm(22), fill: page.theme.accentSoft, r: page.mm(1.5) });
      write(page, "focus", "今日重点", box.x + page.mm(3), box.y + page.mm(3), page.mm(3.3), "title");
      page.line({ t: "line", x1: box.x + page.mm(3), y1: box.y + page.mm(14), x2: box.x + box.w - page.mm(3), y2: box.y + page.mm(14), color: page.theme.line, sw });
      const start = box.y + page.mm(30);
      for (let i = 0; i < 12; i += 1) {
        const y = start + i * page.mm(9);
        if (y > box.y + box.h - page.mm(6)) break;
        page.rect({ t: "rect", x: box.x, y, w: page.mm(4.6), h: page.mm(4.6), stroke: page.theme.accent, sw: sw + 0.2, r: page.mm(0.6) });
        page.line({ t: "line", x1: box.x + page.mm(8), y1: y + page.mm(4), x2: box.x + box.w, y2: y + page.mm(4), color, sw });
      }
    },
  },
];

export function getPaper(id: string): PaperModule {
  return PAPERS.find((paper) => paper.id === id) ?? PAPERS[0];
}

export function papersFor(category: PaperModule["categories"][number]): PaperModule[] {
  return PAPERS.filter((paper) => paper.categories.includes(category));
}

export function drawPaper(
  page: PageBuilder,
  paperId: string,
  params: Record<string, ParamValue>,
  stockId: PaperStockId = "cream",
  texture = 0.4,
) {
  const paper = getPaper(paperId);
  const merged = { ...paper.defaults, ...params };
  if (!merged.lineColor) merged.lineColor = page.theme.line;
  if (merged.variant === "major") merged.gridMajor = true;
  if (merged.variant === "wide") page.style.cueRatio = 0.38;
  const stock = getStock(stockId);
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: stock.color });
  page.ops.push({ t: "texture", kind: stock.id, intensity: texture, seed: 17 });
  paper.draw(page, merged);
  applyVariant(page, paperId, merged);
  if (page.style.borderOn) {
    const margin = page.mm(num(merged, "marginMm", 12));
    page.rect({
      t: "rect",
      x: margin * 0.45,
      y: margin * 0.45,
      w: page.width - margin * 0.9,
      h: page.height - margin * 0.9,
      stroke: page.style.borderColor || page.theme.accent,
      sw: page.mm(page.style.borderWidth * 0.22),
      r: page.mm(page.style.borderRadius),
    });
  }
}

export function withPaperTexture<T extends { background: string; ops: PageBuilder["ops"] }>(
  page: T,
  stockId: PaperStockId,
  texture: number,
): T {
  const stock = getStock(stockId);
  const ops = [...page.ops];
  const insertAt = ops[0]?.t === "rect" && ops[0].x === 0 && ops[0].y === 0 ? 1 : 0;
  ops.splice(insertAt, 0, { t: "texture", kind: stock.id, intensity: texture, seed: 17 });
  return { ...page, background: stock.color, ops };
}

export { contentBox };

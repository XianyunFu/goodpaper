import type { PageBuilder, PaperModule, ParamValue } from "./types";
import { contentBox } from "./page";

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

function header(page: PageBuilder, title: string, params: Record<string, ParamValue>) {
  const box = frame(page, params);
  page.text({
    t: "text",
    x: box.x,
    y: box.margin + page.mm(2),
    text: title,
    size: page.mm(4.2),
    color: page.theme.ink,
    font: "serif",
    weight: 500,
    tracking: page.mm(0.35),
  });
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
  return str(params, "lineColor", page.theme.line);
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
    schema: [spacingField, lineField, marginField, colorField],
    defaults: { spacingMm: 8, lineWidth: 1.1, marginMm: 12, lineColor: "" },
    draw(page, params) {
      const box = header(page, "横线笔记", params);
      const gap = page.mm(num(params, "spacingMm", 8));
      const color = lineColor(page, params) || page.theme.line;
      for (let y = box.y + gap; y < box.y + box.h; y += gap) {
        page.line({ t: "line", x1: box.x, y1: y, x2: box.x + box.w, y2: y, color, sw: stroke(page, params) });
      }
    },
  },
  {
    id: "grid",
    name: "方格",
    summary: "适合公式、表格和手帐排版",
    categories: ["study", "journal"],
    schema: [spacingField, lineField, marginField, colorField],
    defaults: { spacingMm: 6, lineWidth: 1, marginMm: 12, lineColor: "" },
    draw(page, params) {
      const box = header(page, "方格笔记", params);
      const gap = page.mm(num(params, "spacingMm", 6));
      const color = lineColor(page, params) || page.theme.line;
      const sw = stroke(page, params);
      for (let x = box.x; x <= box.x + box.w + 0.5; x += gap) {
        page.line({ t: "line", x1: x, y1: box.y, x2: x, y2: box.y + box.h, color, sw });
      }
      for (let y = box.y; y <= box.y + box.h + 0.5; y += gap) {
        page.line({ t: "line", x1: box.x, y1: y, x2: box.x + box.w, y2: y, color, sw });
      }
    },
  },
  {
    id: "dot",
    name: "点阵",
    summary: "留白更多，适合子弹笔记",
    categories: ["journal", "calendar"],
    schema: [spacingField, lineField, marginField, colorField],
    defaults: { spacingMm: 5.5, lineWidth: 1.6, marginMm: 12, lineColor: "" },
    draw(page, params) {
      const box = header(page, "点阵笔记", params);
      const gap = page.mm(num(params, "spacingMm", 5.5));
      const color = lineColor(page, params) || page.theme.line;
      const r = Math.max(page.mm(0.28), stroke(page, params) * 0.85);
      for (let y = box.y; y <= box.y + box.h; y += gap) {
        for (let x = box.x; x <= box.x + box.w; x += gap) {
          page.circle({ t: "circle", x, y, r, fill: color });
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
      const cue = box.w * 0.28;
      const summary = page.mm(28);
      const bodyBottom = box.y + box.h - summary;
      page.rect({ t: "rect", x: box.x, y: box.y, w: box.w, h: box.h, stroke: page.theme.accent, sw: sw + 0.4 });
      page.line({ t: "line", x1: box.x + cue, y1: box.y, x2: box.x + cue, y2: bodyBottom, color: page.theme.accent, sw });
      page.line({ t: "line", x1: box.x, y1: bodyBottom, x2: box.x + box.w, y2: bodyBottom, color: page.theme.accent, sw });
      page.text({ t: "text", x: box.x + page.mm(2), y: box.y + page.mm(2), text: "线索", size: page.mm(3.2), color: page.theme.muted, font: "sans", tracking: page.mm(0.4) });
      page.text({ t: "text", x: box.x + cue + page.mm(2), y: box.y + page.mm(2), text: "笔记", size: page.mm(3.2), color: page.theme.muted, font: "sans", tracking: page.mm(0.4) });
      page.text({ t: "text", x: box.x + page.mm(2), y: bodyBottom + page.mm(2), text: "总结", size: page.mm(3.2), color: page.theme.muted, font: "sans", tracking: page.mm(0.4) });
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
      const labels = ["题目", "错因", "订正"];
      const rowH = box.h / 3;
      labels.forEach((label, index) => {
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
        page.text({
          t: "text",
          x: box.x + page.mm(2.2),
          y: y + page.mm(1.4),
          text: label,
          size: page.mm(3.1),
          color: page.theme.ink,
          font: "sans",
          weight: 600,
        });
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
      const meta = ["会议", "时间", "出席"];
      meta.forEach((label, index) => {
        const y = box.y + index * page.mm(9);
        page.text({ t: "text", x: box.x, y, text: label, size: page.mm(3.2), color: page.theme.muted, font: "sans" });
        page.line({ t: "line", x1: box.x + page.mm(14), y1: y + page.mm(4.2), x2: box.x + box.w, y2: y + page.mm(4.2), color, sw });
      });
      const top = box.y + page.mm(30);
      page.text({ t: "text", x: box.x, y: top, text: "讨论", size: page.mm(3.4), color: page.theme.accent, font: "serif", weight: 500, tracking: page.mm(0.3) });
      const gap = page.mm(num(params, "spacingMm", 8));
      const split = box.y + box.h - page.mm(42);
      for (let y = top + gap; y < split; y += gap) {
        page.line({ t: "line", x1: box.x, y1: y, x2: box.x + box.w, y2: y, color, sw });
      }
      page.text({ t: "text", x: box.x, y: split + page.mm(3), text: "决议与待办", size: page.mm(3.4), color: page.theme.accent, font: "serif", weight: 500 });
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
      page.text({ t: "text", x: box.x + page.mm(3), y: box.y + page.mm(3), text: "今日重点", size: page.mm(3.3), color: page.theme.ink, font: "serif", weight: 500 });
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
) {
  const paper = getPaper(paperId);
  const merged = { ...paper.defaults, ...params };
  if (!merged.lineColor) merged.lineColor = page.theme.line;
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: page.theme.paper });
  paper.draw(page, merged);
}

export { contentBox };

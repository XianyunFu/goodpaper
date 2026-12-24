import { drawLayout, drawLayoutInBox, indexCells, LAYOUT_DEFAULTS } from "./layouts";
import { DEFAULT_STYLE, createPage, finishPage } from "./page";
import { withPaperTexture } from "./papers";
import { themeForStock } from "./texture";
import type { NotebookOptions, PageBuilder, PageModel, PageSpec, Theme } from "./types";

interface BuildState {
  spec: PageSpec;
  theme: Theme;
  options: NotebookOptions;
  pages: PageModel[];
}

const RANGES = [
  { id: "01-30", start: 1, end: 30 },
  { id: "31-60", start: 31, end: 60 },
  { id: "61-90", start: 61, end: 90 },
  { id: "91-120", start: 91, end: 120 },
] as const;

export function buildNotebook(
  spec: PageSpec,
  theme: Theme,
  options: NotebookOptions,
): PageModel[] {
  const stock = options.stock ?? "cream";
  const texture = options.texture ?? 0.35;
  theme = themeForStock(theme, stock);
  const state: BuildState = { spec, theme, options, pages: [] };

  drawCover(state);
  drawChapter(state);
  RANGES.forEach((range, index) => drawContents(state, range, index));
  drawPaperIndex(state);
  for (let pageNo = 1; pageNo <= 120; pageNo += 1) drawInner(state, pageNo);

  return state.pages.map((page, pageIndex) => stampNotebookPage(withPaperTexture(page, stock, texture), pageIndex, options, theme));
}

function drawCover(state: BuildState) {
  const page = createPage(state.spec, state.theme, state.options.style ?? DEFAULT_STYLE);
  const { theme, options } = state;
  const layout = options.coverLayout ?? "painting";
  const title = options.title || "NOTEBOOK";
  const image = options.coverImage || "/covers/bridge.jpg";
  const bottom = options.coverImageBottom || "/covers/lilies.jpg";
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: theme.paper });

  if (layout === "painting") {
    page.rect({ t: "rect", x: 0, y: 0, w: page.mm(10), h: page.height, fill: options.spineColor || "#6E8B74" });
    page.image({ t: "image", src: image, x: page.mm(10), y: 0, w: page.width - page.mm(10), h: page.height * 0.58, rotation: 0 });
    page.text({
      t: "text",
      x: page.width / 2,
      y: page.height * 0.64,
      text: title,
      size: page.mm(12),
      color: "#8A9A72",
      font: "kuaile",
      align: "center",
    });
    page.text({
      t: "text",
      x: page.width / 2,
      y: page.height * 0.72,
      text: options.subtitle || "the power of dream",
      size: page.mm(5),
      color: "#C4B39A",
      font: "wenkai",
      align: "center",
    });
    page.image({ t: "image", src: bottom, x: page.mm(10), y: page.height * 0.8, w: page.width - page.mm(10), h: page.height * 0.2, rotation: 0 });
  } else {
    page.image({
      t: "image",
      src: image,
      x: page.width * 0.16,
      y: page.height * 0.14,
      w: page.width * 0.68,
      h: page.height * 0.4,
      rotation: 0,
    });
    page.rect({ t: "rect", x: 0, y: page.height * 0.62, w: page.width, h: page.mm(28), fill: theme.accent });
    page.text({
      t: "text",
      x: page.width / 2,
      y: page.height * 0.62 + page.mm(8),
      text: options.bandText || title,
      size: page.mm(6),
      color: theme.paper,
      font: "serif",
      weight: 700,
      align: "center",
    });
    page.text({
      t: "text",
      x: page.width / 2,
      y: page.height * 0.74,
      text: options.subtitle || "好纸 · 可书写的一年",
      size: page.mm(4),
      color: theme.muted,
      font: "wenkai",
      align: "center",
    });
    page.text({
      t: "text",
      x: page.width / 2,
      y: page.height * 0.82,
      text: options.owner || "作者",
      size: page.mm(3.6),
      color: theme.ink,
      font: "serif",
      align: "center",
    });
  }
  page.link({ x: page.mm(16), y: page.mm(16), w: page.width - page.mm(32), h: page.height - page.mm(32), targetPage: 2 });
  push(state, finishPage("cover", "封面", page, theme.paper));
}

function drawChapter(state: BuildState) {
  const page = createPage(state.spec, state.theme, state.options.style ?? DEFAULT_STYLE);
  const image = state.options.coverImage || "/covers/bridge.jpg";
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: state.theme.paper });
  page.image({
    t: "image",
    src: image,
    x: page.width * 0.12,
    y: page.height * 0.08,
    w: page.width * 0.76,
    h: page.height * 0.34,
    rotation: 0,
  });
  page.text({
    t: "text",
    x: page.mm(18),
    y: page.height * 0.46,
    text: "Chapter",
    size: page.mm(11),
    color: "#8A9A72",
    font: "kuaile",
  });
  ["#D5E0C8", "#B7C9A4", "#8A9A72"].forEach((color, index) => {
    page.circle({ t: "circle", x: page.width * 0.72 + index * page.mm(7), y: page.height * 0.49, r: page.mm(2.1), fill: color });
  });
  for (let i = 1; i <= 10; i += 1) {
    const y = page.height * 0.54 + (i - 1) * page.mm(9);
    page.circle({ t: "circle", x: page.mm(22), y: y + page.mm(1.6), r: page.mm(3.2), fill: "#E7EFE0" });
    page.text({
      t: "text",
      x: page.mm(22),
      y,
      text: String(i).padStart(2, "0"),
      size: page.mm(2.6),
      color: "#7E8F72",
      font: "sans",
      align: "center",
    });
    page.line({ t: "line", x1: page.mm(30), y1: y + page.mm(4), x2: page.width * 0.86, y2: y + page.mm(4), color: "#D9CBB8", sw: 1.1 });
    page.link({ x: page.mm(16), y, w: page.width * 0.72, h: page.mm(8), targetPage: 6 + i });
  }
  page.link({ x: page.mm(16), y: page.height * 0.08, w: page.width * 0.7, h: page.height * 0.36, targetPage: 2 });
  push(state, finishPage("chapter", "章节", page, state.theme.paper));
}

function drawContents(state: BuildState, range: (typeof RANGES)[number], rangeIndex: number) {
  const page = createPage(state.spec, state.theme, state.options.style ?? DEFAULT_STYLE);
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: state.theme.paper });
  page.text({
    t: "text",
    x: page.mm(16),
    y: page.mm(16),
    text: "Contents",
    size: page.mm(12),
    color: "#C5D0DC",
    font: "kuaile",
  });
  page.text({
    t: "text",
    x: page.mm(16),
    y: page.mm(32),
    text: `章节目录 / ${range.id}`,
    size: page.mm(3.4),
    color: "#8A97A6",
    font: "sans",
  });
  const logo = state.options.logoSrc || "/logos/mascot.svg";
  const logoSize = page.width * 0.2;
  page.image({ t: "image", src: logo, x: page.width - logoSize - page.mm(12), y: page.mm(10), w: logoSize, h: logoSize, rotation: 0 });

  const left = page.mm(14);
  const colW = (page.width - left * 2 - page.mm(6)) / 2;
  const top = page.mm(42);
  const rowH = page.mm(11.2);
  for (let i = 0; i < 30; i += 1) {
    const pageNo = range.start + i;
    const col = i < 15 ? 0 : 1;
    const row = i < 15 ? i : i - 15;
    const x = left + col * (colW + page.mm(6));
    const y = top + row * rowH;
    page.rect({ t: "rect", x, y, w: colW, h: page.mm(9.2), fill: "#EEF3F8", r: page.mm(1.6) });
    page.text({
      t: "text",
      x: x + page.mm(3),
      y: y + page.mm(2.2),
      text: String(pageNo).padStart(2, "0"),
      size: page.mm(3.2),
      color: "#8AA0B5",
      font: "sans",
    });
    page.link({ x, y, w: colW, h: page.mm(9.2), targetPage: innerIndex(pageNo) });
  }
  drawBottomTabs(page, rangeIndex);
  push(state, finishPage(`toc-${range.id}`, `目录 ${range.id}`, page, state.theme.paper));
}

function drawPaperIndex(state: BuildState) {
  const page = createPage(state.spec, state.theme, state.options.style ?? DEFAULT_STYLE);
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: state.theme.paper });
  page.text({
    t: "text",
    x: page.mm(14),
    y: page.mm(14),
    text: "纸型索引 / 24 款版式",
    size: page.mm(4.4),
    color: state.theme.ink,
    font: "sans",
    weight: 600,
  });
  const params = { ...LAYOUT_DEFAULTS, lineColor: state.theme.muted, ...(state.options.layoutParams ?? {}) };
  for (const cell of indexCells(page.width, page.height, page.mm)) {
    drawLayoutInBox(page, cell.id, cell, params);
    page.link({ x: cell.x, y: cell.y, w: cell.w, h: cell.h, targetPage: 7 });
  }
  drawBottomTabs(page, 4);
  push(state, finishPage("paper-index", "纸型", page, state.theme.paper));
}

function drawInner(state: BuildState, pageNo: number) {
  const page = createPage(state.spec, state.theme, state.options.style ?? DEFAULT_STYLE);
  const params = { ...LAYOUT_DEFAULTS, ...(state.options.layoutParams ?? {}) };
  const layoutId = state.options.layoutId || "grid-full";
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: state.theme.paper });
  drawInnerHeader(page, state);
  page.rect({
    t: "rect",
    x: page.mm(12),
    y: page.mm(29),
    w: page.width - page.mm(24),
    h: page.height - page.mm(43),
    stroke: state.theme.line,
    sw: 1.2,
    r: page.mm(2.4),
  });
  drawLayout(page, layoutId, { ...params, marginMm: 16, marginTopMm: 31 });
  page.text({
    t: "text",
    x: page.width - page.mm(16),
    y: page.height - page.mm(12),
    text: String(pageNo).padStart(2, "0"),
    size: page.mm(3),
    color: state.theme.muted,
    font: "sans",
    align: "right",
  });
  push(state, finishPage(`inner-${pageNo}`, `第 ${pageNo} 页`, page, state.theme.paper));
}

function drawInnerHeader(page: PageBuilder, state: BuildState) {
  const series = state.options.seriesName || "好纸";
  const chapter = state.options.chapterName || "Chapter";
  const date = state.options.dated ? String(state.options.year) : "Date";
  const align = state.options.headerAlign ?? "left";
  page.text({ t: "text", x: page.mm(14), y: page.mm(8), text: "DATE:", size: page.mm(2.8), color: state.theme.muted, font: "sans" });
  ["M", "T", "W", "T", "F", "S", "S"].forEach((day, index) => {
    page.text({
      t: "text",
      x: page.width * 0.38 + index * page.mm(6.2),
      y: page.mm(8),
      text: day,
      size: page.mm(2.6),
      color: state.theme.muted,
      font: "sans",
    });
  });
  page.rect({ t: "rect", x: page.mm(14), y: page.mm(13.2), w: page.width * 0.58, h: page.mm(5.4), fill: "#F3E2B8", r: page.mm(1) });
  const logo = state.options.logoSrc || "/logos/mascot.svg";
  const size = page.mm(14);
  page.image({ t: "image", src: logo, x: page.width - size - page.mm(12), y: page.mm(5.5), w: size, h: size, rotation: 0, opacity: state.options.logoOpacity ?? 0.95 });
  const seriesX = align === "center" ? page.width / 2 : page.mm(14);
  page.text({
    t: "text",
    x: seriesX,
    y: page.mm(23.2),
    text: series,
    size: page.mm(3.2),
    color: state.theme.ink,
    font: "serif",
    align: align === "center" ? "center" : "left",
  });
  page.text({
    t: "text",
    x: page.width - page.mm(14),
    y: page.mm(23.2),
    text: `${chapter}    ${date}`,
    size: page.mm(3.2),
    color: state.theme.ink,
    font: "sans",
    align: "right",
  });
}

function drawBottomTabs(page: PageBuilder, active: number) {
  const labels = ["01-30", "31-60", "61-90", "91-120", "纸型"];
  const targets = [2, 3, 4, 5, 6];
  const gap = page.mm(2);
  const left = page.mm(12);
  const width = (page.width - left * 2 - gap * 4) / 5;
  const y = page.height - page.mm(16);
  labels.forEach((label, index) => {
    const x = left + index * (width + gap);
    page.rect({
      t: "rect",
      x,
      y,
      w: width,
      h: page.mm(8),
      fill: index === active ? "#D7E4F2" : "#F4F7FB",
      r: page.mm(1.4),
    });
    page.text({
      t: "text",
      x: x + width / 2,
      y: y + page.mm(1.8),
      text: label,
      size: page.mm(2.8),
      color: "#6E8194",
      font: "sans",
      align: "center",
    });
    page.link({ x, y, w: width, h: page.mm(8), targetPage: targets[index] });
  });
}

function stampNotebookPage(page: PageModel, pageIndex: number, options: NotebookOptions, theme: Theme): PageModel {
  if (pageIndex < 7 || options.showHeader === false) return page;
  const ops = [...page.ops];
  if (options.logoSrc && (options.logoScope ?? "inner") === "all" && pageIndex === 0) {
    const size = page.width * (options.logoSize ?? 0.08);
    ops.push({ t: "image", src: options.logoSrc, x: page.width - size - page.width * 0.06, y: page.height * 0.04, w: size, h: size, rotation: 0, opacity: options.logoOpacity ?? 0.9 });
  }
  void theme;
  return { ...page, ops };
}

function innerIndex(pageNo: number) {
  return 6 + pageNo;
}

function push(state: BuildState, page: PageModel) {
  state.pages.push(page);
}

export function notebookPageCount() {
  return 127;
}

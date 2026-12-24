import { dayKey, daysInMonth, weekdayLabels, weekdayOf, weeksOfYear } from "./calendar";
import { DEFAULT_STYLE, createPage, finishPage } from "./page";
import { withPaperTexture } from "./papers";
import { themeForStock } from "./texture";
import type { CategoryId, NotebookOptions, PageModel, PageSpec, StickerPlacement, Theme } from "./types";

interface Section {
  id: string;
  label: string;
  page: number;
}

interface BuildState {
  spec: PageSpec;
  theme: Theme;
  options: NotebookOptions;
  pages: PageModel[];
  sections: Section[];
  dayPage: Map<string, number>;
  weekPage: Map<number, number>;
  monthPage: Map<number, number>;
}

const CATEGORY_TITLE: Record<CategoryId, string> = {
  study: "学习手账",
  work: "办公手账",
  calendar: "日历规划",
  journal: "手账本",
};

export function buildNotebook(
  spec: PageSpec,
  theme: Theme,
  options: NotebookOptions,
  stickers: StickerPlacement[] = [],
): PageModel[] {
  const stock = options.stock ?? "cream";
  const texture = options.texture ?? 0.35;
  theme = themeForStock(theme, stock);
  const state: BuildState = {
    spec,
    theme,
    options,
    pages: [],
    sections: [],
    dayPage: new Map(),
    weekPage: new Map(),
    monthPage: new Map(),
  };

  const plan = planPages(options);
  // Reserve indices first so links can point forward.
  let index = 0;
  const cover = index++;
  const guide = index++;
  const tocCount = options.tocCount ?? 20;
  const tocPages = tocCount > 20 ? 2 : 1;
  const toc = index;
  index += tocPages;
  const chapterMonth = index++;
  const yearPage = options.category === "calendar" ? index++ : -1;
  for (let month = 1; month <= 12; month += 1) {
    state.monthPage.set(month, index++);
  }
  const weeks = options.dated ? weeksOfYear(options.year, options.weekStartsOn) : [];
  const chapterWeek = index++;
  if (options.dated) {
    weeks.forEach((week) => state.weekPage.set(week.index, index++));
    if (options.includeDaily) {
      for (let month = 1; month <= 12; month += 1) {
        for (let day = 1; day <= daysInMonth(options.year, month); day += 1) {
          state.dayPage.set(dayKey(options.year, month, day), index++);
        }
      }
    }
  } else {
    for (let week = 0; week < 8; week += 1) state.weekPage.set(week, index++);
    if (options.includeDaily) {
      for (let day = 0; day < 14; day += 1) state.dayPage.set(`u-${day}`, index++);
    }
  }
  const extraStart = index;
  const extras = extraPages(options.category);
  index += extras.length;
  const chapterNote = index++;
  const stickerStart = index;
  index += 2;
  const noteStart = index;

  state.sections = [
    { id: "toc", label: "目录", page: toc },
    { id: "month", label: "月", page: chapterMonth },
    { id: "week", label: "周", page: chapterWeek },
    { id: "day", label: "日", page: state.dayPage.values().next().value ?? toc },
    { id: "extra", label: extras[0]?.label ?? "内页", page: extraStart },
    { id: "sticker", label: "贴纸", page: stickerStart },
    { id: "note", label: "笔记", page: chapterNote },
  ];

  drawCover(state, cover);
  drawGuide(state, guide, toc);
  drawToc(state, toc, plan, tocPages, tocCount);
  drawChapter(state, "01", "月历", "一年的月份从这里开始。", state.monthPage.get(1) ?? toc, "month");
  if (yearPage >= 0) drawYear(state, yearPage);
  for (let month = 1; month <= 12; month += 1) drawMonth(state, month, weeks);
  drawChapter(state, "02", "周计划", "把一周拆成可以写下的格子。", state.weekPage.get(0) ?? toc, "week");
  if (options.dated) {
    weeks.forEach((week) => drawWeek(state, week.index, week.label, week.days.map((day) => day?.key ?? null)));
    if (options.includeDaily) {
      for (let month = 1; month <= 12; month += 1) {
        for (let day = 1; day <= daysInMonth(options.year, month); day += 1) {
          drawDay(state, options.year, month, day);
        }
      }
    }
  } else {
    for (let week = 0; week < 8; week += 1) {
      drawWeek(state, week, `第 ${week + 1} 周`, Array.from({ length: 7 }, () => null));
    }
    if (options.includeDaily) {
      for (let day = 0; day < 14; day += 1) drawUndatedDay(state, day);
    }
  }
  extras.forEach((extra, offset) => drawExtra(state, extraStart + offset, extra.title, extra.kind));
  drawChapter(state, "03", "笔记", "横线、方格和点阵留在最后。", noteStart, "note");
  drawStickerPage(state, stickerStart, "贴纸页 · 一", stickers);
  drawStickerPage(state, stickerStart + 1, "贴纸页 · 二", []);
  drawNote(state, noteStart, "横线笔记", "lined");
  drawNote(state, noteStart + 1, "方格笔记", "grid");
  drawNote(state, noteStart + 2, "点阵笔记", "dot");

  return state.pages.map((page, pageIndex) => stampNotebookPage(withPaperTexture(page, stock, texture), pageIndex, options, theme));
}

function planPages(options: NotebookOptions): string[] {
  return [
    "封面",
    "使用说明",
    "目录",
    options.category === "calendar" ? "年度一览" : "",
    "十二月历",
    options.dated ? "周计划" : "周计划（自填）",
    options.includeDaily ? "日页" : "",
    "分类内页",
    "贴纸页",
    "笔记纸",
  ].filter(Boolean);
}

function extraPages(category: CategoryId) {
  if (category === "study") {
    return [
      { label: "错题", title: "错题整理", kind: "mistake" },
      { label: "康奈尔", title: "康奈尔笔记", kind: "cornell" },
    ];
  }
  if (category === "work") {
    return [
      { label: "会议", title: "会议记录", kind: "meeting" },
      { label: "待办", title: "本周待办", kind: "todo" },
    ];
  }
  if (category === "journal") {
    return [
      { label: "随笔", title: "随笔", kind: "lined" },
      { label: "清单", title: "想做的事", kind: "todo" },
    ];
  }
  return [
    { label: "待办", title: "本月待办", kind: "todo" },
    { label: "回顾", title: "本月回顾", kind: "lined" },
  ];
}

function push(state: BuildState, page: PageModel) {
  state.pages.push(page);
}

function chrome(state: BuildState, title: string, active: string) {
  const page = createPage(state.spec, state.theme, state.options.style ?? DEFAULT_STYLE);
  const tabW = page.mm(16);
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: state.theme.paper });
  page.text({
    t: "text",
    x: page.mm(12),
    y: page.mm(8),
    text: page.style.hidden.includes(`page:${title}`) ? "" : (page.style.titles[`page:${title}`] ?? title),
    slot: `page:${title}`,
    size: page.mm(4.4) * page.style.titleScale,
    color: page.style.titleColor || state.theme.ink,
    font: page.style.titleFont,
    weight: 500,
    tracking: page.mm(0.4),
  });
  page.line({
    t: "line",
    x1: page.mm(12),
    y1: page.mm(15.5),
    x2: page.width - tabW - page.mm(4),
    y2: page.mm(15.5),
    color: state.theme.accent,
    sw: Math.max(1.2, page.mm(0.25)),
  });

  const top = page.mm(22);
  const gap = page.mm(2);
  const tabH = Math.min(page.mm(16), (page.height - top - page.mm(12)) / state.sections.length - gap);
  state.sections.forEach((section, i) => {
    const y = top + i * (tabH + gap);
    const x = page.width - tabW;
    const on = section.id === active;
    page.rect({
      t: "rect",
      x,
      y,
      w: tabW,
      h: tabH,
      fill: on ? state.theme.accent : state.theme.tab,
      r: page.mm(1.2),
    });
    page.text({
      t: "text",
      x: x + tabW / 2,
      y: y + tabH / 2 - page.mm(1.6),
      text: section.label,
      size: page.mm(3.1),
      color: on ? state.theme.paper : state.theme.tabInk,
      font: "sans",
      weight: 600,
      align: "center",
    });
    page.link({ x, y, w: tabW, h: tabH, targetPage: section.page });
  });

  return { page, tabW, contentRight: page.width - tabW - page.mm(6) };
}

function drawCover(state: BuildState, _index: number) {
  const page = createPage(state.spec, state.theme, state.options.style);
  const { theme, options } = state;
  const layout = options.coverLayout ?? "illustration";
  const title = options.title || CATEGORY_TITLE[options.category];
  const image = options.coverImage || "/covers/starry-night.jpg";
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: theme.paper });
  page.rect({ t: "rect", x: 0, y: 0, w: page.mm(8), h: page.height, fill: options.spineColor || theme.accent });

  if (layout === "painting") {
    page.image({ t: "image", src: image, x: 0, y: 0, w: page.width, h: page.height, rotation: 0 });
    page.rect({ t: "rect", x: 0, y: page.height * 0.62, w: page.width, h: page.height * 0.38, fill: theme.paper, opacity: 0.96 });
  } else if (layout === "illustration") {
    page.image({ t: "image", src: image, x: page.width * 0.18, y: page.height * 0.16, w: page.width * 0.64, h: page.height * 0.38, rotation: 0 });
  } else if (layout === "band") {
    page.rect({ t: "rect", x: 0, y: page.height * 0.42, w: page.width, h: page.mm(28), fill: theme.accent });
  }

  const titleY = layout === "painting" ? page.height * 0.68 : layout === "band" ? page.height * 0.44 : page.height * 0.58;
  page.text({ t: "text", x: page.width / 2, y: titleY - page.mm(10), text: "好纸", size: page.mm(4), color: layout === "band" ? theme.paper : theme.muted, font: "serif", align: "center", tracking: page.mm(1.2) });
  page.text({ t: "text", x: page.width / 2, y: titleY, text: title, size: page.mm(layout === "minimal" ? 12 : 10), color: layout === "band" ? theme.paper : theme.ink, font: "serif", weight: 700, align: "center", slot: "coverTitle" });
  if (layout === "band") {
    page.text({ t: "text", x: page.width / 2, y: page.height * 0.42 + page.mm(15), text: options.bandText || options.subtitle || "好纸 · 可书写的一年", size: page.mm(4.2), color: theme.paper, font: "sans", align: "center", slot: "coverBand" });
    page.text({ t: "text", x: page.width / 2, y: page.height * 0.42 + page.mm(36), text: options.owner || "作者", size: page.mm(4), color: theme.ink, font: "serif", align: "center", slot: "coverAuthor" });
  } else {
    page.text({ t: "text", x: page.width / 2, y: titleY + page.mm(14), text: options.subtitle || (options.dated ? `${options.year}` : "自填年月"), size: page.mm(4.4), color: theme.ink, font: "sans", align: "center", slot: "coverSubtitle" });
    page.text({ t: "text", x: page.width / 2, y: titleY + page.mm(24), text: options.owner || "作者", size: page.mm(4), color: theme.ink, font: "serif", align: "center", slot: "coverAuthor" });
  }
  page.link({ x: page.mm(16), y: page.mm(20), w: page.width - page.mm(32), h: page.height - page.mm(40), targetPage: 2 });
  push(state, finishPage("cover", "封面", page, theme.paper));
}

function drawGuide(state: BuildState, _index: number, toc: number) {
  const { page } = chrome(state, "使用说明", "toc");
  const lines = [
    "点封面或右侧标签，可以跳到对应分区。",
    "点月历上的日期，进入当天。",
    "书写前请先选中笔；要跳转时，先离开书写笔再点。",
    "GoodNotes 在 iPad 上可直接点链接。若点按变成笔画，切到只读模式。",
    "文石请用 NeoReader 打开整本，或在固件 4.0 以后从本地文件导入笔记。",
    "贴纸页上的图案可以套索复制到内页。",
  ];
  lines.forEach((line, i) => {
    page.text({
      t: "text",
      x: page.mm(14),
      y: page.mm(28) + i * page.mm(12),
      text: line,
      size: page.mm(3.5),
      color: state.theme.ink,
      font: "sans",
    });
  });
  page.link({ x: page.mm(14), y: page.height - page.mm(22), w: page.mm(28), h: page.mm(10), targetPage: toc });
  page.text({
    t: "text",
    x: page.mm(14),
    y: page.height - page.mm(19),
    text: "去目录",
    size: page.mm(3.4),
    color: state.theme.accent,
    font: "sans",
    weight: 600,
  });
  push(state, finishPage("guide", "使用说明", page, state.theme.paper));
}

function drawToc(state: BuildState, _index: number, _plan: string[], tocPages: number, tocCount: number) {
  const rows = tocRows(state).slice(0, tocCount);
  const perPage = Math.ceil(tocCount / tocPages);
  for (let pageNo = 0; pageNo < tocPages; pageNo += 1) {
    const slice = rows.slice(pageNo * perPage, pageNo * perPage + perPage);
    const { page, contentRight } = chrome(state, pageNo === 0 ? "目录" : "目录 · 续", "toc");
    const start = pageNo * perPage + 1;
    const end = pageNo * perPage + slice.length;
    page.text({ t: "text", x: contentRight, y: page.mm(9), text: `${String(start).padStart(2, "0")}–${String(end).padStart(2, "0")}`, size: page.mm(3.2), color: state.theme.muted, font: "sans", align: "right" });
    slice.forEach((row, i) => {
      const col = i % 2;
      const rowIndex = Math.floor(i / 2);
      const colW = (contentRight - page.mm(16)) / 2;
      const x = page.mm(14) + col * colW;
      const y = page.mm(24) + rowIndex * page.mm(tocCount > 20 ? 9 : 11);
      page.rect({ t: "rect", x, y: y - page.mm(1), w: colW - page.mm(4), h: page.mm(8), fill: state.theme.accentSoft, r: page.mm(1) });
      page.text({ t: "text", x: x + page.mm(2), y, text: `${String(pageNo * perPage + i + 1).padStart(2, "0")}  ${row.label}`, size: page.mm(3.3), color: state.theme.ink, font: "serif" });
      page.link({ x, y: y - page.mm(1), w: colW - page.mm(4), h: page.mm(8), targetPage: row.page });
    });
    push(state, finishPage(`toc-${pageNo}`, "目录", page, state.theme.paper));
  }
}

function tocRows(state: BuildState) {
  const rows = [
    { label: "使用说明", page: 1 },
    { label: "月历章节", page: state.sections.find((s) => s.id === "month")?.page ?? 0 },
    ...Array.from({ length: 12 }, (_, i) => ({ label: `${i + 1} 月`, page: state.monthPage.get(i + 1) ?? 0 })),
    { label: "周计划", page: state.weekPage.get(0) ?? 0 },
    ...Array.from(state.weekPage.entries()).slice(0, 8).map(([week, page]) => ({ label: `第 ${week + 1} 周`, page })),
    { label: "贴纸页", page: state.sections.find((s) => s.id === "sticker")?.page ?? 0 },
    { label: "笔记纸", page: state.sections.find((s) => s.id === "note")?.page ?? 0 },
  ];
  while (rows.length < 30) rows.push({ label: `空白条目 ${rows.length + 1}`, page: 1 });
  return rows;
}

function drawChapter(state: BuildState, no: string, title: string, blurb: string, target: number, active: string) {
  const { page } = chrome(state, `Chapter ${no}`, active);
  page.text({ t: "text", x: page.mm(16), y: page.height * 0.28, text: `CHAPTER ${no}`, size: page.mm(4), color: state.theme.accent, font: "sans", tracking: page.mm(0.8), slot: `chapter-${no}` });
  page.text({ t: "text", x: page.mm(16), y: page.height * 0.34, text: title, size: page.mm(12), color: state.theme.ink, font: "serif", weight: 700, slot: `chapter-title-${no}` });
  page.line({ t: "line", x1: page.mm(16), y1: page.height * 0.46, x2: page.width * 0.62, y2: page.height * 0.46, color: state.theme.line, sw: 1.2 });
  page.text({ t: "text", x: page.mm(16), y: page.height * 0.49, text: blurb, size: page.mm(3.6), color: state.theme.muted, font: "sans" });
  const image = state.options.coverImage || "/covers/great-wave.jpg";
  page.image({ t: "image", src: image, x: page.mm(16), y: page.height * 0.56, w: page.width * 0.62, h: page.height * 0.28, rotation: 0 });
  page.link({ x: page.mm(16), y: page.height * 0.56, w: page.width * 0.62, h: page.height * 0.28, targetPage: target });
  push(state, finishPage(`chapter-${no}`, title, page, state.theme.paper));
}

function stampNotebookPage(page: PageModel, pageIndex: number, options: NotebookOptions, theme: Theme): PageModel {
  const ops = [...page.ops];
  if (options.showHeader && pageIndex > 0) {
    ops.push({ t: "text", x: page.width * 0.08, y: page.height * 0.012, text: "Chapter", size: page.width * 0.011, color: theme.muted, font: "sans" });
    ops.push({ t: "text", x: page.width * 0.62, y: page.height * 0.012, text: options.dated ? String(options.year) : "Date", size: page.width * 0.011, color: theme.muted, font: "sans" });
  }
  const scope = options.logoScope ?? "inner";
  if (options.logoSrc && (scope === "all" || pageIndex > 0)) {
    const size = page.width * (options.logoSize ?? 0.08);
    const pos = options.logoPos ?? "br";
    const x = pos.endsWith("l") ? page.width * 0.06 : pos.endsWith("r") ? page.width - size - page.width * 0.08 : (page.width - size) / 2;
    const y = pos.startsWith("t") ? page.height * 0.05 : pos.startsWith("b") ? page.height - size - page.height * 0.05 : (page.height - size) / 2;
    ops.push({ t: "image", src: options.logoSrc, x, y, w: size, h: size, rotation: 0, opacity: options.logoOpacity ?? 0.9 });
  }
  return { ...page, ops };
}

function drawYear(state: BuildState, _index: number) {
  const { page, contentRight } = chrome(state, `${state.options.year} 年度一览`, "month");
  const left = page.mm(12);
  const top = page.mm(22);
  const gridW = contentRight - left;
  const cellW = gridW / 3;
  const cellH = (page.height - top - page.mm(12)) / 4;
  for (let month = 1; month <= 12; month += 1) {
    const col = (month - 1) % 3;
    const row = Math.floor((month - 1) / 3);
    const x = left + col * cellW;
    const y = top + row * cellH;
    page.rect({ t: "rect", x, y, w: cellW - page.mm(3), h: cellH - page.mm(3), stroke: state.theme.line, sw: 1, r: page.mm(1) });
    page.text({ t: "text", x: x + page.mm(2), y: y + page.mm(2), text: `${month} 月`, size: page.mm(3.4), color: state.theme.accent, font: "serif", weight: 500 });
    page.link({ x, y, w: cellW - page.mm(3), h: cellH - page.mm(3), targetPage: state.monthPage.get(month) ?? 0 });
  }
  push(state, finishPage("year", "年度一览", page, state.theme.paper));
}

function drawMonth(state: BuildState, month: number, weeks: ReturnType<typeof weeksOfYear>) {
  const title = state.options.dated ? `${state.options.year} 年 ${month} 月` : `${month} 月`;
  const { page, contentRight } = chrome(state, title, "month");
  const labels = weekdayLabels(state.options.weekStartsOn);
  const left = page.mm(12);
  const top = page.mm(24);
  const gridW = contentRight - left;
  const cellW = gridW / 7;
  const cellH = Math.min(page.mm(18), (page.height - top - page.mm(52)) / 6);
  labels.forEach((label, i) => {
    page.rect({
      t: "rect",
      x: left + i * cellW,
      y: top,
      w: cellW - 2,
      h: page.mm(7),
      fill: state.theme.accentSoft,
    });
    page.text({
      t: "text",
      x: left + i * cellW + cellW / 2,
      y: top + page.mm(1.4),
      text: label,
      size: page.mm(3),
      color: state.theme.ink,
      font: "sans",
      weight: 600,
      align: "center",
    });
  });

  const year = state.options.year;
  const firstWeekday = state.options.dated ? weekdayOf(year, month, 1) : state.options.weekStartsOn;
  const lead = (firstWeekday - state.options.weekStartsOn + 7) % 7;
  const count = state.options.dated ? daysInMonth(year, month) : 31;
  for (let day = 1; day <= count; day += 1) {
    const slot = lead + day - 1;
    const col = slot % 7;
    const row = Math.floor(slot / 7);
    const x = left + col * cellW;
    const y = top + page.mm(9) + row * cellH;
    page.rect({ t: "rect", x, y, w: cellW - 2, h: cellH - 2, stroke: state.theme.line, sw: 1 });
    page.text({ t: "text", x: x + page.mm(1.4), y: y + page.mm(1), text: String(day), size: page.mm(3), color: state.theme.ink, font: "sans" });
    if (state.options.dated && state.options.includeDaily) {
      const target = state.dayPage.get(dayKey(year, month, day));
      if (target !== undefined) page.link({ x, y, w: cellW - 2, h: cellH - 2, targetPage: target });
    }
  }

  const noteTop = top + page.mm(9) + cellH * 6 + page.mm(4);
  page.text({ t: "text", x: left, y: noteTop, text: "本月记事", size: page.mm(3.3), color: state.theme.muted, font: "serif" });
  for (let i = 0; i < 4; i += 1) {
    const y = noteTop + page.mm(8) + i * page.mm(7);
    if (y < page.height - page.mm(10)) {
      page.line({ t: "line", x1: left, y1: y, x2: contentRight, y2: y, color: state.theme.line, sw: 1.1 });
    }
  }

  if (state.options.dated) {
    const week = weeks.find((item) => item.days.some((day) => day?.month === month && day.day === 1));
    if (week) {
      const target = state.weekPage.get(week.index);
      if (target !== undefined) {
        page.link({ x: left, y: page.mm(8), w: page.mm(36), h: page.mm(8), targetPage: target });
      }
    }
  }
  push(state, finishPage(`month-${month}`, title, page, state.theme.paper));
}

function drawWeek(state: BuildState, index: number, label: string, keys: (string | null)[]) {
  const { page, contentRight } = chrome(state, `周计划  ${label}`, "week");
  const left = page.mm(12);
  const top = page.mm(22);
  const rowH = (page.height - top - page.mm(12)) / 7;
  const labels = weekdayLabels(state.options.weekStartsOn);
  labels.forEach((weekday, i) => {
    const y = top + i * rowH;
    page.rect({ t: "rect", x: left, y, w: page.mm(12), h: rowH - page.mm(1.5), fill: i >= 5 ? state.theme.accentSoft : state.theme.tab });
    page.text({ t: "text", x: left + page.mm(6), y: y + page.mm(2), text: weekday, size: page.mm(3.2), color: state.theme.ink, font: "sans", weight: 600, align: "center" });
    const key = keys[i];
    const day = key ? key.slice(8) : "";
    page.text({ t: "text", x: left + page.mm(15), y: y + page.mm(1.6), text: day ? `${Number(day)}` : " ", size: page.mm(3.2), color: state.theme.muted, font: "sans" });
    page.line({ t: "line", x1: left + page.mm(24), y1: y + rowH * 0.55, x2: contentRight, y2: y + rowH * 0.55, color: state.theme.line, sw: 1.1 });
    if (key && state.dayPage.has(key)) {
      page.link({ x: left, y, w: contentRight - left, h: rowH - page.mm(1.5), targetPage: state.dayPage.get(key)! });
    }
  });
  const month = keys.map((key) => (key ? Number(key.slice(5, 7)) : 0)).find((value) => value > 0);
  if (month) {
    const target = state.monthPage.get(month);
    if (target !== undefined) page.link({ x: page.mm(12), y: page.mm(8), w: page.mm(40), h: page.mm(8), targetPage: target });
  }
  push(state, finishPage(`week-${index}`, `第 ${index + 1} 周`, page, state.theme.paper));
}

function drawDay(state: BuildState, year: number, month: number, day: number) {
  const key = dayKey(year, month, day);
  const { page, contentRight } = chrome(state, `${month} 月 ${day} 日`, "day");
  const left = page.mm(12);
  page.text({
    t: "text",
    x: left,
    y: page.mm(20),
    text: "日程",
    size: page.mm(3.3),
    color: state.theme.accent,
    font: "serif",
    weight: 500,
  });
  for (let i = 0; i < 8; i += 1) {
    const y = page.mm(28) + i * page.mm(8);
    page.text({ t: "text", x: left, y, text: `${String(8 + i).padStart(2, "0")}:00`, size: page.mm(2.8), color: state.theme.muted, font: "sans" });
    page.line({ t: "line", x1: left + page.mm(14), y1: y + page.mm(3.6), x2: contentRight, y2: y + page.mm(3.6), color: state.theme.line, sw: 1.1 });
  }
  const todoTop = page.mm(96);
  page.text({ t: "text", x: left, y: todoTop, text: "待办", size: page.mm(3.3), color: state.theme.accent, font: "serif", weight: 500 });
  for (let i = 0; i < 6; i += 1) {
    const y = todoTop + page.mm(8) + i * page.mm(8);
    page.rect({ t: "rect", x: left, y, w: page.mm(4), h: page.mm(4), stroke: state.theme.accent, sw: 1.2 });
    page.line({ t: "line", x1: left + page.mm(7), y1: y + page.mm(3.4), x2: contentRight, y2: y + page.mm(3.4), color: state.theme.line, sw: 1.1 });
  }
  const week = weeksOfYear(year, state.options.weekStartsOn).find((item) => item.days.some((entry) => entry?.key === key));
  if (week) {
    const target = state.weekPage.get(week.index);
    if (target !== undefined) page.link({ x: left, y: page.mm(8), w: page.mm(42), h: page.mm(8), targetPage: target });
  }
  const monthTarget = state.monthPage.get(month);
  if (monthTarget !== undefined) {
    page.link({ x: contentRight - page.mm(24), y: page.mm(8), w: page.mm(22), h: page.mm(8), targetPage: monthTarget });
  }
  push(state, finishPage(key, `${month}月${day}日`, page, state.theme.paper));
}

function drawUndatedDay(state: BuildState, day: number) {
  const { page, contentRight } = chrome(state, "日页", "day");
  page.text({ t: "text", x: page.mm(12), y: page.mm(20), text: "日期", size: page.mm(3.2), color: state.theme.muted, font: "sans" });
  page.line({ t: "line", x1: page.mm(24), y1: page.mm(24), x2: page.mm(70), y2: page.mm(24), color: state.theme.line, sw: 1.1 });
  for (let i = 0; i < 10; i += 1) {
    const y = page.mm(34) + i * page.mm(9);
    page.line({ t: "line", x1: page.mm(12), y1: y, x2: contentRight, y2: y, color: state.theme.line, sw: 1.1 });
  }
  push(state, finishPage(`uday-${day}`, "日页", page, state.theme.paper));
}

function drawExtra(state: BuildState, _index: number, title: string, kind: string) {
  const { page, contentRight } = chrome(state, title, "extra");
  const left = page.mm(12);
  if (kind === "todo" || kind === "meeting") {
    for (let i = 0; i < 10; i += 1) {
      const y = page.mm(26) + i * page.mm(10);
      page.rect({ t: "rect", x: left, y, w: page.mm(4.4), h: page.mm(4.4), stroke: state.theme.accent, sw: 1.2 });
      page.line({ t: "line", x1: left + page.mm(8), y1: y + page.mm(3.6), x2: contentRight, y2: y + page.mm(3.6), color: state.theme.line, sw: 1.1 });
    }
  } else if (kind === "cornell") {
    const top = page.mm(24);
    const bottom = page.height - page.mm(36);
    page.rect({ t: "rect", x: left, y: top, w: contentRight - left, h: page.height - top - page.mm(12), stroke: state.theme.accent, sw: 1.3 });
    page.line({ t: "line", x1: left + page.mm(28), y1: top, x2: left + page.mm(28), y2: bottom, color: state.theme.accent, sw: 1.2 });
    page.line({ t: "line", x1: left, y1: bottom, x2: contentRight, y2: bottom, color: state.theme.accent, sw: 1.2 });
  } else if (kind === "mistake") {
    ["题目", "错因", "订正"].forEach((label, i) => {
      const y = page.mm(24) + i * page.mm(42);
      page.rect({ t: "rect", x: left, y, w: contentRight - left, h: page.mm(38), stroke: state.theme.line, sw: 1.1, r: page.mm(1) });
      page.text({ t: "text", x: left + page.mm(2), y: y + page.mm(2), text: label, size: page.mm(3.2), color: state.theme.accent, font: "sans", weight: 600 });
    });
  } else {
    for (let y = page.mm(26); y < page.height - page.mm(14); y += page.mm(8)) {
      page.line({ t: "line", x1: left, y1: y, x2: contentRight, y2: y, color: state.theme.line, sw: 1.1 });
    }
  }
  push(state, finishPage(`extra-${title}`, title, page, state.theme.paper));
}

function drawStickerPage(state: BuildState, _index: number, title: string, stickers: StickerPlacement[]) {
  const { page } = chrome(state, title, "sticker");
  page.text({
    t: "text",
    x: page.mm(12),
    y: page.mm(20),
    text: "用套索选中贴纸，复制到内页。",
    size: page.mm(3.2),
    color: state.theme.muted,
    font: "sans",
  });
  const placed = stickers.length ? stickers : defaultStickers(page.width, page.height);
  placed
    .slice()
    .sort((a, b) => a.z - b.z)
    .forEach((sticker) => {
      page.image({
        t: "image",
        src: sticker.src,
        x: sticker.x,
        y: sticker.y,
        w: sticker.w,
        h: sticker.h,
        rotation: sticker.rotation,
      });
    });
  push(state, finishPage(`sticker-${title}`, title, page, state.theme.paper));
}

function defaultStickers(width: number, height: number): StickerPlacement[] {
  const ids = ["tape-cream", "tape-rose", "label-todo", "star", "frame", "leaf"];
  return ids.map((id, i) => ({
    id: `default-${id}`,
    assetId: id,
    src: `/stickers/${id}.svg`,
    x: width * 0.12 + (i % 3) * width * 0.24,
    y: height * 0.28 + Math.floor(i / 3) * height * 0.22,
    w: width * 0.18,
    h: width * 0.12,
    rotation: i % 2 === 0 ? -6 : 5,
    z: i,
  }));
}

function drawNote(state: BuildState, _index: number, title: string, kind: "lined" | "grid" | "dot") {
  const { page, contentRight } = chrome(state, title, "note");
  const left = page.mm(12);
  const top = page.mm(22);
  if (kind === "lined") {
    for (let y = top; y < page.height - page.mm(12); y += page.mm(8)) {
      page.line({ t: "line", x1: left, y1: y, x2: contentRight, y2: y, color: state.theme.line, sw: 1.1 });
    }
  } else if (kind === "grid") {
    const gap = page.mm(6);
    for (let x = left; x <= contentRight; x += gap) {
      page.line({ t: "line", x1: x, y1: top, x2: x, y2: page.height - page.mm(12), color: state.theme.line, sw: 1 });
    }
    for (let y = top; y <= page.height - page.mm(12); y += gap) {
      page.line({ t: "line", x1: left, y1: y, x2: contentRight, y2: y, color: state.theme.line, sw: 1 });
    }
  } else {
    const gap = page.mm(5.5);
    for (let y = top; y < page.height - page.mm(12); y += gap) {
      for (let x = left; x < contentRight; x += gap) {
        page.circle({ t: "circle", x, y, r: 1.3, fill: state.theme.muted });
      }
    }
  }
  push(state, finishPage(`note-${kind}`, title, page, state.theme.paper));
}

import { createPage, finishPage } from "./page";
import type { PageModel, PageSpec, Theme } from "./types";

export interface CoverBuildOptions {
  title: string;
  subtitle: string;
  owner: string;
  bandText: string;
  spineColor: string;
  coverLayout: "illustration" | "painting";
  coverImage: string;
  coverImageBottom: string;
  contents?: { label: string; targetPage: number }[];
}

export function buildCoverPage(spec: PageSpec, theme: Theme, options: CoverBuildOptions): PageModel {
  const page = createPage(spec, theme);
  const title = options.title || "NOTEBOOK";
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: theme.paper });

  if (options.coverLayout === "painting") {
    page.rect({ t: "rect", x: 0, y: 0, w: page.mm(10), h: page.height, fill: options.spineColor || "#6E8B74" });
    page.image({ t: "image", src: options.coverImage || "/covers/bridge.jpg", x: page.mm(10), y: 0, w: page.width - page.mm(10), h: page.height * 0.52, rotation: 0 });
    page.text({ t: "text", x: page.width / 2, y: page.height * 0.56, text: title, size: page.mm(11), color: "#8A9A72", font: "kuaile", align: "center" });
    page.text({ t: "text", x: page.width / 2, y: page.height * 0.62, text: options.subtitle || "the power of dream", size: page.mm(4.4), color: "#C4B39A", font: "wenkai", align: "center" });
  } else {
    page.image({ t: "image", src: options.coverImage || "/covers/bridge.jpg", x: page.width * 0.16, y: page.height * 0.08, w: page.width * 0.68, h: page.height * 0.32, rotation: 0 });
    page.rect({ t: "rect", x: 0, y: page.height * 0.44, w: page.width, h: page.mm(22), fill: theme.accent });
    page.text({ t: "text", x: page.width / 2, y: page.height * 0.44 + page.mm(6), text: options.bandText || title, size: page.mm(5.4), color: theme.paper, font: "serif", weight: 700, align: "center" });
    page.text({ t: "text", x: page.width / 2, y: page.height * 0.54, text: options.subtitle || "好纸 · 可书写的一年", size: page.mm(4), color: theme.muted, font: "wenkai", align: "center" });
    page.text({ t: "text", x: page.width / 2, y: page.height * 0.59, text: options.owner || "", size: page.mm(3.4), color: theme.ink, font: "serif", align: "center" });
  }

  const contents = options.contents ?? [];
  if (contents.length) {
    const top = page.height * 0.68;
    page.text({ t: "text", x: page.mm(18), y: top, text: "目录", size: page.mm(4.6), color: "#5C5148", font: "serif" });
    contents.forEach((item, index) => {
      const y = top + page.mm(8) + index * page.mm(8);
      const pageNo = item.label.match(/(\d+)\s*$/)?.[1] ?? "";
      const label = item.label.replace(/\s+\d+\s*$/, "");
      page.text({ t: "text", x: page.mm(18), y, text: label, size: page.mm(3.8), color: "#5C5148", font: "wenkai" });
      if (pageNo) page.text({ t: "text", x: page.width - page.mm(18), y, text: pageNo, size: page.mm(3.8), color: "#5C5148", font: "sans", align: "right" });
      page.line({ t: "line", x1: page.mm(18), y1: y + page.mm(5.2), x2: page.width - page.mm(18), y2: y + page.mm(5.2), color: "#D9CBB8", sw: 1 });
      page.link({ x: page.mm(14), y: y - page.mm(1), w: page.width - page.mm(28), h: page.mm(7.2), targetPage: item.targetPage });
    });
  }

  return finishPage("cover", "封面", page, theme.paper);
}

export function buildBackPage(spec: PageSpec, theme: Theme, options: { title: string; seriesName: string; coverImageBottom: string }): PageModel {
  const page = createPage(spec, theme);
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: theme.paper });
  page.image({ t: "image", src: options.coverImageBottom || "/covers/lilies.jpg", x: 0, y: page.height * 0.62, w: page.width, h: page.height * 0.38, rotation: 0 });
  page.text({ t: "text", x: page.width / 2, y: page.height * 0.28, text: options.seriesName || "好纸", size: page.mm(5), color: "#C4B39A", font: "wenkai", align: "center" });
  page.text({ t: "text", x: page.width / 2, y: page.height * 0.36, text: options.title || "NOTEBOOK", size: page.mm(10), color: "#8A9A72", font: "kuaile", align: "center" });
  page.text({ t: "text", x: page.width / 2, y: page.height * 0.46, text: "完", size: page.mm(6), color: "#8A6A52", font: "serif", align: "center" });
  return finishPage("back", "结尾页", page, theme.paper);
}

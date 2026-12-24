import type { DrawOp, LinkArea, PageBuilder, PageModel, PageSpec, PageStyle, Theme } from "./types";

export const DEFAULT_STYLE: PageStyle = {
  titles: {},
  hidden: [],
  titleFont: "serif",
  bodyFont: "sans",
  titleScale: 1,
  bodyScale: 1,
  titleColor: "",
  bodyColor: "",
  borderOn: false,
  borderColor: "",
  borderWidth: 1.2,
  borderRadius: 0,
  cueRatio: 0.28,
  summaryRatio: 0.16,
  ruleColor: "",
};

export function createPage(spec: PageSpec, theme: Theme, style: PageStyle = DEFAULT_STYLE): PageBuilder {
  const ops: DrawOp[] = [];
  const links: LinkArea[] = [];
  const mm = (value: number) => (value / 25.4) * spec.dpi;
  return {
    spec,
    theme,
    style,
    width: spec.widthPx,
    height: spec.heightPx,
    ops,
    links,
    mm,
    rect: (op) => ops.push(op),
    line: (op) => ops.push(op),
    circle: (op) => ops.push(op),
    text: (op) => ops.push(op),
    image: (op) => ops.push(op),
    link: (area) => links.push(area),
  };
}

export function finishPage(id: string, title: string, page: PageBuilder, background: string): PageModel {
  return {
    id,
    title,
    width: page.width,
    height: page.height,
    background,
    ops: page.ops,
    links: page.links,
  };
}

export function contentBox(page: PageBuilder, gutterRight = 0) {
  const margin = page.mm(11);
  return {
    x: margin,
    y: margin,
    w: page.width - margin * 2 - gutterRight,
    h: page.height - margin * 2,
    margin,
  };
}

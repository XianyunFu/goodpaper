import type { DrawOp, LinkArea, PageBuilder, PageModel, PageSpec, Theme } from "./types";

export function createPage(spec: PageSpec, theme: Theme): PageBuilder {
  const ops: DrawOp[] = [];
  const links: LinkArea[] = [];
  const mm = (value: number) => (value / 25.4) * spec.dpi;
  return {
    spec,
    theme,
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

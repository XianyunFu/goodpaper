import type { DrawOp, PageBuilder } from "./types";

export type ShapeKind = "circle" | "ellipse" | "rect" | "round" | "triangle" | "star" | "arrow" | "hline" | "divider";

export interface ShapePlacement {
  id: string;
  kind: ShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  z: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;
}

export const SHAPE_LIBRARY: { kind: ShapeKind; name: string }[] = [
  { kind: "circle", name: "圆" },
  { kind: "ellipse", name: "椭圆" },
  { kind: "rect", name: "方框" },
  { kind: "round", name: "圆角框" },
  { kind: "triangle", name: "三角" },
  { kind: "star", name: "星形" },
  { kind: "arrow", name: "箭头" },
  { kind: "hline", name: "横线" },
  { kind: "divider", name: "分隔线" },
];

export function drawShape(page: PageBuilder, shape: ShapePlacement) {
  const cx = shape.x + shape.w / 2;
  const cy = shape.y + shape.h / 2;
  const rot = (shape.rotation * Math.PI) / 180;
  const map = (x: number, y: number) => {
    const dx = x - cx;
    const dy = y - cy;
    return { x: cx + dx * Math.cos(rot) - dy * Math.sin(rot), y: cy + dx * Math.sin(rot) + dy * Math.cos(rot) };
  };
  const opacity = shape.opacity;
  if (shape.kind === "circle" || shape.kind === "ellipse") {
    if (shape.kind === "circle" && Math.abs(shape.rotation) < 0.1) {
      page.circle({ t: "circle", x: cx, y: cy, r: Math.min(shape.w, shape.h) / 2, fill: shape.fill, stroke: shape.stroke, sw: shape.strokeWidth, opacity });
      return;
    }
    const points = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      return map(cx + Math.cos(a) * shape.w / 2, cy + Math.sin(a) * shape.h / 2);
    });
    page.ops.push({ t: "poly", points, fill: shape.fill, stroke: shape.stroke, sw: shape.strokeWidth, opacity });
    return;
  }
  if (shape.kind === "hline" || shape.kind === "divider") {
    const a = map(shape.x, cy);
    const b = map(shape.x + shape.w, cy);
    page.line({ t: "line", x1: a.x, y1: a.y, x2: b.x, y2: b.y, color: shape.stroke, sw: shape.strokeWidth, opacity });
    return;
  }
  const raw = shapePoints(shape);
  page.ops.push({ t: "poly", points: raw.map((point) => map(point.x, point.y)), fill: shape.kind === "arrow" ? shape.fill : shape.fill, stroke: shape.stroke, sw: shape.strokeWidth, opacity });
}

function shapePoints(shape: ShapePlacement) {
  const { x, y, w, h } = shape;
  if (shape.kind === "triangle") return [{ x: x + w / 2, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  if (shape.kind === "star") {
    return Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 0.5 : 0.22;
      return { x: x + w / 2 + Math.cos(a) * w * r, y: y + h / 2 + Math.sin(a) * h * r };
    });
  }
  if (shape.kind === "arrow") {
    return [
      { x, y: y + h * 0.35 },
      { x: x + w * 0.62, y: y + h * 0.35 },
      { x: x + w * 0.62, y },
      { x: x + w, y: y + h / 2 },
      { x: x + w * 0.62, y: y + h },
      { x: x + w * 0.62, y: y + h * 0.65 },
      { x, y: y + h * 0.65 },
    ];
  }
  const r = shape.kind === "round" ? Math.min(w, h) * 0.18 : 0;
  if (!r) return [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
  return [
    { x: x + r, y }, { x: x + w - r, y }, { x: x + w, y: y + r }, { x: x + w, y: y + h - r },
    { x: x + w - r, y: y + h }, { x: x + r, y: y + h }, { x, y: y + h - r }, { x, y: y + r },
  ];
}

export type { DrawOp };

import type { PageBuilder } from "./types";

export interface TextBox {
  id: string;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  z: number;
  font: string;
  size: number;
  color: string;
  weight: 400 | 500 | 600 | 700;
  align: "left" | "center" | "right";
  lineHeight: number;
  opacity: number;
}

export function drawTextBox(page: PageBuilder, box: TextBox) {
  const lines = wrapText(box.text, box.w, box.size);
  const step = box.size * box.lineHeight;
  lines.forEach((line, index) => {
    const y = box.y + index * step;
    if (y > box.y + box.h) return;
    const x = box.align === "center" ? box.x + box.w / 2 : box.align === "right" ? box.x + box.w : box.x;
    page.text({
      t: "text",
      x,
      y,
      text: line,
      size: box.size,
      color: box.color,
      font: box.font,
      weight: box.weight,
      align: box.align,
      opacity: box.opacity,
      rotation: box.rotation,
      boxId: box.id,
    });
  });
}

function wrapText(text: string, width: number, size: number) {
  const max = Math.max(1, Math.floor(width / (size * 0.92)));
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const chars = [...paragraph];
    if (!chars.length) lines.push("");
    for (let i = 0; i < chars.length; i += max) lines.push(chars.slice(i, i + max).join(""));
  }
  return lines;
}

import { paintTexture } from "./texture";
import type { DrawOp, PageModel } from "./types";

export type CanvasFontSet = Record<string, string>;

const DEFAULT_FONTS: CanvasFontSet = {
  sans: '"Noto Sans SC", sans-serif',
  serif: '"Noto Serif SC", serif',
  wenkai: '"LXGW WenKai", serif',
  kuaile: '"ZCOOL KuaiLe", sans-serif',
};

export async function paintPage(
  ctx: CanvasRenderingContext2D,
  page: PageModel,
  fonts: CanvasFontSet = DEFAULT_FONTS,
  loadImage?: (src: string) => Promise<CanvasImageSource>,
) {
  ctx.save();
  ctx.fillStyle = page.background;
  ctx.fillRect(0, 0, page.width, page.height);
  for (const op of page.ops) {
    await paintOp(ctx, op, fonts, loadImage, page.width, page.height);
  }
  ctx.restore();
}

async function paintOp(
  ctx: CanvasRenderingContext2D,
  op: DrawOp,
  fonts: CanvasFontSet,
  loadImage?: (src: string) => Promise<CanvasImageSource>,
  width = 0,
  height = 0,
) {
  if (op.t === "texture") {
    ctx.save();
    if (op.w != null && op.h != null) {
      ctx.beginPath();
      ctx.rect(op.x ?? 0, op.y ?? 0, op.w, op.h);
      ctx.clip();
    }
    if (op.opacity != null) ctx.globalAlpha = op.opacity;
    if (op.w != null && op.h != null) {
      ctx.translate(op.x ?? 0, op.y ?? 0);
      paintTexture(ctx, op.w, op.h, op.kind, op.intensity, op.seed, op.patternOnly);
    } else {
      paintTexture(ctx, width, height, op.kind, op.intensity, op.seed, op.patternOnly);
    }
    ctx.restore();
    return;
  }
  ctx.save();
  if ("opacity" in op && op.opacity != null) ctx.globalAlpha = op.opacity;
  if (op.t === "rect") {
    roundRect(ctx, op.x, op.y, op.w, op.h, op.r ?? 0);
    if (op.fill) {
      ctx.fillStyle = op.fill;
      ctx.fill();
    }
    if (op.stroke) {
      ctx.strokeStyle = op.stroke;
      ctx.lineWidth = op.sw ?? 1;
      if (op.dash) ctx.setLineDash(op.dash);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (op.t === "line") {
    ctx.beginPath();
    ctx.strokeStyle = op.color;
    ctx.lineWidth = op.sw;
    ctx.lineCap = op.dash ? "round" : "butt";
    if (op.dash) ctx.setLineDash(op.dash);
    ctx.moveTo(op.x1, op.y1);
    ctx.lineTo(op.x2, op.y2);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (op.t === "circle") {
    ctx.beginPath();
    ctx.arc(op.x, op.y, op.r, 0, Math.PI * 2);
    if (op.fill) {
      ctx.fillStyle = op.fill;
      ctx.fill();
    }
    if (op.stroke) {
      ctx.strokeStyle = op.stroke;
      ctx.lineWidth = op.sw ?? 1;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (op.t === "text") {
    const family = fonts[op.font] ?? (op.font === "serif" ? fonts.serif : fonts.sans) ?? DEFAULT_FONTS.sans;
    const weight = op.weight ?? (op.font === "serif" ? 500 : 400);
    ctx.font = `${weight} ${op.size}px ${family}`;
    ctx.fillStyle = op.color;
    ctx.textBaseline = "top";
    ctx.textAlign = op.align ?? "left";
    if (op.rotation) {
      ctx.translate(op.x, op.y);
      ctx.rotate((op.rotation * Math.PI) / 180);
      ctx.translate(-op.x, -op.y);
    }
    if (op.tracking) {
      drawTracked(ctx, op.text, op.x, op.y, op.tracking, op.align ?? "left");
    } else {
      ctx.fillText(op.text, op.x, op.y);
    }
    ctx.textAlign = "left";
    ctx.restore();
    return;
  }
  if (op.t === "poly") {
    ctx.beginPath();
    op.points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    if (op.fill) {
      ctx.fillStyle = op.fill;
      ctx.fill();
    }
    if (op.stroke) {
      ctx.strokeStyle = op.stroke;
      ctx.lineWidth = op.sw ?? 1;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (op.t === "image" && loadImage) {
    const image = await loadImage(op.src);
    ctx.save();
    if (op.clip) {
      ctx.beginPath();
      ctx.rect(op.x, op.y, op.w, op.h);
      ctx.clip();
    }
    if (op.opacity != null) ctx.globalAlpha = op.opacity;
    const source = image as CanvasImageSource & { width: number; height: number };
    const fit = op.fit ?? "stretch";
    if (fit === "tile") {
      const tileW = Math.max(8, source.width || op.w);
      const tileH = Math.max(8, source.height || op.h);
      for (let y = op.y; y < op.y + op.h; y += tileH) {
        for (let x = op.x; x < op.x + op.w; x += tileW) ctx.drawImage(image, x, y, tileW, tileH);
      }
    } else if (fit === "cover" || fit === "center") {
      const iw = source.width || op.w;
      const ih = source.height || op.h;
      const scale = fit === "cover" ? Math.max(op.w / iw, op.h / ih) : Math.min(1, op.w / iw, op.h / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(image, op.x + (op.w - dw) / 2, op.y + (op.h - dh) / 2, dw, dh);
    } else {
      ctx.translate(op.x + op.w / 2, op.y + op.h / 2);
      ctx.rotate((op.rotation * Math.PI) / 180);
      ctx.drawImage(image, -op.w / 2, -op.h / 2, op.w, op.h);
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
  align: "left" | "center" | "right",
) {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((sum, w) => sum + w, 0) + tracking * Math.max(0, chars.length - 1);
  let cursor = x;
  if (align === "center") cursor = x - total / 2;
  if (align === "right") cursor = x - total;
  ctx.textAlign = "left";
  chars.forEach((ch, i) => {
    ctx.fillText(ch, cursor, y);
    cursor += widths[i] + tracking;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export async function pageToPngBlob(
  page: PageModel,
  loadImage?: (src: string) => Promise<CanvasImageSource>,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = page.width;
  canvas.height = page.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建画布");
  await paintPage(ctx, page, DEFAULT_FONTS, loadImage);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("PNG 导出失败");
  return blob;
}

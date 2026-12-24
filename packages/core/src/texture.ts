import type { FillTextureId, PaperStockId, Theme } from "./types";

export interface PaperStock {
  id: PaperStockId;
  name: string;
  color: string;
  dark: boolean;
}

export const PAPER_STOCKS: PaperStock[] = [
  { id: "white", name: "纯白", color: "#FFFdfb", dark: false },
  { id: "ivory", name: "米白", color: "#F7F1E4", dark: false },
  { id: "cream", name: "奶油", color: "#FBF7F1", dark: false },
  { id: "kraft", name: "牛皮纸", color: "#CDB892", dark: false },
  { id: "watercolor", name: "水彩纸纹", color: "#F4F0E6", dark: false },
  { id: "laid", name: "横纹纸", color: "#F6F1E7", dark: false },
  { id: "recycled", name: "再生纸", color: "#E7E1D4", dark: false },
  { id: "dark", name: "深色纸", color: "#1C1916", dark: true },
];

export function getStock(id: string | undefined): PaperStock {
  return PAPER_STOCKS.find((item) => item.id === id) ?? PAPER_STOCKS[2];
}

export function themeForStock(theme: Theme, stockId: PaperStockId | undefined): Theme {
  const stock = getStock(stockId);
  if (stock.dark) {
    return {
      ...theme,
      paper: stock.color,
      ink: "#F4EFE6",
      muted: "#C9BBA8",
      line: "#D9CBB8",
      tab: "#2A2622",
      tabInk: "#F4EFE6",
    };
  }
  if (stock.id === "kraft") {
    return { ...theme, paper: stock.color, ink: "#3A2A1C", line: "#8C7354", muted: "#6E5840" };
  }
  if (stock.id === "cream") return theme;
  return { ...theme, paper: stock.color };
}

export function paintTexture(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  kind: FillTextureId,
  intensity: number,
  seed: number,
  patternOnly = false,
) {
  const stock = getStock(kind === "check" || kind === "dots" ? "cream" : kind);
  const amount = Math.max(0, Math.min(1, intensity));
  ctx.save();
  if (!patternOnly) {
    ctx.fillStyle = stock.color;
    ctx.fillRect(0, 0, width, height);
  }
  if (amount <= 0.01 || kind === "white") {
    ctx.restore();
    return;
  }
  if (kind === "check") {
    const step = 18;
    ctx.fillStyle = `rgba(120, 96, 70, ${0.16 * amount})`;
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        if (((x / step) + (y / step)) % 2 === 0) ctx.fillRect(x, y, step, step);
      }
    }
    ctx.restore();
    return;
  }
  if (kind === "dots") {
    ctx.fillStyle = `rgba(120, 96, 70, ${0.28 * amount})`;
    for (let y = 8; y < height; y += 16) {
      for (let x = 8; x < width; x += 16) {
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }
  const rand = mulberry(seed || 1);
  if (kind === "watercolor") {
    for (let i = 0; i < 18; i += 1) {
      const x = rand() * width;
      const y = rand() * height;
      const r = (0.08 + rand() * 0.16) * Math.min(width, height);
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      const tone = rand() > 0.5 ? "180, 150, 120" : "150, 168, 176";
      gradient.addColorStop(0, `rgba(${tone}, ${0.10 * amount})`);
      gradient.addColorStop(1, `rgba(${tone}, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (kind === "laid") {
    ctx.strokeStyle = `rgba(120, 96, 70, ${0.10 * amount})`;
    ctx.lineWidth = 1;
    for (let y = 0; y < height; y += 5) {
      ctx.beginPath();
      ctx.moveTo(0, y + rand() * 0.6);
      ctx.lineTo(width, y + rand() * 0.6);
      ctx.stroke();
    }
  }
  const step = kind === "recycled" ? 3 : 4;
  const speck = kind === "dark" ? "244, 239, 230" : kind === "kraft" ? "90, 64, 36" : "110, 92, 72";
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const n = rand();
      if (n > 0.62) continue;
      const alpha = (kind === "recycled" ? 0.16 : 0.08) * amount * (0.4 + n);
      ctx.fillStyle = `rgba(${speck}, ${alpha})`;
      ctx.fillRect(x, y, kind === "recycled" && n < 0.08 ? 2 : 1, 1);
    }
  }
  ctx.restore();
}

function mulberry(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

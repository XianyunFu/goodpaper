import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, clip, degrees, endPath, popGraphicsState, pushGraphicsState, rectangle, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { pxToPt } from "./devices";
import { paintTexture } from "./texture";
import type { DrawOp, FontPack, PageModel } from "./types";

export interface PdfExportOptions {
  pages: PageModel[];
  dpi: number;
  fonts: FontPack;
  title: string;
  rasterize: (src: string, width: number, height: number) => Promise<Uint8Array>;
  originalImage?: (src: string) => Promise<Uint8Array>;
}

export async function exportPdf(options: PdfExportOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(options.title);
  doc.setProducer("GoodPaper");
  doc.setCreator("GoodPaper");

  const embedded: Record<string, PDFFont> = {};
  for (const [key, bytes] of Object.entries(options.fonts)) {
    embedded[key] = await doc.embedFont(bytes, { subset: true });
  }

  const pdfPages: PDFPage[] = [];
  const textures = new Map<string, PDFImage>();
  const images = new Map<string, Awaited<ReturnType<PDFDocument["embedJpg"]>> | Awaited<ReturnType<PDFDocument["embedPng"]>>>();
  for (const page of options.pages) {
    const width = pxToPt(page.width, options.dpi);
    const height = pxToPt(page.height, options.dpi);
    const pdfPage = doc.addPage([width, height]);
    pdfPages.push(pdfPage);
    pdfPage.drawRectangle({
      x: 0,
      y: 0,
      width,
      height,
      color: hex(page.background),
    });
    for (const op of page.ops) {
      await drawOp(doc, pdfPage, op, options.dpi, page.height, embedded, options.rasterize, options.originalImage, textures, images);
    }
  }

  options.pages.forEach((page, pageIndex) => {
    const pdfPage = pdfPages[pageIndex];
    const pageHeight = pxToPt(page.height, options.dpi);
    for (const link of page.links) {
      const target = pdfPages[link.targetPage];
      if (!target) continue;
      const x = pxToPt(link.x, options.dpi);
      const y = pageHeight - pxToPt(link.y + link.h, options.dpi);
      const w = pxToPt(link.w, options.dpi);
      const h = pxToPt(link.h, options.dpi);
      const annot = doc.context.obj({
        Type: "Annot",
        Subtype: "Link",
        Rect: [x, y, x + w, y + h],
        Border: [0, 0, 0],
        Dest: [target.ref, "Fit"],
        A: {
          Type: "Action",
          S: "GoTo",
          D: [target.ref, "Fit"],
        },
      });
      const annotRef = doc.context.register(annot);
      pdfPage.node.addAnnot(annotRef);
    }
  });

  return doc.save();
}

async function drawOp(
  doc: PDFDocument,
  page: PDFPage,
  op: DrawOp,
  dpi: number,
  pageHeightPx: number,
  fonts: Record<string, PDFFont>,
  rasterize: PdfExportOptions["rasterize"],
  originalImage: PdfExportOptions["originalImage"],
  textures: Map<string, PDFImage>,
  images: Map<string, PDFImage>,
) {
  const X = (px: number) => pxToPt(px, dpi);
  const Y = (px: number) => pxToPt(pageHeightPx - px, dpi);

  if (op.t === "texture") {
    const region = op.w != null && op.h != null;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(2, Math.round(region ? op.w! : page.getWidth() / (72 / dpi) / 2));
    canvas.height = Math.max(2, Math.round(region ? op.h! : pageHeightPx / 2));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("无法绘制纸纹");
    paintTexture(ctx, canvas.width, canvas.height, op.kind, op.intensity, op.seed, op.patternOnly);
    const key = `${op.kind}:${op.intensity}:${op.seed}:${op.patternOnly ? 1 : 0}:${canvas.width}x${canvas.height}`;
    let image = textures.get(key);
    if (!image) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, region ? "image/png" : "image/jpeg", region ? undefined : 0.62));
      if (!blob) throw new Error("纸纹导出失败");
      image = region
        ? await doc.embedPng(new Uint8Array(await blob.arrayBuffer()))
        : await doc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      textures.set(key, image);
    }
    page.drawImage(image, {
      x: region ? X(op.x ?? 0) : 0,
      y: region ? Y((op.y ?? 0) + (op.h ?? 0)) : 0,
      width: region ? X(op.w!) : page.getWidth(),
      height: region ? X(op.h!) : page.getHeight(),
      opacity: op.opacity,
    });
    return;
  }
  if (op.t === "rect" && (op.r ?? 0) > 0) {
    const r = Math.min(op.r ?? 0, op.w / 2, op.h / 2);
    const path = roundedPath(0, 0, X(op.w), X(op.h), X(r));
    page.drawSvgPath(path, {
      x: X(op.x),
      y: Y(op.y),
      color: op.fill ? hex(op.fill) : undefined,
      borderColor: op.stroke ? hex(op.stroke) : undefined,
      borderWidth: op.stroke ? X(op.sw ?? 1) : undefined,
      borderDashArray: op.dash?.map((value) => X(value)),
      opacity: op.opacity,
      borderOpacity: op.opacity,
    });
    return;
  }
  if (op.t === "rect") {
    page.drawRectangle({
      x: X(op.x),
      y: Y(op.y + op.h),
      width: X(op.w),
      height: X(op.h),
      color: op.fill ? hex(op.fill) : undefined,
      borderColor: op.stroke ? hex(op.stroke) : undefined,
      borderWidth: op.stroke ? X(op.sw ?? 1) : undefined,
      borderDashArray: op.dash?.map((value) => X(value)),
      opacity: op.opacity,
      borderOpacity: op.opacity,
    });
    return;
  }
  if (op.t === "line") {
    page.drawLine({
      start: { x: X(op.x1), y: Y(op.y1) },
      end: { x: X(op.x2), y: Y(op.y2) },
      thickness: Math.max(0.4, X(op.sw)),
      color: hex(op.color),
      opacity: op.opacity,
      dashArray: op.dash?.map((value) => X(value)),
    });
    return;
  }
  if (op.t === "circle") {
    page.drawCircle({
      x: X(op.x),
      y: Y(op.y),
      size: X(op.r),
      color: op.fill ? hex(op.fill) : undefined,
      borderColor: op.stroke ? hex(op.stroke) : undefined,
      borderWidth: op.stroke ? X(op.sw ?? 1) : undefined,
      opacity: op.opacity,
      borderOpacity: op.opacity,
    });
    return;
  }
  if (op.t === "text") {
    const font = pickFont(op.font, op.weight, fonts);
    const size = X(op.size);
    const tracking = X(op.tracking ?? 0);
    const width = measure(font, op.text, size, tracking);
    let x = X(op.x);
    if (op.align === "center") x -= width / 2;
    if (op.align === "right") x -= width;
    const y = Y(op.y) - size;
    if (!tracking) {
      page.drawText(op.text, { x, y, size, font, color: hex(op.color), opacity: op.opacity, rotate: degrees(-(op.rotation ?? 0)) });
      return;
    }
    let cursor = x;
    for (const ch of op.text) {
      page.drawText(ch, { x: cursor, y, size, font, color: hex(op.color) });
      cursor += font.widthOfTextAtSize(ch, size) + tracking;
    }
    return;
  }
  if (op.t === "poly" && op.points.length > 1) {
    const path = op.points.map((point, index) => `${index === 0 ? "M" : "L"} ${X(point.x)} ${X(point.y)}`).join(" ") + " Z";
    page.drawSvgPath(path, {
      x: 0,
      y: page.getHeight(),
      color: op.fill ? hex(op.fill) : undefined,
      borderColor: op.stroke ? hex(op.stroke) : undefined,
      borderWidth: op.stroke ? X(op.sw ?? 1) : undefined,
      opacity: op.opacity,
      borderOpacity: op.opacity,
    });
    return;
  }
  if (op.t === "image") {
    const fit = op.fit ?? "stretch";
    const key = fit === "stretch" && !originalImage ? `${op.src}:${Math.round(op.w)}x${Math.round(op.h)}` : `orig:${op.src}`;
    let image = images.get(key);
    if (!image) {
      const bytes = originalImage
        ? await originalImage(op.src)
        : await rasterize(op.src, Math.max(2, Math.round(op.w)), Math.max(2, Math.round(op.h)));
      image = bytes[0] === 0xff && bytes[1] === 0xd8 ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);
      images.set(key, image);
    }
    if (op.clip || fit !== "stretch") {
      page.pushOperators(pushGraphicsState(), rectangle(X(op.x), Y(op.y + op.h), X(op.w), X(op.h)), clip(), endPath());
    }
    if (fit === "tile") {
      const tileW = X(image.width);
      const tileH = X(image.height);
      for (let y = op.y; y < op.y + op.h; y += image.height) {
        for (let x = op.x; x < op.x + op.w; x += image.width) {
          page.drawImage(image, { x: X(x), y: Y(y + image.height), width: tileW, height: tileH, opacity: op.opacity });
        }
      }
    } else if (fit === "cover" || fit === "center") {
      const scale = fit === "cover" ? Math.max(op.w / image.width, op.h / image.height) : Math.min(1, op.w / image.width, op.h / image.height);
      const dw = image.width * scale;
      const dh = image.height * scale;
      page.drawImage(image, {
        x: X(op.x + (op.w - dw) / 2),
        y: Y(op.y + (op.h - dh) / 2 + dh),
        width: X(dw),
        height: X(dh),
        opacity: op.opacity,
      });
    } else {
      page.drawImage(image, {
        x: X(op.x),
        y: Y(op.y + op.h),
        width: X(op.w),
        height: X(op.h),
        rotate: degrees(-op.rotation),
        opacity: op.opacity,
      });
    }
    if (op.clip || fit !== "stretch") page.pushOperators(popGraphicsState());
  }
}

function pickFont(role: string, weight: number | undefined, fonts: Record<string, PDFFont>) {
  const bold = (weight ?? 400) >= 600;
  if (bold && fonts[`${role}Bold`]) return fonts[`${role}Bold`];
  return fonts[role] ?? fonts.sans ?? Object.values(fonts)[0];
}

function measure(font: PDFFont, text: string, size: number, tracking: number) {
  if (!tracking) return font.widthOfTextAtSize(text, size);
  return [...text].reduce((sum, ch, i, arr) => sum + font.widthOfTextAtSize(ch, size) + (i < arr.length - 1 ? tracking : 0), 0);
}

function roundedPath(x: number, y: number, w: number, h: number, r: number) {
  return `M ${x + r} ${y} H ${x + w - r} Q ${x + w} ${y} ${x + w} ${y + r} V ${y + h - r} Q ${x + w} ${y + h} ${x + w - r} ${y + h} H ${x + r} Q ${x} ${y + h} ${x} ${y + h - r} V ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
}

function hex(color: string) {
  const raw = color.replace("#", "");
  const value = raw.length === 3 ? raw.split("").map((ch) => ch + ch).join("") : raw;
  const n = Number.parseInt(value, 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

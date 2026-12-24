import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { pxToPt } from "./devices";
import { paintTexture } from "./texture";
import type { DrawOp, FontPack, PageModel } from "./types";

export interface PdfExportOptions {
  pages: PageModel[];
  dpi: number;
  fonts: FontPack;
  title: string;
  rasterize: (src: string, width: number, height: number) => Promise<Uint8Array>;
}

export async function exportPdf(options: PdfExportOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(options.title);
  doc.setProducer("GoodPaper");
  doc.setCreator("GoodPaper");

  const sans = await doc.embedFont(options.fonts.sans, { subset: true });
  const sansBold = await doc.embedFont(options.fonts.sansBold, { subset: true });
  const serif = await doc.embedFont(options.fonts.serif, { subset: true });
  const serifBold = await doc.embedFont(options.fonts.serifBold, { subset: true });

  const pdfPages: PDFPage[] = [];
  const textures = new Map<string, Awaited<ReturnType<PDFDocument["embedPng"]>>>();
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
      await drawOp(doc, pdfPage, op, options.dpi, page.height, { sans, sansBold, serif, serifBold }, options.rasterize, textures);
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
  fonts: { sans: PDFFont; sansBold: PDFFont; serif: PDFFont; serifBold: PDFFont },
  rasterize: PdfExportOptions["rasterize"],
  textures: Map<string, Awaited<ReturnType<PDFDocument["embedPng"]>>>,
) {
  const X = (px: number) => pxToPt(px, dpi);
  const Y = (px: number) => pxToPt(pageHeightPx - px, dpi);

  if (op.t === "texture") {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(2, Math.round(page.getWidth() / (72 / dpi)));
    canvas.height = Math.max(2, Math.round(pageHeightPx));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("无法绘制纸纹");
    paintTexture(ctx, canvas.width, canvas.height, op.kind, op.intensity, op.seed);
    const key = `${op.kind}:${op.intensity}:${op.seed}:${canvas.width}x${canvas.height}`;
    let image = textures.get(key);
    if (!image) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("纸纹导出失败");
      image = await doc.embedPng(new Uint8Array(await blob.arrayBuffer()));
      textures.set(key, image);
    }
    page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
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
      page.drawText(op.text, { x, y, size, font, color: hex(op.color) });
      return;
    }
    let cursor = x;
    for (const ch of op.text) {
      page.drawText(ch, { x: cursor, y, size, font, color: hex(op.color) });
      cursor += font.widthOfTextAtSize(ch, size) + tracking;
    }
    return;
  }
  if (op.t === "image") {
    const png = await rasterize(op.src, Math.max(2, Math.round(op.w)), Math.max(2, Math.round(op.h)));
    const image = await doc.embedPng(png);
    page.drawImage(image, {
      x: X(op.x),
      y: Y(op.y + op.h),
      width: X(op.w),
      height: X(op.h),
      rotate: degrees(-op.rotation),
    });
  }
}

function pickFont(
  role: "sans" | "serif",
  weight: number | undefined,
  fonts: { sans: PDFFont; sansBold: PDFFont; serif: PDFFont; serifBold: PDFFont },
) {
  const bold = (weight ?? 400) >= 600;
  if (role === "serif") return bold ? fonts.serifBold : fonts.serif;
  return bold ? fonts.sansBold : fonts.sans;
}

function measure(font: PDFFont, text: string, size: number, tracking: number) {
  if (!tracking) return font.widthOfTextAtSize(text, size);
  return [...text].reduce((sum, ch, i, arr) => sum + font.widthOfTextAtSize(ch, size) + (i < arr.length - 1 ? tracking : 0), 0);
}

function hex(color: string) {
  const raw = color.replace("#", "");
  const value = raw.length === 3 ? raw.split("").map((ch) => ch + ch).join("") : raw;
  const n = Number.parseInt(value, 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

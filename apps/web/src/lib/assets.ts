const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached) return cached;
  const pending = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`素材加载失败：${src}`));
    image.src = src;
  });
  imageCache.set(src, pending);
  return pending;
}

export async function rasterize(src: string, width: number, height: number): Promise<Uint8Array> {
  const image = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法栅格化素材");
  ctx.drawImage(image, 0, 0, width, height);
  const photo = /\.jpe?g($|\?)/i.test(src) || src.startsWith("blob:");
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, photo ? "image/jpeg" : "image/png", photo ? 0.72 : undefined));
  if (!blob) throw new Error("素材导出失败");
  return new Uint8Array(await blob.arrayBuffer());
}

export const BUILTIN_FONTS = [
  { id: "sans", name: "思源黑体", license: "SIL OFL", url: "/fonts/NotoSansSC-Regular.ttf" },
  { id: "sansBold", name: "思源黑体粗", license: "SIL OFL", url: "/fonts/NotoSansSC-SemiBold.ttf" },
  { id: "serif", name: "思源宋体", license: "SIL OFL", url: "/fonts/NotoSerifSC-Medium.ttf" },
  { id: "serifBold", name: "思源宋体粗", license: "SIL OFL", url: "/fonts/NotoSerifSC-Bold.ttf" },
  { id: "wenkai", name: "霞鹜文楷", license: "SIL OFL", url: "/fonts/LXGWWenKai-Regular.ttf" },
  { id: "kuaile", name: "站酷快乐体", license: "SIL OFL", url: "/fonts/ZCOOLKuaiLe-Regular.ttf" },
] as const;

export async function loadFonts(extra: Record<string, ArrayBuffer> = {}) {
  const entries = await Promise.all(BUILTIN_FONTS.map(async (font) => {
    const response = await fetch(font.url);
    if (!response.ok) throw new Error("字体加载失败");
    return [font.id, await response.arrayBuffer()] as const;
  }));
  return { ...Object.fromEntries(entries), ...extra };
}

export async function registerFont(id: string, family: string, bytes: ArrayBuffer) {
  const face = new FontFace(family, bytes);
  await face.load();
  document.fonts.add(face);
  return id;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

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
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("素材导出失败");
  return new Uint8Array(await blob.arrayBuffer());
}

export async function loadFonts() {
  const names = [
    ["sans", "/fonts/NotoSansSC-Regular.ttf"],
    ["sansBold", "/fonts/NotoSansSC-SemiBold.ttf"],
    ["serif", "/fonts/NotoSerifSC-Medium.ttf"],
    ["serifBold", "/fonts/NotoSerifSC-Bold.ttf"],
  ] as const;
  const entries = await Promise.all(names.map(async ([key, url]) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error("字体加载失败");
    return [key, await response.arrayBuffer()] as const;
  }));
  return Object.fromEntries(entries) as {
    sans: ArrayBuffer;
    sansBold: ArrayBuffer;
    serif: ArrayBuffer;
    serifBold: ArrayBuffer;
  };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

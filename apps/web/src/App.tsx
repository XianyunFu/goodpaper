import { useEffect, useMemo, useRef, useState } from "react";
import {
  CATEGORIES,
  DEVICES,
  PAPER_STOCKS,
  PAPERS,
  THEMES,
  USE_SCENES,
  buildNotebook,
  createPage,
  drawPaper,
  recommendParams,
  themeForStock,
  exportFilename,
  exportPdf,
  finishPage,
  getPaper,
  getTheme,
  pageSpec,
  pageToPngBlob,
  paintPage,
  type CategoryId,
  type Orientation,
  type PaperStockId,
  DEFAULT_STYLE,
  type PageStyle,
  type ParamValue,
  type UseScene,
  PAPER_VARIANTS,
  SCENE_PRESETS,
  SHAPE_LIBRARY,
  drawShape,
  type ShapeKind,
  type ShapePlacement,
  type StickerPlacement,
  type Theme,
} from "@goodpaper/core";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { BUILTIN_FONTS, downloadBlob, loadFonts, loadImage, rasterize, registerFont } from "@/lib/assets";
import { Guide } from "@/Guide";

type Mode = "sheet" | "book";
type View = "studio" | "guide" | "saved";

interface SavedConfig {
  id: string;
  name: string;
  savedAt: string;
  deviceId: string;
  orientation: Orientation;
  themeId: string;
  category: CategoryId;
  mode: Mode;
  paperId: string;
  params: Record<string, ParamValue>;
  title: string;
  owner: string;
}

interface StickerItem {
  id: string;
  name: string;
  category: string;
  src: string;
}

const SAVE_KEY = "goodpaper.saved.v1";

export default function App() {
  const [view, setView] = useState<View>("studio");
  const [mode, setMode] = useState<Mode>("sheet");
  const [category, setCategory] = useState<CategoryId>("journal");
  const [deviceId, setDeviceId] = useState("ipad-pro-13");
  const [orientation, setOrientation] = useState<Orientation>("portrait");
  const [custom, setCustom] = useState({ widthPx: 1860, heightPx: 2480, dpi: 300 });
  const [themeId, setThemeId] = useState("cream");
  const [customTheme, setCustomTheme] = useState<Theme | null>(null);
  const [paperId, setPaperId] = useState("dot");
  const [params, setParams] = useState<Record<string, ParamValue>>({ ...getPaper("dot").defaults });
  const [scene, setScene] = useState<UseScene>("journal");
  const [stock, setStock] = useState<PaperStockId>("cream");
  const [texture, setTexture] = useState(0.4);
  const [style, setStyle] = useState<PageStyle>({ ...DEFAULT_STYLE, titles: {}, hidden: [] });
  const [editing, setEditing] = useState<string | null>(null);
  const [customFonts, setCustomFonts] = useState<Record<string, ArrayBuffer>>({});
  const [fontChoices, setFontChoices] = useState<{ id: string; name: string }[]>(BUILTIN_FONTS.map((font) => ({ id: font.id, name: font.name })));
  const [title, setTitle] = useState("手账本");
  const [owner, setOwner] = useState("");
  const [year, setYear] = useState(2027);
  const [dated, setDated] = useState(true);
  const [includeDaily, setIncludeDaily] = useState(false);
  const [coverLayout, setCoverLayout] = useState<"illustration" | "painting" | "band" | "minimal">("illustration");
  const [coverImage, setCoverImage] = useState("/covers/starry-night.jpg");
  const [subtitle, setSubtitle] = useState("把一年写成可以翻的书");
  const [bandText, setBandText] = useState("好纸 · 可书写的一年");
  const [spineColor, setSpineColor] = useState("#C4785A");
  const [tocCount, setTocCount] = useState<10 | 20 | 30>(20);
  const [logoSrc, setLogoSrc] = useState("");
  const [logoPos, setLogoPos] = useState<"tl" | "tc" | "tr" | "ml" | "mc" | "mr" | "bl" | "bc" | "br">("br");
  const [logoSize, setLogoSize] = useState(0.08);
  const [logoOpacity, setLogoOpacity] = useState(0.85);
  const [logoScope, setLogoScope] = useState<"inner" | "all">("inner");
  const [showHeader, setShowHeader] = useState(false);
  const [shapes, setShapes] = useState<ShapePlacement[]>([]);
  const [clipboard, setClipboard] = useState<ShapePlacement | null>(null);
  const [uiTheme, setUiTheme] = useState<"system" | "light" | "dark">("system");
  const [pageIndex, setPageIndex] = useState(0);
  const [stickers, setStickers] = useState<StickerPlacement[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [library, setLibrary] = useState<StickerItem[]>([]);
  const [stickerFilter, setStickerFilter] = useState("全部");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedConfig[]>(() => readSaved());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const cornellDrag = useRef<"cue" | "summary" | null>(null);

  const baseTheme = customTheme ?? getTheme(themeId);
  const theme = themeForStock(baseTheme, stock);
  const spec = useMemo(
    () => pageSpec(deviceId, orientation, deviceId === "custom" ? custom : undefined),
    [deviceId, orientation, custom],
  );

  const pages = useMemo(() => {
    if (mode === "book") {
      return buildNotebook(spec, theme, {
        category,
        year,
        dated,
        weekStartsOn: 1,
        title,
        owner,
        includeDaily,
        stock,
        texture,
        style,
        coverLayout,
        coverImage,
        subtitle,
        bandText,
        spineColor,
        tocCount,
        logoSrc,
        logoPos,
        logoSize,
        logoOpacity,
        logoScope,
        showHeader,
      }, stickers);
    }
    const page = createPage(spec, theme, style);
    drawPaper(page, paperId, params, stock, texture);
    [...stickers.map((item) => ({ z: item.z, draw: () => page.image({ t: "image", src: item.src, x: item.x, y: item.y, w: item.w, h: item.h, rotation: item.rotation }) })), ...shapes.map((item) => ({ z: item.z, draw: () => drawShape(page, item) }))]
      .sort((a, b) => a.z - b.z)
      .forEach((item) => item.draw());
    return [finishPage("sheet", getPaper(paperId).name, page, theme.paper)];
  }, [mode, spec, theme, category, year, dated, title, owner, includeDaily, paperId, params, stickers, shapes, stock, texture, style, coverLayout, coverImage, subtitle, bandText, spineColor, tocCount, logoSrc, logoPos, logoSize, logoOpacity, logoScope, showHeader]);

  const current = pages[Math.min(pageIndex, pages.length - 1)] ?? pages[0];

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = uiTheme === "dark" || (uiTheme === "system" && media.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [uiTheme]);

  useEffect(() => {
    fetch("/stickers/manifest.json")
      .then((response) => response.json())
      .then((pack: { items: StickerItem[] }) => setLibrary(pack.items))
      .catch(() => setStatus("素材清单没有加载成功"));
  }, []);

  useEffect(() => {
    setPageIndex(0);
    setSelected(null);
  }, [mode, category, dated, includeDaily, deviceId, orientation]);

  useEffect(() => {
    const available = PAPERS.filter((item) => item.categories.includes(category));
    if (!available.some((item) => item.id === paperId) && available[0]) {
      setPaperId(available[0].id);
      setParams({ ...available[0].defaults });
    }
  }, [category, paperId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !current) return;
    let cancelled = false;
    const scale = Math.min(1, 1400 / current.width);
    canvas.width = Math.round(current.width * scale);
    canvas.height = Math.round(current.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    document.fonts.ready.then(async () => {
      if (cancelled) return;
      await paintPage(ctx, current, {
        sans: '"Noto Sans SC", sans-serif',
        serif: '"Noto Serif SC", serif',
        wenkai: '"LXGW WenKai", serif',
        kuaile: '"ZCOOL KuaiLe", sans-serif',
        ...Object.fromEntries(fontChoices.filter((font) => font.id.startsWith("user-")).map((font) => [font.id, `"${font.id}"`])),
      }, loadImage);
      const stickerOnPage = current.ops.some((op) => op.t === "image" && stickers.some((item) => item.id === selected && item.src === op.src && Math.abs(item.x - op.x) < 1 && Math.abs(item.y - op.y) < 1));
      if (selected && stickerOnPage) {
        const sticker = stickers.find((item) => item.id === selected);
        if (sticker) {
          ctx.save();
          ctx.strokeStyle = theme.accent;
          ctx.lineWidth = 3;
          ctx.strokeRect(sticker.x, sticker.y, sticker.w, sticker.h);
          ctx.restore();
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [current, selected, stickers, theme.accent, fontChoices]);

  function choosePaper(id: string) {
    setPaperId(id);
    setParams({ ...getPaper(id).defaults });
  }

  function addShape(kind: ShapeKind, source?: ShapePlacement) {
    const next: ShapePlacement = {
      id: `shape-${Date.now()}`,
      kind,
      x: (source?.x ?? spec.widthPx * 0.3) + (source ? 24 : 0),
      y: (source?.y ?? spec.heightPx * 0.36) + (source ? 24 : 0),
      w: source?.w ?? spec.widthPx * 0.18,
      h: source?.h ?? spec.widthPx * 0.12,
      rotation: source?.rotation ?? 0,
      z: stickers.length + shapes.length,
      fill: source?.fill ?? "#F3D2C4",
      stroke: source?.stroke ?? "#8C4A3A",
      strokeWidth: source?.strokeWidth ?? 3,
      opacity: source?.opacity ?? 0.9,
    };
    setShapes((list) => [...list, next]);
    setSelected(next.id);
  }

  function updateShape(patch: Partial<ShapePlacement>) {
    if (!selected) return;
    setShapes((list) => list.map((item) => (item.id === selected ? { ...item, ...patch } : item)));
  }

  function addSticker(item: StickerItem) {
    const next: StickerPlacement = {
      id: `${item.id}-${Date.now()}`,
      assetId: item.id,
      src: item.src,
      x: spec.widthPx * 0.28,
      y: spec.heightPx * 0.32,
      w: spec.widthPx * 0.22,
      h: spec.widthPx * 0.14,
      rotation: 0,
      z: stickers.length,
    };
    setStickers((list) => [...list, next]);
    setSelected(next.id);
  }

  function updateSelected(patch: Partial<StickerPlacement>) {
    if (!selected) return;
    setStickers((list) => list.map((item) => (item.id === selected ? { ...item, ...patch } : item)));
  }

  function pointerPos(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * spec.widthPx,
      y: ((event.clientY - rect.top) / rect.height) * spec.heightPx,
    };
  }

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const point = pointerPos(event);
    const titleHit = current?.ops.find((op) => op.t === "text" && op.slot && point.x >= op.x - 8 && point.x <= op.x + Math.max(80, op.text.length * op.size) && point.y >= op.y - 4 && point.y <= op.y + op.size + 8);
    if (titleHit && titleHit.t === "text" && titleHit.slot) {
      setEditing(titleHit.slot);
      setSelected(null);
      return;
    }
    if (mode === "sheet" && paperId === "cornell") {
      const margin = (Number(params.marginMm ?? 12) / 25.4) * spec.dpi;
      const boxX = margin;
      const boxW = spec.widthPx - margin * 2;
      const boxY = margin + (10 / 25.4) * spec.dpi;
      const boxH = spec.heightPx - margin * 2 - (10 / 25.4) * spec.dpi;
      const cueX = boxX + boxW * style.cueRatio;
      const summaryY = boxY + boxH - boxH * style.summaryRatio;
      if (Math.abs(point.x - cueX) < 18 && point.y > boxY && point.y < summaryY) {
        cornellDrag.current = "cue";
        event.currentTarget.setPointerCapture(event.pointerId);
        return;
      }
      if (Math.abs(point.y - summaryY) < 18 && point.x > boxX && point.x < boxX + boxW) {
        cornellDrag.current = "summary";
        event.currentTarget.setPointerCapture(event.pointerId);
        return;
      }
    }
    const hit = [...stickers, ...shapes].reverse().find((item) =>
      point.x >= item.x && point.x <= item.x + item.w && point.y >= item.y && point.y <= item.y + item.h,
    );
    if (!hit) {
      setSelected(null);
      return;
    }
    setSelected(hit.id);
    drag.current = { id: hit.id, dx: point.x - hit.x, dy: point.y - hit.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (cornellDrag.current) {
      const point = pointerPos(event);
      const margin = (Number(params.marginMm ?? 12) / 25.4) * spec.dpi;
      const boxX = margin;
      const boxW = spec.widthPx - margin * 2;
      const boxY = margin + (10 / 25.4) * spec.dpi;
      const boxH = spec.heightPx - margin * 2 - (10 / 25.4) * spec.dpi;
      if (cornellDrag.current === "cue") {
        const ratio = Math.min(0.42, Math.max(0.18, (point.x - boxX) / boxW));
        setStyle((prev) => ({ ...prev, cueRatio: ratio }));
      } else {
        const ratio = Math.min(0.28, Math.max(0.1, (boxY + boxH - point.y) / boxH));
        setStyle((prev) => ({ ...prev, summaryRatio: ratio }));
      }
      return;
    }
    if (!drag.current) return;
    const point = pointerPos(event);
    const { id, dx, dy } = drag.current;
    setStickers((list) => list.map((item) => (item.id === id ? { ...item, x: point.x - dx, y: point.y - dy } : item)));
    setShapes((list) => list.map((item) => (item.id === id ? { ...item, x: point.x - dx, y: point.y - dy } : item)));
  }

  async function exportCurrent(kind: "pdf" | "png") {
    if (!current) return;
    setBusy(true);
    setStatus(kind === "pdf" ? "正在生成 PDF…" : "正在生成 PNG…");
    try {
      const templateName = mode === "book" ? title || "整本" : getPaper(paperId).name;
      if (kind === "png") {
        const blob = await pageToPngBlob(current, loadImage);
        downloadBlob(blob, exportFilename(spec.deviceName, templateName, "png"));
      } else {
        const fonts = await loadFonts(customFonts);
        const bytes = await exportPdf({
          pages: mode === "book" ? pages : [current],
          dpi: spec.dpi,
          fonts,
          title: `好纸 ${templateName}`,
          rasterize,
        });
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        downloadBlob(new Blob([copy], { type: "application/pdf" }), exportFilename(spec.deviceName, templateName, "pdf"));
      }
      setStatus("已导出。导入步骤见教程页。");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "导出失败");
    } finally {
      setBusy(false);
    }
  }

  function saveCurrent() {
    const entry: SavedConfig = {
      id: `${Date.now()}`,
      name: `${spec.deviceName} · ${mode === "book" ? title : getPaper(paperId).name}`,
      savedAt: new Date().toISOString(),
      deviceId,
      orientation,
      themeId: theme.id,
      category,
      mode,
      paperId,
      params,
      title,
      owner,
    };
    const next = [entry, ...saved].slice(0, 24);
    setSaved(next);
    localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    setStatus("已收藏到这台设备。");
  }

  function restore(entry: SavedConfig) {
    setDeviceId(entry.deviceId);
    setOrientation(entry.orientation);
    setThemeId(entry.themeId);
    setCustomTheme(null);
    setCategory(entry.category);
    setMode(entry.mode);
    setPaperId(entry.paperId);
    setParams(entry.params);
    setTitle(entry.title);
    setOwner(entry.owner);
    setView("studio");
  }

  const categories = ["全部", ...new Set(library.map((item) => item.category))];
  const visibleStickers = library.filter((item) => stickerFilter === "全部" || item.category === stickerFilter);
  const selectedSticker = stickers.find((item) => item.id === selected);
  const selectedShape = shapes.find((item) => item.id === selected);
  const paper = getPaper(paperId);

  return (
    <div className="app-shell min-h-svh">
      <header className="sticky top-0 z-20 border-b border-[#e3d7c8] bg-[#fbf7f1]/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="font-serif text-2xl tracking-[0.28em]">好纸</p>
            <p className="text-xs tracking-[0.18em] text-[#7a6d62]">GOODPAPER</p>
          </div>
          <nav className="flex gap-2">
            <Button variant={view === "studio" ? "default" : "ghost"} onClick={() => setView("studio")}>制作</Button>
            <Button variant={view === "guide" ? "default" : "ghost"} onClick={() => setView("guide")}>教程</Button>
            <Button variant={view === "saved" ? "default" : "ghost"} onClick={() => setView("saved")}>收藏</Button>
            <Button variant="outline" onClick={() => setUiTheme((value) => value === "dark" ? "light" : value === "light" ? "system" : "dark")}>{uiTheme === "system" ? "跟随系统" : uiTheme === "dark" ? "深色" : "浅色"}</Button>
          </nav>
        </div>
      </header>

      {view === "guide" && <Guide />}
      {view === "saved" && (
        <main className="mx-auto max-w-3xl px-4 py-8">
          <h1 className="font-serif text-3xl">收藏与历史</h1>
          <p className="mt-2 text-sm text-[#7a6d62]">配置只存在这台浏览器里，换设备不会同步。</p>
          <div className="mt-6 space-y-3">
            {saved.length === 0 && <p className="rounded-2xl border border-dashed border-[#e3d7c8] p-6 text-sm">还没有收藏。做好一页后，点「收藏这套」。</p>}
            {saved.map((entry) => (
              <button key={entry.id} className="flex w-full items-center justify-between rounded-2xl border border-[#e3d7c8] bg-[#fbf7f1] px-4 py-3 text-left" onClick={() => restore(entry)}>
                <span>{entry.name}</span>
                <span className="text-xs text-[#7a6d62]">{new Date(entry.savedAt).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}</span>
              </button>
            ))}
          </div>
        </main>
      )}

      {view === "studio" && (
        <main className="mx-auto grid max-w-[1440px] gap-4 px-4 py-4 lg:grid-cols-[320px_minmax(0,1fr)_280px]">
          <section className="order-2 space-y-4 rounded-3xl border border-[#e3d7c8] bg-[#fbf7f1] p-4 lg:order-1">
            <div className="flex gap-2">
              <Button className="flex-1" variant={mode === "sheet" ? "default" : "outline"} onClick={() => setMode("sheet")}>单页纸面</Button>
              <Button className="flex-1" variant={mode === "book" ? "default" : "outline"} onClick={() => setMode("book")}>整本模板</Button>
            </div>

            <Field label="类别">
              <div className="grid grid-cols-2 gap-2">
                {CATEGORIES.map((item) => (
                  <button key={item.id} onClick={() => setCategory(item.id)} className={`rounded-xl border px-3 py-2 text-left text-sm ${category === item.id ? "border-[#3a322c] bg-[#3a322c] text-[#fbf7f1]" : "border-[#e3d7c8]"}`}>
                    <span className="block whitespace-nowrap">{item.name}</span>
                    <span className={`mt-1 block text-xs leading-4 ${category === item.id ? "text-[#efe6d8]" : "text-[#7a6d62]"}`}>{item.blurb}</span>
                  </button>
                ))}
              </div>
            </Field>

            <Field label="设备">
              <select className="h-9 w-full rounded-lg border border-[#e3d7c8] bg-white px-2 text-sm" value={deviceId} onChange={(event) => setDeviceId(event.target.value)}>
                {DEVICES.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.widthPx}×{item.heightPx}</option>)}
                <option value="custom">自定义尺寸</option>
              </select>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant={orientation === "portrait" ? "default" : "outline"} onClick={() => setOrientation("portrait")}>竖屏</Button>
                <Button size="sm" variant={orientation === "landscape" ? "default" : "outline"} onClick={() => setOrientation("landscape")}>横屏</Button>
              </div>
              {deviceId === "custom" && (
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <Input type="number" value={custom.widthPx} onChange={(event) => setCustom({ ...custom, widthPx: Number(event.target.value) })} />
                  <Input type="number" value={custom.heightPx} onChange={(event) => setCustom({ ...custom, heightPx: Number(event.target.value) })} />
                  <Input type="number" value={custom.dpi} onChange={(event) => setCustom({ ...custom, dpi: Number(event.target.value) })} />
                </div>
              )}
              <p className="mt-2 text-xs text-[#7a6d62]">{spec.widthPx} × {spec.heightPx} px · {spec.dpi} dpi{spec.kaleido ? " · 彩屏按色块规则" : ""}</p>
            </Field>

            <Field label="主题">
              <div className="grid grid-cols-1 gap-2">
                {THEMES.map((item) => (
                  <button key={item.id} onClick={() => { setThemeId(item.id); setCustomTheme(null); }} className={`flex items-center gap-3 rounded-xl border px-3 py-2 text-left ${theme.id === item.id ? "border-[#3a322c]" : "border-[#e3d7c8]"}`}>
                    <span className="flex gap-1">
                      {[item.paper, item.line, item.accent].map((color) => <i key={color} className="h-5 w-5 rounded-full border border-black/5" style={{ background: color }} />)}
                    </span>
                    <span className="whitespace-nowrap text-sm">{item.name}</span>
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => downloadBlob(new Blob([JSON.stringify(theme, null, 2)], { type: "application/json" }), `好纸-主题-${theme.name}.json`)}>导出主题</Button>
                <label className="inline-flex h-7 cursor-pointer items-center rounded-lg border border-[#e3d7c8] px-2 text-xs">
                  导入主题
                  <input type="file" accept="application/json" className="hidden" onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    try {
                      const { importTheme } = await import("@goodpaper/core");
                      setCustomTheme(importTheme(await file.text()));
                    } catch (error) {
                      setStatus(error instanceof Error ? error.message : "主题无法读取");
                    }
                  }} />
                </label>
              </div>
            </Field>

            {mode === "sheet" ? (
              <Field label="纸面">
                <div className="grid grid-cols-2 gap-2">
                  {PAPERS.filter((item) => item.categories.includes(category)).map((item) => (
                    <button key={item.id} onClick={() => choosePaper(item.id)} className={`rounded-xl border px-3 py-2 text-left text-sm whitespace-nowrap ${paperId === item.id ? "border-[#3a322c] bg-[#efe6d8]" : "border-[#e3d7c8]"}`}>
                      {item.name}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-[#7a6d62]">{paper.summary}</p>
                <p className="mt-3 text-xs text-[#7a6d62]">布局变体</p>
                <div className="mt-1 grid grid-cols-2 gap-1">
                  {PAPER_VARIANTS.filter((item) => item.paperId === paperId).map((item) => (
                    <button key={item.id} className={`rounded-lg border px-2 py-2 text-left text-xs ${String(params.variant || "full") === item.id ? "border-[#3a322c] bg-[#efe6d8]" : "border-[#e3d7c8]"}`} onClick={() => setParams({ ...params, variant: item.id })}>
                      <span className="mb-1 block h-8 rounded bg-[#f7f1e8]" />
                      {item.name}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-xs text-[#7a6d62]">场景预设</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {SCENE_PRESETS.map((item) => (
                    <button key={item.id} className="rounded-full bg-[#efe6d8] px-2 py-1 text-xs" onClick={() => {
                      setCategory(item.category);
                      setPaperId(item.paperId);
                      setParams({ ...getPaper(item.paperId).defaults, variant: item.variant });
                    }}>{item.name}</button>
                  ))}
                </div>
              </Field>
            ) : (
              <Field label="整本">
                <Label htmlFor="title">封面标题</Label>
                <Input id="title" value={title} onChange={(event) => setTitle(event.target.value)} />
                <Label htmlFor="owner" className="mt-2">名字</Label>
                <Input id="owner" value={owner} placeholder="写在封面上" onChange={(event) => setOwner(event.target.value)} />
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span>印上日期</span>
                  <Switch checked={dated} onCheckedChange={setDated} />
                </div>
                {dated && <Input className="mt-2" type="number" value={year} onChange={(event) => setYear(Number(event.target.value))} />}
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span>包含日页</span>
                  <Switch checked={includeDaily} onCheckedChange={setIncludeDaily} />
                </div>
                <p className="mt-2 text-xs leading-5 text-[#7a6d62]">日页会让整本变厚。先出月历和周计划也可以，需要时再打开。</p>
                <p className="mt-3 text-xs text-[#7a6d62]">书封版式</p>
                <div className="mt-1 grid grid-cols-2 gap-1">
                  {([["illustration", "插画居中"], ["painting", "名画满版"], ["band", "腰封式"], ["minimal", "极简标题"]] as const).map(([id, name]) => (
                    <button key={id} className={`rounded-lg border px-2 py-1 text-xs ${coverLayout === id ? "border-[#3a322c] bg-[#efe6d8]" : "border-[#e3d7c8]"}`} onClick={() => setCoverLayout(id)}>{name}</button>
                  ))}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button className="rounded-lg border border-[#e3d7c8] p-1" onClick={() => setCoverImage("/covers/starry-night.jpg")}><img src="/covers/starry-night.jpg" alt="星月夜" className="h-12 w-full object-cover" /></button>
                  <button className="rounded-lg border border-[#e3d7c8] p-1" onClick={() => setCoverImage("/covers/great-wave.jpg")}><img src="/covers/great-wave.jpg" alt="神奈川冲浪里" className="h-12 w-full object-cover" /></button>
                </div>
                <label className="mt-2 flex h-8 cursor-pointer items-center justify-center rounded-lg border border-dashed border-[#e3d7c8] text-xs">
                  上传封面图
                  <input type="file" accept="image/*" className="hidden" onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) setCoverImage(URL.createObjectURL(file));
                  }} />
                </label>
                <Input className="mt-2" value={subtitle} onChange={(event) => setSubtitle(event.target.value)} placeholder="副标题" />
                <Input className="mt-2" value={bandText} onChange={(event) => setBandText(event.target.value)} placeholder="腰封文字" />
                <label className="mt-2 block text-xs">书脊色 <input type="color" value={spineColor} onChange={(event) => setSpineColor(event.target.value)} /></label>
                <p className="mt-3 text-xs text-[#7a6d62]">目录条目</p>
                <div className="mt-1 flex gap-1">
                  {([10, 20, 30] as const).map((count) => (
                    <button key={count} className={`rounded-full px-2 py-1 text-xs ${tocCount === count ? "bg-[#3a322c] text-white" : "bg-[#efe6d8]"}`} onClick={() => setTocCount(count)}>{count}</button>
                  ))}
                </div>
                <p className="mt-3 text-xs text-[#7a6d62]">页标 Logo，点素材可设为 Logo</p>
                <div className="mt-1 grid grid-cols-3 gap-1">
                  {(["tl", "tc", "tr", "ml", "mc", "mr", "bl", "bc", "br"] as const).map((pos) => (
                    <button key={pos} className={`rounded border px-1 py-1 text-[10px] ${logoPos === pos ? "border-[#3a322c] bg-[#efe6d8]" : "border-[#e3d7c8]"}`} onClick={() => setLogoPos(pos)}>{pos}</button>
                  ))}
                </div>
                <Slider className="mt-2" min={0.04} max={0.18} step={0.01} value={[logoSize]} onValueChange={(value) => setLogoSize(Array.isArray(value) ? value[0] : value)} />
                <Slider className="mt-2" min={0.2} max={1} step={0.05} value={[logoOpacity]} onValueChange={(value) => setLogoOpacity(Array.isArray(value) ? value[0] : value)} />
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant={logoScope === "inner" ? "default" : "outline"} onClick={() => setLogoScope("inner")}>只在内页</Button>
                  <Button size="sm" variant={logoScope === "all" ? "default" : "outline"} onClick={() => setLogoScope("all")}>全本</Button>
                </div>
                <div className="mt-2 flex items-center justify-between text-sm"><span>页眉 Chapter / Date</span><Switch checked={showHeader} onCheckedChange={setShowHeader} /></div>
                <p className="mt-2 text-xs leading-5 text-[#7a6d62]">封面名画为公版：《星月夜》与《神奈川冲浪里》。</p>
              </Field>
            )}
          </section>

          <section className="order-1 rounded-3xl border border-[#e3d7c8] bg-[#f7f1e8] p-3 lg:order-2">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-serif text-xl">{current?.title}</p>
                <p className="text-xs text-[#7a6d62]">{mode === "book" ? `第 ${pageIndex + 1} / ${pages.length} 页` : "预览与导出使用同一套绘制"}</p>
              </div>
              {mode === "book" && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={pageIndex <= 0} onClick={() => setPageIndex((value) => value - 1)}>上一页</Button>
                  <Button size="sm" variant="outline" disabled={pageIndex >= pages.length - 1} onClick={() => setPageIndex((value) => value + 1)}>下一页</Button>
                </div>
              )}
            </div>
            {editing && (
              <div className="mb-3 flex gap-2">
                <Input value={style.titles[editing] ?? ""} placeholder="改标题，留空则用原来的字" onChange={(event) => setStyle({ ...style, titles: { ...style.titles, [editing]: event.target.value } })} />
                <Button variant="outline" onClick={() => setStyle({ ...style, hidden: style.hidden.includes(editing) ? style.hidden.filter((slot) => slot !== editing) : [...style.hidden, editing] })}>{style.hidden.includes(editing) ? "显示" : "隐藏"}</Button>
                <Button variant="ghost" onClick={() => setEditing(null)}>完成</Button>
              </div>
            )}
            <div className="flex justify-center overflow-auto">
              <canvas
                ref={canvasRef}
                className="paper-shadow max-h-[78vh] w-auto max-w-full bg-white object-contain"
                onPointerDown={onPointerDown}
                onDoubleClick={(event) => {
                  const canvas = canvasRef.current;
                  if (!canvas || !current) return;
                  const rect = canvas.getBoundingClientRect();
                  const point = {
                    x: ((event.clientX - rect.left) / rect.width) * spec.widthPx,
                    y: ((event.clientY - rect.top) / rect.height) * spec.heightPx,
                  };
                  const hit = current.ops.find((op) => op.t === "text" && op.slot && point.x >= op.x - 8 && point.x <= op.x + Math.max(80, op.text.length * op.size) && point.y >= op.y - 4 && point.y <= op.y + op.size + 8);
                  if (hit && hit.t === "text" && hit.slot) {
                    setStyle((prev) => ({ ...prev, hidden: prev.hidden.includes(hit.slot!) ? prev.hidden.filter((slot) => slot !== hit.slot) : [...prev.hidden, hit.slot!] }));
                  }
                }}
                onPointerMove={onPointerMove}
                onPointerUp={() => { drag.current = null; cornellDrag.current = null; }}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button disabled={busy} onClick={() => exportCurrent("pdf")}>导出 PDF</Button>
              <Button disabled={busy} variant="outline" onClick={() => exportCurrent("png")}>导出本页 PNG</Button>
              <Button variant="secondary" onClick={saveCurrent}>收藏这套</Button>
            </div>
            {status && <p className="mt-2 text-sm text-[#7a6d62]">{status}</p>}
          </section>

          <aside className="order-3 space-y-4 rounded-3xl border border-[#e3d7c8] bg-[#fbf7f1] p-4">
            <Field label="纸质">
              <div className="grid grid-cols-2 gap-2">
                {PAPER_STOCKS.map((item) => (
                  <button key={item.id} onClick={() => setStock(item.id)} className={`rounded-xl border px-2 py-2 text-left text-xs ${stock === item.id ? "border-[#3a322c] bg-[#efe6d8]" : "border-[#e3d7c8]"}`}>
                    <i className="mb-1 block h-4 rounded" style={{ background: item.color }} />
                    {item.name}
                  </button>
                ))}
              </div>
              <div className="mt-3" onDoubleClick={() => setTexture(0.4)}>
                <div className="mb-1 flex justify-between text-xs text-[#7a6d62]"><span>纹理强度</span><span>{texture.toFixed(2)}</span></div>
                <Slider min={0} max={1} step={0.05} value={[texture]} onValueChange={(value) => setTexture(Array.isArray(value) ? value[0] : value)} />
              </div>
            </Field>

            {mode === "sheet" && (
              <Field label="参数">
                <p className="mb-2 text-xs text-[#7a6d62]">使用场景</p>
                <div className="mb-3 flex flex-wrap gap-1">
                  {USE_SCENES.map((item) => (
                    <button key={item.id} onClick={() => setScene(item.id)} className={`rounded-full px-2 py-1 text-xs ${scene === item.id ? "bg-[#3a322c] text-white" : "bg-[#efe6d8]"}`}>{item.name}</button>
                  ))}
                </div>
                <div className="mb-3 flex gap-2">
                  <Button size="sm" onClick={() => {
                    const device = DEVICES.find((item) => item.id === deviceId) ?? { family: "paper" as const, kaleido: false };
                    const next = recommendParams(device, scene, paperId, stock);
                    setParams({ ...params, ...next });
                    if (typeof next.texture === "number") setTexture(next.texture);
                  }}>推荐参数</Button>
                  <Button size="sm" variant="outline" onClick={() => { setParams({ ...paper.defaults }); setTexture(0.4); }}>恢复默认</Button>
                </div>
                {paper.schema.map((field) => (
                  <div key={field.key} className="mb-3" onDoubleClick={() => setParams({ ...params, [field.key]: paper.defaults[field.key] })}>
                    <div className="mb-1 flex justify-between text-xs text-[#7a6d62]">
                      <span>{field.label}</span>
                      <span>{String(params[field.key] || (field.kind === "color" ? theme.line : ""))}{field.unit ?? ""}</span>
                    </div>
                    {field.kind === "number" && (
                      <Slider
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        value={[Number(params[field.key] ?? field.min ?? 0)]}
                        onValueChange={(value) => setParams({ ...params, [field.key]: Array.isArray(value) ? value[0] : value })}
                      />
                    )}
                    {field.kind === "color" && (
                      <input type="color" value={String(params[field.key] || theme.line)} onChange={(event) => setParams({ ...params, [field.key]: event.target.value })} />
                    )}
                    {field.kind === "choice" && (
                      <div className="flex flex-wrap gap-1">
                        {field.options?.map((option) => (
                          <button key={option.value} className={`rounded-full px-2 py-1 text-xs ${String(params[field.key]) === option.value ? "bg-[#3a322c] text-white" : "bg-[#efe6d8]"}`} onClick={() => setParams({ ...params, [field.key]: option.value })}>{option.label}</button>
                        ))}
                      </div>
                    )}
                    {field.kind === "toggle" && (
                      <Switch checked={params[field.key] === true} onCheckedChange={(checked) => setParams({ ...params, [field.key]: checked })} />
                    )}
                  </div>
                ))}
                <p className="text-xs text-[#7a6d62]">双击某一项，回到这项的默认值。</p>
              </Field>
            )}

            <Field label="字体与边框">
              <label className="text-xs text-[#7a6d62]">标题字体</label>
              <select className="mb-2 h-9 w-full rounded-lg border border-[#e3d7c8] bg-white px-2 text-sm" value={style.titleFont} onChange={(event) => setStyle({ ...style, titleFont: event.target.value })}>
                {fontChoices.filter((font) => !font.id.endsWith("Bold")).map((font) => <option key={font.id} value={font.id}>{font.name}</option>)}
              </select>
              <label className="text-xs text-[#7a6d62]">正文字体</label>
              <select className="mb-2 h-9 w-full rounded-lg border border-[#e3d7c8] bg-white px-2 text-sm" value={style.bodyFont} onChange={(event) => setStyle({ ...style, bodyFont: event.target.value })}>
                {fontChoices.filter((font) => !font.id.endsWith("Bold")).map((font) => <option key={font.id} value={font.id}>{font.name}</option>)}
              </select>
              <div className="mb-1 flex justify-between text-xs text-[#7a6d62]"><span>标题字号</span><span>{style.titleScale.toFixed(2)}</span></div>
              <Slider min={0.7} max={1.6} step={0.05} value={[style.titleScale]} onValueChange={(value) => setStyle({ ...style, titleScale: Array.isArray(value) ? value[0] : value })} />
              <div className="mb-1 mt-2 flex justify-between text-xs text-[#7a6d62]"><span>正文字号</span><span>{style.bodyScale.toFixed(2)}</span></div>
              <Slider min={0.7} max={1.6} step={0.05} value={[style.bodyScale]} onValueChange={(value) => setStyle({ ...style, bodyScale: Array.isArray(value) ? value[0] : value })} />
              <div className="mt-2 flex gap-3 text-xs">
                <label>标题色 <input type="color" value={style.titleColor || theme.ink} onChange={(event) => setStyle({ ...style, titleColor: event.target.value })} /></label>
                <label>正文色 <input type="color" value={style.bodyColor || theme.ink} onChange={(event) => setStyle({ ...style, bodyColor: event.target.value })} /></label>
              </div>
              <label className="mt-2 flex h-8 cursor-pointer items-center justify-center rounded-lg border border-dashed border-[#e3d7c8] text-xs">
                上传字体，只留在这台电脑
                <input type="file" accept=".ttf,.otf" className="hidden" onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  const bytes = await file.arrayBuffer();
                  const id = `user-${Date.now()}`;
                  await registerFont(id, id, bytes);
                  setCustomFonts((prev) => ({ ...prev, [id]: bytes }));
                  setFontChoices((prev) => [...prev, { id, name: file.name }]);
                  setStyle((prev) => ({ ...prev, titleFont: id }));
                }} />
              </label>
              <p className="mt-2 text-xs leading-5 text-[#7a6d62]">思源黑体、思源宋体、霞鹜文楷、站酷快乐体均为 SIL OFL，可商用。许可全文在字体目录。</p>
              <div className="mt-3 flex items-center justify-between text-sm">
                <span>纸面边框</span>
                <Switch checked={style.borderOn} onCheckedChange={(checked) => setStyle({ ...style, borderOn: checked })} />
              </div>
              {style.borderOn && (
                <div className="mt-2 space-y-2">
                  <input type="color" value={style.borderColor || theme.accent} onChange={(event) => setStyle({ ...style, borderColor: event.target.value })} />
                  <Slider min={0.6} max={4} step={0.1} value={[style.borderWidth]} onValueChange={(value) => setStyle({ ...style, borderWidth: Array.isArray(value) ? value[0] : value })} />
                  <Slider min={0} max={8} step={0.5} value={[style.borderRadius]} onValueChange={(value) => setStyle({ ...style, borderRadius: Array.isArray(value) ? value[0] : value })} />
                </div>
              )}
              {paperId === "cornell" && mode === "sheet" && (
                <div className="mt-3 space-y-2">
                  <div className="flex justify-between text-xs text-[#7a6d62]"><span>线索栏比例</span><span>{Math.round(style.cueRatio * 100)}%</span></div>
                  <Slider min={0.18} max={0.42} step={0.01} value={[style.cueRatio]} onValueChange={(value) => setStyle({ ...style, cueRatio: Array.isArray(value) ? value[0] : value })} />
                  <div className="flex justify-between text-xs text-[#7a6d62]"><span>总结栏比例</span><span>{Math.round(style.summaryRatio * 100)}%</span></div>
                  <Slider min={0.1} max={0.28} step={0.01} value={[style.summaryRatio]} onValueChange={(value) => setStyle({ ...style, summaryRatio: Array.isArray(value) ? value[0] : value })} />
                  <label className="text-xs">栏线颜色 <input type="color" value={style.ruleColor || theme.accent} onChange={(event) => setStyle({ ...style, ruleColor: event.target.value })} /></label>
                </div>
              )}
              <p className="mt-2 text-xs text-[#7a6d62]">点纸上的标题可以改字，双击可以隐藏。</p>
            </Field>

            <Field label="形状">
              <div className="grid grid-cols-3 gap-1">
                {SHAPE_LIBRARY.map((item) => (
                  <button key={item.kind} className="rounded-lg border border-[#e3d7c8] px-2 py-2 text-xs" onClick={() => addShape(item.kind)}>{item.name}</button>
                ))}
              </div>
            </Field>

            <Field label="图层">
              {[...stickers.map((item) => ({ id: item.id, name: "贴纸", z: item.z })), ...shapes.map((item) => ({ id: item.id, name: SHAPE_LIBRARY.find((shape) => shape.kind === item.kind)?.name ?? "形状", z: item.z }))]
                .sort((a, b) => b.z - a.z)
                .map((item) => (
                  <button key={item.id} className={`mb-1 flex w-full justify-between rounded-lg border px-2 py-1 text-xs ${selected === item.id ? "border-[#3a322c] bg-[#efe6d8]" : "border-[#e3d7c8]"}`} onClick={() => setSelected(item.id)}>
                    <span>{item.name}</span><span>{item.z}</span>
                  </button>
                ))}
              {selectedShape && (
                <div className="mt-2 space-y-2">
                  <label className="text-xs">填充 <input type="color" value={selectedShape.fill} onChange={(event) => updateShape({ fill: event.target.value })} /></label>
                  <label className="ml-2 text-xs">描边 <input type="color" value={selectedShape.stroke} onChange={(event) => updateShape({ stroke: event.target.value })} /></label>
                  <Slider min={40} max={Math.round(spec.widthPx * 0.6)} value={[selectedShape.w]} onValueChange={(value) => {
                    const w = Array.isArray(value) ? value[0] : value;
                    updateShape({ w, h: w * (selectedShape.h / selectedShape.w) });
                  }} />
                  <Slider min={1} max={12} value={[selectedShape.strokeWidth]} onValueChange={(value) => updateShape({ strokeWidth: Array.isArray(value) ? value[0] : value })} />
                  <Slider min={0.15} max={1} step={0.05} value={[selectedShape.opacity]} onValueChange={(value) => updateShape({ opacity: Array.isArray(value) ? value[0] : value })} />
                  <Slider min={-180} max={180} value={[selectedShape.rotation]} onValueChange={(value) => updateShape({ rotation: Array.isArray(value) ? value[0] : value })} />
                  <div className="flex flex-wrap gap-1">
                    <Button size="sm" variant="outline" onClick={() => updateShape({ z: selectedShape.z + 1 })}>上移</Button>
                    <Button size="sm" variant="outline" onClick={() => updateShape({ z: selectedShape.z - 1 })}>下移</Button>
                    <Button size="sm" variant="outline" onClick={() => setClipboard(selectedShape)}>复制</Button>
                    <Button size="sm" variant="outline" onClick={() => clipboard && addShape(clipboard.kind, clipboard)}>粘贴</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setShapes((list) => list.filter((item) => item.id !== selected)); setSelected(null); }}>删除</Button>
                  </div>
                </div>
              )}
            </Field>

            <Field label="素材">
              <div className="mb-2 flex flex-wrap gap-1">
                {categories.map((item) => (
                  <button key={item} className={`rounded-full px-2 py-1 text-xs ${stickerFilter === item ? "bg-[#3a322c] text-white" : "bg-[#efe6d8]"}`} onClick={() => setStickerFilter(item)}>{item}</button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {visibleStickers.map((item) => (
                  <button key={item.id} className="rounded-xl border border-[#e3d7c8] bg-white p-2" onClick={() => { addSticker(item); if (mode === "book") setLogoSrc(item.src); }}>
                    <img src={item.src} alt={item.name} className="h-12 w-full object-contain" />
                    <span className="mt-1 block text-xs">{item.name}</span>
                  </button>
                ))}
              </div>
              <label className="mt-2 flex h-8 cursor-pointer items-center justify-center rounded-lg border border-dashed border-[#e3d7c8] text-xs">
                上传自己的素材
                <input type="file" accept="image/*" className="hidden" onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  const src = URL.createObjectURL(file);
                  const item = { id: `upload-${Date.now()}`, name: file.name, category: "上传", src };
                  setLibrary((list) => [item, ...list]);
                  addSticker(item);
                }} />
              </label>
              <p className="mt-2 text-xs leading-5 text-[#7a6d62]">内置素材为好纸原创，MIT 许可。点一下放到纸上，拖动调整位置。</p>
            </Field>

            {selectedSticker && (
              <Field label="当前素材">
                <label className="text-xs text-[#7a6d62]">大小</label>
                <Slider min={40} max={Math.round(spec.widthPx * 0.6)} value={[selectedSticker.w]} onValueChange={(value) => {
                  const w = Array.isArray(value) ? value[0] : value;
                  updateSelected({ w, h: w * (selectedSticker.h / selectedSticker.w) });
                }} />
                <label className="mt-2 block text-xs text-[#7a6d62]">旋转</label>
                <Slider min={-180} max={180} value={[selectedSticker.rotation]} onValueChange={(value) => updateSelected({ rotation: Array.isArray(value) ? value[0] : value })} />
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => updateSelected({ z: selectedSticker.z + 1 })}>上移一层</Button>
                  <Button size="sm" variant="outline" onClick={() => updateSelected({ z: selectedSticker.z - 1 })}>下移一层</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setStickers((list) => list.filter((item) => item.id !== selected)); setSelected(null); }}>删除</Button>
                </div>
              </Field>
            )}
          </aside>
        </main>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 font-serif text-sm tracking-[0.16em] text-[#5c5148]">{label}</p>
      {children}
    </div>
  );
}

function readSaved(): SavedConfig[] {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY) || "[]") as SavedConfig[];
  } catch {
    return [];
  }
}

import { useEffect, useMemo, useRef, useState } from "react";
import {
  DEVICES,
  LAYOUT_DEFAULTS,
  LAYOUTS,
  PAPER_STOCKS,
  SHAPE_LIBRARY,
  THEMES,
  USE_SCENES,
  buildNotebook,
  createPage,
  drawLayout,
  drawLayoutInBox,
  drawShape,
  drawTextBox,
  exportFilename,
  exportPdf,
  finishPage,
  getLayout,
  getStock,
  getTheme,
  indexCells,
  pageSpec,
  pageToPngBlob,
  paintPage,
  recommendParams,
  themeForStock,
  type Orientation,
  type PaperStockId,
  type ParamValue,
  type ShapeKind,
  type ShapePlacement,
  type StickerPlacement,
  type TextBox,
  type Theme,
  type UseScene,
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
type Nav = "paper" | "book" | "assets" | "shapes" | "text";
type Tool = "select" | "text";

interface SavedConfig {
  id: string;
  name: string;
  savedAt: string;
  deviceId: string;
  orientation: Orientation;
  themeId: string;
  mode: Mode;
  layoutId: string;
  params: Record<string, ParamValue>;
  title: string;
}

interface StickerItem {
  id: string;
  name: string;
  category: string;
  src: string;
}

const SAVE_KEY = "goodpaper.saved.v2";
const FONT_MAP = {
  sans: '"Noto Sans SC", sans-serif',
  serif: '"Noto Serif SC", serif',
  wenkai: '"LXGW WenKai", serif',
  kuaile: '"ZCOOL KuaiLe", sans-serif',
};

export default function App() {
  const [view, setView] = useState<View>("studio");
  const [mode, setMode] = useState<Mode>("sheet");
  const [nav, setNav] = useState<Nav>("paper");
  const [tool, setTool] = useState<Tool>("select");
  const [picking, setPicking] = useState(true);
  const [deviceId, setDeviceId] = useState("ipad-pro-13");
  const [orientation, setOrientation] = useState<Orientation>("portrait");
  const [themeId, setThemeId] = useState("cream");
  const [customTheme, setCustomTheme] = useState<Theme | null>(null);
  const [layoutId, setLayoutId] = useState("grid-full");
  const [params, setParams] = useState<Record<string, ParamValue>>({ ...LAYOUT_DEFAULTS, splitRatio: 0.5 });
  const [scene, setScene] = useState<UseScene>("journal");
  const [stock, setStock] = useState<PaperStockId>("cream");
  const [texture, setTexture] = useState(0.4);
  const [textBoxes, setTextBoxes] = useState<TextBox[]>([]);
  const [editingBox, setEditingBox] = useState<string | null>(null);
  const [customFonts, setCustomFonts] = useState<Record<string, ArrayBuffer>>({});
  const [fontChoices, setFontChoices] = useState<{ id: string; name: string }[]>(BUILTIN_FONTS.map((font) => ({ id: font.id, name: font.name })));
  const [title, setTitle] = useState("NOTEBOOK");
  const [owner, setOwner] = useState("");
  const [year, setYear] = useState(2027);
  const [dated, setDated] = useState(true);
  const [coverLayout, setCoverLayout] = useState<"illustration" | "painting">("painting");
  const [coverImage, setCoverImage] = useState("/covers/bridge.jpg");
  const [coverImageBottom, setCoverImageBottom] = useState("/covers/lilies.jpg");
  const [subtitle, setSubtitle] = useState("the power of dream");
  const [bandText, setBandText] = useState("好纸手账");
  const [spineColor, setSpineColor] = useState("#6E8B74");
  const [chapterName, setChapterName] = useState("春日笔记");
  const [seriesName, setSeriesName] = useState("好纸");
  const [headerAlign, setHeaderAlign] = useState<"left" | "center">("left");
  const [logoSrc, setLogoSrc] = useState("/logos/mascot.svg");
  const [logoSize, setLogoSize] = useState(0.1);
  const [shapes, setShapes] = useState<ShapePlacement[]>([]);
  const [uiTheme, setUiTheme] = useState<"light" | "dark">("light");
  const [pageIndex, setPageIndex] = useState(0);
  const [stickers, setStickers] = useState<StickerPlacement[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [library, setLibrary] = useState<StickerItem[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedConfig[]>(() => readSaved());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; kind: "move" | "scale" | "rotate" | "split" | "summary"; dx: number; dy: number } | null>(null);

  const theme = themeForStock(customTheme ?? getTheme(themeId), stock);
  const spec = useMemo(() => pageSpec(deviceId, orientation), [deviceId, orientation]);
  const layout = getLayout(layoutId);

  const pages = useMemo(() => {
    if (mode === "book") {
      return buildNotebook(spec, theme, {
        category: "journal",
        year,
        dated,
        weekStartsOn: 1,
        title,
        owner,
        includeDaily: false,
        stock,
        texture,
        coverLayout,
        coverImage,
        coverImageBottom,
        subtitle,
        bandText,
        spineColor,
        logoSrc,
        logoSize,
        chapterName,
        seriesName,
        headerAlign,
        layoutId,
        layoutParams: params,
        showHeader: true,
      });
    }
    if (picking) return [buildIndexPage(spec, theme, stock, texture, params)];
    const page = createPage(spec, theme);
    const stockInfo = getStock(stock);
    page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: stockInfo.color });
    page.ops.push({ t: "texture", kind: stock, intensity: texture, seed: 17 });
    drawLayout(page, layoutId, params);
    [...textBoxes.map((item) => ({ z: item.z, draw: () => drawTextBox(page, item) })), ...stickers.map((item) => ({ z: item.z, draw: () => page.image({ t: "image", src: item.src, x: item.x, y: item.y, w: item.w, h: item.h, rotation: item.rotation }) })), ...shapes.map((item) => ({ z: item.z, draw: () => drawShape(page, item) }))]
      .sort((a, b) => a.z - b.z)
      .forEach((item) => item.draw());
    return [finishPage("sheet", layout.name, page, theme.paper)];
  }, [mode, picking, spec, theme, year, dated, title, owner, stock, texture, coverLayout, coverImage, coverImageBottom, subtitle, bandText, spineColor, logoSrc, logoSize, chapterName, seriesName, headerAlign, layoutId, params, textBoxes, stickers, shapes, layout.name]);

  const current = pages[Math.min(pageIndex, pages.length - 1)] ?? pages[0];
  const selectedBox = textBoxes.find((item) => item.id === selected);
  const selectedShape = shapes.find((item) => item.id === selected);
  const selectedSticker = stickers.find((item) => item.id === selected);

  useEffect(() => {
    document.documentElement.dataset.theme = uiTheme;
  }, [uiTheme]);

  useEffect(() => {
    fetch("/stickers/manifest.json")
      .then((response) => response.json())
      .then((pack: { items: StickerItem[] }) => setLibrary(pack.items))
      .catch(() => setStatus("素材清单没有加载成功"));
  }, []);

  useEffect(() => {
    setPageIndex(mode === "book" ? 2 : 0);
    setSelected(null);
    setEditingBox(null);
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage || !current) return;
    let cancelled = false;
    const fit = Math.min((stage.clientWidth - 32) / current.width, (stage.clientHeight - 32) / current.height);
    const cssW = Math.max(120, current.width * fit);
    const cssH = Math.max(120, current.height * fit);
    const scale = Math.min(1.5, 1600 / current.width);
    canvas.width = Math.round(current.width * scale);
    canvas.height = Math.round(current.height * scale);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    document.fonts.ready.then(async () => {
      if (cancelled) return;
      await paintPage(ctx, current, {
        ...FONT_MAP,
        ...Object.fromEntries(fontChoices.filter((font) => font.id.startsWith("user-")).map((font) => [font.id, `"${font.id}"`])),
      }, loadImage);
      const box = textBoxes.find((item) => item.id === selected);
      if (box && mode === "sheet" && !picking) {
        ctx.save();
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 3;
        ctx.strokeRect(box.x, box.y, box.w, box.h);
        ctx.fillStyle = theme.accent;
        ctx.fillRect(box.x + box.w - 10, box.y + box.h - 10, 16, 16);
        ctx.beginPath();
        ctx.arc(box.x + box.w / 2, box.y - 18, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [current, selected, textBoxes, theme.accent, fontChoices, mode, picking]);

  function chooseLayout(id: string) {
    const next = getLayout(id);
    setLayoutId(id);
    setParams({ ...LAYOUT_DEFAULTS, splitRatio: next.split === "half" ? 0.5 : 0.32 });
    setPicking(false);
    setTextBoxes((list) => list.length ? list : [presetTitle(next.name, spec.widthPx, spec.heightPx)]);
    setSelected(null);
  }

  function addTextBox(x: number, y: number) {
    const next: TextBox = {
      id: `text-${Date.now()}`,
      text: "双击编辑文字",
      x,
      y,
      w: spec.widthPx * 0.36,
      h: spec.heightPx * 0.08,
      rotation: 0,
      z: textBoxes.length + shapes.length + stickers.length,
      font: "wenkai",
      size: spec.widthPx * 0.028,
      color: theme.ink,
      weight: 500,
      align: "left",
      lineHeight: 1.3,
      opacity: 1,
    };
    setTextBoxes((list) => [...list, next]);
    setSelected(next.id);
    setTool("select");
    setNav("text");
  }

  function updateBox(patch: Partial<TextBox>) {
    if (!selected) return;
    setTextBoxes((list) => list.map((item) => (item.id === selected ? { ...item, ...patch } : item)));
  }

  function addShape(kind: ShapeKind) {
    const next: ShapePlacement = {
      id: `shape-${Date.now()}`,
      kind,
      x: spec.widthPx * 0.3,
      y: spec.heightPx * 0.36,
      w: spec.widthPx * 0.18,
      h: spec.widthPx * 0.12,
      rotation: 0,
      z: stickers.length + shapes.length + textBoxes.length,
      fill: "#F3D2C4",
      stroke: "#8C4A3A",
      strokeWidth: 3,
      opacity: 0.9,
    };
    setShapes((list) => [...list, next]);
    setSelected(next.id);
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

  function pointerPos(event: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * spec.widthPx,
      y: ((event.clientY - rect.top) / rect.height) * spec.heightPx,
    };
  }

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const point = pointerPos(event);
    if (mode === "sheet" && picking) {
      const hit = indexCells(spec.widthPx, spec.heightPx, (mm) => (mm / 25.4) * spec.dpi).find((cell) => point.x >= cell.x && point.x <= cell.x + cell.w && point.y >= cell.y && point.y <= cell.y + cell.h);
      if (hit) chooseLayout(hit.id);
      return;
    }
    if (mode === "book") {
      const link = current?.links.find((area) => point.x >= area.x && point.x <= area.x + area.w && point.y >= area.y && point.y <= area.y + area.h);
      if (link) setPageIndex(link.targetPage);
      return;
    }
    if (tool === "text") {
      addTextBox(point.x, point.y);
      return;
    }
    if (layout.split !== "full") {
      const margin = (Number(params.marginMm ?? 12) / 25.4) * spec.dpi;
      const boxX = margin;
      const boxW = spec.widthPx - margin * 2;
      const boxY = margin;
      const boxH = spec.heightPx - margin * 2;
      const ratio = Number(params.splitRatio ?? 0.32);
      const splitX = layout.split === "right" || layout.split === "mirror" ? boxX + boxW * (1 - ratio) : boxX + boxW * ratio;
      if (Math.abs(point.x - splitX) < 18) {
        drag.current = { id: "split", kind: "split", dx: 0, dy: 0 };
        event.currentTarget.setPointerCapture(event.pointerId);
        return;
      }
      if (layout.split === "cornell" || layout.split === "mirror") {
        const summaryY = boxY + boxH * (1 - Number(params.summaryRatio ?? 0.18));
        if (Math.abs(point.y - summaryY) < 18) {
          drag.current = { id: "summary", kind: "summary", dx: 0, dy: 0 };
          event.currentTarget.setPointerCapture(event.pointerId);
          return;
        }
      }
    }
    const box = [...textBoxes].reverse().find((item) => point.x >= item.x && point.x <= item.x + item.w && point.y >= item.y && point.y <= item.y + item.h);
    if (box) {
      setSelected(box.id);
      if (Math.hypot(point.x - (box.x + box.w / 2), point.y - (box.y - 18)) < 16) {
        drag.current = { id: box.id, kind: "rotate", dx: 0, dy: 0 };
      } else if (point.x > box.x + box.w - 18 && point.y > box.y + box.h - 18) {
        drag.current = { id: box.id, kind: "scale", dx: 0, dy: 0 };
      } else {
        drag.current = { id: box.id, kind: "move", dx: point.x - box.x, dy: point.y - box.y };
      }
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    const hit = [...stickers, ...shapes].reverse().find((item) => point.x >= item.x && point.x <= item.x + item.w && point.y >= item.y && point.y <= item.y + item.h);
    if (!hit) {
      setSelected(null);
      setEditingBox(null);
      return;
    }
    setSelected(hit.id);
    drag.current = { id: hit.id, kind: "move", dx: point.x - hit.x, dy: point.y - hit.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drag.current) return;
    const point = pointerPos(event);
    if (drag.current.kind === "split") {
      const margin = (Number(params.marginMm ?? 12) / 25.4) * spec.dpi;
      const boxW = spec.widthPx - margin * 2;
      const raw = layout.split === "right" || layout.split === "mirror" ? (spec.widthPx - margin - point.x) / boxW : (point.x - margin) / boxW;
      setParams({ ...params, splitRatio: Math.min(0.62, Math.max(0.18, raw)) });
      return;
    }
    if (drag.current.kind === "summary") {
      const margin = (Number(params.marginMm ?? 12) / 25.4) * spec.dpi;
      const boxH = spec.heightPx - margin * 2;
      setParams({ ...params, summaryRatio: Math.min(0.32, Math.max(0.1, (spec.heightPx - margin - point.y) / boxH)) });
      return;
    }
    const { id, kind, dx, dy } = drag.current;
    if (textBoxes.some((item) => item.id === id)) {
      setTextBoxes((list) => list.map((item) => {
        if (item.id !== id) return item;
        if (kind === "scale") return { ...item, w: Math.max(40, point.x - item.x), h: Math.max(24, point.y - item.y) };
        if (kind === "rotate") return { ...item, rotation: Math.round((Math.atan2(point.y - (item.y + item.h / 2), point.x - (item.x + item.w / 2)) * 180) / Math.PI) };
        return { ...item, x: point.x - dx, y: point.y - dy };
      }));
      return;
    }
    setStickers((list) => list.map((item) => (item.id === id ? { ...item, x: point.x - dx, y: point.y - dy } : item)));
    setShapes((list) => list.map((item) => (item.id === id ? { ...item, x: point.x - dx, y: point.y - dy } : item)));
  }

  async function exportCurrent(kind: "pdf" | "png") {
    if (!current) return;
    setBusy(true);
    setStatus(kind === "pdf" ? "正在生成 PDF…" : "正在生成 PNG…");
    const started = performance.now();
    try {
      const templateName = mode === "book" ? title || "整本" : layout.name;
      if (kind === "png") {
        downloadBlob(await pageToPngBlob(current, loadImage), exportFilename(spec.deviceName, templateName, "png"));
      } else {
        const fonts = await loadFonts(customFonts);
        const bytes = await exportPdf({
          pages: mode === "book" ? pages : picking ? [buildSheetPage()] : [current],
          dpi: spec.dpi,
          fonts,
          title: `好纸 ${templateName}`,
          rasterize,
        });
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        downloadBlob(new Blob([copy], { type: "application/pdf" }), exportFilename(spec.deviceName, templateName, "pdf"));
        const seconds = ((performance.now() - started) / 1000).toFixed(1);
        setStatus(`已导出 PDF，${(copy.byteLength / 1024 / 1024).toFixed(2)} MB，用时 ${seconds} 秒。`);
        setBusy(false);
        return;
      }
      setStatus("已导出。导入步骤见教程页。");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "导出失败");
    } finally {
      setBusy(false);
    }
  }

  function buildSheetPage() {
    const page = createPage(spec, theme);
    const stockInfo = getStock(stock);
    page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: stockInfo.color });
    page.ops.push({ t: "texture", kind: stock, intensity: texture, seed: 17 });
    drawLayout(page, layoutId, params);
    textBoxes.forEach((item) => drawTextBox(page, item));
    return finishPage("sheet", layout.name, page, theme.paper);
  }

  function saveCurrent() {
    const entry: SavedConfig = {
      id: `${Date.now()}`,
      name: `${spec.deviceName} · ${mode === "book" ? title : layout.name}`,
      savedAt: new Date().toISOString(),
      deviceId,
      orientation,
      themeId: theme.id,
      mode,
      layoutId,
      params,
      title,
    };
    const next = [entry, ...saved].slice(0, 24);
    setSaved(next);
    localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    setStatus("已收藏到这台设备。");
  }

  const selectedLayerZ = selectedBox?.z ?? selectedShape?.z ?? selectedSticker?.z ?? 0;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="brand">好纸</p>
          <p className="brand-sub">GOODPAPER</p>
        </div>
        <div className="top-actions">
          <Button size="sm" variant={mode === "sheet" ? "default" : "outline"} onClick={() => setMode("sheet")}>单页</Button>
          <Button size="sm" variant={mode === "book" ? "default" : "outline"} onClick={() => setMode("book")}>整本</Button>
          <Button size="sm" variant="outline" onClick={() => setUiTheme((value) => value === "dark" ? "light" : "dark")}>{uiTheme === "dark" ? "浅色" : "深色"}</Button>
          <Button size="sm" variant="ghost" onClick={() => setView(view === "guide" ? "studio" : "guide")}>教程</Button>
          <Button size="sm" variant="ghost" onClick={() => setView(view === "saved" ? "studio" : "saved")}>收藏</Button>
        </div>
        <div className="top-export">
          <Button size="sm" disabled={busy} onClick={() => exportCurrent("pdf")}>导出 PDF</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => exportCurrent("png")}>导出 PNG</Button>
        </div>
      </header>

      {view === "guide" && <div className="side-scroll"><Guide /></div>}
      {view === "saved" && (
        <main className="side-scroll mx-auto max-w-3xl px-4 py-8">
          <h1 className="font-serif text-3xl">收藏与历史</h1>
          {saved.length === 0 && <p className="mt-4 text-sm">还没有收藏。</p>}
          {saved.map((entry) => (
            <button key={entry.id} className="mt-3 flex w-full justify-between rounded-2xl border px-4 py-3 text-left" onClick={() => {
              setDeviceId(entry.deviceId);
              setOrientation(entry.orientation);
              setThemeId(entry.themeId);
              setMode(entry.mode);
              setLayoutId(entry.layoutId);
              setParams(entry.params);
              setTitle(entry.title);
              setPicking(false);
              setView("studio");
            }}>
              <span>{entry.name}</span>
              <span className="text-xs">{new Date(entry.savedAt).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}</span>
            </button>
          ))}
        </main>
      )}

      {view === "studio" && (
        <div className="editor">
          <nav className="rail">
            {([["paper", "纸面"], ["book", "整本"], ["assets", "素材"], ["shapes", "形状"], ["text", "文本"]] as const).map(([id, label]) => (
              <button key={id} className={nav === id ? "active" : ""} onClick={() => { setNav(id); if (id === "text") setTool("text"); else setTool("select"); }}>{label}</button>
            ))}
          </nav>

          <aside className="panel">
            {nav === "paper" && (
              <>
                <p className="panel-title">纸型索引</p>
                <Button size="sm" variant="outline" className="mb-3" onClick={() => { setMode("sheet"); setPicking(true); }}>打开 24 款索引墙</Button>
                <div className="thumb-grid">
                  {LAYOUTS.map((item) => (
                    <button key={item.id} className={layoutId === item.id && !picking ? "thumb active" : "thumb"} onClick={() => { setMode("sheet"); chooseLayout(item.id); }}>
                      <LayoutThumb layoutId={item.id} params={params} theme={theme} stock={stock} />
                      <span>{item.name}</span>
                    </button>
                  ))}
                </div>
                <Field label="设备">
                  <select className="field" value={deviceId} onChange={(event) => setDeviceId(event.target.value)}>
                    {DEVICES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </Field>
                <Field label="主题">
                  <div className="grid grid-cols-1 gap-2">
                    {THEMES.map((item) => (
                      <button key={item.id} onClick={() => { setThemeId(item.id); setCustomTheme(null); }} className={`rounded-xl border px-3 py-2 text-left text-sm ${theme.id === item.id ? "border-[#3a322c]" : "border-[#e3d7c8]"}`}>{item.name}</button>
                    ))}
                  </div>
                  <label className="mt-2 inline-flex h-8 cursor-pointer items-center rounded-lg border px-2 text-xs">
                    导入主题
                    <input type="file" accept="application/json" className="hidden" onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      const { importTheme } = await import("@goodpaper/core");
                      setCustomTheme(importTheme(await file.text()));
                    }} />
                  </label>
                </Field>
              </>
            )}
            {nav === "book" && (
              <>
                <Field label="整本">
                  <Label>封面标题</Label>
                  <Input value={title} onChange={(event) => setTitle(event.target.value)} />
                  <Label className="mt-2">名字</Label>
                  <Input value={owner} onChange={(event) => setOwner(event.target.value)} />
                  <Label className="mt-2">系列名</Label>
                  <Input value={seriesName} onChange={(event) => setSeriesName(event.target.value)} />
                  <Label className="mt-2">章节名</Label>
                  <Input value={chapterName} onChange={(event) => setChapterName(event.target.value)} />
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant={headerAlign === "left" ? "default" : "outline"} onClick={() => setHeaderAlign("left")}>系列名靠左</Button>
                    <Button size="sm" variant={headerAlign === "center" ? "default" : "outline"} onClick={() => setHeaderAlign("center")}>系列名居中</Button>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-sm"><span>印上日期</span><Switch checked={dated} onCheckedChange={setDated} /></div>
                  {dated && <Input className="mt-2" type="number" value={year} onChange={(event) => setYear(Number(event.target.value))} />}
                </Field>
                <Field label="书封">
                  <div className="grid grid-cols-2 gap-1">
                    <button className={`rounded-lg border px-2 py-2 text-xs ${coverLayout === "illustration" ? "border-[#3a322c] bg-[#efe6d8]" : ""}`} onClick={() => { setCoverLayout("illustration"); setMode("book"); setPageIndex(0); }}>插画居中 + 腰封</button>
                    <button className={`rounded-lg border px-2 py-2 text-xs ${coverLayout === "painting" ? "border-[#3a322c] bg-[#efe6d8]" : ""}`} onClick={() => { setCoverLayout("painting"); setMode("book"); setPageIndex(0); }}>名画满版 + 书脊</button>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {[["/covers/bridge.jpg", "日本桥"], ["/covers/lilies.jpg", "睡莲"], ["/covers/starry-night.jpg", "星月夜"], ["/covers/great-wave.jpg", "冲浪里"]].map(([src, name]) => (
                      <button key={src} className="rounded-lg border p-1" onClick={() => setCoverImage(src)}><img src={src} alt={name} className="h-12 w-full object-cover" /><span className="text-[10px]">{name}</span></button>
                    ))}
                  </div>
                  <button className="mt-2 w-full rounded-lg border p-1" onClick={() => setCoverImageBottom("/covers/lilies.jpg")}><img src={coverImageBottom} alt="封面底图" className="h-10 w-full object-cover" /></button>
                  <Input className="mt-2" value={subtitle} onChange={(event) => setSubtitle(event.target.value)} />
                  <Input className="mt-2" value={bandText} onChange={(event) => setBandText(event.target.value)} />
                  <label className="mt-2 block text-xs">书脊色 <input type="color" value={spineColor} onChange={(event) => setSpineColor(event.target.value)} /></label>
                </Field>
                <Field label="页标 Logo">
                  <Slider min={0.06} max={0.18} step={0.01} value={[logoSize]} onValueChange={(value) => setLogoSize(Array.isArray(value) ? value[0] : value)} />
                </Field>
              </>
            )}
            {nav === "assets" && (
              <Field label="素材">
                <div className="grid grid-cols-2 gap-2">
                  {library.map((item) => (
                    <button key={item.id} className="rounded-xl border bg-white p-2" onClick={() => { addSticker(item); setLogoSrc(item.src); }}>
                      <img src={item.src} alt={item.name} className="h-12 w-full object-contain" />
                      <span className="mt-1 block text-xs">{item.name}</span>
                    </button>
                  ))}
                </div>
              </Field>
            )}
            {nav === "shapes" && (
              <Field label="形状">
                <div className="grid grid-cols-3 gap-1">
                  {SHAPE_LIBRARY.map((item) => (
                    <button key={item.kind} className="rounded-lg border px-2 py-2 text-xs" onClick={() => addShape(item.kind)}>{item.name}</button>
                  ))}
                </div>
              </Field>
            )}
            {nav === "text" && (
              <Field label="文本框">
                <p className="text-xs leading-5 text-[#7a6d62]">点「文本框」后，再点纸面任意位置添加。双击文本框即可改字。</p>
                <Button className="mt-2" size="sm" variant={tool === "text" ? "default" : "outline"} onClick={() => { setMode("sheet"); setPicking(false); setTool("text"); }}>文本框</Button>
                <label className="mt-3 flex h-8 cursor-pointer items-center justify-center rounded-lg border border-dashed text-xs">
                  上传字体
                  <input type="file" accept=".ttf,.otf" className="hidden" onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    const bytes = await file.arrayBuffer();
                    const id = `user-${Date.now()}`;
                    await registerFont(id, id, bytes);
                    setCustomFonts((prev) => ({ ...prev, [id]: bytes }));
                    setFontChoices((prev) => [...prev, { id, name: file.name }]);
                  }} />
                </label>
              </Field>
            )}
          </aside>

          <section className="stage" ref={stageRef}>
            <div className="stage-meta">
              <span>{mode === "book" ? `${current?.title} · ${pageIndex + 1}/${pages.length}` : picking ? "纸型索引 / 24 款版式" : layout.name}</span>
              {mode === "book" && (
                <span className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={pageIndex <= 0} onClick={() => setPageIndex((value) => value - 1)}>上一页</Button>
                  <Button size="sm" variant="outline" disabled={pageIndex >= pages.length - 1} onClick={() => setPageIndex((value) => value + 1)}>下一页</Button>
                </span>
              )}
              {mode === "sheet" && !picking && <Button size="sm" variant="outline" onClick={() => setPicking(true)}>返回索引墙</Button>}
              {mode === "sheet" && !picking && <Button size="sm" variant={tool === "text" ? "default" : "outline"} onClick={() => setTool(tool === "text" ? "select" : "text")}>文本框</Button>}
            </div>
            <div className="stage-canvas">
              <canvas
                ref={canvasRef}
                className="paper-shadow"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={() => { drag.current = null; }}
                onDoubleClick={(event) => {
                  if (mode !== "sheet" || picking) return;
                  const point = pointerPos(event);
                  const box = [...textBoxes].reverse().find((item) => point.x >= item.x && point.x <= item.x + item.w && point.y >= item.y && point.y <= item.y + item.h);
                  if (box) {
                    setSelected(box.id);
                    setEditingBox(box.id);
                  }
                }}
              />
              {editingBox && selectedBox && (
                <textarea
                  className="text-editor"
                  autoFocus
                  value={selectedBox.text}
                  onChange={(event) => updateBox({ text: event.target.value })}
                  onBlur={() => setEditingBox(null)}
                />
              )}
            </div>
            {status && <p className="status">{status}</p>}
          </section>

          <aside className="panel inspector">
            {selectedBox ? (
              <Field label="文本框">
                <label className="text-xs">字体</label>
                <select className="field" value={selectedBox.font} onChange={(event) => updateBox({ font: event.target.value })}>
                  {fontChoices.filter((font) => !font.id.endsWith("Bold")).map((font) => <option key={font.id} value={font.id}>{font.name}</option>)}
                </select>
                <label className="mt-2 block text-xs">字号 {Math.round(selectedBox.size)}</label>
                <Slider min={12} max={96} value={[selectedBox.size]} onValueChange={(value) => updateBox({ size: Array.isArray(value) ? value[0] : value })} />
                <label className="mt-2 block text-xs">颜色 <input type="color" value={selectedBox.color} onChange={(event) => updateBox({ color: event.target.value })} /></label>
                <label className="mt-2 block text-xs">粗细</label>
                <div className="flex gap-1">{([400, 500, 600, 700] as const).map((weight) => <button key={weight} className={`rounded border px-2 py-1 text-xs ${selectedBox.weight === weight ? "bg-[#efe6d8]" : ""}`} onClick={() => updateBox({ weight })}>{weight}</button>)}</div>
                <label className="mt-2 block text-xs">对齐</label>
                <div className="flex gap-1">{(["left", "center", "right"] as const).map((align) => <button key={align} className={`rounded border px-2 py-1 text-xs ${selectedBox.align === align ? "bg-[#efe6d8]" : ""}`} onClick={() => updateBox({ align })}>{align === "left" ? "左" : align === "center" ? "中" : "右"}</button>)}</div>
                <label className="mt-2 block text-xs">行距 {selectedBox.lineHeight.toFixed(2)}</label>
                <Slider min={1} max={2.2} step={0.05} value={[selectedBox.lineHeight]} onValueChange={(value) => updateBox({ lineHeight: Array.isArray(value) ? value[0] : value })} />
                <label className="mt-2 block text-xs">透明度 {selectedBox.opacity.toFixed(2)}</label>
                <Slider min={0.15} max={1} step={0.05} value={[selectedBox.opacity]} onValueChange={(value) => updateBox({ opacity: Array.isArray(value) ? value[0] : value })} />
                <label className="mt-2 block text-xs">旋转 {selectedBox.rotation}°</label>
                <Slider min={-180} max={180} value={[selectedBox.rotation]} onValueChange={(value) => updateBox({ rotation: Array.isArray(value) ? value[0] : value })} />
                <div className="mt-3 flex flex-wrap gap-1">
                  <Button size="sm" variant="outline" onClick={() => updateBox({ z: selectedLayerZ + 1 })}>上移</Button>
                  <Button size="sm" variant="outline" onClick={() => updateBox({ z: selectedLayerZ - 1 })}>下移</Button>
                  <Button size="sm" variant="outline" onClick={() => {
                    const copy = { ...selectedBox, id: `text-${Date.now()}`, x: selectedBox.x + 24, y: selectedBox.y + 24, z: selectedBox.z + 1 };
                    setTextBoxes((list) => [...list, copy]);
                    setSelected(copy.id);
                  }}>复制</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setTextBoxes((list) => list.filter((item) => item.id !== selected)); setSelected(null); }}>删除</Button>
                </div>
              </Field>
            ) : selectedShape ? (
              <Field label="形状">
                <label className="text-xs">填充 <input type="color" value={selectedShape.fill} onChange={(event) => setShapes((list) => list.map((item) => item.id === selected ? { ...item, fill: event.target.value } : item))} /></label>
                <Slider className="mt-2" min={-180} max={180} value={[selectedShape.rotation]} onValueChange={(value) => setShapes((list) => list.map((item) => item.id === selected ? { ...item, rotation: Array.isArray(value) ? value[0] : value } : item))} />
                <Button className="mt-2" size="sm" variant="ghost" onClick={() => { setShapes((list) => list.filter((item) => item.id !== selected)); setSelected(null); }}>删除</Button>
              </Field>
            ) : selectedSticker ? (
              <Field label="贴纸">
                <Slider min={40} max={Math.round(spec.widthPx * 0.6)} value={[selectedSticker.w]} onValueChange={(value) => {
                  const w = Array.isArray(value) ? value[0] : value;
                  setStickers((list) => list.map((item) => item.id === selected ? { ...item, w, h: w * (selectedSticker.h / selectedSticker.w) } : item));
                }} />
                <Slider className="mt-2" min={-180} max={180} value={[selectedSticker.rotation]} onValueChange={(value) => setStickers((list) => list.map((item) => item.id === selected ? { ...item, rotation: Array.isArray(value) ? value[0] : value } : item))} />
                <Button className="mt-2" size="sm" variant="ghost" onClick={() => { setStickers((list) => list.filter((item) => item.id !== selected)); setSelected(null); }}>删除</Button>
              </Field>
            ) : (
              <>
                <Field label="纸面参数">
                  <p className="mb-2 text-xs text-[#7a6d62]">使用场景</p>
                  <div className="mb-3 flex flex-wrap gap-1">
                    {USE_SCENES.map((item) => (
                      <button key={item.id} onClick={() => setScene(item.id)} className={`rounded-full px-2 py-1 text-xs ${scene === item.id ? "bg-[#3a322c] text-white" : "bg-[#efe6d8]"}`}>{item.name}</button>
                    ))}
                  </div>
                  <Button size="sm" onClick={() => {
                    const device = DEVICES.find((item) => item.id === deviceId) ?? { family: "paper" as const, kaleido: false };
                    const next = recommendParams(device, scene, layout.ruling === "blank" ? "lined" : layout.ruling, stock);
                    setParams({ ...params, ...next });
                    if (typeof next.texture === "number") setTexture(next.texture);
                  }}>推荐参数</Button>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {PAPER_STOCKS.map((item) => (
                      <button key={item.id} onClick={() => setStock(item.id)} className={`rounded-xl border px-2 py-2 text-left text-xs ${stock === item.id ? "border-[#3a322c] bg-[#efe6d8]" : ""}`}>{item.name}</button>
                    ))}
                  </div>
                  <label className="mt-3 block text-xs">纹理 {texture.toFixed(2)}</label>
                  <Slider min={0} max={1} step={0.05} value={[texture]} onValueChange={(value) => setTexture(Array.isArray(value) ? value[0] : value)} />
                  <label className="mt-3 block text-xs">间距 {Number(params.spacingMm)} mm</label>
                  <Slider min={4} max={14} step={0.5} value={[Number(params.spacingMm)]} onValueChange={(value) => setParams({ ...params, spacingMm: Array.isArray(value) ? value[0] : value })} />
                  <label className="mt-3 block text-xs">边距 {Number(params.marginMm)} mm</label>
                  <Slider min={6} max={22} step={0.5} value={[Number(params.marginMm)]} onValueChange={(value) => setParams({ ...params, marginMm: Array.isArray(value) ? value[0] : value })} />
                  {layout.split !== "full" && (
                    <>
                      <label className="mt-3 block text-xs">分栏比例 {Math.round(Number(params.splitRatio) * 100)}%</label>
                      <Slider min={0.18} max={0.62} step={0.01} value={[Number(params.splitRatio)]} onValueChange={(value) => setParams({ ...params, splitRatio: Array.isArray(value) ? value[0] : value })} />
                    </>
                  )}
                  {(layout.split === "cornell" || layout.split === "mirror") && (
                    <>
                      <label className="mt-3 block text-xs">总结栏 {Math.round(Number(params.summaryRatio) * 100)}%</label>
                      <Slider min={0.1} max={0.32} step={0.01} value={[Number(params.summaryRatio)]} onValueChange={(value) => setParams({ ...params, summaryRatio: Array.isArray(value) ? value[0] : value })} />
                    </>
                  )}
                  <p className="mt-3 text-xs text-[#7a6d62]">分栏线可以直接在纸上拖动。</p>
                </Field>
                <Button variant="secondary" onClick={saveCurrent}>收藏这套</Button>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

function LayoutThumb({ layoutId, params, theme, stock }: { layoutId: string; params: Record<string, ParamValue>; theme: Theme; stock: PaperStockId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const page = createPage({ widthPx: 180, heightPx: 240, dpi: 72, orientation: "portrait", deviceId: "thumb", deviceName: "thumb", kaleido: false }, theme);
    page.rect({ t: "rect", x: 0, y: 0, w: 180, h: 240, fill: getStock(stock).color });
    drawLayoutInBox(page, layoutId, { x: 8, y: 8, w: 164, h: 224 }, { ...params, lineColor: theme.muted });
    const model = finishPage(layoutId, layoutId, page, theme.paper);
    canvas.width = 180;
    canvas.height = 240;
    const ctx = canvas.getContext("2d");
    if (ctx) void paintPage(ctx, model);
  }, [layoutId, params, theme, stock]);
  return <canvas ref={ref} className="thumb-canvas" />;
}

function buildIndexPage(spec: ReturnType<typeof pageSpec>, theme: Theme, stock: PaperStockId, texture: number, params: Record<string, ParamValue>) {
  const page = createPage(spec, theme);
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: getStock(stock).color });
  page.ops.push({ t: "texture", kind: stock, intensity: texture, seed: 17 });
  page.text({ t: "text", x: page.mm(14), y: page.mm(14), text: "纸型索引 / 24 款版式", size: page.mm(4.4), color: theme.ink, font: "sans", weight: 600 });
  for (const cell of indexCells(page.width, page.height, page.mm)) drawLayoutInBox(page, cell.id, cell, { ...params, lineColor: theme.muted });
  const labels = ["01-30", "31-60", "61-90", "91-120", "纸型"];
  const gap = page.mm(2);
  const left = page.mm(12);
  const width = (page.width - left * 2 - gap * 4) / 5;
  const y = page.height - page.mm(16);
  labels.forEach((label, index) => {
    const x = left + index * (width + gap);
    page.rect({ t: "rect", x, y, w: width, h: page.mm(8), fill: index === 4 ? "#D7E4F2" : "#F4F7FB", r: page.mm(1.4) });
    page.text({ t: "text", x: x + width / 2, y: y + page.mm(1.8), text: label, size: page.mm(2.8), color: "#6E8194", font: "sans", align: "center" });
  });
  return finishPage("index", "纸型索引", page, theme.paper);
}

function presetTitle(name: string, width: number, height: number): TextBox {
  return {
    id: "preset-title",
    text: name,
    x: width * 0.08,
    y: height * 0.05,
    w: width * 0.5,
    h: height * 0.06,
    rotation: 0,
    z: 1,
    font: "kuaile",
    size: width * 0.032,
    color: "#8A9A72",
    weight: 500,
    align: "left",
    lineHeight: 1.2,
    opacity: 1,
  };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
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

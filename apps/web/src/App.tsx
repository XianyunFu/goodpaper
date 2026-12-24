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
  type ParamValue,
  type UseScene,
  type StickerPlacement,
  type Theme,
} from "@goodpaper/core";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { downloadBlob, loadFonts, loadImage, rasterize } from "@/lib/assets";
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
  const [title, setTitle] = useState("手账本");
  const [owner, setOwner] = useState("");
  const [year, setYear] = useState(2027);
  const [dated, setDated] = useState(true);
  const [includeDaily, setIncludeDaily] = useState(false);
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
      }, stickers);
    }
    const page = createPage(spec, theme);
    drawPaper(page, paperId, params, stock, texture);
    stickers
      .slice()
      .sort((a, b) => a.z - b.z)
      .forEach((sticker) => {
        page.image({
          t: "image",
          src: sticker.src,
          x: sticker.x,
          y: sticker.y,
          w: sticker.w,
          h: sticker.h,
          rotation: sticker.rotation,
        });
      });
    return [finishPage("sheet", getPaper(paperId).name, page, theme.paper)];
  }, [mode, spec, theme, category, year, dated, title, owner, includeDaily, paperId, params, stickers, stock, texture]);

  const current = pages[Math.min(pageIndex, pages.length - 1)] ?? pages[0];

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
      await paintPage(ctx, current, undefined, loadImage);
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
  }, [current, selected, stickers, theme.accent]);

  function choosePaper(id: string) {
    setPaperId(id);
    setParams({ ...getPaper(id).defaults });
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
    const hit = [...stickers].reverse().find((item) =>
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
    if (!drag.current) return;
    const point = pointerPos(event);
    const { id, dx, dy } = drag.current;
    setStickers((list) => list.map((item) => (item.id === id ? { ...item, x: point.x - dx, y: point.y - dy } : item)));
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
        const fonts = await loadFonts();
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
  const paper = getPaper(paperId);

  return (
    <div className="min-h-svh">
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
            <div className="flex justify-center overflow-auto">
              <canvas
                ref={canvasRef}
                className="paper-shadow max-h-[78vh] w-auto max-w-full bg-white object-contain"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={() => { drag.current = null; }}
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

            <Field label="素材">
              <div className="mb-2 flex flex-wrap gap-1">
                {categories.map((item) => (
                  <button key={item} className={`rounded-full px-2 py-1 text-xs ${stickerFilter === item ? "bg-[#3a322c] text-white" : "bg-[#efe6d8]"}`} onClick={() => setStickerFilter(item)}>{item}</button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {visibleStickers.map((item) => (
                  <button key={item.id} className="rounded-xl border border-[#e3d7c8] bg-white p-2" onClick={() => addSticker(item)}>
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

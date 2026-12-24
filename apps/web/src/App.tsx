import { useEffect, useMemo, useRef, useState } from "react";
import {
  DEVICES,
  EMPTY_FILL,
  FILL_TEXTURES,
  LAYOUTS,
  PAPER_STOCKS,
  SHAPE_LIBRARY,
  THEMES,
  borderBox,
  buildBackPage,
  buildCoverPage,
  buildNotebook,
  createPage,
  drawLayout,
  drawLayoutInBox,
  drawPageBorder,
  drawShape,
  drawTextBox,
  exportFilename,
  exportPdf,
  finishPage,
  getLayout,
  getStock,
  getTheme,
  indexCells,
  layoutGuides,
  layoutRegions,
  pageSpec,
  pageToPngBlob,
  paintPage,
  themeForStock,
  type FillKind,
  type ImageFit,
  type Orientation,
  type PaperStockId,
  type PageModel,
  type ParamValue,
  type RegionFill,
  type ShapeKind,
  type ShapePlacement,
  type StickerPlacement,
  type TextBox,
  type Theme,
} from "@goodpaper/core";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { BUILTIN_FONTS, downloadBlob, loadFonts, loadImage, rasterize, registerFont } from "@/lib/assets";
import { Guide } from "@/Guide";
import {
  GROUP_KEY,
  STUDIO_KEY,
  bookLabel,
  cloneSheet,
  defaultParams,
  defaultSheet,
  expandedCount,
  readGroups,
  readStudio,
  type BookEntry,
  type GroupId,
  type GroupState,
  type SheetConfig,
} from "@/studio";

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
type LineId = "split" | "summary" | "border";
const boot = readStudio();
const bootEntry = boot.book.find((entry) => entry.id === boot.activeBookId);
const bootConfig = bootEntry?.kind === "inner" ? bootEntry.config : boot.drafts[boot.layoutId] ?? defaultSheet(boot.layoutId);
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
  const [layoutId, setLayoutId] = useState(bootConfig.layoutId);
  const [params, setParams] = useState<Record<string, ParamValue>>(() => ({ ...defaultParams(bootConfig.layoutId), ...bootConfig.params }));
  const [stock, setStock] = useState<PaperStockId>(() => bootConfig.stock);
  const [texture, setTexture] = useState(() => bootConfig.texture);
  const [fills, setFills] = useState<Record<string, RegionFill>>(() => bootConfig.fills);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [selectedLine, setSelectedLine] = useState<LineId | null>(null);
  const [groups, setGroups] = useState<GroupState>(() => readGroups());
  const [drafts, setDrafts] = useState<Record<string, SheetConfig>>(() => boot.drafts);
  const [book, setBook] = useState<BookEntry[]>(() => boot.book);
  const [activeBookId, setActiveBookId] = useState<string | null>(() => boot.activeBookId);
  const [addCount, setAddCount] = useState(10);
  const [adding, setAdding] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [dragBookId, setDragBookId] = useState<string | null>(null);
  const [textBoxes, setTextBoxes] = useState<TextBox[]>(() => bootConfig.textBoxes);
  const [shapes, setShapes] = useState<ShapePlacement[]>(() => bootConfig.shapes);
  const [stickers, setStickers] = useState<StickerPlacement[]>(() => bootConfig.stickers);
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
  const [uiTheme, setUiTheme] = useState<"light" | "dark">("light");
  const [pageIndex, setPageIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [library, setLibrary] = useState<StickerItem[]>([]);
  const [status, setStatus] = useState("");
  const [hover, setHover] = useState<"split" | "summary" | "move" | "scale" | "rotate" | null>(null);
  const [dragHint, setDragHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedConfig[]>(() => readSaved());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; kind: "move" | "scale" | "rotate" | "split" | "summary"; dx: number; dy: number; corner?: "nw" | "ne" | "sw" | "se" } | null>(null);

  const theme = themeForStock(customTheme ?? getTheme(themeId), stock);
  const spec = useMemo(() => pageSpec(deviceId, orientation), [deviceId, orientation]);
  const layout = getLayout(layoutId);
  const activeEntry = book.find((entry) => entry.id === activeBookId) ?? null;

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
    if (activeEntry?.kind === "cover") {
      return [buildCoverPage(spec, theme, coverOptions(title, subtitle, owner, bandText, spineColor, coverLayout, coverImage, coverImageBottom, book))];
    }
    if (activeEntry?.kind === "back") {
      return [buildBackPage(spec, theme, { title, seriesName, coverImageBottom })];
    }
    return [renderSheetPage(spec, theme, { layoutId, params, stock, texture, fills, textBoxes, shapes, stickers })];
  }, [mode, picking, spec, theme, year, dated, title, owner, stock, texture, coverLayout, coverImage, coverImageBottom, subtitle, bandText, spineColor, logoSrc, logoSize, chapterName, seriesName, headerAlign, layoutId, params, fills, textBoxes, stickers, shapes, layout.name, activeEntry, book]);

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
    localStorage.setItem(GROUP_KEY, JSON.stringify(groups));
  }, [groups]);

  useEffect(() => {
    const config: SheetConfig = { layoutId, params, stock, texture, fills, textBoxes, shapes, stickers };
    const nextDrafts = !activeBookId && !picking ? { ...drafts, [layoutId]: config } : drafts;
    const nextBook = activeEntry?.kind === "inner" ? book.map((entry) => entry.id === activeBookId ? { ...entry, config } : entry) : book;
    try {
      localStorage.setItem(STUDIO_KEY, JSON.stringify({ layoutId, activeBookId, drafts: nextDrafts, book: nextBook }));
    } catch {
      setStatus("图片太大，这次没能写进本地。");
    }
  }, [layoutId, params, stock, texture, fills, textBoxes, shapes, stickers, drafts, book, activeBookId, activeEntry, picking]);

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
      if (mode === "sheet" && !picking && (!activeEntry || activeEntry.kind === "inner")) {
        const guides = layoutGuides(spec.widthPx, spec.heightPx, layoutId, params, (mm) => (mm / 25.4) * spec.dpi);
        ctx.save();
        if (guides.splitX != null && (hover === "split" || drag.current?.kind === "split")) {
          const y2 = guides.summaryY ?? guides.box.y + guides.box.h;
          const mid = (guides.box.y + y2) / 2;
          ctx.strokeStyle = theme.accent;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(guides.splitX, guides.box.y);
          ctx.lineTo(guides.splitX, y2);
          ctx.stroke();
          drawSplitHandle(ctx, guides.splitX, mid, "ew", theme.accent);
        }
        if (guides.summaryY != null && (hover === "summary" || drag.current?.kind === "summary")) {
          const mid = guides.box.x + guides.box.w / 2;
          ctx.strokeStyle = theme.accent;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(guides.box.x, guides.summaryY);
          ctx.lineTo(guides.box.x + guides.box.w, guides.summaryY);
          ctx.stroke();
          drawSplitHandle(ctx, mid, guides.summaryY, "ns", theme.accent);
        }
        const object = selectedBox ?? selectedShape ?? selectedSticker;
        if (object) drawHandles(ctx, object, theme.accent);
        if (selectedRegion) {
          const region = layoutRegions(spec.widthPx, spec.heightPx, layoutId, params, (mm) => (mm / 25.4) * spec.dpi).find((item) => item.id === selectedRegion);
          if (region) {
            ctx.strokeStyle = theme.accent;
            ctx.lineWidth = 4;
            ctx.strokeRect(region.x, region.y, region.w, region.h);
          }
        }
        if (selectedLine === "border" && params.borderOn !== false) {
          const box = borderBox(spec.widthPx, spec.heightPx, params, (mm) => (mm / 25.4) * spec.dpi);
          ctx.strokeStyle = theme.accent;
          ctx.lineWidth = 5;
          ctx.strokeRect(box.x, box.y, box.w, box.h);
        }
        if (selectedLine === "split" && guides.splitX != null) {
          ctx.strokeStyle = "rgba(47, 111, 237, 0.35)";
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(guides.splitX, guides.box.y);
          ctx.lineTo(guides.splitX, guides.summaryY ?? guides.box.y + guides.box.h);
          ctx.stroke();
        }
        if (selectedLine === "summary" && guides.summaryY != null) {
          ctx.strokeStyle = "rgba(47, 111, 237, 0.35)";
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(guides.box.x, guides.summaryY);
          ctx.lineTo(guides.box.x + guides.box.w, guides.summaryY);
          ctx.stroke();
        }
        if (dragHint) {
          ctx.fillStyle = "rgba(58,50,44,0.88)";
          ctx.fillRect(guides.box.x, guides.box.y - 36, 168, 28);
          ctx.fillStyle = "#fbf7f1";
          ctx.font = "22px sans-serif";
          ctx.fillText(dragHint, guides.box.x + 10, guides.box.y - 16);
        }
        ctx.restore();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [current, selected, selectedBox, selectedShape, selectedSticker, selectedRegion, selectedLine, textBoxes, theme.accent, fontChoices, mode, picking, hover, dragHint, layoutId, params, spec, activeEntry]);

  function snapshot(): SheetConfig {
    return { layoutId, params, stock, texture, fills, textBoxes, shapes, stickers };
  }

  function rememberCurrent() {
    const config = snapshot();
    if (activeEntry?.kind === "inner") {
      setBook((list) => list.map((entry) => entry.id === activeBookId ? { ...entry, config } : entry));
      return;
    }
    if (!picking && !activeBookId) setDrafts((prev) => ({ ...prev, [layoutId]: config }));
  }

  function loadSheet(config: SheetConfig) {
    const next = getLayout(config.layoutId);
    setLayoutId(config.layoutId);
    setParams({ ...defaultParams(config.layoutId), ...config.params });
    setStock(config.stock);
    setTexture(config.texture);
    setFills(config.fills ?? {});
    setTextBoxes(config.textBoxes?.length ? config.textBoxes : [presetTitle(next.name, spec.widthPx, spec.heightPx)]);
    setShapes(config.shapes ?? []);
    setStickers(config.stickers ?? []);
    setSelected(null);
    setSelectedRegion(null);
    setSelectedLine(null);
    setEditingBox(null);
  }

  function chooseLayout(id: string) {
    rememberCurrent();
    setActiveBookId(null);
    setMode("sheet");
    loadSheet(drafts[id] ? cloneSheet(drafts[id]) : defaultSheet(id));
    setPicking(false);
  }

  function openBookEntry(id: string) {
    rememberCurrent();
    const entry = book.find((item) => item.id === id);
    if (!entry) return;
    setActiveBookId(id);
    setMode("sheet");
    setPicking(false);
    if (entry.kind === "inner") loadSheet(cloneSheet(entry.config));
    else {
      setSelected(null);
      setSelectedRegion(null);
      setSelectedLine(null);
    }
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
    if (activeEntry && activeEntry.kind !== "inner") return;
    if (tool === "text") {
      addTextBox(point.x, point.y);
      return;
    }
    const guides = layoutGuides(spec.widthPx, spec.heightPx, layoutId, params, (mm) => (mm / 25.4) * spec.dpi);
    const slop = Math.max(36, spec.widthPx * 0.018);
    const objects = [...textBoxes, ...shapes, ...stickers].sort((a, b) => b.z - a.z);
    const selectedObject = objects.find((item) => item.id === selected);
    if (selectedObject) {
      const handle = hitHandle(point, selectedObject);
      if (handle) {
        drag.current = { id: selectedObject.id, kind: handle.kind, dx: 0, dy: 0, corner: handle.corner };
        event.currentTarget.setPointerCapture(event.pointerId);
        return;
      }
    }
    const hit = objects.find((item) => point.x >= item.x && point.x <= item.x + item.w && point.y >= item.y && point.y <= item.y + item.h);
    if (hit) {
      setSelected(hit.id);
      setSelectedRegion(null);
      setSelectedLine(null);
      drag.current = { id: hit.id, kind: "move", dx: point.x - hit.x, dy: point.y - hit.y };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (guides.splitX != null && Math.abs(point.x - guides.splitX) < slop && point.y > guides.box.y && point.y < (guides.summaryY ?? guides.box.y + guides.box.h)) {
      setSelected(null);
      setSelectedRegion(null);
      setSelectedLine("split");
      drag.current = { id: "split", kind: "split", dx: 0, dy: 0 };
      setDragHint(`分栏 ${Math.round(guides.ratio * 100)}%`);
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (guides.summaryY != null && Math.abs(point.y - guides.summaryY) < slop && point.x > guides.box.x && point.x < guides.box.x + guides.box.w) {
      setSelected(null);
      setSelectedRegion(null);
      setSelectedLine("summary");
      drag.current = { id: "summary", kind: "summary", dx: 0, dy: 0 };
      setDragHint(`总结栏 ${Math.round(guides.summary * 100)}%`);
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (params.borderOn !== false && hitBorder(point, borderBox(spec.widthPx, spec.heightPx, params, (mm) => (mm / 25.4) * spec.dpi), slop)) {
      setSelected(null);
      setSelectedRegion(null);
      setSelectedLine("border");
      setEditingBox(null);
      return;
    }
    const region = [...layoutRegions(spec.widthPx, spec.heightPx, layoutId, params, (mm) => (mm / 25.4) * spec.dpi)].reverse().find((item) => point.x >= item.x && point.x <= item.x + item.w && point.y >= item.y && point.y <= item.y + item.h);
    setSelected(null);
    setEditingBox(null);
    setSelectedLine(null);
    setSelectedRegion(region?.id ?? null);
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const point = pointerPos(event);
    if (!drag.current) {
      updateHover(event.currentTarget, point);
      return;
    }
    if (drag.current.kind === "split") {
      const margin = (Number(params.marginMm ?? 12) / 25.4) * spec.dpi;
      const boxW = spec.widthPx - margin * 2;
      const raw = layout.split === "right" || layout.split === "mirror" ? (spec.widthPx - margin - point.x) / boxW : (point.x - margin) / boxW;
      const splitRatio = Math.min(0.62, Math.max(0.18, raw));
      setParams({ ...params, splitRatio });
      setDragHint(`分栏 ${Math.round(splitRatio * 100)}%`);
      return;
    }
    if (drag.current.kind === "summary") {
      const margin = (Number(params.marginMm ?? 12) / 25.4) * spec.dpi;
      const boxH = spec.heightPx - margin * 2;
      const summaryRatio = Math.min(0.32, Math.max(0.1, (spec.heightPx - margin - point.y) / boxH));
      setParams({ ...params, summaryRatio });
      setDragHint(`总结栏 ${Math.round(summaryRatio * 100)}%`);
      return;
    }
    const { id, kind, dx, dy, corner } = drag.current;
    const resize = (item: { x: number; y: number; w: number; h: number }) => {
      if (corner === "se") return { ...item, w: Math.max(40, point.x - item.x), h: Math.max(24, point.y - item.y) };
      if (corner === "sw") return { ...item, x: Math.min(point.x, item.x + item.w - 40), w: Math.max(40, item.x + item.w - point.x), h: Math.max(24, point.y - item.y) };
      if (corner === "ne") return { ...item, y: Math.min(point.y, item.y + item.h - 24), w: Math.max(40, point.x - item.x), h: Math.max(24, item.y + item.h - point.y) };
      return { ...item, x: Math.min(point.x, item.x + item.w - 40), y: Math.min(point.y, item.y + item.h - 24), w: Math.max(40, item.x + item.w - point.x), h: Math.max(24, item.y + item.h - point.y) };
    };
    if (textBoxes.some((item) => item.id === id)) {
      setTextBoxes((list) => list.map((item) => {
        if (item.id !== id) return item;
        if (kind === "scale") return { ...item, ...resize(item) };
        if (kind === "rotate") return { ...item, rotation: Math.round((Math.atan2(point.y - (item.y + item.h / 2), point.x - (item.x + item.w / 2)) * 180) / Math.PI) };
        return { ...item, x: point.x - dx, y: point.y - dy };
      }));
      return;
    }
    setStickers((list) => list.map((item) => {
      if (item.id !== id) return item;
      if (kind === "scale") return { ...item, ...resize(item) };
      if (kind === "rotate") return { ...item, rotation: Math.round((Math.atan2(point.y - (item.y + item.h / 2), point.x - (item.x + item.w / 2)) * 180) / Math.PI) };
      return { ...item, x: point.x - dx, y: point.y - dy };
    }));
    setShapes((list) => list.map((item) => {
      if (item.id !== id) return item;
      if (kind === "scale") return { ...item, ...resize(item) };
      if (kind === "rotate") return { ...item, rotation: Math.round((Math.atan2(point.y - (item.y + item.h / 2), point.x - (item.x + item.w / 2)) * 180) / Math.PI) };
      return { ...item, x: point.x - dx, y: point.y - dy };
    }));
  }

  function updateHover(canvas: HTMLCanvasElement, point: { x: number; y: number }) {
    if (mode !== "sheet" || picking || (activeEntry && activeEntry.kind !== "inner")) {
      canvas.style.cursor = "default";
      setHover(null);
      return;
    }
    const guides = layoutGuides(spec.widthPx, spec.heightPx, layoutId, params, (mm) => (mm / 25.4) * spec.dpi);
    const slop = Math.max(36, spec.widthPx * 0.018);
    if (guides.splitX != null && Math.abs(point.x - guides.splitX) < slop && point.y > guides.box.y && point.y < (guides.summaryY ?? guides.box.y + guides.box.h)) {
      canvas.style.cursor = "ew-resize";
      setHover("split");
      return;
    }
    if (guides.summaryY != null && Math.abs(point.y - guides.summaryY) < slop && point.x > guides.box.x && point.x < guides.box.x + guides.box.w) {
      canvas.style.cursor = "ns-resize";
      setHover("summary");
      return;
    }
    const object = [selectedBox, selectedShape, selectedSticker].find(Boolean);
    if (object) {
      const handle = hitHandle(point, object);
      if (handle?.kind === "rotate") {
        canvas.style.cursor = "grab";
        setHover("rotate");
        return;
      }
      if (handle?.kind === "scale") {
        canvas.style.cursor = handle.corner === "nw" || handle.corner === "se" ? "nwse-resize" : "nesw-resize";
        setHover("scale");
        return;
      }
      if (point.x >= object.x && point.x <= object.x + object.w && point.y >= object.y && point.y <= object.y + object.h) {
        canvas.style.cursor = "move";
        setHover("move");
        return;
      }
    }
    canvas.style.cursor = tool === "text" ? "crosshair" : "default";
    setHover(null);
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
          originalImage,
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
    if (current && !picking) return current;
    return renderSheetPage(spec, theme, snapshot());
  }

  function assembledPages(entries: BookEntry[]) {
    const models: PageModel[] = [];
    const starts: { label: string; targetPage: number }[] = [];
    for (const entry of entries) {
      const start = models.length;
      if (entry.kind === "cover") {
        models.push(buildCoverPage(spec, theme, coverOptions(title, subtitle, owner, bandText, spineColor, coverLayout, coverImage, coverImageBottom, entries)));
      } else if (entry.kind === "back") {
        models.push(buildBackPage(spec, theme, { title, seriesName, coverImageBottom }));
      } else {
        const page = renderSheetPage(spec, themeForStock(customTheme ?? getTheme(themeId), entry.config.stock), entry.config);
        const copies = Math.max(1, entry.count);
        for (let index = 0; index < copies; index += 1) models.push(page);
        starts.push({ label: `${getLayout(entry.config.layoutId).name} ×${copies}    ${start + 1}`, targetPage: start });
      }
    }
    const coverIndex = entries.findIndex((entry) => entry.kind === "cover");
    if (coverIndex >= 0) {
      models[0] = buildCoverPage(spec, theme, { ...coverOptions(title, subtitle, owner, bandText, spineColor, coverLayout, coverImage, coverImageBottom, entries), contents: starts });
    }
    return models;
  }

  async function exportPages(pagesToExport: PageModel[], templateName: string) {
    setBusy(true);
    setStatus("正在生成 PDF…");
    const started = performance.now();
    try {
      const fonts = await loadFonts(customFonts);
      const bytes = await exportPdf({ pages: pagesToExport, dpi: spec.dpi, fonts, title: `好纸 ${templateName}`, rasterize, originalImage });
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      downloadBlob(new Blob([copy], { type: "application/pdf" }), exportFilename(spec.deviceName, templateName, "pdf"));
      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      setStatus(`已导出 PDF，${pagesToExport.length} 页，${(copy.byteLength / 1024 / 1024).toFixed(2)} MB，用时 ${seconds} 秒。`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "导出失败");
    } finally {
      setBusy(false);
      setExportOpen(false);
    }
  }

  function addCurrentToBook() {
    rememberCurrent();
    const entry: BookEntry = {
      id: `book-${Date.now()}`,
      kind: "inner",
      count: Math.max(1, Math.round(addCount) || 1),
      checked: true,
      config: cloneSheet(snapshot()),
    };
    setBook((list) => {
      const backIndex = list.findIndex((item) => item.kind === "back");
      if (backIndex < 0) return [...list, entry];
      return [...list.slice(0, backIndex), entry, ...list.slice(backIndex)];
    });
    setAdding(false);
    setPicking(true);
    setActiveBookId(null);
    setStatus(`已加入 ${layout.name} ×${entry.count}。可以继续选下一款纸型。`);
  }

  function addSpecial(kind: "cover" | "back") {
    rememberCurrent();
    if (book.some((entry) => entry.kind === kind)) {
      setStatus(kind === "cover" ? "封面已经在笔记本里。" : "结尾页已经在笔记本里。");
      return;
    }
    const entry: BookEntry = { id: `book-${Date.now()}`, kind, count: 1, checked: true, config: defaultSheet(layoutId) };
    setBook((list) => kind === "cover" ? [entry, ...list] : [...list, entry]);
    setStatus(kind === "cover" ? "已加入封面。" : "已加入结尾页。");
  }

  function moveBookEntry(fromId: string, toId: string) {
    setBook((list) => {
      const from = list.findIndex((entry) => entry.id === fromId);
      const to = list.findIndex((entry) => entry.id === toId);
      if (from < 0 || to < 0 || list[from].kind !== "inner" || list[to].kind !== "inner") return list;
      const next = [...list];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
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

  function toggleGroup(key: GroupId) {
    setGroups((current) => ({ ...current, [key]: !current[key] }));
  }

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
          <div className="export-menu">
            <Button size="sm" disabled={busy} onClick={() => setExportOpen((open) => !open)}>导出</Button>
            {exportOpen && (
              <div className="export-pop">
                <button onClick={() => exportCurrent("pdf")}>导出本页</button>
                <button onClick={() => {
                  rememberCurrent();
                  const entries = book.map((entry) => entry.id === activeBookId && entry.kind === "inner" ? { ...entry, config: snapshot() } : entry);
                  if (!entries.length) { setStatus("笔记本还是空的，先把页面加进去。"); setExportOpen(false); return; }
                  void exportPages(assembledPages(entries), title || "整本笔记本");
                }}>导出整本笔记本</button>
                <button onClick={() => {
                  rememberCurrent();
                  const entries = book.filter((entry) => entry.checked).map((entry) => entry.id === activeBookId && entry.kind === "inner" ? { ...entry, config: snapshot() } : entry);
                  if (!entries.length) { setStatus("先勾选要导出的页面。"); setExportOpen(false); return; }
                  void exportPages(assembledPages(entries), "所选页面");
                }}>导出所选页面</button>
                <button onClick={() => exportCurrent("png")}>导出本页 PNG</button>
              </div>
            )}
          </div>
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
            <Field label="设备">
              <select className="field" value={deviceId} onChange={(event) => setDeviceId(event.target.value)}>
                {DEVICES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant={orientation === "portrait" ? "default" : "outline"} onClick={() => setOrientation("portrait")}>竖屏</Button>
                <Button size="sm" variant={orientation === "landscape" ? "default" : "outline"} onClick={() => setOrientation("landscape")}>横屏</Button>
              </div>
              <p className="mt-2 text-xs text-[#7a6d62]">{spec.widthPx} × {spec.heightPx} px</p>
            </Field>
            {nav === "paper" && (
              <>
                <p className="panel-title">纸型索引</p>
                <Button size="sm" variant="outline" className="mb-3" onClick={() => { setMode("sheet"); setPicking(true); }}>打开 24 款索引墙</Button>
                <div className="thumb-grid">
                  {LAYOUTS.map((item) => (
                    <button key={item.id} className={layoutId === item.id && !picking ? "thumb active" : "thumb"} onClick={() => { setMode("sheet"); chooseLayout(item.id); }}>
                      <LayoutThumb layoutId={item.id} theme={theme} stock={stock} />
                      <span>{item.name}</span>
                    </button>
                  ))}
                </div>
                <Field label="素材 / 形状 / 文本">
                  <div className="grid grid-cols-3 gap-1">
                    <Button size="sm" variant="outline" onClick={() => setNav("assets")}>素材</Button>
                    <Button size="sm" variant="outline" onClick={() => setNav("shapes")}>形状</Button>
                    <Button size="sm" variant="outline" onClick={() => { setNav("text"); setTool("text"); }}>文本</Button>
                  </div>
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

          <aside className="page-rail">
            <p className="panel-title">页面列</p>
            <div className="page-rail-actions">
              <button onClick={() => addSpecial("cover")}>封面</button>
              <button onClick={() => addSpecial("back")}>结尾页</button>
            </div>
            {book.length === 0 && <p className="page-empty">还没有页面。做好一页后点「添加到笔记本」。</p>}
            {book.map((entry) => (
              <div
                key={entry.id}
                className={activeBookId === entry.id ? "book-card active" : "book-card"}
                draggable={entry.kind === "inner"}
                onDragStart={() => setDragBookId(entry.id)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => { if (dragBookId) moveBookEntry(dragBookId, entry.id); setDragBookId(null); }}
              >
                <button className="book-open" onClick={() => openBookEntry(entry.id)}>
                  <BookThumb entry={entry} theme={theme} spec={spec} title={title} subtitle={subtitle} owner={owner} bandText={bandText} spineColor={spineColor} coverLayout={coverLayout} coverImage={coverImage} coverImageBottom={coverImageBottom} seriesName={seriesName} book={book} />
                  <span>{bookLabel(entry, getLayout(entry.config.layoutId).name)}</span>
                </button>
                <label className="book-check"><input type="checkbox" checked={entry.checked} onChange={(event) => setBook((list) => list.map((item) => item.id === entry.id ? { ...item, checked: event.target.checked } : item))} />导出</label>
                {entry.kind === "inner" && (
                  <label className="book-count">页数<input type="number" min={1} max={200} value={entry.count} onChange={(event) => setBook((list) => list.map((item) => item.id === entry.id ? { ...item, count: Math.max(1, Number(event.target.value) || 1) } : item))} /></label>
                )}
                <div className="book-ops">
                  <button onClick={() => setBook((list) => {
                    const index = list.findIndex((item) => item.id === entry.id);
                    const copy = { ...entry, id: `book-${Date.now()}`, config: cloneSheet(entry.config) };
                    return [...list.slice(0, index + 1), copy, ...list.slice(index + 1)];
                  })}>复制</button>
                  <button onClick={() => { setBook((list) => list.filter((item) => item.id !== entry.id)); if (activeBookId === entry.id) setActiveBookId(null); }}>删除</button>
                </div>
              </div>
            ))}
            <p className="page-total">展开后 {expandedCount(book)} 页</p>
          </aside>

          <section className="stage" ref={stageRef}>
            <div className="stage-meta">
              <span>{mode === "book" ? `${current?.title} · ${pageIndex + 1}/${pages.length}` : picking ? "纸型索引 / 24 款版式" : activeEntry?.kind === "cover" ? "封面" : activeEntry?.kind === "back" ? "结尾页" : layout.name}</span>
              {mode === "book" && (
                <span className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={pageIndex <= 0} onClick={() => setPageIndex((value) => value - 1)}>上一页</Button>
                  <Button size="sm" variant="outline" disabled={pageIndex >= pages.length - 1} onClick={() => setPageIndex((value) => value + 1)}>下一页</Button>
                </span>
              )}
              {mode === "sheet" && !picking && <Button size="sm" variant="outline" onClick={() => { rememberCurrent(); setActiveBookId(null); setPicking(true); }}>返回索引墙</Button>}
              {mode === "sheet" && !picking && (!activeEntry || activeEntry.kind === "inner") && <Button size="sm" variant={tool === "text" ? "default" : "outline"} onClick={() => setTool(tool === "text" ? "select" : "text")}>文本框</Button>}
              {mode === "sheet" && !picking && (!activeEntry || activeEntry.kind === "inner") && !adding && <Button size="sm" onClick={() => setAdding(true)}>＋ 添加到笔记本</Button>}
              {adding && (
                <span className="add-count">
                  重复页数
                  <input type="number" min={1} max={200} value={addCount} onChange={(event) => setAddCount(Math.max(1, Number(event.target.value) || 1))} />
                  <Button size="sm" onClick={addCurrentToBook}>加入</Button>
                  <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>取消</Button>
                </span>
              )}
            </div>
            <div className="stage-canvas">
              <canvas
                ref={canvasRef}
                className="paper-shadow"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={() => { drag.current = null; setDragHint(""); }}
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
            ) : selectedLine ? (
              <LinePanel
                line={selectedLine}
                params={params}
                themeAccent={theme.accent}
                onChange={setParams}
                onUnify={() => setParams(unifyLines(params, theme))}
                onClose={() => setSelectedLine(null)}
              />
            ) : selectedRegion ? (
              <RegionPanel
                name={layoutRegions(spec.widthPx, spec.heightPx, layoutId, params, (mm) => (mm / 25.4) * spec.dpi).find((item) => item.id === selectedRegion)?.name ?? "区域"}
                fill={fills[selectedRegion] ?? EMPTY_FILL}
                onChange={(fill) => setFills((currentFills) => ({ ...currentFills, [selectedRegion]: fill }))}
                onCopy={() => {
                  const fill = fills[selectedRegion] ?? EMPTY_FILL;
                  const next: Record<string, RegionFill> = { ...fills };
                  for (const region of layoutRegions(spec.widthPx, spec.heightPx, layoutId, params, (mm) => (mm / 25.4) * spec.dpi)) next[region.id] = { ...fill };
                  setFills(next);
                }}
                onClose={() => setSelectedRegion(null)}
              />
            ) : activeEntry && activeEntry.kind !== "inner" ? (
              <GroupCard title="纸张" open={groups.paper} onToggle={() => toggleGroup("paper")}>
                <label className="ctrl-label">封面标题</label>
                <Input value={title} onChange={(event) => setTitle(event.target.value)} />
                <label className="ctrl-label">副标题</label>
                <Input value={subtitle} onChange={(event) => setSubtitle(event.target.value)} />
                <ColorField label="书脊颜色" value={spineColor} onChange={setSpineColor} />
                <p className="ctrl-note">封面目录会在导出整本时链到各段内页。</p>
              </GroupCard>
            ) : (
              <>
                <GroupCard title="纸张" open={groups.paper} onToggle={() => toggleGroup("paper")}>
                  <div className="grid grid-cols-2 gap-2">
                    {PAPER_STOCKS.map((item) => (
                      <button key={item.id} onClick={() => setStock(item.id)} className={`choice ${stock === item.id ? "on" : ""}`}>{item.name}</button>
                    ))}
                  </div>
                  <SliderField label={`纹理强度 ${texture.toFixed(2)}`} min={0} max={1} step={0.05} value={texture} onChange={setTexture} />
                  <SliderField label={`边距 ${Number(params.marginMm)} mm`} min={6} max={22} step={0.5} value={Number(params.marginMm)} onChange={(value) => setParams({ ...params, marginMm: value })} />
                  {layout.ruling !== "blank" && <SliderField label={`间距 ${Number(params.spacingMm)} mm`} min={4} max={14} step={0.5} value={Number(params.spacingMm)} onChange={(value) => setParams({ ...params, spacingMm: value })} />}
                  {layout.split !== "full" && <SliderField label={`分栏比例 ${Math.round(Number(params.splitRatio ?? (layout.split === "half" ? 0.5 : 0.32)) * 100)}%`} min={0.18} max={0.62} step={0.01} value={Number(params.splitRatio ?? (layout.split === "half" ? 0.5 : 0.32))} onChange={(value) => setParams({ ...params, splitRatio: value })} />}
                  {(layout.split === "cornell" || layout.split === "mirror") && <SliderField label={`总结栏比例 ${Math.round(Number(params.summaryRatio) * 100)}%`} min={0.1} max={0.32} step={0.01} value={Number(params.summaryRatio)} onChange={(value) => setParams({ ...params, summaryRatio: value })} />}
                </GroupCard>
                {layout.ruling !== "blank" && (
                  <GroupCard title="线条" open={groups.lines} onToggle={() => toggleGroup("lines")}>
                    <ColorField label={layout.ruling === "dot" ? "点颜色" : "线条颜色"} value={String(params.lineColor || theme.line)} onChange={(value) => setParams({ ...params, lineColor: value })} />
                    <SliderField label={`线宽 ${Number(params.lineWidth).toFixed(1)}`} min={0.6} max={3} step={0.1} value={Number(params.lineWidth)} onChange={(value) => setParams({ ...params, lineWidth: value })} />
                    <ChoiceRow label="线型" value={String(params.lineStyle || "solid")} options={[["solid", "实线"], ["dashed", "虚线"], ["dotted", "点线"]]} onChange={(value) => setParams({ ...params, lineStyle: value })} />
                    <SliderField label={`透明度 ${Number(params.lineOpacity).toFixed(2)}`} min={0.2} max={1} step={0.05} value={Number(params.lineOpacity)} onChange={(value) => setParams({ ...params, lineOpacity: value })} />
                    {layout.ruling === "dot" && <ChoiceRow label="点形" value={String(params.dotShape || "circle")} options={[["circle", "圆点"], ["cross", "十字"], ["square", "小方块"]]} onChange={(value) => setParams({ ...params, dotShape: value })} />}
                  </GroupCard>
                )}
                <GroupCard title="边框" open={groups.border} onToggle={() => toggleGroup("border")}>
                  <div className="switch-row"><span>显示边框</span><Switch checked={params.borderOn !== false} onCheckedChange={(checked) => setParams({ ...params, borderOn: checked })} /></div>
                  <SliderField label={`边框大小 ${Number(params.borderInsetMm ?? 6)} mm`} min={2} max={16} step={0.5} value={Number(params.borderInsetMm ?? 6)} onChange={(value) => setParams({ ...params, borderInsetMm: value })} />
                  <SliderField label={`上边微调 ${Number(params.borderTopMm ?? 0)} mm`} min={-4} max={8} step={0.5} value={Number(params.borderTopMm ?? 0)} onChange={(value) => setParams({ ...params, borderTopMm: value })} />
                  <SliderField label={`右边微调 ${Number(params.borderRightMm ?? 0)} mm`} min={-4} max={8} step={0.5} value={Number(params.borderRightMm ?? 0)} onChange={(value) => setParams({ ...params, borderRightMm: value })} />
                  <SliderField label={`下边微调 ${Number(params.borderBottomMm ?? 0)} mm`} min={-4} max={8} step={0.5} value={Number(params.borderBottomMm ?? 0)} onChange={(value) => setParams({ ...params, borderBottomMm: value })} />
                  <SliderField label={`左边微调 ${Number(params.borderLeftMm ?? 0)} mm`} min={-4} max={8} step={0.5} value={Number(params.borderLeftMm ?? 0)} onChange={(value) => setParams({ ...params, borderLeftMm: value })} />
                  <ColorField label="边框颜色" value={String(params.borderColor || "#C4A48A")} onChange={(value) => setParams({ ...params, borderColor: value })} />
                  <SliderField label={`边框粗细 ${Number(params.borderWidth ?? 1.4).toFixed(1)}`} min={0.6} max={4} step={0.1} value={Number(params.borderWidth ?? 1.4)} onChange={(value) => setParams({ ...params, borderWidth: value })} />
                  <SliderField label={`圆角半径 ${Number(params.borderRadiusMm ?? 3.5).toFixed(1)} mm`} min={0} max={12} step={0.5} value={Number(params.borderRadiusMm ?? 3.5)} onChange={(value) => setParams({ ...params, borderRadiusMm: value })} />
                  <ChoiceRow label="边框线型" value={String(params.borderStyle || "solid")} options={[["solid", "实线"], ["dashed", "虚线"], ["dotted", "点线"]]} onChange={(value) => setParams({ ...params, borderStyle: value })} />
                  <SliderField label={`边框透明度 ${Number(params.borderOpacity ?? 0.95).toFixed(2)}`} min={0.2} max={1} step={0.05} value={Number(params.borderOpacity ?? 0.95)} onChange={(value) => setParams({ ...params, borderOpacity: value })} />
                </GroupCard>
                {layout.split !== "full" && (
                  <GroupCard title="分隔线" open={groups.dividers} onToggle={() => toggleGroup("dividers")}>
                    <ColorField label="分隔线颜色" value={String(params.splitColor || theme.accent)} onChange={(value) => setParams({ ...params, splitColor: value })} />
                    <SliderField label={`分隔线粗细 ${Number(params.splitWidth ?? 1.4).toFixed(1)}`} min={0.6} max={4} step={0.1} value={Number(params.splitWidth ?? 1.4)} onChange={(value) => setParams({ ...params, splitWidth: value })} />
                    <ChoiceRow label="分隔线线型" value={String(params.splitStyle || "solid")} options={[["solid", "实线"], ["dashed", "虚线"], ["dotted", "点线"]]} onChange={(value) => setParams({ ...params, splitStyle: value })} />
                    <SliderField label={`分隔线透明度 ${Number(params.splitOpacity ?? 0.95).toFixed(2)}`} min={0.2} max={1} step={0.05} value={Number(params.splitOpacity ?? 0.95)} onChange={(value) => setParams({ ...params, splitOpacity: value })} />
                    {(layout.split === "cornell" || layout.split === "mirror") && (
                      <>
                        <ColorField label="总结栏线颜色" value={String(params.summaryColor || theme.accent)} onChange={(value) => setParams({ ...params, summaryColor: value })} />
                        <SliderField label={`总结栏线粗细 ${Number(params.summaryWidth ?? 1.4).toFixed(1)}`} min={0.6} max={4} step={0.1} value={Number(params.summaryWidth ?? 1.4)} onChange={(value) => setParams({ ...params, summaryWidth: value })} />
                        <ChoiceRow label="总结栏线线型" value={String(params.summaryStyle || "solid")} options={[["solid", "实线"], ["dashed", "虚线"], ["dotted", "点线"]]} onChange={(value) => setParams({ ...params, summaryStyle: value })} />
                        <SliderField label={`总结栏线透明度 ${Number(params.summaryOpacity ?? 0.95).toFixed(2)}`} min={0.2} max={1} step={0.05} value={Number(params.summaryOpacity ?? 0.95)} onChange={(value) => setParams({ ...params, summaryOpacity: value })} />
                      </>
                    )}
                    <Button className="mt-2" size="sm" variant="outline" onClick={() => setParams(unifyLines(params, theme))}>全部线条统一</Button>
                  </GroupCard>
                )}
                <GroupCard title="填充" open={groups.fill || Boolean(selectedRegion)} onToggle={() => toggleGroup("fill")}>
                  <p className="ctrl-note">点纸面上的区域，就可以给这一块填色、纹理或图片。每款纸型的填充分开保存。</p>
                </GroupCard>
                <GroupCard title="主题" open={groups.theme} onToggle={() => toggleGroup("theme")}>
                  <div className="grid grid-cols-1 gap-2">
                    {THEMES.map((item) => (
                      <button key={item.id} onClick={() => { setThemeId(item.id); setCustomTheme(null); }} className={`choice ${theme.id === item.id ? "on" : ""}`}>{item.name}</button>
                    ))}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => downloadBlob(new Blob([JSON.stringify({ ...theme, fills, layoutParams: params }, null, 2)], { type: "application/json" }), `好纸-主题-${theme.name}.json`)}>导出主题</Button>
                    <label className="inline-flex h-7 cursor-pointer items-center rounded-lg border border-[#e3d7c8] px-2 text-xs">
                      导入主题
                      <input type="file" accept="application/json" className="hidden" onChange={async (event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        const raw = await file.text();
                        const parsed = JSON.parse(raw) as { fills?: Record<string, RegionFill>; layoutParams?: Record<string, ParamValue> };
                        const { importTheme } = await import("@goodpaper/core");
                        setCustomTheme(importTheme(raw));
                        if (parsed.fills) setFills(parsed.fills);
                        if (parsed.layoutParams) setParams({ ...defaultParams(layoutId), ...parsed.layoutParams });
                      }} />
                    </label>
                  </div>
                </GroupCard>
                <Button size="sm" variant="outline" onClick={() => { setParams(defaultParams(layoutId)); setTexture(0.4); setFills({}); }}>恢复默认</Button>
                <Button className="mt-2" variant="secondary" onClick={saveCurrent}>收藏这套</Button>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

function LayoutThumb({ layoutId, theme, stock }: { layoutId: string; theme: Theme; stock: PaperStockId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const page = createPage({ widthPx: 180, heightPx: 240, dpi: 72, orientation: "portrait", deviceId: "thumb", deviceName: "thumb", kaleido: false }, theme);
    page.rect({ t: "rect", x: 0, y: 0, w: 180, h: 240, fill: getStock(stock).color });
    drawLayoutInBox(page, layoutId, { x: 8, y: 8, w: 164, h: 224 });
    const model = finishPage(layoutId, layoutId, page, theme.paper);
    canvas.width = 180;
    canvas.height = 240;
    const ctx = canvas.getContext("2d");
    if (ctx) void paintPage(ctx, model);
  }, [layoutId, theme, stock]);
  return <canvas ref={ref} className="thumb-canvas" />;
}

function buildIndexPage(spec: ReturnType<typeof pageSpec>, theme: Theme, stock: PaperStockId, texture: number, _params: Record<string, ParamValue>) {
  const page = createPage(spec, theme);
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: getStock(stock).color });
  page.ops.push({ t: "texture", kind: stock, intensity: texture, seed: 17 });
  for (const cell of indexCells(page.width, page.height, page.mm, 12)) drawLayoutInBox(page, cell.id, cell);
  return finishPage("index", "纸型索引", page, theme.paper);
}

function hitHandle(point: { x: number; y: number }, box: { x: number; y: number; w: number; h: number }) {
  if (Math.hypot(point.x - (box.x + box.w / 2), point.y - (box.y - 18)) < 14) return { kind: "rotate" as const };
  const corners = [
    { corner: "nw" as const, x: box.x, y: box.y },
    { corner: "ne" as const, x: box.x + box.w, y: box.y },
    { corner: "sw" as const, x: box.x, y: box.y + box.h },
    { corner: "se" as const, x: box.x + box.w, y: box.y + box.h },
  ];
  const hit = corners.find((corner) => Math.hypot(point.x - corner.x, point.y - corner.y) < 16);
  return hit ? { kind: "scale" as const, corner: hit.corner } : null;
}

function drawSplitHandle(ctx: CanvasRenderingContext2D, x: number, y: number, axis: "ew" | "ns", color: string) {
  ctx.save();
  ctx.fillStyle = "#fffdf8";
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  if (axis === "ew") {
    ctx.beginPath();
    ctx.roundRect(x - 9, y - 22, 18, 44, 8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 28, y);
    ctx.lineTo(x - 16, y - 8);
    ctx.moveTo(x - 28, y);
    ctx.lineTo(x - 16, y + 8);
    ctx.moveTo(x + 28, y);
    ctx.lineTo(x + 16, y - 8);
    ctx.moveTo(x + 28, y);
    ctx.lineTo(x + 16, y + 8);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.roundRect(x - 22, y - 9, 44, 18, 8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 28);
    ctx.lineTo(x - 8, y - 16);
    ctx.moveTo(x, y - 28);
    ctx.lineTo(x + 8, y - 16);
    ctx.moveTo(x, y + 28);
    ctx.lineTo(x - 8, y + 16);
    ctx.moveTo(x, y + 28);
    ctx.lineTo(x + 8, y + 16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHandles(ctx: CanvasRenderingContext2D, box: { x: number; y: number; w: number; h: number }, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(box.x, box.y, box.w, box.h);
  ctx.fillStyle = "#fffdf8";
  [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]].forEach(([x, y]) => {
    ctx.fillRect(x - 6, y - 6, 12, 12);
    ctx.strokeRect(x - 6, y - 6, 12, 12);
  });
  ctx.beginPath();
  ctx.moveTo(box.x + box.w / 2, box.y);
  ctx.lineTo(box.x + box.w / 2, box.y - 18);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(box.x + box.w / 2, box.y - 18, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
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

function renderSheetPage(spec: ReturnType<typeof pageSpec>, theme: Theme, config: SheetConfig) {
  const page = createPage(spec, theme);
  const stockInfo = getStock(config.stock);
  page.rect({ t: "rect", x: 0, y: 0, w: page.width, h: page.height, fill: stockInfo.color });
  page.ops.push({ t: "texture", kind: config.stock, intensity: config.texture, seed: 17 });
  drawLayout(page, config.layoutId, config.params, config.fills);
  drawPageBorder(page, config.params);
  [...config.textBoxes.map((item) => ({ z: item.z, draw: () => drawTextBox(page, item) })), ...config.stickers.map((item) => ({ z: item.z, draw: () => page.image({ t: "image", src: item.src, x: item.x, y: item.y, w: item.w, h: item.h, rotation: item.rotation }) })), ...config.shapes.map((item) => ({ z: item.z, draw: () => drawShape(page, item) }))]
    .sort((a, b) => a.z - b.z)
    .forEach((item) => item.draw());
  return finishPage(config.layoutId, getLayout(config.layoutId).name, page, theme.paper);
}

function coverOptions(title: string, subtitle: string, owner: string, bandText: string, spineColor: string, coverLayout: "illustration" | "painting", coverImage: string, coverImageBottom: string, book: BookEntry[]) {
  return {
    title,
    subtitle,
    owner,
    bandText,
    spineColor,
    coverLayout,
    coverImage,
    coverImageBottom,
    contents: book.filter((entry) => entry.kind === "inner").map((entry) => ({ label: bookLabel(entry, getLayout(entry.config.layoutId).name), targetPage: 0 })),
  };
}

function BookThumb(props: {
  entry: BookEntry;
  theme: Theme;
  spec: ReturnType<typeof pageSpec>;
  title: string;
  subtitle: string;
  owner: string;
  bandText: string;
  spineColor: string;
  coverLayout: "illustration" | "painting";
  coverImage: string;
  coverImageBottom: string;
  seriesName: string;
  book: BookEntry[];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const model = props.entry.kind === "cover"
      ? buildCoverPage(props.spec, props.theme, coverOptions(props.title, props.subtitle, props.owner, props.bandText, props.spineColor, props.coverLayout, props.coverImage, props.coverImageBottom, props.book))
      : props.entry.kind === "back"
        ? buildBackPage(props.spec, props.theme, { title: props.title, seriesName: props.seriesName, coverImageBottom: props.coverImageBottom })
        : renderSheetPage(props.spec, themeForStock(props.theme, props.entry.config.stock), props.entry.config);
    canvas.width = 90;
    canvas.height = 120;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const scale = Math.min(90 / model.width, 120 / model.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    void paintPage(ctx, model, FONT_MAP, loadImage);
  }, [props.entry, props.theme, props.spec, props.title, props.coverImage, props.coverImageBottom, props.book]);
  return <canvas ref={ref} className="book-thumb" />;
}

function GroupCard({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <section className="group-card">
      <button className="accordion-title" onClick={onToggle} aria-expanded={open}>
        <span>{title}</span>
        <span aria-hidden="true">{open ? "▾" : "▸"}</span>
      </button>
      {open && <div className="group-body">{children}</div>}
    </section>
  );
}

function SliderField({ label, min, max, step, value, onChange }: { label: string; min: number; max: number; step: number; value: number; onChange: (value: number) => void }) {
  return (
    <label className="ctrl">
      <span className="ctrl-label">{label}</span>
      <Slider min={min} max={max} step={step} value={[value]} onValueChange={(next) => onChange(Array.isArray(next) ? next[0] : next)} />
    </label>
  );
}

function ChoiceRow({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (value: string) => void }) {
  return (
    <div className="ctrl">
      <span className="ctrl-label">{label}</span>
      <div className="choice-row">
        {options.map(([id, name]) => <button key={id} className={`chip ${value === id ? "on" : ""}`} onClick={() => onChange(id)}>{name}</button>)}
      </div>
    </div>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const hex = value.startsWith("#") ? value : "#C4A48A";
  return (
    <div className="ctrl color-field">
      <span className="ctrl-label">{label}</span>
      <button type="button" className="color-trigger" onClick={() => setOpen((current) => !current)}>
        <i style={{ background: hex }} />
        <span>{hex.toUpperCase()}</span>
      </button>
      {open && (
        <div className="color-pop">
          <input type="color" value={hex} onChange={(event) => onChange(event.target.value)} />
          <input className="field" value={hex} onChange={(event) => { if (/^#[0-9a-fA-F]{6}$/.test(event.target.value)) onChange(event.target.value); }} />
          <div className="swatch-row">
            {["#C4A48A", "#8A9A72", "#C46B7A", "#5E7F8C", "#E7C7B4", "#6E8B74"].map((color) => (
              <button key={color} type="button" className="swatch" style={{ background: color }} onClick={() => onChange(color)} aria-label={color} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function hitBorder(point: { x: number; y: number }, box: { x: number; y: number; w: number; h: number }, slop: number) {
  const inside = point.x >= box.x - slop && point.x <= box.x + box.w + slop && point.y >= box.y - slop && point.y <= box.y + box.h + slop;
  const nearX = Math.abs(point.x - box.x) < slop || Math.abs(point.x - (box.x + box.w)) < slop;
  const nearY = Math.abs(point.y - box.y) < slop || Math.abs(point.y - (box.y + box.h)) < slop;
  return inside && (nearX || nearY);
}

function unifyLines(params: Record<string, ParamValue>, theme: Theme) {
  const color = String(params.lineColor || theme.line);
  const width = Number(params.lineWidth ?? 1.1);
  const style = String(params.lineStyle || "solid");
  const opacity = Number(params.lineOpacity ?? 0.9);
  return {
    ...params,
    splitColor: color,
    splitWidth: width,
    splitStyle: style,
    splitOpacity: opacity,
    summaryColor: color,
    summaryWidth: width,
    summaryStyle: style,
    summaryOpacity: opacity,
    borderColor: color,
    borderWidth: width,
    borderStyle: style,
    borderOpacity: opacity,
  };
}

async function originalImage(src: string) {
  const bytes = src.startsWith("data:")
    ? Uint8Array.from(atob(src.split(",")[1] || ""), (ch) => ch.charCodeAt(0))
    : new Uint8Array(await (await fetch(src)).arrayBuffer());
  const png = bytes[0] === 0x89 && bytes[1] === 0x50;
  const jpg = bytes[0] === 0xff && bytes[1] === 0xd8;
  if (png || jpg) return bytes;
  const image = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法读取原图");
  ctx.drawImage(image, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("原图导出失败");
  return new Uint8Array(await blob.arrayBuffer());
}

function LinePanel({ line, params, themeAccent, onChange, onUnify, onClose }: {
  line: LineId;
  params: Record<string, ParamValue>;
  themeAccent: string;
  onChange: (params: Record<string, ParamValue>) => void;
  onUnify: () => void;
  onClose: () => void;
}) {
  const colorKey = line === "border" ? "borderColor" : line === "summary" ? "summaryColor" : "splitColor";
  const widthKey = line === "border" ? "borderWidth" : line === "summary" ? "summaryWidth" : "splitWidth";
  const styleKey = line === "border" ? "borderStyle" : line === "summary" ? "summaryStyle" : "splitStyle";
  const opacityKey = line === "border" ? "borderOpacity" : line === "summary" ? "summaryOpacity" : "splitOpacity";
  const label = line === "border" ? "边框颜色" : line === "summary" ? "总结栏线颜色" : "分隔线颜色";
  const fallback = line === "border" ? "#C4A48A" : themeAccent;
  return (
    <Field label={line === "border" ? "边框线" : line === "summary" ? "总结栏线" : "分隔线"}>
      <ColorField label={label} value={String(params[colorKey] || fallback)} onChange={(value) => onChange({ ...params, [colorKey]: value })} />
      <SliderField label={`粗细 ${Number(params[widthKey] ?? 1.4).toFixed(1)}`} min={0.6} max={4} step={0.1} value={Number(params[widthKey] ?? 1.4)} onChange={(value) => onChange({ ...params, [widthKey]: value })} />
      <ChoiceRow label="线型" value={String(params[styleKey] || "solid")} options={[["solid", "实线"], ["dashed", "虚线"], ["dotted", "点线"]]} onChange={(value) => onChange({ ...params, [styleKey]: value })} />
      <SliderField label={`透明度 ${Number(params[opacityKey] ?? 0.95).toFixed(2)}`} min={0.2} max={1} step={0.05} value={Number(params[opacityKey] ?? 0.95)} onChange={(value) => onChange({ ...params, [opacityKey]: value })} />
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="outline" onClick={onUnify}>全部线条统一</Button>
        <Button size="sm" variant="ghost" onClick={onClose}>取消选中</Button>
      </div>
    </Field>
  );
}

function RegionPanel({ name, fill, onChange, onCopy, onClose }: {
  name: string;
  fill: RegionFill;
  onChange: (fill: RegionFill) => void;
  onCopy: () => void;
  onClose: () => void;
}) {
  return (
    <Field label="区域">
      <p className="text-sm">{name}</p>
      <p className="mt-3 text-xs text-[#7a6d62]">填充</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {([["none", "无填充"], ["color", "纯色填充"], ["texture", "纹理填充"], ["image", "图片填充"]] as [FillKind, string][]).map(([id, label]) => (
          <button key={id} className={`rounded-full px-2 py-1 text-xs ${fill.kind === id ? "bg-[#3a322c] text-white" : "bg-[#efe6d8]"}`} onClick={() => onChange({ ...fill, kind: id })}>{label}</button>
        ))}
      </div>
      {fill.kind === "color" && (
        <ColorField label="填充颜色" value={fill.color} onChange={(value) => onChange({ ...fill, color: value })} />
      )}
      {fill.kind === "texture" && (
        <div className="mt-3 grid grid-cols-2 gap-1">
          {FILL_TEXTURES.map((item) => (
            <button key={item.id} className={`rounded-lg border px-2 py-2 text-xs ${fill.texture === item.id ? "border-[#3a322c] bg-[#efe6d8]" : ""}`} onClick={() => onChange({ ...fill, texture: item.id })}>{item.name}</button>
          ))}
        </div>
      )}
      {fill.kind === "texture" && (
        <>
          <label className="mt-3 block text-xs">纹理强度 {fill.textureIntensity.toFixed(2)}</label>
          <Slider min={0.1} max={1} step={0.05} value={[fill.textureIntensity]} onValueChange={(value) => onChange({ ...fill, textureIntensity: Array.isArray(value) ? value[0] : value })} />
        </>
      )}
      {fill.kind === "image" && (
        <>
          <label className="mt-3 flex h-8 cursor-pointer items-center justify-center rounded-lg border border-dashed text-xs">
            上传图片
            <input type="file" accept="image/*" className="hidden" onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => onChange({ ...fill, kind: "image", imageSrc: String(reader.result || "") });
              reader.readAsDataURL(file);
            }} />
          </label>
          <div className="mt-2 flex gap-1">
            {([["cover", "铺满"], ["tile", "平铺"], ["center", "居中"]] as [ImageFit, string][]).map(([id, label]) => (
              <button key={id} className={`rounded-full px-2 py-1 text-xs ${fill.imageFit === id ? "bg-[#3a322c] text-white" : "bg-[#efe6d8]"}`} onClick={() => onChange({ ...fill, imageFit: id })}>{label}</button>
            ))}
          </div>
        </>
      )}
      {fill.kind !== "none" && (
        <>
          <label className="mt-3 block text-xs">透明度 {fill.opacity.toFixed(2)}</label>
          <Slider min={0.1} max={1} step={0.05} value={[fill.opacity]} onValueChange={(value) => onChange({ ...fill, opacity: Array.isArray(value) ? value[0] : value })} />
        </>
      )}
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="outline" onClick={onCopy}>复制填充到其他区域</Button>
        <Button size="sm" variant="ghost" onClick={onClose}>取消选中</Button>
      </div>
    </Field>
  );
}

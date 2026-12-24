import type { DevicePreset, PaperStockId, ParamValue, UseScene } from "./types";

export const USE_SCENES: { id: UseScene; name: string }[] = [
  { id: "student", name: "学生" },
  { id: "kaoyan", name: "考研" },
  { id: "teacher", name: "教师" },
  { id: "office", name: "上班族" },
  { id: "journal", name: "手账" },
  { id: "drawing", name: "绘画" },
];

const SCENE_BASE: Record<UseScene, { spacingMm: number; lineWidth: number; opacity: number }> = {
  student: { spacingMm: 8, lineWidth: 1.1, opacity: 0.9 },
  kaoyan: { spacingMm: 7, lineWidth: 1, opacity: 0.82 },
  teacher: { spacingMm: 8.5, lineWidth: 1.2, opacity: 0.92 },
  office: { spacingMm: 7.5, lineWidth: 1, opacity: 0.88 },
  journal: { spacingMm: 5.5, lineWidth: 1.3, opacity: 0.78 },
  drawing: { spacingMm: 10, lineWidth: 0.8, opacity: 0.55 },
};

export function deviceTone(device: Pick<DevicePreset, "family" | "kaleido">): "ipad" | "eink-color" | "eink-mono" {
  if (device.family !== "eink") return "ipad";
  return device.kaleido ? "eink-color" : "eink-mono";
}

export function recommendParams(
  device: Pick<DevicePreset, "family" | "kaleido">,
  scene: UseScene,
  paperId: string,
  stock: PaperStockId,
): Record<string, ParamValue> {
  const base = SCENE_BASE[scene];
  const tone = deviceTone(device);
  let spacingMm = base.spacingMm;
  let lineWidth = base.lineWidth;
  let opacity = base.opacity;
  let lineColor = "";
  if (paperId === "dot") spacingMm = Math.min(spacingMm, 6);
  if (paperId === "grid") spacingMm = Math.min(spacingMm, 7);
  if (tone === "eink-color") {
    lineWidth = Math.max(0.8, lineWidth - 0.2);
    lineColor = stock === "dark" ? "#E7DCCA" : "#3A3A3A";
    opacity = Math.min(1, opacity + 0.06);
  } else if (tone === "eink-mono") {
    lineWidth = lineWidth + 0.15;
    lineColor = stock === "dark" ? "#F0E6D8" : "#2C2C2C";
    opacity = 1;
  } else if (stock === "dark") {
    lineColor = "#E4D8C8";
  } else if (stock === "kraft") {
    lineColor = "#6E5438";
  }
  return {
    spacingMm,
    lineWidth,
    lineOpacity: opacity,
    lineColor,
    lineStyle: scene === "drawing" ? "dotted" : "solid",
    dotShape: scene === "drawing" ? "cross" : "circle",
    texture: tone === "ipad" ? 0.45 : 0.22,
  };
}

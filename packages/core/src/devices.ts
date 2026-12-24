import type { DevicePreset, Orientation, PageSpec } from "./types";

function mmFromPx(px: number, dpi: number): number {
  return Math.round((px / dpi) * 25.4 * 10) / 10;
}

function device(
  partial: Omit<DevicePreset, "widthMm" | "heightMm">,
): DevicePreset {
  return {
    ...partial,
    widthMm: mmFromPx(partial.widthPx, partial.dpi),
    heightMm: mmFromPx(partial.heightPx, partial.dpi),
  };
}

export const DEVICES: DevicePreset[] = [
  device({ id: "ipad-pro-13", name: "iPad Pro 13\"", family: "ipad", widthPx: 2064, heightPx: 2752, dpi: 264 }),
  device({ id: "ipad-pro-11", name: "iPad Pro 11\"", family: "ipad", widthPx: 1668, heightPx: 2420, dpi: 264 }),
  device({ id: "ipad-air-13", name: "iPad Air 13\"", family: "ipad", widthPx: 2048, heightPx: 2732, dpi: 264 }),
  device({ id: "ipad-air-11", name: "iPad Air 11\"", family: "ipad", widthPx: 1640, heightPx: 2360, dpi: 264 }),
  device({ id: "ipad-mini-83", name: "iPad mini 8.3\"", family: "ipad", widthPx: 1488, heightPx: 2266, dpi: 326 }),
  device({ id: "ipad-97", name: "iPad 9.7\"", family: "ipad", widthPx: 1536, heightPx: 2048, dpi: 264 }),
  device({
    id: "boox-t10c",
    name: "文石 T10C",
    family: "eink",
    widthPx: 1860,
    heightPx: 2480,
    dpi: 300,
    kaleido: true,
    note: "Kaleido 3，黑白 300 ppi，彩色 150 ppi",
  }),
  device({ id: "boox-go-103", name: "文石 Go 10.3", family: "eink", widthPx: 1860, heightPx: 2480, dpi: 300 }),
  device({ id: "boox-note-air3", name: "文石 Note Air3", family: "eink", widthPx: 1404, heightPx: 1872, dpi: 227 }),
  device({ id: "boox-note-max", name: "文石 Note Max", family: "eink", widthPx: 2400, heightPx: 3200, dpi: 300 }),
  device({ id: "remarkable-2", name: "reMarkable 2", family: "eink", widthPx: 1404, heightPx: 1872, dpi: 226 }),
  device({ id: "paper-a4", name: "A4", family: "paper", widthPx: 2480, heightPx: 3508, dpi: 300 }),
  device({ id: "paper-a5", name: "A5", family: "paper", widthPx: 1748, heightPx: 2480, dpi: 300 }),
  device({ id: "paper-letter", name: "Letter", family: "paper", widthPx: 2550, heightPx: 3300, dpi: 300 }),
];

export function getDevice(id: string): DevicePreset {
  return DEVICES.find((item) => item.id === id) ?? DEVICES[0];
}

export function pageSpec(
  deviceId: string,
  orientation: Orientation,
  custom?: { widthPx: number; heightPx: number; dpi: number; name?: string },
): PageSpec {
  if (deviceId === "custom" && custom) {
    const portrait = custom.heightPx >= custom.widthPx;
    const widthPx = orientation === "portrait"
      ? (portrait ? custom.widthPx : custom.heightPx)
      : (portrait ? custom.heightPx : custom.widthPx);
    const heightPx = orientation === "portrait"
      ? (portrait ? custom.heightPx : custom.widthPx)
      : (portrait ? custom.widthPx : custom.heightPx);
    return {
      widthPx,
      heightPx,
      dpi: custom.dpi,
      orientation,
      deviceId: "custom",
      deviceName: custom.name || "自定义",
      kaleido: false,
    };
  }

  const preset = getDevice(deviceId);
  const swap = orientation === "landscape";
  return {
    widthPx: swap ? preset.heightPx : preset.widthPx,
    heightPx: swap ? preset.widthPx : preset.heightPx,
    dpi: preset.dpi,
    orientation,
    deviceId: preset.id,
    deviceName: preset.name,
    kaleido: Boolean(preset.kaleido),
  };
}

export function pxToPt(px: number, dpi: number): number {
  return (px * 72) / dpi;
}

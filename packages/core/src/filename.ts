export function exportFilename(deviceName: string, templateName: string, ext: "pdf" | "png"): string {
  const safe = (value: string) => value.replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "");
  return `好纸-${safe(deviceName)}-${safe(templateName)}.${ext}`;
}

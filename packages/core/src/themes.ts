import cream from "../data/themes/cream.json";
import deepsea from "../data/themes/deepsea.json";
import eink from "../data/themes/eink.json";
import mist from "../data/themes/mist.json";
import sakura from "../data/themes/sakura.json";
import type { Theme } from "./types";

export const THEMES: Theme[] = [cream, sakura, mist, deepsea, eink] as Theme[];

export function getTheme(id: string): Theme {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}

export function exportTheme(theme: Theme): string {
  return JSON.stringify(theme, null, 2);
}

export function importTheme(raw: string): Theme {
  const parsed = JSON.parse(raw) as Partial<Theme>;
  const required: (keyof Theme)[] = [
    "id",
    "name",
    "paper",
    "ink",
    "muted",
    "line",
    "accent",
    "accentSoft",
    "tab",
    "tabInk",
  ];
  for (const key of required) {
    if (typeof parsed[key] !== "string" || !parsed[key]) {
      throw new Error(`主题缺少字段：${key}`);
    }
  }
  return {
    id: parsed.id!,
    name: parsed.name!,
    nameEn: parsed.nameEn || parsed.name!,
    paper: parsed.paper!,
    ink: parsed.ink!,
    muted: parsed.muted!,
    line: parsed.line!,
    accent: parsed.accent!,
    accentSoft: parsed.accentSoft!,
    tab: parsed.tab!,
    tabInk: parsed.tabInk!,
    kaleido: Boolean(parsed.kaleido),
  };
}

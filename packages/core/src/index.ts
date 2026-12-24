export * from "./types";
export * from "./devices";
export * from "./themes";
export * from "./page";
export * from "./papers";
export * from "./calendar";
export * from "./notebook";
export * from "./canvas";
export * from "./pdf";
export * from "./filename";
export * from "./stickers";
export * from "./texture";
export * from "./recommend";
export * from "./shapes";
export * from "./variants";
export * from "./layouts";
export * from "./textbox";

export const CATEGORIES = [
  { id: "study", name: "日常学习", blurb: "康奈尔、错题和课堂笔记" },
  { id: "work", name: "办公", blurb: "会议、待办和周安排" },
  { id: "calendar", name: "日历规划", blurb: "月历、周计划和日页" },
  { id: "journal", name: "手账", blurb: "点阵、方格和贴纸" },
] as const;

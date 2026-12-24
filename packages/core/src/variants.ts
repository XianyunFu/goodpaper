import type { PageBuilder, ParamValue } from "./types";

export interface PaperVariant {
  id: string;
  paperId: string;
  name: string;
}

export const PAPER_VARIANTS: PaperVariant[] = [
  { id: "full", paperId: "lined", name: "全幅" },
  { id: "left", paperId: "lined", name: "左栏" },
  { id: "right", paperId: "lined", name: "右栏" },
  { id: "split", paperId: "lined", name: "上下分栏" },
  { id: "cornell", paperId: "lined", name: "康奈尔式" },
  { id: "full", paperId: "grid", name: "全幅" },
  { id: "major", paperId: "grid", name: "主次格" },
  { id: "left", paperId: "grid", name: "左栏" },
  { id: "split", paperId: "grid", name: "上下分栏" },
  { id: "full", paperId: "dot", name: "全幅" },
  { id: "margin", paperId: "dot", name: "留边" },
  { id: "split", paperId: "dot", name: "上下分栏" },
  { id: "full", paperId: "cornell", name: "标准" },
  { id: "wide", paperId: "cornell", name: "宽线索" },
  { id: "full", paperId: "mistake", name: "三栏" },
  { id: "two", paperId: "mistake", name: "题目订正" },
  { id: "full", paperId: "meeting", name: "标准" },
  { id: "split", paperId: "meeting", name: "左右纪要" },
  { id: "full", paperId: "todo", name: "标准" },
  { id: "split", paperId: "todo", name: "上下重点" },
];

export const SCENE_PRESETS = [
  { id: "class", name: "学生课堂", paperId: "cornell", variant: "full", category: "study" },
  { id: "exam", name: "考研", paperId: "mistake", variant: "full", category: "study" },
  { id: "teach", name: "教师备课", paperId: "lined", variant: "left", category: "study" },
  { id: "meeting", name: "上班族会议", paperId: "meeting", variant: "full", category: "work" },
  { id: "project", name: "项目管理", paperId: "todo", variant: "split", category: "work" },
  { id: "journal", name: "手账日常", paperId: "dot", variant: "full", category: "journal" },
  { id: "storyboard", name: "绘画分镜", paperId: "grid", variant: "split", category: "journal" },
  { id: "reading", name: "读书笔记", paperId: "lined", variant: "cornell", category: "study" },
] as const;

export function applyVariant(page: PageBuilder, paperId: string, params: Record<string, ParamValue>) {
  const variant = String(params.variant || "full");
  const margin = page.mm(Number(params.marginMm ?? 12));
  const top = margin + page.mm(12);
  const color = page.theme.accent;
  const sw = Math.max(1.2, page.mm(0.25));
  if (variant === "left" || variant === "cornell") {
    const x = page.width * (variant === "cornell" ? 0.32 : 0.28);
    page.line({ t: "line", x1: x, y1: top, x2: x, y2: page.height - margin, color, sw });
  }
  if (variant === "right") {
    const x = page.width * 0.72;
    page.line({ t: "line", x1: x, y1: top, x2: x, y2: page.height - margin, color, sw });
  }
  if (variant === "split" || variant === "cornell") {
    const y = page.height * (variant === "cornell" ? 0.78 : 0.52);
    page.line({ t: "line", x1: margin, y1: y, x2: page.width - margin, y2: y, color, sw });
  }
  if (variant === "margin") {
    page.rect({ t: "rect", x: margin, y: top, w: page.width - margin * 2, h: page.height - top - margin, stroke: color, sw });
  }
  if (variant === "major") params.gridMajor = true;
  if (variant === "wide") page.style.cueRatio = 0.38;
  void paperId;
}

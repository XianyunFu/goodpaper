# 好纸 GoodPaper

免费、可定制的电子手账与笔记纸。选设备、选主题、调纸面，导出 PDF 或 PNG，给 iPad 和墨水屏使用。

Free, customizable notebook paper and planners. Pick a device and a theme, adjust the page, then export PDF or PNG for iPad and e-ink tablets.

![宣传图占位：奶油色纸面上的点阵与手账封面](docs/promo-placeholder.svg)

## 能做什么

- 按 iPad、文石、reMarkable、A4 / A5 / Letter 的比例和像素出页，横竖屏可切换
- 单页纸面：24 款版式，4 种底纹乘 6 种分栏。每款纸型分开保存填充、颜色和文本。实际纸面带可调圆角边框，区域可以填纯色、纹理或图片。右侧按纸张、线条、边框、分隔线、填充、主题分组，用不上的控件不出现
- 文本框可添加、拖动、缩放、旋转，纸面标题也是可改的文本框
- 笔记本：左侧页面列可放封面、按页数重复的内页和结尾页，可拖动排序、复制、删除。导出可选本页、整本或所选页面。整本 PDF 含封面目录链接，页序与页面列一致
- 原来的整本模板仍保留：封面、章节页、四段目录、纸型页和 120 页内页，目录条目与底部页签都能跳转
- 五套主题：奶油手账、樱粉、雾蓝、深海、墨水屏彩屏
- 贴纸可添加、拖动、缩放、旋转
- 配置保存在浏览器本地

## 本地运行

需要 Node.js 20 或更新版本。

```bash
npm install
npm run dev
```

浏览器打开开发服务器提示的本地地址。制作页可以预览和导出，教程页写了各笔记软件的导入步骤。

```bash
npm run build
npm run preview
```

这是静态站，构建结果在 `apps/web/dist`，不需要服务器。

## 仓库结构

- `packages/core`：纸面、整本、主题、导出。不含界面。
- `apps/web`：第一个外壳，浏览器里的制作页。
- `docs/RESEARCH.md`：设备尺寸、导入方式和成品结构。

新增一种纸面时，在 `packages/core/src/papers.ts` 的注册表里加一个模块和参数说明，不必改导出引擎。主题是 JSON，素材包是清单加图片。

## 字体与素材

界面和 PDF 使用 Noto Sans SC、Noto Serif SC 的子集，许可为 SIL Open Font License。内置贴纸为好纸原创，随本仓库以 MIT 发布。

## License

MIT

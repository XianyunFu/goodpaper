const GUIDES = [
  {
    name: "GoodNotes",
    steps: [
      "把导出的 PDF 存到「文件」或 iCloud。",
      "打开 GoodNotes，点「+」，选择导入，作为新文档打开。",
      "单页纸也可以导入后，把该页存成模板，之后加页会沿用。",
      "点目录或日期即可跳转。如果点按变成一笔，先切到只读模式。",
    ],
  },
  {
    name: "Notability",
    steps: [
      "在资料库长按「+ 新建」，选择导入。",
      "选中 PDF。需要更多书写位置时，可以在导入时加左右空白。",
      "点链接前，先换成阅读模式或手形工具，写字时再换回笔。",
    ],
  },
  {
    name: "文石笔记",
    steps: [
      "用 USB、BooxDrop 或推送，把 PDF 拷到设备。",
      "整本超链接本：用 NeoReader 打开后直接书写。固件 4.0 及以上，也可以在笔记里选择「从本地文件」导入。",
      "单页模板：把 PNG 放进内部存储的 noteTemplate 文件夹，在笔记模板的「本地」里选用。PNG 背景没有超链接。",
      "点链接用手指。笔尖点下去会写成一笔。",
    ],
  },
  {
    name: "Notein",
    steps: [
      "首页点「+」，选择导入 PDF。",
      "单页模板可在「我的模板」里添加单页 PDF。",
      "导入后先点一条目录，确认这一版可以跳转，再开始书写。",
    ],
  },
  {
    name: "千本笔记",
    steps: [
      "在首页导入 PDF，或从文件 App 分享到千本笔记。",
      "页面会按原 PDF 尺寸打开。若四周留边，可在纸张边距里微调。",
      "先点目录检查跳转。若当前版本不能点导入链接，可用软件自己的页面目录翻页。",
    ],
  },
  {
    name: "reMarkable",
    steps: [
      "用 reMarkable 应用、网页或 USB 把 PDF 传到设备。",
      "导入的 PDF 是文档，不会出现在笔记本模板菜单里。超链接本就按文档来写。",
      "用手指点链接，Marker 会写成笔画。软件需要支持 PDF 链接的版本。",
    ],
  },
];

export function Guide() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-serif text-3xl tracking-[0.12em]">导入教程</h1>
      <p className="mt-3 text-sm leading-7 text-[#5c5148]">
        导出文件的比例已经按你选的设备做好。导入后如果四周有细边，多半是设备比例和文件不一致，回到制作页换一台设备再导出即可。
        线条发糊时，优先用 PDF，不要先截图再导入。
      </p>
      <div className="mt-6 space-y-4">
        {GUIDES.map((guide) => (
          <section key={guide.name} className="rounded-3xl border border-[#e3d7c8] bg-[#fbf7f1] p-5">
            <h2 className="font-serif text-xl">{guide.name}</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-7">
              {guide.steps.map((step) => <li key={step}>{step}</li>)}
            </ol>
          </section>
        ))}
      </div>
    </main>
  );
}

import { defineConfig, type HeadConfig } from "vitepress";

const base = process.env.DOCS_BASE_PATH || "/";
if (!["/", "/remember-desktop/"].includes(base))
  throw new Error("DOCS_BASE_PATH 仅支持 / 或 /remember-desktop/。");

const websiteId = (
  process.env.UMAMI_WEBSITE_ID ?? "45fe4039-8ca9-40b0-8909-492e6173d956"
).trim();
const analytics = new URL(
  process.env.UMAMI_ORIGIN || "https://analytics.msfpswlai.cn",
);
if (
  analytics.protocol !== "https:" ||
  analytics.username ||
  analytics.password ||
  analytics.pathname !== "/" ||
  analytics.search ||
  analytics.hash
)
  throw new Error("UMAMI_ORIGIN 必须是无路径和凭据的 HTTPS 域名。");
if (
  websiteId &&
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    websiteId,
  )
)
  throw new Error("UMAMI_WEBSITE_ID 必须是弹幕提醒站点的有效 UUID。");
if (process.env.DOCS_REQUIRE_ANALYTICS === "1" && (!websiteId || base !== "/"))
  throw new Error(
    "生产站构建必须使用根路径，并配置弹幕提醒独立的 UMAMI_WEBSITE_ID。",
  );

const head: HeadConfig[] = [
  ["link", { rel: "icon", type: "image/svg+xml", href: `${base}logo.svg` }],
];
if (websiteId)
  head.push([
    "script",
    {
      id: "umami-analytics",
      defer: "",
      src: `${analytics.origin}/script.js`,
      "data-website-id": websiteId,
      "data-domains": "dmtx.msfpswlai.cn",
      "data-exclude-search": "true",
      "data-exclude-hash": "true",
    },
    "",
  ]);

export default defineConfig({
  lang: "zh-CN",
  title: "弹幕提醒",
  description: "用桌面弹幕提醒你喝水、起身活动和上下班打卡。",
  base,
  lastUpdated: true,
  head,
  transformHead({ pageData }) {
    if (pageData.relativePath === "404.md") return [];
    const page = pageData.relativePath
      .replace(/\.md$/, ".html")
      .replace(/(^|\/)index\.html$/, "$1");
    return [
      [
        "link",
        {
          rel: "canonical",
          href: new URL(page, "https://dmtx.msfpswlai.cn/").href,
        },
      ],
    ];
  },
  themeConfig: {
    logo: "/logo.svg",
    sidebarMenuLabel: "目录",
    returnToTopLabel: "返回顶部",
    darkModeSwitchLabel: "切换深色模式",
    nav: [
      { text: "使用", link: "/guide/getting-started" },
      { text: "开发", link: "/development/architecture" },
      { text: "路线图", link: "/roadmap" },
      { text: "留言", link: "/guestbook" },
    ],
    sidebar: [
      {
        text: "使用",
        items: [
          { text: "开始使用", link: "/guide/getting-started" },
          { text: "提醒规则", link: "/guide/reminders" },
          { text: "弹幕设置", link: "/guide/appearance" },
          { text: "数据与导出", link: "/guide/data" },
          { text: "常见问题", link: "/guide/faq" },
        ],
      },
      {
        text: "开发",
        items: [
          { text: "开发结构", link: "/development/architecture" },
          { text: "发布与部署", link: "/development/publishing" },
          { text: "路线图", link: "/roadmap" },
        ],
      },
    ],
    socialLinks: [
      {
        icon: "github",
        link: "https://github.com/yinzhenCoder/remember-desktop",
      },
    ],
    search: {
      provider: "local",
      options: {
        translations: {
          button: { buttonText: "搜索", buttonAriaLabel: "搜索文档" },
          modal: {
            noResultsText: "没有找到结果",
            resetButtonTitle: "清除搜索",
            footer: {
              selectText: "选择",
              navigateText: "切换",
              closeText: "关闭",
            },
          },
        },
      },
    },
    outline: { label: "本页内容" },
    docFooter: { prev: "上一页", next: "下一页" },
    lastUpdated: { text: "更新于" },
    editLink: {
      pattern:
        "https://github.com/yinzhenCoder/remember-desktop/edit/main/docs/:path",
      text: "编辑此页",
    },
    footer: {
      message: "MIT License",
      copyright: "Copyright © 2026 yinzhenCoder",
    },
  },
});

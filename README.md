# <img src="assets/logo.svg" width="40" alt="" /> 弹幕提醒

用桌面弹幕提醒你喝水、起身活动和上下班打卡。

[文档站](https://dmtx.msfpswlai.cn/) · [Wiki 源文件](wiki/Home.md) · [问题反馈](https://github.com/yinzhenCoder/remember-desktop/issues)

Logo 源文件为 [assets/logo.svg](assets/logo.svg)，软件使用由同一矢量图导出的 PNG 和 ICO。

## 界面与操作

![首页：开启提醒、暂停和今日计划](docs/public/images/overview.png)

![弹幕出现后点击知道了关闭](docs/public/images/reminder-demo.gif)

截图与动图由实际前端代码渲染，使用示例数据，不包含个人提醒记录。

## 功能

- 工作时段内循环提醒，午休重新计算间隔。
- 工作日指定时间提醒，可添加自定义事项。
- 弹幕数量、轮数、速度、分散程度和文案设置。
- 固定确认条、托盘暂停、快捷关闭和重要提醒浮条。
- 本地记录与 JSON / CSV 导出。

「知道了」只表示看到提醒，不表示事项已完成。软件不会自动打卡，也不检测是否喝水或起身。

## 下载

[下载 Windows x64 便携版](https://downloads.msfpswlai.cn/remember-desktop/latest/BarrageReminder-Windows-x64.zip) · [下载中心](https://msfpswlai.cn/downloads/) · [GitHub 发布备份](https://github.com/yinzhenCoder/remember-desktop/releases)

下载文件由自有服务器提供，GitHub Release 保留发布备份。

在桌面端打开「设置 → 检查更新」，可从下载中心检查并保存经过校验的新版便携包。解压完整目录后启动新版。

解压完整目录后运行 `弹幕提醒.exe`，不要单独移动 EXE。发布页同时提供 SHA-256 校验文件。

## 运行

需要 Windows x64、Node.js 24 或更高版本。

```sh
npm ci
npm start
```

首次设置工作日与工作时段，保存后开启当天提醒。默认喝水每 30 分钟、起身每 60 分钟。

## 开发

```sh
npm test
npm run format:check
npm run docs:build
npm run build:portable
```

便携程序位于 `dist/win-unpacked/弹幕提醒.exe`，运行时需要保留整个目录。`npm run build` 生成 NSIS 安装包。Windows 发布工作流提供构建产物，仍需实机验证。

## 文档

```sh
npm run docs:dev
npm run wiki:generate
```

VitePress 文档在 `docs/`，同一份内容生成 Wiki 到 `wiki/`。主分支推送后部署 Pages，首次设置见 [发布说明](docs/development/publishing.md)。

自有域名部署使用 `npm run docs:build:server`，已配置弹幕提醒的独立 Umami ID；显式覆盖为空或无效值时构建失败。使用现有自建 Umami 查看每日访客、页面和下载点击；GitHub Pages 保留 `/remember-desktop/` 作为备份，不计入生产站统计。详见发布说明。

## 数据与范围

数据只保存本机，实际位置见「设置 → 打开数据文件夹」。当前不支持自动识别屏幕共享、节假日调休、独立的全天/周末提醒、多浮条堆叠。这些功能见 [路线图](docs/roadmap.md)。

贡献请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。许可为 [MIT](LICENSE)。

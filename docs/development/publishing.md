# 发布与部署

在已登录 GitHub CLI 的 Git Bash 中执行 `bash scripts/publish.sh`，可推送代码、启用 Pages 并同步已初始化的 Wiki。需要代理时，在命令前设置 `HTTPS_PROXY`。GitHub CLI 的令牌需包含 `repo` 和 `workflow` 权限，脚本通过凭据助手使用现有登录，不保存令牌。

## 文档站

正式文档站为 [dmtx.msfpswlai.cn](https://dmtx.msfpswlai.cn/)，部署在域名根路径。安装包继续由 `downloads.msfpswlai.cn` 提供。

服务器使用 Node 24，在完整源码目录执行：

```sh
ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci
npm run docs:build:server
```

输出为 `docs/.vitepress/dist/`，仅发布静态产物。该生产构建命令强制根路径并校验统计 ID；已配置维护者提供的公开 ID，显式覆盖为空或无效值会报错。管理员令牌和密码不写入构建变量。

### 流量统计

复用自建 Umami `https://analytics.msfpswlai.cn`。维护者提供的弹幕提醒独立 Website ID 为 `45fe4039-8ca9-40b0-8909-492e6173d956`，已作为构建默认值；可通过 `UMAMI_WEBSITE_ID` 覆盖。该 ID 是公开配置，可以出现在 HTML 中，不能复用主站的 ID。部署时核对后台该网站的域名为 `dmtx.msfpswlai.cn`，自定义采集域名使用 `UMAMI_ORIGIN`，只接受 HTTPS 域名。

脚本仅在 `dmtx.msfpswlai.cn` 运行，记录首次页面和单页导航；查询参数、锚点排除在页面统计之外。首页下载按钮记录 `download-windows` 点击事件。每日访客、浏览量、页面和来源在该网站的私有统计后台查看，时区使用 Asia/Shanghai。下载点击不等于完成下载，实际传输流量需结合下载站的 Nginx 日志。

上线后必须在真实浏览器核对：脚本返回 200、`/api/send` 请求成功、后台出现该站实时访问、内页切换计数且锚点不重复计数、下载事件出现。脚本被拦截时页面和下载仍应可用。不要仅凭 script.js 返回 200 就标记统计验收通过。

### GitHub Pages 备份

仓库 Settings → Pages 的 Source 选择 GitHub Actions。推送 main 后由 docs.yml 使用 `DOCS_BASE_PATH=/remember-desktop/` 构建备份。默认根路径构建与备份产物不得互相覆盖；图标、图片和内部链接会根据基路径生成。所有页面的 canonical 指向正式域名。

## Windows 发布

推送 v 开头的标签触发 release.yml。工作流执行测试、构建 Windows 便携目录并上传 GitHub Release。发布前应进行 Windows 实机验证。

在已登录的 Git Bash 中执行 `bash scripts/release.sh`，会先同步项目、文档和 Wiki，再根据 package.json 版本创建并推送标签。已有标签不会被覆盖。Windows 工作流成功后发布便携 ZIP 和 SHA256SUMS.txt，发布说明取自 RELEASE_NOTES.md。

## GitHub Wiki

执行 `npm run wiki:generate` 生成 wiki 目录。GitHub Wiki 首次需要在网页创建 Home 页，然后克隆 `https://github.com/yinzhenCoder/remember-desktop.wiki.git`，复制 wiki 目录里的 Markdown 文件并提交推送。

Wiki 内容也保存在主仓库。文档站独立部署，不依赖 Wiki 初始化。

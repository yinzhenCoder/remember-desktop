# 轻量统计与公开留言板

这是此前 GoatCounter / Waline 的部署准备方案。弹幕提醒独立域名现改为复用已有 Umami，接入方式见 [发布与部署](../../docs/development/publishing.md)。本次域名部署不运行以下初始化步骤，也不启用 Waline。

适用 Ubuntu 22.04、已安装 Docker Compose 和宿主机 Nginx。使用 GoatCounter + SQLite、Waline + SQLite，不新增 PostgreSQL，也不使用已有业务数据库。统计后台是私有的；网站只展示可选的累计访问计数。

此目录是部署准备文件，不代表已上线。`prepare.py` 只生成文件，不安装软件、不启动容器、不修改现有 Nginx。两个容器内存上限合计448 MiB；这不是实测占用或可用性保证。当前主机可用内存约794 MiB，部署后必须观察 `docker stats --no-stream` 和 `free -h`，若频繁重启或挤占既有业务，应停止新增服务。

## 1. 上传及准备

把整个目录上传到服务器 `/opt/site-services`，在该目录执行：

```bash
python3 prepare.py
docker compose config --quiet
ss -ltn | grep -E ':18081|:18082' || true
```

输入接收通知的邮箱。脚本生成权限600的 `.env`，不显示密钥。若18081或18082端口已被占用，先调整 Compose 和 Nginx 模板端口。不要运行会打印完整配置的 `docker compose config` 并把输出公开。

`sites.json` 包含根据实际 Nginx `server_name` 整理的候选网站；上线前确认 `enabled`。Clash、OpenClaw、RustDesk、Supabase 和 WebSocket 默认不插入浏览器统计脚本，不表示它们不需要监控；接口请求量应另做日志/服务监控。

## 2. DNS

在 DNS 控制台新增 A 记录，指向目标服务器公网 IP：

- `stats.msfpswlai.cn`：弹幕提醒的统计后台和采集地址。
- `*.stats.msfpswlai.cn`：其他网站独立的统计采集地址。
- `comments.msfpswlai.cn`：公开留言服务。

这些都是拟用的新域名，脚本不会修改 DNS。不要更改已有网站的解析。

GoatCounter 按采集域名隔离网站数据，因此每个网站使用独立采集子域名；同一登录账号通过 linked sites 切换查看。不要让所有网站共用同一个 `/count`，否则同名页面会合并。各网站访客数相加也不等于跨站去重人数。

## 3. 本机启动与账号初始化

```bash
docker compose pull
docker compose -f compose.yaml -f bootstrap.compose.yaml up -d
docker compose ps
docker stats --no-stream
docker compose exec analytics goatcounter db create site \
  -vhost=stats.msfpswlai.cn -user.email=YOUR_ADMIN_EMAIL
```

最后一条会交互要求设置管理员密码，不把密码写进命令行。创建成功后执行 `bash generated/add-linked-sites.sh`，添加其余独立统计项并共用登录用户。该脚本只执行一次；重复执行会报告已有站点，可先用 `docker compose exec analytics goatcounter db show site` 检查。

此时两个服务只监听127.0.0.1，外网尚不能访问。先通过 SSH 隧道在本机浏览器完成 Waline 首个管理员注册，避免他人先注册：

```bash
# 在你的电脑执行，替换服务器地址及用户名
ssh -L 18082:127.0.0.1:18082 USER@SERVER
```

打开 `http://localhost:18082/ui/register`，注册第一个账号后登录 `http://localhost:18082/ui`。初始化使用单独的 bootstrap 配置，不需要修改本机 hosts。首次初始化时邮件配置尚为空。不要先把未初始化的注册入口公开。

初始化完成后执行 `docker compose up -d`，恢复正式域名配置，再接入公网。

## 4. 发信配置

编辑服务器 `.env` 中的 `SMTP_HOST`、`SMTP_PORT`、`SMTP_SECURE`、`SMTP_USER`、`SMTP_PASS`。465常用隐式TLS，对应 `SMTP_SECURE=true`；使用其他端口时以邮件服务商说明为准。

收信和发信可以使用不同邮箱。不要把邮箱密码、SMTP授权码发进聊天或提交到Git；若值包含 `$` 或 `#` 等符号，使用 Compose 支持的单引号形式，例如 `SMTP_PASS='授权码'`。更改后 `docker compose up -d comments`，才会重新加载环境变量。

默认留言即时公开，60秒/IP发布间隔，不公开地区和设备信息；如果垃圾留言增多，可将 Compose 中 `COMMENT_AUDIT` 改为 `true`，并同步修改网页提示。邮件能否到达 Gmail 取决于发信服务和收件策略，必须在上线后实际验证。

## 5. 接入 Nginx 和 HTTPS

确认 DNS、账号初始化完成、容器运行正常后，检查 `generated/site-services.conf`。仅创建一个新的 Nginx 配置文件，不覆盖其他站点；若目标文件已经存在，停止并先比较内容。

```bash
test ! -e /etc/nginx/sites-available/site-services && \
test ! -e /etc/nginx/sites-enabled/site-services && \
sudo cp generated/site-services.conf /etc/nginx/sites-available/site-services && \
sudo ln -s /etc/nginx/sites-available/site-services /etc/nginx/sites-enabled/site-services && \
sudo nginx -t && sudo systemctl reload nginx && \
bash generated/enable-https.sh
```

`certbot` 需要事先可用；模板先接入 HTTP，再由 `certbot --nginx` 为清单中明确列出的域名签发证书并开启HTTPS，不申请需要DNS凭据的通配证书。DNS通配A记录能解析这些具体域名，HTTP验证需要80端口可达。任一域名未解析时先处理，不要循环申请证书。

证书完成前不要在 HTTPS 网站启用采集或留言，避免混合内容错误。保留 `certbot` 自动续期任务。统计后台无需向公众公开，仅公开采集脚本、采集接口和所选计数；不要设置公开统计面板。

## 6. 接入文档站和其他网站

GitHub仓库 Settings → Secrets and variables → Actions → Variables 新增两项公开配置（不是密钥）：

```text
VITE_STATS_ORIGIN=https://stats.msfpswlai.cn
VITE_COMMENTS_ORIGIN=https://comments.msfpswlai.cn
```

重新运行 Documentation 工作流后，文档站开启统计、累计访问计数和留言。首次需在 GoatCounter 的 Site settings 中允许公开 visitor counter；不需要把整个后台设为公开。累计计数可缓存数小时。

其他网站分别复制 `generated/tracking-snippets.json` 对应代码到 HTML 的 `</body>` 前。Vue/React 单页站点必须同时接入路由切换统计，不能仅统计首次打开；使用官方SPA说明，不建议直接给所有Nginx响应注入脚本。若网站设置CSP，按需允许统计脚本和采集域名。GitHub仓库页面本身不能插入此脚本。

建议依次启用弹幕提醒、主站、其他站点；设置后台时区为 Asia/Shanghai。统计从启用后开始。

## 7. 验收、备份与回退

逐项验收：每日访客和来源出现；各站访问互不串数据；VitePress内部跳转只记录一次、锚点跳转不增加；公开计数可读；留言公开、回复可用；匿名访客看不到邮箱；维护者邮箱收到新留言通知；深色和手机页面可用。邮件通知没有实测前不能标为完成。

启用后记录镜像digest并将 `.env` 的镜像值固定为 `image@sha256:...`，升级前备份数据库。不要自动拉取latest升级，也不要运行 `docker compose down -v`，它会删除持久数据。

最简单的一致性备份是短暂停止这两个容器，备份两个Docker命名卷和私有`.env`，备份完成再启动。备份涉及邮箱和留言数据，不放公开仓库。已有服务器业务无需停止。

回退：移除网页中的采集代码、清空两个GitHub变量并重建文档站；仅移除新建的Nginx站点链接，测试通过再重载；`docker compose stop`停止这两个组件。保留命名卷以便恢复。

官方文档：[GoatCounter自建](https://github.com/arp242/goatcounter#self-hosting-goatcounter)、[多网站](https://www.goatcounter.com/help/domains)、[Waline自建](https://waline.js.org/guide/deploy/vps.html)、[邮件变量](https://waline.js.org/reference/server/env.html)。

# yG · 历程

四季文集，使用 Astro 静态构建。文章保存在 `src/posts/`，封面和图标在 `public/`。

## 先在自己电脑上看

| 想试什么 | 怎么打开 | 数据会去哪里 |
| --- | --- | --- |
| 阅读、换季、看示例和试写 | 双击版本文件夹内的「本地预览/index.html」 | 试写刷新即清空，不发送，不统计 |
| 逐篇计数、小时记录 | 复制源码到空文件夹，执行一次 `npm ci`，再运行 `npm run local` | 只写到本机，留言仍为示例 |
| 真实地试一次待审核、公开和收回 | 复制源码，使用 Node.js 26，执行一次 `npm ci`，再运行 `npm run local:letters` | 本机试写持久保存，和公开网站分开 |

两个本机命令都在包含 `package.json` 的文件夹中运行。终端显示「本机网站」和「站长页面」两个地址。复制到浏览器的两个标签页，读一篇文章，回到站长页点「刷新统计」。按 Control + C 停止服务。下次启动要用终端新显示的地址。仅在自己的电脑上试用，不要公开端口或通过隧道分享站长页面。

### 本机留言审核

1. 运行 `npm run local:letters`。首次会通过 npm 安装 `tools/waline/` 内单独锁定的组件。Waline 1.45.0 在包内声明使用 Node 26。GitHub Pages 仍使用 Node 24，只构建静态网页，不需要这组可选依赖。
2. 在「本机网站」打开「留言」，填昵称和正文，点「提交留言」。用另一个窗口刷新，审核前看不到这条留言。
3. 在「站长页面」打开「留言审核」，点「刷新来信」和「通过审核」。再回到网站刷新，点「回复」。文章末尾也可试写，审核通过后从「近期文章留言」点标题能回到原文。
4. 点「收回到待审核」会一并隐藏该留言下的回复。再次公开时，请先通过主留言，再逐条通过回复。

试用的留言使用独立的 Waline 和 SQLite，只收昵称与正文。不要输入真实隐私信息。不创建账号，不发送邮件。关掉窗口后试写和计数仍保存在 `.yg-local/trial/`。请勿把整个 `.yg-local` 连同数据库、缓存或站长报告上传。若想从空白开始，先停服务，将项目内的 `.yg-local/trial` 移到其他私有目录备份。若组件安装失败，可先运行 `npm run local` 看文章和统计。

## 第一次发布到 GitHub Pages

1. 确认 `src/posts/` 中的文章都准备公开。这里的 12 篇文章会同时出现在网页和全文搜索中。公开仓库里的源文件和提交历史也可以被看到。
2. 在 GitHub 新建一个仓库，例如 `yg`。默认分支使用 `main`。使用 GitHub Desktop 时，可以把仓库克隆到本机，再将这个项目里的所有文件复制到仓库根目录。Mac 访达里按 Command + Shift + . 可以显示隐藏文件。
3. 确认仓库根目录直接包含 `package.json`、`package-lock.json`、`src/`、`public/` 和 `.github/workflows/pages.yml` 等文件。请把项目内容放在这一层，避免再套一层文件夹。离线预览目录和压缩包留在本机。
4. 在 GitHub 仓库中打开 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。提交并推送到 `main`。若已先推送，可在 **Actions → Deploy yG Seasons to GitHub Pages → Run workflow** 手动执行一次。
5. 等待 Actions 的 build 和 deploy 两项通过。打开 **Settings → Pages** 上显示的站点地址。此后每次推送到 `main` 都会重新发布。若使用其他分支，请同步修改工作流的 branches。

工作流从 GitHub Pages 读取站点域名和路径，分别传给 BLOG_SITE 与 BLOG_BASE。个人主页和普通项目仓库共用一套配置。若使用浏览器手动上传，请检查隐藏的工作流文件是否一并提交。

[GitHub Pages 工作流说明](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) · [Astro 部署指南](https://docs.astro.build/en/guides/deploy/github/)

## 开通站内留言

桌面上的「本地预览」可以试写和回复，示例对话标有「示例」。试写只保存在打开的页面里，刷新即清空。预览不发送留言，也不联网计数。

正式网站用 GitHub Pages 存放文章，用 [Waline](https://waline.js.org/guide/get-started/) 接收和保存留言。你已经有 Waline 服务时，从第 2 步开始。不需要在 Astro 里安装插件或修改文章。

1. 按 [Waline 快速上手](https://waline.js.org/guide/get-started/) 部署服务端。使用 Vercel 模板时，在 Storage 里创建 Neon 数据库，按指南运行建表脚本，再重新部署。确认账户所选套餐和费用。记下服务首页的 HTTPS 地址。
2. **先注册管理员，再公开地址。** 打开服务首页地址加上 `/ui/register`，首个注册的账号会成为管理员，昵称可用 yG。之后在 `/ui` 管理、审核和回复留言。用管理员身份发出的回复会显示「站长」印章。访客在博客写下同名昵称不会获得印章。
3. 在 Waline 服务端项目的 **Settings → Environment Variables** 设置下面的变量，保存后重新部署该服务。读者无需登录。保留默认的访客模式，避免设置 `LOGIN=force`。此版表单支持普通访客提交，不含额外的验证码组件。

| Waline 服务端变量 | 建议填写 |
| --- | --- |
| `SITE_NAME` | yG · 历程 |
| `SITE_URL` | 博客的完整网址，含仓库路径 |
| `COMMENT_AUDIT` | `true`，先审核再公开 |
| `DISABLE_REGION` | `true`，隐藏访客地区 |
| `DISABLE_USERAGENT` | `true`，隐藏系统和浏览器信息 |
| `SECURE_DOMAINS` | 博客域名和 Waline 服务域名，用英文逗号分开，省略协议和路径 |

4. 回到**博客的 GitHub 仓库**，打开 **Settings → Secrets and variables → Actions → Variables → New repository variable**。名称填 `YG_WALINE_SERVER_URL`，值只填第 1 步的公开服务首页地址，例如 `https://你的服务域名`。不要带 `/ui`、`/api`、账号或密码。数据库密码等私密信息只保存在服务端，绝不要放入博客源码或这个公开变量。
5. 在 **Actions → Deploy yG Seasons to GitHub Pages → Run workflow** 选 `main` 重新运行。打开网站，出现「寄出留言」即表示已切换到站内模式。建议用手机写一句测试留言，在 Waline 后台审核后，刷新原页面核对。若还显示「去 GitHub 确认」，请核对变量名和部署记录。

### 读者会看到什么

- 昵称和留言必填。邮箱与个人网址选填。留言、昵称和所填网址会公开，页面不显示邮箱。Waline 服务器会接收提交内容、选填信息和请求的 IP 地址等信息。邮件提醒需要另行[配置通知](https://waline.js.org/guide/features/notification.html)。
- 「留言」页和每篇文章分别保存对话。点「回复」可以接着聊，也可以取消回复。列表每次读取 10 个话题。近期文章留言从全站最近 50 条中选出最多 8 条，点击可跳到对应留言。文章标题下也可以直接进入留言区，不会把进度标成已读。
- 每条对话都有独立的回复框，收起后在本页保留未寄出的文字。离开页面或刷新后，草稿会清空。
- 留言按页面路径区分，发布后请尽量保持仓库路径和文章文件名稳定。文章改名或更换仓库路径时要同步迁移 Waline 数据库里的对应地址。
- 未配置服务地址时，在 GitHub Pages 上仍沿用 [GitHub Issues](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-an-issue) 作为备用。请在公开仓库的 **Settings → General → Features** 开启 Issues。读者写好后会到 GitHub 登录并确认发布，需保留预填标题。旧留言留在仓库，切换到 Waline 后不会自动迁移。

[Waline 服务端设置](https://waline.js.org/reference/server/env.html) · [GitHub 仓库变量说明](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables)

## 浏览次数

- 每篇文章标题旁显示浏览次数，页脚也能查看当前页面和域名的累计浏览。未指定自管接口时，默认使用 [不蒜子](https://busuanzi.9420.ltd/) 的公开服务。它会收到页面地址与网络请求信息（含 IP 地址），本站展示次数。重复打开会再次计数，数字从接入服务后开始累积。同一个域名上的多个项目可能共用域名总数。
- 读者可在页脚的统计说明中停用此浏览器的统计。若站长希望关闭统计，在 **Settings → Secrets and variables → Actions → Variables** 中新建 `YG_VIEWS`，设为 `off` 后重新部署。

[不蒜子 API 文档](https://github.com/soxft/busuanzi/wiki/api)

## 在 Mac 本地查看

桌面交付文件夹内可直接打开「本地预览/index.html」。请保留整个预览目录。个别浏览器会隔离本地文件的存储，跨页面收藏和主题记忆以网站模式为准。

修改源码时，在含 package.json 的目录打开终端，使用 Node.js 24 运行以下命令。

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。按 Control + C 停止。运行 `npm run build` 生成 dist，运行 `npm run preview` 检查构建结果。需要重新生成离线版时，运行 `npm run offline`（它会忽略线上服务配置），打开 private-preview/index.html。

## 增加文章

新建 `src/posts/next-walk.md`。文件名用小写英文、数字和连字符，发布后保持稳定。每段之间空一行。

```md
---
title: "文章标题"
category: 人间
order: 13
---

第一段。

第二段。
```

- category 可填人间、故人、向内。首页首行的三篇作品可在 src/pages/index.astro 的 opening 中设置，其他作品依照 order 从小到大排列。
- 有日期时，在 order 下另起一行，填写形如 `date: "2026-12-19"` 的归档日期。未填写时归入「未标日期」。
- 文章篇头图放在 `public/post-images/`。在文章开头的字段中填写 `cover: "post-images/next-walk.webp"`，另起一行用 `coverAlt` 描述画面。现有图片为 1440 × 960 像素。两项均可省略，纯文字文章也能正常发布。
- 四季选读在 `src/pages/index.astro` 的 selections 中设置，id 对应 Markdown 文件名去掉扩展名。更换稿件时可同步检查封面摘句和标题断行。
- 读者可轻点正文切换工具栏，选取 240 字以内的文字制作摘抄卡。收藏、字号、季节与阅读进度保存在当前浏览器。全文搜索支持 Command + K 或 Ctrl + K。
- 未设置 Waline 地址且手动接入了 Giscus 时，文章页使用 Giscus。该配置与可选的站长分析服务保存在 `src/site-services.ts`。


## 画册版

文集首页展示每篇文章的配图，文章页仍保留整幅原图。卷首和标题使用 [Ma Shan Zheng](https://fonts.google.com/specimen/Ma+Shan+Zheng) 的本地字体子集，授权文件在 public/MaShanZheng-OFL.txt。新增标题包含子集以外的字时，会使用设备上的楷体或宋体。


## 阅读与查找

搜索和归档都可按主题筛选，归档还会标出已收藏和读到一半的文章。首页的「继续读」会直接回到最近阅读进度，普通文章链接依然从篇头打开。收藏页优先显示新收藏的文章。首次打开时随系统使用深色或浅色，点右上角可以手动选择。打开文章再用浏览器返回，搜索词和主题会保留。收藏保存在当前浏览器，取消后有几秒钟可以撤销。收藏与进度在网站同一域名内共用。双击打开的本地文件可能被浏览器分别隔离，完整体验建议使用本地预览服务器或正式网站。

### 找到一句话

搜索有正文匹配时，点「定位」进入文章，点上下箭头逐处查看。点 × 或按 Esc 退出。点搜索结果的标题和摘要仍从篇头打开。查找期间保留原阅读进度，关闭查找再滚动后继续记录。位置链接只保存文章长度、首个命中的位置及匹配长度。网站复制按钮只复制文章正式网址。

目前的 12 篇文章为普通段落，定位已按渲染结果逐篇验证。新增文章用空行分隔段落。含复杂 Markdown、正文改动导致位置不匹配时，仍可从篇头阅读并使用浏览器的查找功能。

## 图片与构建

运行 `npm run dev`、`npm run build` 和 `npm run offline` 会先生成响应式缩略图。生成目录 `public/yg-thumbs/` 和 `.astro/` 无需提交。请保留 `public/post-images/` 的原图和四季大图。替换图片后重新运行命令即可。网页会按屏幕宽度和像素密度选择图片，列表里的小封面可以单独加载。

列表会在卡片接近屏幕时自动载入插画，有 AVIF 和 WebP 两种格式。封面动效仅在首页按需加载，系统选择「减少动态效果」时跳过动效，封面离开屏幕会暂停。首次生成图片比之后的增量构建耗时更长。改动图像处理参数或源图后请重新执行构建。

## 保存摘抄卡

在文章末尾点「摘抄卡」即可按段选择。用左右箭头或中间的段落菜单切换。也可以先在正文里选中需要的句子，再点「生成摘抄卡」。支持 240 字以内的常规段落。可以切换配图和素笺，保存宽 1080 像素的 PNG。文章内容和选区都在浏览器本机处理。

网站模式复用文章已经加载的篇头画。双击版会在每篇文章的本地 HTML 中额外嵌入一张对应的 800 像素缩略图和小图标，以便浏览器从本机画布导出。读图失败时可使用素笺。添加新文章时，建议使用宽度超过 800 像素的 WebP 插画，文件名用英文、数字、下划线或连字符，放入 `public/post-images/`。

## 分享、订阅与搜索收录

文章结尾可以保存 1200 × 630 分享图。正式网站可复制文章链接。没有设置真实域名时，双击预览只提供图片下载，不会复制本机路径。

- 站点上线后，页脚的 RSS 链接指向网站地址下的 `rss.xml`，包含 12 篇文章的摘要和永久链接。以后新增文章会自动加入。归档日期 `date` 表示写作日期。要填写真实发布时间，可以额外写 `published: "2027-01-01T08:30:00+08:00"`，请换成实际时刻。没填时不生成发布时间。
- `sitemap.xml` 包含首页、主题、各分类、归档、留言簿和文章。搜索与收藏页标记为不索引。域名根目录构建还会生成 `robots.txt`。部署在仓库子路径时，可在搜索工具中提交完整的站点地图网址。
- 每次构建都会生成 `og/` 分享图。现在的书法字库是本站标题子集。新文章使用未收录的字或超长标题时，图片显示「历程」书名，网页标题和描述仍使用文章原名。平台最终预览以其实际抓取为准。
- 执行 `npm run build` 后用 `npm run check` 检查产物。GitHub 工作流也会在上传前执行。没有 BLOG_SITE 的构建保留试读模式，跳过在线订阅与收录文件。

参考 [RSS 2.0](https://www.rssboard.org/rss-specification)、[Open Graph](https://ogp.me/)、[Sitemaps 协议](https://www.sitemaps.org/protocol.html) 和 [文章结构化数据](https://developers.google.com/search/docs/appearance/structured-data/article)。

## 自管统计

| 希望的效果 | GitHub 仓库变量与服务 |
| --- | --- |
| 沿用原有简易浏览数 | 无须新增配置。使用第三方不蒜子，不提供本站私有报告 |
| 自己管理逐篇计数和时段记录 | 另行运行本项目的计数服务，设置 `YG_STATS_URL` 为其公开 HTTPS 首页地址。网页仅调用该地址的 `/api/views`，不会同时调用不蒜子 |
| 关闭计数 | `YG_VIEWS` 填 `off`，重新构建 |

**自管服务只在你决定部署时使用。** GitHub Pages 发布静态网页。要收集全站访问次数，需要另有一台支持 Node.js 24、持久存储和 HTTPS 反向代理的主机。若没有合适环境，可先用上面的本机体验。无需在前端填写令牌或数据库密码。

1. 在自管主机上使用相同的源码执行 `npm ci`。按网站的实际地址构建，例如 `BLOG_SITE=https://example.com BLOG_BASE=/yg/ npm run build`。自定义域名根目录用 `/`。站名、路径和文章目录应与网站一致，增删文章时一起更新并重启计数服务。
2. 使用 `npm run stats:serve` 启动服务，默认只监听 `127.0.0.1:8787`。可用 PORT 改端口。反向代理仅将自管统计域名的 HTTPS `/api/views` 路径转到上述服务，保留 Origin，允许 OPTIONS 与 POST。不要公开数据库、报告、源码目录或本机工作台。
3. 用 `YG_DATA_DIR` 指定站点之外的独立持久目录。每个网站单独使用一个目录。默认位置为 `.yg-local/production/`。用同一目录运行 `npm run stats:report` 更新「来访记录.html」，在本机打开。不要把报告放到公开目录。
4. 在博客的 GitHub 仓库变量中加入 `YG_STATS_URL`，再发布静态网站。线上计数会从这套服务已有的数据开始，不会搬运第三方数据。先用测试页面核对服务是否可达，再给别人分享链接。

自管统计库仅存页面路径、每页总数、按小时合并的次数。以北京时间显示。每次计数或生成报告时清理 30 天前的分时数据，保留累计数。重复访问和机器人都可能增加浏览次数，不能据此判断读者身份或独立人数。读者可以在页脚停用统计。应用不保存 IP、用户代理、留言、查询参数、来源页或访客编号。代理和网络平台可另外记录请求信息，请检查你自己的日志设置。Waline 留言是独立服务，有自己的数据处理方式。

`npm run test:stats` 使用临时数据库验证统计行为，包含过期清理、浏览器隐私开关和并发计数。使用 [Node.js 内置 SQLite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html)，不需要新增数据库账号。

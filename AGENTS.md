# AGENTS.md

面向 AI / 协作者的快速上手说明。改代码前先读这一页，能省掉大半摸索。

## 协作约定（每次对话都要遵守）

> 📌 **每次对话结束后，必须回头更新本文件**，不要只在被要求时才改。
>
> - 本轮摸到的**新坑、新约定、新命令、目录/数据流变化**，写进对应小节（命令 → 「常用命令」，坑 → 「修改约定与坑」，方法 → 对应主题小节）。
> - 本轮推翻或修正了旧结论，就**直接改旧内容**，不要在下文追加「补充：其实……」。
> - 没有新信息就不硬凑，不要为了更新而制造噪音；纯查询类对话（如「看下某版本改了什么」）只要结论里有可复用的方法，就把方法沉淀进「比对两个版本的更新内容」。
> - 日常流水/一次性结论记到 `.workbuddy/memory/YYYY-MM-DD.md`，本文件只留**长期有效**的东西。

## 这个项目是什么

抓取并归档「探月 KittenN」（儿童编程工具）的离线包构建产物，并提供**版本穿越**：用任意历史版本的资源哈希，拼出 CDN 地址，在浏览器里跑旧版本前端。除自动更新的 1.8.x 外，`web/achieves/` 里还手工归档了 `dev-cdn-common` 上残留的 0.1.0~1.5.5 旧版本（归档名统一用路径版本，见 `docs/legacy-versions.md`）。

- 上游接口：`https://api-creation.codemao.cn/common/config/offline-package-search?project_name=tanyue_kn&env=production`
- 资源 CDN 根：`https://creation.bcmcdn.com/neko/web/release`（`web/loader.js` 中的 `PUBLIC_PATH` 常量）
- GitHub Action 每 6 小时检查一次更新（`.github/workflows/check-offline-update.yml`）：**每次都会下载 `https://kn.codemao.cn/editor` 校验**。API 版本变化时归档到 `web/achieves/{version}.html`，接着跑 `node extract.js` + `node download.js` 并提交仓库，最后开 Issue + 发钉钉通知 + 推送 QQ 群消息（QQ 机器人 API v2 主动消息，需配置 Secrets `QQ_BOT_APPID` / `QQ_BOT_SECRET` / `QQ_GROUP_OPENID`，缺任一则跳过）；Issue 正文「改动文件」列出 extract.js 对比出的版本改动文件；API 版本未变化但编辑器页面与最新归档页不同时，从更新后的编辑器主包提取内嵌版本号，**按该版本号提前归档，并跑 extract.js + download.js 提交仓库**，同时把版本写入 `.github/ahead_versions.txt` 记号；Issue 标题带页面 sha256 前缀，已有相同未关闭 Issue 时不重复开。之后 API 更新到该版本时，凭记号识别为「API 已追上提前归档」，不再误判为页面未更新，随后清除记号并正常推进 `last_version.txt`。抓不到页面（或抓到的和上一版一模一样）时照常提交已拿到的内容，只在 Issue 里标「未能获取到编辑器页面，请手动更新」。

## 目录结构

```
extract.js                 从 web/achieves/*.html 提取哈希 → 写入 web/verdata.js（旧版页面改存完整 scripts/styles 清单）
download.js                按 verdata.js 补齐缺失的静态资源到 web/static/（含旧版完整资源 URL，并发 6）
unavailable.json           download.js 记录的 404 资源，避免重复请求
cf-build.sh                Cloudflare Pages 构建脚本：mv ./web/* .（web 变成站点根目录）
functions/                 Cloudflare Pages Functions（必须放在仓库根目录，不能进 web/）
  _lib/proxy.js            代理内核：剥 Origin/Referer、Cookie 域转换、HTML 注入（下划线开头，不会有路由）
  __proxy/[[path]].js      API 路由：/__proxy/<host>/<path>，白名单 *.codemao.cn
  codemao_login.js         登录弹窗页路由：/codemao_login → shequ.codemao.cn/codemao_login（保留原始路径）
.github/                   定时检查上游版本 → 自动归档页面 + 生成数据 + 提交 + 通知
web/
  index.html               启动器主页（MDUI 3 风格）
  launcher.config.js       启动器全部可配置项（改这里，不改 index.html/launcher.js）
  launcher.js              启动器逻辑：读版本数据、生成链接、复制/打开
  launcher.css             启动器样式（使用 mdui 的 MD3 设计令牌）
  vendor/mdui/             本地内置 mdui（CSS + global JS），不依赖外部 CDN
  verdata.js               ★版本数据唯一来源（自动生成，勿手改）
  loader.js                版本穿越核心：读 verdata.js，document.write 出完整 HTML
  proxy-client.js          浏览器侧改写：把 *.codemao.cn 的 XHR/fetch 指向 /__proxy
  _routes.json             只让 /__proxy/* 走 Function，其余静态资源直出
  editor.html              只做两件事：先加载 verdata.js，再加载 loader.js
  achieves/{version}.html  各版本归档页面（extract.js 的输入）
  static/                  已下载的构建产物（js/css/media）
  icon.ico loading.gif images/ ...
docs/                     版本比对与调研文档 + 比对脚本（不是站点内容，不会被 cf-build.sh 发布）
  tools/                  可复用的比包脚本（zh_diff / split_modules / locate_string / token_diff）
```

> `docs/versions-1.8.49-1.8.52.md`、`docs/versions-1.8.40-1.8.47-1.8.55.md` 是逐版本更新总结（后者还写了 1.8.47 产物缺失、1.8.42/1.8.44 为空版本这类「版本本身没有内容」的情况）；`docs/versions-1.8.56.md` 是单版本总结（摄像头异步竞态 + 拖到垃圾桶删除积木的判定重构，附录里有「怎么把模块 id 重排的噪声从 diff 里摘掉」的方法）；`docs/versions-1.8.57.md` 是单版本总结（**网页端关键词识别**：本地 onnx 模型 / 后端 WebSocket 双引擎、共享麦克风采音、56 组拼音词表；另含版本更新公告服务端化。附录里沉淀了「模块 id 可能写成 `48e3`」「模块 id 会被复用」「用 Jaccard 相似度配对重编号模块」三条方法）；`docs/versions-1.8.58.md` 是单版本总结（**舞台加载/渲染诊断埋点**：新模块 `20226` 收集资源缺失与纹理失败、40s 超时、Pixi/WebGL viewport 异常快照；`17341` 的 `loadStageFromBcm` 接入加载跟踪，`87020` 挂 WebGL 上下文与可见性事件；无文案/UI 变化）；`docs/versions-1.8.59.md` 是单版本总结（**契约签署弹窗重写 + 懒加载 chunk 重排**：`CodemaoAgreement` 从 `catui2` chunk 的 CUI 实现迁到 antd Modal + React 18 `createRoot`，接口收进主包 `23092.MG`，`505→8122` 改名、新增 `2721`、删除 `501`/`1682`、`370` 仅模块重编号；文案与流程不变）；`docs/versions-1.8.60.md` 是单版本总结（**移动端舞台健壮性 + 引导诊断埋点**：StageCore `_D` 重绘看门狗、`stage_init` viewport 同步 `stage_viewport_sync`、WebGL1 `vertexArrayObject` 恢复；主包 `20226` 拆成 `93797`（舞台日志+`k5`）/`52693`（render 诊断），`87020→54432`；SDK `getNewWorkMode` iOS `netWorkMode` 兜底；懒加载 chunk `1742` 的引导步骤机 `23053` 全量 `guide_diagnostic` 上报且缺选项不再 throw，`3586` 新增 `77036` 引导诊断工具、`24779` 定位失败守卫、`69513` 重置/原生重做失败上报）；`docs/hidden-env-and-ui-1.8.54.md` 是特殊环境 / 隐藏界面清单（含 `window.kn` 调试 API 全表）；`docs/sdk-mobile-1.8.55.md` 是 **SDK 适配层（`ct` / `tSDK`）技术文档**（启动链路、状态码、全量 API、移动端差异、运行时定位手册）；`docs/api-proxy.md` 是 **API 同源代理** 的设计说明（为什么必须代理、路由格式、白名单、剥了哪些头、已知边界）；`docs/legacy-versions.md` 是 **0.1.0~1.5.5 旧版 CDN 存档** 的路径版本映射与旧版 verdata 结构说明。这几份可以直接当「查具体开关 / 查 SDK 用法 / 查代理行为 / 查旧版映射」的手册用。

## 数据流

```
上游离线包 / 抓取到的 {version}.html
        │  node extract.js
        ▼
web/verdata.js   window.verData = { "1.8.54": { jsMain, jsVendors, ... }, ..., "latest": {...} }
        │                                  │
        │ 首页动态 <script> 加载            │ editor.html 静态 <script> 加载
        ▼                                  ▼
web/index.html + launcher.js          web/loader.js
生成 ?ver=&env= 链接                   拼 CDN 地址，document.write 出整页
        │                                  ▼
        └──────────► ./editor.html?ver=1.8.54&env=production ──► 旧版本前端
```

关键点：**`web/verdata.js` 是唯一版本数据源**。`loader.js` 里不再有内联数据，`download.js` 也从它读取。新增版本只改这一个文件（通过 `extract.js` 生成）。

旧版（0.x/1.x）产物文件名与现代完全不同（`commons` / `vendor` / `blink` / `crc_stage_heart` / `pixi` / `ui_lib`…，且 0.7~1.2.x 的 `main.*.js` 只是 5KB runtime，版本模块 `4147` 在 `commons` 里）。所以 `verdata.js` 里现代条目仍是 6 个 hash 字段，旧版条目额外保存完整 `scripts` / `styles` 绝对 URL（必要时有 `flags`、`initLoading`）。`loader.js` 检测到 `scripts` 数组就走旧版分支，直接按清单输出 `<script defer>` 和 `<link rel="stylesheet">`。`extract.js` **只有 6 个现代字段凑齐才按现代 hash 解析**，否则写 legacy 清单，避免旧版只抠到 `jsMain/cssMain` 后被 loader 用新版本哈希补齐而加载错文件。详见 `docs/legacy-versions.md`。

接口侧另有一条独立链路（和版本数据无关）：

```
旧版本前端 (pages.dev)
        │ proxy-client.js 改写 XHR/fetch：https://api*.codemao.cn/x → /__proxy/api.codemao.cn/x
        │                 改写登录 iframe：shequ.codemao.cn/codemao_login → /codemao_login（保留原始路径）
        ▼
functions/__proxy/[[path]].js + functions/codemao_login.js
        │ 剥 Origin/Referer、Cookie 域转换、HTML 注入 proxy-client.js
        ▼
https://api.codemao.cn/x  /  https://shequ.codemao.cn/codemao_login
        │
        └─ 上游 Set-Cookie 经 proxy.js 改写：Domain=.codemao.cn → Path=/__proxy/（共享代理 Cookie）
           → 之后所有同源 /__proxy/ 请求自动带 Cookie（HttpOnly，不存 localStorage、不碰 token）
```

因为上游接口的 CORS 是**按来源白名单**的（只认 `shequ` / `kn`），对 `pages.dev` 直接回
`Invalid CORS request`，`api-creation` 甚至带 Origin 就 403；而编辑器鉴权靠 Cookie ——
不代理的话编辑器除了静态资源什么都拿不到，登录也不可能生效。细节见 `docs/api-proxy.md`。

## 常用命令

```bash
node extract.js                                  # 扫描 web/achieves → 写 web/verdata.js，并打印相邻版本变动报告
node extract.js --stdout                         # 只看结果不写文件
node extract.js web/achieves web/verdata.js --report CHANGES.txt
node download.js                                 # 下载 verdata.js 里缺失的静态资源

# 归档旧版 CDN 页面（归档名统一用路径版本；JS 里 4147 / 83172 的 i8 只用于核对）
curl -s -A 'Mozilla/5.0' "https://dev-cdn-common.codemao.cn/neko/web/0.6.0/editor/index.html"
node extract.js --report changes.txt && node download.js

# 手动补一个版本（自动流程失败时照这个顺序做）
curl -L --compressed -A 'Mozilla/5.0' -o web/achieves/1.8.57.html https://kn.codemao.cn/editor
node extract.js --report changes.txt && node download.js
git add -A web unavailable.json && git commit -m "归档 tanyue_kn 1.8.57"

# 手动触发一次定时任务（GitHub CLI）
gh workflow run check-offline-update.yml
gh run watch
```

本地预览（不要用 file://，`fetch`/模块行为会不同）：

```bash
cd web && python -m http.server 8123
# http://127.0.0.1:8123/?ver=1.8.54&env=production
```

本地跑 Pages + Functions（要验证 `/__proxy/*` 时必须用它，`python -m http.server` 没有 Function）：

```bash
# 在仓库根目录执行：静态资源指到 web/，functions/ 会被自动识别（不要跑 cf-build.sh，会把 web/* 摊到根目录）
npx wrangler pages dev web --port 8788 --compatibility-date 2026-08-01
curl -s http://127.0.0.1:8788/__proxy/__health     # 自检：应返回允许的主机列表
```

- **目录参数不能省**，否则直接报 `Must specify a directory of static assets to serve, or a command to run, or a proxy port...`。
- **必须带 `--compatibility-date`**：wrangler 不指定时取当天日期，而本地 workerd 二进制只支持到某个上限，会报 `This Worker requires compatibility date "2026-12-09", but the newest date supported by this server binary is "2026-08-11"`。填一个明显早于上限的日期（如 `2026-08-01`）即可。
- 端口被占用时 wrangler 会抛 `ERR_IPC_CHANNEL_CLOSED` / `fatal error: all goroutines are asleep - deadlock`（不是代码错），换个端口重来。
- Windows 上若 npm 缓存目录不可写（`EPERM ... node_cache`），加 `npm_config_cache=/tmp/npm-cache` 前缀。

## 启动器（web/index.html）

- 技术栈：原生 JS + [mdui](https://www.mdui.org)（Material 3 Web Components），已内置在 `web/vendor/mdui/`。
  注意：mdui v3（M3 Expressive）截至当前**尚未发布到 npm**，仓库内置的是最新的 mdui 2.1.5（Material 3 / Material You 实现）。v3 发布后只需替换 `web/vendor/mdui/` 下的两个文件与 `index.html` 的引入路径。
- 所有可选项（版本数据文件路径、入口页、环境列表、调试选项、主题、是否记住选择等）都在 `web/launcher.config.js`，**不要**把这些写死进 HTML/逻辑。
- 调试选项是「URL 参数」的抽象，`loader.js` 基本不解析这些参数，原样交给离线包。三种类型（`kind`）：
  - `switch`（默认）：勾选后写 `param=value`，`value` 缺省为 `1`；
  - `text`：输入框有内容才写 `param=值`（用于 `workId`、`previewUrl` 这类带值的参数）；
  - `select`：从 `options: [{ value, label }]` 里选一个。
- **唯一被 `loader.js` 读的参数是 `proxy`**：`proxy=0` 时不插 `proxy-client.js`（即关掉 API 同源代理，同时登录态也一起失效，因为接口不经过 `/__proxy/` 就没有代理 Cookie）。对应「调试 → 关闭 API 代理」开关（`param: "proxy"`, `value: "0"`），排查「是不是代理把接口搞坏了」时用。
- **`forceProd=1` 只被 `proxy-client.js` 读**（`loader.js` 不碰）：把 `dev-` / `test-` / `staging-` 前缀与 `backend-dev`、`test-api`、`backend-test` 全部改写成生产域名。**必须开**这个才能用「开发」环境 —— 那些 dev 域名从公网 DNS 都解析不了。对应「调试 → 非生产请求走生产环境」。
- 选项按 `group` 归入 `debugGroups`，每组在页面上是一个可折叠的 `<details>`，有已开启项时自动展开；组头和「调试选项」标题右侧显示「已开 N / 总数」。
- 显示条件 `when` **在启动器页自身的地址上判断**（不是启动链接）：`when.environments`（当前环境需在数组内）、`when.query`（启动器地址上需存在的参数，`null` 表示「存在即可」）。`option.when` 缺省时套用 `debugOptionsDefaultWhen`，**当前是空对象 = 不限制环境**。
  依据：bundle 里除 `blockJsonMatchDebug`（`__IS_PC__ && ib() && "1"===param`，`ib()` 即 dev/test 环境）以外，这些参数读取处**没有环境判断**，生产环境同样生效（`show_sensors_log` 只是把上报地址切到 default 项目）。所以只有两项带条件：`blockJsonMatchDebug`（development + `?blockJsonMatchDebug=1`）、`kn-sdk-debug`（启动器地址带该参数，面板才出现）。
  查某个参数的真实生效条件时，去 `web/static/js/main.<hash>.js` 里搜参数名，看读取处附近的 `__IS_PC__` / `__IS_KIDS__` / `ib()` / `_F()` 判断，**不要一律按环境收口**。
- 现有选项覆盖 `docs/hidden-env-and-ui-1.8.54.md` 第 2 章的全部 URL 参数（课程/AI、调试、只读锁定、作品加载来源共 29–31 项）。新增参数直接往 `debugOptions` 里加对象即可，不用改 `launcher.js`。
- 文档里那些**不是 URL 参数**的东西（65 个宿主桥接方法、`window.kn` 的 7 组 API、隐藏界面状态）无法做成开关，留在 `docs/` 里当手册查。
- 深浅色：`mdui-theme-auto|light|dark` 类挂在 `<html>` 上，`index.html` 头部的内联脚本在首屏前按 localStorage 应用，避免闪烁；切换按钮循环 auto → light → dark。
- 版本列表按数字版本降序，`latest` 别名排在最后，默认选中最新数字版本。
- 支持 `?ver=&env=&<debugParam>=1` 预填表单；选择会写入 localStorage（键见 config）。
- **账号信息**（`launcher.config.js` 的 `account`）：登录态完全走 Cloudflare Pages 代理转发的 HttpOnly Cookie（`/__proxy/` 路径下，**不读 localStorage、不存 token**），经同源代理 `GET /__proxy/api.codemao.cn/tiger/v3/web/accounts/profile` 拉 profile，取 `id`（训练师ID）/`nickname`/`avatar_url`。桌面端在右侧 `.side` 里、启动链接卡片上方渲染 `.account-card`；手机端（≤720px）隐藏卡片，只在顶栏显示右上角 `#avatarBtn`，点击弹出 `#accountPopover` 显示信息和退出登录。未登录（401/403）/ 拉取失败时两处都不显示。退出登录 `POST /__proxy/api.codemao.cn/tiger/v3/web/accounts/logout` 由上游清 Cookie 后清空 UI；页面重新可见 / `focus` 时刷新登录态（Cookie 变化没有 `storage` 事件）。会顺手 `removeItem("kn-editor-token")` 清理旧版遗留。本地 `python -m http.server` 预览没有 `/__proxy`，看不到登录卡片，需 `wrangler pages dev`。
- **版本更新提示**（`launcher.config.js` 的 `versionNotice`）：`boot` 加载完版本数据后 `checkVersionNotice()` 与 `localStorage["kn-launcher-seen-versions"]` 里上次打开的版本列表对比；只有比上次最新版本更新（排序在前）的新增版本才弹 `#updateNotice` 弹窗，首次打开只写基线不弹。想重测可删掉这个 localStorage 键再在旧基线状态下打开。

## 修改约定与坑

> ⚠️ **版本下拉菜单必须保留 `::part(menu)` 的 `max-height` + `overflow-y: auto`**（见 `launcher.css`）。mdui 的 `mdui-menu` 没有高度上限，版本一多菜单就会超出屏幕且无法滚动，删掉这段 CSS 会直接复现该 bug。

> ⚠️ **带透明度的 mdui 颜色要用 `rgba(var(--token), α)`，不能写 `rgb(var(--token) / α)`**。mdui 的设计令牌是 `r,g,b` 逗号三元组，混用逗号和 `/` 在 CSS 里是非法值，整条声明会被静默丢弃（表现为边框、分隔线、背景渐变全部消失，且不报错）。

1. **不要手改 `web/verdata.js`**。它由 `extract.js` 生成，手工改动会在下次生成时被覆盖。缺版本就补 `web/achieves/{version}.html`，然后重跑 `extract.js`。
2. **`editor.html` 的脚本顺序不能变**：`verdata.js` 必须在 `loader.js` 之前，`loader.js` 依赖 `window.verData`。
3. `loader.js` 使用 `document.write` 输出整页，所以它必须作为解析期的同步脚本引入，不能加 `defer`/`async`，也不能改成动态插入。
4. 版本之间未改动的产物哈希相同，`loader.js` 会对缺失字段做回溯补齐（先找更新版本，再找更旧版本，最后 `latest` 兜底）。数据文件里出现字段缺失是正常现象。
5. 抓取失败的资源记录在 `unavailable.json`，`download.js` 会跳过它们；这些 URL 在 CDN 上确实 404，不是代码问题。目前记录的就是 **1.8.47 的一整套产物**（`jsMain` / `main-vendors` / `jsBase` / `cssBase`），意味着这一版没法做代码级比对；另外 `web/static/css/main.a641ecdf.css` 是 404 时被当成正常响应存下来的 OSS 报错 XML，别拿它当 CSS 用。
6. 旧版本的 CSS/JS 是内容哈希文件名，**不要**给 CDN 地址加查询参数或改写路径，否则可能命中错误缓存。
7. 静态资源走 `creation.bcmcdn.com`，本仓库的 `web/static/` 只是备份副本，页面本身不依赖它（备份用途）。
8. 部署：Cloudflare Pages 执行 `cf-build.sh` 把 `web/` 内容提到根目录，因此站内路径都写相对路径（`./verdata.js`、`./editor.html`）。
9. **`https://kn.codemao.cn/editor` 就是归档页的正源**：`curl -L --compressed` 拿到的是 8971 字节的同一份 shell（实测与 `web/achieves/1.8.56.html` 的 sha256 完全一致），页面里没有 `window.verData`，`extract.js` 走「从资源 URL 抠 hash」的兜底路径即可正常解析。带 `--compressed` 时 `curl -w %{size_download}` 报的是压缩后大小（≈3.2KB），**不要**用它判断页面是否正常，用 `wc -c` 看落盘后的字节数。
10. **`last_version.txt` 是 CRLF 换行**（`1.8.56\r\n`）。读它必须 `tr -d '\r\n'`，否则 `$NEW_VERSION != $OLD_VERSION` 永远成立，每 6 小时都判定「有更新」。写回去时用 `printf '%s\n'`。
11. 工作流的「页面是否可信」判定有两条，任一命中就在 Issue 顶部写「未能获取到编辑器页面，请手动更新」：①下载失败 / 非 200 / <1024 字节 / 页面里没有 `creation.bcmcdn.com` 或带哈希的产物引用；②与上一版归档页 **sha256 相同或产物签名（`static/{js,css}/名字.hash.ext` 排序后的集合）相同**。用签名兜底是因为历史上有些归档页是浏览器另存（体积不同），只比 sha256 会漏判。
12. 自动流程拿不到页面时**仍然推进 `last_version.txt` 并照常提交**（能归档的就归档），目的是避免同一个版本每 6 小时反复开 Issue。代价是：如果只是 CDN 临时抖动，这一版不会被自动重试，需要照 Issue 里的手动步骤补。
13. **改工作流时别用 heredoc 写多行文本**：`run: |` 是 YAML 块标量，heredoc 结束符 `EOF` 必须出现在「去缩进后的第 0 列」，在 YAML 里就得写到和脚本同级的 10 空格缩进，稍不留神就整段解析失败。Issue/钉钉正文统一用 `printf` 逐行拼装（`{ printf ...; } > issue_body.md`），改文案时也不会碰到这类坑。
14. **`functions/` 必须在仓库根目录，不能放进 `web/`**。`cf-build.sh` 只 `mv ./web/* .`，Functions 目录是 Pages 构建时在**项目根**找的；放进 `web/` 会被当成静态文件搬走，路由直接 404。相反 `_routes.json` 必须在 `web/`（构建输出根），因为它要跟静态资源一起发布。
15. **代理必须剥掉 `Origin`（和 `Referer`）**：`api-creation.codemao.cn` 带 `Origin` 头时返回 **403**，不带是 200。以为「代理只要加个 ACAO 响应头」就会一直 403，别在这上面浪费时间。
16. **代理响应不能透传 `Content-Encoding` / `Content-Length`**：Workers 的 `fetch` 已经把 body 解压了，原样带回这两个头会让浏览器按 gzip 长度解析一段明文，表现为「接口 200 但 JSON 解析失败」。上游原始 `Set-Cookie` 也不能原样透传（`Domain=.codemao.cn` 在 pages.dev 上无效），必须经 `relaySetCookie()` 用 `cookiePathFor()` 改写 Path 后 append。
17. **客户端只改 XHR / fetch，不改标签加载**：离线包所有接口都走 axios（浏览器里即 `XMLHttpRequest`），所以 `proxy-client.js` 挂 `XMLHttpRequest.prototype.open` + `window.fetch` 就够了。CDN（`creation.bcmcdn.com`、`creation.codemao.cn`、`static.codemao.cn`）和七牛（`up.qbox.me`）本身带 CORS 头，**不要**顺手也代理掉，白白多一跳还可能撞上传体积上限。`wss://` 也不改写（跨域 WebSocket 本来不吃 CORS）。
18. **`proxy-client.js` 必须在 app 脚本之前同步执行**：`loader.js` 把 `<script src="./proxy-client.js">` 插在 `<head>` 里、`defer` 脚本之前。改成 `defer`/`async` 或挪到 body 末尾，首屏那批请求就已经裸奔出去了。
19. **登录页不能挂在 `/__proxy/<host>/` 下**。登录页是社区 SPA，路由匹配 `location.pathname`；前缀一变就渲染「404 这个页面找不到啦」（实测过）。必须走 `/codemao_login` 这条**保留原始路径**的路由，主机由 `functions/codemao_login.js` 写死。
20. **登录态完全走代理 Cookie，禁止再把 token 写进 localStorage**。上游登录/接口的 Cookie 常带 `Domain=.codemao.cn` 跨子域共享（登录在 api、保存走 api-creation）；代理转换时 **`Domain=.codemao.cn` 必须落成 `Path=/__proxy/`**，不能用 `/__proxy/<host>/` 把共享 Cookie 锁死在单个上游，否则跨上游鉴权失败，会诱使人退回把 token 放 localStorage 的 XSS 高危方案。host-only / 具体子域 Cookie 才按 `/__proxy/<host>/` 隔离。微信/QQ 三方登录会 `window.open` 到 codemao 域名，不经本站代理，Cookie 落不到 `/__proxy/`，**走不通**。
21. **`dev-shequ` / `test-shequ` 从公网不可达**（DNS 都解析不了），登录页永远指生产 `shequ.codemao.cn`；离线包的 `env` 参数只透传、不参与选主机。别按 env 去拼主机，会得到 502。
22. **代理 HTML 时必须丢掉上游的 `Content-Security-Policy` 和 `X-Frame-Options`**：前者可能拦掉我们注入的脚本，后者会让登录页拒绝被本站 iframe 嵌。另外 HTML 必须注入 `proxy-client.js`，否则登录页自己的请求仍会撞 CORS。
23. **排查登录态**：DevTools Network 看 `/__proxy/...` 请求是否带 `Cookie`、响应是否 200；`GET /__proxy/api.codemao.cn/tiger/v3/web/accounts/profile` 403 就是未登录或 Cookie 作用域没落对（检查 `Set-Cookie` 改写后的 `Path=/__proxy/`）；必要时清站点 Cookie 重新登录。`window.__knProxy` 只剩 `prefix / authMode / forceProduction / rewrite / rewriteIframeSrc / toProductionHost`；旧版遗留的 `localStorage["kn-editor-token"]` 会自动清掉，绝对不要再存 token；`?proxy=0` 整体关代理（登录态也一起失效）。
24. **`forceProd` 只覆盖被代理的 http(s) 请求**：WebSocket（`wss://dev-socketcv…`）、CDN（`dev-cdn-common` / `dev-static`，本来就在 `SKIP_HOSTS` 里）照旧直连；`/codemao_login` 也永远指生产。所以开了它等于「dev 的行为 + 生产的数据」：登录拿到的是生产 Cookie（`Domain=.codemao.cn` 共享到 `/__proxy/`），映射表见 `docs/api-proxy.md`。
25. **代理链路比直连慢一个数量级，所以要把超时抬高**：同一接口直连 0.36s、走代理 5.8s（Worker 到国内源）。离线包 axios 写死 `timeout: 20000`，登录验票这种接口会直接 `ECONNABORTED: timeout of 20000 ms exceeded`。`proxy-client.js` 因此在 `XMLHttpRequest.prototype.timeout` 的 setter 上把**已代理请求**的超时下限抬到 60s（不代理的、已更大的、0 值都不动），并对 >5s 的代理请求打 `[kn-proxy] 慢请求` 日志。Worker 侧仍是 30s，超时返回带 `target` 的 504。改这段时别把 0 值（不超时）当成「小于下限」处理。
26. **工作流每次都下载编辑器页面**（不再只在 API 版本变化时下载）：API 未变化时与最新归档页比 sha256 + 产物签名，不同就判定「API 数据未更新、编辑器已更新」。此时下载更新后编辑器主包（从页面里的 `/static/js/main.<hash>.js` 取 URL），用 `exports={i|i8:"1.x.y"}` 提取内嵌版本号（与 BetterNemo `knpro.js` 的 `readVersion` 读 `exports.i / exports.i8` 一致），按该版本号提前归档到 `web/achieves/<editorVersion>.html`、跑 extract/download 并提交，同时把版本写入 `.github/ahead_versions.txt`（每行一个，首行是注释），最后开 Issue 告警。提取版本号失败时不归档、只告警。提前归档后后续定时任务用「最新归档页」作基线，页面一致就不会重复触发。等 API 更新到该版本时，sanity 先查 `ahead_versions.txt` 记号并与此前提前归档页比对：一致则标记 `prefetched=true`，不判 SAME、不报「页面未更新」，commit 时正常推进 `last_version.txt` 并从记号文件移除该版本。按 extract.js 的 6 个产物字段（`main.js` / `main-vendors.js` / `base.js` / `crc_libs.js` / `main.css` / `base.css`）对比新旧页面，得出 `ahead_changes.txt` 同格式改动文件清单。提前归档告警靠 Issue 标题里的 sha256 前缀去重（`gh issue list --json title` 比对未关闭 Issue）。Issue 正文的「📝 改动文件」段就是 extract.js `--report changes.txt` 里的 `<version> 更新文件：...` 那行（正常更新路径），不是 git 提交的文件列表。
27. **QQ 群推送（`推送 QQ 群消息` 步骤）走 QQ 机器人开放平台 API v2 的主动消息**：
    - 取凭证 `POST https://api.bot.qq.com/app/getAppAccessToken`（body：`appId` + `clientSecret`，即机器人的 AppID / AppSecret，字段名不是 appSecret），响应 `access_token` 有效期 7200s；调接口时 Header 是 `Authorization: QQBot {access_token}`（不是 `Bot xxx`）。每次运行现取即可。
    - 发群消息 `POST https://api.bot.qq.com/v2/groups/{group_openid}/messages`，**不带 `msg_id` 就是主动消息**（带 msg_id 是 60 分钟内的被动回复，会过期）；显式传 `msg_type: 0` 走纯文本，**不要默认用 `msg_type: 2` Markdown**——没申请模板权限会报 304036 / 40034127，且 Markdown 参数不能含换行、不能带 URL。
    - 成功响应是 `{id, timestamp}`，失败是 `{err_code, message, trace_id}`（可能 HTTP 200 但 err_code≠0），判断成功要同时看 HTTP 200、`err_code == 0`、且存在 `.id`。常见错误：40034100 主动消息超频控、40034105 无权限/群设置关了「允许主动发送」、40034101/40054003 机器人不在群里、40054010 不允许发 URL。
    - 主动消息频控：每群每天最多 1000 条、每分钟 20 条（本项目 6 小时一次，远低于限额）；用户可在客户端关闭「允许主动发送」，关了会 40034105。群消息的 `group_openid` 每个机器人不同、且没有查询群的接口，只能从事件拿：`node docs/tools/qq_group_openid.mjs`（需本机 Node ≥ 22，读 `QQ_BOT_APPID` / `QQ_BOT_SECRET`，连网关后到目标群 @机器人 发一句话即打印并退出），或从 `GROUP_AT_MESSAGE_CREATE` / `GROUP_ADD_ROBOT` 事件体的 `d.group_openid` 取。
    - 三个 Secret `QQ_BOT_APPID` / `QQ_BOT_SECRET` / `QQ_GROUP_OPENID` 缺任一或发送失败只打 `::warning::` 并退出 0，不让归档任务变红，也不会阻塞后面的 Issue 创建。

28. **旧版归档名统一用 CDN 路径版本，不要拿 JS 内部版本命名**：`dev-cdn-common` 的旧版页面在 `/neko/web/<path>/editor/index.html`（0.1.0/0.2.0/0.5.0 只有 `/index.html`）。JS 里应用版本优先取模块 `4147` 的 `i8`（0.7.0 起，0.7~1.2.x 在 `commons.*.js`，1.2.2 起才回到 `main.*.js`）；早期没有 4147，只能取 `83172`（Codemao Stage；`47188` 是 Blink）的 `i8`，得到 `0.2.0 → 0.6.1-8`、`0.6.0 → 0.6.1-9`，而 `0.5.0`/`0.6.1` 也是 `0.6.1-9`——拿它命名会撞名覆盖，所以全部按路径版本落盘（`0.1.0` 的 JS 里没有版本号）。全部映射见 `docs/legacy-versions.md`。
29. **不要用现代 loader 的「缺字段就向相邻版本回溯哈希」逻辑套旧版**：旧版 `0.1.0/0.6.1/0.7.2…0.10.2` 只有 `base/main` 两个脚本，若被当成现代条目会把 `main-vendors/crc_libs` 从 1.8.x 借过来，页面直接报错。`extract.js` 判定现代必须 6 个字段齐全，否则写 `scripts/styles`（绝对 URL）；`loader.js` 见到 `scripts` 数组走旧版分支。`download.js` 对旧版条目也只按 `scripts/styles` 原 URL 下载，不能再用 `release` 根拼地址。旧版资源在 `dev-cdn-common.codemao.cn` / `dev-cdn-common.bcmcdn.com` 两个域名下，懒加载 chunk 靠 bundle 自带的 `publicPath` 回原路径，别改写 URL。
30. **旧版特殊全局开关只在归档页内联脚本里**：目前只有 `1.5.0` 需要 `window.__USE_IMAGE_MAKER__ = true`，由 `extract.js` 提取进 `flags`、`loader.js` 输出；其余旧版会自己在运行时重算 `__IS_MOBILE__/__IS_PC__`，loader 预设无害。旧版 `0.1.0` 页面标题是 `Chat`（早期原型），仍按原路径归档。另外 **1.2.2 之前的旧版没有 `#init-loading` 及其移除逻辑**，loader 不能给它们注入加载动画/GIF，否则遮罩永远盖住页面；`extract.js` 用 `initLoading: true` 标记归档页原本含 `id="init-loading"`（1.2.2 起），`loader.js` 只对现代版本和带此标记的旧版输出加载 UI。

## 比对两个版本的更新内容

目标：从「哪个哈希变了」推到「哪个模块的什么行为变了」。压缩后的 bundle 不能直接 diff，按下面四步走。

### 1. 先定位变化的资源（成本最低）

```bash
# 归档页通常只差几行资源引用
diff web/achieves/1.8.53.html web/achieves/1.8.54.html

# 哪些哈希字段变了
node -e "
const fs=require('fs'); global.window={};
eval(fs.readFileSync('web/verdata.js','utf8'));
const d=window.verData,a=d['1.8.53'],b=d['1.8.54'];
for(const k of new Set([...Object.keys(a),...Object.keys(b)])) if(a[k]!==b[k]) console.log(k,a[k],'→',b[k]);
"
```

`base` / `crc_libs` / `main-vendors` / CSS 的哈希没变，就说明这次只动了业务主包（`jsMain`），改动面天然就窄；反之要分别比较。哈希级报告也可以直接看 `node extract.js --stdout`（会打印相邻版本的字段变动），但**它不会告诉你代码改了什么**，下一步才见分晓。

### 2. 字符串全集差集（最省事的过滤器）

```bash
python -c "
import re,collections
def strings(p):
    s=open(p,encoding='utf8',errors='replace').read(); c=collections.Counter()
    for m in re.finditer(r'\"((?:[^\"\\\\]|\\\\.)*)\"|\'((?:[^\'\\\\]|\\\\.)*)\'|\`((?:[^\`\\\\]|\\\\.)*)\`',s):
        c[m.group(1) or m.group(2) or m.group(3) or '']+=1
    return c
a=strings('web/static/js/main.6bfdfdcb.js'); b=strings('web/static/js/main.41ac6fd8.js')
new=[k for k in b if k not in a]; gone=[k for k in a if k not in b]
print('NEW',len(new),[k[:80] for k in new[:20]]); print('GONE',len(gone),[k[:80] for k in gone[:20]])
"
```

判断规则：

- 只剩版本号（`1.8.53` / `1.8.54`）→ 无新文案、无新接口、无新 i18n key，基本可判定为 bugfix 或纯逻辑调整；
- 冒出新的 URL、i18n key、报错文案 → 优先去这些字串附近定位改动，命中率最高。

注意：字节大小差（±几百 B）**不能**用来判断改动量，压缩器重命名会放大/抵消体积差。另外差值里可能夹着超长字符串（内联的正则 / SVG / base64 图片），所以上面统一 `[:80]` 截断——不截断会刷屏几百 KB。

⚠️ **坑：bundle 里的中文是 `\uXXXX` 转义**。直接按 `[\u4e00-\u9fff]` 抓中文字符串，新旧包差集会得到 0 条，看起来「毫无文案变化」，实际可能改了一堆提示语。要先解码再比：

```bash
python -c "
import re
def load(p):
    s=open(p,encoding='utf8',errors='replace').read()
    return re.sub(r'\\\\u([0-9a-fA-F]{4})', lambda m: chr(int(m.group(1),16)), s)
"   # 之后再做中文/文案差集
```

### 2.5 结构化差集（改动面大时先用这个）

当一个版本 6 个哈希全变（base/main-vendors/CSS 都在动）时，字符串差集会被重命名噪音淹没：同一个字符串在两侧被切在不同位置，差集动辄几百条且大多是假的。此时改用**压缩器不会改的标识**做差集，命中率高得多：

| 维度 | 正则 | 说明 |
| --- | --- | --- |
| webpack 导出名 | `([A-Za-z_][\w$]{2,}):function\(\)\{return` | 模块对外暴露的函数名，压缩器不动 |
| 对象属性名 | `\.([A-Za-z_][A-Za-z0-9_]{3,})` | 新增字段/方法一目了然（rename 只影响局部变量） |
| i18n 键值 | `"([a-zA-Z][\w]*(?:\.[\w]+){1,4})":"((?:[^"\\]|\\.)*)"` | 直接读出新增/删除/改写的文案 |
| CSS 类名 | `\.([A-Za-z_][\w\-]*)` | module CSS 类名带 hash 后缀，新增组件/状态一眼可见 |
| 懒加载 chunk | `n\.e\((\d+)\)` / `(\d{3,5}):function\(` | 判断是否新增按需加载模块（新功能常是新 chunk） |

先跑「导出名差集」定位功能域（几十行就够），再对相关属性名看细节，比逐行读 diff 快一个数量级。导出名差集里出现 `handleXxx` / `setXxx` 成对的新名字，通常就对应一个新交互。

### 3. 拆行 diff（把变量重命名噪音压掉）

压缩包的 `;` 和 `}` 是天然语句边界，先拆行再 diff：

```bash
mkdir -p .tmpdiff && python -c "
for src,dst in [('web/static/js/main.6bfdfdcb.js','.tmpdiff/a.js'),('web/static/js/main.41ac6fd8.js','.tmpdiff/b.js')]:
    s=open(src,encoding='utf8',errors='replace').read().replace(';',';\n').replace('}','}\n')
    open(dst,'w',encoding='utf8').write(s)
"
diff -u .tmpdiff/a.js .tmpdiff/b.js > .tmpdiff/d.txt
grep -n '^@@' .tmpdiff/d.txt | head -40   # 先看有几个 diff 区块，锁定范围
```

读 diff 时的三个教训：

1. **压缩器会整体重排变量名**（1.8.53→1.8.54 里 `U→H`、`J→q`、`q→$`、`K→J`、`F→Q`、`ne→re`），一处改动能让整个模块铺开上百行 diff，**别把重命名当改动**，按调用点逐个核对映射。
2. 两侧文本会整体错位，先找「新增的声明 / 新增的条件」，再看它的影响面，比逐行读快得多。
3. diff 行数多 ≠ 大改；几行 diff 也可能是关键分支（本次核心改动只有 `stageDialogId` 声明 + 关闭按钮的一个前置判断）。

### 3.5 token 流 diff（推荐，比拆行 diff 干净一个数量级）

思路：只抽「压缩器不会改的标识」——对象属性名 + 字符串字面量——每行一个，再交给 `git diff`。变量重命名在 token 流里直接消失，剩下的就是真实结构差异。

```bash
python -c "
import re,sys
PROP=re.compile(r'\.([A-Za-z_\$][\w\$]*)')
STR=re.compile(r'\"((?:[^\"\\\\]|\\\\.){0,200})\"|\'((?:[^\'\\\\]|\\\\.){0,200})\'')
def tok(p):
    s=open(p,encoding='utf8',errors='replace').read()
    s=re.sub(r'\\\\u([0-9a-fA-F]{4})',lambda m:chr(int(m.group(1),16)),s)
    out=[('@',m.start(),'S:'+(m.group(1) if m.group(1) is not None else m.group(2))) for m in STR.finditer(s)]
    out+=[('@',m.start(),'P:'+m.group(1)) for m in PROP.finditer(s)]
    out.sort(key=lambda x:x[1]); return [t[2] for t in out]
for p,d in [(sys.argv[1],'.tmpdiff/tok_a.txt'),(sys.argv[2],'.tmpdiff/tok_b.txt')]:
    t=tok(p); open(d,'w',encoding='utf8').write(('\\n'.join(t)+'\\n').encode('utf8','replace').decode('utf8'))
" OLD.js NEW.js
diff -u .tmpdiff/tok_a.txt .tmpdiff/tok_b.txt | grep -c '^@@'
```

实测：1.8.48→1.8.49 用这招只有 24 个 hunk / 308 行，同一对文件按 `;` `}` 拆行是 334 个 hunk / 7466 行。

读 token diff 的两个陷阱：

1. **webpack 模块顺序/编号变化会让整段代码表现为「先删后加」**，一次能刷出几百行假新增（1.8.52 里就有一批 383 行的假新增，内容在上一版已存在）。看到大块新增**不要直接下结论**，回到两个文件里数关键字出现次数确认（例：`10005`、`markdownVersion` 在 1.8.51 为 0、1.8.52 为 1，才算真新增）。
2. `P:t0` / `P:t1` / `case NN` 这类转译产物会随控制流微调而变，属于噪音，忽略即可。

### 3.6 三条「一眼判据」（比读 diff 更快）

1. **判空版本用逐字节比较**：体积完全相同、token 流 0 hunk 时，别再读 diff，直接比字节。1.8.41→1.8.42 全文件只差 9 个字节（模块 `4147` 的 `e.exports={i8:"1.8.41"}` → `"1.8.42"` + sourceMappingURL），一眼定性为「只改版本号重新打包」。
2. **懒加载 chunk 也能从 CDN 取**：`https://creation.bcmcdn.com/neko/web/release/static/js/<id>.<hash>.chunk.js` 直接下。主包只改 `n.e()` 映射表、正文没动时，实质改动全在 chunk 里 —— 1.8.43→1.8.44 就是这种情况（chunk `6062` 只是压缩器把 `l`/`u`、`g`/`w` 对调）。
3. **归档页的引用方式能判「抓取来源」**：`src="https://creation.bcmcdn.com/…"` + JS 动态插 CSS = 线上页面；`src="./static/…"` + `<link>` 直引 + 空的 retry `<script>` + `${PAD_ZOOM}` 未替换 = 离线包 / 构建前模板。1.8.47 是后者，且它 6 个哈希里有 4 个在 CDN 上 404（`unavailable.json` 已记录），连 `web/static/css/main.a641ecdf.css` 存的都是 OSS `NoSuchKey` 报错 XML（418 B，被当成正常响应存了）—— 这一版只能记「未发布 / 已回滚」，不要硬做结论。

### 3.7 先按模块切包，再 diff（模块 id 重排时的唯一可行路径）

1.8.55→1.8.56 踩到一个更麻烦的情况：**webpack 模块 id 整体重排**（`4876→60501`、`60501→13825`、`16424→32764`），整个 bundle 的 token diff 直接给出 208 个 hunk，八成是 `n(4876)`→`n(60501)` 这种引用重编号。可行路径：

```bash
# 按 ,ID:function(e,t,n){ 切出模块表，先按「正文完全相同」配对，剩下按体积排序
python -c "
import re,collections
BND=re.compile(r'[,{](\d{2,7}):function\(e,t,n\)\{')
def mods(p):
    s=open(p,encoding='utf8',errors='replace').read()
    st=[(m.group(1),m.start()) for m in BND.finditer(s)]
    return {mid:s[pos:(st[k+1][1] if k+1<len(st) else pos+400000)] for k,(mid,pos) in enumerate(st)}
O=mods('OLD.js'); N=mods('NEW.js')
inv=collections.defaultdict(list)
for m,b in N.items(): inv[b].append(m)
print('identical',sum(1 for b in O.values() if b in inv),'/',len(O))
for m,b in sorted(O.items(),key=lambda kv:-len(kv[1])): 
    if b not in inv: print(m,len(b))     # 未配对 = 改过或新增，按体积降序看
"
```

判读规则：**体积差只有 1–30 B 的未配对模块基本都是「引用了被重编号的模块」**（`60501` 和 `13825` 都是 5 位，长度还不变，只能靠内容识别）；只有体积差几十 B 以上、或含新增函数/新增状态的模块才需要细读。1.8.56 用这招把 476→478 个模块缩到 13 个真正改动的（其中 2 个是新增模块）。

⚠️ **切包正则必须允许「科学计数法 id」**：webpack 会把 `48000` 写成 `48e3`、`1000` 写成 `1e3`。正则只写 `\d+` 时这些 id 不算边界，**它的整段内容会被并进前一个模块**，表现为「前一个模块凭空长了一两 KB」。1.8.57 初版脚本就因此把 `48e3`（弹窗集合，+1.7 KB）的改动误记到前面那个「压缩图片」小函数上。正确写法：`[,{](\d{1,7}(?:e\d{1,3})?):function\(\s*e\s*,\s*t\s*,\s*n\s*\)\{`（`48e3` 归一成 `48000`）。

⚠️ **模块 id 会被复用，不能按「同 id 体积变化」判改动**。1.8.57 里 `86322` 从 8557 B 掉到 281 B，看着像模块被砍，实际是旧内容搬去了 `868`，而 `86322` 被一个全新的小模块占用了。判据：同 id 体积变化超过 50% 且新模块很小 → 先去「只在某个包出现的 id」列表里找体积相近的项。

**重编号 + 复用同时发生时用「内容相似度」配对，不要用体积**：对每个模块取「属性名 + 字符串字面量」多重集，算 Jaccard；先按正文完全相同配对，剩下的贪心取相似度 > 0.5 的，未配对的才算真新增。1.8.57 的 `32764 → 87020`（1.7 MB）体积只差 4 KB，Jaccard 相似度 0.95，能可靠配上。

**新增的懒加载 chunk 可以直接从 CDN 取**，不必等本地归档：chunk 文件名映射表在 `main.*.js` 里（`static/js/` + 名字/编号 + `.` + hash + `.chunk.js`），URL 形如 `https://creation.bcmcdn.com/neko/web/release/static/js/8319.64ac55ba.chunk.js`。判断「是新 chunk 还是老 chunk 改哈希」时用这一招，比读 diff 快得多（1.8.57 的 `8319` 就是这么确认的：219 KB，`LocalKeywordWorkerClient`）。

现成脚本在 `docs/tools/`（不会被 `cf-build.sh` 发布），两个文件路径做参数，后续版本直接复用：

```bash
python docs/tools/zh_diff.py OLD.js NEW.js            # 中文字面量差集（判断有没有新文案）
python docs/tools/split_modules.py OLD.js NEW.js      # 切包 + 相似度配对 + 真新增清单
python docs/tools/locate_string.py BUNDLE.js "文案"    # 反查文案落在哪个模块
python docs/tools/token_diff.py OLD.js NEW.js 18941:18941 32764:87020   # 单个模块对差集（支持跨 id）
```

另有一个与比包无关的小工具：`node docs/tools/qq_group_openid.mjs` 用来取 QQ 群的 `group_openid`（见「修改约定与坑」第 27 条）。

配套两条：

- **token 过滤一定要丢掉 1–2 字符的标识符**。压缩器整体重排短名后，每个 hunk 都会变成 `return ve.rq → return Ne.rq`；只保留「字符串 + 数字 + 长度 ≥3 的标识符」，hunk 数才能从 208 掉到十几个。
- **判「有没有新文案」用解码后的中文字面量集合**，不要用整包字符串差集：`set(re.finditer(r'"([^"]*)"'))` 只统计含 `[\u4e00-\u9fff]` 的条目，1.8.56 两侧都是 3228 条且完全相同 → 一句话定性「没有新提示语」。

⚠️ **坑：单引号会让字符串差集彻底失真**。压缩代码用双引号，但字符串里可能出现撇号（`don't`、`")})`、`'))`），于是 `'((?:[^'\\]|\\.)*)'` 会从一个撇号跨到几十万字符外的另一个撇号，产出「新增了一整段代码字符串」的假条目（1.8.56 初版脚本里 42 条「新增字符串」有 30 多条是这么来的）。**只匹配双引号＋反引号**，必要时给匹配长度加上限。

### 3.8 懒加载 chunk：名称别名、递归依赖、哈希变更判读（1.8.59）

- **实际文件名不一定等于 `<id>.<hash>.chunk.js`**：`__webpack_require__.u` 的函数里有名称表（`501→catui2`、`1359→entry_hardware`、`4142→stage_animation`、`6125→quill`）。`501` 的真实文件是 `catui2.<hash>.chunk.js`，按 `501.<hash>` 直接请求会拿到 421 B 的 OSS `NoSuchKey` XML；下载前先解析名称表，或看到几百字节 XML 就当命中别名处理。
- **chunk 会再 `n.e()` 加载子 chunk**：只下载主包 `Promise.all` 里列出的 chunk 不够。1.8.59 的 `8122` 在弹窗打开时才 `Promise.all([t.e(6348), t.e(2721)])`，新功能 `CodemaoAgreement` 在 `2721` 里；要顺着 `n.e()` 递归取，才能拿到真正的新增代码。
- **切 chunk 内模块不能用主包严格正则**：chunk 模块参数名可能是 `(e,n,t)`，用宽松版 `[,{](\d{1,7}(?:e\d{1,3})?):function\(` 并对科学计数 id 归一。chunk 顶层可能多一行 `"use strict";`，会让若干小模块各少十几字节，属噪音不是改动。
- **哈希变了 ≠ 逻辑变了**：1.8.59 的 chunk `370` 新旧等长（1,444,635 B），仅模块 `51200→56164` 重编号与 `80418` 的 `register(n(...))` 同步改，token 差集为空；先按模块正文配对，再决定要不要读 diff。

### 3.9 主包哈希变了先查运行时 chunk 表（1.8.60）

- **6 个产物字段只看 `jsMain` 变不能说明改动只在主包**：`main.*.js` 里 `__webpack_require__.u`（JS 哈希映射）与 `__webpack_require__.miniCssF`（CSS 哈希映射）各有一张 `{chunkId:"hash"}` 表；1.8.60 只变 `jsMain`，但那两张表里 `1742: ce57d8e8→be7eb004`、`3586: 53fb6d8d→1ef10e19`，引导步骤机 `23053` / 新诊断模块 `77036` 都在 chunk 里。做法：截出两个函数之间的 `(\d+):"([0-9a-f]{8})"` 做 key  diff。
- **chunk 内模块参数名不固定**（`(e,t,n)` / `(t,e,n)` / `(e,t)`），切块正则用 `[,{](\d{1,7}(?:e\d{1,3})?):function\(`；chunk 通常 6–15 个模块，直接列 `only OLD/NEW` 与 `changed` 再逐个看即可（本版 `3586` 12→13 模块，只有 `24779` / `69513` 改动 + `77036` 新增）。
- **新模块常是「诊断工具」被多处 import**：先搜 `n(新id)` 找全接入点（本版 `77036` 被 `23053` / `24779` / `69513` 引用）；诊断类改动还要确认 `env !== "dev"` / `__IS_MOBILE__` 之类的闸门（本版 `77036.GB()` = `__IS_MOBILE__ && env!=="dev"`，`93797.k5()` 同受 `env!=="dev"` 门控）。
- **字节守恒核验**：主包文件字节差 = 各模块**原始**字节差之和（本版 `+4530+194+60+2591+1575-3959 = +4991 B`）。若切包脚本先解码 `\uXXXX`，模块差之和会与文件差差 `5 ×（新旧转义数之差）`（本版 chunk `1742` 解码后 +2076 B、文件只 +1966 B），别把差值当成漏模块。
- **中文差集消失项先看是不是 `Error` message**：`zh_diff` 唯一消失 `子菜单未找到` 其实是旧版 `throw new Error("子菜单未找到")` 的 message，用户可见的弹窗文案仍是「找不到指定选项值」；要回到代码确认它只是「失败处理路径从 throw 改为上报+收尾」。

### 4. 落到「模块 + 语义」

结论必须回答四件事：**改了哪个模块、原来什么行为、现在什么行为、什么条件下不同**。示例（1.8.53→1.8.54）：

> 语音识别弹窗：关闭按钮原来无条件执行收尾（停录音、停监听、复位状态）；现在先检查舞台弹窗栈里是否还有别的 `RECOGNITION` 弹窗（比对 `stageDialogId`），有就跳过收尾。修的是「同时打开多个语音识别弹窗时，关掉 A 会把 B 正在进行的录音掐断」。

### 其它

- `web/static/js/` 里已有各版本 bundle 备份，可直接拿来比；缺文件先 `node download.js`。
- 临时文件放项目根的 `.tmpdiff/`（用完 `rm -rf .tmpdiff`），**不要**在 `web/` 下造中间文件，否则会被 `cf-build.sh` 一起发布。
- 归档页的内联 `<script>` 别跳过：平台判定（`__IS_MOBILE__` / `__IS_PAD__` / `__PLATFORM_OVERRIDE__`）、`__PAD_ZOOM__`、`__IS_MINIPROGRAM__` 都在这里，业务包里大量引用这些全局量。包里的 `padZoom`、`isPad()`、UA 正则对不上时，先回头看归档页 diff。
- 归档页会因为 prettier/压缩开关变化而整文件重排（1.8.52 起变成单行），此时 `diff achieves/*.html` 会显示「全文替换」，毫无信息量。正确做法是把那段内联脚本单独抽出来比：`python` 取 `if (typeof globalThis === 'undefined')` 到 `</script>` 之间，再按行 diff，通常只剩缩进差异。
- 判断「只是重排/重命名」的证据：文件字节数完全相同但 md5 不同（base.js/base.css 这类），通常只是 webpack 模块号平移或 CSS 块顺序变化，无用户可见改动。
- **「同体积但未配对」的模块先查版本号替换**：模块体积不变、但正文哈希不同时，拆行 diff 若只差 `e.exports={i:"1.8.x"}` 一行，就是纯版本号模块，不算逻辑改动（1.8.58 的 `81197` 即是；同文件里其它模块的差异要单独再看）。仅主包变动时先跑 `split_modules.py`，相同正文的几百对会直接过滤掉，剩下未配对/相似度配对的才值得读。

## 在 bundle 里定位运行时对象（以 SDK 为例）

需要「从控制台拿到某个单例」时（SDK、store、Bridge），按这个方法走，比满文件搜字符串快：

1. **先找导出签名，再确认实例是不是同一处创建**。SDK 适配层的特征是
   `n.d(t,{$:function(){return ct}})` + 模块内同时出现 `initToolConfig` / `tSDK` / `hasNativeMethod`，
   模块末尾 `ct=new st`。1.8.52–1.8.55 都在 **模块 `56767`**（`main.<hash>.js`），导出名是 `$`：
   `require(56767).$` 就是 SDK 单例，`.sdk` 是原生注入的原始 `tSDK`（`init()` 前为 `undefined`）。
2. **别用 `.sdk` 判命中**：`init()` 没跑完时它永远是 `undefined`，扫描会全部落空。用 `typeof m.$.initToolConfig === "function"` 判。
3. **扫描要「先读源码、后 require」**：`req.m[id]` 是模块工厂，`Function.prototype.toString` 能拿到源码，属性名不会被压缩，用它过滤再 `req(id)`，避免执行几千个无关模块的副作用。
4. ⚠️ **`webpackChunkneko.push` 的第三个参数不是只有一个**。4 个 entry（`base` / `crc_libs` / `main-vendors` / `main`）各带一份 runtime，`push` 是链式的（`n.push=t.bind(null,n.push.bind(n))`，`t` 里先跑自己的回调、再调上一个 runtime），
   所以 `let req; push(...,r=>req=r)` 最终拿到的是**最后执行的那个 runtime**（`base.js` 的 require），`req(56767)` 会直接抛错。
   正确写法：`const reqs=[]; push(...,r=>reqs.push(r));` 再 `reqs.find(r=>r.m && "56767" in r.m)`。
5. 注入时机：脚本必须晚于 `main.js`（归档页顺序是 `base → crc_libs → main-vendors → main`），否则 SDK 模块还没注册。

细节与全量 API 见 `docs/sdk-mobile-1.8.55.md`。

## 作品运行 vs 单块积木调试（运行时入口与纯积木可观测差异，1.8.60 查证）

- **全量运行**：主包模块 `2318`（约 248k 处）`cG.get_instance().start(compileEntities(getUncompiledEntities()))`。`getUncompiledEntities()`（模块 `52788` 的 `q(false)`）= 所有角色/场景/自定义积木工作区；`compileEntities` 即模块 `52788` 的 `$`，调 `heart.compile(e, undefined, false)`。`crc_libs` 的 `JSONEntityCompiler.compile_from_workspace_json`（模块 `23984`）在过滤参数为空时**只保留 `hat_block_type` 的栈根**（`HAT_BLOCKS` / 事件 / responder / `restart_when_finished`），无帽子的散栈不编译。
- **单块调试**：点击积木（`mousedown/touchstart`）→ 模块 `52788` 的 `V`：`getRootBlock(块)` 取栈根；`q(true)` 只返回「当前工作区实体 + 全部 procedure 工作区」；`a = {根块id:true, ...所有 procedureId:true}`；`$(r, a)` 调 `compile_from_workspace_json(..., e=a)`，**只编译根 id 在 `a` 中的顶层栈**（散栈、procedure 定义也算）；`cG.startDebugging(c, a)` → 模块 `36307` 的 `R.start(e,t)` 里 `heart.core.set_config({user_debug_mode: !!t})`，并跳过 `resetBroadcastsDict`。其余脚本/角色/场景完全不编译，事件 responder 不注册。
- **解释器切换**：`crc_libs` 模块 `27325` 的 `RuntimeManagerImpl`：`user_debug_mode` 时 `interpreter_factory = drf`（模块 `11742` DebugRunnerFactory → `60185` DebugRunner，AST 逐块解释，无父级的结果块会发 `block_run_result` 给 UI 显示数值气泡）；否则 `orf`（模块 `10980` OptiRunnerFactory → `36262` OptiRunner，执行 `OptiCompiler` + `OptiProgramCache` 的预编译程序）。`heart.compile(e,t,!t&&void 0)` 的第三参两边都落 `false`，并不存在「另一套编译器」，差异是**编译目标过滤 + 两套 runner**。
- **积木读不到模式**：`user_debug_mode` 在 crc_libs 只用于切 `interpreter_factory` 与配置变更检查；主包 `isDebugMode` 只出现在编辑器 UI / 云变量 / 排行榜 / 判题埋点。没有「是否调试模式」报告积木。
- **纯积木可观测差异**：
  1. **编译范围（推荐）**：其它栈/实体在单块调试里不存在 → 哨兵脚本（`当开始被点击`，或 `当接收到广播` 设全局变量）+ 测试栈「`广播 [x] 并等待`（或等待一帧）→ 读变量」：全量时哨兵运行=设定值，调试时保持初始值。`当作为克隆体启动时` 同理（克隆脚本是另一条栈，不被编译）。哨兵必须放在不会被点的另一条栈/实体；点击测试栈本身时哨兵不会编译。
  2. **`isDebugMode` 写入拦截**：主包 `variables_set` / `change_variables` 目标为 `PublicCV`（云变量）时弹「调试模式下无法修改云变量的值」并直接 return；`update_ranking` 同样被拦；`initRuntimeCloudData`（模块 `52788`）在 `isDebugMode` 时跳过云变量服务端取值。可用「设置云变量→立刻读回比较」当探针（需云变量/登录权限，且全量会真写服务器）。
  3. **散栈**：没有帽子积木的顶层栈只在单块调试（点它）时被编译运行，全量被 `hat_block_type` 过滤。
- **同栈识别（空分支 bug，1.8.60 查证）**：`DebugRunner.eval_cond`（crc_libs 模块 `60185`）循环 `for(;u<n&&u<s;){var w=t[u]; if(void 0!=i[u]&&void 0!=w){…评估条件…} else u+=1,a.branch_n+=1}` —— 分支体 `child_block[u]` 为空（`undefined`，如 `如果` 的 then 分支没接积木）时**连带条件一起跳过不评估**，循环结束后 `n==s+1` 直接执行 `child_block[n-1]`（else 分支）。全量运行的 `OptiCompiler.compile_conditional`（模块 `67363`）对已定义条件照常求值并置 `if_matched`，空分支编译成空语句不影响，else 由 `if (!matched)` 门控。因此纯积木只需**一个输出类函数 + 一个条件**：`定义函数 f（返回）：如果 <1 = 1> 那么（空，不接积木）否则 返回 "debug"；之后 返回 "run"`——全量返回 `"run"`，单块调试点调用栈时跳过条件、无条件进 else 返回 `"debug"`。也可用无返回值函数/顶层栈的 `如果<真>那么(空)否则 <语句>` 产生行为差异。注意条件必须为真、else 分支必须存在；输出函数末尾保留 `返回` 以通过 `all_branches_return` lint。**版本追溯**：存档里 6 个 `crc_libs` 构建（`8196dbd1`=1.8.31–1.8.46/48–51、`cce421af`=1.8.47、`a21338b6`=1.8.52、`02658503`=1.8.53–55、`a311c78d`=1.8.56、`156b7983`=1.8.57–60）的 `eval_cond` 归一化后逐字一致（2451 B），`conditional_json_to_json` / `OptiCompiler.compile_conditional` 也一致，且所有 `main` 都已有 `startDebugging/tryBlockIds/user_debug_mode`；最早存档 1.8.31（2026-06-21）就已存在，仓库无更早样本 → 无法定位具体进入版本，只能说 **≤1.8.31**（疑随 DebugRunner/单块调试初版引入）。
- **边界**：孤立的单栈**可以**用上述空分支 bug 区分（不需要哨兵/其它实体/云变量）；但条件为假、无 else、或分支非空时差异不成立。DebugRunner / OptiRunner 的耗时差不可靠。调试模式点事件响应帽（`当角色被点击` / `当按下按键` / `当接收到广播` 等）只注册 responder、要等事件触发（`当切换到当前屏幕` 会因启动后 `setRunningGroup` 发 `running_group_activated` 动作而在启动时触发）；`当开始被点击` 与散栈是 runnable，直接启动。
- **`block_run_result` 数据流（安全查证）**：只有 `DebugRunner`（`crc_libs` 模块 `60185`）在无 `parent_block` 的结果块求值完成且值非 `undefined` 时发 `{root_block_id: interpreter_id, block_id: a.id, result}`；主包只在模块 `36307` 的 `B` 里订阅 → 模块 `52788` 的 `U(block_id, result)` → `BlinkComponentStore` → React 组件 `Vf`（`children: {blockValue}` 纯文本）。`U` 里布尔转 `Msg.LOGIC_BOOLEAN_*`、数组 `toString()`、带 `list_id` 的对象只 `console.warn`；`block_id` 只进 `mainWorkspace.get_block_by_id`（`blockDB_` 是 `Map`）和数值定位，不进选择器/HTML。React 文本自动转义、无 `dangerouslySetInnerHTML`，正常全量 `OptiRunner` 不发此事件（无 XSS/HTML/CSS/原型链注入）。残余：`result === null` 在 `n.list_id` 处抛 TypeError（被 DebugRunner `step()` 捕获成 `unknown_system_error` 停运行）；非数组对象结果会让 React 渲染报错（自伤型）；仅可伪造气泡文本做视觉欺骗。

## 脚本变量被渲染成函数参数颜色（1.8.31–1.8.60 始终未修）

- **现象**：自定义函数里用了「脚本变量」取值积木（`script_variables_value`），重新进入/加载该函数工作区后，积木从橙色（`ORANGE_2`）变成函数参数的紫色（`PROCEDURE_2` / `#8357FF`）。
- **根因链**：`main` 里 `script_variables_value` 的 JSON 定义复用了函数参数那套突变器 `mutator:"param_block_mutation"`、`extensions:["param_block"]`（初始色 `%{BKY_ORANGE_2}` 正常）。而 `param_block_mutation.domToMutation` **无条件**调 `Tt(e,this)`（各版本压缩名不同：`jt`/`zt`/`Et`/`Tt`）：取 `workspaceManager.getCurrentEntityId()` → `BcmInstance.getProcedure(id)`，只要当前实体是 procedure（在函数工作区里 `currentEntityId` 就是 procedure id），就 `set_colour(theme.block_color[tJ[r.color||"PROCEDURE_1"] || "PROCEDURE_2"])`，把积木刷成函数参数色。函数头里的 `procedures_2_stable_parameter` 也共用同一个 `Tt`，所以两者颜色一致。
- **影响面**：`script_variables_param`（声明块里的小参数块）和普通 `variables_get` 不受影响（不走该 mutator）；全局积木搜索（模块 `56679`/旧 `63514`）的色条 `block_extra_dataset.colour = 临时 block.get_colour()` 也走同一条 `get_colour()`，同样会被带偏。
- **版本追溯**：逐版核对 `main`（1.8.31–1.8.60，1.8.47 main 缺失但 46/48 两侧一致）：`script_variables_value` 定义、`param_block_mutation.domToMutation` 的 `Tt(e,this)` 调用、`Tt` 函数体（忽略压缩改名）**全部一致**；主题里的 `ORANGE_2`/`PROCEDURE_2` 与 `tJ` 映射、`crc_libs` 的 `get_colour` 也没有承载该修复。结论：**最早存档 1.8.31 就有，1.8.60 仍存在，仓库内无修复版本**（若官方后来修过，只能是未归档的 1.8.61+，或早于 1.8.31 的来源无法验证）。修法应是 `Tt`/`domToMutation` 对 `script_variables_value` 跳过，或换掉它借用的 mutator。

## 校验清单

改完启动器或数据流后，至少确认：

- `for f in web/loader.js web/launcher.js web/launcher.config.js extract.js download.js; do node --check "$f"; done` 无语法错误
- 打开 `/` 能看到版本下拉、环境分段按钮、调试开关，链接随选择实时变化
- 版本下拉能滚到最后一个版本（菜单高度受 `::part(menu)` 限制，见 `launcher.css`）
- 打开 `/editor.html?ver=<版本>&env=production` 能进入对应版本前端；未知版本会显示「未收录的版本」提示页
- 手机宽度（≤900px）单列布局、深浅色下文字与控件对比度正常

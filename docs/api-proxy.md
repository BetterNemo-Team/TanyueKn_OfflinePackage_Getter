# API 同源代理 + 登录态桥（Pages Function）

修复两件事：

1. KittenN 离线包跑在 Cloudflare Pages 上，接口被 CORS 拦死；
2. 登录弹窗（`shequ.codemao.cn/codemao_login`）能登进去，但编辑器始终没有登录态。

两件事同一个根：**`*.codemao.cn` 的 CORS 是按来源白名单的，而登录态是 Cookie**。

## 问题

离线包的 `main.js` 里有一张 host 映射表（`o.ZP`），production / development 两套：

| 用途 | production | development |
| --- | --- | --- |
| `creationServiceHost`（作品、离线包、保存） | `https://api-creation.codemao.cn` | `https://dev-api-creation.codemao.cn` |
| `commonServiceHost` / `apiCodemaoHost` | `https://api.codemao.cn` | `https://backend-dev.codemao.cn` |
| `openServiceHost` | `https://open-service.codemao.cn` | `https://dev-open-service.codemao.cn` |
| `aiServiceHost` | `https://cr-aichat.codemao.cn` | `https://dev-cr-aichat.codemao.cn` |
| `socketCvServiceHost` | `https://socketcv.codemao.cn` | `https://dev-socketcv.codemao.cn` |
| `formatConversionHost` | `https://autojudge.codemao.cn` | `https://dev-autojudge.codemao.cn` |
| `coneAiServiceHost` | `https://cone-ai-web.codemao.cn` | `https://dev-cone-ai-web.codemao.cn` |

（test 环境把 `dev-` 换成 `test-`，common/api 是 `test-api.codemao.cn`；staging 前缀是 `staging-`，common/api 是 `backend-test.codemao.cn`。这些非生产域名从公网**不可达**，本地/线上都连不上，别指望它们。）

实测结论（这三条决定了整个方案）：

```bash
# 1) 上游只对自家域名回 CORS，对 pages.dev 直接由服务端拒绝
curl -s -D- -o /dev/null -H 'Origin: https://shequ.codemao.cn'  https://api.codemao.cn/tiger/v3/web/accounts/profile | grep -i access-control
#   → Access-Control-Allow-Origin: https://shequ.codemao.cn / Allow-Credentials: true
curl -s -D- -o /dev/null -H 'Origin: https://xxx.pages.dev'     https://api.codemao.cn/tiger/v3/web/accounts/login
#   → "Invalid CORS request"（服务端 CORS 过滤器拦的，不是浏览器）

# 2) api-creation 甚至带 Origin 就 403
curl -s -o /dev/null -w '%{http_code}\n' -H 'Origin: https://xxx.pages.dev' \
  'https://api-creation.codemao.cn/common/config/offline-package-search?project_name=tanyue_kn&env=production'
#   → 403（不带 Origin 是 200）

# 3) 不带 Origin 时上游完全正常
#   → 所以代理的职责就是「同源 + 剥 Origin」
```

登录态的坑更深一层：编辑器的 axios 全是 `withCredentials: true`（Cookie 鉴权），而登录弹窗是**跨域 iframe**。跨域 iframe 里拿到的 `.codemao.cn` Cookie 永远传不到 `pages.dev`，而 iframe 的 `postMessage` 只回 `{nickname, userId, avatar, authType, source}`。所以需要代理把登录页与接口一起同源化，并把上游 Cookie 按原始 Domain 作用域改写到本站（详见下面的「Cookie 域转换」）。

## 方案

```
页面 (pages.dev)
  │ proxy-client.js: XHR/fetch 的 https://api*.codemao.cn/x → /__proxy/api.codemao.cn/x
  │                  iframe 的 https://shequ.codemao.cn/codemao_login?... → /codemao_login?...
  ▼
/__proxy/<host>/<path>      ← 同源，无 CORS 参与        /codemao_login  ← 同源，保留原始路径
  │ functions/__proxy/... 剥 Origin/Referer             │ functions/codemao_login.js
  ▼                                                      ▼
https://<host>/<path>                                   https://shequ.codemao.cn/codemao_login
```

文件分工：

| 文件 | 作用 |
| --- | --- |
| `functions/_lib/proxy.js` | 代理内核：剥头、Cookie 域转换、HTML 注入、超时与错误 |
| `functions/__proxy/[[path]].js` | `/__proxy/<host>/<path>` 路由，白名单 `*.codemao.cn` |
| `functions/codemao_login.js` | `/codemao_login` 路由，把登录页**按原始路径**映射到 shequ |
| `web/proxy-client.js` | 浏览器侧：改 XHR/fetch、改登录 iframe（鉴权全走代理 Cookie，不碰 token） |
| `web/_routes.json` | `include: ["/__proxy/*", "/codemao_login"]`，其余静态资源直出 |

`web/loader.js` 在生成页面时插入 `<script src="./proxy-client.js"></script>`（在 app 脚本之前、同步执行），
`?proxy=0` 时不插入 —— 对应启动器「调试 → 关闭 API 代理」开关。

### 路由格式

```
/__proxy/<上游主机名>/<原始路径>?<原始查询>      # 接口
/codemao_login?<原始查询>                        # 登录弹窗页
```

```
https://api.codemao.cn/neko/works/123?x=1
→ /__proxy/api.codemao.cn/neko/works/123?x=1
```

自检：`GET /__proxy/__health` 返回 200 和 `scope: "*.codemao.cn"`，部署完先打这个。

### 登录页为什么必须保留原始路径

登录页是社区 SPA，路由匹配的是 `location.pathname`。挂在 `/__proxy/shequ.codemao.cn/codemao_login`
下时 pathname 变成一长串前缀，SPA 直接渲染「404 这个页面找不到啦」（实测）。
所以登录页单独走 `/codemao_login` 这条路由，主机由 Function 写死，pathname 与上游一致。

上游只指生产 `shequ.codemao.cn`：`dev-shequ` 等域名 DNS 都解析不了，指过去只会 502。

### 转发的头

丢：`Origin`、`Referer`、`Accept-Encoding`、`Content-Length`、`Sec-*`、`CF-*`、`X-Forwarded-*`、逐跳头。

留：`Cookie`（**域转换后**的，见下）、`Authorization`、`Content-Type`、`Accept`、`Language`、业务自定义头。

响应侧丢：`Content-Encoding`（Workers 的 fetch 已解压，透传会让浏览器解码失败）、`Content-Length`、
`Content-Security-Policy`、`X-Frame-Options`（不然登录页拒绝被本站 iframe 嵌）、`Server` 等，并加
`X-KN-Proxy: <上游主机>` 便于确认走的是代理。

### Cookie 域转换

浏览器绝不会把 `.codemao.cn` 的 Cookie 发给 `pages.dev`，所以代理自己做一层转换：

- 上游 `Set-Cookie` → 去掉 `Domain`，按原始 Domain 作用域改写 `Path`：
  - `Domain=.codemao.cn`（跨子域共享）→ `Path=/__proxy/`，之后对 api / api-creation / shequ 等**所有**代理上游的请求都会带上，等价上游的 `.codemao.cn` 共享 Cookie；
  - `Domain=某.codemao.cn` → `Path=/__proxy/某.codemao.cn/`；
  - host-only → `Path=/__proxy/<host>/`（不同上游的会话互不覆盖）；
- 统一补 `SameSite=Lax` / `Secure`，其余属性（`HttpOnly`、`Max-Age` 等）保留；
- 下次请求浏览器只在访问对应代理路径时带上 Cookie，Function 再原样送回上游。

### 登录态：代理 Cookie（关键）

完全依赖同源代理 Cookie，不抓 token、不写 `localStorage`：

1. 登录 iframe 被换成同源 `/codemao_login`，页面 HTML 由 Function 注入 `proxy-client.js`；
2. 登录页自己的接口调用（axios/XHR）被改写回 `/__proxy/api.codemao.cn/...`；
3. 上游登录/鉴权响应里的 `Set-Cookie` 经上面的域转换，`Domain=.codemao.cn` 的 Cookie 落到 `Path=/__proxy/`（HttpOnly）；
4. 之后**所有**被代理的 XHR/fetch 都是同源 `/__proxy/...`，浏览器自动带 Cookie，编辑器保存到 `api-creation` 等其它上游也能共享；刷新页面登录态仍在。

旧版本曾把登录响应里的 `auth.token` 存进 `localStorage["kn-editor-token"]` 再手工补 `Authorization`，这会让 XSS 直接拿到长期凭据，已彻底移除；`proxy-client.js` 和启动器会顺手清掉浏览器里遗留的该 key。退出登录走 `POST /__proxy/api.codemao.cn/tiger/v3/web/accounts/logout`，由上游 `Set-Cookie` 清 Cookie。

## 调试开关：把非生产请求映射到生产环境

启动器「调试 → 非生产请求走生产环境」→ 启动链接上多一个 `forceProd=1`。
`proxy-client.js` 读到它之后，在改写 URL 时顺手把非生产域名换成生产域名：

| 原域名（dev/test/staging） | 映射到 | 依据 |
| --- | --- | --- |
| `backend-dev.codemao.cn` | `api.codemao.cn` | dev 的 `commonServiceHost` / `apiCodemaoHost` |
| `test-api.codemao.cn` | `api.codemao.cn` | test 的 `commonServiceHost` / `apiCodemaoHost` |
| `backend-test.codemao.cn` | `api.codemao.cn` | staging 的 `commonServiceHost` / `apiCodemaoHost` |
| `dev-<x>.codemao.cn` | `<x>.codemao.cn` | `dev-api-creation` → `api-creation`、`dev-socketcv` → `socketcv` … |
| `test-<x>.codemao.cn` | `<x>.codemao.cn` | 同上（`test-` 前缀） |
| `staging-<x>.codemao.cn` | `<x>.codemao.cn` | 同上（`staging-` 前缀） |

为什么需要它：`dev-*` / `test-*` / `staging-*` 这些域名**从公网根本不可达**（DNS 都解析不了），
选了「开发」环境后编辑器连第一次 profile 请求都发不出去。开了这个开关，业务逻辑照旧按 dev 跑
（会输出调试日志、放开 dev 才有的行为），但所有接口落到生产环境，能真正跑起来。

**它只管被代理的 http(s) 请求**，以下仍然原样直连：

- WebSocket（`wss://dev-socketcv.codemao.cn:9096`、`wss://dev-creation-landmarker.codemao.cn:443`）—— 改不了；
- CDN（`dev-cdn-common.codemao.cn`、`dev-static.codemao.cn`）—— 在 `SKIP_HOSTS` 里，本来就不代理；
- 登录页：`/codemao_login` 路由永远指生产 `shequ.codemao.cn`，与 `forceProd` 无关。

由此带来的语义：登录拿到的是**生产环境**的 Cookie（`Domain=.codemao.cn` 共享到 `/__proxy/` 下），
关了 `forceProd` 后这些 Cookie 也会被带到 dev 代理上游，跨环境排查时注意。

### 为什么被代理的请求有更长的超时

离线包的 axios 统一写死 `timeout: 20000`。但请求要绕一圈 Worker 再到国内源，实测同一接口
（`POST /tiger/v3/web/accounts/login/security`）：

| 走法 | 耗时 |
| --- | --- |
| 直连 `api.codemao.cn` | 0.36 s |
| 经 `tykn.pages.dev/__proxy/...` | 5.8 s |

登录验票本身还要几秒，叠加跨洋往返很容易顶到 20 s 被 axios 自己 abort
（`ECONNABORTED: timeout of 20000 ms exceeded`，前端只看到「登录失败」）。

所以 `proxy-client.js` 在 `XMLHttpRequest.prototype.timeout` 的 setter 上做了一件事：
**真正走了代理的请求，超时下限抬到 60 s**；不代理的请求、以及本来就设得更大或为 0 的一律原样。
Worker 侧仍是 30 s 上限（超过会返回带 `target` 的 504 JSON，比前端那句裸 timeout 更容易定位）。

同时会给超过 5 s 的代理请求打一条 `[kn-proxy] 慢请求 12345ms (status 200) /__proxy/...`，
排查「到底哪一跳慢」时看这条日志最快。

## 已知边界

- **登录必须有真实账号**：登录 Cookie 由上游登录接口种下，脚本自己造不出来；冒烟只能验证到「请求正确到达上游」。
- **只桥接密码/短信登录**：微信/QQ 三方登录会 `window.open` 到 codemao 域名，那条链路不经过本站代理，Cookie 落不到 `/__proxy/`，走不通。
- **WebSocket 不代理**：`wss://socketcv.codemao.cn:9096`、`wss://creation-landmarker.codemao.cn:443` 原样直连（跨域 WS 不吃 CORS，但可能被上游校验 Referer）。
- **CDN / 上传不代理**：`creation.bcmcdn.com`、`creation.codemao.cn`、`static.codemao.cn`、`cdn-community.codemao.cn`、`kn-cdn.codemao.cn`、`up.qbox.me` 自带跨域头或走标签加载；大文件上传走 Worker 还有请求体上限。
- **geetest 不代理**：验证码域名对任意 Origin 都回 `Access-Control-Allow-Origin`，直连即可。
- **`document.domain` 会报一条 warn**：社区包尝试 `document.domain = "codemao.cn"`，在 pages.dev 上无效但被 try/catch 包住，不影响登录。
- **重定向**：`redirect: "follow"`，最终把结果原样返回（否则浏览器会跟着 302 跳到 codemao 域名再撞 CORS）。
- **开放代理风险**：白名单是 `*.codemao.cn` 后缀判断，别再放宽。

## 本地调试

```bash
# 1) 起 Pages 本地运行时（含 Functions）。在仓库根目录执行：
#    - 目录参数必须给（静态资源在 web/），functions/ 会被自动识别，不用跑 cf-build.sh
#    - --compatibility-date 必须给，否则 wrangler 取当天日期、本地 workerd 不支持会直接报错
npx wrangler pages dev web --port 8788 --compatibility-date 2026-08-01

# 2) 自检
curl -s http://127.0.0.1:8788/__proxy/__health

# 3) 验证剥 Origin 后的真实响应
curl -s -o /dev/null -w '%{http_code}\n' \
  'http://127.0.0.1:8788/__proxy/api-creation.codemao.cn/common/config/offline-package-search?project_name=tanyue_kn&env=production'

# 4) 验证登录页（应 200，且 HTML 里注入了 /proxy-client.js）
curl -s 'http://127.0.0.1:8788/codemao_login?env=production&pageView=login' | grep -c proxy-client.js
```

不带 wrangler 也能单测函数本体：`functions/` 拷成 `.mjs`（加 `--experimental-default-type=module`），
`import { onRequest }` 后直接传 `{ request: new Request(url) }` 调用。

## 部署要点

`cf-build.sh` 把 `web/*` 摊到仓库根目录，所以：

- `functions/` 必须放在**仓库根目录**（不是 `web/` 里面），否则构建后找不到；
- `_routes.json` 必须跟着静态资源进构建输出，所以它放在 `web/_routes.json`，被 `mv` 搬到根目录；
- `functions/_lib/` 以下划线开头，Pages 不会给它生成路由，可以放心放共享代码。

页面路径全部写相对路径（`./proxy-client.js`、`./editor.html`），Cloudflare Pages 自动把 `/editor` 映射到 `editor.html`。

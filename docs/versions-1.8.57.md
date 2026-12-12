# 探月 KittenN 1.8.57 版本更新总结

> 本文基于仓库内 `web/achieves/1.8.56.html` / `1.8.57.html` 与 `web/static/` 下的构建产物逐字节比对得出，不是官方 changelog。
> 上游 `offline-package-search` 接口只返回当前最新版本，**拿不到发布时间**，因此下文只与紧邻的上一个版本 1.8.56 比较。
> 结论里的标识符都是压缩包内可检索的真实名字（模块号、`key:"xxx"`、函数名、URL），便于复核。
> 本版是**功能性大版本**，主线只有一条：**让「听到关键词就触发」的 AI 对话积木在 PC 浏览器里真正跑起来**（本地 onnx 模型 + 后端 WebSocket 双引擎）。读懂这条线，其余改动都是它的配套设施。比对方法见文末附录，本版新增四个坑（模块 id 可能写成 `48e3`、模块 id 会被复用、模块会整体重编号、新增 chunk 需从 CDN 取）。

## 摘要（一屏版）

**这一版干了什么**：把「关键词唤醒」从硬件端搬进网页端 —— 作品里那个「当听到 xxx（`dialogue_hear_when`）」积木，PC 浏览器现在能自己听；同时语音转中文改成与它共用一路麦克风，版本更新公告从写死文案改成服务端下发。

| # | 改动 | 落在哪 | 要点 |
| --- | --- | --- | --- |
| 1 | **网页端关键词识别**（主线） | 21 个新模块 + 3 个新 chunk —— 17 个属本条主线（`81314` 词表 / `64410`+`32208` 模型与缓存 / `15496`+`8319` Worker / `41293`+`32969` 引擎 / `17489`+`59405`+`65707` 采音 / `67189` 调度 / `9729` UI / `14616`+`1734` 埋点），另 1 个是公告接口（`3385`）、3 个疑似拆包（`33240`/`68479`/`77167`） | 三层闸门（PC、平台为 `Kn`、作品用了 `tudao3` 扩展）；Chrome≥100 走本地 onnx 模型（4 文件 ≈17.5 MB，逐文件 sha256，IndexedDB `neko-keyword-local-v1` 缓存），否则走 `wss://creation-bcm-socket.codemao.cn/ws/v1`（需登录）；内置 56 组关键词、700+ 拼音变体，作品可用 `/public-api/cone-ai/chat/keyword` 覆盖，失败静默回退；识别结果经 `send_action({id:"dialogue_hear_when", sub_type})` 派发，**事件链执行中只记日志不派发** |
| 2 | 语音转中文改用**共享采音** | `17489`（`getSharedWebCapture` 单例）+ chunk `8520` + `19822`（+2,881 B） | 只开一次麦克风，可与关键词识别同时工作；直播课堂教师端（`CodemaoLiveTeacherClient`）与桌面客户端仍走旧路径 |
| 3 | 版本公告**服务端化** | `48000`（+1,746 B）+ `3385` + `61306` + `56767` + CSS | `GET /neko/user/status?client_version=` 下发标题与 `message[]`；只在 PC + `kn.codemao.cn` 系域名；`announcement_id` 用 Web Locks / IndexedDB 做跨标签页「只弹一次」；宿主可 `setConfigurations({enableVersionPopup:false})` 关闭；移动端渲染分支与 17 条样式整体删除 |
| 4 | 加载阶段**预热模型** | `48000` 的加载积木函数 | 检测到 `tudao3` 就把全局 loading 文案换成「检测到使用了AI积木，正在进行模型初始化，请稍等…」并开始下载，不等用户点运行 |

**数据**：jsMain `3d2445c6`(5,653,505 B) → `04224843`(5,741,018 B)，**+87,513 B**；cssMain `3e7baefc` → `8917b361`，−3,790 B；jsBase / cssBase 未变；jsVendors −4 B、jsCrcLibs +53 B（均为压缩噪声）；模块 480 → 501，正文完全相同 275 对，**真新增 21 个**；懒加载 chunk 表 151 → 161。文案侧：中文字面量新增 40 条、消失 5 条（消失的正是旧版写死的「版本V1.7.1更新」那一组）。

**用户会看到**：① 用 AI 积木的作品里「当听到」积木能用了（56 个内置词：开心、跳舞、编程喵、变脸…）；② 首次要下约 17.5 MB 模型，第二次起免下载；③ 非 Chrome 100+ 走服务端、要登录，连接满 / 心跳超时 / 服务异常各有独立提示；④ 语音转中文与关键词识别可同开；⑤ 更新公告不再固定 1.7.1，只在 PC 与 kn 域名出现、且只弹一次；⑥ 新增 10 条提示语（未登录、无麦克风权限、麦克风被占用、模型初始化中/准备失败、更新内容加载失败/暂无更新内容等）。

**对本仓库**：更新公告在 `pages.dev` 上不会弹（域名闸门）；关键词识别默认开启，模型走 `creation.codemao.cn`（不在代理改写表里），排查时先怀疑这条域名的 CORS 而不是 `loader.js`。

**风险**：模型体积与弱网首启体验；本地/后端双引擎导致「同一作品在不同浏览器一个要登录一个不用」；事件链执行中的关键词会被丢弃；执行 IndexedDB 打开 1s 超时后会退化为每次重新下载。

**纯重构 / 噪声**：归档页只是把 `__IS_MOBILE__` 的内联判断抽成 `isMobile()`，与 `isIos13LaterIpad()` 逐字等价；`crc_libs` 只多一处 `.call()` 展开；`main-vendors` 只差自身 contenthash。比对方法与本版四个新坑（`48e3` 这类科学计数法 id、模块 id 复用、重编号用 Jaccard 配对、chunk 可从 CDN 直取）见文末附录。

---

## 一、总览

| 项 | 1.8.56 | 1.8.57 | 变化 |
| --- | --- | --- | --- |
| jsMain | `3d2445c6`（5,653,505 B） | `04224843`（5,741,018 B） | **+87,513 B** |
| jsVendors | `c5476236`（6,652,874 B） | `a720b582`（6,652,870 B） | −4 B（仅自身哈希） |
| jsCrcLibs | `a311c78d`（1,298,153 B） | `156b7983`（1,298,206 B） | +53 B（压缩输出差异） |
| jsBase | `f5b59070` | 未变 | — |
| cssMain | `3e7baefc`（889,786 B） | `8917b361`（885,996 B） | **−3,790 B**（删样式） |
| cssBase | `8046c7d3` | 未变 | — |
| 懒加载 chunk 表 | 151 项 | 161 项 | **+10 个新 chunk** |

**一句话主题：这一版把「关键词唤醒」从硬件端搬进了网页端 —— 新增一整套浏览器侧语音关键词识别（本地 onnx 模型 / 后端 WebSocket 两种引擎、共享麦克风采音、56 组拼音词表、模型资源缓存与校验），顺带把「语音转中文」改成与关键词识别共用一路麦克风，并把版本更新公告从写死的 1.7.1 文案改为服务端按当前版本下发。**

判据（先给结论，后文给证据）：

- **中文字面量**（`\uXXXX` 解码后按双引号字面量统计）：旧包 3,579 条唯一 / 新包 3,614 条，**新增 40 条、消失 5 条**。新文案几乎全部是关键词识别的 load/错误提示与更新公告的加载提示；消失的 5 条正是旧版写死的「版本V1.7.1更新」那一组。
- **CSS 类名只减不增**（3,049 → 3,038），删掉的 11 个全是 `KittenNVersion_mobile*`（版本弹窗的移动端样式），无任何新类名 → 关键词识别没走 CSS 模块，界面是内联样式 / 复用既有组件。
- **新增 21 个模块体**：17 个属于关键词识别子系统，1 个是更新公告接口（`3385`），3 个疑似从编辑器大模块拆出的工具（`33240` / `68479` / `77167`）。
- `main-vendors` / `base` 的字符串集合逐条相同 → **没有依赖升级**。

---

## 二、资源与噪声：先摘掉三件「不是改动」的事

本版不像 1.8.56 那样整体重排 id，但有三处容易误判的地方，先处理掉再读 diff。

### 1）模块 id 会被「平移」，也会被「复用」

按 `,ID:function(e,t,n){` 切模块，旧包 480 个、新包 501 个，正文完全相同的 275 对。剩下 5 处是**同一份代码换了编号**：

| 旧 id | 新 id | 模块内容 | 体积变化 |
| --- | --- | --- | --- |
| `32764` | `87020` | 编辑器核心大模块（1.7 MB，Blockly + 舞台 + 组件） | −4,402 B |
| `59871` | `36395` | 积木工具箱分类枚举 | −4,002 B |
| `96199` | `19822` | 语音识别 / 语音转中文 | **+2,881 B** |
| `72649` | `71436` | 小工具模块 | ±0 |
| `86322` | `868` | 事件订阅集合（`Set` + 通知） | −2 B |

⚠️ `86322` 这个编号在新包**被复用**了：新包的 `86322` 是一个 281 B 的全新小模块（`add(e)` 返回 unsub、`notify()` 遍历），旧包那 8,557 B 的内容搬到了 `868`。所以「同 id 体积从 8,557 掉到 281」是假象，**不能按 id 配对**。

### 2）模块 id 可能写成科学计数法

`48e3` 就是模块 `48000`（弹窗 / `DialogApi` 集合，本版 31,502 → 33,248 B）。如果正则只写 `\d+`，这个模块会被整段并进前一个模块，于是「前一个模块凭空长了 1.7 KB」——本次第一版脚本就据此误判成 `84959` 有改动，实际 `84959` 只是压缩图片的小函数，**一字未变**。切包正则必须写成 `\d{1,7}(?:e\d{1,3})?`。

### 3）`crc_libs` / `main-vendors` 的变化是压缩噪声

- `main-vendors`：−4 B，字符串集合差集只有自身 contenthash（`c5476236` → `a720b582`）。
- `crc_libs`：+53 B，属性 + 字符串差集只多出一处 `.call(` 展开（Blockly 的 `addMutation.call(...)` 这类标准写法），无新增文案、无新增类名 → 判为压缩器输出差异，**运行时逻辑无变化**。

### 新增的 21 个模块体

| 模块 | 体积 | 归属 |
| --- | --- | --- |
| `81314` | 26,141 B | 关键词词表（56 组关键词 × 拼音变体）+ 作品级配置拉取 / 回退 |
| `67189` | 14,579 B | 关键词识别主调度：就绪判定、运行期启停、事件派发、错误分流 |
| `17489` | 7,236 B | 共享麦克风采集（`SharedWebCapture` / `SharedWebRecording`） |
| `14616` | 6,207 B | 关键词识别诊断 / 埋点（`NekoKeyword*` 系列） |
| `32208` | 5,836 B | 模型资源下载 + IndexedDB 缓存 + sha256 校验 |
| `65707` | 3,718 B | 采音句柄（可取消包装、`CAPTURE_CANCELLED`） |
| `64410` | 3,704 B | 本地模型文件清单 / 装载 / 词表筛选 |
| `15496` | 3,361 B | 本地模型 Worker 客户端外壳 |
| `5668` | 3,071 B | 模型初始化编排（首屏文案、预取、Toast） |
| `33240` | 2,307 B | 积木 tooltip（`icn_help.svg`），疑似从大模块拆出 |
| `59405` | 2,275 B | 麦克风采集封装（权限 / 音量 / 失败重试） |
| `3385` | 1,986 B | 公告接口（域名判定、`/neko/user/status`、已读锁） |
| `9729` | 1,941 B | 关键词识别 UI 状态机（`visible` / `phase` / `unheard`） |
| `68479` | 1,483 B | 积木禁用规则表（`playAudio` 等 `DONT_USE_INSIDE_LOOP_BLOCK`） |
| `41293` | 820 B | 后端引擎 endpoint 校验 |
| `77167` | 778 B | 积木 `disabled` 联动的小工具 |
| `32969` | 603 B | 引擎选择（local / backend） |
| `1734` | 303 B | `[关键词识别]` 日志器 |
| `90415` | 177 B | 词表配置冻结（`version:"tudao3-panel-v1"`） |
| `17699` | 171 B | 平台判定（是否允许网页端关键词识别） |
| `86322` | 281 B | 事件订阅集合（复用了旧编号，见上） |

`33240` / `68479` / `77167` 三个与关键词无关，内容像是把原本内联在编辑器大模块里的提示 / 禁用规则抽成独立模块；仅凭体积无法 100% 证伪，本文按「拆包」处理。

### chunk 表：151 → 161

新增 11 个 chunk id（`2269` `276` `3796` `47` `6193` `6947` `7189` `7810` `8319` `8520` `9728`），删掉 1 个（`1533`），净 +10；另有 21 个 chunk 的哈希发生变化。其中三个是本次新功能的骨架，**可以直接从 CDN 取下来看**（目录 `https://creation.bcmcdn.com/neko/web/release/static/js/<id>.<hash>.chunk.js`）：

| chunk | 体积 | 导出 | 内容 |
| --- | --- | --- | --- |
| `8319`（`8319.64ac55ba`） | 219,476 B | `LocalKeywordWorkerClient` | 本地模型 Worker（内含 sherpa 相关代码），4 条错误文案「Worker脚本异常 / 消息解析失败 / 调用超时 / 消息发送失败」 |
| `6193`（`6193.e0727edc`） | 16,634 B | `createKeywordWebRuntime` | 识别运行时：引擎选择、采音订阅、识别命中文案「关键词采音已启动 / 识别命中 / 开启识别 / 结束识别``销毁运行」 |
| `8520`（`8520.d90705e0`） | 2,838 B | `SharedVoiceRecording` | 与关键词并行的语音录音，文案「并行语音录音开始 / 结束 / 订阅释放」 |

---

## 三、主要改动

### 1）网页端关键词识别（本版主线）

一句话：编辑器里那个「当听到…（`dialogue_hear_when`）」积木，原来只有硬件端（`bcmpet`）能触发；本版给 PC 网页补了一套**浏览器内实时关键词识别**，识别到就把关键词名作为 `sub_type` 发给运行时。

该积木与枚举 `0.27.0`（`dialogue_hear_start` / `dialogue_hear_when` / `dialogue_chat_start`）在 1.8.56 就已存在，**本版新增的是「网页端也能跑」这一层** —— `webKeywordRecognition` 这个配置键在 1.8.56 的包里根本搜不到。

#### (a) 生效条件：三层闸门

```js
// 模块 17699（新增，171 B）
function E(){ return __IS_PC__ && !pj() && !wL() && XX() === r.Kn }
//                    ↑ PC      ↑非CodemaoTools ↑非桌面客户端  ↑平台是 Kn
```

- `pj()` = UA 含 `CodemaoTools`；`wL()` = UA 含 `codemao-application` / `cm-online-pc` → **桌面客户端里不启用**。
- `XX()` = `Te()?ExamKn : ye()?GuyuKn : Ne()?TanyueKn : Kn`。普通浏览器直接打开编辑器时三者皆假 → 返回 `Kn`，**满足条件**；只有内嵌在探月 / 古鱼 / 考试端时才会被排除。

第二层是配置闸门（模块 `18941`）：

```js
// 新版 18941 多出来的配置项
webKeywordRecognition: { enabled:true },                 // dev 环境字面量
bcmSocketServiceHost:    "https://dev-creation-bcm-socket.codemao.cn",
webSocketBcmServiceHost: "wss://dev-creation-bcm-socket.codemao.cn",
// 运行时会被 REACT_APP_KEYWORD_<ENV>_* 覆盖：
l = "REACT_APP_KEYWORD_" + env.toUpperCase();
u = { enabled: "false" !== process.env[l+"_ENABLED"],       // ★ 未设置 ⇒ true
      endpoint:            process.env[l+"_ENDPOINT"] || undefined,
      permissionEndpoint:  process.env[l+"_PERMISSION_ENDPOINT"] || undefined };
```

因为 `process.env` 已被内联成对象、里面没有 `REACT_APP_KEYWORD_PRODUCTION_ENABLED` 这个键，**生产环境默认是「开启」**，只是 `endpoint` 为空 → 后端引擎回落默认 `wss://creation-bcm-socket.codemao.cn/ws/v1`。

第三层是工具箱闸门：

```js
// 67189
H = () => ["tudao3","tudao3_dialogue"].some(e =>
        !!BlinkInstance.getToolboxOption(e) && !BlinkInstance.hideComputedToolboxs.has(e));
```

即**作品里必须真的用到了 `tudao3`（AI）或 `tudao3_dialogue` 扩展**，且该扩展没被隐藏。

#### (b) 双引擎：`local` 还是 `backend`

```js
// 模块 32969（新增，603 B）
function m(cfg){                                   // 引擎选择
  if (cfg?.engineMode === "local" || cfg?.engineMode === "backend") return cfg.engineMode;
  return (qs() === "Chrome" && vu() >= 100) ? "local" : "backend";
  //     ↑UA是Chrome      ↑主版本≥100
}

// 模块 41293（新增，820 B）：backend 引擎的 endpoint 校验
status ∈ { disabled, unavailable(reason), ready }
reason ∈ { ENDPOINT_NOT_CONFIGURED, INVALID_ENDPOINT, INSECURE_CONTEXT,
           UNSUPPORTED_PAGE, INSECURE_ENDPOINT, WEBSOCKET_UNAVAILABLE }
// 规则：页面必须 http(s) + isSecureContext；https 页面必须配 wss://；
//       endpoint 不能带账号密码 / hash；WebSocket 必须存在
```

一句话：**Chrome 100+ 走本地模型，其它浏览器走服务端 WebSocket**；`local` 引擎只要求 secure context，`backend` 还要额外过一遍 wss 校验。

#### (c) 本地引擎：4 个文件、17.5 MB、sha256 逐个校验

```js
// 模块 64410（新增，3,704 B）
p = "https://creation.codemao.cn/neko/ai/keyword-recognition-model-v1/";
l = JSON.parse('{"model.data":{"bytes":5025604,"sha256":"0714ba09…"},
                 "model.metadata.json":{"bytes":294,"sha256":"9a810314…"},
                 "tokens.txt":{"bytes":1627,"sha256":"72316508…"},
                 "wasm":{"bytes":12481468,"sha256":"b75814d1…"}}');
g = ["/encoder.onnx","/decoder.onnx","/joiner.onnx","/tokens.txt"];   // model.data 内部的文件表
```

- 下载地址 = 模型根 + 文件名，其中 `wasm` 实际落在 `module.wasm`（代码里 `e("wasm","module.wasm")`）。
- `model.metadata.json` 会被严格校验：`remote_package_size` 必须等于 `model.data` 的字节数，`files` 必须正好是上面那 4 个且 `start/end` 合法，否则抛 `KEYWORD_MODEL_INVALID`——这是把 5 MB 大包切片加载的索引。
- 缓存层在模块 `32208`：IndexedDB `neko-keyword-local-v1`，object store `binary`；**打开数据库 1 秒超时就放弃缓存、直接走网络**（不是失败）。命中打日志「模型资源缓存命中」，校验通过打「模型资源校验通过」，否则 `KEYWORD_ASSET_INTEGRITY_ERROR`。
- 跑推理的是 chunk `8319`（219 KB）里的 `LocalKeywordWorkerClient`：`postMessage` 带自增 `serial`，每个调用挂超时，`onerror` 时报「本地模型Worker脚本异常」并 `dispose()` 整体重建。
- 词表筛选走 `tokens.txt`：把每行第一个 token 收成集合，再按「关键词 label 集合 + `ignore`」过滤，label 集合对不上直接 `KEYWORD_MODEL_INVALID`。

#### (d) 后端引擎：一条 wss 长连接

```js
// 模块 41293 默认 endpoint
endpoint = cfg.endpoint ?? (ZP.webSocketBcmServiceHost + "/ws/v1");
// 生产 → wss://creation-bcm-socket.codemao.cn/ws/v1
```

错误码是三条固定文案（模块 `67189` 的 `B` Map）：

| 码 | 文案 |
| --- | --- |
| `SOCKET_CONNECTION_LIMIT` | 当前连接数已满，请稍后重试。 |
| `SOCKET_HEARTBEAT_TIMEOUT` | 连接心跳超时，请重新开始监听。 |
| `SOCKET_SERVER_ERROR` | 关键词服务异常，请稍后重试。 |

后端引擎同样要登录态：模块 `59400`（axios 实例 `tI`）本版新增按 `bcmSocketServiceHost` 建实例并在拦截器里补 `Authorization`；模块 `24748` 新增 `fetchConeAIChatKeyword` 同类路径（优先走 SDK 原生 `network.jsonFetch`，失败回落 axios）。

#### (e) 词表：56 组关键词、700 余条拼音变体

模块 `81314` 内联一个 12.7 KB 的字符串，每行格式：

```
拼音 token 序列 @标签 :score #threshold
k āi x īn @开心 :1.7 #0.25
sh uǎ k \xf9 @耍酷
n ǐ h ǎo @你好 :0.5 #0.5
```

- 共 **56 个标签**：编程喵、变脸、表演、前进、川剧变脸、吃惊、吃烧烤、后退、打篮球、换脸、左转、打个招呼、转一圈、耍酷、变身、聊天、灵喵、往左、笑一个、卖个萌、跳舞、街舞、生气、鬼脸、恶搞、放学啦、灵虎、向右、撒个娇、新年快乐、悠闲、喜欢、唱歌、摇滚、舞狮、漂移、害怕、伤心、太辣了、右转、开心、你好、过来、打球、哈喽、向左、早上好、晚上好、过去、勇敢、走开、往前、往后、往右、晚安、向后。
- 每个标签下挂若干条**同音 / 近音拼音变体**（`k āi` / `h āi` / `t āi`、`x ǐ` / `c ǐ` / `q ǐ`…），用于容忍方言与识别误差；默认阈值 `:1.7 #0.25`，`你好` 放宽到 `:0.5 #0.5`。
- 另外强制注入一个 `ignore` 标签，匹配 `n ǐ sh uō`（「你说」）`:0.8 #0.1`——避免把「你说…」这类口语开头当成关键词。如果自定义词表里已经占用了这串 token，抛 `KEYWORD_TEXT_IGNORE_CONFLICT`；某个标签一条变体都没匹配上，抛 `KEYWORD_TEXT_MISSING_WORD`。
- **作品级覆盖**：`GET /public-api/cone-ai/chat/keyword?business_type=HARDWARE_KN_AI_CHAT`（模块 `24748` 新增）。10 秒超时、内容 ≤ 1 MB、**同一个作品只拉一次**（`attempted` 标记），失败或格式不对就静默回退到内置词表：

```js
refresh(){ … try{ c = await fetchKeyword(); u.text=c; u.source="api"; log("作品关键词配置获取成功") }
           catch{ u.fallbackReason="request_failed"; log("作品关键词配置回退",{source:"builtin"}) } }
entries(){ try{ return p(this.text, labels) }
           catch{ log("作品关键词配置回退",{reason:"INVALID_CONFIGURATION"}); return p(builtinText, labels) } }
```

#### (f) 采音：一路麦克风，语音识别与关键词共用

模块 `17489` 新增 `getSharedWebCapture()`（全局单例）：

```js
function _(){ return r ??= new f.n(new M) }        // M = 共享采集器
```

底层自建 `AudioContext`，通过 `{ pcmEnabled, pcmEpoch }` 的 `port.postMessage` 通知各订阅者「谁需要 PCM」，从而**只开一次麦克风**：

```js
open(){ …
  v = e => { m || o === e || (o = e, I++, l?.port?.postMessage({ pcmEnabled:o, pcmEpoch:I })) };
  N = this.options.createContext ? … : new (AudioContext||webkitAudioContext)();
}
```

对外还提供 `requestSharedMicrophonePermission()`（直接转 `DialogApi.openPermissionModal(MICROPHONE)`）和一层兼容旧接口的 `SharedWebRecording`（`startListening` / `stopListening` / `getVolume` / `getPermission` / `getConflict`），所以老的语音识别调用点不用改。

#### (g) 运行时：谁在什么时候启动它

主调度在模块 `67189`，对外只暴露 8 个导出，编辑器挂载时调一次 `ee()`（`c3`）注册以下副作用：

| 事件 | 行为 |
| --- | --- |
| `RUNTIME_BEFORE_STOP` | 停止识别（`X("run_stop")`） |
| `RUNTIME_CHANGE` | `START/RESTART` → 重置作品上下文 + 起识别；`STOP` → 停 |
| `BCM_LOAD` / `LOAD_WORK` | 切换作品/积木集 → `reset()` 词表、`cancel()` 模型、停识别 |
| `EXTENSION_CHANGE` | 新增 `tudao3` → 重新判可见；删除 → 收尾 |
| `BCM_CHANGE` | 扩展被移除 → 取消模型 + 释放 Worker |
| `RECORD_ENABLE` | `enable=false`（麦克风被别的功能占用）→ 停识别并提示 |
| `pagehide` | 全部释放 |

`RUNTIME_BEFORE_STOP` 这个事件是**本版新增**的挂钩点：模块 `36307` 多了 `emit(RUNTIME_BEFORE_STOP)` 的调用，模块 `7927` 的事件枚举里加了同名常量（字符串 + 属性名各一处）。旧版只有 `RUNTIME_CHANGE`，没有「运行即将停止」这个时点。

启动流程 `q()`（`$_`）：

```js
1. 平台/工具箱闸门不过 → 直接 return
2. engine = 32969.m(cfg)；status = 32969.j(cfg, {protocol,isSecureContext,webSocketAvailable})
   status≠ready → Toast（"关键词识别功能已关闭" / "关键词识别暂不可用，请稍后重试"）+ phase=error
3. recordEnable===false → Toast "麦克风被占用，暂无法使用该功能"
4. authorize(): 未登录 → Toast "对话相关积木需要登录才可以完整体验哦！" + 打开登录弹窗
               → openPermissionModal(MICROPHONE)，拒绝 → CAPTURE_PERMISSION_DENIED
5. local 引擎 → V()：「本地模型资源可用」
6. 懒加载 chunk 6193 + 17489 → createKeywordWebRuntime({run, settings, engine, capture, onResult, onError, onDiagnostic, audioStats, onState})
7. onResult → runtime_manager.send_action({ id:"dialogue_hear_when", namespace:"", sub_type:keyword, value:"" })
```

关键的一条**派发闸门**：识别到关键词后并不是马上就发事件，还要看当前是否有别的积木在跑：

```js
onResult(e){
  R.keywordReceived();
  if (a && !a.finish) send_action(...)                       // 空闲 → 派发
  else log("关键词事件暂不派发", {executing:!!a?.finish, interpreterId:a?.interpreterId})
}
```

`a` 是诊断器打的运行快照，`a.finish` 是「本次事件链执行收尾函数」——这是本版特别容易踩的一处设计：**一个事件链正在执行时，识别到的关键词只记日志、不派发**，避免「听到关键词 → 触发事件 → 事件里又有听到积木 → 递归」。

#### (h) UI 状态机（模块 `9729`）

`visible` / `phase` / `executing` / `unheard` 四项，`phase ∈ {idle, preparing, starting, listening, executing, error, ended}`，对外只暴露冻结的 `{visible, phase}` 快照 + 订阅。两个定时器值得单独说：

```js
updateListeningTimers(){
  if (visible && phase==="listening" && !executing) {
    if (silenceTimer === undefined)
      silenceTimer = setTimeout(()=>{ unheard = true;
        promptTimer = setTimeout(()=>{ unheard = false; publish() }, 3000);
        publish() }, 30000);           // ★ 30 秒没人说话 → 提示，3 秒后自动收回
  } else clearListeningTimers();
}
publish(){
  let s = unheard ? "unheard" : phase;
  if (["idle","preparing","ended","error"].includes(s) || executing) …   // executing 覆盖一切
}
```

#### (i) 埋点：一整套 `NekoKeyword*`

模块 `14616` 是专门的诊断器（`zw`）与埋点函数（`ns`），要点：

- 会话级：`NekoKeywordListenInterrupted`（监听中断）、`session_summary`（`result` / `stop_reason` / `duration_ms` / `listen_ms_duration` / `keyword_hit_count` / `event_trigger_count` / `busy_drop_count` / `dedup_start_count` / `audio_format:"float32_capture"`）。
- 模型准备：`model_prepare_result`，字段里带 `model_version:"android-a-v1"`、`engine_type:"local"`、`cache_source: single|mixed|unknown` —— **这套模型与安卓端同源同版本号**。
- 错误分类是**两张表**，一张把异常串映射成 `stage+reason`，一张把 runtime 上报的 stage/reason 再规整一遍（正则 `/^[a-z_]{1,40}$/` 之类做白名单，防止把脏数据打出去）：
  `backend_auth`（`KEYWORD_AUTH_HTTP_401/403/503`、`auth_timeout`、`auth_network_or_cors`）、`model_resources`（`model_download_timeout` / `model_download_failed` / `model_hash_mismatch` / `model_invalid`）、`capture`（`microphone_open_failed` / `permission_denied`）、`control`（`control_timeout`）。
- 模块 `40766` 另加一对耗时埋点：`InitKeywordRecognitionModelStart` / `InitKeywordRecognitionModelEnd`，时长记在 `sKeywordRecognitionModelTime`。

### 2）语音转中文：改用共享采音，可以和关键词识别同时开

旧版语音识别自己开 `getUserMedia`，一旦关键词识别在听，两者抢麦克风。本版把语音识别改成订阅共享采集器（模块 `19822`，+2,881 B）：

```js
// 19822 内新增的取录音器函数
log("语音转中文共用采音，与关键词同时识别");
{ SharedVoiceRecording } = await import(chunk 8520);
return new Qe(new SharedVoiceRecording({
  capture: getSharedWebCapture(),                    // ★ 同一路音频
  requestPermission: requestSharedMicrophonePermission,
  onError: t
}), _h());                                           // _h() = 标记「与语音识别重叠」
```

但保留了退路（分支判断）：

```js
if (TB() || !useSharedWebCapture()) { …旧实现 O… } else { nt(e, type, s, a, u) }   // nt = 共享采集路径
```

`TB()` = `b() || S()`，其中 `S()` 匹配 UA `CodemaoLiveTeacherClient`（直播课堂教师端），`b()` 匹配 `codemao-application|cm-online-pc` —— **桌面客户端与直播课堂仍走旧路径**，普通浏览器走共享采集。模块 `83589` 的录音组件同理：`this.core = useSharedWebCapture() ? new SharedWebRecording : new O`。

配套的 `_h()`（模块 `14616` 导出）会自增一个「正在并行的语音任务」计数器，并在当前采集会话对象上打 `asr_task_overlap = true` —— 埋点里就能看出这次关键词识别和语音转中文重叠了。

### 3）版本更新公告：从写死文案改成服务端下发

旧版弹窗是硬编码的（`main.3d2445c6.js` 里可搜到）：

```js
mc = "版本V1.7.1更新";
Ic = [{text:"拍照抠图：支持拍照添加素材"}, {text:"AI画：现有模型升级"},
      {text:"部分交互优化：语音识别支持长按录音…"}, {text:"修复了一些已知bug"}];
fc = () => __IS_MOBILE__ ? <移动端组件 cc/> : <PC 组件 gc/>;
```

新版（模块 `48000`，+1,746 B）：

```js
header: t && "版本V" + t.version.replace(/^v/i,"") + "更新"     // ★ 标题来自接口
content: t?.message.map(x => <li>{x}</li>)                       // ★ 内容来自接口
```

拉取与判定流程：

```js
St(manual = true){                                    // manual=false 用于页面自动弹
  n = ComponentsStore.KittenNVersionStore;
  if (!__IS_PC__ || !n.enabled) return;               // ★ 只在 PC，且开关打开
  if (xC(location.hostname) && !iG()) {…}             // ★ 只在 kn.codemao.cn 系域名
                                                        //   （正则 ^(?:(?:dev|test[1-6]?|staging)-)?kn\.codemao\.cn$）
                                                        //   源码还串了一个 !iG()，本包内未追到其非恒真的定义
  await userStore.initAuthModule();
  若拿不到 userProfile → manual && Toast("更新内容加载失败，请稍后重试")
  if (!n.enabled || (!manual && workStore.isCourseWork)) return;   // 课程作品不自动弹
  按 userId 缓存请求；await VS()                        // GET /neko/user/status?client_version=<当前版本>
  返回体校验：version === 当前版本 && announcement_id 正整数 && has_popped_windows 是 boolean && message 是数组
  message 过滤空串后为空 → manual && Toast("暂无更新内容")
  open(c) → 成功则：
    匿名用户        → E0(announcement_id, manual, () => open())
    已登录用户      → (!manual && c.has_popped_windows) || open()
}
```

`E0`（模块 `3385`）是**跨标签页的「只弹一次」锁**，写得挺讲究：

```js
key = "kn-version-announcement:" + announcement_id;
run = () => { if ((manual || localStorage.getItem(key) !== "true") && open()) try{ localStorage.setItem(key,"true") }catch{} };
if (navigator.locks) await navigator.locks.request(key, run);        // 优先 Web Locks
else if (indexedDB) await 用 indexedDB("kn-version-announcement") 的 locks store 做互斥;
else run();
```

同时 `61306` 的 `KittenNVersionStore` 补了三个字段 / 方法：`enabled = true`、`announcement`、`setEnabled(v){ enabled=v; v||close() }`；模块 `56767` 的 SDK `setConfigurations()` 增加了对外开关：

```js
if (typeof t.enableVersionPopup === "boolean")
  ComponentsStore.KittenNVersionStore.setEnabled(t.enableVersionPopup);
```

即宿主（硬件端、嵌入方）可以一句话关掉这个弹窗。

样式侧的变化正好对上：CSS 删掉 **17 条 `KittenNVersion_mobile*` 规则**（`mobileWrapper/ mobileContainer/ mobileLeft/ mobileRight/ mobileHeader/ mobileContent/ mobileContentItem/ mobileTransition/ closeWrapper/ needUpdateVersion`），因为 `__IS_MOBILE__` 那一套渲染分支被整体去掉了。另有一处无关的 `.mobile_mobileWrapper .mobile_containerWrapper` 补了 `overflow:hidden`。

### 4）作品加载阶段就把模型预热起来

模块 `48000` 的「加载积木 / 扩展」函数（`Tt` → `Et`）末尾新增了一段：

```js
if (Qe.isInitDetector) { GlobalLoadingStore.setDescription("检测到使用了AI积木，正在进行模型初始化，请稍等…"); await fw(); await A4(); }
if (Qe.isInitAiClassify) { 同上; await uQ(); }
if (toolboxType.has("tudao3")) { GlobalLoadingStore.setDescription("检测到使用了AI积木，正在进行模型初始化，请稍等…"); await Sq(); }   // ★ 新增
```

`Sq()` 就是模块 `5668` 的预取入口：先把首屏 `#init-loading` 的文案改成「关键词模型初始化中...」，拉一次作品词表，再走 `prepare()`（`phase=preparing`，懒加载 `64410` 并 `preloadLocalKeywordResources`）。失败则 `phase=error` + Toast「关键词模型准备失败，请重新开启后重试」；`AbortError` 静默。

也就是说：**只要作品里用了 AI 积木，打开作品的 loading 阶段就会开始下载 / 预热 17 MB 模型**，而不是等到用户点运行。

### 5）归档页：`isMobile()` 抽取（纯重构）

`web/achieves/1.8.57.html` 与上一版只差三处，其中两处是同一件事：

```js
// 1.8.56（内联在 IIFE 里）
window.__IS_MOBILE__ = navigator.userAgent.match(/(iPhone|iPod|Android|…)/i)
  || (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints && navigator.maxTouchPoints > 1)
  || isHarmonyPad();

// 1.8.57（提到顶层，复用已有函数）
function isMobile(){
  return navigator.userAgent.match(/(iPhone|iPod|Android|…)/i) || isIos13LaterIpad() || isHarmonyPad() ? true : false;
}
window.__IS_MOBILE__ = isMobile();
```

`isIos13LaterIpad()` 的定义（`/Macintosh/i` + `maxTouchPoints > 1`）与旧内联表达式**逐字等价**，行为不变。最后一批差异就是四个变了的哈希：`crc_libs`、`main-vendors`、`main`、`main.css`（`base` 在归档页里没变）。

---

## 四、用户可见影响

1. **PC 网页版可以「听到关键词」了**：作品里用了「AI 对话（`tudao3` / `tudao3_dialogue`）」扩展，「当听到 `xxx`」积木在浏览器里就能触发，不再依赖硬件。支持 56 个内置词（开心、跳舞、编程喵、变脸…），作品还可以走接口下发自己的词表。
2. **首次使用要等模型下载**：local 引擎需要 `model.data`(5.0 MB) + `module.wasm`(12.5 MB) + `tokens.txt` + `metadata`，共约 **17.5 MB**；第二次起走 IndexedDB（`neko-keyword-local-v1`）免下载。打开作品时如果用了 AI 积木，loading 阶段就会开始准备，文案是「检测到使用了AI积木，正在进行模型初始化，请稍等…」。
3. **Chrome 100 以下 / 非 Chrome 走服务端**：需要登录，走 `wss://creation-bcm-socket.codemao.cn/ws/v1`；连接数满、心跳超时、服务异常各有独立提示。
4. **语音转中文与关键词识别可以同时开着**：两者现在共用一路麦克风；但直播课堂教师端、桌面客户端仍用旧路径（会照旧抢麦）。
5. **版本更新公告不再写死 1.7.1**：标题变成「版本V<当前版本>更新」，内容是服务端 `message[]` 下发；只在 **PC + kn.codemao.cn 系域名**显示，移动端不再弹；同一公告用 `announcement_id` 做跨标签页去重，只弹一次；宿主可通过 `setConfigurations({enableVersionPopup:false})` 关闭。
6. **新增/补齐的提示语**（用户直接会看到的）：关键词识别功能已关闭 / 关键词识别暂不可用，请稍后重试 / 麦克风被占用，暂无法使用该功能 / 对话相关积木需要登录才可以完整体验哦！ / 无麦克风权限，请在浏览器或系统设置中允许使用麦克风 / 关键词识别失败，请重新开启后重试 / 关键词模型初始化中，请稍等 / 关键词模型准备失败，请重新开启后重试 / 更新内容加载失败，请稍后重试 / 暂无更新内容。

**对本仓库（版本穿越站）的影响**：

- 更新公告在 `pages.dev` 上**不会弹**——`xC(location.hostname)` 只认 `kn.codemao.cn` 及其 `dev-/test-/staging-` 前缀。
- 关键词识别的 `x.ZP.webKeywordRecognition.enabled` 在生产包里默认是 `true`，普通浏览器打开时平台判定也是 `Kn`，**理论上在我们的站点上会尝试启动**；但模型走 `https://creation.codemao.cn/neko/ai/keyword-recognition-model-v1/`，这条域名不在 `proxy-client.js` 的改写表里（CDN 类本来就不代理），能否跨域拿到资源取决于上游 CORS。排查时若看到 `model_download_failed` / `auth_network_or_cors`，先怀疑这一点，而不是 `loader.js`。

---

## 五、结论

1.8.57 是一次**功能版本**，结构与 1.8.56 的纯修复版完全不同：

- 主线：**浏览器侧关键词唤醒**。它由 21 个新模块 + 3 个新 chunk 组成，分工清晰 —— `81314`（词表）/ `64410`+`32208`（模型与缓存）/ `15496`+`8319`（Worker）/ `41293`+`32969`（引擎选择）/ `17489`+`59405`+`65707`（采音）/ `67189`（调度）/ `9729`（UI 状态）/ `14616`+`1734`（诊断）。旧的「只有硬件能触发」被保留为一条并行路径（`bcmpet` 的 `dispatchHearKeyword` 仍在）。
- 副线一：语音识别改用共享采音，为「语音转中文 + 关键词识别同时工作」让路。
- 副线二：版本公告服务端化（接口 + 已读锁 + 宿主开关 + 去掉移动端样式）。

风险与局限：

- **模型体积**：17.5 MB 首次下载 + 12.5 MB wasm 实例化，弱网/低端机上首帧体验会有明显等待；`32208` 的 IndexedDB 打开超时只有 1 秒，超时就退化成每次重新下载 —— 反复超时的环境下会重复消耗流量。
- **双引擎行为不一致**：本地与后端由 UA/版本自动选，用户无法感知当前用的是哪个；`backend` 需要登录，`local` 不需要，于是「同一个作品在不同浏览器上表现不同（一个提示登录、一个直接能听）」。
- **派发闸门**：事件链执行中识别到的关键词被丢弃（只记日志 `关键词事件暂不派发`），高频关键词的作品会漏触发。
- **比对局限**：`main-vendors` / `base` / `cssBase` 未变，`crc_libs` 只差 53 B；新增的 11 个 chunk 中只取回了 `8319` / `6193` / `8520` 三个，其余 8 个（`2269` `276` `3796` `47` `6947` `7189` `7810` `9728`）未确认内容，判断与本次两条主线无关；`web/static/js/` 里没有 1.8.56 的全部 chunk 副本，因此「21 个 chunk 哈希变化」只能归因于主包模块重编号（`32764→87020` 等），无法逐个证伪。

---

## 附录：比对方法与本次沉淀的判据

流程仍按 `AGENTS.md`「比对两个版本的更新内容」四步走，本版新增四条坑：

1. **切包正则要允许科学计数法 id**。webpack 会把 `48000` 写成 `48e3`。用 `[,{](\d{1,7}):function\(` 切包时，`48e3` 不会被当作边界，它整段内容会被并进前一个模块（本版 `84959`），表现为「一个 31 KB 的模块凭空 +1.7 KB」，据此会把改动归错模块。正确写法：

   ```python
   BND = re.compile(r'[,{](\d{1,7}(?:e\d{1,3})?):function\(\s*e\s*,\s*t\s*,\s*n\s*\)\{')
   ```

2. **模块 id 会被复用，不能按 id 配对体积**。本版 `86322` 从 8,557 B 掉到 281 B，看着像「模块被砍」，实际是旧内容搬去了 `868`，`86322` 被一个全新小模块占用。判据：如果「同 id 体积变化」超过 50% 且新模块体积很小，先去 `ONLY IN NEW` 里找体积相近的项。

3. **重编号 + 复用同时发生时，用「内容相似度」而不是「体积」配对**。本版 `32764 → 87020`（1.7 MB）这类重编号，体积差只有 −4 KB，但 token 集 Jaccard 相似度 0.95 以上，能可靠配对。本次做法：

   ```python
   # 属性名 + 字符串字面量做多重集，取 Jaccard
   def jac(a,b):
       ka,kb=set(a),set(b); return len(ka&kb)/len(ka|kb) if ka and kb else 0
   # 先按正文完全相同配对（275 对），剩余按 Jaccard > 0.5 贪心配对
   ```

   未配对且 Jaccard < 0.5 的才算真新增（本版 21 个，注意其中 `86322` 是「复用了旧编号」，不能因为编号在旧包里出现过就排除）。

4. **新增 chunk 可以直接从 CDN 取，不必等本地归档**。chunk 文件名映射表在 `main.*.js` 里，形如 `static/js/" + ({8319:"64ac55ba", …}[e] || e) + "." + {…}[e] + ".chunk.js"`，所以 URL 是 `https://creation.bcmcdn.com/neko/web/release/static/js/8319.64ac55ba.chunk.js`。本次据此确认了 `8319`（219 KB 的 Worker）、`6193`（16 KB 的运行时）、`8520`（2.8 KB 的并行录音）都是本版新增的真实文件，而不是老 chunk 改了哈希。

**可复查的命令**（脚本已随文档留在 `docs/tools/`，都是两个文件路径做参数、可复用到后续版本）：

```bash
# 0. 哪些哈希变了（本版 4 个：jsMain / jsVendors / jsCrcLibs / cssMain）
diff web/achieves/1.8.56.html web/achieves/1.8.57.html | head -60

# 1. 中文字面量差集（本版：新增 40 / 消失 5）
python docs/tools/zh_diff.py web/static/js/main.3d2445c6.js web/static/js/main.04224843.js

# 2. 切包 + 配对 + 真新增（本版：480→501 模块，275 对完全相同，21 个真新增）
python docs/tools/split_modules.py web/static/js/main.3d2445c6.js web/static/js/main.04224843.js

# 3. 定位新文案落在哪个模块
python docs/tools/locate_string.py web/static/js/main.04224843.js "关键词模型初始化中" "关闭更新公告" "事件链开始"

# 4. 指定模块对做 token 差集（支持跨 id：32764:87020）
python docs/tools/token_diff.py web/static/js/main.3d2445c6.js web/static/js/main.04224843.js \
       18941:18941 56767:56767 32764:87020 96199:19822 48000:48000

# 5. 取新增 chunk 验证
curl -sL -o /tmp/8319.chunk.js https://creation.bcmcdn.com/neko/web/release/static/js/8319.64ac55ba.chunk.js
```

> 临时文件写到项目根的 `.tmpdiff/` 或系统临时目录，用完删；**不要**在 `web/` 下建中间文件（会被 `cf-build.sh` 一起发布）。`docs/tools/` 不会被发布。

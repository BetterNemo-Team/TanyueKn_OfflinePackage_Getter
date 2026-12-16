# 探月 KittenN 1.8.58 版本更新总结

> 本文基于仓库内 `web/achieves/1.8.57.html` / `1.8.58.html` 与 `web/static/js/` 下的构建产物逐字节比对得出，不是官方 changelog。
> 上游 `offline-package-search` 接口只返回当前最新版本，**拿不到发布时间**，因此下文只与紧邻的上一个版本 1.8.57 比较。
> 结论里的标识符都是压缩包内可检索的真实名字（模块号、`key:"xxx"`、日志 `log_type`），便于复核。
> 本版是**纯遥测 / 诊断埋点版本**：没有新文案、没有新 UI、没有新交互，只把「舞台加载 + 渲染状态」接进了已有的阿里云日志链路。

## 摘要（一屏版）

**这一版干了什么**：给编辑器舞台（Pixi + WebGL）加了一整套**加载与渲染异常诊断**——新增独立诊断模块 `20226`，记录资源缺失 / 图片与纹理加载失败、Pixi 与 WebGL 的 viewport 对不上、WebGL 上下文丢失、切后台再回来时的渲染异常；用户能看到的界面、操作、提示语完全没变。

| # | 改动 | 落在哪 | 要点 |
| --- | --- | --- | --- |
| 1 | **新增舞台诊断工具模块** | 新模块 `20226`（3,959 B，4 个导出） | 资源失败收集器（`_Z`）、舞台加载会话跟踪 + 40s 超时（`ab`）、日志上报封装 `Ld`、切后台恢复检测 `Pn`；异常渲染快照（canvas 尺寸 / Pixi viewport vs GL viewport / scissor / render target） |
| 2 | **舞台加载链路接入跟踪** | `17341`（+1,243 B） | `loadStageFromBcm` 建立加载上下文并 `finish("render_requested" / "failed" / "timeout")`；`loadTextures` / `loadScene` / `loadActor` / `loadScenesAndActors` 透传 tracker，缺失 style、图片、纹理失败分别计数并上报 |
| 3 | **舞台初始化挂事件监听** | `87020`（+393 B） | 记录 `stage_init`；canvas 挂 `webglcontextlost` / `webglcontextrestored` → 记 `stage_webgl_context`；`document` 挂 `visibilitychange` → 回前台时调 `Pn(core)` 复查渲染异常 |
| 4 | 版本号替换 | `81197`（±0 B） | `e.exports={i:"1.8.57"}` → `"1.8.58"`，无逻辑变化 |

**数据**：jsMain `04224843`(5,741,018 B) → `b1688a8e`(5,746,613 B)，**+5,595 B**；`jsVendors` / `jsCrcLibs` / `jsBase` / `cssMain` / `cssBase` 哈希**全部未变**；归档页只有引用 `jsMain` 的那一行随哈希变化。模块 501 → 502，正文完全相同 498 对，改动 3 个 + 新增 1 个。中文字面量 5,805 条 / 唯一 3,614 条，**新增 0、消失 0**。

**用户会看到**：**无**。界面、提示语、积木、请求行为都不变；唯一新增的是后台诊断日志（非 `dev` 环境才真正上报到现有阿里云日志）。

**风险 / 局限**：40s 超时后计时器先记一条 `timeout`，若加载随后仍完成还会再记一条最终状态（`A()` 没有「只记一次」保护）；所有网格 / 文本 / 舞台初始化多挂了 3 个监听器；失败明细只在每个收集器前 5 条唯一 key 上报。

---

## 一、总览

| 项 | 1.8.57 | 1.8.58 | 变化 |
| --- | --- | --- | --- |
| jsMain | `04224843`（5,741,018 B） | `b1688a8e`（5,746,613 B） | **+5,595 B** |
| jsVendors | `a720b582` | `a720b582` | 未变 |
| jsCrcLibs | `156b7983` | `156b7983` | 未变 |
| jsBase | `f5b59070` | `f5b59070` | 未变 |
| cssMain | `8917b361` | `8917b361` | 未变 |
| cssBase | `8046c7d3` | `8046c7d3` | 未变 |
| 模块数 | 501 | 502 | +1（`20226`） |
| 懒加载 chunk 表 | 151 项 | 151 项 | 未变 |

**一句话主题：这一版只给舞台加了「加载 + 渲染异常」诊断日志 —— 新增诊断模块 `20226`，在舞台初始化、加载纹理 / 场景 / 角色、WebGL 上下文丢失恢复、页面切回前台这几处上报状态与失败计数，不改任何用户可见行为。**

判据（先给结论，后文给证据）：

- **中文字面量**（`\uXXXX` 解码后统计）：两侧都是 5,805 条 / 唯一 3,614 条，差集为 0 → 没有新文案 / 新报错提示。
- **其余五个包哈希一字未变**，`main-vendors` / `base` 也未变 → 无依赖升级、无 CSS 改动、无新 chunk。
- **切包后 498/501 个旧模块正文完全相同**；剩余 3 个里 `81197` 只是版本号，真正改动只有 `87020`、`17341`，另新增 `20226`。
- 新模块 `20226` 引用点仅 2 处：`17341` 的 `u=n(20226)` 与 `87020` 的 `Pw=n(20226)`，没有扩散到其它业务模块。

---

## 二、改动明细

### 1）新模块 `20226`：舞台诊断工具（3,959 B）

导出 4 个名字（压缩后）：

```js
n.d(t, {
  _Z: () => p,   // 资源失败收集器
  Pn: () => u,   // 页面回到可见时复查渲染异常
  Ld: () => l,   // 统一日志上报封装
  ab: () => g    // 开启一次舞台加载会话跟踪
});
```

#### (a) 失败收集器 `p(e = "incremental", backgroundId)`

只统计三类失败键，并维护一份失败计数快照（`counts`）：

| 上报 `log_type` | 计数字段 |
| --- | --- |
| `stage_style_missing` | `missing_style_count` |
| `stage_image_load_fail` | `failed_image_count` |
| `stage_texture_load_fail` | `failed_texture_count` |

同时置位三个布尔标记：

- `has_background_failure`：失败项被标为背景（`isBackground === true`）；
- `has_current_background_failure`：失败项是背景 **且** `style_id === backgroundId`（本次当前场景背景就坏了）；
- `has_svg_failure`：失败资源 URL 是 SVG（`/\.svg(?:[?#]|$)|^data:image\/svg/i`）。

去重与限流：收集器内部一个 `Set`，key 为 `log_type + ":" + (resource_url || style_id)`，**每个收集器最多上报 5 条唯一失败**（模块级常量 `s = 5`），超出只计数不再打日志。

`asset_source`（第一个参数）决定日志里的来源字段：`initial`（本次 `loadStageFromBcm` 初始加载）/ `fallback`（缺失 style 时的占位图）/ `incremental`（其它零散 `loadTextures` 调用，默认值）。只有 `initial` 的日志会带 `stage_load_count`，另两种传 `null` 不带。

URL 脱敏：只有 `http(s)://` 开头的地址才抽取 `resource_url` 并去掉 `?query` / `#hash`；`data:` 内联图不会把内容打进日志，只标记 `is_svg`。

#### (b) 加载会话跟踪 `g(context, backgroundUrl)`

```js
g = (ctx, backgroundUrl) => {
  // 捕获进入时的 visibilitychange 序号 u
  session = {
    ...ctx, ...urlInfo(backgroundUrl),
    stage_load_count: ++loadCount,      // 全局自增，1 起
    start_visibility: document.visibilityState
  };
  initial  = p("initial", ctx.background_id);
  fallback = p("fallback");
  timer = setTimeout(() => finishLog("timeout"), 40000);   // 40 秒超时
  return {
    assets: initial,
    missingStyle(id, isBg) { initial.fail("stage_style_missing", { id }, isBg); return fallback; },
    texturesReady() { texturesMs = Date.now() - startAt; },
    finish(status, core) { clearTimeout(timer); finishLog(status, core); }
  };
};
```

`finishLog(status, core)` 在结束时上报一条 `stage_load`：

- `status`：`render_requested`（正常渲染完成，INFO）/ `failed`（抛错，ERROR）/ `timeout`（40s 未结束，ERROR）；
- 携带字段：`scene_id`、`actor_count`、`background_id`、`background_url?`、`stage_load_count`、`start_visibility`、`visibility_changed`（加载期间是否发生过 `visibilitychange`）、`textures_ms`、`elapsed_ms`、`status`，以及 initial 收集器的 `counts` 全部字段；
- 若传入 `core` 且环境不是 `dev`，还会调用渲染快照检查 `c(core, "load", stage_load_count)`，把结果合并进同一字段（若发现 `render_issue` 会**额外**再打一条 `stage_render_anomaly` ERROR）。

#### (c) 渲染异常快照 `c(core, trigger, stageLoadCount)`

从 `core.app.get_app()` 取 `{ renderer, stage }`，分情况给出 `render_target` 与检查项：

| 情况 | `render_target` | 说明 |
| --- | --- | --- |
| renderer 没有 `gl` | `canvas` | 非 WebGL 渲染，只记画布/舞台几何 |
| `gl.isContextLost()` | `context_lost` | 上下文丢失，不再做 viewport 对比 |
| `renderTexture.current` 或当前绑定 FBO | `offscreen` | 正在渲染到离屏目标 |
| 其它 | `screen` | 逐项比对并输出 `render_issue` |

`screen` 状态下检查 4 项（命中则写进逗号分隔的 `render_issue`）：

- `drawing_buffer_size`：`drawingBuffer` 宽或高 ≤ 0，或与 view 的宽高不一致；
- `pixi_gl_mismatch`：Pixi `renderTexture.viewportFrame` 的 `[x, y, width, height]` 与 `gl.getParameter(VIEWPORT)` 不一致（逐项 `Math.trunc` 比较）；
- `viewport_bounds`：GL viewport 不是完整 `(0, 0, drawingBufferW, drawingBufferH)`；
- `scissor_clip`：开启了 `SCISSOR_TEST` 且 scissor box 没有盖满整个 drawingBuffer。

公共快照字段：`canvas_size`、`canvas_rect`（rounded DOMRect）、`renderer_size`、`renderer_resolution`、`stage_pivot`、`stage_scale`、`stage_position`；`screen` 还带 `drawing_buffer_size`、`pixi_viewport`、`gl_viewport`、`gl_scissor_enabled`、`gl_scissor_box`、`render_issue`。检查过程出异常时返回 `{render_target:"unavailable"}`，不报异常日志。

`c` 只在有 `render_issue` 时调用 `l("stage_render_anomaly", {trigger, ...snapshot}, "ERROR", stageLoadCount)`。

#### (d) 页面可见性恢复检查 `u(core)`（导出 `Pn`）

```js
var seq = 0;
function Pn(core) {
  var my = ++seq;
  if (core && loadCount && document.visibilityState === "visible" && isNonDev()) {
    var load = loadCount;
    requestAnimationFrame(() => {
      if (my === seq && load === loadCount && document.visibilityState === "visible")
        snapshotCheck(core, "resume", load);
    });
  }
}
```

每次 `visibilitychange` 都会把 `seq` 自增并作为 `visibility_changed` 的判据；切回 `visible` 时在下一帧确认「没有更新的可见性事件、加载计数没变」才做一次快照检查。环境是 `dev` 时直接跳过。

#### (e) 日志上报 `l(logType, payload, level = "INFO", loadCount = 当前加载计数)`

```js
xB({
  log_type, level,
  ...(loadCount === null ? {} : { stage_load_count: loadCount }),
  visibility: document.visibilityState,
  ...payload
})
```

外层 `try / catch`，失败只 `console.warn("Stage log failed", err)`，不会影响业务流程。底层复用**已有的**模块 `21055` 的上报函数 `xB`：仅当 `config.env !== "dev"` 时才真正发往阿里云日志（`/public-api/aliyun-log/credentials` 取 STS 后异步发送），并自动补 `tool_type: "kn"`、`release_version`、`page_session_id` 等基础字段。`xB` 本身在 1.8.57 就存在，本版没有改它。

### 2）模块 `17341`（舞台封装）接入诊断（+1,243 B）

模块 `17341` 是编辑器舞台的操作封装（`V` 导出，内部 `R = new B`，持有 `core`、`loadStageFromBcm`、`loadScene`、`loadActor`、`loadTextures` 等）。本版把 tracker 逐层传下去：

```js
// 1. loadStageFromBcm(data)（新增 tracker 创建 + try/catch/finally 式收尾）
scene  = data.scenes?.scenesDict?.[data.scenes.currentSceneId]
style  = data.styles?.stylesDict?.[scene?.currentStyleId]
p      = ab({ scene_id: data.scenes?.currentSceneId,
              actor_count: scene?.actorIds?.length,
              background_id: scene?.currentStyleId }, style?.url);
try {
  clear(); resize(...);
  await loadTextures(stylesDict, undefined, p.assets);
  p.texturesReady();                                  // 记录纹理就绪耗时
  loadScenesAndActors(scenes, actors, styles, p);
  set_current_scene(...); render();
  p.finish("render_requested", this.core);            // 正常收尾 + 渲染快照
} catch (e) {
  p.finish("failed");                                 // 记失败后原样抛出
  throw e;
}
```

```js
// 2. loadTextures(styles, onlyIds?, tracker?)
tracker = tracker ?? _Z()                              // 老调用点默认 incremental
imageContent = getStyleContent(style, isBg, portrait)
if (imageContent && style.url && !errorStyleUrls.has(style.url)) {
  // 正常：清纹理缓存并加载
  load_texture(style.id, imageContent).catch(err => {
    tracker.fail("stage_texture_load_fail", style, isBg, {
      image_preloaded: successStyleUrls.has(style.url || ""),
      error_type: err instanceof Error ? err.name : err?.type
    });
  });
} else {
  tracker.fail("stage_image_load_fail", style, isBg);
}
```

注意 `load_texture(...).catch(...)` 仍然吞掉异常、不打断 `Promise.all`：**纹理加载失败依旧是「记日志后继续」**，和旧版一样不会因为一张图挂掉整个舞台加载。

```js
// 3. loadScene(scene, tracker?)：场景缺背景 style
if (!style) {
  fallbackStyle = { id: scene.currentStyleId, url: showErrorImage(true, portrait), name: scene.name };
  fallback = tracker?.missingStyle(fallbackStyle.id, true) ?? _Z("fallback");
  addStyle(fallbackStyle);
  await loadTextures([fallbackStyle], undefined, fallback);   // 占位图加载记入 fallback 来源
  render();
}

// 4. loadActor(actor, sceneId, styles, tracker?)：角色缺 style 同理
fallback = tracker?.missingStyle(style.id, false) ?? _Z("fallback");

// 5. loadScenesAndActors(scenes, actors, styles, tracker?)
  loadScene(scene, tracker);
  loadActor(actor, scene.id, styles, tracker);
```

一句话：`missingStyle` 只在 initial tracker 上把 `stage_style_missing` 记到本次舞台加载（并按背景 / 角色置位 `has_background_failure` 等），返回的 `fallback` 收集器单独统计占位图加载失败（`asset_source: "fallback"`、不带 `stage_load_count`）。

### 3）模块 `87020`（舞台初始化）挂监听（+393 B）

在原 `stage init` 函数（压缩后名 `Jw`，即 `Vw` 重命名后的函数）里新增四件事：

```js
// 初始化完成后记一条
Ld("stage_init", { webgl: "gl" in renderer,
                   canvas_width: renderer.view.width,
                   canvas_height: renderer.view.height });

// 舞台 canvas（querySelector("#" + Ae._W) 拿到的元素）上挂上下文事件
canvas.addEventListener("webglcontextlost", onContextEvent);
canvas.addEventListener("webglcontextrestored", onContextEvent);
function onContextEvent(e) {
  Ld("stage_webgl_context", { context_event: e.type },
     e.type === "webglcontextlost" ? "ERROR" : "INFO");
}

// document 上挂可见性变化
document.addEventListener("visibilitychange", () => Pn(Cr.V.core));
```

- 监听器挂在 `Jw` 的**外层 `e`（canvas 元素）**上；函数内部那个同名 `e` 是 `renderer`，只用于 `stage_init` 读尺寸和 `renderTexture` 改写。
- 原逻辑里 Pixi `renderTexture.bind` 的改写、`Cr.V.init` 参数、`turn_on` / `turn_off` 实现都没变，只是受新增变量影响整体重命名（`Pw→Uw`、`Gw→Ww`、`Ww→Vw`、`Vw→Jw` 等）。

### 4）纯版本号模块

`81197` 体积 121,714 B → 121,714 B，唯一差异：

```diff
-e.exports={i:"1.8.57"}
+e.exports={i:"1.8.58"}
```

---

## 三、上报事件字段速查

所有事件都走 `xB`：`stage_init` / `stage_webgl_context` / `stage_render_anomaly` 默认带当前全局 `stage_load_count`（`stage_init` 时为 0）；initial 收集器的失败日志带该次加载创建时的计数；`fallback` / `incremental` 失败日志显式传 `null` 不带。其余自动字段还有 `visibility`、`release_version`、`page_session_id`、`ua` 等既有基础字段。

| `log_type` | level | 触发 | 关键字段 |
| --- | --- | --- | --- |
| `stage_init` | INFO | 舞台初始化完成 | `webgl`、`canvas_width`、`canvas_height` |
| `stage_webgl_context` | lost=ERROR / restored=INFO | canvas 的上下文丢失 / 恢复 | `context_event` |
| `stage_load` | `render_requested`=INFO，其余 ERROR | `loadStageFromBcm` 结束 / 异常 / 40s 超时 | `scene_id`、`actor_count`、`background_id`、`background_url?`、`status`、`textures_ms`、`elapsed_ms`、`start_visibility`、`visibility_changed`、`stage_load_count`、`counts`、以及 `trigger:"load"` 的渲染快照 |
| `stage_render_anomaly` | ERROR | 渲染快照发现 `render_issue`（加载完成时或切回前台时） | `trigger:"load" \| "resume"` + 全部快照字段 + `render_issue` |
| `stage_style_missing` | ERROR | `loadScene` / `loadActor` 找不到 style（使用占位图） | `asset_source`、`style_id`、`style_type: "background" \| "actor"` |
| `stage_image_load_fail` | ERROR | `getStyleContent` 为空、URL 缺失或已在 `errorStyleUrls` | 同上 + `is_svg?`、`resource_url?` |
| `stage_texture_load_fail` | ERROR | `load_texture` 拒绝 | 同上 + `image_preloaded`、`error_type` |

失败事件去重 key = `log_type + ":" + (resource_url || style_id)`，每个收集器最多 5 条；`counts` 汇总在 `stage_load` 里：`missing_style_count`、`failed_image_count`、`failed_texture_count`、`has_background_failure`、`has_current_background_failure`、`has_svg_failure`。

---

## 四、用户可见影响与对本仓库

**用户可见影响：无。** 本版没有新增/删除任何文案、积木、界面、快捷键或用户操作；以上全部是后台诊断日志。

**对本仓库（版本穿越站）**：

- 1.8.58 的 `jsMain` 新增了诊断日志调用，走 `21055` 的阿里云日志上报（`/public-api/aliyun-log/credentials`）。在 `pages.dev` 上这条域名会被 `proxy-client.js` 改写 → 走 `/__proxy/api.codemao.cn/...`（`api.codemao.cn` 在白名单内），与 1.8.57 的其它埋点行为一致。
- 无 `dev` 环境（`config.env !== "dev"`）才真正上报；在本仓库用 `env=production` 打开时会尝试上报，不影响页面加载失败与否。
- 本版全局仅增加 3 个事件监听（canvas 2 个 + document 1 个）和每个舞台加载 1 个 40s 定时器 / 每次 `loadTextures` 若干日志，无额外轮询。

**风险 / 局限**：

- 40s 超时先记 `status:"timeout"`，若随后完成还会再记一条 `render_requested`/`failed`（`finishLog` 没有已上报标记），同一 `stage_load_count` 可能出现两条 `stage_load`。
- 失败明细只在每个收集器前 5 条唯一 key 上报，超出后只体现在 `counts` 数字里。
- `visibilitychange` 在隐藏和显示时都会调用 `Pn` 并递增 `seq`；只有 `visible` 且下一帧无更新事件时才做快照检查，平时不增加日志。
- `stage_load` 的渲染快照仅当 `finish` 传入 `core`（正常路径传入 `this.core`；`failed` 路径不传）且非 dev 时才做。

---

## 附录：比对方法与本次验证命令

本版改动面很小（只有 `jsMain` 变、只有 3 个模块动 + 1 个新模块），沿用 `docs/tools/` 即可完成核验：

```bash
# 0. 哈希变动（仅 jsMain）
node -e "
const fs=require('fs');global.window={};eval(fs.readFileSync('web/verdata.js','utf8'));
const d=window.verData,a=d['1.8.57'],b=d['1.8.58'];
for(const k of new Set([...Object.keys(a),...Object.keys(b)])) if(a[k]!==b[k]) console.log(k,a[k],'→',b[k]);
"

# 1. 中文字面量差集（本版：两侧均 5805 条 / 唯一 3614，新增 0 / 消失 0）
python docs/tools/zh_diff.py web/static/js/main.04224843.js web/static/js/main.b1688a8e.js

# 2. 切包 + 配对（本版：501→502，正文完全相同 498 对；改 87020 / 81197 / 17341，新增 20226）
python docs/tools/split_modules.py web/static/js/main.04224843.js web/static/js/main.b1688a8e.js

# 3. 模块 token 差集
python docs/tools/token_diff.py web/static/js/main.04224843.js web/static/js/main.b1688a8e.js \
       87020:87020 81197:81197 17341:17341

# 4. 定位新增日志名落在哪个模块
python docs/tools/locate_string.py web/static/js/main.b1688a8e.js \
       "stage_init" "stage_webgl_context" "stage_render_anomaly" "stage_load"
```

**方法沉淀（可复用）**：

- 只改 `jsMain` 的小版本可以直接先跑 `split_modules.py`：`正文完全相同 498 对` 能立刻把范围压到 3 个旧模块 + 1 个新模块，再逐个拆行 / token diff。
- 「体积不变但内容不同」的模块先看是不是版本号模块：`81197` 拆行后只有 `e.exports={i:"1.8.57"}` → `"1.8.58"` 一行，不要误判成逻辑改动。
- 新模块若导出 4 个短名且被 `17341`、`87020` 同时 require，直接按「诊断工具模块」通读源码即可；结合 `locate_string.py` 搜日志 `log_type` 可快速定位所有调用点（本版 `stage_init` / `stage_load` / `stage_render_anomaly` 等都只出现在 `20226`、`17341`、`87020` 三个模块）。

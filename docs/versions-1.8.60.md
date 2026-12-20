# 探月 KittenN 1.8.60 版本更新总结

> 本文基于仓库内 `web/achieves/1.8.59.html` / `1.8.60.html`、`web/static/js/main.ad2480d8.js` / `main.1200acc7.js`，以及按运行时映射表从 CDN 取回的懒加载 chunk `1742`、`3586` 的新旧版本逐模块比对得出，不是官方 changelog。
> 上游 `offline-package-search` 接口目前仍返回 `1.8.59`；`1.8.60` 是编辑器先行更新后由定时任务「提前归档」的版本（`.github/ahead_versions.txt` 已记 `1.8.60`），下文只与紧邻的上一个版本 `1.8.59` 比较。
> 结论里的标识符都是压缩包内可检索的真实名字（模块号、导出名、chunk 号、日志字段），便于复核。
> 本版主题：**移动端新工作模式（`newWorkMode`）的舞台重绘看门狗 + 舞台 viewport 同步 + WebGL 上下文恢复修复，以及成体系的引导诊断埋点（`guide_diagnostic`）**；正常文案与业务流程不变，属于「稳定性 / 可观测性」版本。

## 摘要（一屏版）

**这一版干了什么**：主包在舞台初始化时补了「渲染纹理绑定到屏幕时按 GL drawingBuffer 对齐 viewport」的逻辑（`stage_viewport_sync`），并给移动端新工作模式加了一个加载完成后的重绘看门狗（`stage_course_redraw`，最多重试 2 次）；WebGL 上下文恢复时补回 WebGL1 的 `OES_vertex_array_object` 扩展并给上下文事件日志去重；SDK 的 `getNewWorkMode` 增加了 iOS 下 `netWorkMode` 字段兜底和布尔校验；原先三者合一的舞台诊断模块 `20226` 拆成 `93797`（日志/加载跟踪，新增 `k5` 去重闸门）和 `52693`（render 诊断快照）。真正的功能大头在懒加载 chunk：`1742` 的引导步骤机（`23053`）把所有引导报错改为带 `operation + reason` 的诊断上报，下拉框步骤接入逐事件埋点，并且 3 处「找不到指定选项值」从 `throw Error` 改为走错误弹窗 + 收尾返回；`3586` 新增引导诊断工具模块 `77036`（页面状态快照 / 元素测量 / 下拉框埋点 / 失败上报），并给遮罩定位（`24779`）加了失败检测与上报、给引导重置/原生重做（`69513`）加了失败日志。

| # | 改动 | 落在哪 | 要点 |
| --- | --- | --- | --- |
| 1 | **移动端新工作模式舞台重绘看门狗** | 主包 `54432`（原 `87020`，StageCore 组件内，`+4530 B` 的绝大部分） | `useEffect` 挂 `_D`，仅 `__IS_MOBILE__` 生效；`BCM_LOAD=END` 后监听 `NEW_WORK_MODE_CHANGE` / `TOOLS_PAGE_VISIBLE` / `appLifecycle` / `ResizeObserver` / `visibilitychange` / WebGL 上下文事件，用 rAF 校验 canvas 是否有有效 drawingBuffer，异常时记录 `stage_course_redraw` 并对 `empty_buffer`/`empty_layout` 最多重试 2 次（100ms、200ms） |
| 2 | **舞台渲染目标绑定屏幕时对齐 viewport** | 主包 `54432` 的 `stage_init` 返回的初始化函数 | `renderTexture.bind(null)` 后若 `destinationFrame` 等于全屏 rect：drawingBuffer 为 0 时跳过并记 `stage_viewport_sync(empty_buffer)`；`viewportFrame` 与 drawingBuffer 尺寸不一致时先重置为 `(0,0,dw,dh)` 并 `framebuffer.viewport.copyFrom`，再 `gl.viewport`，同时记 `stage_viewport_sync(viewport_mismatch)` |
| 3 | **WebGL 上下文恢复修复 + 日志去重** | 主包 `54432` | 监听 `webglcontextrestored`（capture）在 WebGL1 下用 `OES_vertex_array_object` / `MOZ_` / `WEBKIT_` 补回 `context.extensions.vertexArrayObject`；`stage_webgl_context` 用每 canvas 的 `WeakMap` 去重，同一事件类型只记一次 |
| 4 | **舞台诊断模块拆分 + 去重闸门** | 主包：`20226` 删除 → 新增 `52693`（`{k}`，render 诊断快照）与 `93797`（`{Ld,Pn,_Z,ab,k5}`） | `93797` 保留原 `Ld/Pn/_Z/ab`，新增导出 `k5(key)`：同一 key 每会话只返回一次 `true`，且 `env==="dev"` 时恒为 `false`；`_D` 与 `stage_init` 的上报都套在 `k5` 闸门里 |
| 5 | **SDK `getNewWorkMode` 增加 iOS 兜底与布尔校验** | 主包 `56767`（`+194 B`） | 旧版直接返回 `r.body`；新版取 `body.newWorkMode`，不是布尔则仅在 iOS（`7282.s()`）时回退取 `body.netWorkMode`；仍非布尔返回 `undefined`，布尔时返回 `{ newWorkMode: boolean }` |
| 6 | **引导步骤号取值空安全** | 主包 `44662`（`+60 B`，导出 `uB`） | 计算 `sector-step-step` 字符串时 `i.steps[a].type` 改为 `i.steps[a]?.type`（两处），步骤缺失时不再抛 TypeError，子序号按 0 处理 |
| 7 | **引导步骤机全量诊断埋点 + 缺选项不再抛错** | chunk `1742` → `be7eb004`，模块 `23053` | 所有 `Yb(...)` 报错补 `operation/reason`；12 处 catch 增加 `SO({operation,reason,error})`；下拉框步骤接入 `rA(updateBlockArgsData)` 的逐阶段事件；3 处缺选项分支由 `throw new Error` 改为 `Yb(...) + L9() + return`（其中 `子菜单未找到` 文案被移除） |
| 8 | **新增引导诊断工具模块** | chunk `3586` → `1ef10e19`，新模块 `77036`（2,785 B） | 导出 `GB`（移动端且非 dev 才启用）、`Mc`（页面状态快照）、`Ye`（元素测量）、`SO`（失败上报，跳过 `"Promise cancelled"`）、`rA`（下拉框打开埋点，3s 超时） |
| 9 | **遮罩定位失败检测与上报** | chunk `3586` 模块 `24779`（`+2222 B`） | `checkPositionTarget` 的 500ms 延时校验（`target_detached` / `target_rect_zero`）；`reportPositionFailure` 按 `guideStep:reason` 去重上报 `overlay_reposition`；`repositionModal` 拆出 `positionModal` 并 try/catch；`borderAnimation()` 失败上报 `border_animation_exception`；`hideModal`/`dispose` 清理定时器与集合 |
| 10 | **引导重置 / 原生重做失败上报** | chunk `3586` 模块 `69513`（`+455 B`） | `SO` 记录 `guide_reset` 的 `course_url_failed`（记录后仍抛出）、`reset_failed`、`native_dispatch_failed`（旧版 `remakeWork()` 无 `.catch`）；`Yb` 签名从 `(message)` 扩为 `(message, operation, reason)`，先上报 `SO` 再照旧弹「指引报错」框 |
| 11 | **版本号与 chunk 哈希表** | 主包 `81197`（75801 模块与 runtime） | `1.8.59` → `1.8.60`；JS chunk 映射仅 `1742`、`3586` 哈希变化，CSS 映射无变化；懒加载 JS chunk 114 项、CSS 46 项，无增删 |

**数据**：jsMain `ad2480d8`(5,746,905 B) → `1200acc7`(5,751,896 B)，**+4,991 B**；`jsVendors` `a720b582`、`jsCrcLibs` `156b7983`、`jsBase` `f5b59070`、`cssMain` `8917b361`、`cssBase` `8046c7d3` **全部未变**；归档页 `1.8.60.html` 与上一版等长（9,129 B），只有引用 `jsMain` 的一行随哈希变化。主包模块 502 → 503；主包正文改动只有 6 个模块：`54432`（原 `87020`）、`56767`、`44662`、`93797`(新)、`52693`(新)、`20226`(删)，其余 164 个同 id 模块的差异经属性/字符串集合比对仅为模块引用重编号与压缩器局部变量重命名噪声。主包中文字面量 5,805 条 / 唯一 3,614 条，**新增 0、消失 0**；chunk `3586` 中文字面量 10 条 / 唯一 9 条，无变化。懒加载 chunk 表（JS）114 项：`1742` `ce57d8e8`→`be7eb004`（文件 149,521→151,487 B，+1,966 B）、`3586` `53fb6d8d`→`1ef10e19`（文件 31,689→37,151 B，+5,462 B）；CSS 表 46 项无变化。

**用户会看到**：正常流程的界面、文案、按钮、引导步骤内容都不变。可感知的是异常场景的稳定性与补救：
- 移动端（尤其新工作模式课程引导）加载完成后舞台若因 canvas 尚未布局 / drawingBuffer 为空导致空白，现在会自动尝试重绘最多 2 次；
- 舞台渲染到屏幕时 viewport 与 browser drawingBuffer 不一致（缩放/DPR/容器尺寸变化）时会被同步到实际 buffer 尺寸，减少画面错位或黑边；
- WebGL1 设备上下文丢失再恢复后，VAO 扩展不再缺失；
- 引导找不到下拉选项/子菜单选项时，仍然弹出「指引报错：找不到指定选项值」弹窗，但不再产生未捕获的 Promise/Console 错误，且会先清掉遮罩收尾返回；
- 引导定位/弹窗/重置等失败会记录到移动端非 dev 环境的诊断日志（`guide_diagnostic`），页面本身行为仍保持旧逻辑（该弹的错仍弹、该清的状态仍清）。

**风险 / 局限**：
- 引导诊断与 `k5` 闸门都只在**移动端且非 dev 环境**采集；PC 端引导失败只有原有的 `console.error`，不会进入 `guide_diagnostic`（`SO`/`Yb` 里的 `SO` 调用在 PC 上直接空跑）。
- `k5` 是模块级 Set、**整页生命周期内同 key 只上报一次**：例如 `empty_buffer` / `viewport_mismatch` 只在首次触发时记日志，后续复现无日志；`redraw_*` 诊断也是首次触发才采集一次 `52693.k` 快照（`v` 为 false 时仍会执行 `Cr.V.render()`，只是不采集快照、不再记第二条成功日志）。
- `stage_course_redraw` 只在 `BCM_LOAD` 状态为 `END` 之后才激活，且激活时要求 `workStore.newWorkMode` 为真；`mode_change` 事件切到非新工作模式会立即清空待执行的重绘。重试只针对 `empty_buffer`/`empty_layout`（各最多 2 次），`hidden`/`context_lost` 直接跳过不重试。
- `getNewWorkMode` 现在只在 `newWorkMode`（或 iOS 的 `netWorkMode`）为 `boolean` 时返回值；若宿主旧版本返回字符串 / 其他形状，`workStore.setNewWorkMode` 不会被调用（与旧版相比更严格）。
- `77036.rA` 仅对 `blockType === "sprite_on_tap" && fieldName === "type"` 的下拉框打开生效，且超时 3 秒；`24779` 的定位失败上报依赖 `checkPositionTarget` 只在 `calculateElementBound` 发现 `!isConnected` 或 rect 宽/高为 0 时被调度（不是每次重定位都报）。
- 与上一版相同：`web/static/` 只备份 6 个主产物字段，`1742` / `3586` 等懒加载 chunk 仍从 `creation.bcmcdn.com` 按需拉取，离线跑引导/舞台需要能访问 CDN。

---

## 一、总览

| 项 | 1.8.59 | 1.8.60 | 变化 |
| --- | --- | --- | --- |
| jsMain | `ad2480d8`（5,746,905 B） | `1200acc7`（5,751,896 B） | **+4,991 B** |
| jsVendors | `a720b582` | `a720b582` | 未变 |
| jsCrcLibs | `156b7983` | `156b7983` | 未变 |
| jsBase | `f5b59070` | `f5b59070` | 未变 |
| cssMain | `8917b361` | `8917b361` | 未变 |
| cssBase | `8046c7d3` | `8046c7d3` | 未变 |
| 主包模块数 | 502 | 503 | +1（删 `20226`，增 `93797` + `52693`） |
| 懒加载 JS chunk | 114 项 | 114 项 | 数量不变；`1742`、`3586` 改哈希 |
| 懒加载 CSS chunk | 46 项 | 46 项 | 无变化 |
| 归档页 | `1.8.59.html`（9,129 B） | `1.8.60.html`（9,129 B） | 仅 `main.ad2480d8.js`→`main.1200acc7.js` 一行 |

**一句话主题：1.8.60 是「移动端舞台重绘/视口/上下文恢复的健壮性修复 + 引导流程诊断埋点」版本 —— 主包只改了 StageCore、SDK 工作模式读取、引导步骤号读取与诊断模块拆分；真正的功能改动藏在两个被主包哈希变化掩盖的懒加载 chunk `1742` / `3586` 里，文案与用户流程保持不变。**

判据（先给结论，后文给证据）：

- **其余五个包哈希一字未变**，`main-vendors` / `base` / `crc_libs` / CSS 都未变 → 无依赖升级、无样式改动。
- **主包中文字面量差集为 0**（5,805 / 3,614 两侧一致）；chunk `3586` 也是 0；chunk `1742` 只消失 1 条 `子菜单未找到`（旧版抛出的 Error message），无新增中文。
- **主包 164 个同 id 改动模块经 token 集合比对只剩重编号/局部变量重命名噪声**（`87020→54432`、`20226→93797` 等模块引用替换；`81197` 是版本号 + 两个 chunk 哈希）。真正的 6 个改动模块 = 上述表格 #1–#6。
- **主包哈希变化容易漏掉懒加载 chunk**：本版 JS 映射表里 `1742` 与 `3586` 同时改哈希，它们承载了引导步骤机、引导诊断工具与遮罩定位修复（#7–#10）。
- **字节守恒**：主包各模块正文增量之和 `+4530 (54432) + 194 (56767) + 60 (44662) + 2591 (93797) + 1575 (52693) - 3959 (20226) = +4,991 B`，与 `main` 文件大小差完全一致；`3586` 文件 `+5,462 B = +2,222 (24779) + 455 (69513) + 2,785 (77036)`。

---

## 二、改动明细

### 1）主包模块 `87020` → `54432`（+4,530 B）：StageCore 重绘看门狗 / viewport 同步 / WebGL 上下文

> 模块 id 由 `87020` 改为 `54432`（体积 1,692,372 → 1,696,902 B），其内部业务代码除以下三块外均为压缩器变量重命名噪声；164 个引用它的模块只同步了 `n(87020) → n(54432)`。同时引入 `AD = n(93797)`、`MD = n(52693)`。

#### 1.1 移动端新工作模式重绘看门狗 `_D`（StageCore 组件 `mD` 里 `useEffect(_D, [])`）

```js
// 54432 内
function _D() {
  if (!__IS_MOBILE__) return;
  const canvas = document.getElementById(Ae._W);        // "STAGE_CANVAS"
  if (!canvas) return;
  let active = false, nativeVisible, loadEndedAt = 0, retry = 0;
  let modeAtLoadEnd = false, contextLost = false, rafId = 0, timerId;
  const triggers = new Set();
  // d(): 清 rAF / timeout / retry / triggers
  // g(name): active && workStore.newWorkMode 时 triggers.add(name)，并合并调度一次 rAF p
  // h(e): BCM_LOAD 回调：非 END 清空 pending；END 且非 ERROR → active=true、记录时间与 newWorkMode、g("load_end")
  // M(e): TOOLS_PAGE_VISIBLE → e.visible && g("tools_visible")
  // _(e, n): SDK appLifecycle → "visible" 记录 nativeVisible 并 g("app_visible")；"resume" → g("app_resume")
  // m(e): canvas webglcontextlost/restored → contextLost 标记；restored 时 g("context_restored")
  // I(): visibilitychange → !document.hidden && g("document_visible")
  // v(): NEW_WORK_MODE_CHANGE → workStore.newWorkMode ? g("mode_change") : d()
  // ResizeObserver(canvas) → g("resize")
  // me.$.on("appLifecycle", _); f.l.on(A.t.BCM_LOAD, h); f.l.on(A.t.NEW_WORK_MODE_CHANGE, v); f.l.on(A.t.TOOLS_PAGE_VISIBLE, M)
}
```

rAF 回调 `p()` 的判定顺序与动作：

| 判定 | `reason` | 处理 |
| --- | --- | --- |
| `document.hidden` | `hidden` | `skipped`（不重试，直接 `d()`） |
| `contextLost` 标记 或 `gl.isContextLost()` | `context_lost` | `skipped` |
| `!canvas.isConnected` 或 `clientWidth/clientHeight` 为 0 | `empty_layout` | `retry`（`retry < 2`，延时 `100ms × retry` 后再 rAF） |
| 有 WebGL 但 `drawingBufferWidth/Height` 为 0 | `empty_buffer` | `retry`（同上） |
| 通过 | — | 可选采集 `52693.k(core)` 前后快照 → `Cr.V.render()` → 记成功日志 |

- 异常日志：`AD.k5(reason + (retryable ? "_retry" : "_skipped"))` 为真时才 `AD.Ld("stage_course_redraw", {...}, "WARN")`。字段包括 `trigger`（触发的监听名集合 join）、`sdk_preload_mode`（`me.$.deviceInfo?.preloadMode`）、`native_visible`、`mode_at_load_end`、`since_load_end_ms`、`retry_count`、`ticker_started`、`status: "retry"|"skipped"`、`reason`、`canvas_client_size`、`drawing_buffer_size`。
- 成功日志：只有 `u > 0` 的 `redraw_retry` 或本次任一 `redraw_<trigger>` 首次通过 `k5` 时（`v = true`）才采集 `MD.k(core)`；若渲染前快照含 `render_issue`（`T`）且 ticker 未启动（`!A.started`），渲染后再采一次 `D`，带上 `after_target`，若 `D` 含 `gl_viewport`/`render_issue` 再带 `after_gl_viewport` / `after_render_issue`。`status` 为 `ticker_active`（ticker 已启动）或 `render_requested`，有 `render_issue` 用 `WARN`，否则 `INFO`。
- 卸载函数会置 `active=false`、清 rAF/timeout/retry/triggers、断开 ResizeObserver、移除三个 DOM 监听与三个事件总线/SDK 监听。

> 旧版 `87020` 完全没有这段逻辑（`stage_course_redraw` / `redraw_retry` / `NEW_WORK_MODE_CHANGE` 触发块在旧包 0 次命中）。

#### 1.2 `stage_init` 的 viewport 同步（`stage_viewport_sync`）

旧版 `stage_init` 返回的初始化函数只在 `renderTexture.bind(null)` 后拿 `viewportFrame` 直接 `gl.viewport(x,y,w,h)`：

```js
// 1.8.59
t.bind = function (r, i, a) {
  if (n(r, i, a), !r) {
    var o = t.viewportFrame;
    e.gl.viewport(o.x, o.y, o.width, o.height);
  }
};
```

新版（`54432` 内）：

```js
t.bind = function (r, i, a) {
  if (n(r, i, a), !r) {
    const gl = e.gl, screen = e.screen, vf = t.viewportFrame, df = t.destinationFrame;
    if (df.x === 0 && df.y === 0 && df.width === screen.width && df.height === screen.height) {
      const dw = gl.drawingBufferWidth, dh = gl.drawingBufferHeight;
      if (!dw || !dh) {                                 // 空 buffer：跳过
        if (AD.k5("empty_buffer")) {
          AD.Ld("stage_viewport_sync", { reason: "empty_buffer", status: "skipped",
            canvas_size: [e.view.width, e.view.height].join(","),
            drawing_buffer_size: [dw, dh].join(","), context_lost: gl.isContextLost() }, "WARN");
        }
        return;
      }
      if (vf.x !== 0 || vf.y !== 0 || vf.width !== dw || vf.height !== dh) {
        if (AD.k5("viewport_mismatch")) {
          AD.Ld("stage_viewport_sync", { reason: "viewport_mismatch", status: "sync_requested",
            pixi_viewport: [vf.x, vf.y, vf.width, vf.height].join(","),
            requested_viewport: [0, 0, dw, dh].join(","),
            canvas_size: [e.view.width, e.view.height].join(","),
            renderer_size: [screen.width, screen.height].join(","),
            renderer_resolution: e.resolution }, "WARN");
        }
        vf.x = 0; vf.y = 0; vf.width = dw; vf.height = dh;
        e.framebuffer.viewport.copyFrom(vf);           // 同步 Pixi 侧记录
      }
    }
    gl.viewport(vf.x, vf.y, vf.width, vf.height);
  }
};
```

- 只有在 `destinationFrame` 等于**全屏** `screen` rect 时才做同步；离屏/局部目标保持旧行为。
- `empty_buffer` 分支会 `return`，连后面的 `gl.viewport` 也不调用（buffer 为空无意义）。
- 两个 `k5` key（`empty_buffer` / `viewport_mismatch`）全页各只放行一次。

#### 1.3 WebGL 上下文恢复与事件日志去重

```js
function Jw() { return Cr.V.core.app.get_app().renderer; }

function qw() {                                        // webglcontextrestored（capture=true）
  const r = Jw();
  if (r.view === this && "gl" in r) {
    const ctx = r.context, gl = r.gl;
    if (ctx.webGLVersion === 1) {
      ctx.extensions.vertexArrayObject =
        gl.getExtension("OES_vertex_array_object") ||
        gl.getExtension("MOZ_OES_vertex_array_object") ||
        gl.getExtension("WEBKIT_OES_vertex_array_object");
    }
  }
}

const seenContextEvent = new WeakMap();                // 每个 canvas 上一次记录的事件类型
function eO(e) {
  if (seenContextEvent.get(this) !== e.type) {
    seenContextEvent.set(this, e.type);
    AD.Ld("stage_webgl_context", { context_event: e.type },
      e.type === "webglcontextlost" ? "ERROR" : "INFO");
  }
}
function tO() { AD.Pn(Cr.V.core); }                    // visibilitychange → 恢复可见时诊断

// 注册
e.addEventListener("webglcontextrestored", qw, true);
e.addEventListener("webglcontextlost", eO);
e.addEventListener("webglcontextrestored", eO);
document.addEventListener("visibilitychange", tO);
```

旧版 `Kw` 每次事件都直接 `Ld("stage_webgl_context", ...)`，`webglcontextrestored` 也没有补 VAO 扩展的处理；新版把「恢复时修 WebGL1 扩展」和「上下文事件日志去重」拆开。

### 2）主包 `20226` 拆分：新增 `52693`（render 诊断）与 `93797`（舞台日志 + `k5`）

- 旧 `20226`（3,959 B）导出 `{Ld, Pn, _Z, ab}`，内部同时包含：
  1. render 诊断快照函数（读 `app.get_app().renderer/stage`，比较 canvas/rect/renderer 尺寸、`drawingBuffer`、`gl.VIEWPORT`、`SCISSOR_BOX`，产出 `render_issue` 字符串，如 `drawing_buffer_size` / `pixi_gl_mismatch` / `viewport_bounds` / `scissor_clip`，以及 `render_target: canvas|context_lost|offscreen|screen|unavailable`）；
  2. 舞台加载日志/上报逻辑（`stage_load`、`stage_render_anomaly`、`stage_style_missing` / `stage_image_load_fail` / 纹理失败计数、40s 超时、可见性恢复 `Pn`）。
- 1.8.60 拆成：

| 新模块 | 体积 | 导出 | 内容 |
| --- | --- | --- | --- |
| `52693` | 1,575 B | `{k}` | 只有 render 诊断快照函数（旧 `20226` 里的内联 IIFE），从 `closure.compact` 独立出来，供 `93797` 与 `54432` 复用 |
| `93797` | 2,591 B | `{Ld, Pn, _Z, ab, k5}` | 旧 `20226` 的其余函数保持不变（`_Z` 建资源缺失计数、`ab` 建加载跟踪器、`Ld` 发 `xB` 日志、`Pn` 可见性恢复检查）；**新增 `k5`** |

```js
// 93797 新增
var o = 0, s = 0, c = 5, u = new Set;
function l(e) {                       // 导出为 k5
  return !(u.has(e) || !(0, i.Kh)()) && (u.add(e), !0);
}
```

`i` 是模块 `21055`，`Kh()` = `env !== "dev"`。因此 `k5(key)` 的语义是：**非 dev 环境下，同一 key 每次页面加载只第一次返回 `true`；dev 环境永远返回 `false`**（等于关闭这批新日志与附带诊断）。

### 3）主包 `56767`（+194 B）：SDK `getNewWorkMode` 的 iOS 兜底与类型收紧

```js
// 1.8.59
{ key: "getNewWorkMode", value: function () { ... 
  if (r = e.sent, console.info("sdk getNewWorkMode res", r), !r || !(0, z.ok)(r)) break;
  return e.abrupt("return", r.body);
  ...
}}

// 1.8.60
{ key: "getNewWorkMode", value: function () { ...
  if (r = e.sent, console.info("sdk getNewWorkMode res", r), !r || !(0, z.ok)(r)) break;
  a = r.body;
  s = (i = a?.newWorkMode) ?? ((0, Z.s)() ? a?.netWorkMode : void 0);   // Z = n(7282)
  if (typeof s !== "boolean") break;
  return e.abrupt("return", { newWorkMode: s });
  ...
}}
```

- `Z.s()`（`7282` 导出 `s → L`）= `/iPod|iPad|iPhone/i.test(UA) || (Macintosh && maxTouchPoints > 1)`，即 iOS / iPadOS；iOS 原生返回字段名是 `netWorkMode`，所以只在 iOS 上做这个兜底。
- 返回值从「原样 `r.body`」变成「仅布尔时 `{newWorkMode}`，否则 `undefined`」。唯一消费点 `getWorkInfo` 依旧是 `e && void 0 !== e.newWorkMode && workStore.setNewWorkMode(e.newWorkMode)`；因此正常值行为不变，非法/旧格式 body 现在会被丢弃而不是写入 store。

### 4）主包 `44662`（+60 B）：`uB`（引导步骤号）空安全

```js
// 1.8.59
if ("tool_guide" === i.type) {
  a = i.lastStepIndex || 0;
  var s = i.steps[a];
  "dialogue_info" !== s.type && "strict_guide" !== s.type || (o = s.lastStepIndex || 0);
}

// 1.8.60：改为 s?.type
"dialogue_info" !== (null === s || void 0 === s ? void 0 : s.type) &&
"strict_guide" !== (null === s || void 0 === s ? void 0 : s.type) || (o = s.lastStepIndex || 0);
```

`uB()` 的输出（`"sectorIndex-stepIndex-subStepIndex"`，1 起）被 `guide_diagnostic.guide_step`、`open_class_start` / `open_class_leave` 埋点、以及 `24779` 的定位失败去重键使用；旧版在 `steps[a]` 不存在时会直接抛 `TypeError`，新版安全降级为子序号 0。

### 5）主包 `81197`：版本号与 runtime chunk 映射

- 版本模块 `75801`：`e.exports={i:"1.8.59"}` → `{i:"1.8.60"}`。
- `__webpack_require__.u`（JS）114 项：`1742` `ce57d8e8 → be7eb004`、`3586` `53fb6d8d → 1ef10e19`，其余不变。
- `__webpack_require__.miniCssF` / `miniCss`（CSS）46 项：逐项不变。
- 名称别名表仍为 `1359:"entry_hardware"`、`4142:"stage_animation"`、`6125:"quill"`（`1742` / `3586` 是纯数字名，无别名）。

### 6）懒加载 chunk `1742`：引导步骤机 `23053`（146,159 → 148,235 B）

该 chunk 6 个模块只有 `23053` 变动（导出 `initConfigGuide` / `initGuide`），其余 5 个正文不变。chunk 文件 `149,521 → 151,487 B`（+1,966 B；解码 `\uXXXX` 后模块正文 +2,076 B，差值来自转义数量减少）。

#### 6.1 错误弹窗入口 `Yb` 扩成三参（由 `69513` 实现，这里统一传参）

所有 `(0, F.Yb)("文案")` 改为 `(0, F.Yb)("文案", "operation", "reason")`，共 16 处：

| operation | reason | 触发条件 / 文案 |
| --- | --- | --- |
| `switch_actor` | `actor_missing` | 找不到指定角色（2 处，仍 `throw` 原有 `找不到指定角色` Error） |
| `connect_block` | `block_missing` | 找不到目标积木 |
| `disconnect_block` | `block_missing` | 找不到目标积木 |
| `block_context_menu` | `block_missing` / `target_missing` | 找不到目标积木 / 找不到对象 |
| `create_block` | `toolbox_missing` / `block_missing` | 找不到指定积木盒 / 找不到指定积木 |
| `open_keypad` | `keypad_missing` | 小键盘调起失败 |
| `open_field_editor` | `field_missing` | `errorText || 找不到指定输入框` |
| `highlight_block_field` | `block_missing` / `field_missing` | 找不到指定积木 / 找不到指定输入框 |
| `open_dropdown` | `option_missing` | 找不到指定选项值（2 处，见 6.3） |
| `open_submenu` | `option_missing` | 找不到指定选项值（1 处，见 6.3） |
| `start_block_step` | `block_readonly` | 角色积木组已禁止调整结构 |
| `start_guide_step` | `step_missing` | 未找到当前步骤 |

`Yb` 内部在弹出「指引报错」弹窗前会先 `SO({operation, reason, guideStep})` 记录 `guide_diagnostic`（见 8、10 节）。

#### 6.2 12 处 catch 分支新增失败上报

```js
// 例：dropdownShowListener catch
catch (t) {
  null === o || void 0 === o || o("listener_error");
  (0, w.SO)({ operation: "open_dropdown", reason: "listener_failed", error: t });
  console.error("dropdownShowListener error:", JSON.stringify(t));
}
```

| operation | reason | 原 catch 位置（旧版只有 `console.error`） |
| --- | --- | --- |
| `connect_block` | `advance_failed` | `blockConnectListener error` |
| `update_block_args` | `advance_failed` | `blockFiledChangeListener error` |
| `open_dropdown` | `listener_failed` | `dropdownShowListener error` |
| `open_field_editor` | `listener_failed` | `fieldEditorShowListener error` |
| `open_keyboard` | `listener_failed` | `keyboardShowListener error` |
| `update_block_args` | `success_prompt_failed` | `showKidsSuccessTips error` / `showSuccessTips error`（2 处） |
| `highlight_block_field` | `highlight_failed` | `toUpdateParamsStep error` |
| `open_dropdown` | `highlight_failed` | `toDropDownStep error` |
| `open_submenu` | `highlight_failed` | `toDropDownSubMenuStep error` |
| `update_block_args` | `start_failed` | `start error`（`try { ... } catch` 其余逻辑不变） |
| `guide_sector_switch` | `runner_stop_failed` | 切换阶段前停止运行器失败 |

#### 6.3 下拉框步骤埋点与「缺选项不再抛错」

- `dropdownShowListener` 在 `n.open` 为真时先 `o = (0, w.rA)(e.updateBlockArgsData)`，再按原分支走 `toDropDownStep(o)`（分组/子菜单分支仍走 `toDropDownSubMenuStep()`）；`catch` 里调用 `o("listener_error")`。
- `toDropDownStep` 在以下位置回调 `n(...)`：
  - `n && window.setTimeout(() => n("positioned", c), 100)`；
  - `onError` → `n("position_failed", c)`，随后 `toUpdateParamsStep()` + 原有 warning toast；
  - `catch` → `"Promise cancelled"` 时 `n("cancelled")`，否则 `n("position_error")` 并 `SO(open_dropdown / highlight_failed)`；
  - `openDropdown` 本身缺菜单/选项索引/选项元素时在 `toDropDownStep` / `toDropDownSubMenuStep` 中回调 `n("menu_missing")` / `n("option_missing", index)`（仅主下拉步骤）。
- **3 处缺选项处理变成优雅收尾**：

```js
// 1.8.59（主下拉 2 处 + 子菜单 1 处，均为）
throw (0, J.Yb)("找不到指定选项值"), new Error("找不到指定选项值");   // 子菜单处是 new Error("子菜单未找到")

// 1.8.60
return (0, F.Yb)("找不到指定选项值", "open_dropdown", "option_missing"),
       (0, B.L9)(), t.abrupt("return");            // 子菜单处 operation 为 open_submenu
```

  旧版先弹「指引报错」再抛 Error，最终被外层 `catch` 捕获打印 `toDropDownStep error` / `toDropDownSubMenuStep error`；新版调用 `Yb` 上报并弹同一个错框，然后执行 `(0, B.L9)()` 清遮罩、结束当前步骤（不再产生未捕获/Promise reject）。`子菜单未找到` 因此从 bundle 中消失（`zh_diff` 唯一消失项）。

### 7）懒加载 chunk `3586`：新增 `77036`，改造 `24779` / `69513`

chunk 文件 `31,689 → 37,151 B`（+5,462 B），模块 12 → 13；其余模块（`27482` 音频引导、`51512` 样式表、`4030` 等）只有压缩器局部变量重命名或导出映射重排，token 集合零变化。

#### 7.1 新模块 `77036`（2,785 B）：引导诊断工具

```js
n.d(e, { GB: () => l, Mc: () => p, SO: () => f, Ye: () => h, rA: () => g });
```

| 导出 | 内部名 | 作用 |
| --- | --- | --- |
| `GB` | `l()` | `__IS_MOBILE__ && (0, c.Kh)()`（`21055.Kh`：`env !== "dev"`）—— 所有引导诊断的总开关 |
| `Ye` | `h(el)` | 元素测量：`{ rect: [x,y,w,h].map(Math.round), display, visibility, opacity }`（`getComputedStyle`） |
| `Mc` | `p()` | 页面状态快照：`{ visibility: document.visibilityState, viewport: [innerWidth, innerHeight], scroll: [scrollX, scrollY], editor: measure(#MAIN_WRAPPER), stage: measure(#STAGE_CANVAS_WRAPPER canvas ?? wrapper) }` |
| `SO` | `f({diagnosticType="error", operation, reason, error, guideStep, readPageState})` | 失败上报：`reason === "Promise cancelled"` 直接跳过；其余组装 `{diagnostic_type, level:"ERROR", outcome:"failed", operation, reason, guide_step, error_name: error?.name, readPageState}` 后交给内部 `v()` |
| `rA` | `g({blockType, fieldName})` | 仅 `GB()` 为真且 `blockType==="sprite_on_tap" && fieldName==="type"` 时返回一个回调 `y(status, optionIndex)`，包住一次「打开下拉框」的完整生命周期 |

内部 `v(fields)`：尝试 `JSON.stringify(readPageState())`（单独 try/catch），然后 `(0, c.xB)({ ...fields, log_type: "guide_diagnostic", guide_step: guide_step ?? (0, r.uB)(), page_state })`——即走 `21055.xB` 的阿里云 SLS 日志通道，`r` 是 `44662` 的 `uB`。

`rA` 返回的回调状态机：
- 立即 `m("opened")`，记录 `requestAnimationFrame` 的 `first_frame_ms`，设 3,000ms 超时 → `y("timeout")`；
- 终态映射：`opened` / `positioned` / `cancelled` / `timeout` 保持原名并 `level: INFO`（`cancelled` 也算正常结束？代码 `r = t==="opened"||t==="positioned"||t==="cancelled"`，`status = r || t==="timeout" ? t : "failed"`，`level = r ? "INFO" : "WARN"`，所以 `cancelled` 是 INFO，`timeout` 是 WARN）；
- `outcome: s`，失败时 `reason: t`，字段：`diagnostic_type:"dropdown"`、`operation:"open_dropdown"`、`operation_id`、`option_index`、`block_type`、`field_name`、`elapsed_ms`、`first_frame_ms`、`guide_step`、`page_state`；
- 下拉专用 `readPageState`：`{ ...Mc(), menu: measure(#BlockDropdown), option_count: #BlockDropdown li 数量, option: measure(li?.[idx] ?? null), overlay: measure(.guide-modal-overlay-container), overlay_path: measure(它下面的 path), hint: measure(#guideTextInfo) }`。

#### 7.2 `24779`（7,389 → 9,611 B）：ModalOverlay 定位守卫

导出仍是单例类 `u`（`get_instance()`），新增 `positionCheckTimer` / `reportedPositionFailures = new Set` 与两个原型方法：

```js
isPositionActive(t) {
  return this.options === t
    && "none" !== this.modalContainer.style.display
    && y.Z.visible && !workStore.guidanceFinished && !document.hidden;
}
checkPositionTarget(t) {
  if ((0, u.GB)() && void 0 === this.positionCheckTimer && this.isPositionActive(t)) {
    const step = (0, c.uB)();
    this.positionCheckTimer = setTimeout(() => {
      this.positionCheckTimer = void 0;
      if (!this.isPositionActive(t) || step !== (0, c.uB)()) return;
      try {
        if (!t.element.isConnected) return this.reportPositionFailure(t, "target_detached");
        const r = t.element.getBoundingClientRect();
        if (0 === r.width || 0 === r.height) this.reportPositionFailure(t, "target_rect_zero");
      } catch (s) { this.reportPositionFailure(t, "position_exception", s); }
    }, 500);
  }
}
reportPositionFailure(t, reason, error) {
  if (!(0, u.GB)() || "Promise cancelled" === error || !this.isPositionActive(t)) return;
  const step = (0, c.uB)(), key = `${step}:${reason}`;
  if (this.reportedPositionFailures.has(key)) return;
  this.reportedPositionFailures.add(key);
  (0, u.SO)({
    diagnosticType: "overlay", operation: "overlay_reposition", reason, error, guideStep: step,
    readPageState: () => ({ ...(0, u.Mc)(),
      target_connected: t.element.isConnected,
      target: (0, u.Ye)(t.element),
      overlay: (0, u.Ye)(this.svg),
      overlay_path: (0, u.Ye)(this.path) }),
  });
}
```

- `calculateElementBound`：原来直接 `d=i.getBoundingClientRect()` 后判断宽高；新版在 `i.isConnected && width && height` 不满足时先调 `e.checkPositionTarget(e.options)`（仍返回原计算结果，宽高为 0 时返回 `undefined` 走原 `onError`）。
- `repositionModal`：旧逻辑整体改名为 `positionModal(n)`，外层 `repositionModal(n)` 包一层 `try { await positionModal(n) } catch(err) { reportPositionFailure(n,"position_exception",err); throw err }`（上报后仍然 rethrow，保持原调用方收到 reject）。
- `positionModal` 内 `borderAnimation()` 加 `.catch(t => reportPositionFailure(n,"border_animation_exception",t))`；`onResize` 里 `updateModalPosition()` + `borderAnimation()` 整体 try/catch（动画 Promise 拒绝报 `border_animation_exception`，同步异常报 `position_exception`）。
- `hideModal` 开头 `window.clearTimeout(e.positionCheckTimer); e.positionCheckTimer = void 0`；`dispose` 里 `reportedPositionFailures.clear()`。

#### 7.3 `69513`（11,415 → 11,870 B）：引导重置 / 重做 / 错误弹窗上报

新增 `c = n(77036)` 后把所有 `c.SO(...)` 挂到四处：

```js
// 1) course 邀请链接获取失败：旧版无 try/catch，直接 reject；新版记录后仍 rethrow
catch (t0) { (0, c.SO)({ operation: "guide_reset", reason: "course_url_failed", error: t0, guideStep: d }); throw t0; }

// 2) 下载/加载 BCM 失败：旧版只有 console.error + 收尾；新版先记录
catch (t1) { (0, c.SO)({ operation: "guide_reset", reason: "reset_failed", error: t1, guideStep: d }); console.error(t1); 原收尾(); }

// 3) 指引报错弹窗入口 Yb：签名从 (message) 改为 (message, operation, reason)，弹框前先记
(0, c.SO)({ operation: n, reason: r, guideStep: d });   // 随后照旧 openModal("指引报错：...") 等

// 4) 原生端「重做」按钮：旧版 remakeWork() 没有 catch（可能 unhandled rejection）
h.$.remakeWork().catch((t) => {
  (0, c.SO)({ operation: "guide_reset", reason: "native_dispatch_failed", error: t, guideStep: d });
  console.error(t);
});
```

弹窗文案、按钮（跳过指引 / 重做）、`step_by_step_guide_error/skip/restart` 埋点与 CMS/课程链接逻辑均未改。

---

## 三、Chunk 映射与文件变化速查

| Chunk | 1.8.59 | 1.8.60 | 说明 |
| --- | --- | --- | --- |
| `1742` | `1742.ce57d8e8.chunk.js`（149,521 B） | `1742.be7eb004.chunk.js`（151,487 B） | 6 个模块只有 `23053`（引导步骤机）变化，+2,076 B（解码后） |
| `3586` | `3586.53fb6d8d.chunk.js`（31,689 B） | `3586.1ef10e19.chunk.js`（37,151 B） | 12→13 模块：新增 `77036`（2,785 B）；`24779` +2,222 B；`69513` +455 B；其余不变 |
| CSS 表 | 46 项 | 46 项 | 逐项相同，无 CSS 变动 |

> 两个 chunk 都是纯数字名，没有名称别名（`__webpack_require__.u` 名称表只有 `1359` / `4142` / `6125`）。CDN 地址仍是 `https://creation.bcmcdn.com/neko/web/release/static/js/<id>.<hash>.chunk.js`。

---

## 四、上报 / 接口与对本仓库

**接口汇总：本版没有新增或改动任何业务 HTTP 接口 / WebSocket；只新增了前端日志事件。**

| 日志 `log_type` | 触发 | 关键字段 | 上报通道 |
| --- | --- | --- | --- |
| `stage_course_redraw` | `54432._D`：移动端新工作模式加载后舞台重绘校验 | `trigger`、`reason`（`hidden`/`context_lost`/`empty_buffer`/`empty_layout`）、`status`（`retry`/`skipped`/`ticker_active`/`render_requested`）、`retry_count`、`ticker_started`、`sdk_preload_mode`、`native_visible`、`mode_at_load_end`、`since_load_end_ms`、`canvas_client_size`、`drawing_buffer_size`、`after_*`（成功路径） | `93797.Ld` → `21055.xB`（阿里云 SLS），外层 `k5` 去重 |
| `stage_viewport_sync` | `54432` 的 `stage_init` 渲染纹理绑定屏幕时 | `reason`（`empty_buffer`/`viewport_mismatch`）、`status`（`skipped`/`sync_requested`）、`canvas_size`、`drawing_buffer_size`、`context_lost`、`pixi_viewport`、`requested_viewport`、`renderer_size`、`renderer_resolution` | 同上，`k5` 去重 |
| `stage_webgl_context` | 舞台 canvas `webglcontextlost/restored` | `context_event` | `93797.Ld`；每 canvas 每种事件只记一次（`WeakMap`） |
| `guide_diagnostic` | 引导相关失败/慢操作（仅移动端非 dev） | `diagnostic_type`（`error`/`overlay`/`dropdown`）、`level`、`outcome`、`operation`、`reason`、`guide_step`、`error_name`、`page_state`（JSON 字符串）、以及 dropdown 的 `operation_id`/`option_index`/`elapsed_ms`/`first_frame_ms`/`block_type`/`field_name` | `77036.SO` → `21055.xB`；`GB()` 总闸门 |

- 原有日志 `stage_init`、`stage_load`、`stage_render_anomaly`、`stage_style_missing` / `stage_image_load_fail` 等保持原语义；区别是 `Ld/Pn/_Z/ab` 从 `20226` 搬到 `93797`，`render_issue` 采集改调 `52693.k`。
- `21055.xB` 的凭据获取仍走既有 `GET /public-api/aliyun-log/credentials?source=KN`；`guide_diagnostic` 与舞台日志共用同一通道，不是新接口。

**对本仓库（版本穿越站 / Pages 代理 / 离线包）**：

- `web/verdata.js` 仅 `1.8.60.jsMain` 变为 `1200acc7`；`loader.js`、启动器无需改动，`./editor.html?ver=1.8.60&env=production` 可正常进入。
- `web/static/js/` 仍只有 6 个主产物字段的备份；`1742.*` / `3586.*` 是懒加载 chunk，**不在 `verdata.js` 里**，只能从 CDN 按需拉取。因此本地跑引导（chunk `1742` → 再拉 `3586`）时需能访问 `creation.bcmcdn.com`；断网时引导/舞台脚本会缺 chunk。
- 这些引导日志与视觉修复都在移动端逻辑分支里（`__IS_MOBILE__`）或按 `env` 控制，PC 端版本穿越的页面行为不变。
- 归档页 `1.8.60.html` 引用 `main.1200acc7.js`，与 `1.8.59.html` 只差这一行（同为 9,129 B）；`1.8.60` 目前是提前归档版本，待 API 追上后由工作流清掉 `.github/ahead_versions.txt` 记号并推进 `last_version.txt`。
- `download.js` / `extract.js` 不需要改（本版未新增主产物字段，未出现新的 404 资源）。

---

## 附录：比对方法与本次验证命令

本版的关键教训是：**主包哈希变化时，必须先 diff 运行时 chunk 表，再去下变化的懒加载 chunk**——只比对主包会误判成「只加了诊断代码」。

```bash
# 0. 六个产物字段的哈希变化（仅 jsMain）
node -e "
const fs=require('fs');global.window={};eval(fs.readFileSync('web/verdata.js','utf8'));
const d=window.verData,a=d['1.8.59'],b=d['1.8.60'];
for(const k of new Set([...Object.keys(a),...Object.keys(b)])) if(a[k]!==b[k]) console.log(k,a[k],'→',b[k]);
"

# 1. 主包中文字面量差集（本版：5805/3614 两侧一致，新增 0 / 消失 0）
python docs/tools/zh_diff.py web/static/js/main.ad2480d8.js web/static/js/main.1200acc7.js

# 2. 主包切模块 + 配对（本版：502→503；改动实体 54432/56767/44662/93797/52693，20226 删除）
python docs/tools/split_modules.py web/static/js/main.ad2480d8.js web/static/js/main.1200acc7.js

# 3. 重点模块 token 差集（属性名 + 字符串）
python docs/tools/token_diff.py web/static/js/main.ad2480d8.js web/static/js/main.1200acc7.js \
       87020:54432 56767:56767 44662:44662 20226:52693

# 4. 从 main.*.js 截取运行时 chunk 表并 diff
#    __webpack_require__.u=function...  → JS 哈希表（本版仅 1742、3586 变化）
#    __webpack_require__.miniCssF=...   → CSS 哈希表（无变化）
#    当前：JS 114 项 / CSS 46 项

# 5. 下载新旧 chunk 并做模块级比对
for f in 1742.ce57d8e8.chunk.js 1742.be7eb004.chunk.js 3586.53fb6d8d.chunk.js 3586.1ef10e19.chunk.js; do
  curl -s -o ".tmpdiff/$f" "https://creation.bcmcdn.com/neko/web/release/static/js/$f"
done
# 用宽松边界正则 [,{](\d{1,7}(?:e\d{1,3})?):function\( 按模块切分（chunk 参数名可能是 (t,e,n) 等）
python docs/tools/zh_diff.py .tmpdiff/1742.ce57d8e8.chunk.js .tmpdiff/1742.be7eb004.chunk.js   # 消失 1：子菜单未找到
python docs/tools/zh_diff.py .tmpdiff/3586.53fb6d8d.chunk.js .tmpdiff/3586.1ef10e19.chunk.js  # 0 变化
```

**方法沉淀（可复用）**：

- **chunk 表必须单独 diff**：本版 `main` 只改一个字段，但 `1742` / `3586` 两个 chunk 同时改哈希；先列出 `__webpack_require__.u` 的 `{id:hash}` 表差集，否则会漏掉引导步骤机（`23053`）和引导诊断工具（新模块 `77036`）。
- **chunk 内模块切分要用宽松正则**：`(t,e,n)` / `(e,t,n)` / `(e,t)` 参数组合都出现，`[,{](\d{1,7}(?:e\d{1,3})?):function\(` 才能把 12→13 个模块切全并发现 `77036`。
- **零字节差异模块先按 token 集合判噪声**：主包 164 个「改过」的同 id 模块，绝大多数是 `n(87020) → n(54432)` 引用替换导致局部函数改名；用属性名 + 字符串字面量集合差集，只剩 `81197` 的版本号与两个 chunk 哈希。
- **用字节守恒核验模块清单**：`main` 文件 +4,991 B 与 6 个模块体积差之和严密相等（`+4530+194+60+2591+1575-3959`）；`3586` 的 +5,462 B 与 `24779 +2222 + 69513 +455 + 77036 +2785` 相等；`1742` 的 +1,966 B 与 `23053` 原始字节差一致（解码 `\uXXXX` 后的 +2,076 B 只是转义数量变化，别当成漏模块）。
- **中文消失项要回到代码确认是不是「错误消息」**：`子菜单未找到` 只是旧版 `throw new Error(...)` 的 message，用户看到的弹窗文案是 `Yb` 的「找不到指定选项值」；两者结合确认「用户可见文案未变，变的是失败处理路径」。
- **`env="dev"` 闸门要替调用方确认**：`77036.GB()` 与 `93797.k5()` 都用 `21055.Kh()`（`env !== "dev"`）门控；文档里写「移动端非 dev 才上报」，不要把测试环境也误写成生产-only。

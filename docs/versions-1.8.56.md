# 探月 KittenN 1.8.56 版本更新总结

> 本文基于仓库内 `web/achieves/1.8.55.html` / `1.8.56.html` 与 `web/static/` 里的构建产物逐字节比对得出，不是官方 changelog。
> 上游 `offline-package-search` 接口只返回当前最新版本，**拿不到发布时间**，因此下文只与紧邻的上一个版本 1.8.55 比较。
> 结论里的标识符都是压缩包内可检索的真实名字（`key:"xxx"`、模块号、函数名），便于复核。
> 比对方法见文末附录，其中「模块 id 重排」是本版最容易误判成大规模改动的地方，先看第二节再去读 diff。

## 一、总览

| 项 | 1.8.55 | 1.8.56 | 变化 |
| --- | --- | --- | --- |
| jsMain | `ba301cef`（5,647,831 B） | `3d2445c6`（5,653,505 B） | **+5,674 B** |
| jsCrcLibs | `02658503`（1,298,087 B） | `a311c78d`（1,298,153 B） | +66 B（纯结构） |
| jsVendors | `c5476236` | 未变 | — |
| jsBase | `f5b59070` | 未变 | — |
| cssMain / cssBase | `3e7baefc` / `8046c7d3` | 未变 | — |

**一句话主题：这一版没有任何新功能、新文案、新样式，全部是「异步竞态」类 bug 修复 —— 摄像头（拍照识别 + 舞台摄像层）在快速连点/停止重跑/切换前后摄像头时不再出现幽灵流、状态错乱、画面位置错误；移动端「拖进垃圾桶删除积木」的判定改准，并且不再顺带撤销上一步操作。**

判据（先给结论，后文给证据）：

- **中文字面量 3228 条，新旧完全一致**（`\uXXXX` 解码后做集合比对，新增 0 条、消失 0 条）→ 没有新提示语。
- **CSS 哈希未变** → 没有新样式。
- 新增的真实字符串只有 `drag_block` 一个（Blockly 拖拽类的原型方法名），其余「新增字符串」全是版本号 `1.8.56` 与 26 个懒加载 chunk 的 contenthash。

---

## 二、资源与噪声：先把「模块 id 重排」摘出去

直接 diff 两个 `main.*.js` 会得到 208 个 hunk，其中**绝大部分不是改动**。原因是本版 webpack 的模块 id 整体重排了一遍：

| 旧 id | 新 id | 模块内容 |
| --- | --- | --- |
| `4876` | `60501` | 工具箱分类 / 积木标题枚举（`event_title`、`control_title`…） |
| `60501` | `13825` | 原 `60501` 顺延（被大量模块 import） |
| `16424` | `32764` | 编辑器核心大模块（1.7 MB，含 Blockly 与舞台摄像层） |

`crc_libs` 里的摄像层类本版编号是 `48914`（旧包并非这个号，模块在文件中的位置前移了约 1.7 万字符），它开头新增了对 `39428` / `22370` / `71655` 三个共享 helper 的引用（regenerator / extends），模块体本身与 1.8.55 的词法流一致。

因此 `n(4876)` → `n(60501)` 这类差异会出现几十处，**不是代码改动**；`main-vendors` / `base` 也没变，没有依赖升级。

同一原因导致 **150 个懒加载 chunk 里有 26 个 contenthash 变化**（`__webpack_require__.u` 的映射表：`316:"a36cb0ea"`、`338:"561b675d"`、`1031:"b389918a"` …）。这些 chunk 只是引用到了被重编号的模块，业务代码没有变化；`catui2` / `entry_hardware` / `stage_animation` / `quill` 四个命名 chunk 的短名与短哈希也照旧。

`crc_libs` 的 66 B 变化同样只是结构：**字符串集合逐条相同（3441 条）**，唯一差异是 `"use strict"` 出现次数 396 → 397（多了一个模块包装），以及一处共享模块 id 引用 `60501` → `13825`。摄像层类本版编号 `48914`，模块体与旧包词法流一致（差异只在开头的 helper import）。**运行时逻辑逐字未变。**

---

## 三、主要改动

### 1）摄像头 store：给每次操作编号，过期的回包直接丢弃（本轮主线）

`StageCameraStore`（新 id 仍是 `58187`，+1176 B，本版单模块最大改动）新增字段 `currentOperationId = 0`：

```js
// open() / turnOff() / turnOn() / restart() / switch() 内部
i = ++this.currentOperationId;      // 每次操作开头自增，拿到本次 op id
this._status = ug.OPENING;
await 某异步…
if (i !== this.currentOperationId) return;   // ← 每个 await 之后都加了这一句
```

语义是「后发操作作废先发操作」：只要期间又发起了一次 open/turnOff/switch，前一次流程在下一个 await 点自行退出，**不再有机会写 `_status`**。旧代码没有这层校验，两次重叠调用会互相覆盖状态，典型表现是「摄像头一直卡在 opening」「已关闭但状态还是 opened」。

配套的三处细节：

- `switch()`（前后摄像头切换）被新操作取代时返回**新增的枚举值 `CANCELED`**（`16824` 模块：`NOT_SUPPORTED=0 / ERROR=1 / SUCCESS=2 / CANCELED=3`），失败时把 `_status` 复位成 `OPENED`（旧代码失败后状态停在 `SWITCHING`）。
- `capture` 前的「不动作」状态列表从 `[SWITCHING]` 扩到 `[SWITCHING, NOT_READABLE]`——摄像头处于不可读状态时点拍照不再往下走 `captureByWebcam()`。
- 视频层 `teardown()` / 关闭分支里 `getVideoTracks()` 改成 `getTracks()`（2 处），**关摄像头时把音频轨也停掉**，不再留给浏览器一个只剩音频的活流。

### 2）video 层：可取消的 `setup()` + getUserMedia 串行化

`videoProvider.setup()`（同一模块内的 `x` 类）从「`getUserMedia().then(...)` 一把梭」改成**可撤销**：

```js
this.status = ug.OPENING;
let cleanup;                                  // 解绑 loadeddata 监听
const cancelOpening = () => { cleanup?.(); res(ug.CLOSED); };
const isCurrent = () => this.cancelOpening === cancelOpening;
this.cancelOpening = cancelOpening;           // 登记「本次开启」的取消句柄
new CancelableGetUserMedia(constraints, isCurrent, (stream) => {
  … 赋给 video …
  // enumerateDevices 之后、写 status/OPENED 之前再判一次 isCurrent()
});
// 失败路径：只有 isCurrent() 才 cleanup + teardown() + reject
```

`teardown()` 现在**第一件事就是调 `this.cancelOpening?.()`**，所以「打开到一半被关掉」时，在飞的 `getUserMedia` 回来后会自己把流停掉、把 Promise resolve 成 `CLOSED`，不会在关闭之后再冒出一个 `OPENED`。

新增模块 **`8589`（761 B，全新）** 就是那个封装：

```js
async function J(constraints, isCurrent, onSuccess){
  while (r && isCurrent()) await r;                 // 已有在飞的请求就先等它（带 5s 上限）
  if (!isCurrent()) return;
  const p = getUserMedia(constraints).then(stream => {
    isCurrent() ? onSuccess(stream)
                : stream.getTracks().forEach(t => t.stop());   // ★ 不是当前操作就把流停掉
  });
  r = Promise.race([p, timeout(5000)]).then(clear, clear);
  return p;
}
```

星星那行是这轮最关键的一行：**被丢弃的流必须主动 `stop()`**，否则那个 MediaStream 会一直占着摄像头设备，之后任何 `getUserMedia` 都拿不到画面——这正是「摄像头用着用着就再也打不开」的根因。

### 3）舞台摄像层（PIXI）：覆盖 `turn_on` / `turn_off` + 补 WebGL viewport

编辑器初始化画布的 `Kw()`（旧）改名 `nO()`（新），在 `Cr.V.init(...)` 前后多做了四件事：

```js
Vw.V.prototype.turn_on  = eO;   // ★ 覆盖舞台摄像层的 turn_on
Vw.V.prototype.turn_off = tO;   // ★ 覆盖 turn_off：先 cancelOpening() 再走原 teardown
Cr.V.init({ renderer:{…}, cancel_multi_touch:!0 });
// 修补 PIXI 的渲染纹理 bind：解绑回屏幕（bind(null)）时手动恢复 viewport
(function(){
  var rt = Cr.V.core.app.get_app().renderer.renderTexture;
  var bind = rt.bind.bind(rt);
  rt.bind = function(){ bind.apply(...); if(!目标) renderer.gl.viewport(vp.x, vp.y, vp.width, vp.height); };
})();
```

- 新的 `turn_on`（`eO`）走上面那套可取消封装，并新增 **`this.video.muted = !0`**（旧代码没设 muted）；`loadeddata` 回调里同样先判 `isCurrent()` 再 `start_render_camera()`。
- 新的 `turn_off`（`tO`）只有一句有意义的：`this.cancelOpening?.()` 后再调原 `teardown`。
- `renderTexture.bind` 的补丁解释了一个画面层的问题：PIXI 把渲染目标切回屏幕时不负责恢复 `gl.viewport`，之前若渲染到离屏纹理，摄像层就会按错误的视口贴图 —— 表现为画面错位/只画一角。补丁在 `bind(null)` 之后用 `viewportFrame` 重新设置视口。

### 4）拍照/识图流程：三处「陈旧回包」防护

以拍照主流程 `_e`（模块 `643`）为例，新旧差异一目了然：

```js
// 1.8.55
i = await store.open(t);
a = await store.close();
if (!runtimeStore.running || a || !store.isWebCamPending) { …恢复摄像头… }

// 1.8.56
o = (0, Y4)();                                   // 运行快照：记下当前 runtimeId
s = await store.open(t);
if (store.cognitiveTask?.photographId !== t.photographId) return s;   // ★ 已被新请求取代 → 不 close
c = await store.close();
if (o() || c || !store.isWebCamPending) { …恢复摄像头… }               // ★ 用快照判定，不再读 running
```

- `Y4()` 是 `82153` 模块导出的「运行快照」判定（闭包记下 `runtimeId`，调用时返回「运行已停止**或已重启**」）。它 1.8.55 就存在（8 处调用），本版把它用在拍照链路上（调用点 8 → 10）。旧代码只判 `!runtimeStore.running`，**用户「停止后立刻重新运行」时会误判成同一次运行**，于是把摄像头重新打开。
- `photographId` 比对是防并发：连拍两张时，第一张的回包回来发现任务已换，直接返回、不再执行 `close()`。
- 同一思路还落在两处：store 的 `open()`/`restart()` 的 `.then` 里改用 `cognitiveTask` 引用校验；`capture` 处理器在 `await getCameraEnable()` 之后加 `if (store.cognitiveTask !== c) return;`。
- 「拍照识别 文本」积木（`ai_text_photo`，模块 `89390`）同样新增 `n = (0,Y4)()` ＋ `await getCameraEnable()` 后 `if (n()) return;`。
- 摄像头重启失败不再抛错：`restartWhenStreamInactive`（模块 `79932`）里 `throw` 改为 `console.error` + 上报 `camera_restart { fail_reason:"inactive_stream_restart_failed" }` + 主动 `this.turnOff({resetAlpha:!1})`。

### 5）麦克风失败原因：新增 `recordReason`

`runtimeStore` 新增字段 `recordReason = ""`，由运行时事件写入：

```js
// 1.8.55
c.l.on(RECORD_ENABLE, e => { t.recordEnable = e.enable })
// 1.8.56
c.l.on(RECORD_ENABLE, e => { t.recordEnable = e.enable; t.recordReason = e.reason || "" })
```

两处 toast 从写死改成传真实原因：

| 位置 | 1.8.55 | 1.8.56 |
| --- | --- | --- |
| `GET_VOICE_VOLUME`（音量积木，模块 `55482`） | `mY("microphone","in_use")` | `mY("microphone", runtimeStore.recordReason)` |
| `voiceRecognition`（语音识别，模块 `96199`） | `mY("microphone","in_use")` | 同上 |

而 i18n 选择函数（模块 `42031` 的 `mY`）只是**等值化简**：

```js
// 旧：isLiveClassroom() ? (t === "in_use" ? "in_use" : "permission_denied") : "in_use"
// 新：isLiveClassroom() && t === "permission_denied" ? "permission_denied" : "in_use"
```

两种写法在 `t ∈ {"in_use","permission_denied"}` 下完全等价。**所以这组改动合起来的效果是：非直播课堂仍然是「麦克风被占用」，直播课堂里当原因是 `permission_denied` 时才会显示权限类提示 —— 文案本身没变，变的是「有没有把真实原因传进来」。**

### 6）编辑器：拖进垃圾桶删除积木

**(a) 删除区命中判定收口到模块 `92017`**

新增导出 `Yy(x, y)`：

```js
function Yy(e, t){                          // e = clientX, t = clientY
  var n = window.innerWidth;
  return (t <= 80*__PAD_ZOOM__ && e >= n - 140*__PAD_ZOOM__ - (__IS_MINIPROGRAM__ ? 40 : 0))
      || e >= n - (Yx() - 8);               // Yx() = 删除按钮尺寸：pad 80*zoom / kids 64*kidsZoom / 其它 64
}
```

旧版这段几何是内联在 Blockly 侧算的（`window.innerWidth`、`$t._h/__PAD_ZOOM__`、`$t.TD`、`__IS_MINIPROGRAM__ ? 40 : 0`、模块级常量 `tn = Yx() - 8`）。新版把常量搬进函数、导出成 `Yy`，`mousemove` 与 `drag_block`（见 (c)）共用同一份判定。

**(b) 松手时的删除判定（`xn`）**

```js
xn = function(e){                                   // 旧名 Sn
  setBlocksDeleteVisible(false); setBlockInDeleteComponent(false);
  unbind mousemove; var t = nn; nn = false;
  if (__IS_MOBILE__){
    if (Gt) { dom.remove_node(Gt); Gt = undefined }            // 清掉删除区上挂的 SVG 图标
    if (!Yy(e.mouse_position[0], e.mouse_position[1])) return false;   // ★ 以松手坐标为准
    if (isBlockUnDeletable(e.block)) return true;                       // 不可删 → 交上层提示
    e.block.dispose(false, true); return false;                         // 可删 → 真删
  }
  return t;
}
```

外层 `pn`（`end_block_drag`）接着做三件事，其中两件是行为修复：

```js
var t = xn(e);
if (t || e._is_outside){
  var tops = get_top_blocks(false), undo = get_undo_stack();
  if (e._group && undo[undo.length-1]?._group === e._group) e.cancel_move();   // ★ 有条件撤销
  …sync 撤销/重做按钮状态…
  if (tops.length === 1) { 恢复滚动条位置 }
}
if (t){                                     // 拖到删除区但积木不可删
  openToast(is PROCEDURE_BLOCK_TYPES.DEF ? "函数头积木不可删除" : "不要删除重要积木哦", "warning");
  highlightAllBlock(getUnDeletableBlocks(e.block));
}
```

两处修复：

1. **`cancel_move()` 从无条件调用变成「撤销栈顶那条记录属于本次拖拽」才调用**（比 `_group`）。旧代码无条件 `cancel_move()`，在「先正常移动过积木、再把一个不可删除积木拖进垃圾桶」的场景下会把用户上一步的移动一起撤销掉 —— undo 栈被吃掉一格。
2. 移动端是否删除，由 Blockly 拖拽对象记录的**松手坐标 `e.mouse_position`** 决定，不再依赖 `mousemove` 里维护的布尔 `nn`（触屏场景下 `mousemove` 不保证触发，`nn` 可能是旧值）。旧版还有一个布尔 `an` 专用于「悬停删除区且不可删」，新版把它整个去掉，改由 `xn()` 的返回值统一驱动提示。

**(c) Blockly 拖拽类新增 `drag_block` 覆盖**

```js
drag_block = function(e, t){
  var r = this._dragging_block;
  if (__IS_MOBILE__ && !workStore.guidanceFinished && r && r.is_connectable()
      && Yy(e.clientX, e.clientY) && isBlockUnDeletable(r)){
    r.set_connectable(false);
    try { return super.drag_block(e, t) } finally { r.set_connectable(true) }
  }
  return super.drag_block(e, t);
}
```

即：移动端新手引导未完成时，把不可删除积木拖到删除区，拖拽期间临时断开连接能力，拖完在 `finally` 里恢复。同一类还新增了 `dispose` 覆盖（先把 `connection_pre_block_options` 置空再调父类，该字段在包内只有这一处引用）。`start_block_drag` / `end_block_drag` 的方法体与 1.8.55 一致。

### 7）纯结构改动（无行为差异）

- 新增模块 **`64063`（1060 B）**：把原本内联在组件里的三个小工具抽出来 —— `Ni`（预览模式配置：`__IS_PC__ && previewUrl && stepConfigPreview` → `previewMode/previewCourseConfig`）、`He`（字符串/数字转数字）、`eH`（页面可见性：`document.visibilityState==="visible"` && `getToolsPageVisible()`）。旧代码里就是同名的 `SD`/`kD()` 内联函数，逻辑逐字相同。
- `crc_libs` 抽共享 helper（见第二节）。

---

## 四、用户可见影响

1. **摄像头「用着用着就打不开」类问题**：被丢弃的 `getUserMedia` 流现在会主动 `stop()`，快速连点拍照、拍照中途点停止/重新运行、频繁切换前后摄像头后，摄像头仍能正常打开。
2. **拍照识别不再误开摄像头**：拍照结束恢复摄像头画面的判定改用「运行快照」，停止后重新运行不会被当成同一次运行；连拍时前一张的回包不会把后一张的摄像头关掉。
3. **舞台摄像画面位置**：修补 PIXI `renderTexture.bind` 后的 `gl.viewport` 恢复，离屏渲染过之后再画摄像层不会再错位/只画一角；舞台摄像头元素被置为静音。
4. **移动端删除积木**：拖到右下角垃圾桶的不可删除积木（函数头、遍历次数等）松手后回到原位并提示/高亮，判定以「松手位置」为准；并且**不会再连带撤销你上一步的正常操作**。
5. **麦克风提示**：文案集合未变，只是「非直播课堂恒为占用、直播课堂按真实原因区分」这条规则从函数内部写死改为由运行时把原因传进来；实际显示与 1.8.55 一致。
6. 没有任何新界面、新文案、新样式（CSS 哈希未变、中文字面量 3228 条完全一致）。

---

## 五、结论

1.8.56 是一次典型的**「没有功能、只有时序」**的修复版本，主线是同一个模式被铺到摄像头链路的四个层次：**操作序号（store）→ 可取消句柄（video 层）→ 流不在需要时立刻 stop（getUserMedia 封装）→ 运行快照 + 任务 id 校验（业务层）**。第二条线是编辑器里「删除区命中判定」的重构：几何计算收口成 `Yy()`，松手判定改用指针坐标，`cancel_move()` 加上撤销栈分组保护。

风险提示（比对局限）：

- 舞台摄像层的 `turn_on`/`turn_off` 覆盖是在 `Kw()`→`nO()` 里对 `Vw.V.prototype` 做的 patch，**任何绕过 `nO()` 的初始化路径都拿不到这套修复**；后续版本若再改画布初始化，需要同步检查这个 patch 是否还在。
- `getUserMedia` 串行化的 5 秒上限意味着：如果前一次请求在 5 秒后仍未返回，后一次会**不再等待而直接发起**，此时两路请求可能同时在飞（只是被丢弃的一方会 stop）。这属于可接受的折中，但极端弱网下仍可能出现一次「相机被短暂抢占」。

---

## 附录：比对方法与本次沉淀的判据

**流程**仍按 `AGENTS.md`「比对两个版本的更新内容」四步走，本版遇到的新情况沉淀了三条：

1. **先摘掉「模块 id 重排」噪声，再读 diff**。直接对整个 bundle 做 token diff 会得到 208 个 hunk，其中约 8 成是 `n(4876)→n(60501)` 这种引用重编号。做法：按 `,\d+:function(e,t,n){` 切出模块表（本版 476 → 478 个模块），**先按正文完全相同配对**（443 对），剩下的按体积差排序，只有体积差明显（>20 B）或含新增/删除语义的才需要细读。
2. **token 流要过滤 1–2 字符的局部变量**。压缩器会整体重排短名（`ve`/`ke`/`Me`…），不过滤的话每个 hunk 都是 `return ve.rq → return Ne.rq`。只保留「字符串字面量 + 数字 + 长度 ≥3 的标识符」，208 个 hunk 立刻降到 60 个，再降到真正有语义的十几个。
3. **判断「有没有新文案」用解码后的中文字面量集合**，不要用整包字符串差集：整包差集会被 chunk contenthash、版本号、以及跨引号的假匹配污染（用双引号正则匹配 `'` 时，一个 `don't` 就能吃掉几 KB 代码，产生「新增了一整段代码字符串」的假象）。

**可复查的命令**：

```bash
# 1. 哪些哈希变了
diff web/achieves/1.8.55.html web/achieves/1.8.56.html

# 2. 中文字面量集合（0 条差异 = 没有新提示语）
python -c "import re;U=re.compile(r'\\\\u([0-9a-fA-F]{4})');\
f=lambda p:{m.group(1) for m in re.finditer(r'\"((?:[^\"\\\\]|\\\\.)*)\"',U.sub(lambda x:chr(int(x.group(1),16)),open(p,encoding='utf8',errors='replace').read())) if re.search(r'[\u4e00-\u9fff]',m.group(1))};\
a=f('web/static/js/main.ba301cef.js');b=f('web/static/js/main.3d2445c6.js');print(len(a),len(b),b-a,a-b)"

# 3. 定位改动（示例：拖拽删除判定）
rg -n "drag_block|isBlockUnDeletable|cancelOpening|currentOperationId" web/static/js/main.3d2445c6.js | head
```

**已知局限**：上游只给最新版本，没有发布时间；`web/static/js/` 只归档了 10 个 chunk，那 26 个 contenthash 变化的懒加载 chunk 没有本地副本，无法逐字节确认——它们的哈希变化可由上面的模块 id 重编号解释，但「chunk 内是否另有独立改动」在本仓库内无法证伪；`main-vendors` / `base` 未变，因此本轮不存在依赖升级。

# 探月 KittenN 1.8.59 版本更新总结

> 本文基于仓库内 `web/achieves/1.8.58.html` / `1.8.59.html`、`web/static/js/main.b1688a8e.js` / `main.ad2480d8.js`，以及按运行时映射表从同一 CDN 取回的懒加载 chunk（`505` / `8122` / `501` / `1682` / `2721` / `370` 的新旧版本）逐模块比对得出，不是官方 changelog。
> 上游 `offline-package-search` 接口只返回当前最新版本，**拿不到发布时间**，因此下文只与紧邻的上一个版本 1.8.58 比较。
> 结论里的标识符都是压缩包内可检索的真实名字（模块号、导出名、chunk 号、API 路径、类名前缀），便于复核。
> 本版主题：**把作品发布流程里的《社区友爱契约》签署弹窗，从独立 `catui2` chunk 的 CUI 实现重写为 antd Modal + React 18 `createRoot` 动态加载**；接口收进主包公共 API 模块，懒加载 chunk 随之大洗牌，**所有文案、按钮、用户流程保持不变**。

## 摘要（一屏版）

**这一版干了什么**：发布页点击发布且保存成功后，若用户 `userInfo.has_signed` 为假，会弹出《社区友爱契约》（两段式：先提示、再勾选签约）。旧实现放在单独加载的 `catui2` chunk（`501`）里，用自研 CUI Dialog 组件 + 传统 `ReactDOM.render` + chunk 内自带的环境主机表；新实现改成主包公共 API 模块的 `23092.MG`、antd `Modal`、`createRoot`，并把弹窗拆成新 chunk `2721` 按需加载。界面文字、图片资源、两步流程和成功/失败回调与旧版逐字一致。

| # | 改动 | 落在哪 | 要点 |
| --- | --- | --- | --- |
| 1 | **新增签约接口封装** | 主包模块 `23092`（+325 B） | 新导出 `MG`：`o.DM.post("/nemo/v3/user/level/signature", {})`；其余 10 个旧导出功能不变（仅压缩重命名） |
| 2 | **发布页改用新契约弹窗** | chunk `505`→`8122`，入口模块 `24901`→`32967`（+637 B） | 去掉对 chunk `501`/`1682` 的依赖；新增加载器 `_t` 在需要时 `Promise.all([n.e(6348), n.e(2721)])` 加载组件 `31178`，用 `createRoot` 挂到 body 并统一在 `afterClose` 卸载清理 |
| 3 | **新增契约组件 chunk** | 新 chunk `2721`（15,883 B JS + 4,044 B CSS） | `CodemaoAgreement`（模块 `31178`，~3.8 KB）+ 4 个 rc-dialog / rc-util 支撑模块；提示页 → 勾选签约页两段式；提交中锁定关闭与勾选框 |
| 4 | **发布页懒加载清单调整** | 主包模块 `87020`（-8 B） | `Promise.all([n.e(501),n.e(1659),n.e(6818),n.e(8421),n.e(505)])` → `[n.e(1659),n.e(6818),n.e(8421),n.e(8122)]`，绑定模块 `24901`→`32967` |
| 5 | **移除旧契约专用 chunk** | 删除 chunk `501`(catui2)、`1682` | `501`：36,027 B（旧 CUI 契约组件、环境主机表、图标字体）；`1682`：1,989 B JS（styleName 辅助）+ 11,863 B CSS（旧 CUI 契约样式） |
| 6 | **版本号与 chunk 映射表** | 主包模块 `81197`（-25 B） | 版本模块 `75801`：`e.exports={i:"1.8.58"}`→`"1.8.59"`；运行时 chunk 哈希表增删 5 项并去掉 `catui2` 名称别名 |
| 7 | **懒加载 chunk 重哈希** | chunk `370`：`0e0c2590`→`fa460c80` | 字节数不变（都是 1,444,635 B），仅模块 `51200`→`56164` 重编号（`80418` 里的 `register(n(...))` 同步改），**零逻辑变化** |

**数据**：jsMain `b1688a8e`(5,746,613 B) → `ad2480d8`(5,746,905 B)，**+292 B**；`jsVendors` `a720b582`、`jsCrcLibs` `156b7983`、`jsBase` `f5b59070`、`cssMain` `8917b361`、`cssBase` `8046c7d3` **全部未变**；归档页 `1.8.59.html` 与上一版等长（9,129 B），只有引用 `jsMain` 的那一行随哈希变化。主包模块 502 → 502，正文完全相同 499 对，改动 3 个（`23092` / `87020` / `81197`），无新增 / 无删除。中文字面量 5,805 条 / 唯一 3,614 条，**新增 0、消失 0**。懒加载 chunk 表：JS 115 → 114 项（删 `501`/`505`/`1682`，增 `8122`/`2721`），CSS 46 → 46 项（删 `505`/`1682`，增 `8122`/`2721`），`370` 仅 JS 哈希变化。

**用户会看到**：**文案和主流程无变化**。仍然是「保存成功 → 未签约时先弹提示『喵～发布作品前，需要先与魔术喵签订《社区友爱契约》哦！』→ 点『立即前往』进入《社区友好契约》勾选页 → 勾选并点『确定签订』」；成功提示 `header.confirm_success`、关闭提示 `header.confirm_failed` 与旧版一致。可感知的差异主要是实现层：弹窗换 antd 渲染（样式按原图/原色重写）、提交中禁止关闭窗口与改动勾选框、关闭动画结束后会真正卸载并移除弹窗 DOM、签约 chunk 改为点发布时才按需下载。

**风险 / 局限**：`onSignError` 回调调用方仍未接（失败只在控制台 `console.error`，无 toast），与旧版一致；新弹窗 chunk `2721` 是点击发布后才下载，若此时 CDN 取 chunk 失败，弹窗不会出现，发布流程止步（`kt` 会复位，可重试）；接口从 chunk 内自带的环境主机表改为公共 `DM` 实例（`commonServiceHost`），生产域名同为 `api.codemao.cn`，非生产环境需以全局环境配置为准。

---

## 一、总览

| 项 | 1.8.58 | 1.8.59 | 变化 |
| --- | --- | --- | --- |
| jsMain | `b1688a8e`（5,746,613 B） | `ad2480d8`（5,746,905 B） | **+292 B** |
| jsVendors | `a720b582` | `a720b582` | 未变 |
| jsCrcLibs | `156b7983` | `156b7983` | 未变 |
| jsBase | `f5b59070` | `f5b59070` | 未变 |
| cssMain | `8917b361` | `8917b361` | 未变 |
| cssBase | `8046c7d3` | `8046c7d3` | 未变 |
| 主包模块数 | 502 | 502 | 0（正文相同 499 对） |
| 懒加载 JS chunk | 115 项 | 114 项 | -1（删 3 增 2） |
| 懒加载 CSS chunk | 46 项 | 46 项 | 增删各 2 |
| 归档页 | `1.8.58.html`（9,129 B） | `1.8.59.html`（9,129 B） | 仅 `main.b1688a8e.js`→`main.ad2480d8.js` 一行 |

**一句话主题：1.8.59 是「契约签署弹窗重写 + 懒加载 chunk 重排」版本 —— 主包只新增一个签约 API 封装和运行时映射表调整，用户可见的契约文案、两步流程与接口语义保持不变。**

判据（先给结论，后文给证据）：

- **中文字面量**（`\uXXXX` 解码后统计）：两侧都是 5,805 条 / 唯一 3,614 条，差集为 0 → 没有新文案、新提示语、新报错。
- **其余五个包哈希一字未变**，`main-vendors` / `base` / CSS 都未变 → 无依赖升级、无通用样式改动。
- **主包 499/502 个模块正文完全相同**；剩余 3 个里 `81197` 是版本号 + runtime 映射表、`87020` 只改了一行懒加载调用、`23092` 只多了一个函数。
- **真正的功能载体在懒加载 chunk**：`505`→`8122` 的入口模块 `24901`→`32967` 重写签约弹窗挂载；新增 `2721` 放组件本体；旧 `501`（catui2）与 `1682` 被删除；`370` 只是模块编号平移。

---

## 二、改动明细

### 1）主包模块 `23092`（社区作品 API 封装）：新增导出 `MG`

模块 `23092` 在 1.8.58 导出 10 个社区相关接口（发布、作品详情、状态、fork、关注、成就、点赞、一键排错、我的发布列表等），本版变为 11 个：

```js
// 新增导出 MG -> 函数 c
n.d(t, { ..., MG: function () { return c }, ... });
function c() { return u.apply(this, arguments) }
function u() {
  return u = (0, a.Z)((0, i.Z)().mark((function e() {
    return (0, i.Z)().wrap((function (e) {
      for (;;) switch (e.prev = e.next) {
        case 0: return e.next = 2, o.DM.post("/nemo/v3/user/level/signature", {});
        case 2: case "end": return e.stop();
      }
    }), e);
  })));
}
```

- `o.DM` 是模块 `59400` 创建的公共 axios 实例：`baseURL = o.ZP.commonServiceHost`（生产环境即 `https://api.codemao.cn`）、`timeout: 60000`、`withCredentials: true`，并带请求拦截器补 `Language`、读取 URL `token` 填 `authorization`。和 `nemo/v2/...` 的关注/点赞/fork 等接口走同一个实例。
- 旧版该接口不在这里：它在 `catui2` chunk 的 `36034` 里用 `(0,A.Z)({ url: (0,_.i)().api.host + "/nemo/v3/user/level/signature", method: "post", withCredentials: true, data: {} })` 直接发；`_.i()` 来自 chunk `501` 自带的环境表（`18819`），调用方还在发请求前用 `(0,_t.N)(env)` 按 `development / test / staging / production` 切主机名。新版调用点不再传环境，统一走公共 `DM`。
- 同模块其余 9 个旧函数体逻辑完全没变；导出名/内部函数名有一轮压缩重命名（如 `D2` 从指向旧 `c` 变为指向新的 `l`，旧 `ov` 对应新 `p` 等），逐一对内容后确认只是重命名，无参数或 URL 改动。

### 2）主包模块 `87020`（发布页入口）：只改一行懒加载引用

发布页（含 `PublishButton` 等业务）由 `React.lazy` 加载，`87020` 里对应的 loader 从：

```js
Promise.all([n.e(501), n.e(1659), n.e(6818), n.e(8421), n.e(505)])
  .then(n.bind(n, 24901))
```

改为：

```js
Promise.all([n.e(1659), n.e(6818), n.e(8421), n.e(8122)])
  .then(n.bind(n, 32967))
```

少加载一个 `501`、把 `505` 换成 `8122`、绑定模块从 `24901` 换成 `32967`，正好解释了 `87020` 的 -8 B。旧版必须预载 chunk `501`（catui2），是因为旧 `505` 的模块 `24901` 直接引用了 `501` 里的 `82765`（契约弹窗加载器）和 `18819`（环境主机表）；新版 `8122` 不再引用它们。

### 3）主包模块 `81197`（版本号 + webpack runtime）：版本号与 chunk 表

- 版本模块 `75801`：`e.exports={i:"1.8.58"}` → `e.exports={i:"1.8.59"}`。
- 运行时函数 `__webpack_require__.u` / `__webpack_require__.miniCssF` / `miniCss` 映射表更新（详见第三节速查表），并去掉名称表里的 `501:"catui2"` 别名（新名称表只剩 `1359:"entry_hardware"`、`4142:"stage_animation"`、`6125:"quill"`）。
- 其他 chunk 的 JS/CSS 哈希不变，`81197` 净 -25 B。

### 4）Chunk `505` → `8122`（发布页入口模块 `24901` → `32967`，+637 B）

| 项 | 1.8.58 chunk `505` | 1.8.59 chunk `8122` |
| --- | --- | --- |
| JS | `505.1a88539d.chunk.js`（96,277 B） | `8122.8493d2b5.chunk.js`（96,699 B，+422 B） |
| CSS | `505.eccdf0bb.chunk.css`（92,747 B） | `8122.eccdf0bb.chunk.css`（92,747 B，**内容逐字节相同，连哈希都没变**） |
| 模块数 | 5：`24901`(93,638) `22481`(1,537) `92232`(597) `58987`(244) `64687`(194) | 4：`32967`(94,275) `22481`(1,524) `92232`(584) `58987`(235) |
| 入口模块 | `24901`（`PublishButton` 所在页面组件） | `32967`（同一页面，逻辑重建后 +637 B） |

- 移除的 `64687` 是旧 chunk 末尾的 regenerator-runtime 兜底模块（194 B），新版 chunk 顶部带 `"use strict"`，不再需要这段；`22481` / `92232` / `58987` 三个小模块的差异只有 `"use strict"` 与压缩噪声（token 差集各只剩 `S:use strict`），无逻辑变化。
- 入口模块 `32967` 新增契约弹窗加载器 `_t`（替换旧版从 `catui2` 引入的 `kt.B`）：

```js
// 8122 模块 32967 内
pt = t(33205), ft = t(21739), kt = !1;      // ft = ReactDOM 18（base 里的 21739）

function _t(e) { return mt.apply(this, arguments) }
function mt() {                              // 简化伪代码
  if (kt) return;                            // 模块级单例守卫，防止重复打开
  kt = true;
  try {
    const { default: r } = await Promise.all([t.e(6348), t.e(2721)]).then(t.bind(t, 31178));
    const s = document.createElement("div");
    document.body.appendChild(s);
    const c = ft.createRoot(s);
    c.render(<r {...e} afterClose={() => setTimeout(() => { c.unmount(); s.remove(); kt = false; }, 0)} />);
  } catch (err) {
    kt = false;
    console.error(err);
    e.onSignError && e.onSignError(err);
  }
}
```

  对比旧版：旧代码从 chunk `501` 取 `kt = t(82765)`，调用 `(0,kt.B)({ onSignSuccess, onClose, onSignError })`；`82765` 内部用 `React.lazy(() => Promise.all([n.e(501), n.e(1682)]).then(n.bind(n, 36034)))` + 传统 `ReactDOM.render` + `Suspense` 把组件挂进新建的 div。旧包装器虽然 `return` 了清理函数，但旧 `24901` 调用时没有接收返回值；新 `_t` 统一通过 `afterClose` 卸载 `createRoot` 并 `remove()` 容器。

- 发布点击（`PublishButton` 主按钮）逻辑对照：

```js
// 保存成功后的分支 —— 1.8.59
if (userInfo?.has_signed) { f(); /* 继续原发布流程 */ }
else {
  _t({
    signContract: et.MG,                    // ← 主包 23092 新导出
    onSignSuccess: () => {
      toast({ type: "success", content: "header.confirm_success" });
      f();
      userInfo && setUserInfo({ ...userInfo, has_signed: true });
    },
    onClose: () => toast({ type: "error", content: "header.confirm_failed" })
  });
  return;
}
```

```js
// 1.8.58 对应分支
if (userInfo?.has_signed) { f(); }
else {
  s = (0, D._F)();
  "development" === s ? (0, _t.N)("development")
    : s.startsWith("test") ? (0, _t.N)("test")
    : (0, _t.N)(s);                        // 切 catui2 的环境主机表
  (0, kt.B)({
    onSignSuccess: () => {
      toast({ type: "success", content: "header.confirm_success" });
      f();
      userInfo && setUserInfo({ ...userInfo, has_signed: true });
    },
    onClose: () => toast({ type: "error", content: "header.confirm_failed" }),
    onSignError: () => {}
  });
  return;
}
```

  新版删掉了 `useRef` 标记（旧用 `n.current` 区分是否主动点关闭）和 `development` / `test` 字符串，改由组件内部 `A.current` + 模块级 `kt` 处理重复提交与重复打开；`toast` 的 key、`has_signed` 回写逻辑、`f()` 调用顺序不变。调用方没有传 `onSignError`，所以接口或 chunk 加载失败时只打印 `console.error`，不弹业务 toast（旧版一样传的空函数）。

### 5）新 chunk `2721`：`CodemaoAgreement` 契约弹窗组件

`2721.493ac527.chunk.js`（15,883 B）含 5 个模块，`2721.a76c5a7d.chunk.css`（4,044 B）：

| 模块 | 体积 | 作用 |
| --- | --- | --- |
| `31178` | ~3.8 KB | **新版 `CodemaoAgreement` 组件**（默认导出） |
| `92647` | 2,670 B | rc-dialog 滚动锁定等辅助（`rc-util-locker-…`、`overflow-y: hidden`） |
| `19983` | 6,076 B | rc-dialog 弹窗 DOM 实现（`rc-dialog`、遮罩、`aria-modal` 等） |
| `50170` | 1,810 B | rc-util 动态样式注入（`data-rc-order`、`STYLE`、`prependQueue`） |
| `49948` | 1,412 B | rc-util React root 渲染封装（`__rc_react_root__`） |

组件 `31178` 的 props 与状态机：

```js
function CodemaoAgreement({ signContract, onSignSuccess, onSignError, onClose, afterClose }) {
  const [open, setOpen] = useState(true);        // 弹窗开关，初始 true
  const [showSign, setShowSign] = useState(false); // false=提示页，true=勾选签约页
  const [checked, setChecked] = useState(false); // 勾选框
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);                // 防重复提交
  ...
}
```

- 渲染使用 antd `Modal`（`r = n(97761)`）：`open: open`、`centered: true`、`width: showSign ? "min(90vw, 1118px)" : 440`、`footer: null`、`bodyStyle: { padding: 0 }`、`maskStyle: { background: "rgba(33, 35, 38, 0.4)" }`、`keyboard: false`、`closable: !submitting`、`maskClosable: !submitting`、`onCancel: handleCancel`、`afterClose: afterClose`。
- `handleCancel`（T）：仅当 `open && !inFlight.current` 时 `setOpen(false)` 并调用调用方的 `onClose`。
- 提示页（`showSign === false`）：
  - 文案：`喵～发布作品前，需要先与魔术喵签订《社区友爱契约》哦！`
  - 按钮：`下次再说`（调 `handleCancel`）、`立即前往`（`setShowSign(true)`）。
- 签约页（`showSign === true`）：
  - 标题：`社区友好契约`（`aria-labelledby="agreement-title"`）
  - 背景四块 `bgTop / bgLeft / bgBottom / bgRight`，图片 `contract_tip.096de7bdeef0dcd9768d.png`（与 1.8.58 `module 831` 指向同一个资源名）
  - 勾选文案：`我同意加入编程猫社区，在社区与其他小伙伴交流时，会文明友爱，遵守社区规则。`
  - 提示：`完成签订加入编程猫社区，与其他训练师一起发布作品、评论交流`
  - 按钮：`确定签订`（`disabled: submitting || !checked`）
- 提交 `handleSubmit`（j）：仅当 `open && checked && !inFlight.current` 才继续；先置 `inFlight.current = true`、`submitting = true`，`await signContract()`（即 `23092.MG`）：
  - 成功：`setOpen(false)` 后调用 `onSignSuccess`；
  - 失败：`inFlight.current = false`、`submitting = false`、`console.error`，调用 `onSignError`（可空），弹窗保持打开。
- 与旧版 `36034` 的文案逐条一致：`CodemaoAgreement` 里 4 条中文与旧 `CUI-sign-agreement-dialog-*` 完全相同，只是 className 全换成 `CodemaoAgreement_*`（CSS Modules 前缀变化），图片、颜色（`#fec433` 按钮、`rgba(33,35,38,.4)` 遮罩）、按钮禁用态样式都按旧 CSS 重写。

### 6）被删除的旧 chunk `501`（catui2）与 `1682`

| 旧 chunk | 体积 | 内容 |
| --- | --- | --- |
| `501`（实际文件名 `catui2.a9eaeca5.chunk.js`） | 36,027 B | 模块 `18819` 环境主机表（`development/test/staging/production` 的 api/overseaApi/iris 配置，导出 `N` 环境切换、`i` 取配置）；`36034` 旧 `CodemaoAgreement`（18,233 B，内含 CUI Dialog / Button / Icon / Checkbox 一整套实现、旧 API 调用 `withCredentials:true`、模块级 `P` 防重复、`ENTRY/SIGN/CLOSED` 三态）；`82765` 旧加载器（`React.lazy` + `ReactDOM.render` + `Suspense`，导出 `B`）；`72521`（13,783 B）图标字体 SVG 注入；`831` 导出 `contract_tip.096de7…png` 路径 |
| `1682` JS | 1,989 B | `68489` / `4362`：`babel-plugin-react-css-modules` 的 `styleName` 运行时辅助（解析 `./style_module.css` 映射、`handleMissingStyleName` 等） |
| `1682` CSS | 11,863 B | 旧契约弹窗样式：`.CUI-sign-agreement-dialog-*`（12 处）、`.CUI-entry-dialog-*`（3 处）、`.CUI-dialog-*`（24 处）等 |

新版 `31178` 改用 antd Modal（样式覆盖在 `2721.a76c5a7d.chunk.css` 的 `.CodemaoAgreement_wrapper__2VjrQ .ant-modal-*` 等规则里），不再需要 CUI 组件与 `styleName` 辅助，因此 `501`、`1682` 从构建产物中整体移除；`2721` 只在用户点发布需要签约时才请求。

### 7）Chunk `370`：哈希变化但无逻辑差异

- `370.0e0c2590.chunk.js` → `370.fa460c80.chunk.js`，两者都是 **1,444,635 B**（完全等长）；内部 360 个模块。
- 差异只有两处：
  1. 模块 `51200`（1,940 B）在 new 中编号变成 `56164`（1,940 B），正文只有模块键前缀差异（`51200:`→`56164:`），内容完全相同；
  2. 模块 `80418`（5,764 B）里 `r.register(n(51200))` → `r.register(n(56164))`，其余 1,705 个字符完全相同。
- token 差集（属性名 + 字符串）两侧都是空集；CSS `370.92c10fa9.chunk.css`（192,111 B）哈希不变。结论：纯构建期模块编号重排，无用户可见或行为变化，不需要在版本说明里找功能点。

---

## 三、Chunk 映射变化速查

运行时 `__webpack_require__.u`（JS）与 `__webpack_require__.miniCssF` / `miniCss`（CSS）的 diff：

| Chunk | 1.8.58 | 1.8.59 | 说明 |
| --- | --- | --- | --- |
| `501` | `catui2.a9eaeca5.chunk.js`（36,027 B） | — | 与 `505` 一起被发布页预载；旧契约弹窗、环境表、iconfont 全部移除 |
| `505` | `505.1a88539d.chunk.js`（96,277 B）+ CSS `eccdf0bb`（92,747 B） | — | 改名并重打为 `8122`；CSS 内容与原 `505` 逐字节相同 |
| `1682` | `1682.b10ba9ca.chunk.js`（1,989 B）+ CSS `3478cdf0`（11,863 B） | — | 旧 styleName 辅助 + 旧 CUI 契约样式，移除 |
| `8122` | — | `8122.8493d2b5.chunk.js`（96,699 B）+ CSS `eccdf0bb`（92,747 B） | 新发布页模块（入口 `32967`），替代 `505` |
| `2721` | — | `2721.493ac527.chunk.js`（15,883 B）+ CSS `a76c5a7d`（4,044 B） | 新增契约组件 chunk，`8122` 内 `_t` 按需加载 |
| `370` | `370.0e0c2590.chunk.js`（1,444,635 B）+ CSS `92c10fa9` | `370.fa460c80.chunk.js`（1,444,635 B）+ CSS `92c10fa9` | 仅模块 `51200→56164` 重编号 |
| `6348` | 已有公共 chunk（不在哈希表，入口预载） | 同左 | 新 `_t` 的 `Promise.all([n.e(6348), n.e(2721)])` 中 `6348` 已就绪，真正新增网络请求只有 `2721`（及其 CSS/图片） |

> 文件名注意：运行时名称表把 `501` 映射为 `catui2`，因此 CDN 上的真实文件是 `catui2.a9eaeca5.chunk.js`；按 `501.a9eaeca5.chunk.js` 直接请求会拿到 421 B 的 OSS `NoSuchKey` 报错 XML（里面是 `<Error><Code>NoSuchKey</Code>…`，不是 JS）。

---

## 四、上报 / 接口与对本仓库

**接口汇总（仅这一条业务接口发生变化）**：

| 调用 | 方法 + 路径 | 所在实例 | 说明 |
| --- | --- | --- | --- |
| 契约签署 | `POST /nemo/v3/user/level/signature` | `o.DM`（`commonServiceHost`，`withCredentials: true`，60s） | 请求体 `{}`；无额外参数；Promise resolve 即视为成功，前端回写 `userInfo.has_signed = true` 并弹 `header.confirm_success` |

- 旧版同一接口由 `catui2` chunk 内 `36034` 通过 `n(56573)` 的请求函数调用，URL 为环境配置 `(0,_.i)().api.host + "/nemo/v3/user/level/signature"`，同样 `withCredentials: true`、空对象 body；生产环境两侧主机名都是 `https://api.codemao.cn`，请求/响应语义一致。
- 区别在环境处理：旧版在调用前用 `(0,_t.N)(env)` 改 chunk `501` 自带的 `i` 环境表；新版不再在调用点切环境，改由主包全局 `o.ZP.commonServiceHost` 决定（与其他 `nemo/v2` 接口一致）。
- 对本仓库（版本穿越站 / Pages 代理）：契约接口在 `api.codemao.cn` 同源白名单内，`proxy-client.js` 会把 XHR 改写到 `/__proxy/api.codemao.cn/nemo/v3/user/level/signature`；`DM` 的 `withCredentials: true` + `proxy-client.js` 的 `Authorization` 注入逻辑与其它接口一致，不需要新增代理规则。
- 懒加载 chunk 仍然直接走 `creation.bcmcdn.com/neko/web/release/static/...` 绝对地址（`web/static` 只是备份副本）；`web/static/js` 里没有 `8122.*` / `2721.*` 等 chunk 文件属于正常现象（`download.js` 不抓懒加载 chunk），离线跑签约弹窗需要能访问 CDN。

**用户可见影响与风险 / 局限**：

- **文案无变化**：中文字面量集合两侧完全相同（5,805 条 / 3,614 唯一，差集 0）；`header.confirm_success` / `header.confirm_failed` / `toast.saved_to_cloud` / `header.detect_no_speed` 等 key 与旧版一致。
- **流程无变化**：`guidanceFinished` 未完成直接返回 → 在线检查 → `saveWork()` → 保存失败走 `l.YT(n)` 提示 → 保存成功且未签约弹契约 → 勾选「确定签订」后回写 `has_signed` 并继续发布流程。
- **实现差异**：
  1. 弹窗由 CUI Dialog 换成 antd Modal；`submitting` 期间 `closable` / `maskClosable` 关闭，勾选框与按钮 disabled；旧版只有接口级 `P` 防重，关闭按钮和勾选框在请求期间未锁定。
  2. 关闭动画结束后 `afterClose` 里 `setTimeout(0)` 执行 `root.unmount()` + 移除容器 + `kt=false`；旧包装器 `82765` 返回的清理函数未被 `24901` 接收，内部 `下次再说` / 签约成功只关组件本地 `show`，不保证移除容器。
  3. 弹窗 JS/CSS 改为按需下载：旧版发布页打开就随 `505` 一起预载 `501`（36,027 B）+ `1682`（1,989 B + 11,863 B CSS）+ 图标字体；新版只在点击发布且未签约时拉 `2721`（15,883 B + 4,044 B CSS）。发布页初次加载体积下降，但签约弹窗首次打开多一次网络往返。
  4. 风险：若 `2721` chunk / CSS 拉取失败，`_t` 进入 `catch` 只 `console.error` + 调可空的 `onSignError`（调用方未传），用户点发布后无弹窗、无 toast，发布流程停在这一步；`kt` 会复位，可再次点击重试。
  5. 若签署接口失败，弹窗保持打开、`submitting` 恢复可点，但同样只有 `console.error` 无 toast（`onSignError` 未接，与旧版 `onSignError: function(){}` 等价）。
  6. `has_signed` 只在接口 resolve 后改本地 `userStore.userInfo`；刷新后以服务端返回为准。

---

## 附录：比对方法与本次验证命令

本版主包改动极小（仅 3 个模块），真正需要花时间的是懒加载 chunk 的重命名/拆合。可复用的核对顺序：

```bash
# 0. 哈希变动（仅 jsMain）
node -e "
const fs=require('fs');global.window={};eval(fs.readFileSync('web/verdata.js','utf8'));
const d=window.verData,a=d['1.8.58'],b=d['1.8.59'];
for(const k of new Set([...Object.keys(a),...Object.keys(b)])) if(a[k]!==b[k]) console.log(k,a[k],'→',b[k]);
"

# 1. 中文字面量差集（本版：两侧均 5805 条 / 唯一 3614，新增 0 / 消失 0）
python docs/tools/zh_diff.py web/static/js/main.b1688a8e.js web/static/js/main.ad2480d8.js

# 2. 主包切模块 + 配对（本版：502→502，正文完全相同 499 对；改 23092 / 87020 / 81197）
python docs/tools/split_modules.py web/static/js/main.b1688a8e.js web/static/js/main.ad2480d8.js

# 3. 三个变动模块的 token 差集
python docs/tools/token_diff.py web/static/js/main.b1688a8e.js web/static/js/main.ad2480d8.js \
       23092:23092 87020:87020 81197:81197

# 4. 对比运行时 chunk 表（定位删/增/改哈希的 chunk）
#    从 main.*.js 里截取 __webpack_require__.u=function 到 __webpack_require__.miniCssF
#    之间，正则抽 (\d+):"([0-9a-f]{8})" 即可；本例结果：
#      JS 删 501/505/1682、增 8122/2721、改 370(0e0c2590→fa460c80)
#      CSS 删 505/1682、增 8122/2721，其余不变

# 5. 从 CDN 拉新旧 chunk 做模块级比对
#    https://creation.bcmcdn.com/neko/web/release/static/js/<name>.<hash>.chunk.js
#    https://creation.bcmcdn.com/neko/web/release/static/css/<name>.<hash>.chunk.css
#    注意名字：501 的真实文件名是 catui2.<hash>.chunk.js（按 <id> 下会得到 421 B 的 OSS NoSuchKey XML）
```

**方法沉淀（可复用）**：

- **先比运行时 chunk 表，再决定要不要下 chunk**：主包字符串/模块差集可能非常干净（本版 499/502 完全相同），变化全在 `505→8122` + 新增 `2721`；只盯着主包会误判成「只加了一个接口」。
- **懒加载 chunk 的模块切分正则不能写死 `function(e,t,n)`**：chunk 里参数名可能是 `(e,n,t)`，应使用通用 `[,{](\d{1,7}(?:e\d{1,3})?):function\(` 切分，并把 `48e3` 这类科学计数法 id 归一（`48e3`→`48000`）。chunk 内还会再 `n.e(N)` 加载子 chunk，例如本版 `8122` 在 `_t` 里才加载 `2721`，所以下载 chunk 时要顺着 `n.e()`引用往下找。
- **chunk 哈希变了先看模块体是否只是换 id**：`370` 新旧文件字节数相等（1,444,635 B）、CSS 哈希相同，按模块切分后发现只有 `51200→56164` 与 `80418` 的一处 `register` 引用变化，token 差集为空 → 直接归为构建噪音，不要写进功能点。
- **组件从自研 UI 库迁到 antd 时，先核对文案而不是先读代码**：`zh_diff.py` 两侧 0 差异 + 新旧组件的中文字符串集合完全一致，就能先定性为「实现/样式重写，不是新功能」；再逐条读 `31178` 的 props/状态处理，补出「提交中锁关闭、afterClose 清理、按需加载」这些行为差异。
- **旧 chunk 删掉之前先确认它承担的几个职责**：`501`（catui2）一个 chunk 里同时放了旧契约组件、`styleName` 辅助、环境主机表、iconfont 和图片路径导出；判断「为什么删了 501」要看引用链——`87020` 的 `Promise.all([...,n.e(501),...])` 与旧 `505` 里 `t(82765)` / `t(18819)` 两个跨 chunk 引用。新 `8122` 不再引用这两个模块，才能安全删掉整块。

# 旧版本 CDN 存档（0.1.0 ~ 1.5.5）

`dev-cdn-common` 上残留的旧版编辑器页面（`/neko/web/<path>/editor/index.html`，以及早期只有
`/neko/web/<path>/index.html` 的路径）已归档到 `web/achieves/<version>.html`，**版本名统一用 CDN
路径里的版本**。早期页面 JS 内嵌版本和路径不一致（见下），只用于核对，不用于命名。

## 路径版本与 JS 内部版本

- `0.1.0`：JS 内没有版本号（页面标题是 `Chat`，早期原型）。
- `0.2.0`：JS 内 `83172.i8 = "0.6.1-8"`（旧版把 Blink / Codemao Stage 一起打进 `main.js`）。
- `0.6.0`：JS 内 `83172.i8 = "0.6.1-9"`；`0.5.0`、`0.6.1` 的 JS 内同样是 `0.6.1-9`
  （所以早期版本如果按 JS 内版本命名会撞名，归档统一改用路径版本）。
- `0.7.0` 起：模块 `4147.i8` 就是应用版本，和路径版本一致；期间每个实际存在的补丁路径也一并归档。

> ⚠️ 0.7.0 ~ 1.2.5 的 `main.*.js` 只是 webpack runtime（5~6 KB），版本号模块 `4147` 在
> `commons.*.js` 里；1.2.2 起 `crc_stage_heart / blink / vendor` 独立成文件后，版本号才回到 `main.*.js`。

## CDN 路径 → 归档版本

| CDN 路径版本 | 归档版本 | 入口 |
| --- | --- | --- |
| 0.1.0 | 0.1.0 | index.html |
| 0.2.0 | 0.2.0 | index.html |
| 0.5.0 | 0.5.0 | index.html |
| 0.6.0 | 0.6.0 | editor/index.html |
| 0.6.1 | 0.6.1 | editor/index.html |
| 0.7.0 | 0.7.0 | editor/index.html |
| 0.7.1 | 0.7.1 | editor/index.html |
| 0.7.2 | 0.7.2 | editor/index.html |
| 0.7.3 | 0.7.3 | editor/index.html |
| 0.8.0 | 0.8.0 | editor/index.html |
| 0.8.1 | 0.8.1 | editor/index.html |
| 0.8.2 | 0.8.2 | editor/index.html |
| 0.8.3 | 0.8.3 | editor/index.html |
| 0.8.4 | 0.8.4 | editor/index.html |
| 0.8.5 | 0.8.5 | editor/index.html |
| 0.9.0 | 0.9.0 | editor/index.html |
| 0.9.1 | 0.9.1 | editor/index.html |
| 0.10.0 | 0.10.0 | editor/index.html |
| 0.10.2 | 0.10.2 | editor/index.html |
| 0.11.0 | 0.11.0 | editor/index.html |
| 0.12.0 | 0.12.0 | editor/index.html |
| 0.12.1 | 0.12.1 | editor/index.html |
| 0.12.2 | 0.12.2 | editor/index.html |
| 0.13.0 | 0.13.0 | editor/index.html |
| 0.14.0 | 0.14.0 | editor/index.html |
| 0.15.1 | 0.15.1 | editor/index.html |
| 1.0.0 | 1.0.0 | editor/index.html |
| 1.1.0 | 1.1.0 | editor/index.html |
| 1.1.1 | 1.1.1 | editor/index.html |
| 1.2.0 | 1.2.0 | editor/index.html |
| 1.2.1 | 1.2.1 | editor/index.html |
| 1.2.2 | 1.2.2 | editor/index.html |
| 1.2.3 | 1.2.3 | editor/index.html |
| 1.2.4 | 1.2.4 | editor/index.html |
| 1.2.5 | 1.2.5 | editor/index.html |
| 1.3.1 | 1.3.1 | editor/index.html |
| 1.3.3 | 1.3.3 | editor/index.html |
| 1.3.4 | 1.3.4 | editor/index.html |
| 1.3.5 | 1.3.5 | editor/index.html |
| 1.3.7 | 1.3.7 | editor/index.html |
| 1.3.8 | 1.3.8 | editor/index.html |
| 1.4.0 | 1.4.0 | editor/index.html |
| 1.4.1 | 1.4.1 | editor/index.html |
| 1.4.2 | 1.4.2 | editor/index.html |
| 1.4.3 | 1.4.3 | editor/index.html |
| 1.5.0 | 1.5.0 | editor/index.html |
| 1.5.2 | 1.5.2 | editor/index.html |
| 1.5.3 | 1.5.3 | editor/index.html |
| 1.5.4 | 1.5.4 | editor/index.html |
| 1.5.5 | 1.5.5 | editor/index.html |

2026-12 探测 `0.0.0~0.25.9` 与 `1.0.0~1.9.9` 的 `/editor/index.html`、`/index.html`，实际存在的页面共 50 个（上表全部）；
0.3.0 / 0.4.0 / 0.10.1 / 1.3.0 / 1.3.2 / 1.3.6 / 1.5.1 等路径为 404。

## verdata.js 中的旧版结构

现代版本仍然是 6 个 hash 字段（`jsMain / jsVendors / jsBase / jsCrcLibs / cssMain / cssBase`）。
旧版资产文件名差异很大（`commons / vendor / blink / crc_stage_heart / pixi / ui_lib / ...`），
`extract.js` 会保存完整清单，`loader.js` 检测到 `scripts` 数组就走旧版分支：

```js
"0.6.0": {
  jsMain: "401f97b6",     // 能对上的现代字段仍保留，供启动器展示
  jsBase: "e435e272",
  cssMain: "6935b236",
  cssBase: "be9a05a6",
  scripts: [
    "https://dev-cdn-common.codemao.cn/neko/web/0.6.0/static/js/base.e435e272.js",
    "https://dev-cdn-common.codemao.cn/neko/web/0.6.0/static/js/commons.bb721194.js",
    "https://dev-cdn-common.codemao.cn/neko/web/0.6.0/static/js/main.401f97b6.js",
  ],
  styles: [
    "https://dev-cdn-common.codemao.cn/neko/web/0.6.0/static/css/base.be9a05a6.css",
    "https://dev-cdn-common.codemao.cn/neko/web/0.6.0/static/css/main.6935b236.css",
  ],
}
```

- `flags` 目前只有 `1.5.0` 需要：页面内联脚本有 `window.__USE_IMAGE_MAKER__ = true`（该版本 bundle 读取它）。
- `initLoading`：归档页原本含 `id="init-loading"`（1.2.2 起）的旧版为 `true`，`loader.js` 才输出加载遮罩和 `loading.gif`；
  1.2.1 及更早的旧版没有这个节点、bundle 也不会收起它，`loader.js` 不再注入加载 UI，避免动画一直盖住页面。
- 旧版资源有两个域名：`dev-cdn-common.codemao.cn`（约 0.1~1.3.0）和 `dev-cdn-common.bcmcdn.com`（1.2.2 起）。
  懒加载 chunk 的 publicPath 写死在各自 bundle 里，因此 `loader.js` 直接使用归档时的原始绝对 URL 即可。
- `download.js` 对旧版条目按 `scripts/styles` 原 URL 下载到 `web/static/js|css/`（跳过按 `release` 根拼地址的那套逻辑）。
- 复现探测/提取版本：抓页面 → 取所有 `<script src>` → 下载后优先找模块 `4147` 的 `i8`；
  没有就找模块 `83172`（Codemao Stage，Blink 是 `47188`）；i8 仅用于核对，归档文件名始终用 CDN 路径版本。

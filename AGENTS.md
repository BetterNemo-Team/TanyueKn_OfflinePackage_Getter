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

抓取并归档「探月 KittenN」（儿童编程工具）的离线包构建产物，并提供**版本穿越**：用任意历史版本的资源哈希，拼出 CDN 地址，在浏览器里跑旧版本前端。

- 上游接口：`https://api-creation.codemao.cn/common/config/offline-package-search?project_name=tanyue_kn&env=production`
- 资源 CDN 根：`https://creation.bcmcdn.com/neko/web/release`（`web/loader.js` 中的 `PUBLIC_PATH` 常量）
- GitHub Action 每 6 小时检查一次更新（`.github/workflows/check-offline-update.yml`）：版本变化时**自动下载 `https://kn.codemao.cn/editor` 归档到 `web/achieves/{version}.html`，接着跑 `node extract.js` + `node download.js` 并提交仓库**，最后开 Issue + 发钉钉通知。抓不到页面（或抓到的和上一版一模一样）时照常提交已拿到的内容，只在 Issue 里标「未能获取到编辑器页面，请手动更新」。

## 目录结构

```
extract.js                 从 web/achieves/*.html 提取哈希 → 写入 web/verdata.js
download.js                按 verdata.js 补齐缺失的静态资源到 web/static/
unavailable.json           download.js 记录的 404 资源，避免重复请求
cf-build.sh                Cloudflare Pages 构建脚本：mv ./web/* .（web 变成站点根目录）
.github/                   定时检查上游版本 → 自动归档页面 + 生成数据 + 提交 + 通知
web/
  index.html               启动器主页（MDUI 3 风格）
  launcher.config.js       启动器全部可配置项（改这里，不改 index.html/launcher.js）
  launcher.js              启动器逻辑：读版本数据、生成链接、复制/打开
  launcher.css             启动器样式（使用 mdui 的 MD3 设计令牌）
  vendor/mdui/             本地内置 mdui（CSS + global JS），不依赖外部 CDN
  verdata.js               ★版本数据唯一来源（自动生成，勿手改）
  loader.js                版本穿越核心：读 verdata.js，document.write 出完整 HTML
  editor.html              只做两件事：先加载 verdata.js，再加载 loader.js
  achieves/{version}.html  各版本归档页面（extract.js 的输入）
  static/                  已下载的构建产物（js/css/media）
  icon.ico loading.gif images/ ...
docs/                     版本比对与调研文档（不是站点内容，不会被 cf-build.sh 发布）
```

> `docs/versions-1.8.49-1.8.52.md`、`docs/versions-1.8.40-1.8.47-1.8.55.md` 是逐版本更新总结（后者还写了 1.8.47 产物缺失、1.8.42/1.8.44 为空版本这类「版本本身没有内容」的情况）；`docs/versions-1.8.56.md` 是单版本总结（摄像头异步竞态 + 拖到垃圾桶删除积木的判定重构，附录里有「怎么把模块 id 重排的噪声从 diff 里摘掉」的方法）；`docs/hidden-env-and-ui-1.8.54.md` 是特殊环境 / 隐藏界面清单（含 `window.kn` 调试 API 全表）；`docs/sdk-mobile-1.8.55.md` 是 **SDK 适配层（`ct` / `tSDK`）技术文档**（启动链路、状态码、全量 API、移动端差异、运行时定位手册）。这几份可以直接当「查具体开关 / 查 SDK 用法」的手册用。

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

## 常用命令

```bash
node extract.js                                  # 扫描 web/achieves → 写 web/verdata.js，并打印相邻版本变动报告
node extract.js --stdout                         # 只看结果不写文件
node extract.js web/achieves web/verdata.js --report CHANGES.txt
node download.js                                 # 下载 verdata.js 里缺失的静态资源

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

## 启动器（web/index.html）

- 技术栈：原生 JS + [mdui](https://www.mdui.org)（Material 3 Web Components），已内置在 `web/vendor/mdui/`。
  注意：mdui v3（M3 Expressive）截至当前**尚未发布到 npm**，仓库内置的是最新的 mdui 2.1.5（Material 3 / Material You 实现）。v3 发布后只需替换 `web/vendor/mdui/` 下的两个文件与 `index.html` 的引入路径。
- 所有可选项（版本数据文件路径、入口页、环境列表、调试选项、主题、是否记住选择等）都在 `web/launcher.config.js`，**不要**把这些写死进 HTML/逻辑。
- 调试选项是「URL 参数」的抽象，`loader.js` 不解析这些参数，原样交给离线包。三种类型（`kind`）：
  - `switch`（默认）：勾选后写 `param=value`，`value` 缺省为 `1`；
  - `text`：输入框有内容才写 `param=值`（用于 `workId`、`previewUrl` 这类带值的参数）；
  - `select`：从 `options: [{ value, label }]` 里选一个。
- 选项按 `group` 归入 `debugGroups`，每组在页面上是一个可折叠的 `<details>`，有已开启项时自动展开；组头和「调试选项」标题右侧显示「已开 N / 总数」。
- 显示条件 `when` **在启动器页自身的地址上判断**（不是启动链接）：`when.environments`（当前环境需在数组内）、`when.query`（启动器地址上需存在的参数，`null` 表示「存在即可」）。`option.when` 缺省时套用 `debugOptionsDefaultWhen`，**当前是空对象 = 不限制环境**。
  依据：bundle 里除 `blockJsonMatchDebug`（`__IS_PC__ && ib() && "1"===param`，`ib()` 即 dev/test 环境）以外，这些参数读取处**没有环境判断**，生产环境同样生效（`show_sensors_log` 只是把上报地址切到 default 项目）。所以只有两项带条件：`blockJsonMatchDebug`（development + `?blockJsonMatchDebug=1`）、`kn-sdk-debug`（启动器地址带该参数，面板才出现）。
  查某个参数的真实生效条件时，去 `web/static/js/main.<hash>.js` 里搜参数名，看读取处附近的 `__IS_PC__` / `__IS_KIDS__` / `ib()` / `_F()` 判断，**不要一律按环境收口**。
- 现有选项覆盖 `docs/hidden-env-and-ui-1.8.54.md` 第 2 章的全部 URL 参数（课程/AI、调试、只读锁定、作品加载来源共 29–31 项）。新增参数直接往 `debugOptions` 里加对象即可，不用改 `launcher.js`。
- 文档里那些**不是 URL 参数**的东西（65 个宿主桥接方法、`window.kn` 的 7 组 API、隐藏界面状态）无法做成开关，留在 `docs/` 里当手册查。
- 深浅色：`mdui-theme-auto|light|dark` 类挂在 `<html>` 上，`index.html` 头部的内联脚本在首屏前按 localStorage 应用，避免闪烁；切换按钮循环 auto → light → dark。
- 版本列表按数字版本降序，`latest` 别名排在最后，默认选中最新数字版本。
- 支持 `?ver=&env=&<debugParam>=1` 预填表单；选择会写入 localStorage（键见 config）。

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

配套两条：

- **token 过滤一定要丢掉 1–2 字符的标识符**。压缩器整体重排短名后，每个 hunk 都会变成 `return ve.rq → return Ne.rq`；只保留「字符串 + 数字 + 长度 ≥3 的标识符」，hunk 数才能从 208 掉到十几个。
- **判「有没有新文案」用解码后的中文字面量集合**，不要用整包字符串差集：`set(re.finditer(r'"([^"]*)"'))` 只统计含 `[\u4e00-\u9fff]` 的条目，1.8.56 两侧都是 3228 条且完全相同 → 一句话定性「没有新提示语」。

⚠️ **坑：单引号会让字符串差集彻底失真**。压缩代码用双引号，但字符串里可能出现撇号（`don't`、`")})`、`'))`），于是 `'((?:[^'\\]|\\.)*)'` 会从一个撇号跨到几十万字符外的另一个撇号，产出「新增了一整段代码字符串」的假条目（1.8.56 初版脚本里 42 条「新增字符串」有 30 多条是这么来的）。**只匹配双引号＋反引号**，必要时给匹配长度加上限。

### 4. 落到「模块 + 语义」

结论必须回答四件事：**改了哪个模块、原来什么行为、现在什么行为、什么条件下不同**。示例（1.8.53→1.8.54）：

> 语音识别弹窗：关闭按钮原来无条件执行收尾（停录音、停监听、复位状态）；现在先检查舞台弹窗栈里是否还有别的 `RECOGNITION` 弹窗（比对 `stageDialogId`），有就跳过收尾。修的是「同时打开多个语音识别弹窗时，关掉 A 会把 B 正在进行的录音掐断」。

### 其它

- `web/static/js/` 里已有各版本 bundle 备份，可直接拿来比；缺文件先 `node download.js`。
- 临时文件放项目根的 `.tmpdiff/`（用完 `rm -rf .tmpdiff`），**不要**在 `web/` 下造中间文件，否则会被 `cf-build.sh` 一起发布。
- 归档页的内联 `<script>` 别跳过：平台判定（`__IS_MOBILE__` / `__IS_PAD__` / `__PLATFORM_OVERRIDE__`）、`__PAD_ZOOM__`、`__IS_MINIPROGRAM__` 都在这里，业务包里大量引用这些全局量。包里的 `padZoom`、`isPad()`、UA 正则对不上时，先回头看归档页 diff。
- 归档页会因为 prettier/压缩开关变化而整文件重排（1.8.52 起变成单行），此时 `diff achieves/*.html` 会显示「全文替换」，毫无信息量。正确做法是把那段内联脚本单独抽出来比：`python` 取 `if (typeof globalThis === 'undefined')` 到 `</script>` 之间，再按行 diff，通常只剩缩进差异。
- 判断「只是重排/重命名」的证据：文件字节数完全相同但 md5 不同（base.js/base.css 这类），通常只是 webpack 模块号平移或 CSS 块顺序变化，无用户可见改动。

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

## 校验清单

改完启动器或数据流后，至少确认：

- `for f in web/loader.js web/launcher.js web/launcher.config.js extract.js download.js; do node --check "$f"; done` 无语法错误
- 打开 `/` 能看到版本下拉、环境分段按钮、调试开关，链接随选择实时变化
- 版本下拉能滚到最后一个版本（菜单高度受 `::part(menu)` 限制，见 `launcher.css`）
- 打开 `/editor.html?ver=<版本>&env=production` 能进入对应版本前端；未知版本会显示「未收录的版本」提示页
- 手机宽度（≤900px）单列布局、深浅色下文字与控件对比度正常

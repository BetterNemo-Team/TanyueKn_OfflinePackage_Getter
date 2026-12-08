# 探月 KittenN 1.8.55 / 1.8.47 – 1.8.40 版本更新总结

> 本文基于仓库内 `web/achieves/{version}.html` 与 `web/static/` 里的构建产物逐版本比对得出，不是官方 changelog。
> 上游 `offline-package-search` 接口只返回当前最新版本，**拿不到发布时间**，因此下文只按版本先后排列，不标日期。
> 排列顺序：1.8.55 单列在前，其后按 1.8.47 → 1.8.40 倒序。每个版本都只与**紧邻的上一个版本**比较（1.8.40 对比 1.8.39）。
> 比对方法见文末「附录」，结论里出现的标识符均为压缩包内可检索的真实名字，便于复核。

## 一、总览

| 版本 | jsMain | 变化资源 | 一句话主题 |
| --- | --- | --- | --- |
| 1.8.55 | +753 B | 仅 jsMain | App 下载引导改统一落地页；`yg-kn` 独立登录通道；SDK 域名白名单改「内置 + 远端配置」 |
| 1.8.47 | 不可得 | 6 个哈希全变，其中 4 个在 CDN 上 404 | **构建未发布 / 被回滚**，产物缺失，无法代码级比对 |
| 1.8.46 | +29.1 KB | jsMain + vendors（+9.9 KB，打包阿里云日志 SDK） | 背包导入重构：函数结构判重 + 用户选择复用；导入错误分类与结果埋点；新增 SLS 日志通道 |
| 1.8.45 | +15.0 KB | jsMain + cssMain + cssBase | 新增「积木只读（禁止调整结构）」；BCM 0.27.3 → 0.27.4；ClassIn 老师账号禁存 |
| 1.8.44 | +60 B | jsMain + 懒加载 chunk 6062 | **无功能改动**，chunk 内只是压缩器变量对调 |
| 1.8.43 | +1.0 KB | jsMain + cssMain + 2 个 chunk | 宿主可配 `disableAIImageGeneration`，隐藏「AI 生成图片」入口 |
| 1.8.42 | 0 B | 仅 jsMain（内容只差 9 字节） | **空版本**，只改了内嵌版本号 |
| 1.8.41 | +36.8 KB | jsMain / vendors / jsBase / cssMain | 资源加载失败换域名重试；BCM 0.27.3；教师作品场景屏蔽；步骤引导朗读积木；依赖回正式版 |
| 1.8.40 | +5.3 KB | jsMain + vendors（含 `bcmpet:chatEventV2`） | 硬件 AI 对话事件协议 V2；AI 表情三档播放；新增 `chat_error.mp4` |

这 9 个版本里有 3 个是「无事发生」（1.8.42 只改版本号、1.8.44 只换 chunk 哈希、1.8.47 构建没发出来），真正带功能的是 1.8.41、1.8.43、1.8.45、1.8.46、1.8.55 —— **方向高度一致：把「老师/课程方能控制学生看到什么、能改什么」做深**。

---

## 二、1.8.55

### 资源

- `jsMain` `41ac6fd8 → ba301cef`（+753 B）；`main-vendors` / `jsBase` / `jsCrcLibs` / `cssMain` / `cssBase` 全部未变；`1.8.55.html` 与 `1.8.54.html` 只差 main 脚本那一行。

### 主要改动

**1）右下角下载引导条：去掉远端配置，改成固定落地页**

- 删除 `getKittenNUpdateInfo`（模块 `91843` 的 `h4` 导出，GET `https://creation.codemao.cn/neko/json/kitten_n_update_info.json?t=<时间戳>`）。该接口原本用于**远端覆盖**下载信息，默认值是 `{ name: "点个猫App", android: { url: "…/pickcat_nemo_release_4.10.0_aligned_signed_hi.apk", date: "2024.05.31", version: "4.10.0" }, ios: { url: "apps.apple.com/…/id1394004806", … } }`。
- 组件里不再有 downloadInfo 这个 state，只剩常量 `"https://download.codemao.cn/app-download?code=JG9H"`；iOS 分支（`u.s()`）仍走 `window.open`、其余用 `<a href>`，两者地址相同。
- 显示条件逐字未变：非 pad、PC 端、非小程序、非 ClassIn、非直播课堂；关闭后写 `sessionStorage.downloadTip`。

**2）`yg-kn.codemao.cn` 独立登录通道**

- 新增判定 `De()` → `window.location.origin.includes("yg-kn.codemao.cn")`（导出名 `iG`）；`getTokenByCode` 改为 `iG() ? _b(code) : m7(code)`。
- `_b(code)`：以 `_appCode_` 切分，前段是 code、后段是 appCode；任一段缺失直接抛 `Error("登录 code 格式错误")`。请求 `POST /tiger/v3/web/accounts/oauth/aistemwf`，body `{ agreementIds: [-1], code, appCode?, pid: "mt4b6O_c" }`，请求期间摘掉 `__dns_intercept__` 请求头、`finally` 还原（与既有 `wH` / `kS` 的处理一致）。
- 原 `oauth/nct`（`pid: "account"`）路径保持不变，其它域名行为不变。

**3）SDK 域名白名单：内置表 + 远端配置**

- 新增懒加载函数（导出名 `WX`）：GET `https://creation.codemao.cn/neko/config/domain_url_white_list.json`，`timeout: 1e4`，带 `t=Date.now()`，Promise 级缓存只请求一次。返回必须含非空字符串数组 `sdk_url_whitelist` 与 `sdk_url_origin_whitelist`，否则 `Error("SDK 域名白名单配置格式错误")`；失败只 `console.error("加载 SDK 域名白名单配置失败")` 并允许下次重试，不阻塞启动。
- iframe 可信判定 `Sg()` 增加两条远端条件：origin 精确命中 `sdk_url_whitelist`，或以 `sdk_url_origin_whitelist` 中任一项结尾。
- 内置表同步调整：完整 origin 表新增 `http://47.111.21.190`、`http://118.178.183.180`（自建 / 内网环境）；hostname 表去掉裸 `aistemwf.codemao.cn`（完整 `https://aistemwf.codemao.cn` 仍在 origin 表），新增 `yg-kn.codemao.cn`。
- 启动流程改成先等白名单：`const pO = window.parent === window || Sg() ? Promise.resolve() : WX()`，初始化时 `await pO` 之后才判 `Sg()` 决定是否执行 `rO()`（工具 SDK 初始化，计时点 `sToolsSdkInitTime`）。以前是同步判内置表 —— **现在远端配置能改变「工具 SDK 是否初始化」这个决策**。

### 用户可见影响

右下角引导条点「立即下载」统一跳到 `download.codemao.cn/app-download?code=JG9H`，不再区分 iOS / Android 安装包直链，也不再随远端 JSON 变化；`yg-kn` 域名下的登录走独立通道。普通用户其余无感。

---

## 三、1.8.47

### 为什么这一版没法比

这个版本 6 个哈希全变（`4423e964` / `56ff14ba` / `dd4a65ad` / `cce421af` / `a641ecdf` / `e8d07c1a`），但**产物已经不在 CDN 上**：

| 资源 | 哈希 | CDN 状态 |
| --- | --- | --- |
| `jsMain` | `4423e964` | 404 |
| `main-vendors` | `56ff14ba` | 404 |
| `jsBase` | `dd4a65ad` | 404 |
| `cssBase` | `e8d07c1a` | 404 |
| `cssMain` | `a641ecdf` | 404 |
| `jsCrcLibs` | `cce421af` | 200（唯一可下载的真实产物） |

其中 `web/static/css/main.a641ecdf.css` 里存的其实是 OSS 的 `NoSuchKey` 报错 XML（418 B），并不是 CSS —— 当时被当成正常响应存了下来，`unavailable.json` 里也没有它。**引用该文件的任何比对结论都不成立。**

归档页 `1.8.47.html` 本身也和其它版本不是一个来源：其它版本引用 `https://creation.bcmcdn.com/…`，它用的是 `./static/…` 相对路径；CSS 用 `<link>` 直引（其它版本是 JS 动态插入）；本该放资源重试脚本的那个 `<script>` 是空的；`${PAD_ZOOM}` 模板占位符原样保留。也就是说抓到的是**离线包 / 构建前的模板**，而非线上页面。

### 可确认的部分

- `jsCrcLibs` `8196dbd1`（1 297 643 B）→ `cce421af`（1 297 548 B）：-95 B，但版本串仍是 `0.29.0-66-1` / `0.6.8`，字符串差集只有 webpack 模块编号平移 —— 无实质依赖变化。
- `1.8.48` 的 `jsBase` / `jsCrcLibs` / `cssMain` / `cssBase` 全部回到 `1.8.46` 的值（`f158ddbf` / `8196dbd1` / `99913118` / `753994c7`），等于把 1.8.47 的构建整体回退。

### 结论

1.8.47 是一次**没有正常发布、或者发布后又被回滚**的构建：产物从未上传（或已被清理），抓到的是模板页。这个版本只能记为「存在但不可分析」，不要把它当成一次功能迭代。

---

## 四、1.8.46

### 资源

- `jsMain` `22a7ea13 → 8e01572c`（+29 822 B）。
- `main-vendors` `3c44d641 → b282e4da`（+9 913 B）：打包进阿里云日志 Web SDK（新增字符串 `APIVersion=0.6.0`、`/logstores`、`/track`、`BROWSER_SEND` / `BROWSER_PERF` / `BROWSER_RUNTIME_ERROR`、`BASE_TRANSFORM`、`Content-MD5`）。
- `jsBase` / `jsCrcLibs` / 两个 CSS 未变 —— 没有新样式，全部复用既有弹窗与 toast。

### 主要改动

**1）背包导入：函数结构判重 + 让用户选择「复用」还是「继续新增」**

- 新增判重链路（`console` 前缀 `[BackpackProcedureDedup]`）：`Ce()` 遍历「背包函数 × 当前作品函数」，`De()` 对一对函数做逐积木递归比较 —— 类型、`is_shadow`、`fields`、`inputs`、`shadows`、`statements`、`next` 全部对齐，参数 id 先用 `sourceParamTokens` / `targetParamTokens` 归一化成占位 token 再比，避免 id 不同导致误判。结构一致则产出 `pairs` 与 `paramIdMap`。
- 有冲突时弹 `TEXT` 弹窗：标题「发现结构相同的函数」，内容「作品中存在和导入内容结构相同函数，是否使用已有函数？」，按钮「继续新增」= `CREATE`、「使用已有函数」= `REUSE`；用户取消则整个导入中止。
- 选 `REUSE` 时把背包里对该函数的调用与参数 id 映射到作品里的已有函数（`reused: true`），选 `CREATE` 时给新函数重新分配 id。资源级同理，按 `bcmPropertyType` 分类成 `actors / scenes / audios / styles / variables / list / ranking / classifyModels / ledMatrices`，`Oe()` 在 REUSE 时跳过重复资源。
- 开发 / 测试环境（`ib()`）会用 `console.groupCollapsed` 打印「判重结果：背包函数 N 个，当前 BCM 函数 M 个，匹配 K 个」及函数体、匹配关系。

**2）导入过程可见、错误可分类**

- 全局 Loading「正在导入数据 / 部分积木附带额外数据，正在为您努力加载中」，用 `Symbol("backpack-import-loading")` 做 token，只有 token 仍有效时才关闭，避免并发导入互相把 Loading 关掉。
- 新增错误类型：`BackpackPartialActorImportError`（message「部分角色工作区导入失败，共 N 个角色」，带 `failures`）、`BackpackWorkspaceError`（「背包导入工作区失败: …」）。对应 toast：「部分角色积木添加失败，请检查后重试」「检测到高版本积木，积木添加失败」「网络异常，请检查后重试」「由于未知错误，添加失败」。
- 补了一批前置校验文案：「背包导入预处理结果不存在」「背包积木预处理结果已结束」「背包角色预处理结果已结束」「角色工作区不存在: 」「场景工作区不存在: 」。
- 埋点 `BackpackImportResult`：`import_type`、`trigger_source`（新增来源 `backpack_panel`）、`result`（`success` / `failed`）、`total_duration_ms`、`popup_shown`、`decision_duration_ms`、`processing_duration_ms`、`popup_action`、`error_stage`（`decision` / `commit` / …）、`fail_reason`（截 500 字）；只在最外层（`isRoot`）上报一次。

**3）新增阿里云 SLS 日志通道（与神策并行双写）**

- 新模块（导出 `h` / `x`）：GET `/public-api/aliyun-log/credentials?source=KN` 取 STS（`access_key` / `secret_key` / `endpoint` / `project` / `store` / `topic` / `token` / `expire`），用 `useStsPlugin` + 自定义 `refreshSTSTokenInterval` 自动续期；非 `dev` 环境才启用；失败只 `console.warn("[aliyun-log] get token failed" / "refresh token failed" / "report failed")`。
- 以 `log_type` 维度写入：`load_work` / `save_work`（`level` 按 `is_success` 取 INFO / ERROR）、`resource_load_fail`、`judge_result`、`qiniu_upload_failure`（带 `stage: get_upload_token`、`error_code`）、`actor_copy`、`scene_copy` 等；每条都补 `page_url`。

**4）资源加载失败：换 retry 域名 + 上报**

- 域名映射：`creation.codemao.cn` / `creation.bcmcdn.com` → `creation-retry.bcmcdn.com`，`static.codemao.cn` / `static.bcmcdn.com` → `static-retry.bcmcdn.com`，`kn-cdn.codemao.cn` → `kn-cdn-retry.bcmcdn.com`。
- 图片 `onerror` 时上报 `ResourceLoadFail` + `resource_load_fail / WARN`（同一 URL 只报一次），并把 hostname 换成 retry 域名重试一次。

**5）小改**

- 写工作区 XML 时补齐转义（`&amp;` / `<` / `>`）；`copyMultipleActors error:` 日志。

### 用户可见影响

从背包拖入含自定义函数的内容时，如果作品里已经有结构相同的函数，会先问一句「继续新增 / 使用已有函数」；导入失败时的提示从笼统的「添加失败」细化为「部分角色积木添加失败」「检测到高版本积木」「网络异常」三种。其余为内部链路。

---

## 五、1.8.45

### 资源

- `jsMain` `b2cb0b91 → 22a7ea13`（+15 383 B）。
- `cssMain` `eee5ee97 → 99913118`（+558 B）；`cssBase` `f1aba849 → 753994c7`（体积都是 284 055 B，仅块顺序变化）。
- `main-vendors` / `jsBase` / `jsCrcLibs` 未变。

### 主要改动

**1）新增「积木只读」状态：禁止调整结构（本轮主线）**

- 积木右上角的徽标体系从两种扩到三种：`FORBID_DELETE`（「禁止删除」，56px）、`SHIELDED`（「已屏蔽」，42px）、新增 `BLOCK_READONLY`（「禁止调整结构」，84px，图标 `icn_readonly.svg`，类名 `blockly-blockReadonly`）。
- 积木新增属性 `block_readonly="true"`。序列化保留字段白名单从 `["location", "collapsed", "shield", "deletable"]` 扩成再加 `block_readonly`、`field_highlight_uneditable`、`params_config`，且**仍只在 `isTeacherWork` 时保留**；非教师作品加载 / 复制时，`resetBlockXmlAttributes` 会 `removeAttribute("block_readonly")` 把标记清掉（与 `shield` 同待遇）。
- 右键菜单新增 `set_block_readonly`，文案 `workspace.set_block_readonly` / `workspace.cancel_block_readonly`，执行 `setBlockGroupReadonly(rootBlock, bool)` 对**整组**积木生效；`updateBlockReadonlyBox` / `updateBlockReadonlyClass` / `updateAllBlockReadonlyBox` 负责重绘徽标，`enableBlockReadonly` / `enableSetBlockReadonly` 控制能力开关。
- 只读时参数不可动：CSS 新增 `.block_readonly .fieldButton, … .on_bump_actor_param, .script_variables_param, .self_listen_param, .traverse_number_param { pointer-events: none }`。
- SDK 侧补了 `getBlockReadonly` / `setBlockReadonly` / `isBlockReadonly` 与事件 `BLOCK_READONLY`。

**2）作品格式 BCM 0.27.3 → 0.27.4**

- 常量 `T="0.27.4"`（原 `0.27.3`）；「版本 → 新增积木」的兼容映射表 `y` 没有新增条目，说明这次升版是给 `block_readonly` / `params_config` 这类**属性**留位，不是新积木。1.8.46 里那句「检测到高版本积木，积木添加失败」就是给这类跨版本数据准备的。

**3）保存新增 ClassIn 老师账号限制**

- URL 同时带 `workId`、`courseCode`、`classInTeacherId`，且 `classInTeacherId === userStore.userId` 时，`saveWork` 直接返回 `{ state: false, code: WORK_LOCKED, message: "ClassIn老师账号不允许保存作品" }`；非自动保存时还会 toast 同一句话。

**4）作品比对补「收发参数一致判断」**

- 新增标记 `__broadcast_relation_match__`（判据：`params_config.data.message.matchType === FULL_MATCH` 且 `valueRange === "__broadcast_relation_match__"`）。对广播发送 / 接收积木（`self_broadcast*`、`self_listen*`、`received_broadcast` 等）按参数集合比对，结果分 `invalid` / `equivalent` / `default` 三态，用于比对界面标出「收发参数不一致」的位置。

### 用户可见影响

教师作品里可以右键把一组积木设为「禁止调整结构」，学生打开后这组积木带徽标、参数点不动、也不能拆结构；ClassIn 老师账号在该场景下不能保存作品。

---

## 六、1.8.44

### 资源

- `jsMain` `78b76173 → b2cb0b91`（+60 B）；`main-vendors` / `jsBase` / `jsCrcLibs` / 两个 CSS 全未变；归档页只差 main 一行。
- 主包里唯一的实质变化是懒加载 chunk 映射表：chunk `6062` 的哈希 `40df3c88 → c7e8993e`。

### 主要改动

把两个 chunk 都从 CDN 取回来比（各 ~4.8 KB，内容是 Sentry + 神策初始化模块）：

- 差异只有压缩器把 `l` / `u`、`g` / `w` 两组变量对调（`l().use(w,…)` ↔ `u().use(g,…)`），其余逐字相同；
- 文件末尾只有 `sourceMappingURL` 随哈希变化。

### 结论

**无功能改动**，属于「代码没怎么动、重新构建一次」的版本（版本号内嵌在模块 `4147` 的 `i8` 里）。

### 用户可见影响

无。

---

## 七、1.8.43

### 资源

- `jsMain` `61994d9c → 78b76173`（+1 010 B）。
- `cssMain` `732136cb → eee5ee97`（新增 2 个 module 类）。
- 两个懒加载 chunk（`8556`、`8662`）同步更新；`main-vendors` / `jsBase` / `jsCrcLibs` / `cssBase` 未变。

### 主要改动

**1）宿主可关闭「AI 生成图片」**

- `configStore` 新增字段 `disableAIImageGeneration`（默认 `false`），从宿主配置读取：`void 0 !== t.disableAIImageGeneration && configStore.update({ disableAIImageGeneration: Boolean(...) })`。
- 三处生效：
  - 舞台右键菜单：`menuButtons` 里过滤掉 `De.ol.AI`，非考试模式下也不再出现 AI 项；
  - 角色上传面板（`ActorUpLoadPanel`）与公共上传面板（`CommonUpLoadPanel`）加 `aiImageGenerationDisabled` 类，面板高度从 370px 收到 224px（pad）/ 168px；
  - CSS 配套：`.ActorUpLoadPanel_aiImageGenerationDisabled__j5BP9:not(.ActorUpLoadPanel_isExamCourse__NfxHR) .enter { height: 370px }` 及两条高度覆盖。

### 用户可见影响

接入方传 `disableAIImageGeneration: true` 后，编辑器里不再出现「AI 生成图片 / AI 绘画」入口，上传面板也随之变矮。默认行为不变。

---

## 八、1.8.42

### 资源

- `jsMain` `741f2ec7 → 61994d9c`，但**文件大小完全相同**（5 529 636 B）；`main-vendors` / `jsBase` / `jsCrcLibs` / 两个 CSS 未变；归档页只差 main 一行。

### 逐字节结论

直接按字节比较两个文件，只有 **9 个字节**不同：

```
模块 4147: e.exports={i8:"1.8.41"}  →  e.exports={i8:"1.8.42"}
文件末尾: //# sourceMappingURL=main.741f2ec7.js.map → main.61994d9c.js.map
```

除此之外，属性名 / 字符串字面量 / 中文文案全量差集都是 0 条。

### 用户可见影响

无。这是一个**只改了内嵌版本号后重新打包**的空版本。

---

## 九、1.8.41

### 资源

| 资源 | 变化 | 实质 |
| --- | --- | --- |
| `jsMain` | `8dd99294 → 741f2ec7`（+37 720 B） | 业务改动主体 |
| `main-vendors` | `7ca84589 → 3c44d641`（+544 B） | 内部库 `0.2.5-cc.2 → 0.2.6`、`1.5.41-cc.1 → 1.5.42`（定制分支回归正式版） |
| `jsBase` | `ff3612da → f158ddbf`（+606 B） | 字符串集合完全一致，属模块重排 |
| `cssMain` | `76c74976 → 732136cb` | 新增 2 个类（见下） |
| `jsCrcLibs` / `cssBase` | 未变 | — |

### 主要改动

**1）资源加载失败：换域名重试 + 上报**

- 新增映射表：`creation.codemao.cn` / `creation.bcmcdn.com` → `creation-retry.bcmcdn.com`；`static.codemao.cn` / `static.bcmcdn.com` → `static-retry.bcmcdn.com`；`kn-cdn.codemao.cn` → `kn-cdn-retry.bcmcdn.com`。
- 图片 `onerror` 时把 hostname 换成 retry 域名重试一次，并上报 `ResourceLoadFail`（同 URL 只报一次）。
- 音频播放失败 / 超时也纳入上报：`PLAY_FAIL` 报资源地址，`PLAY_TIMEOUT` 额外带「加载 N 秒超时」。

**2）BCM 0.27.2 → 0.27.3；教师作品的场景管理扩展**

- `workOptions` 新增 `blockedScenes`（屏蔽场景）、`teacherCreatedScenes`（老师建的场景）、`flyoutResident`（积木盒常驻）。
- 新增 `getBlockedScenes` / `getBlockedSceneEntityIds` / `hasBlockedScene` / `computedSceneSortDisabled` 等派生判断；当前场景被屏蔽时自动跳到第一个未屏蔽场景。
- SDK 方法表增删：新增 `cleanWorkOptions`、`initWorkOptions`、`initPlayerWorkOptions`、`getFlyoutResident`、`setFlyoutResident`、`getTeacherCreatedScenes`、`toggleBlockedMaterial`；移除 `removeSceneWorkOptions`、`setBlockedMaterial`。
- CSS 新增 `ScreenMoreMenu_disabledMenuItem`、`pc_disabledCheckbox` —— 屏幕「更多」菜单项与 PC 复选框的禁用态样式，对应「不可删 / 不可复制 / 不可排序」的场景项。

**3）步骤引导新增「朗读积木」**

- 引导步骤新增类型 `speak_block`：`startGuide` 时若首个步骤是 `tool_guide` + `speak_block` 且 `guideData.speakBlock === "on"`，调用 `BlinkInstance.setBlockSpeak(true)`，否则置 `false`；配合状态位 `isGuideSpeakEnabled` / `setSpeakBlock` / `updateBlockSpeakLayout`。

**4）SDK 表面扩充**

- `HandlerApi` 新增 `fetchBcm`：非浏览器 fetch 环境要传 `fetchBcm` 选项，否则报「当前环境不支持 fetch，请通过 fetchBcm 选项传入 BCM 获取函数」；失败报「获取 BCM 失败: …」。
- 新增 `getToolboxDisplayMode` / `setToolboxDisplayMode`（仅探月环境 + 老师作品可写，否则返回「设置积木盒显示模式失败, tanyueKN仅老师作品支持设置」）、`isShortBlockMode`。
- 新增断言「withBcmPropertyContext 不允许嵌套调用」。

### 用户可见影响

网络抖动时图片更容易自己恢复（换 retry 域名重试）；老师在作品里可以屏蔽场景、控制积木盒是否常驻；课程引导可以「边指边读」积木。

---

## 十、1.8.40

### 资源

- `jsMain` `c28ecd8a → 8dd99294`（+5 400 B）。
- `main-vendors` `0fbeb19b → 7ca84589`（+763 B）：内部库 `0.2.5 → 0.2.5-cc.2`、`1.5.41 → 1.5.41-cc.1`（两个定制分支），并新增能力标识 `bcmpet:chatEventV2`。
- `jsBase` / `jsCrcLibs` / 两个 CSS 未变。

### 主要改动

**1）硬件 AI 对话事件协议 V2**

- 新增流式事件名 `HARDWARE_KN_AI_CHAT_STREAM`（与原有 `HARDWARE_KN_AI_CHAT` 并存），新增处理器 `handleAiChatNativeEventV2`、音频就绪回调 `handleChatAudioReady2`；SDK 命令侧新增 `onChatEventV2`、`chatPlayAudio`。
- 对话状态新增 `thinking` / `chatting`；回答带分类 `chatAnswerCategory`（含「能力边界」等值）；用 `aiChatAnswerStartPromise` 等「answer-start」到达后再播音频，避免抢跑；新增计时埋点 `aiChatTiming`。

**2）AI 表情播放扩成三档**

- `playAiChatEmotionSync`（一次）、`playAiChatEmotionLoop`（循环）、新增 `playAiChatEmotionUntilEnd`（播到结束）；每个都带 `sdk bcmpet playAiChatEmotion* show/end/error` 的时间戳日志。
- 中止条件统一：`aiChatActive` 为假，或 `aiChatAbortController.signal.aborted` 为真，直接返回 `false`；循环 / 播到结束两种会在被打断时 resolve 一个 `{ kind: "preempt", eventName }`。

**3）新增出错视频**

- 新增 `chat_error.mp4`，与既有 `network_error.mp4`、`answer_*_start.mp4` 同属「AI 对话状态视频」；`SF` / `networkError` / `chatError` 决定播哪一个。

### 用户可见影响

硬件（途道 3 / bcmpet）上的 AI 对话，表情与语音现在跟回答节奏对齐：思考时有「思考」态、回答开始才出声、出错有单独的出错画面。

---

## 十一、纵向观察（1.8.40 – 1.8.47、1.8.55）

1. **主线是「让老师 / 课程方控制学生的编辑面」**：1.8.41 屏蔽场景与积木盒常驻 → 1.8.45 积木只读（禁止调整结构）→ 1.8.46 背包导入的函数复用 → 1.8.43 关掉 AI 生图。`shield`（已屏蔽）→ `deletable`（禁止删除）→ `block_readonly`（禁止调整结构）是同一条线上递进的三种粒度，且都只在老师作品里保留。
2. **可观测性从「客户端重试」走到「双通道上报」**：1.8.41 先做换域名重试 + `ResourceLoadFail`，1.8.46 直接把 `load_work` / `save_work` / `judge_result` / `qiniu_upload_failure` 双写进阿里云 SLS，1.8.51 之后再补 AI 辅导埋点 —— 一条从「能恢复」到「能复盘」的路径。
3. **发布节奏是「大改 → 空包 → 大改」**：1.8.41（+36.8 KB）之后是 1.8.42（只改版本号）、1.8.44（只换 chunk 哈希），中间夹着 1.8.43（+1 KB 小改）；1.8.46（+29.1 KB）之后 1.8.47 干脆没发出来。判读版本价值时，**文件体积与哈希数量比 commit 数量更靠谱**。
4. **1.8.55 是一次「收口」**：把 1.8.41 埋下的重试域名、白名单机制统一到一份远端配置（`domain_url_white_list.json`），同时把 App 下载引导从「远端 JSON 可配」简化成固定落地页 —— 都是减少一处远端依赖、增加一处集中配置。

---

## 附录：比对方法与已知局限

**方法**：仍按 `AGENTS.md`「比对两个版本的更新内容」的四步走 —— 先看 verdata 哈希定位资源，再抽「压缩器不会改的标识」（对象属性名 + 字符串字面量，每行一个）做 token 流 diff，最后落回「模块 + 语义」。这次额外沉淀了三条判据：

1. **判「空版本」用逐字节比较**。1.8.42 大小与 1.8.41 完全相同、token 流 0 个 hunk，直接 `zip` 两个文件找差异字节，一眼看到只有 `i8:"1.8.41"` → `"1.8.42"` 和 sourceMappingURL 共 9 个字节 —— 比任何 diff 都省事。
2. **懒加载 chunk 也能从 CDN 取**。`https://creation.bcmcdn.com/neko/web/release/static/js/<id>.<hash>.chunk.js` 直接可下；1.8.44 的主包只改了 chunk 映射表，实质改动全在 `6062` 里，不下 chunk 就只能得出「无变化」的结论。
3. **归档页的引用方式能判「抓取来源」**。`src="https://creation.bcmcdn.com/…"` + JS 动态插 CSS = 线上页面；`src="./static/…"` + `<link>` 直引 + 空的 retry script = 离线包 / 构建前模板。1.8.47 就是后者，这也是它整套产物对不上 CDN 的直接线索。

**局限**：

- **1.8.47 无法做代码级结论**：主包、vendors、base、cssBase 在 CDN 上都是 404，`web/static/css/main.a641ecdf.css` 里存的还是 OSS 的 `NoSuchKey` 报错 XML。这一版只能记为「未发布 / 已回滚」。
- 上游接口只给最新版本，**没有发布时间**，无法标注每个版本的日期与间隔。
- `main-vendors` 每次构建都会因模块编号平移而整体变哈希；只有出现具体版本串变化（如 `0.2.5-cc.2`、`1.5.41`、`0.6.0`）时才能判断依赖升级。
- `web/static/js/` 里只归档了 10 个 chunk，其余按需加载的模块（`static/js/*.chunk.js`）没有备份，chunk 内的改动可能漏检；需要时按上面第 2 条临时下载。

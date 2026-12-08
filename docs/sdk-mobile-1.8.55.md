# KittenN 移动端 SDK（tSDK）技术文档

> 版本锚点：**1.8.55**（`jsMain = ba301cef`）
> 代码来源：`web/static/js/main.ba301cef.js`（5,647,831 B）+ `web/static/js/main-vendors.c5476236.js`
> 结论均以这两个文件为准，标注「推断」的部分是语义还原而非字面证据。

---

## 0. TL;DR

你贴的那段「移动端 SDK 查找」在 1.8.55 里对应的是 **webpack 模块 `56767`**：

```js
// 源码里的真实形态（模块 56767 的开头）
56767: function (e, t, n) {
  "use strict";
  n.d(t, { $: function () { return ct } });   // ← 导出名就是 `$`
  ...
  ct = new st;                                // 模块末尾：单例
}
```

- `require(56767).$` → `ct`，一个 `st` 实例（继承 `EventEmitter`），**这就是「SDK 对象」**；
- `ct.sdk` → 原生注入的原始 `tSDK`（`init()` 之后才有值，`init` 之前是 `undefined`）；
- 你片段里的 `cacheEntry.$.sdk` 之所以成立，就是因为 `$` 是导出名、`sdk` 是实例字段；
- 但它**不是**「移动端专属」的查找 —— 全平台都是同一个模块、同一个单例。真正的移动端差异在 `ct.init()` 里的 `if (!__IS_MOBILE__)` 分支（安全区、设备信息、埋点）。
- `window.kn`（7 组 50 方法）与 `ct` **没有引用关系**，它是另一套「调试门面」，操作的是 `BcmInstance`／各 store，不是 `tSDK`。别把两者混为一谈。

---

## 1. 模块定位

### 1.1 精确定位

| 项 | 值 |
| --- | --- |
| webpack 模块 id | `56767`（1.8.52 / 1.8.53 / 1.8.54 / 1.8.55 四版一致） |
| 导出 | `$`（唯一的公开导出） |
| 模块体积 | ≈ 159 KB（427020 → 586083，含 11 个类） |
| 单例名 | `ct = new st`（模块最后一行） |
| 依赖的关键模块 | `62198`（协议层，见 §3）、`7282`（环境判定，见 §2.1）、`53710`（legacy 桥） |

模块的稳定特征串（换版本后用它重新定位，别写死 id）：

```text
n.d(t,{$:function(){return ct}})     ← 导出名
+ 同一模块内同时出现：initToolConfig / tSDK / hasNativeMethod
（可选）getLoadedWorkContext / finishToolConfig —— 1.8.53 才加入，可用来判版本区间
```

> ⚠️ webpack 模块号是构建产物，**会随模块增删漂移**。已知 1.8.52→1.8.55 未变；更早的 1.8.4x 里 `initToolConfig` 仍在但代码结构不同（没有 `finishToolConfig` / `getLoadedWorkContext`），不能照抄结论。

### 1.2 对象图

```
__webpack_require__(56767).$  ──►  ct（st 实例，EventEmitter）
                                     │
    ┌────────────────────────────────┼─────────────────────────────────┐
    │                                │                                 │
 .sdk（原生 tSDK）              .common  .audio  .audioStream      .deviceInfo / .trackInfo
    │                          .bcmpet  .recorder  .device          .inputResolve
    │                          .dialog  .file  .bluetooth           .userData
    │                          .account .network                     .loadedWorkContext
    │                                                                .loading / .initialized
    └── 由 §3.6 的 toolConfig 返回，命名空间：
        files / recorder / events / storage / device / audio /
        audioStream / dialog / tools / bluetooth / account /
        network / bcmpet / common / destroy

window.kn（独立门面，不经过 ct）
    ├── actor     → BcmInstance / SpritePanelStore
    ├── coding    → BlinkInstance
    ├── screen    → BcmHelpers / BcmInstance
    ├── runner    → runtimeStore
    ├── stage     → BcmInstance.stageSize / TheatreStore
    ├── variable  → BcmInstance
    └── settings  → ToolboxManagerStore / i18n
```

### 1.3 三个「SDK」不要搞混

| 名称 | 实质 | 拿法 |
| --- | --- | --- |
| `ct` | **适配层**单例：把 `tSDK` 包装成业务友好的方法（自动埋点、错误兜底、返回值归一） | `require(56767).$` |
| `tSDK` | **协议层**原始对象：方法返回 `{status, body}`，不吞异常 | `ct.sdk` |
| `cSDK` | 另一条产品线（consumerConfig）的产物，KittenN 不走这条 | 与本项目无关 |
| `window.kn` | **调试门面**：直接操作编辑器内部状态，不碰 tSDK | 探月环境自动挂载 / `?kn-sdk-debug` |

---

## 2. 启动链路：为什么需要「查找」

### 2.1 环境判定函数表（模块 7282）

这些短名在 bundle 里到处都是，先记住映射（`n(7282)` 的导出名 → 内部函数）：

| 导出 | 内部 | 判定 | 含义 |
| --- | --- | --- | --- |
| `pj` | `G()` | `/CodemaoTools/i.test(UA)` | **跑在编程猫 App 的 WebView 里**（移动端主路径） |
| `wL` | `b()` | UA 含 `codemao-application` 或 `cm-online-pc` | PC 客户端 |
| `WO` | `S()` | UA 含 `CodemaoLiveTeacherClient/` | 直播教师端 |
| `s` | `L()` | UA 含 iPod/iPod/iPhone 或 iPadOS 伪装 | iOS |
| `Dt` | `F()` | — | iPad / 平板（`hJ`=`D()` 是完整版判定，含大量机型白名单） |
| `vh` | `Ze()` | 从 UA 抓 `CodemaoTools/V?x.y.z` | **App 版本号**（字符串） |
| `zd` | `Se()` | `window.parent !== window.self` | **在 iframe 里**（含小程序 / 第三方容器） |
| `Wz` | `Ne()` | `origin` 含 `tanyue-kn.codemao.cn` | **探月产品线**（决定 `window.kn` 是否自动挂） |
| `XX` | `Ge()` | 上述 + 谷雨/考试 | 产品枚举 `ToolType` |
| `$W` | `qe()` | 见 §2.2 | **是否走 legacy SDK** |
| `r7` | `Xe()` | 读 URL query | 启动配置（signature/token/workId/...） |
| `M7` | `pe(a,b)` | 语义化版本比较 | 能力门 |

### 2.2 `isLegacySDK` 的真实公式

```js
// 7282.qe()
function qe() {
  var e = getUrlParams(location.href).is_native_sdk;
  return !(
    (pj() && (!zd() || false)) ||   // App 内且不在 iframe
    (wL() && e) ||                   // PC 客户端且 ?is_native_sdk
    isLiveClassroom()
  );
}
```

翻成人话：

| 场景 | 走哪条 |
| --- | --- |
| 编程猫 App WebView（`CodemaoTools`），非 iframe | **新协议** `toolConfig` |
| 编程猫 App 内嵌 iframe（小程序 / 第三方壳） | **legacy** `tp()`（老 postMessage 桥） |
| PC 客户端 + `?is_native_sdk=1` | **新协议** |
| PC 客户端不带参数 | **legacy** |
| 直播课堂 | **非 legacy**；若同时在 iframe 内则走 `iframeToolConfig`，否则 `toolConfig` |
| 纯浏览器 / 本地调试 | **legacy** |

### 2.3 三条初始化分支

```js
initToolConfig() {
  if (this.isLegacySDK) {
    return legacyToolConfig({ id: "NEKO", signature: "", methods: {...8 个} });
  }
  if (isInIframe()) {                       // 7282.zd()
    return iframeToolConfig({ id: "NEKO", signature: "", methods: {...9 个} });
  }
  return toolConfig({                        // 标准原生桥
    id: "NEKO", appId, apiEnv, signature, token, code,
    toolOptions: {
      type, on: e => console.info("onEvent: ", e),
      configuration: { language, stageType, playerType, toolMode, viewMode, usageScene, userRole },
      workId, fileUrl, courseUrl, sampleId, miaoCode
    },
    methods: {...9 个}
  });
}
```

三条路的差别：

| | legacy `tp()` | iframe `iframeToolConfig()` | 原生 `toolConfig()` |
| --- | --- | --- | --- |
| 传输 | `connectToParent` 握手 | `connectToParent` 握手（60s 超时） | 原生注入的 `Application` |
| 注入方法 | 8 个（无 `removeConfigurations`） | 9 个 | 9 个 |
| 能力面 | 大量降级：`recorder` 走浏览器录音、`audioStream` 走 `window.message` | 同上，另有 `browserRecorder` 兜底 | 全量 |
| 未实现方法的返回 | — | `{status: 3012 AsyncHandlerNotImplemented, body:{message:"Api not found, xxx"}}` | 由宿主决定 |

### 2.4 `init()` 时序（含移动端分支）

```
ct.init()
 ├─ 埋点 sdkInitStart
 ├─ initToolConfig()  → {status, body:{tSDK}}
 ├─ !ok(status) ⇒ console.error("Cannot finish toolConfig, result: ", r) 并直接 return
 ├─ this.sdk = body.tSDK
 ├─ new Ae/q/$/fe/at/me/ve/Ne/Me/K.U/ye(this.sdk)     // 11 个适配器
 ├─ if (!__IS_MOBILE__) 跳过下面 3 段：
 │    ├─ getWorkInfo()                                // common.getNewWorkMode + getCourseInfo
 │    ├─ sdk.device.getSafeAreaTopBarHeight()         // 状态 2000 时 setSafeArea（>0 则 -8）
 │    └─ tools.hasNativeMethod("device.getDeviceInfo")
 │         └─ sdk.device.getDeviceInfo() ⇒ this.deviceInfo / this.trackInfo
 ├─ 上报 app_name / app_version（直播端 / PC 端 / 移动端各一套）
 ├─ 注册 store 事件：SDK_PUSH_TRACK_INFO / DIALOG_CHANGE / GUIDANCE_FINISHED /
 │   AI_CHATBOT_VISIBLE_CHANGE / BCM_LOAD
 ├─ emit TOOLS_SDK_LOADED
 └─ this.initialized = true
```

应用侧（`main.js` 的启动函数 `rO()`）：

```js
await sdk.init();
window.__SDK_INITIALIZED__ = true;     // ← saveWork 的前置条件之一
initDevice(NATIVE);
on(AUTO_WORK_SAVE, …)                  // 自动保存 → emitEvent({name:"WORK", type:"SAVE", isAutoSave:true})
iOS: on(GET_MOBILE_AUDIO_PERMISSION, () => hasChanged && HandlerApi.saveWork())
```

> `saveWork` 的入口守卫是 `!this.loading && !isEmptyBcm && __SDK_INITIALIZED__`，三个条件任一不满足都会直接上报 `saveWorkError` 并返回。

---

## 3. 协议层（模块 62198 / 9198 / 17610 / 43408）

### 3.1 ToolType / ApiEnv

```js
ToolType: KITTEN, WOOD, COCO, ROKI, EXAMPLE, INTL_ROKI, NEKO, KN,
          TANYUE_KN, GUYU_KN, KN_PLAYER, EXAM_KN, SAIKAO_KN
ApiEnv:   DEVELOPMENT, TEST, TEST01..TEST06, STAGING, PRODUCTION
```

KittenN 的 `id` 固定是 `"NEKO"`，产品维度靠 `toolOptions.type`（`TANYUE_KN` / `GUYU_KN` / `EXAM_KN` / `KN`）。

### 3.2 Status 码表（完整，来自 9198）

| 码 | 名称 | 说明 |
| --- | --- | --- |
| 2000 | `Success` | 唯一成功值 |
| 3001 | `ParseReturnValueError` | 原生返回值解析失败 |
| 3002 | `TimeoutWaitingForNative` | 等原生超时 |
| 3003 | `Canceled` | 被取消 |
| 3004 | `Unknown` | 未知 |
| 3005 | `ConsumerConfigError` | consumerConfig 缺配置（"Missing tool configuration"） |
| 3006 | `ToolConfigError` | toolConfig 校验失败 |
| 3007 | `AppNotInitError` | 宿主未初始化 |
| 3008 | `AppInitiating` | 宿主启动中 |
| 3009 | `MsgChannelNotFound` | 通道不存在 |
| 3010 | `MsgChannelConnectError` | 通道连接失败 |
| 3011 | `AppHandshakeError` | 握手失败 |
| 3012 | `AsyncHandlerNotImplemented` | 异步方法未实现（iframe 降级常客） |
| 3013 | `SyncHandlerNotImplemented` | 同步方法未实现 |
| 3101 | `RecorderStartError` | 录音启动失败 |
| 3102 | `RecorderPermissionDenied` | 录音权限拒绝 |
| 3121 | `ReadFileError` | 读文件失败 |
| 3141–3144 | `StorageSet/Get/Remove/Clear…Error` | 存储四连 |
| 3161 | `LoadWorkError` | 加载作品失败 |
| 31611 | `LoadWorkNetworkError` | 网络断开 |
| 31612 | `LoadWorkTimeOutError` | 网络超时 |
| 31613 | `LoadWorkNotLoginError` | 登录态失效 |
| 31614 | `LoadWorkNotExistError` | 作品不存在 |
| 31615 | `LoadWorkPermissionError` | 没有作品权限 |
| 31616 | `LoadWorkDownloadError` | 作品下载失败，请重试 |
| 3162–3167 | `SaveWork / SetUserData / SetConfigs / SetMaterials / ExportWork / AddMaterials Error` | 写入类 |
| 3181 | `ProjectError` | 工程级错误 |
| 4000 | `IrresponsiveError` | 无响应 |
| 4001 / 4002 / 4003 | `Unauthorized / Forbidden / HttpError` | 鉴权与网络 |
| 7108 | `AudioRecognitionError` | 语音识别失败 |

```js
// 17610
ok(r)    => r && typeof r.status === "number" && r.status === 2000
error(r) => r && typeof r.status === "number" && r.status !== 2000
```

`contentMap`（31611–31616 的中文兜底文案）见 9198。

### 3.3 常量

```js
TOOLS_SYMBOL   = "CodemaoTools"      // 出现在 UA 里
TOOLS_PROTOCOL = "codemaotools:"     // 原生文件 URL 前缀（files.read 会据此走 native 读）
SyncInternalEventNames = { ConfigSDK: "CONFIG_SDK", SDKInitSuccess: "SDK_INIT_SUCCESS" }
```

### 3.4 `tSDK` 的组成（`toolConfig` 返回值）

```js
{ status: 2000, body: { tSDK: {
    destroy, files, recorder, events, storage,
    device, audio, audioStream, dialog, tools,
    bluetooth, account, network, bcmpet, common
} } }
```

`files` 是 `getFilesApi(application.files)` 的包装：`read` 遇到 `codemaotools:` 前缀先 `files.read` 转 `dataUrl` 再交给 URL 化实现；`events` 只有 `emit(e)`，会补 `target:{type:"Tool", id}`；`storage` 是原样透传。

iframe 版的 `tSDK` 用 `connectToParent` 拿到的父窗口对象重建，且有一批硬编码降级（例如 `recorder.startRecordTextAutoCheckPermission` 直接 `{status:2000, body:{}}`、`canRecord` 恒 `{enable:true}`）。**调试时如果看到「明明有录音却没声音」，先确认是不是走在 iframe 分支。**

---

## 4. 适配层 API 参考（`ct`）

### 4.0 通用约定

1. 除 `getSdk()/getUserData()/isLoading/getLoadedWorkContext()/hasNativeMethod()/setScrollTop()/onCustomEvent()/exit()/pushAiTutorGuide()/pushWorkNextStep()` 外，**全部是 `async`**。
2. 适配层会「吞掉」`status`：成功返回 `body`，失败返回 `false` / `undefined` / 空数组（各方法不同，下面逐个标注）。
3. 所有原生方法都做了 `?.` 空保护，因此 `init()` 失败后调用不会抛错，只会静默返回 `undefined` —— 这是排查「调了没反应」的第一嫌疑。
4. `this.sdk` 永远是「原始 tSDK」；`this.xxx` 是适配器。

### 4.1 根对象字段

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `sdk` | `tSDK \| undefined` | 原始协议对象 |
| `userData` | `object` | `setUserData` 传入 |
| `inputResolve` | `{resolve, validator}` | 输入框弹窗的回调槽 |
| `stageType` / `toolMode` / `hardwareMode` / `viewMode` / `playerType` | `string\|number` | 配置快照 |
| `loading` | `bool` | 作品加载中（`isLoading` getter） |
| `loadedWorkContext` | `{traceId}` | 最近一次成功加载的上下文 |
| `pendingLoadWork` | `{arg,resolve,reject,reporter,waitStage}` | 保存中排队的一次加载 |
| `deviceInfo` / `trackInfo` | `object` | 仅移动端且原生支持 `device.getDeviceInfo` 时存在 |
| `initialized` | `bool` | `init()` 走完为 `true` |

### 4.2 作品生命周期

| 方法 | 入参 | 返回 | 备注 |
| --- | --- | --- | --- |
| `init()` | — | `void` | 见 §2.4 |
| `loadWork(arg)` | `{type, workId, courseUrl, fileUrl, miaoCode, sampleId, toolType, disabledSave, workName, isCreateWork, loadMode, trigger_config_sdk, traceId}` | `void`（结果走事件） | `type` 决定分支；`toolType===KN_PLAYER` 转 `loadPlayerWork` |
| `loadEditorWork(arg, reporter?, skipGuard?)` | 同上 | `void` | 内部 6 段：precondition / wait_active_save / load_work_data / initialize_editor / editor_finalize / recovery_* |
| `loadPlayerWork(arg)` | `{type, workId, courseUrl, traceId}` | `void` | 播放器专用，会先停 BCM/播放器 |
| `saveWork(arg)` | `{workName?, traceId?}` | `{step_id}` 或 `WORK` 失败事件 | 守卫见 §2.4 |
| `exportWork(arg)` | — | `{}` | **空实现**，恒返回 `{}` |
| `addCloudData(traceId)` | `string` | `void` | 把 `public` 变量通过 `handler` 换 `cvId` 后回写并 `saveWork` |
| `enableAutoSave()` | — | `void` | `setDisabledAutoSave(false)` + 启动定时器 |
| `getLoadedWorkContext()` | — | `{traceId}` | 浅拷贝 |
| `emitLoadWorkEvent(result, ctx?)` | | `void` | 发 `{name:"WORK", value:{type:"LOAD", ...}}` |
| `flushPendingLoadWork()` | — | `Promise` | 保存结束后补跑排队的那次加载 |

`loadWork` 的 `type` 取值与埋点 `work_load_type`：

| `type` | 走的分支 | `work_load_type` |
| --- | --- | --- |
| `workId` | `loadWorkById` | `by_work_id` |
| `courseUrl` | `loadWorkByCourseCode` | `by_course_code` |
| `fileUrl` | `loadWorkByFileUrl` | `by_file_url` |
| `miaoCode` | `loadWorkByMiaoCode` | `by_miao_code` |
| `default` + `sampleId`（且非探月） | `loadWorkBySampleId` | `by_sample_id` |
| 其它 | `loadWorkByDefault` | `by_default_bcm` |

失败后的兜底顺序：`loadArchiveWork`（历史备份）→ `loadWorkByCourseCode(workInfo.code)` → `loadWorkByDefault` → 弹「无法打开作品」。

### 4.3 用户与鉴权

| 方法 | 入参 | 行为 |
| --- | --- | --- |
| `setUserData(u)` | `{userId?, token?, code?, ...}` | 存快照；有 `token` 则 `setToken` + 登录态广播 |
| `getTokenByCode(u)` | `{code}` | iOS(`iG()`) 走 `_b(code)`，否则 `m7(code)`，成功后写回 `Authorization` 与 `userData.token` |
| `setToken(t)` | `string` | 给 7 个 axios 实例塞 `Authorization`，广播 `USER_LOGIN_CHANGE`，再 `setDnsInterceptHeader()` |
| `setDnsInterceptHeader()` | — | 7 个实例统一 `__dns_intercept__ = "off"` |
| `getUserData()` | — | 快照 |
| `account.bindPhone(cb)` | `cb(success)` | 原生绑手机号，回调只给布尔 |

7 个 axios 实例：`creationRequest / aiRequest / commonRequest / openRequest / qiniuRequest / socketCvRequest / apiCodemaoRequest`。

### 4.4 配置下发

`setConfigurations(cfg)` 支持的字段（**全部已核对**）：

| 字段 | 落点 |
| --- | --- |
| `stageType` | `Number()` 后存 `this.stageType` |
| `viewMode` | `this.viewMode` |
| `toolMode` | `this.toolMode` + 由 `zj[toolMode].hardware_mode` 推 `hardwareMode` |
| `playerType` | `String()` 后存 |
| `isTanyueCourseAdmin` | `commonStore.setTanyueCourseAdmin` |
| `openCourseId` | `workStore.setOpenCourseId` |
| `courseInfo` | `workStore.setCourseInfo` |
| `leftBarItems` | `SidebarStore.setLeftBarItems` |
| `newWorkMode` | `workStore.setNewWorkMode` + 改 CSS 变量 `--header-height` |
| `currentWorkStep` | `workStore.setCurrentWorkStep`（NaN 忽略） |
| `bcmCompareParams` | `{bcmUrl, rule}` → `initBlockImageCache` → `setBcmCompareBlocksImage` |
| `disabledSaveWork` | `configStore.disabledSave` |
| `disableAIImageGeneration` | `configStore.disableAIImageGeneration` |
| `usageScene` | `usageSceneStore` + 上报 `product_name` |
| `userRole` | 同上 |

`removeConfigurations(keys)` 只支持 `usageScene` / `userRole` / `leftBarItems`，返回实际清掉的键数组。
`setMaterialConfigs()` 是**空实现**（保留签名）。

### 4.5 事件

**上行（Web → 宿主）** 只有 8 个 `name`：

`WORK`、`UI`、`PLAYER`、`JUDGE_RESULT`、`AI_CHATBOT`、`CODELAB_SAVE_WORK`、`GUYU_SAVE_WORK`、`REMAKE_WORK`

```js
ct.emitEvent({ name: "UI", value: { type: "BUTTON", button: "EXIT" } });
// 内部：__SHOW_SDK_LOG__ && console.info("emitEvent:", e)
//       → 埋点 tools_sdk_emit_event → this.sdk.events.emit(e)
```

`UI` 通道已出现的 `type`（14 个）：
`BUTTON`、`LOAD`、`SAVE`、`VISIBLE_CHANGE`、`HAS_VIRTUAL_KEY_BOARD`、`GET_STAGE_SIDE_POSITION_X`、`XUEBAN_MOVE`、`GET_RECORD_ENABLE`、`GET_CAMERA_STATUS`、`GET_TOOLS_PAGE_VISIBLE`、`GET_PC_CLIENT_PERMISSION`、`AI_TUTOR_GUIDE`、`WORK_NEXT_STEP`、`REMAKE_WORK`

`WORK` 的 `value.type` 只有 `LOAD` / `SAVE`；`PLAYER` 目前只见到 `HAS_VIRTUAL_KEY_BOARD`。

**下行（宿主 → Web）65 个**，由 `onMessage()` 路由到 `Ge[name]` 表：

```
completeText, receiveSound, receiveTilt, appLifecycle, workLifecycle, softKeyboardChanged,
bcm_compare, blocks_category_type, high_light_blocks, cancel_high_light_blocks,
workspace_json_contain_text, checkBlockType, getBlockCount, getTargetIframe, runnerStage,
select_entity, changeTheatre, bcm_rule_compare, load_rule_sdk, last_work_change_time,
showSdkVersionLogDialog, nativeEvent, peripheral, notification, disconnect, permissionState,
get_screen_shot, getBcmChangeState, startGuide, closeGuide, getGuidanceFinished,
getCurrentGuidanceStep, playGuideBgm, stopGuideBgm, showBackPackPage, hideBackPackPage,
openHistoryBackupDialog, startScreenshot, endScreenshot, aiCameraAvailable,
checkWorkSaveEnable, aiChatbotSetVisible, aiChatbotClearMessage, setNewWorkModeImVisible,
setNewWorkModeTagText, getNewWorkModeImWidth, getNewWorkModeImPosition, getNekoRuntimeStatus,
getAiTutorStatus, setNewWorkMode, setSafeAreaTopBarHeight, webviewSizeChanged,
pcClientPermission, quitFullScreen, recordEnable, toolsPageVisible, getCurrentWorkUrl,
bcmCompareImageUpload, bcmCompareUploadProgress, cameraStatus, trackInfo, bcmpet.exit,
tipsButtonClick, loadWorkSuccessWithoutLoading, getDeviceInUse
```

`onMessage` 会把这些**同步转发到事件总线**：

```js
r("appLifecycle", lifecycle, value)   // r === ct.emit
ct.on("appLifecycle", (lifecycle) => { ... })   // 推荐订阅方式，见 §7.5
```

播放器侧另有 4 个：`setPlayerUI`、`resetPlayer`、`enableVirtualKeyBoardBtn`、`startWork`。

### 4.6 `device`

| 方法 | 原生 | 返回 |
| --- | --- | --- |
| `setOrientation(v)` | `device.setInterfaceOrientation` | 原生原样 |
| `enableTiltDetection()` / `disableTiltDetection()` | 同名 | 原生原样 |
| `enableInputPerformActionMenu()` / `disable…()` | 同名 | 原生原样 |
| `getCameraPermission()` | 同名 | `{status, body}` |
| `getDeviceInfo()` | 同名 | `{status, body:{appName, appVersion, trackInfo:{cpu_cores, cpu_max_freq_mhz, ram_gb, gpu_performance_level, is_pad}}}` |
| `writeText(v)` / `readText()` | 同名 | 原生原样 |
| `isWebViewRenderGone()` | 同名 | — |
| `getNetworkState()` | 同名 | — |
| `getCameraStatus(p)` / `getCameraStatusAsync(p)` | 同名 | 直播课堂用 Async 版 |

### 4.7 `bluetooth`

| 方法 | 说明 |
| --- | --- |
| `getPermissionState()` | 权限态；失败返回 `false` |
| `discover({localNames, services})` | `services` 自动转大写 |
| `isConnect({serviceUuid, localName, systemAutoConnectIfNeed})` | 兼容旧版可选方法 |
| `connect({peripheralId, localName, modifyMtu?})` | 名含 `Kitten:bit` 且 `yP()` 为真时自动塞 `modifyMtu=180` |
| `disconnect / stopDiscover / read / readRssi / gotoSystemSettings` | 透传，失败 `false` |
| `write(data)` | 失败 `console.error("sdk write error")` + `false` |
| `enableNotifications(t)` | iOS 上不 `await`（同步触发） |

### 4.8 `recorder`

| 方法 | 说明 |
| --- | --- |
| `startRecordAutoCheckPermission(opts)` | 成功返回 `body` 且缓存到 `recordResult` |
| `startRecord(opts)` | `Promise` 包装，成功 resolve |
| `stopRecord()` | 停止 + 清埋点 |
| `canRecord()` | 失败兜底 `{enable:true}` |
| `getRecordResult()` | 上一次结果 |
| `getPermissionWithoutRejectDialog()` / `getMicPermission()` | 静默取权限（后者会先广播 `GET_MOBILE_AUDIO_PERMISSION`） |
| `enableVoiceDetection()` / `disableVoiceDetection()` | 人声检测 |
| `getRecordTextPermission()` / `startRecordTextAutoCheckPermission({language})` / `stopRecordText()` | 语音转文字 |

### 4.9 `files`

文件域有一个隐式约定：`this.fileStorageDir` 懒加载（`files.getStorageDir()`），所有相对路径最终拼成 `"${dir}/${name}"`。

| 方法 | 原生 | 返回 |
| --- | --- | --- |
| `writeFile(name, data)` | `files.write({url, data})` | — |
| `readFile(name, useDir=true)` | `files.readNative({url})` | `{status,body}` |
| `read(url)` | `files.read({url})` | `body.data` |
| `fileExists(name)` | `files.fileExists({url})` | bool |
| `deleteFile(name)` | `files.deleteFilesAtPath({urls:[...]})` | — |
| `selectImage(opts)` | `files.selectImage` | `body.files` |
| `addImages(type, stageSize)` / `addAiImage(...)` / `addCameraImage(...)` | 同名 | 原生原样（`addCameraImage` 额外埋点 `add_camera_image`） |
| `copyMediaPipeFiles()` | 同名（camelCase 小写 `copyMediaPipeFiles`） | — |

### 4.10 `network`

| 方法 | 说明 |
| --- | --- |
| `hasJsonFetch()` / `hasFileUpload()` | 先 `pj()` 再看 `hasNativeMethod("network.xxx")` |
| `jsonFetch({url, method, headers, body})` | 原生返回 `status===2000` 才认为成功；大量 `jsonFetchStart/Success/Error` 日志 |
| `fileUpload(cfg)` | 同结构，成功路径会发 `events.emit` |

### 4.11 `dialog`

| 方法 | 行为 |
| --- | --- |
| `openInputDialog(payload, validator?)` | 隐藏侧栏 + 关闭事件转发，返回 `Promise`（结果回填 `inputResolve`） |
| `openInputDialogWithConfig(cfg, validator?)` | 同上 |
| `openInputDialogWithConfigArray(cfg, validator?)` | 同上 |
| `openListEditorDialog(cfg)` | 返回 `body` |
| `openWebBrowserWithConfig(cfg)` | 透传，无 `await` |
| `showToast(cfg)` | 透传 |

校验器签名：`validator(text, type?, typeArray?) => {state, errorText}`。

### 4.12 `audio` / `audioStream`

`audio.play({id, url, needProgress, timeout, callback})`：

- `timeout` 到期先 `stop({id})`，再回调 `{id, status: 3 (PLAY_TIMEOUT), progress:"100"}`；
- 进度监听：原生用 `audio:progress`，iframe 用 `message`；
- 状态枚举（模块 79353）：`PLAY_ING=0, PLAY_END=1, PLAY_FAIL=2, PLAY_TIMEOUT=3`；
- `PLAY_FAIL` 会 toast「声音资源加载失败」并把 `progress` 置 `"100"`。

`audio.stop({id})` / `stopAll()` / `editAudio(cfg)`。

`audioStream` 全部是 `ok ? body : false` 的形态：`playAudioCache`、`openSocket`、`sendMessage`、`closeSocket`、`playAudio`、`stopAudio`、`stopTask`、`stopAllTasks`。
回调注册：`onChatMessage(id, fn)` / `onPlayerMessage(id, fn)`（`fn` 为空即注销）。

### 4.13 `bcmpet`（AI 表情 / 语音对话）

这是移动端硬件（桃桃三号 tudao3）最核心的一块。

| 方法 | 说明 |
| --- | --- |
| `hasTudao3()` | `BcmInstance.extension` 含 `tudao3` 或 `toolMode === "tudao3"` |
| `isSupported()` | `tools.hasNativeMethod("bcmpet.setEmotionConfig")` |
| `setEmotionConfig({placeholderImg, defaultEmotion, muted})` | 失败仅 `console.error` |
| `showEmotion(e)` / `showEmotionUntilDone(e)` / `hide()` | `hide` 在「正在听关键词」或「AI 对话中」会被拦截 |
| `setKeywordConfig(cfg)` / `getKeywordConfig()` / `loadKeywordConfig()` | 关键词唤醒配置 |
| `hearStart()` / `hearStop()` | 开/关关键词监听；失败 toast「关键字识别开启失败，请稍后重试」 |
| `startAiChat(opts)` / `stopAiChat()` | 完整对话会话（含唤醒表情、`AbortController`、马达复位） |
| `chatStart(opts)` / `chatPlayAudio(cfg)` / `chatEnd()` | 对话三段式 |
| `handleAiChatNativeEvent(V2)` | 解析原生事件：`record_finish` / `audio_ready` / `completed` / `error` / `exit` / `answer_category` / `idle_hint_timeout` / `idle_exit_timeout` |

情绪 → 预置动作（`oe` 表，中文类别 → 情绪键）：

```
知识问答 → confident     情绪表达 → warm      正向鼓励 → encourage
趣味互动 → playful       能力边界 → awkward   规范提醒 → serious
```

每个情绪对应 `{vibration: [[x, y, strength], ...]}` 序列（`playAiChatEmotion*` 会通过 `getHardware("tudao3").runAiChatMotorSegments` 播放）。

### 4.14 `tools` / 其它根方法

| 方法 | 说明 |
| --- | --- |
| `hasNativeMethod(name)` | 透传 `sdk.tools.hasNativeMethod` |
| `setScrollTop(v)` | 透传 |
| `emitEvent(e)` | 见 §4.5 |
| `onMessage(m)` / `onPlayerMessage(m)` | 宿主消息入口（不要自己调用） |
| `exit()` | `UI/BUTTON/EXIT` |
| `onCustomEvent(button)` | `UI/BUTTON/{button}` |
| `getStageSidePositionX()` | 读 `#SideBar` / `#NekoFoldPanel` 的 `right`，发 `UI/GET_STAGE_SIDE_POSITION_X` |
| `getStageSideNextPositionX(left)` | 发 `UI/XUEBAN_MOVE`（`duration:300`） |
| `GuyuSaveWork(v)` / `CodeLabSaveWork(v)` / `remakeWork()` | 发对应上行事件 |
| `getPcClientPermission(perm)` | 版本门 + `Promise.race`（2s 超时默认放行） |
| `getRecordEnable()` | `UI/GET_RECORD_ENABLE`，1s 超时默认 `{enable:true}` |
| `getCameraEnable(priority?)` | 原生 `device.getCameraStatus(Async)`；非 App 走事件，1s 超时 |
| `getToolsPageVisible(def=true)` | 原生 `common.getToolsPageVisible`，否则走事件 1s 超时 |
| `getCreateStartTime()` | `syncInternal.getCreateStartTime`，1s 超时 |
| `pushAiTutorGuide(visible)` / `pushWorkNextStep()` | `UI/AI_TUTOR_GUIDE` / `UI/WORK_NEXT_STEP` |
| `getWorkInfo()` | `common.getNewWorkMode()` + `common.getCourseInfo()` 写 store |
| `autoSaveWorkByCourseUrl(...)` | 课程作品「不落库保存」分支 |

---

## 5. 能力探测

### 5.1 `hasNativeMethod` 实际被查询的 22 个方法名

```
audio.editAudio                      audioStream.openSocket
bcmpet.setEmotionConfig              bluetooth.getPermissionState
bluetooth.isConnect                  common.getToolsPageVisible
device.getCameraPermission           device.getDeviceInfo
device.getNetworkState               device.isWebViewRenderGone
device.readText                      device.writeText
dialog.openInputDialogWithConfigArray  dialog.openListEditorDialog
dialog.openWebBrowserWithConfig      files.addCameraImage
files.getStorageDir                  network.fileUpload
network.jsonFetch                    recorder.getRecordTextPermission
recorder.startRecordAutoCheckPermission  syncInternal.getCreateStartTime
```

用法固定：**先 `pj()` 判断在 App 内，再问原生有没有这个方法，再决定降级路径。**

### 5.2 版本门（移动端专属能力）

| 导出 | 表达式 | 用途 |
| --- | --- | --- |
| `yP` | `pj() && ((iOS && ver>=3.18.1) || (Android && ver>=2.10.1))` | 蓝牙 `modifyMtu` |
| `MF` | `(Android && ver>=3.1.0) || ((iOS\|Pad) && ver>=3.24.0)` | 生命周期清理 |
| `pP` | `pj() && ((Android && ver>=3.3.0) || ver>=3.26.0)` | 新能力（未在 SDK 层直接引用） |
| `UB`/`Dt`/`s` + `vh()` | — | 组合出上面三条 |

`vh()` 取的是 UA 里 `CodemaoTools/Vx.y.z`，拿不到就返回 `undefined`（版本门一律不通过）。

---

## 6. 移动端差异表

| 维度 | App WebView（`pj()`） | PC 客户端 | 浏览器 / 本地 |
| --- | --- | --- | --- |
| SDK 模式 | 新协议（iframe 内则 legacy） | `?is_native_sdk` 决定 | legacy |
| `ct.sdk` 能力 | 全量（受 App 版本限制） | 全量 | 大量 3012 |
| 安全区 | `device.getSafeAreaTopBarHeight` + `setSafeArea(h-8)` | 无 | 无 |
| `deviceInfo`/`trackInfo` | 有（`device.getDeviceInfo` 支持时） | 无 | 无 |
| 录音 | 原生 recorder + 权限弹窗 | 原生 | 浏览器 `getUserMedia` |
| 音频进度 | `audio:progress` | 同 | `message` |
| 蓝牙 | 原生 BLE | Chrome Web Bluetooth | Web Bluetooth |
| 键盘/尺寸 | `webviewSizeChanged`、`softKeyboardChanged` | — | — |
| `window.kn` | 探月产品线默认挂 | 仅 `?kn-sdk-debug` | 仅 `?kn-sdk-debug` |
| vConsole | `env=dev/test` 自动 | 无 | 无 |

`__IS_MOBILE__` / `__IS_PC__` / `__IS_PAD__` / `__PLATFORM_OVERRIDE__` 是**归档页内联脚本注入的全局量**，不是 UA 实时判断；`?ver=` 版本穿越时它们来自对应版本的 html。

---

## 7. 运行时定位手册（回答「怎么找这个 SDK」）

### 7.1 方法 A：`window.kn`（最省事，但能力有限）

```js
// 条件：(7282.Wz() /* 探月 origin */) || location.search 含 kn-sdk-debug
kn.actor.getActor({ current: true });
kn.runner.start();
kn.settings.setLanguage({ language: "en" });
```

它不是 SDK，**没有** `loadWork/saveWork/emitEvent`，也拿不到 `tSDK`。

### 7.2 方法 B：抓 `__webpack_require__` → 56767

```js
const reqs = [];
(window.webpackChunkneko = window.webpackChunkneko || [])
  .push([["__probe__"], {}, (r) => { reqs.push(r); }]);

// ⚠️ 4 个 entry 各自带一份 runtime，回调会依次执行 4 次
// 顺序：main → main-vendors → crc_libs → base（后装的 push 链式调用前一个）
const req = reqs.find((r) => r.m && "56767" in r.m);   // 取能解析 56767 的那个（main）

const mod = req(56767);        // {$: ct}
const ct = mod.$;              // 适配层单例
const tSDK = ct.sdk;           // 原始协议对象（init 前为 undefined）
```

为什么不能直接 `let req; push(..., r => req = r)`：runtime 的 `push` 是**链式**的（`n.push = t.bind(null, n.push.bind(n))`，`t` 里先执行自己的 `s(__webpack_require__)`、再调 `t(n)` 把请求传给上一个 runtime），所以最后一个回调会把 `req` 覆盖成 `base.js` 的 require —— 而 `base` 的模块表里没有 `56767`，`req(56767)` 会直接抛错。

同理，**必须在 `main.js` 执行完之后注入**脚本；页面里的加载顺序是 `base → crc_libs → main-vendors → main`。

### 7.3 方法 C：按源码特征扫描（版本无关，推荐）

模块号会漂，但属性名不会（压缩器不动对象键）。**先扫工厂源码，再 require，避免执行未知模块**：

```js
function findSdkModule(req) {
  const ids = Object.keys(req.m);              // 全部模块工厂
  return ids.find((id) => {
    try {
      const src = Function.prototype.toString.call(req.m[id]);
      return src.includes("initToolConfig") && src.includes("tSDK") && src.includes("hasNativeMethod");
    } catch { return false; }
  });
}

const reqs = [];
window.webpackChunkneko.push([["__probe__"], {}, (r) => reqs.push(r)]);
const req = reqs.find((r) => r.m && findSdkModule(r));   // 直接挑「包含 SDK 模块」的那个 runtime
const id = findSdkModule(req);      // 1.8.55 → "56767"
const ct = req(id).$;
```

### 7.4 方法 D：你原片段的正解

```js
// 原片段（伪代码）
// if (!isPC()) { try { const cacheEntry = webpackReq(id); if (cacheEntry.$.sdk) { log("sdk", sdk, id) } } catch(e){} }
```

三个修正点：

1. **不要靠 `.sdk` 判断命中** —— `ct.sdk` 在 `init()` 完成前是 `undefined`，SDK 没起来时扫描会全部落空。改用 `typeof m.$.initToolConfig === "function"`。
2. **不要遍历所有模块并执行** —— 会触发大量副作用（注册 store、建定时器、起请求）。按 §7.3 先读源码字符串过滤。
3. **`!isPC()` 不是关键条件** —— 全平台都是同一个模块，移动端只是多了 `__IS_MOBILE__` 分支。真要按端区分，用 `pj()`（App WebView）而不是 `!isPC()`。

稳定的探针写法：

```js
const isAdapter = (m) =>
  m && m.$ && typeof m.$.initToolConfig === "function" &&
  typeof m.$.hasNativeMethod === "function" && "sdk" in m.$;

// 已初始化的情况下，最快：扫缓存（不存在副作用）
for (const id of Object.keys(req.m)) {
  let m; try { m = req(id); } catch { continue; }
  if (isAdapter(m)) { console.log("sdk module:", id, m.$.sdk); break; }
}
```

### 7.5 方法 E：用事件总线旁路

`ct` 是 `EventEmitter`（基类 `n(68041)`），宿主消息会被 `emit` 到它上面：

```js
ct.on("appLifecycle", (lifecycle, value) => {
  // lifecycle: start/stop/visible/destroy/videoRecord...
});
ct.on("workLifecycle", (v) => {});
```

适合做「不改代码的旁路监听」（比如进后台自动暂停录音）。

### 7.6 已知陷阱

| 现象 | 原因 |
| --- | --- |
| `req(id)` 报 `Cannot read properties of undefined` | 该模块属于懒加载 chunk，尚未 `n.e(xxx)` 加载 |
| `ct.sdk === undefined` | `init()` 未完成 / `initToolConfig` 返回非 2000 |
| 调了方法没反应、也不报错 | 适配层 `?.` 把 `undefined` 吃掉了，见 §4.0 |
| iframe 里能力大面积 3012 | 走了 `iframeToolConfig`，很多方法只有桩实现 |
| 移动端拿不到 `deviceInfo` | App 版本不支持 `device.getDeviceInfo`，`hasNativeMethod` 返回 false |
| 改了 `window.kn` 却发现不影响 SDK | 两者无引用关系（§1.3） |

---

## 8. 调试面板与参数生成器

### 8.1 面板（`?kn-sdk-debug`）

- 右下角小圆点 → 浮层，可拖拽，`✕` 收起；
- 结构：接口下拉（7 组）→ 方法下拉 → 参数文本域 → `📋 复制` → 结果区（状态 / 耗时 / JSON）；
- 执行：`eval("(async () => { return " + 模板 + "; })()")`，**要求返回值是对象且含 `success` 字段**，否则抛「结果不符合预期」；
- 参数模板由 `handleResetCallTemplate` 生成：`await kn.<group>.<method>(<随机参数>)`，随机参数来自模块 `14318` 的 `U(window.kn)`。

### 8.2 `window.kn` 全表（7 组 / **50** 方法）

| 组 | 方法（label） |
| --- | --- |
| **actor** 角色管理（10） | `getActor` 获取角色 · `switchActor` 切换角色 · `createActor` 创建角色 · `updateActorProperty` 修改角色属性 · `removeActor` 删除角色 · `addActorStyles` 添加角色造型 · `switchActorStyle` 切换角色造型 · `updateActorStyleCenterPoint` 修改角色造型中心点 · `sortActorStyles` 重新排序角色造型 · `removeActorStyle` 删除角色造型 |
| **coding** 编程管理（7） | `undo` 撤销 · `redo` 重做 · `tidyBlocks` 整理积木 · `removeAllBlocks` 删除所有积木 · `addGlobalComments` 添加全局注释 · `getWorkspaceCode` 获取工作区代码 · `codeToWorkspace` 写入代码到工作区 |
| **screen** 屏幕管理（14） | `getAllScreens` · `getScreen` · `sortScreens` · `createScreen` · `switchScreen` · `removeScreen` · `getCurrentSelectedEntity` · `switchEntity` · `sortActors` · `setBackgroundVisible` · `addBackgroundStyles` · `switchBackgroundStyle` · `sortBackgroundStyles` · `removeBackgroundStyle` |
| **runner** 运行管理（3） | `start` 运行作品 · `stop` 停止运行 · `isRunning` 是否运行中 |
| **stage** 舞台管理（6） | `getStageType` · `getStageSize` · `isMeshVisible` · `setMeshVisible` · `isFullscreen` · `setFullscreen` |
| **variable** 变量管理（4） | `getVariables` · `addVariable` · `removeVariable` · `updateVariable` |
| **settings** 设置管理（6） | `getToolboxDisplayMode` · `setToolboxDisplayMode` · `isShortBlockMode` · `setShortBlockMode` · `getLanguage` · `setLanguage` |

> 此前文档写的「40 方法」是低估，实际 50。

### 8.3 返回结构（`WD`）

```js
{ success: true,  message: "执行成功", code: 0, data, timestamp }
{ success: false, message, code: 1 /*EXECUTION_FAILED*/ | 2 /*INVALID_PARAMS*/, data: {}, timestamp }
```

构造器只有 4 个：`success(data, msg?)` / `error(msg, code?, data?)` / `invalidParamsError(msg?)` / `toolExecutionFailedError(msg?)`。

### 8.4 参数生成器（模块 14318）

`U(kn)` 返回一张 `paramsKey → () => Promise<args[]>` 的表，用编辑器真实状态造随机参数，例如：

```js
CREATE_ACTOR_PARAMS: () => [{
  name: "NewActor_" + rnd(1,999),
  position: { x: rnd(-200,200), y: rnd(-150,150) },
  rotation: rnd(0,360), scale: rnd(50,150), visible: true,
  styles: [{ url: randomFrom(4 张内置 png) }]
}]
```

`GET_ACTOR_PARAMS` 会先在当前屏幕里随机挑一个角色，再随机选 `{current:true} | {actorId} | {actorName}` 三种寻址方式之一 —— 这也是 `kn.actor.*` 的通用参数约定。

---

## 9. 版本演进（SDK 相关，1.8.40 → 1.8.55）

| 版本 | SDK 侧变化 |
| --- | --- |
| 1.8.55 | SDK 域名白名单改为「内置表 + 远端 `domain_url_white_list.json`（`sdk_url_whitelist` / `sdk_url_origin_whitelist`）」；**启动先 `await` 白名单再判 `Sg()` 决定是否初始化工具 SDK** |
| 1.8.43 | 新增 `configStore.disableAIImageGeneration`（宿主配置下发） |
| 1.8.41 | SDK 新增 `fetchBcm` / `getToolboxDisplayMode` / `setToolboxDisplayMode` |
| 1.8.40 | AI 对话事件协议 V2：`HARDWARE_KN_AI_CHAT_STREAM`、`handleAiChatNativeEventV2`、`onChatEventV2`、`chatPlayAudio`、`thinking/chatting` 时序、`chatAnswerCategory` |

补充：`Sg()`（`7282.W`）判定「当前 origin 是否在 SDK 白名单内」，白名单由 `_ = "https://creation.codemao.cn/neko/config/domain_url_white_list.json"` 远端拉取，取不到时 `console.error("加载 SDK 域名白名单配置失败", e)` 并回落到内置列表。

---

## 10. 附录

### 10.1 关键模块号（1.8.55）

| 模块 | 内容 |
| --- | --- |
| `56767` | ★ SDK 适配层（`ct`，导出 `$`），11 个类 |
| `62198` | 协议层：`toolConfig` / `iframeToolConfig` / `Status` 组装（在 `main-vendors`） |
| `53710` | legacy 桥 `tp()`（在 `main-vendors`） |
| `9198` | `Status` / `ToolType` / `ApiEnv` / `TOOLS_SYMBOL` |
| `17610` | `ok()` / `error()` |
| `43408` | `getEventsApi` |
| `29806` | `getFilesApi` |
| `68041` | `EventEmitter` 基类 |
| `48761` | `window.kn` 接口定义表（7 组 50 方法） |
| `14318` | `window.kn` 随机参数生成器 |
| `28876` | 调试面板 hook（`useDebugger`） |
| `7282` | 环境判定（`pj/wL/zd/Wz/$W/hJ/vh/M7/…`） |

### 10.2 grep 速查

```bash
# 找适配层
grep -o '[0-9]\{4,6\}:function(e,t,n){[^}]\{0,40\}\$:function(){return ct}' web/static/js/main.*.js

# 找协议层
grep -o 'tSDK:{destroy' web/static/js/main-vendors.*.js

# 找调试门面
grep -o 'kn-sdk-debug' web/static/js/main.*.js
grep -o 'window.kn=' web/static/js/main.*.js
```

### 10.3 术语

| 术语 | 含义 |
| --- | --- |
| tSDK | 原生注入的协议对象，方法返回 `{status, body}` |
| 适配层 / `ct` | 对 tSDK 的业务封装，吞 status、加埋点、做兜底 |
| legacy | 老壳 postMessage 桥，能力最弱 |
| iframe 模式 | `window.parent !== window.self`，走 `connectToParent` |
| 探月 | `tanyue-kn.codemao.cn`，会自动挂 `window.kn` |
| tudao3 | 桃桃三号硬件，AI 表情/马达/关键词唤醒的载体 |

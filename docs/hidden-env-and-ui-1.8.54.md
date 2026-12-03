# 1.8.54 特殊环境与隐藏界面清单

> 扫描对象：`web/static/js/main.41ac6fd8.js`（1.8.54 主包，5.6 MB）、`main-vendors`、`web/loader.js`、`web/launcher.config.js`。
> 判定口径：凡「由 URL 参数 / localStorage / 宿主环境 / 全局变量」触发，且在正常界面上没有明显入口的东西，都算「特殊环境」或「隐藏界面」。
> 所有名字都可在包内直接检索复核。

## 0. 摘要（值得先知道的四条）

1. **`window.kn` 在探月环境里是默认就挂上的**，不需要任何参数——`vC()` 的条件是 `product==='探月' || location.search 含 kn-sdk-debug`。它暴露 `{actor, coding, screen, runner, stage, variable, settings}` 七组内部 API。
2. **`?kn-sdk-debug` 会额外渲染一个可拖拽的「接口调试面板」**：下拉选接口/方法、写参数、`eval` 执行、显示 status/response/duration，还能拖拽改高度、复制参数。
3. **`?__CODE_BLOCK_DEBUG__` 会把三个隐藏全局挂出来**：`window.vfs`、`window.workspace2Code`、`window.code2Workspace`（虚拟文件系统 + 积木↔代码互转）。
4. **`?env=development` + 移动端 = 自动挂 vConsole**（`ib()` 判定 dev/test 环境、`__IS_MOBILE__` 为真时动态加载 chunk 7903）。

---

## 1. 环境矩阵

### 1.1 env 判定链路（`_F()`）

```
1. <meta name="environment" content="...">  → 非 "__ENVIRONMENT__"/"undefined" 就直接用
2. 否则看 hostname：dev* → development；test* → test；staging* → staging
3. 否则 .codemao.cn / .nct-test.com 结尾 → production
4. 其余 → development
```

> 本地启动器会把这个 meta 写成 `?env=` 的值（`loader.js` 第 115 行），所以 **`?env=development` 会同时改变 meta、全部接口域名和 vConsole 开关**。

### 1.2 域名映射（`i()` 解析出 env 后按 switch 拼）

| env 输入 | 前缀 | 后端 | 创作 API | AI 服务 | 小程序 appid |
| --- | --- | --- | --- | --- | --- |
| `dev` / 默认 | `dev-` | `backend-dev.codemao.cn` | `dev-api-creation` | `dev-cr-aichat` | `wxf814886ad9d5a53a` |
| `test` / `test01`~`test05` / `press` / `pressure` | `test-` | `test-api.codemao.cn` | `test-api-creation` | `test-cr-aichat` | `wx53db42b59b9030d6` |
| `staging` | `staging-` | `backend-test.codemao.cn` | `staging-api-creation` | `staging-cr-aichat` | `wx53db42b59b9030d6` |
| `prod` / `production` | 空 | `api.codemao.cn` | `api-creation` | `cr-aichat` | `wx239004167e279c9b` |

`passion / pressure / test01~05` 这些别名在设计器里是隐藏的，只有测试同学会用。

### 1.3 其它按 hostname 分支的隐藏逻辑

- `mB()`：`localhost` 或 IP → 回落到 `http://<host>:3001`；`dev-*`/`test1-*`/`test2-*`/`test3~6-*`/`staging-*` 分别映射到对应的 `*-kn.codemao.cn`。
- `Qe()`：hostname 含 `codelab.codemao.cn` → 走 Codelab 特殊逻辑（保存事件走 `CODELAB_SAVE_WORK`）。
- `Ge()`（`?is_native_sdk`）：决定是否走原生 SDK 桥；直播课堂下强制走另一条路。
- 域名白名单里另有一批 `guyu-*`（谷雨课程/学生端）、`teacher-edu`、`aistemwf`、`nct-test.com` 的子域。

### 1.4 平台与设备判定

| 全局量 | 来源 |
| --- | --- |
| `__IS_MOBILE__` / `__IS_PC__` / `__IS_PAD__` | UA 正则 + `isHarmonyPad()`；可被 `__PLATFORM_OVERRIDE__` 覆盖 |
| `__PLATFORM_OVERRIDE__` | 仅 iframe 内读 `localStorage.platform`（`pc`/`pad`/`phone`） |
| `__PLAYER__` | 初始 `false`，播放器模式下置真 |
| `__IS_VIEW__` | **路径含 `/view`** 时置真，走只读预览初始化分支（`aO.ci()`），不走正常编辑器初始化 |
| `__IS_KIDS__` / `__IS_HARDWARE__` / `__IS_NORMAL__` | 由 `TOOL_MODE_RESET` 事件按 toolMode 置位；`__KIDS_ZOOM__` PC 1.2 / Pad 1.1~1.4 / 手机 1.1 |
| `__SDK_INITIALIZED__` | SDK 初始化完成标志（未完成时 `saveWork` 直接拒绝） |
| `__NEKO_SAVE_TIME_OBJ__` / `__NEKO_TIME_OBJ__` | 性能打点对象 |

路径模式还有：`/editor`、`/kids`、`/hardware`（登出时按这几个前缀决定是否清 `workId`）。

---

## 2. 隐藏 URL 参数

参数统一由 `DP(location.href)` 解析（该工具**不做白名单**，返回全部 query），所以下面是「被真正读取」的那些。

### 2.1 课程 / AI 辅导类

| 参数 | 作用 | 触发条件 |
| --- | --- | --- |
| `guideConfig` | 关掉幼儿模式的数字超限替换动画 | `__IS_KIDS__` 下生效 |
| `stepConfig` | 右键菜单多出「加入置顶积木盒」（`add_suggest_blocks`） | 任意 |
| `stepConfigPreview` | 进入预览模式，用假课程配置跑步骤 | 需同时有 `previewUrl` 且 PC |
| `promptUrl` | 拉取 AI 辅导提示词配置 | 任意 |
| `correctWork` | 只读/批改查看模式：保存直接返回 `WORK_LOCKED`「作品被锁定」，控制台面板布局另算 | 任意 |
| `ai_chatbot` | 挂一个可拖拽的 AI 聊天悬浮窗（默认右下 20px） | 任意 |
| `usageScene=liveClassroom` | 直播课堂模式（隐藏顶栏、toast 上移、录音改问 App） | 任意 |
| `userRole=teacher\|student` | 直播课堂角色，影响埋点 product_name 与权限 | 配合 usageScene |

### 2.2 调试类

| 参数 | 作用 |
| --- | --- |
| `kn-sdk-debug` | 打开 SDK 调试面板 + 挂 `window.kn`（**任意值**，只看存在性） |
| `__CODE_BLOCK_DEBUG__` | 挂 `window.vfs` / `window.workspace2Code` / `window.code2Workspace`（同样只看存在性） |
| `blockJsonMatchDebug` | 积木 blockJson 结构差异匹配调试 |
| `show_sensors_log` | 打开神策埋点的 console 日志 |
| `env` | 启动器注入，改 meta environment（连带改所有接口域名 + vConsole） |
| `ver` | 启动器的版本穿越，选择历史版本资源 |

### 2.3 只读 / 锁定类

| 参数 | 作用 |
| --- | --- |
| `disabledSave=1` | 保存被拒（`SAVE_DISABLED` /「保存功能被锁定」） |
| `correctWork` | 同上，且拦截原因记为 `WORK_LOCKED` |
| `viewMode=course` | `setCourseView(true)`，课程视图 |
| `isSsoLogin=1` | 视为 SSO 登录态，跳过 token 校验去建作品 |
| `is_native_sdk=1` | 强制按原生 SDK 桥模式跑 |

### 2.4 加载来源类（决定 `work_load_type`）

`workId`（by_work_id）、`courseCode`（by_course_code）、`fileUrl`（by_file_url）、`previewUrl`（by_preview_url）、`newWork`（by_create_work）、`sampleId`（by_sample_id）、`mode`（映射 toolMode）、`stageType`、`workClassify`（`TEACHER` 时改写 origin 并强制 300 KB 图片校验）、`miaoCode`、`classInTeacherId`、`openCourseId`、`openCourseId`/`openCoursePackageName`（课程包）、`liveroom_id`/`tech_session_id`（直播课堂）。

另有一个**嵌在 `courseUrl` 里的参数**：`noUploadSave` —— 决定课程作品是否走「不落库保存」分支。

---

## 3. 隐藏调试入口（4 个）

### 3.1 SDK 调试面板（`?kn-sdk-debug`）

- 入口：右下角一个小圆点按钮（`content_debugger_showButton`），点开是一个浮层面板（`content_debugger_*` 系列样式），可按住标题拖拽，`✕`「关闭调试面板」收起。
- 结构：`接口:` 下拉（7 组）→ 方法下拉 → `调用参数:` 文本域（占位符「请输入 API 调用代码...」）→ `?? 复制` → 结果区（status / response / duration），中间可拖拽调高度（150–600px）。
- 执行方式：`eval("(async () => { return <你写的参数>; })()")`，要求返回值里有 `success` 字段，否则报「结果不符合预期」。
- 同时挂 `window.kn = {actor, coding, screen, runner, stage, variable, settings}`，可以直接在 console 里 `kn.actor.getActor({...})`。

### 3.2 `window.vfs` 三件套（`?__CODE_BLOCK_DEBUG__`）

`window.vfs`（读写虚拟文件、`getOpenFiles()`）、`window.workspace2Code`、`window.code2Workspace` —— 供调试「积木 ↔ 代码」转换用，正常界面没有入口。

### 3.3 vConsole

条件：`(env==='dev'||env==='test') && __IS_MOBILE__`。动态加载 chunk 7903，`new vConsole()` 挂到 `window.vConsole`，并禁掉面板的右键菜单。**本地用 `?env=development` 打开就绪**。

### 3.4 其它调试开关

- `window.getHardwareCoreAndCheck(ctor, type)`：硬件（蓝牙/USB）核心的构造与连通性检查。
- `localStorage['KittenN-<version>'] = 'true'`：记录「这个版本的更新弹窗已经弹过了」，配合 `openKittenNVersion()`。
- `ToolboxManagerStore` 的隐藏积木配置面板：见 4.1。

---

## 4. 隐藏界面 / 条件界面

### 4.1 积木盒管理（隐藏积木）

- 数据模型里有一等公民字段：`hidden_toolbox: {toolbox:[], blocks:[], forcibleShowBlocks:[], isCombine:false}`，i18n 键 `hidden_toolbox.toolbox / .blocks / .forcibleShowBlocks / .isCombine`。
- 面板本身叫「积木盒管理」，可「全部显示 / 全部隐藏」，提示写得很直白：**「暂不支持配置单个积木，仍可全部显示或隐藏」**。
- 仅教师作品可写：报错文案 **「设置积木盒显示模式失败, tanyueKN仅老师作品支持设置」**；课程配置里也会带 `积木盒配置`。
- 另有「加入置顶积木盒」（`?stepConfig` 才出现的右键项）、`isToolboxCombine`（积木盒合并）、`disabledConfigureToolbox`（整块配置能力可被关掉）。

### 4.2 隐藏角色（`hidden_in_edit`）

角色数据里的 `hidden_in_edit` 字段在导入时被直接剥掉（`e=(0,z.Z)(e,["blocksXML","hidden_in_edit"])`），即「编辑时隐藏的角色」只存在于源数据，不进编辑器。

### 4.3 只读 / 锁定态

- 作品被锁：`WORK_LOCKED`「作品被锁定」、`SAVE_DISABLED`「保存功能被锁定」。
- 历史备份态：`HISTORY_BACKUP_STATE`「历史备份状态下无法保存」。
- 登录态失效：`LOGIN_EXPIRY` / `WORK_NO_PERMISSION` →「当前登录态已失效，请重新打开该页面」。
- 播放器保护：`player.run_error`「作品存在问题，请等待作者调试～」。

### 4.4 其它条件界面

| 界面 | 触发 |
| --- | --- |
| AI 聊天悬浮窗 | `?ai_chatbot` |
| 截图覆盖层 | 宿主调 `startScreenshot` / `endScreenshot`（`get_screen_shot`） |
| 历史备份弹窗 | 宿主调 `openHistoryBackupDialog`；或本地缓存比线上新时自动弹「上次保存意外退出，是否打开本地缓存版本」 |
| 背包页 | `showBackPackPage` / `hideBackPackPage` |
| 版本更新弹窗 | 分发 JSON 版本高于本地时（`kitten_n_update_info.json`）；用 `localStorage['KittenN-<版本>']` 去重，课程作品 / 探月 / 谷雨 不弹 |
| 浏览器不支持提示 | PC 且非 Chrome 或 Chrome 版本过低时注入整页遮罩 |
| 调试面板 | 见 3.1 |
| 硬件连接 / 按键测试 | 硬件模式的工具页（`usb.header.connect` / `usb.header.keyTest`），非硬件模式不出现 |

---

## 5. 宿主桥接（App ⇄ 编辑器）

**65 个下行方法**（宿主 → Web，`se` 枚举），按用途分组：

- 作品：`workLifecycle`、`checkWorkSaveEnable`、`getCurrentWorkUrl`、`loadWorkSuccessWithoutLoading`、`last_work_change_time`
- 运行：`runnerStage`、`getNekoRuntimeStatus`、`getAiTutorStatus`、`setNewWorkMode`、`setNewWorkModeImVisible/TagText/Width/Position`
- 引导：`startGuide`、`closeGuide`、`getGuidanceFinished`、`getCurrentGuidanceStep`、`playGuideBgm`、`stopGuideBgm`
- AI：`aiChatbotSetVisible`、`aiChatbotClearMessage`、`aiCameraAvailable`、`completeText`、`bcm_compare`、`bcmCompareImageUpload`、`bcmCompareUploadProgress`、`bcm_rule_compare`、`load_rule_sdk`
- 设备：`peripheral`、`disconnect`、`notification`、`permissionState`、`cameraStatus`、`recordEnable`、`getDeviceInUse`、`receiveSound`、`receiveTilt`
- 控件：`select_entity`、`changeTheatre`、`high_light_blocks`、`cancel_high_light_blocks`、`checkBlockType`、`getBlockCount`、`blocks_category_type`、`workspace_json_contain_text`、`toolsPageVisible`
- 壳：`appLifecycle`、`nativeEvent`、`webviewSizeChanged`、`softKeyboardChanged`、`safeAreaTopBarHeight`、`quitFullScreen`、`pcClientPermission`、`showSdkVersionLogDialog`、`get_screen_shot`、`startScreenshot`/`endScreenshot`、`showBackPackPage`/`hideBackPackPage`、`openHistoryBackupDialog`、`bcmpet.exit`、`tipsButtonClick`、`trackInfo`

**8 类上行事件**（Web → 宿主）：`WORK`、`UI`、`PLAYER`、`JUDGE_RESULT`、`AI_CHATBOT`、`CODELAB_SAVE_WORK`、`GUYU_SAVE_WORK`、`REMAKE_WORK`。

---

## 6. 调试面板可调用的内部 API（7 组 40 方法）

`window.kn` 与调试面板共用同一张表（模块 48761）：

| 组 | 方法 |
| --- | --- |
| **角色管理 actor** | 获取角色 / 切换角色 / 创建角色 / 修改属性 / 删除角色 / 添加造型 / 切换造型 / 改中心点 / 排序造型 / 删除造型 |
| **编程管理 coding** | 撤销 / 重做 / 整理积木 / 删除所有积木 / 添加全局注释 / 获取工作区代码 / 写入代码到工作区 |
| **屏幕管理 screen** | 获取所有屏幕 / 获取屏幕 / 排序屏幕 / 创建 / 切换 / 删除屏幕 / 获取当前选中实体 / 切换选中实体 / 排序角色 / 背景可见性 / 背景造型增删排序 |
| **运行管理 runner** | 运行作品 / 停止运行 / 是否运行中 |
| **舞台管理 stage** | 舞台类型 / 舞台尺寸 / 网格可见性（读/写）/ 是否全屏 / 设置全屏 |
| **变量管理 variable** | 变量列表 / 创建 / 删除 / 更新 |
| **设置管理 settings** | 积木盒显示模式（读/写）/ 短积木模式（读/写）/ 语言（读/写） |

---

## 7. 风险与边界

- 上述开关**没有做环境限制**：`kn-sdk-debug`、`__CODE_BLOCK_DEBUG__`、`disabledSave`、`correctWork` 在生产域名下同样生效，只靠「参数没人知道」来保护。
- `window.kn` 在探月环境**默认就暴露**（不依赖参数），这是最容易踩到的一条——任何能注入脚本的场景都可以直接操作角色/屏幕/变量。
- 调试面板的参数是 `eval` 执行的（`eval("(async () => { return <参数>; })()")`），只适合自己用，不要把这个面板暴露给最终用户。
- `?ai_chatbot` 与直播课堂相关参数会改变录音/摄像头权限路径，测试时注意别和真实课堂环境混用。

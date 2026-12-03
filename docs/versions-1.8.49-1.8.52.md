# 探月 KittenN 1.8.49 – 1.8.52 版本更新总结

> 本文基于仓库内 `web/achieves/{version}.html` 与 `web/static/` 里的构建产物逐版本比对得出，不是官方 changelog。
> 上游 `offline-package-search` 接口只返回当前最新版本，**拿不到发布时间**，因此下文只按版本先后排列，不标日期。
> 比对方法见文末「附录」，结论里出现的标识符均为压缩包内可检索的真实名字，便于复核。

## 一、总览

| 版本 | jsMain | 变化资源 | 一句话主题 |
| --- | --- | --- | --- |
| 1.8.49 | +941 B | jsMain + vendors 重排 | 「屏蔽/锁定」能力从教师作品放宽到课程/普通作品，复制时保留；补保存失败诊断 |
| 1.8.50 | +819 B | jsMain + vendors（唯一一次依赖版本变化） | 打开作品区分「网络/超时下载失败」，新增错误码 `load_work_download_error` |
| 1.8.51 | +1.5 KB | jsMain + vendors 重排 | 新增 AI 导师状态查询接口；点错误卡片时上传作品快照辅助排障 |
| 1.8.52 | +4.1 KB | base / crc_libs / css / vendors / main 全变 | AI 辅导链路补错误提示与埋点；作品内容 markdown 化；转换器细节修正 |

四个版本都**没有**新增面向用户的界面文案（1.8.49、1.8.50、1.8.51 的新增中文字符串为 0 条；1.8.52 只有 3 条 AI 辅导报错提示），说明这一段的迭代以**稳定性、可观测性和内部能力**为主，不是功能上新。

---

## 二、1.8.49

### 资源

- `jsMain` `32625412 → 14802dc2`（+941 B）；`main-vendors` `2b386392 → 9b801394`（+65 B，模块编号平移，无依赖版本变化）；`jsBase` / `jsCrcLibs` / 两个 CSS 哈希未变。

### 主要改动

**1）「屏蔽 / 锁定」状态的作用范围放宽（本轮主线）**

- 角色锁定状态的同步函数去掉了教师作品判断：原来 `if (workStore.isTeacherWork && target)` 才同步，现在无条件同步（`isTeacherWork` 引用从 78 处降到 74 处）。
- 序列化时的「保留字段」白名单从 `["location","collapsed"] + (isTeacherWork ? ["shield", ...] : [])` 改为 `["location","collapsed","shield"] + (isTeacherWork ? ["deletable", ...] : [])`——即**积木的 `shield`（被屏蔽）标记对所有作品都保存**，不再只在教师作品里保留。
- 积木清理逻辑里删掉了 `delete e.shield`，屏蔽标记不再在加载/复制过程中被抹掉。
- 新增 `HandlerApi.copyActorBlockedState(fromId, toId)`，在**复制角色**（`actorOptions.copyMode` 为真时）和**复制场景**（整场景复制后带原场景 id 批量同步）两处调用，保证复制出来的角色保留「被屏蔽」状态。
- 课程作品（`isCourseWork`）下选中角色时，按「过滤掉被屏蔽角色后」的顺序计算该角色在侧栏中的序号，避免序号跳位（`isCourseWork` 判定点从 62 处增至 63 处，本轮只加了这一处）。

**2）保存失败可诊断**

- `saveWork` 增加结构化日志：`saveWorkStart / INFO`、`saveWorkError / ERROR`（附 `load_work_loading`、`is_empty_bcm`、`is_sdk_initialized`、`step_id`）。
- 保存失败且后端返回里带 `workInfo` / `bcm` 时，`JSON.stringify` 后一并上报，便于还原失败现场。
- 创建作品拿到空 `work_id` 时新增 `create_work_empty_id / WARN` 上报（带 `team_id`）。

**3）其它**

- 原生输入弹窗（`openNativeInputDialog`）改完值后会补发一次 `field` 类型的 change 事件（仅当值真的变化、且编辑态匹配、积木事件系统开启时），修复「通过原生弹窗改参数后，监听参数的逻辑感知不到」。
- 遍历查找某类型积木时，跳过 `traverse_number`（重复/遍历次数）积木的计次参数槽，避免把计次变量当成普通积木重复处理。

### 用户可见影响

教师作品里被屏蔽的角色/积木，复制到普通作品或复制场景后不再「解除屏蔽」；课程场景里被屏蔽的角色不会出现在角色切换序列里。其余改动对用户不可见。

---

## 三、1.8.50

### 资源

- `jsMain` `14802dc2 → 41dd84d5`（+819 B）；`main-vendors` `9b801394 → 7e269506`（+236 B），这是四个版本里**唯一一次实际依赖变化**：某个内部库的版本串从 `0.2.6` 变成 `0.2.6-lcy1`；`jsBase` / `jsCrcLibs` / CSS 未变。

### 主要改动

**1）打开作品：区分「下载类失败」与其它错误**

- 新增判定函数 `ne(error)`：axios 超时（`ETIMEDOUT` / `ECONNABORTED`）或断网（`ERR_NETWORK` 且 `navigator.onLine` 为 false）时返回 `false`，表示「这是网络/超时导致的下载失败」。
- 打开作品按 `work_url` 下载 bcm 失败时，原逻辑是**无条件**去拿候选 bcm 地址列表、逐个尝试下载；现在只有 `ne(error)` 为真（即非网络类错误）才去重试，网络/超时会直接失败——断网时逐个试候选地址没有意义，只会拖长等待。
- 候选地址的遍历本身也加了一道同样的判断：遇到网络/超时立即放弃，其余错误才继续下一个地址。

**2）新增错误状态 `LoadWorkDownloadError`**

- 错误状态枚举新增 `LoadWorkDownloadError`，错误消息识别里新增 `load_work_download_error` 分支。
- 仅在「按 `workId` / `courseUrl` 打开作品」这条路径上（即用户真正在打开一个作品），若错误码是 `UNKNOWN` 且映射出来是通用 `LoadWorkError`，就把错误消息改写成 `load_work_download_error` 抛给宿主。

**3）小修**

- 某个 `catch` 分支里的 `continue` 改成 `return`，错误后不再继续跑后续步骤。

### 用户可见影响

打开作品时如果卡在下载环节，宿主 App 现在能拿到「作品下载失败」这个明确状态，可以给出针对性提示，而不是笼统的「加载失败」。

---

## 四、1.8.51

### 资源

- `jsMain` `41dd84d5 → 8ccf2442`（+1.5 KB）；`main-vendors` `7e269506 → 07f7dd7e`（模块编号平移，无依赖版本变化）；`jsBase` / `jsCrcLibs` / CSS 未变。

### 主要改动

**1）AI 导师（ai-tutor）状态对外可查**

- `workStore` 新增 `isAiTutoring` 状态与 `setIsAiTutoring`，并在 `resetWork` 时复位。
- 新增原生方法 `getAiTutorStatus`，注册进 SDK 方法表（与 `getNekoRuntimeStatus`、`setNewWorkMode` 等同级），返回 `{ success: true, isAiTutoring }`，让 App / 宿主壳能知道编辑器当前是否处在 AI 导师对话中。

**2）终端错误卡片：点击时上传作品快照**

- 点击终端里的错误/警告/日志卡片时，除了原有跳转定位，新增：`saveCurrentBlocks` → `fillWorkspacesToBcm` → `JSON.stringify(bcm)`，打包成 Blob 上传，拿到 `snapshot_url` 后上报 `log_type: hidden_block_error, level: ERROR`，内容含 `work_id`、`error_block_info`（积木 id / 场景 / 字段 / errorText）与 `snapshot_url`。
- 上传失败则改报 `snapshot_error`（错误消息）。
- 目的是排查「被屏蔽（隐藏）的积木」引发的报错——这类积木界面上看不见，只有快照能还原现场。

### 用户可见影响

无。全部是状态查询与后台排障能力。

---

## 五、1.8.52

### 资源

这是四个版本里唯一一次「全量重建」：

| 资源 | 变化 | 实质 |
| --- | --- | --- |
| `jsMain` | `8ccf2442 → bfc86683`（+4.1 KB） | 业务改动主体 |
| `main-vendors` | 哈希变化 | 仅 webpack 模块号整体平移，无版本变化 |
| `jsBase` / `cssBase` | 哈希变化，体积 -200 B | 基础包轻微调整 + 顺序变化 |
| `jsCrcLibs` | `8196dbd1 → a21338b6`（-106 B） | 内部子库 `0.6.8 → 0.6.9-1` |
| `cssMain` | `99913118 → 8c58ce1c`（+141 B） | 新增 3 个样式类 |
| `1.8.52.html` | 整文件重排 | 只是缩进/单行格式化，内联脚本逐字未变 |

### 主要改动

**1）AI 辅导：运行错误给「人话」提示**

新增错误码到文案的映射（`errCode → 提示`）：

| errCode | 提示 | 级别 |
| --- | --- | --- |
| 10001 | AI辅导加载失败，请稍后再试 | error |
| 10005 | 函数已失效，请移除函数调用 | warning |
| 10006 | 函数调用已失效，请重置作品 | warning |
| 10313 | 找不到指定的函数，请重置作品后重试 | warning |
| 其它 | 运行AI辅导时出现了一点问题(N)，请稍后再试 | error |

其中 10005 / 10006 / 10313 三种都是「AI 生成的代码调用了作品里不存在的自定义函数」，按 warning 提示而不是报错，并上报 `CourseAIGuidanceError`（或 `CourseAIGuidanceLog`，取决于调用方标记），带 `session_id`、`error_type`、`error_code`、`error_message`。

**2）AI 辅导：链路埋点补齐**

新增 `log_type: "ai-tutor"` 通道，以及四个事件：`block_to_code_error`（积木转代码失败，带 `head_block_id`、`converter_errors`）、`code_to_block_error`（代码转积木失败，带源码与 `converter_errors`）、`validate_course_config_error`、`load_ai_tutor_error`。配合 1.8.51 的快照上传，形成「报错 → 现场快照 → 事件上报」的闭环。

**3）作品内容 markdown 化**

- 作品内容读取接口返回的 markdown 增加 `markdownVersion` 版本头（`---\nmarkdownVersion: x.y.z\n---`）。
- markdown 里新增 `@blockMeta` 注释块，用 `headBlockId` 标注积木位置，供 AI 定位到具体积木。

**4）转换器细化**

- 新增 `normalizeScalarParamShadow`：把标量参数槽（`ARG*`）的 shadow 统一成 `math_number`（字符串类型用允许文本的变体），修正参数槽能塞进非数字文本的问题。
- 函数调用积木在「代码 → 积木」转换时写入 `start_line` / `end_line`（源码行号），便于回跳定位。
- 新增字段 `FieldDefaultValue`（字段默认值）。
- 样式侧新增 `aiTutorWorkspaceRestoring`、`blocklyProcedureCallerIcon`、`diff-addition` 三个类，分别对应「AI 辅导员工作区恢复中」「函数调用积木图标」「代码 diff 新增行高亮」。

### 用户可见影响

AI 辅导报错时不再是笼统的「出了点问题」，而是明确指出「函数失效 / 找不到函数，请重置作品」；其余为内部能力与埋点。

---

## 六、纵向观察（1.8.49 – 1.8.53）

1. **这一段的投入集中在 AI 辅导（AI tutor）**：1.8.51 给状态查询，1.8.52 补错误提示 + 全链路埋点，1.8.53 再加神策埋点与直播课堂。AI 辅导从「能跑」进入「可观测、可排障」阶段。
2. **屏蔽（shield）语义在悄悄迁移**：1.8.49 把「教师作品专属」的屏蔽放宽到课程/普通作品，1.8.53 又按来源重构了摄像头/麦克风占用仲裁——都是「先扩大适用范围，再补一致性」的套路。
3. **1.8.49 – 1.8.51 三个版本的主包增量都在 1 KB 上下**，且不动 CSS / crc_libs，属于典型的小步修补；1.8.52 是这一段的「大版本」，1.8.53 更大（6 个哈希全变、+48 KB）。

---

## 附录：比对方法与已知局限

**方法**：把两个 bundle 里的「压缩器不会改的标识」抽成 token 流（对象属性名 `.foo` + 字符串字面量，每行一个），再 `git diff`：

- 变量重命名在 token 流里完全消失，diff 只剩真实结构差异；
- `1.8.48→49` 用这个方法只有 24 个 hunk / 308 行，比直接按 `;` `}` 拆行的 334 个 hunk / 7466 行干净一个数量级。

**必须注意的两个坑**：

1. bundle 里中文是 `\uXXXX` 转义，直接按中文字符串差集会得到「0 差异」的假结论，要先解码。
2. webpack 模块顺序变化会让大段代码在 token 流里表现为「删除 + 新增」（1.8.52 里就有一批几百行的假新增）。**判断某个功能是否为新，必须回到源码里数关键字出现次数**（如 `10005`、`markdownVersion` 在 1.8.51 为 0、1.8.52 为 1），不能只看 diff 的方向。

**局限**：

- 上游接口只给最新版本，**没有发布时间**，无法标注每个版本的日期与间隔；
- `main-vendors` 每次构建都会因模块编号平移而整体变哈希，除 1.8.50 的 `0.2.6 → 0.2.6-lcy1` 外无法据此判断依赖升级；
- 懒加载 chunk（`static/js/*.chunk.js`）不在 `verdata.js` 里，本文的分析覆盖主包，chunk 内的改动可能漏检。

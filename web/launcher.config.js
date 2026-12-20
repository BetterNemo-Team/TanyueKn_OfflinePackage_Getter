/**
 * KittenN 启动器配置
 *
 * 页面上所有可选项都由本文件驱动，改完刷新即可生效，
 * 不需要改 index.html / launcher.js。
 */
window.LAUNCHER_CONFIG = {
    site: {
        title: "KittenN 启动器",
        subtitle: "选择版本、环境与调试选项，生成启动链接",
        // 页脚提示，留空则不显示
        footerNote: "版本穿越仅用于体验，部分功能无法使用",
    },

    /** 版本数据文件（由 extract.js 生成，内容为 window.verData） */
    versionsFile: "./verdata.js",

    /** 启动目标页面（相对本页或绝对地址均可） */
    entry: "./editor",

    /** 拼接到启动链接上的参数名 */
    params: {
        version: "ver",
        environment: "env",
    },

    /** 环境选项，第一项或标记 default 的项为默认值 */
    environments: [
        {
            value: "production",
            label: "生产",
            hint: "行为与网页版一致",
            default: true,
        },
        {
            value: "development",
            label: "开发",
            hint: "输出调试日志，并显示调试选项",
        },
    ],

    /**
     * 调试选项
     *
     * 通用字段
     *   id          唯一标识，同时用于记住上次选择
     *   param       拼接到启动链接上的参数名
     *   label       显示名
     *   hint        说明文案（尽量写清触发条件 / 注意事项）
     *   group       所属分组，见 debugGroups
     *   default     默认状态：开关型为是否勾选，文本型为默认值
     *   when        显示条件（缺省时套用 debugOptionsDefaultWhen）
     *               · environments：当前环境需在该数组内
     *               · query：启动器地址上需存在的参数；null 表示"存在即可"
     *
     * 按类型追加的字段
     *   kind = "switch"（默认）  value：勾选时写进链接的值，默认 "1"
     *   kind = "text"            placeholder：输入框占位符
     *   kind = "select"          options：[{ value, label }]
     */
    debugOptions: [
        /* ---------------- 课程与 AI ---------------- */
        {
            id: "guideConfig",
            param: "guideConfig",
            group: "course",
            label: "关闭数字超限替换动画",
            hint: "关闭幼儿模式下数字超限的替换动画，仅 kids 模式生效",
        },
        {
            id: "stepConfig",
            param: "stepConfig",
            group: "course",
            label: "置顶积木盒入口",
            hint: "右键菜单多出「加入置顶积木盒」（add_suggest_blocks）",
        },
        {
            id: "stepConfigPreview",
            param: "stepConfigPreview",
            group: "course",
            label: "步骤预览模式",
            hint: "用假课程配置跑步骤，需填 previewUrl 且仅 PC 生效",
        },
        {
            id: "promptUrl",
            param: "promptUrl",
            kind: "text",
            group: "course",
            label: "AI 辅导提示词地址",
            hint: "拉取 AI 辅导提示词配置",
            placeholder: "https://…",
        },
        {
            id: "ai_chatbot",
            param: "ai_chatbot",
            group: "course",
            label: "AI 聊天悬浮窗",
            hint: "右下角挂一个可拖拽的 AI 聊天窗口",
        },
        {
            id: "usageScene",
            param: "usageScene",
            value: "liveClassroom",
            group: "course",
            label: "直播课堂模式",
            hint: "隐藏顶栏、toast 上移、录音改为问 App",
        },
        {
            id: "userRole",
            param: "userRole",
            kind: "select",
            group: "course",
            label: "直播课堂角色",
            hint: "影响埋点 product_name 与权限，配合直播课堂模式",
            options: [
                { value: "teacher", label: "teacher（老师）" },
                { value: "student", label: "student（学生）" },
            ],
        },

        /* ---------------- 调试 ---------------- */
        {
            id: "kn-sdk-debug",
            param: "kn-sdk-debug",
            group: "debug",
            label: "SDK 调试",
            hint: "SDK 调试面板；window.kn 在探月环境本来就默认挂载",
            when: { query: { "kn-sdk-debug": null } },
        },
        {
            id: "__CODE_BLOCK_DEBUG__",
            param: "__CODE_BLOCK_DEBUG__",
            group: "debug",
            label: "代码块调试",
            hint: "挂 window.vfs / workspace2Code / code2Workspace",
        },
        {
            id: "blockJsonMatchDebug",
            param: "blockJsonMatchDebug",
            group: "debug",
            label: "积木 blockJson 匹配调试",
            hint: "对比积木 blockJson 结构差异，仅 PC + 开发环境生效",
            when: {
                environments: ["development"],
                query: { blockJsonMatchDebug: "1" },
            },
        },
        {
            id: "show_sensors_log",
            param: "show_sensors_log",
            group: "debug",
            label: "神策埋点日志",
            hint: "把埋点日志输出到 console，上报地址随环境变化",
        },
        {
            id: "noProxy",
            param: "proxy",
            value: "0",
            group: "debug",
            label: "关闭 API 代理",
            hint: "直连 *.codemao.cn（会被 CORS / Origin 拦截，只用于对比排查）",
        },
        {
            id: "forceProd",
            param: "forceProd",
            group: "debug",
            label: "非生产请求走生产环境",
            hint: "把 dev- / test- / staging- 前缀与 backend-dev、test-api 全部改写成生产域名；选了开发环境也能连通",
        },

        /* ---------------- 只读与锁定 ---------------- */
        {
            id: "correctWork",
            param: "correctWork",
            group: "readonly",
            label: "批改查看模式",
            hint: "保存被拒并返回 WORK_LOCKED「作品被锁定」",
        },
        {
            id: "disabledSave",
            param: "disabledSave",
            group: "readonly",
            label: "禁用保存",
            hint: "保存被拒（SAVE_DISABLED「保存功能被锁定」）",
        },
        {
            id: "viewMode",
            param: "viewMode",
            value: "course",
            group: "readonly",
            label: "课程视图",
            hint: "setCourseView(true)",
        },
        {
            id: "isSsoLogin",
            param: "isSsoLogin",
            group: "readonly",
            label: "SSO 登录态",
            hint: "跳过 token 校验直接建作品",
        },
        {
            id: "is_native_sdk",
            param: "is_native_sdk",
            group: "readonly",
            label: "原生 SDK 桥",
            hint: "强制按原生 SDK 模式运行（Ge()）",
        },

        /* ---------------- 作品加载来源 ---------------- */
        {
            id: "workId",
            param: "workId",
            kind: "text",
            group: "source",
            label: "作品 ID",
            hint: "work_load_type = by_work_id",
            placeholder: "作品 id",
        },
        {
            id: "courseCode",
            param: "courseCode",
            kind: "text",
            group: "source",
            label: "课程编号",
            hint: "work_load_type = by_course_code",
            placeholder: "课程 code",
        },
        {
            id: "fileUrl",
            param: "fileUrl",
            kind: "text",
            group: "source",
            label: "文件地址",
            hint: "work_load_type = by_file_url",
            placeholder: "https://…/xxx.bcm",
        },
        {
            id: "previewUrl",
            param: "previewUrl",
            kind: "text",
            group: "source",
            label: "预览地址",
            hint: "work_load_type = by_preview_url",
            placeholder: "https://…",
        },
        {
            id: "sampleId",
            param: "sampleId",
            kind: "text",
            group: "source",
            label: "示例 ID",
            hint: "work_load_type = by_sample_id",
            placeholder: "示例 id",
        },
        {
            id: "newWork",
            param: "newWork",
            group: "source",
            label: "新建作品",
            hint: "work_load_type = by_create_work",
        },
        {
            id: "mode",
            param: "mode",
            kind: "text",
            group: "source",
            label: "工具模式",
            hint: "映射 toolMode，如 editor / kids / hardware",
            placeholder: "editor",
        },
        {
            id: "stageType",
            param: "stageType",
            kind: "text",
            group: "source",
            label: "舞台类型",
            placeholder: "舞台类型",
        },
        {
            id: "workClassify",
            param: "workClassify",
            kind: "text",
            group: "source",
            label: "作品分类",
            hint: "填 TEACHER 会改写 origin 并强制 300KB 图片校验",
            placeholder: "TEACHER",
        },
        {
            id: "miaoCode",
            param: "miaoCode",
            kind: "text",
            group: "source",
            label: "Miao 代码",
            placeholder: "miaoCode",
        },
        {
            id: "classInTeacherId",
            param: "classInTeacherId",
            kind: "text",
            group: "source",
            label: "ClassIn 教师 ID",
            placeholder: "teacher id",
        },
        {
            id: "openCourseId",
            param: "openCourseId",
            kind: "text",
            group: "source",
            label: "课程包 ID",
            placeholder: "课程包 id",
        },
        {
            id: "openCoursePackageName",
            param: "openCoursePackageName",
            kind: "text",
            group: "source",
            label: "课程包名称",
            placeholder: "课程包名称",
        },
        {
            id: "liveroom_id",
            param: "liveroom_id",
            kind: "text",
            group: "source",
            label: "直播间 ID",
            placeholder: "liveroom_id",
        },
        {
            id: "tech_session_id",
            param: "tech_session_id",
            kind: "text",
            group: "source",
            label: "直播场次 ID",
            placeholder: "tech_session_id",
        },
    ],

    /** 调试选项分组（顺序即展示顺序），组默认折叠 */
    debugGroups: [
        { id: "course", label: "课程与 AI", hint: "教学 / 辅导 / 直播课堂相关" },
        { id: "debug", label: "调试", hint: "SDK、代码块、埋点等调试入口" },
        { id: "readonly", label: "只读与锁定", hint: "保存 / 登录 / 宿主桥接的强制模式" },
        { id: "source", label: "作品加载来源", hint: "决定 work_load_type 的入参" },
    ],

    /**
     * option.when 缺省时套用的显示条件
     *
     * 留空 = 不限制环境：这些参数在应用侧都没有做环境判断，生产环境同样生效
     * （bundle 里只有 blockJsonMatchDebug 依赖 ib()，即 dev/test 环境）。
     * 若要整体收紧，可改成 { environments: ["development"] }。
     */
    debugOptionsDefaultWhen: {},

    /** 没有任何调试选项满足显示条件时的提示文案 */
    debugOptionsEmptyHint: "当前条件下没有可用的调试选项",

    /** 版本列表的展示规则 */
    versions: {
        /** 是否展示版本数据文件里的 latest 快照 */
        showLatest: true,
        latestKey: "latest",
        latestLabel: "latest（最新快照）",
        /** 需要隐藏的版本号，例如 ["1.8.31"] */
        exclude: [],
    },

    /**
     * 账号信息
     *
     * 登录态来自离线包登录后写入 localStorage 的 token（proxy-client.js 的 kn-editor-token）。
     * 启动器通过同源代理拉取 profile；未登录 / 无 token 时不显示账号卡片和头像。
     */
    account: {
        enabled: true,
        tokenKey: "kn-editor-token",
        profileUrl: "/__proxy/api.codemao.cn/tiger/v3/web/accounts/profile",
        logoutUrl: "/__proxy/api.codemao.cn/tiger/v3/web/accounts/logout",
        trainerIdLabel: "训练师ID",
    },

    /**
     * 版本更新提示
     *
     * 打开启动器时与上次记录的版本列表对比，若前面新增了更新的版本就弹窗提示。
     * 首次打开只记录基线，不弹窗。
     */
    versionNotice: {
        enabled: true,
        storageKey: "kn-launcher-seen-versions",
    },

    /** 交互行为 */
    behavior: {
        /** 直接打开时使用新标签页 */
        openInNewTab: true,
        /** 记住上次的选择 */
        rememberSelection: true,
        /** 记住选择时写入的 localStorage 键 */
        selectionKey: "kn-launcher-selection",
        /** 支持用 ?ver=&env=&... 预填表单 */
        readQuery: true,
    },

    /** 主题设置 */
    theme: {
        /** 深浅色偏好写入的 localStorage 键 */
        storageKey: "kn-launcher-theme",
        /** 可选值：auto / light / dark */
        default: "auto",
    },

    /** 界面开关 */
    ui: {
        /** 是否在右侧卡片展示该版本的构建产物哈希 */
        showHashes: true,
        /** 是否展示版本数量 */
        showVersionCount: true,
    },
};

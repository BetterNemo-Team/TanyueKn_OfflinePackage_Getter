/**
 * KittenN 启动器
 *
 * 页面结构在 index.html，可选项全部来自 launcher.config.js，
 * 版本列表在运行时从版本数据文件（默认 ./verdata.js）拉取。
 */
(function () {
    "use strict";

    /* ------------------------------ 默认配置 ------------------------------ */

    const DEFAULTS = {
        site: {
            title: "KittenN 启动器",
            subtitle: "",
            footerNote: "",
        },
        versionsFile: "./verdata.js",
        entry: "./editor.html",
        params: { version: "ver", environment: "env" },
        environments: [{ value: "production", label: "生产", default: true }],
        debugOptions: [],
        debugGroups: [],
        debugOptionsDefaultWhen: {},
        versions: {
            showLatest: true,
            latestKey: "latest",
            latestLabel: "latest",
            exclude: [],
        },
        account: {
            enabled: true,
            profileUrl: "/__proxy/api.codemao.cn/tiger/v3/web/accounts/profile",
            logoutUrl: "/__proxy/api.codemao.cn/tiger/v3/web/accounts/logout",
            trainerIdLabel: "训练师ID",
        },
        versionNotice: {
            enabled: true,
            storageKey: "kn-launcher-seen-versions",
        },
        behavior: {
            openInNewTab: true,
            rememberSelection: true,
            readQuery: true,
            selectionKey: "kn-launcher-selection",
        },
        theme: { storageKey: "kn-launcher-theme", default: "auto" },
        ui: { showHashes: true, showVersionCount: true },
        debugOptionsEmptyHint: "当前条件下没有可用的调试选项",
    };

    const HASH_FIELDS = [
        ["jsMain", "main.js"],
        ["jsVendors", "main-vendors.js"],
        ["jsBase", "base.js"],
        ["jsCrcLibs", "crc_libs.js"],
        ["cssMain", "main.css"],
        ["cssBase", "base.css"],
    ];

    const THEMES = ["auto", "light", "dark"];
    const THEME_LABELS = { auto: "跟随系统", light: "浅色", dark: "深色" };
    const THEME_ICONS = {
        auto: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0 0 20 10 10 0 0 0 0-20Zm0 2v16a8 8 0 0 1 0-16Z"/></svg>',
        light: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6"/></svg>',
        dark: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M21 13.2A8.6 8.6 0 0 1 10.8 3a8.9 8.9 0 1 0 10.2 10.2Z"/></svg>',
    };

    /* ------------------------------ 工具函数 ------------------------------ */

    function isPlainObject(value) {
        return !!value && typeof value === "object" && !Array.isArray(value);
    }

    function merge(base, patch) {
        const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
        Object.keys(patch || {}).forEach(function (key) {
            const current = out[key];
            const next = patch[key];
            if (next === undefined) return;
            out[key] = isPlainObject(current) && isPlainObject(next) ? merge(current, next) : next;
        });
        return out;
    }

    const cfg = merge(DEFAULTS, window.LAUNCHER_CONFIG || {});
    /** 启动器页自身的查询参数（页面不跳转，取一次即可） */
    const pageQuery = new URLSearchParams(window.location.search);
    const $ = function (id) {
        return document.getElementById(id);
    };

    /** won't fail when localStorage is blocked (隐私模式 / file://) */
    const storage = {
        get: function (key, fallback) {
            try {
                const raw = localStorage.getItem(key);
                return raw === null ? fallback : raw;
            } catch (err) {
                return fallback;
            }
        },
        set: function (key, value) {
            try {
                localStorage.setItem(key, value);
            } catch (err) {
                /* ignore */
            }
        },
    };

    function toast(message) {
        if (window.mdui && typeof window.mdui.snackbar === "function") {
            window.mdui.snackbar({ message: message, closeOnOutsideClick: true });
            return;
        }
        console.log(message);
    }

    /* ------------------------------ 状态 ------------------------------ */

    const state = {
        data: null,
        list: [],
        ver: null,
        env: null,
        debug: {},
        values: {},
        debugKey: null,
    };

    /* ------------------------------ 账号信息 ------------------------------ */

    const accountState = { profile: null, seq: 0 };

    /** 旧版曾把 token 存在 localStorage，现已改为代理 Cookie，清掉浏览器里的遗留值 */
    function clearLegacyToken() {
        try {
            localStorage.removeItem("kn-editor-token");
        } catch (err) {
            /* ignore */
        }
    }

    function normalizeProfile(payload) {
        if (!payload || typeof payload !== "object") return null;
        const candidates = [
            payload,
            payload.data,
            payload.data && payload.data.data,
            payload.user_info,
            payload.data && payload.data.user_info,
            payload.user,
            payload.data && payload.data.user,
        ];
        for (let i = 0; i < candidates.length; i++) {
            const raw = candidates[i];
            if (!raw || typeof raw !== "object") continue;
            const id =
                raw.id !== undefined && raw.id !== null
                    ? raw.id
                    : raw.user_id !== undefined && raw.user_id !== null
                      ? raw.user_id
                      : raw.trainer_id !== undefined && raw.trainer_id !== null
                        ? raw.trainer_id
                        : "";
            const nickname = raw.nickname || raw.username || raw.name || "";
            const avatar = raw.avatar_url || raw.avatarUrl || raw.avatar || "";
            if (id !== "" || nickname || avatar) {
                return {
                    id: String(id),
                    nickname: String(nickname || "未命名用户"),
                    avatarUrl: String(avatar || ""),
                };
            }
        }
        return null;
    }

    function createAvatar(profile) {
        const box = document.createElement("span");
        box.className = "account-avatar";
        const fallback = document.createElement("span");
        const name = (profile && profile.nickname) || "K";
        fallback.textContent = name.trim().slice(0, 1).toUpperCase() || "K";
        box.appendChild(fallback);
        if (profile && profile.avatarUrl) {
            const img = document.createElement("img");
            img.alt = "";
            img.loading = "lazy";
            img.referrerPolicy = "no-referrer";
            img.src = profile.avatarUrl;
            img.addEventListener("error", function () {
                img.remove();
            });
            box.appendChild(img);
        }
        return box;
    }

    function createAccountView(profile, variant) {
        const root = document.createElement("div");
        root.className = "account-view account-view--" + variant;

        const main = document.createElement("div");
        main.className = "account-view__main";
        main.appendChild(createAvatar(profile));

        const info = document.createElement("div");
        info.className = "account-view__info";
        const nameEl = document.createElement("div");
        nameEl.className = "account-name";
        nameEl.textContent = profile.nickname;
        const idRow = document.createElement("div");
        idRow.className = "account-id";
        const idLabel = document.createElement("span");
        idLabel.textContent = (cfg.account.trainerIdLabel || "训练师ID") + " ";
        const idCode = document.createElement("code");
        idCode.textContent = profile.id || "—";
        idRow.appendChild(idLabel);
        idRow.appendChild(idCode);
        info.appendChild(nameEl);
        info.appendChild(idRow);
        main.appendChild(info);
        root.appendChild(main);

        const actions = document.createElement("div");
        actions.className = "account-view__actions";
        const logout = document.createElement("mdui-button");
        logout.className = "account-logout";
        logout.setAttribute("variant", "tonal");
        logout.textContent = "退出登录";
        logout.addEventListener("click", logoutAccount);
        actions.appendChild(logout);
        root.appendChild(actions);
        return root;
    }

    function applyAccount(profile) {
        accountState.profile = profile || null;
        const card = $("accountCard");
        const btn = $("avatarBtn");
        const pop = $("accountPopover");
        const cardBody = $("accountCardBody");
        const popBody = $("accountPopoverBody");
        if (!card || !btn || !cardBody || !popBody) return;

        if (!profile) {
            card.hidden = true;
            btn.hidden = true;
            btn.textContent = "";
            btn.setAttribute("aria-expanded", "false");
            cardBody.textContent = "";
            popBody.textContent = "";
            if (pop) pop.hidden = true;
            return;
        }

        cardBody.textContent = "";
        cardBody.appendChild(createAccountView(profile, "card"));
        popBody.textContent = "";
        popBody.appendChild(createAccountView(profile, "popover"));
        btn.textContent = "";
        btn.appendChild(createAvatar(profile));
        btn.setAttribute("aria-label", profile.nickname + "，账号信息");
        btn.hidden = false;
        card.hidden = false;
    }

    function logoutAccount() {
        const buttons = document.querySelectorAll(".account-logout");
        Array.prototype.forEach.call(buttons, function (btn) {
            btn.disabled = true;
        });
        const done = function () {
            clearLegacyToken();
            accountState.seq++;
            applyAccount(null);
            toast("已退出登录");
        };
        fetch(cfg.account.logoutUrl, {
            method: "POST",
            headers: { Accept: "application/json" },
            credentials: "same-origin",
        }).then(
            function (res) {
                if (!res.ok) console.warn("[kn-launcher] 退出登录接口返回 HTTP " + res.status);
                done();
            },
            function (err) {
                console.warn("[kn-launcher] 退出登录请求失败:", err);
                done();
            },
        );
    }

    function refreshAccount() {
        if (!cfg.account || !cfg.account.enabled) {
            applyAccount(null);
            return;
        }
        const seq = ++accountState.seq;
        // 同源请求默认带上 /__proxy/ 路径下的代理 Cookie（HttpOnly，JS 不接触）
        fetch(cfg.account.profileUrl, {
            headers: { Accept: "application/json" },
            cache: "no-store",
            credentials: "same-origin",
        })
            .then(function (res) {
                if (res.status === 401 || res.status === 403) return null;
                if (!res.ok) throw new Error("HTTP " + res.status);
                return res.json();
            })
            .then(function (body) {
                if (seq !== accountState.seq) return;
                applyAccount(body ? normalizeProfile(body) : null);
            })
            .catch(function (err) {
                if (seq !== accountState.seq) return;
                console.warn("[kn-launcher] 获取账号信息失败:", err);
                applyAccount(null);
            });
    }

    function setupAccount() {
        clearLegacyToken();
        const btn = $("avatarBtn");
        const pop = $("accountPopover");
        if (btn && pop) {
            btn.addEventListener("click", function (event) {
                event.stopPropagation();
                const willOpen = pop.hidden;
                pop.hidden = !willOpen;
                btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
            });
            document.addEventListener("click", function (event) {
                if (pop.hidden) return;
                if (pop.contains(event.target) || btn.contains(event.target)) return;
                pop.hidden = true;
                btn.setAttribute("aria-expanded", "false");
            });
            document.addEventListener("keydown", function (event) {
                if (event.key !== "Escape" || pop.hidden) return;
                pop.hidden = true;
                btn.setAttribute("aria-expanded", "false");
                btn.focus();
            });
            window.addEventListener("resize", function () {
                if (window.innerWidth > 720 && !pop.hidden) {
                    pop.hidden = true;
                    btn.setAttribute("aria-expanded", "false");
                }
            });
        }
        // Cookie 变化没有 storage 事件；页面重新可见/获得焦点时刷新登录态
        document.addEventListener("visibilitychange", function () {
            if (!document.hidden) refreshAccount();
        });
        window.addEventListener("focus", function () {
            refreshAccount();
        });
        refreshAccount();
    }

    /* ------------------------------ 主题 ------------------------------ */

    function readTheme() {
        const root = document.documentElement;
        for (let i = 0; i < THEMES.length; i++) {
            if (root.classList.contains("mdui-theme-" + THEMES[i])) return THEMES[i];
        }
        const saved = storage.get(cfg.theme.storageKey, cfg.theme.default);
        return THEMES.indexOf(saved) > -1 ? saved : "auto";
    }

    function applyTheme(theme, persist) {
        const value = THEMES.indexOf(theme) > -1 ? theme : "auto";
        if (window.mdui && typeof window.mdui.setTheme === "function") {
            window.mdui.setTheme(value);
        } else {
            const root = document.documentElement;
            THEMES.forEach(function (item) {
                root.classList.remove("mdui-theme-" + item);
            });
            root.classList.add("mdui-theme-" + value);
        }
        if (persist) storage.set(cfg.theme.storageKey, value);

        const btn = $("themeBtn");
        if (btn) {
            btn.innerHTML = THEME_ICONS[value];
            const label = "主题：" + THEME_LABELS[value] + "（点击切换）";
            btn.title = label;
            btn.setAttribute("aria-label", label);
        }
    }

    function setupTheme() {
        applyTheme(readTheme(), false);
        const btn = $("themeBtn");
        if (!btn) return;
        btn.addEventListener("click", function () {
            const order = THEMES;
            const next = order[(order.indexOf(readTheme()) + 1) % order.length];
            applyTheme(next, true);
        });
    }

    /* ------------------------------ 版本排序 ------------------------------ */

    function compareVersionsDesc(a, b) {
        const numA = /^\d/.test(a);
        const numB = /^\d/.test(b);
        if (numA !== numB) return numA ? -1 : 1;
        const pa = a.split(/[.\-+]/).map(function (n) {
            return parseInt(n, 10) || 0;
        });
        const pb = b.split(/[.\-+]/).map(function (n) {
            return parseInt(n, 10) || 0;
        });
        const len = Math.max(pa.length, pb.length);
        for (let i = 0; i < len; i++) {
            const diff = (pb[i] || 0) - (pa[i] || 0);
            if (diff !== 0) return diff;
        }
        return a < b ? 1 : a > b ? -1 : 0;
    }

    function buildVersionList(data) {
        const latest = cfg.versions.latestKey;
        const exclude = {};
        (cfg.versions.exclude || []).forEach(function (item) {
            exclude[item] = true;
        });

        const numeric = Object.keys(data)
            .filter(function (key) {
                return key !== latest && !exclude[key];
            })
            .sort(compareVersionsDesc);

        // 数字版本按新→旧排列，latest 快照作为别名放在最后
        const list = numeric.slice();
        if (cfg.versions.showLatest && data[latest] && !exclude[latest]) list.push(latest);
        return list;
    }

    /* ------------------------------ 版本更新提示 ------------------------------ */

    function loadSeenVersions() {
        if (!cfg.versionNotice || !cfg.versionNotice.enabled) return null;
        try {
            const raw = localStorage.getItem(cfg.versionNotice.storageKey || "kn-launcher-seen-versions");
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return null;
            return parsed.filter(function (v) {
                return typeof v === "string" && v;
            });
        } catch (err) {
            return null;
        }
    }

    function saveSeenVersions(list) {
        if (!cfg.versionNotice || !cfg.versionNotice.enabled) return;
        try {
            localStorage.setItem(cfg.versionNotice.storageKey || "kn-launcher-seen-versions", JSON.stringify(list));
        } catch (err) {
            /* ignore */
        }
    }

    function numericVersionList(data) {
        const latest = cfg.versions.latestKey;
        return Object.keys(data || {})
            .filter(function (v) {
                return v !== latest && /^\d/.test(v);
            })
            .sort(compareVersionsDesc);
    }

    function closeVersionNotice() {
        const modal = $("updateNotice");
        if (modal) modal.hidden = true;
    }

    function showVersionNotice(versions) {
        const modal = $("updateNotice");
        const list = $("updateNoticeVersions");
        const text = $("updateNoticeText");
        if (!modal || !list) return;
        list.textContent = "";
        versions.forEach(function (v) {
            const chip = document.createElement("span");
            chip.className = "modal__version";
            chip.textContent = v;
            list.appendChild(chip);
        });
        if (text) text.textContent = "版本数据前面新增了 " + versions.length + " 个版本：";
        modal.hidden = false;
        const closeBtn = $("updateNoticeClose");
        if (closeBtn && typeof closeBtn.focus === "function") closeBtn.focus();
    }

    function checkVersionNotice() {
        if (!cfg.versionNotice || !cfg.versionNotice.enabled) return;
        const list = numericVersionList(state.data);
        if (!list.length) return;
        const seen = loadSeenVersions();
        if (!seen || !seen.length) {
            saveSeenVersions(list);
            return;
        }
        const seenSet = {};
        seen.forEach(function (v) {
            seenSet[v] = true;
        });
        const prevNewest = seen.slice().sort(compareVersionsDesc)[0];
        const fresh = list.filter(function (v) {
            return !seenSet[v] && (!prevNewest || compareVersionsDesc(v, prevNewest) < 0);
        });
        saveSeenVersions(list);
        if (fresh.length) showVersionNotice(fresh);
    }

    function setupVersionNotice() {
        const modal = $("updateNotice");
        if (!modal) return;
        const closeBtn = $("updateNoticeClose");
        if (closeBtn) closeBtn.addEventListener("click", closeVersionNotice);
        const backdrop = modal.querySelector("[data-modal-close]");
        if (backdrop) backdrop.addEventListener("click", closeVersionNotice);
        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape" && !modal.hidden) closeVersionNotice();
        });
    }

    function versionLabel(version) {
        return version === cfg.versions.latestKey ? cfg.versions.latestLabel || version : version;
    }

    /* ------------------------------ 加载版本数据 ------------------------------ */

    let versionRequest = null;

    function loadVersionData(force) {
        if (window.verData && !force) return Promise.resolve(window.verData);
        if (versionRequest && !force) return versionRequest;

        versionRequest = new Promise(function (resolve, reject) {
            const script = document.createElement("script");
            const src = cfg.versionsFile + (cfg.versionsFile.indexOf("?") > -1 ? "&" : "?");
            script.src = force ? src + "t=" + Date.now() : cfg.versionsFile;
            script.async = true;
            script.onload = function () {
                if (window.verData && typeof window.verData === "object") resolve(window.verData);
                else reject(new Error("版本数据文件里没有 window.verData：" + cfg.versionsFile));
            };
            script.onerror = function () {
                reject(new Error("无法加载版本数据文件：" + cfg.versionsFile));
            };
            document.head.appendChild(script);
        });

        return versionRequest;
    }

    /* ------------------------------ 选择状态恢复 ------------------------------ */

    function readStoredSelection() {
        if (!cfg.behavior.rememberSelection) return {};
        try {
            return JSON.parse(storage.get(cfg.behavior.selectionKey, "{}")) || {};
        } catch (err) {
            return {};
        }
    }

    function isOn(value) {
        return /^(1|true|yes|on)$/i.test(String(value || ""));
    }

    function restoreSelection(list) {
        const query = cfg.behavior.readQuery ? pageQuery : null;
        const stored = readStoredSelection();

        const queryVer = query ? query.get(cfg.params.version) : null;
        const storedVer = typeof stored.ver === "string" ? stored.ver : null;
        state.ver =
            [queryVer, storedVer].filter(function (item) {
                return item && list.indexOf(item) > -1;
            })[0] || list[0] || null;

        const envValues = cfg.environments.map(function (item) {
            return item.value;
        });
        const fallbackEnv =
            (cfg.environments.filter(function (item) {
                return item.default;
            })[0] || cfg.environments[0] || {}).value || null;
        const queryEnv = query ? query.get(cfg.params.environment) : null;
        const storedEnv = typeof stored.env === "string" ? stored.env : null;
        state.env =
            [queryEnv, storedEnv].filter(function (item) {
                return item && envValues.indexOf(item) > -1;
            })[0] || fallbackEnv;

        state.debug = {};
        state.values = {};
        cfg.debugOptions.forEach(function (option) {
            if (optionKind(option) === "switch") {
                let checked = !!option.default;
                if (stored.debug && typeof stored.debug[option.id] === "boolean") {
                    checked = stored.debug[option.id];
                }
                if (query && query.get(option.param) !== null) {
                    checked = isOn(query.get(option.param));
                }
                state.debug[option.id] = checked;
                return;
            }

            let value = option.default === undefined || option.default === null ? "" : String(option.default);
            if (stored.values && typeof stored.values[option.id] === "string") {
                value = stored.values[option.id];
            }
            if (query && query.get(option.param) !== null) {
                value = query.get(option.param);
            }
            state.values[option.id] = value;
        });
    }

    function persistSelection() {
        if (!cfg.behavior.rememberSelection) return;
        storage.set(
            cfg.behavior.selectionKey,
            JSON.stringify({ ver: state.ver, env: state.env, debug: state.debug, values: state.values }),
        );
    }

    /* ------------------------------ 渲染控件 ------------------------------ */

    function renderVersionSelect() {
        const slot = $("versionSlot");
        slot.textContent = "";

        const select = document.createElement("mdui-select");
        select.id = "verSelect";
        select.setAttribute("variant", "outlined");
        select.setAttribute("placeholder", "选择版本");
        select.setAttribute("aria-label", "选择版本");

        state.list.forEach(function (version) {
            const item = document.createElement("mdui-menu-item");
            item.value = version;
            item.textContent = versionLabel(version);
            select.appendChild(item);
        });

        select.addEventListener("change", function () {
            state.ver = select.value;
            update();
        });

        // mdui 自带的箭头图标依赖 Material Icons 字体，这里用内联 SVG 兜底
        const wrapper = document.createElement("div");
        wrapper.className = "select";
        wrapper.appendChild(select);
        wrapper.insertAdjacentHTML(
            "beforeend",
            '<svg class="select__chevron" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="m7 9.5 5 5 5-5 1.4 1.4-6.4 6.4-6.4-6.4z"/></svg>',
        );

        slot.appendChild(wrapper);
        select.value = state.ver;

        if (cfg.ui.showVersionCount) {
            $("versionCount").textContent = "共 " + state.list.length + " 个版本";
        }
    }

    function renderEnvironment() {
        const slot = $("envSlot");
        slot.textContent = "";

        const group = document.createElement("mdui-segmented-button-group");
        group.setAttribute("selects", "single");
        group.setAttribute("full-width", "");

        cfg.environments.forEach(function (env) {
            const button = document.createElement("mdui-segmented-button");
            button.value = env.value;
            button.textContent = env.label;
            group.appendChild(button);
        });

        group.addEventListener("change", function () {
            const value = group.value;
            state.env = Array.isArray(value) ? value[0] : value;
            update();
        });

        slot.appendChild(group);
        group.value = state.env;
    }

    /**
     * 调试选项是否满足显示条件
     * when.environments：当前环境需在数组内
     * when.query：启动器地址上需存在的参数；null 表示只要存在
     */
    function optionKind(option) {
        return option.kind === "text" || option.kind === "select" ? option.kind : "switch";
    }

    /** 开关型：是否勾选；文本 / 下拉型：是否有内容 */
    function optionActive(option) {
        if (optionKind(option) === "switch") return !!state.debug[option.id];
        return String(state.values[option.id] || "").trim() !== "";
    }

    function optionVisible(option) {
        const when = option.when || cfg.debugOptionsDefaultWhen;
        if (!when) return true;

        if (
            Array.isArray(when.environments) &&
            when.environments.length &&
            when.environments.indexOf(state.env) === -1
        ) {
            return false;
        }

        if (when.query) {
            const keys = Object.keys(when.query);
            for (let i = 0; i < keys.length; i++) {
                const key = keys[i];
                const actual = pageQuery.get(key);
                if (actual === null) return false;
                const expected = when.query[key];
                if (
                    expected !== null &&
                    expected !== undefined &&
                    expected !== true &&
                    String(actual) !== String(expected)
                ) {
                    return false;
                }
            }
        }
        return true;
    }

    function visibleDebugOptions() {
        return cfg.debugOptions.filter(optionVisible);
    }

    /** 只在可见集合发生变化时重建行，避免无谓的 DOM 重排 */
    function syncDebugOptions(visible) {
        const key = visible
            .map(function (option) {
                return option.id;
            })
            .join("|");
        if (key === state.debugKey) return;
        state.debugKey = key;
        renderDebugOptions(visible);
    }

    function groupOf(option) {
        return option.group || "debug";
    }

    /** 按 debugGroups 的顺序整理可见选项所属分组 */
    function usedGroups(visible) {
        const meta = {};
        cfg.debugGroups.forEach(function (group) {
            meta[group.id] = group;
        });

        const order = [];
        visible.forEach(function (option) {
            const id = groupOf(option);
            if (order.indexOf(id) === -1) order.push(id);
        });

        return order.map(function (id) {
            return meta[id] || { id: id, label: id };
        });
    }

    const CHEVRON_SVG =
        '<svg class="optgroup__chevron" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 15.5 5.6 9.1 7 7.7l5 5 5-5 1.4 1.4z"/></svg>';

    function buildOptionRow(option) {
        const kind = optionKind(option);
        const row = document.createElement("div");
        row.className = kind === "switch" ? "row" : "row row--field";
        row.dataset.option = option.id;

        const text = document.createElement("div");
        text.className = "row__text";

        const label = document.createElement("span");
        label.className = "row__label";
        label.textContent = option.label;
        text.appendChild(label);

        if (option.hint) {
            const hint = document.createElement("span");
            hint.className = "row__hint";
            hint.textContent = option.hint;
            text.appendChild(hint);
        }

        row.appendChild(text);

        if (kind === "switch") {
            const toggle = document.createElement("mdui-switch");
            toggle.setAttribute("aria-label", option.label);
            toggle.checked = !!state.debug[option.id];
            toggle.addEventListener("change", function () {
                state.debug[option.id] = toggle.checked;
                update();
            });
            row.appendChild(toggle);
            return row;
        }

        if (kind === "text") {
            const field = document.createElement("mdui-text-field");
            field.setAttribute("variant", "outlined");
            field.setAttribute("placeholder", option.placeholder || option.param);
            field.setAttribute("aria-label", option.label);
            field.value = state.values[option.id] || "";
            field.addEventListener("input", function () {
                state.values[option.id] = field.value;
                update();
            });
            row.appendChild(field);
            return row;
        }

        // select
        const select = document.createElement("mdui-select");
        select.setAttribute("variant", "outlined");
        select.setAttribute("placeholder", "选择" + option.label);
        select.setAttribute("aria-label", option.label);
        (option.options || []).forEach(function (item) {
            const node = document.createElement("mdui-menu-item");
            node.value = item.value;
            node.textContent = item.label || item.value;
            select.appendChild(node);
        });
        select.addEventListener("change", function () {
            state.values[option.id] = select.value;
            update();
        });
        if (state.values[option.id]) select.value = state.values[option.id];

        // 与版本下拉一致：mdui 的箭头依赖 Material Icons 字体，这里补一个内联箭头
        const wrapper = document.createElement("div");
        wrapper.className = "select";
        wrapper.appendChild(select);
        wrapper.insertAdjacentHTML(
            "beforeend",
            '<svg class="select__chevron" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="m7 9.5 5 5 5-5 1.4 1.4-6.4 6.4-6.4-6.4z"/></svg>',
        );
        row.appendChild(wrapper);
        return row;
    }

    function renderDebugOptions(visible) {
        const slot = $("debugSlot");
        slot.textContent = "";

        if (!visible.length) {
            const hint = document.createElement("p");
            hint.className = "slot-hint";
            hint.textContent = cfg.debugOptionsEmptyHint;
            slot.appendChild(hint);
            return;
        }

        usedGroups(visible).forEach(function (group) {
            const options = visible.filter(function (option) {
                return groupOf(option) === group.id;
            });
            if (!options.length) return;

            const box = document.createElement("details");
            box.className = "optgroup";
            box.dataset.group = group.id;
            // 有已开启的项就默认展开，方便直接看到当前状态
            box.open = options.some(optionActive);

            const summary = document.createElement("summary");
            const name = document.createElement("span");
            name.className = "optgroup__name";
            name.textContent = group.label;
            const count = document.createElement("span");
            count.className = "optgroup__count";
            count.dataset.count = group.id;
            summary.appendChild(name);
            summary.appendChild(count);
            summary.insertAdjacentHTML("beforeend", CHEVRON_SVG);
            if (group.hint) summary.title = group.hint;

            const body = document.createElement("div");
            body.className = "optgroup__body";
            options.forEach(function (option) {
                body.appendChild(buildOptionRow(option));
            });

            box.appendChild(summary);
            box.appendChild(body);
            slot.appendChild(box);
        });
    }

    /** 刷新分组计数与总计数，不重建 DOM（避免折叠状态丢失） */
    function refreshDebugCounts(visible) {
        const totalOn = visible.filter(optionActive).length;

        Array.prototype.forEach.call(document.querySelectorAll("#debugSlot .optgroup"), function (box) {
            const id = box.dataset.group;
            const options = visible.filter(function (option) {
                return groupOf(option) === id;
            });
            const on = options.filter(optionActive).length;
            const target = box.querySelector("[data-count]");
            if (target) target.textContent = on ? "已开 " + on + " / " + options.length : options.length + " 项";
        });

        const head = $("debugCount");
        if (head) {
            head.textContent = visible.length ? totalOn ? "已开 " + totalOn + " / " + visible.length : visible.length + " 项" : "";
        }
    }

    function buildHashRows() {
        const list = $("hashList");
        if (!list) return;
        list.textContent = "";
        HASH_FIELDS.forEach(function (pair) {
            const row = document.createElement("div");
            row.className = "hashlist__row";

            const name = document.createElement("span");
            name.textContent = pair[1];

            const code = document.createElement("code");
            code.dataset.field = pair[0];
            code.textContent = "—";

            row.appendChild(name);
            row.appendChild(code);
            list.appendChild(row);
        });
    }

    /* ------------------------------ 启动链接 ------------------------------ */

    function buildLaunchUrl() {
        const url = new URL(cfg.entry, window.location.href);
        if (state.ver) url.searchParams.set(cfg.params.version, state.ver);
        else url.searchParams.delete(cfg.params.version);
        if (state.env) url.searchParams.set(cfg.params.environment, state.env);
        else url.searchParams.delete(cfg.params.environment);

        visibleDebugOptions().forEach(function (option) {
            if (optionKind(option) === "switch") {
                if (!state.debug[option.id]) {
                    url.searchParams.delete(option.param);
                    return;
                }
                const value = option.value === undefined || option.value === null ? "1" : String(option.value);
                url.searchParams.set(option.param, value);
                return;
            }

            const value = String(state.values[option.id] || "").trim();
            if (value) url.searchParams.set(option.param, value);
            else url.searchParams.delete(option.param);
        });
        return url;
    }

    /* ------------------------------ 刷新界面 ------------------------------ */

    function update() {
        const visible = visibleDebugOptions();
        syncDebugOptions(visible);

        const urlBox = $("urlBox");
        const urlText = $("urlText");
        const ready = !!(state.ver && state.data);

        urlText.textContent = ready ? buildLaunchUrl().href : "选择版本后生成链接";
        urlBox.classList.toggle("urlbox--empty", !ready);

        $("metaVer").textContent = state.ver ? versionLabel(state.ver) : "—";
        const envItem =
            cfg.environments.filter(function (item) {
                return item.value === state.env;
            })[0] || {};
        $("metaEnv").textContent = envItem.label || state.env || "—";
        $("envHint").textContent = envItem.hint || "";

        refreshDebugCounts(visible);

        const enabledDebug = visible.filter(optionActive);
        $("metaDebug").textContent = enabledDebug.length ? "开启 " + enabledDebug.length + " 项" : "关闭";
        $("metaDebugChip").classList.toggle("chip--accent", enabledDebug.length > 0);

        if (cfg.ui.showHashes) {
            const hashes = (state.data && state.ver && state.data[state.ver]) || {};
            Array.prototype.forEach.call(document.querySelectorAll("#hashList code"), function (code) {
                const value = hashes[code.dataset.field];
                code.textContent = typeof value === "string" && value ? value : "—";
            });
            $("hashBox").hidden = false;
        } else {
            $("hashBox").hidden = true;
        }

        $("openBtn").disabled = !ready;
        $("copyBtn").disabled = !ready;

        persistSelection();
    }

    /* ------------------------------ 复制 / 打开 ------------------------------ */

    function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text).then(
                function () {
                    return true;
                },
                function () {
                    return legacyCopy(text);
                },
            );
        }
        return Promise.resolve(legacyCopy(text));
    }

    function legacyCopy(text) {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.top = "-1000px";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        let ok = false;
        try {
            ok = document.execCommand("copy");
        } catch (err) {
            ok = false;
        }
        document.body.removeChild(area);
        return ok;
    }

    function openLaunch() {
        if (!state.ver) return;
        const href = buildLaunchUrl().href;
        if (cfg.behavior.openInNewTab) {
            const win = window.open(href, "_blank", "noopener,noreferrer");
            if (!win) toast("新标签页被拦截，请允许弹出窗口或手动复制链接");
        } else {
            window.location.href = href;
        }
    }

    function setupActions() {
        $("openBtn").addEventListener("click", openLaunch);

        $("copyBtn").addEventListener("click", function () {
            if (!state.ver) return;
            const href = buildLaunchUrl().href;
            copyText(href).then(function (ok) {
                toast(ok ? "链接已复制" : "复制失败，请手动选中链接复制");
            });
        });

        document.addEventListener("keydown", function (event) {
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                event.preventDefault();
                openLaunch();
            }
        });
    }

    /* ------------------------------ 文案 ------------------------------ */

    function applySiteText() {
        document.title = cfg.site.title || document.title;
        $("siteTitle").textContent = cfg.site.title || $("siteTitle").textContent;
        $("siteSubtitle").textContent = cfg.site.subtitle || "";
        $("siteSubtitle").hidden = !cfg.site.subtitle;
        $("footerNote").textContent = cfg.site.footerNote || "";
        $("footerNote").hidden = !cfg.site.footerNote;
    }

    /* ------------------------------ 错误状态 ------------------------------ */

    function renderError(message) {
        const slot = $("versionSlot");
        slot.textContent = "";

        const box = document.createElement("div");
        box.className = "state";

        const text = document.createElement("div");
        text.className = "state__text";
        text.textContent = message;

        const retry = document.createElement("mdui-button");
        retry.setAttribute("variant", "text");
        retry.textContent = "重试";
        retry.addEventListener("click", function () {
            retry.disabled = true;
            versionRequest = null;
            boot(true);
        });

        box.appendChild(text);
        box.appendChild(retry);
        slot.appendChild(box);

        $("openBtn").disabled = true;
        $("copyBtn").disabled = true;
        $("urlText").textContent = "版本数据不可用";
        $("urlBox").classList.add("urlbox--empty");
        $("versionCount").textContent = "";
    }

    /* ------------------------------ 启动 ------------------------------ */

    function boot(forceReload) {
        if (forceReload) window.verData = undefined;

        const slot = $("versionSlot");
        slot.innerHTML = '<div class="state state--loading"><div class="state__text">正在加载版本数据…</div></div>';

        loadVersionData(forceReload)
            .then(function (data) {
                state.data = data;
                state.list = buildVersionList(data);
                if (!state.list.length) throw new Error("版本数据文件里没有可用的版本");
                restoreSelection(state.list);
                renderVersionSelect();
                renderEnvironment();
                update();
                checkVersionNotice();
            })
            .catch(function (err) {
                console.error(err);
                renderError((err && err.message) || "版本数据加载失败");
            });
    }

    function init() {
        setupTheme();
        applySiteText();
        buildHashRows();
        setupActions();
        setupVersionNotice();
        setupAccount();
        boot(false);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();

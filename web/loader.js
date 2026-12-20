/**
 * KittenN 离线包启动器（版本穿越）
 *
 * 版本哈希数据不再内置在本文件里，统一从 web/verdata.js 读取（window.verData）。
 * 因此 editor.html 必须先加载 verdata.js，再加载 loader.js。
 *
 * URL 参数：
 *   ver  必填，版本号，必须是版本数据文件中存在的键
 *   env  可选，production（默认）/ development
 *
 * 其余参数（如启动器拼上的 blockJsonMatchDebug、kn-sdk-debug）本文件不解析，
 * 原样保留在地址栏里交给离线包自身处理。
 */
(function () {
    "use strict";

    /** CDN 资源根地址 */
    const PUBLIC_PATH = "https://creation.bcmcdn.com/neko/web/release";
    /** 默认环境 */
    const DEFAULT_ENV = "production";
    /** 拼接地址所需的内容哈希字段 */
    const HASH_KEYS = ["jsMain", "jsVendors", "jsBase", "jsCrcLibs", "cssMain", "cssBase"];

    const params = new URLSearchParams(window.location.search);
    const ver = params.get("ver");
    const env = params.get("env") || DEFAULT_ENV;

    /**
     * 同源 API 代理：离线包的接口直连 *.codemao.cn 会被 CORS（以及上游的 Origin 拦截）打掉，
     * 由 proxy-client.js 把 XHR / fetch 改写成 /__proxy/<host>/<path>，
     * 再由 Pages Function（functions/__proxy/[[path]].js）代发。?proxy=0 可关闭。
     */
    const proxyScript = params.get("proxy") === "0" ? "" : '<script src="./proxy-client.js"></script>';

    /** 缺数据/版本不存在时的兜底页面 */
    function renderError(title, detail) {
        document.write(`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${title}</title>
<style>
    html, body { height: 100%; margin: 0; }
    body {
        display: flex; align-items: center; justify-content: center;
        background: #e1e9fc; color: #3c4a6b; padding: 24px;
        font-family: system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    .box { max-width: 520px; width: 100%; }
    h1 { font-size: 20px; margin: 0 0 12px; }
    p { font-size: 14px; line-height: 1.7; margin: 0 0 16px; color: #51628c; }
    code { background: rgba(0, 0, 0, .06); padding: 1px 6px; border-radius: 4px; }
    a {
        display: inline-block; padding: 10px 20px; border-radius: 100px;
        background: #6536e8; color: #fff; text-decoration: none; font-size: 14px;
    }
</style>
</head>
<body>
<div class="box">
    <h1>${title}</h1>
    <p>${detail}</p>
    <a href="./">返回启动器</a>
</div>
</body>
</html>`);
    }

    const verData = window.verData;
    if (!verData || typeof verData !== "object") {
        renderError("缺少版本数据", '没有找到 <code>window.verData</code>，请确认 <code>verdata.js</code> 已在 <code>loader.js</code> 之前加载。');
        return;
    }

    if (!ver || !verData[ver]) {
        renderError(
            "未收录的版本：" + (ver || "(未指定)"),
            '请在地址栏带上 <code>?ver=版本号</code>，例如 <code>?ver=1.8.54</code>。可用版本见启动器首页。',
        );
        return;
    }

    /**
     * 旧版构建（0.x / 1.x）：资源不叫 main-vendors/crc_libs，不同版本 Asset 清单差异也很大，
     * verdata.js 里直接保存完整的 scripts/styles 清单（绝对 CDN 地址）。
     */
    const verEntry = verData[ver];
    const isLegacy = Array.isArray(verEntry.scripts) && verEntry.scripts.length > 0;
    const escapeAttr = (value) =>
        String(value)
            .replace(/&/g, "&amp;")
            .replace(/"/g, "&quot;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");

    /**
     * 补齐缺失的哈希：优先向更新版本回溯，其次向更旧版本回溯，最后用 latest 兜底。
     * 未改动的构建产物在相邻版本间哈希一致，所以这样补齐是安全的。
     */
    function resolveHashes(version) {
        const keys = Object.keys(verData);
        const index = keys.indexOf(version);
        const own = Object.assign({}, verData[version]);
        for (const key of HASH_KEYS) {
            if (own[key]) continue;
            for (let i = index - 1; i >= 0 && !own[key]; i--) {
                if (verData[keys[i]][key]) own[key] = verData[keys[i]][key];
            }
            for (let i = index + 1; i < keys.length && !own[key]; i++) {
                if (verData[keys[i]][key]) own[key] = verData[keys[i]][key];
            }
            if (!own[key] && verData.latest && verData.latest[key]) {
                own[key] = verData.latest[key];
            }
        }
        return own;
    }

    let assetScripts;
    let assetStyles;
    let legacyFlags = "";

    /**
     * 1.2.2 之前的旧版没有 #init-loading 节点与移除逻辑，注入加载动画会一直盖住页面；
     * 只给现代版本和归档页原本就带 init-loading 的旧版（verdata.initLoading）输出加载 UI。
     */
    const showLoading = !isLegacy || verEntry.initLoading === true;
    const loadingMarkup = showLoading
        ? `    <div id="init-loading" class="loadingWrapper">
        <div class="loadingAnimation"></div>
        <div id="loading-text"></div>
    </div>`
        : "";
    const loadingScript = showLoading
        ? `<script>!(function () {
        if (__IS_PC__) {
            var loadingDiv = document.querySelector(
                '#init-loading .loadingAnimation'
            );
            var img = document.createElement('img');
            img.src =
                'loading.gif';
            loadingDiv.appendChild(img);

            var messages = {
                'zh-cn': { 'loading.text': '正在努力加载中...' },
                'en-us': { 'loading.text': 'Loading, please wait...' },
                'fr-fr': {
                    'loading.text': 'Chargement en cours, veuillez patienter...',
                },
            };
            var language = localStorage.getItem('APP_LANGUAGE') || 'zh-cn';
            document.getElementById('loading-text').innerText =
                messages[language]['loading.text'];
        }
    })();</script>`
        : "";

    if (isLegacy) {
        assetScripts = verEntry.scripts
            .map((url) => `<script defer="defer" src="${escapeAttr(url)}"></script>`)
            .join("");
        assetStyles = (Array.isArray(verEntry.styles) ? verEntry.styles : [])
            .map((url) => `<link rel="stylesheet" href="${escapeAttr(url)}">`)
            .join("\n");
        const flags = verEntry.flags && typeof verEntry.flags === "object" ? verEntry.flags : {};
        legacyFlags = Object.keys(flags)
            .map((key) => `        window.${key} = ${JSON.stringify(flags[key])};`)
            .join("\n");
    } else {
        const { jsMain, jsVendors, jsBase, cssMain, cssBase, jsCrcLibs } = resolveHashes(ver);
        if (!jsMain) {
            renderError("版本数据不完整", `版本 <code>${ver}</code> 缺少 <code>main.js</code> 的哈希，无法启动。`);
            return;
        }
        assetScripts = `<script defer="defer" src="${PUBLIC_PATH}/static/js/base.${jsBase}.js"></script>
    <script defer="defer" src="${PUBLIC_PATH}/static/js/crc_libs.${jsCrcLibs}.js"></script>
    <script defer="defer" src="${PUBLIC_PATH}/static/js/main-vendors.${jsVendors}.js"></script>
    <script defer="defer" src="${PUBLIC_PATH}/static/js/main.${jsMain}.js"></script>`;
        assetStyles = `<script>
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = '${PUBLIC_PATH}/static/css/base.${cssBase}.css';
        document.head.appendChild(link);
    </script>


    <script>
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = '${PUBLIC_PATH}/static/css/main.${cssMain}.css';
        document.head.appendChild(link);
    </script>`;
    }

    console.log(ver);

    document.write(`
<!doctype html>
<html lang="en">

<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
    <meta name="environment" content="${escapeAttr(env)}" />
    <link rel="shortcut icon" href="/icon.ico" />
    <link rel="manifest" href="/manifest.json" />
    <title>KN ${ver}</title>
    <style>
        .loadingWrapper {
            width: 100%;
            height: 100%;
            z-index: var(--z-index-init-loading, 1);
            position: fixed;
            left: 0;
            top: 0;
            display: flex;
            justify-content: center;
            align-items: center;
            background: #e1e9fc;
            flex-direction: column;
            color: #51628c;
            font-size: 14px;
        }

        .loadingWrapper .loadingAnimation {
            width: 200px;
            height: 200px;
            margin-bottom: 16px;
        }

        .loadingWrapper .loadingAnimation img {
            width: 100%;
            height: 100%;
        }
    </style>
    <script>!function () { "use strict"; "undefined" !== typeof window && function () { var e = 3, t = 500, r = {}; function a(a) { var n = ""; if ("SCRIPT" === a.tagName ? n = a.src : "LINK" === a.tagName && (n = a.href), n) { var o = new URL(n, window.location.href), c = o.origin + o.pathname, i = (r[c] || 0) + 1; if (r[c] = i, i > e) console.error("\u8d44\u6e90\u52a0\u8f7d\u5931\u8d25\uff0c\u5df2\u8fbe\u5230\u6700\u5927\u91cd\u8bd5\u6b21\u6570(".concat(e, "): ").concat(n)); else { var s = Math.min(i * t, 3e3); console.warn("\u8d44\u6e90\u52a0\u8f7d\u5931\u8d25\uff0c".concat(s, "ms\u540e\u8fdb\u884c\u7b2c").concat(i, "\u6b21\u91cd\u8bd5: ").concat(n)), setTimeout((function () { var e = a.parentNode; if (e) { var t = function (e, t) { try { var r = new URL(e, window.location.href); return r.searchParams.set("_retry", t.toString()), r.toString(); } catch (a) { return e + (e.includes("?") ? "&" : "?") + "_retry=" + t; } }(n, i), r = null; if ("SCRIPT" === a.tagName) { var o = document.createElement("script"); o.src = t, Array.from(a.attributes).forEach((function (e) { "src" !== e.name.toLowerCase() && o.setAttribute(e.name, e.value); })), a.hasAttribute("defer") && (o.defer = !0), a.hasAttribute("async") && (o.async = !0), r = o; } else if ("LINK" === a.tagName && "stylesheet" === a.rel) { var c = document.createElement("link"); c.rel = "stylesheet"; c.href = t, Array.from(a.attributes).forEach((function (e) { "href" !== e.name.toLowerCase() && "rel" !== e.name.toLowerCase() && c.setAttribute(e.name, e.value); })), r = c; } r && e.replaceChild(r, a); } else console.error("\u65e0\u6cd5\u91cd\u8bd5\uff0c\u5143\u7d20\u5df2\u4eceDOM\u79fb\u9664: ".concat(n)); }), s); } } } window.addEventListener("error", (function (e) { var t = e.target; t && ("SCRIPT" === t.tagName || "LINK" === t.tagName && "stylesheet" === t.rel) && (e.preventDefault(), e.stopPropagation(), a(t)); }), !0); }(); }();
    </script>
    <script>if (typeof globalThis === 'undefined') {
            window.globalThis = window;
        }
        window.__IS_MOBILE__ =
            navigator.userAgent.match(
                /(iPhone|iPod|Android|ios|iOS|iPad|WebOS|Symbian|Windows Phone|Phone)/i
            ) ||
            (/Macintosh/i.test(navigator.userAgent) &&
                navigator.maxTouchPoints &&
                navigator.maxTouchPoints > 1);
        window.__IS_PC__ = !__IS_MOBILE__;
        window.__IS_MINIPROGRAM__ =
            window.__wxjs_environment === 'miniprogram' ||
            /miniProgram/i.test(navigator.userAgent);
        window.__NEKO_TIME_OBJ__ = {
            nekoInitTime: Date.now(),
        };
        window.__SHOW_SDK_LOG__ = false;
        window.__SHOW_JUDGE_BLOCK_MESSAGE__ = false;
        window.__SDK_INITIALIZED__ = false;
${legacyFlags}

        function isAndroid() {
            if (/Android/i.test(navigator.userAgent)) {
                return true;
            } else {
                return false;
            }
        }
        function isIos13LaterIpad() {
            return (
                /Macintosh/i.test(navigator.userAgent) &&
                navigator.maxTouchPoints &&
                navigator.maxTouchPoints > 1
            );
        }
        function isHuaweiM6() {
            return /VRD-W(10|09)/.test(navigator.userAgent);
        }
        function isHuaweiM5() {
            return /JDN2-AL50/.test(navigator.userAgent);
        }
        // 步步高 S5 ~ S10
        function isBBKS() {
            const ua = navigator.userAgent;
            if (/vivo|Galaxy|SM-|GT-|SAMSUNG/i.test(ua)) {
                return false;
            }
            return /;\\s*S(?:[5-9]|10)(?:\\s+Pro)?(?:\\s+Build|[);])/.test(ua);
        }
        function isHuaweiMatePadPro() {
            return /HUAWEIMRX-W29/.test(navigator.userAgent);
        }
        function isHarmonyPad() {
            return (
                /OpenHarmony/i.test(navigator.userAgent) &&
                /Tablet/.test(navigator.userAgent)
            );
        }
        function isHonorPad5() {
            return /JDN2-W09HN/.test(navigator.userAgent);
        }
        function isHuaweiMatePad() {
            return /BAH3-W59/.test(navigator.userAgent);
        }
        function isPad() {
            const ua = navigator.userAgent;
            const isFireFox = /(?:Firefox)/.test(ua);
            return (
                /(?:iPad|PlayBook|Pad|HarmonyNext_tablet)/.test(ua) ||
                (isAndroid() && !/(?:Mobile)/.test(ua)) ||
                (isFireFox && /(?:Tablet)/.test(ua)) ||
                isIos13LaterIpad() ||
                isHuaweiM6() ||
                isHuaweiM5() ||
                isHonorPad5() ||
                isBBKS() ||
                isHuaweiMatePadPro() ||
                isHuaweiMatePad() ||
                isHarmonyPad()
            );
        }
        function isClassInIframe() {
            return (
                navigator.userAgent.includes('ClassIn') ||
                location.search.includes('classIn')
            );
        }
        window.__IS_PAD__ = isPad();
        let PAD_ZOOM = window.__IS_PAD__
            ? Number(
                ((window.innerHeight || window.screen.height) / 768).toFixed(2)
            )
            : 1;
        if (isClassInIframe() && __IS_PAD__) {
            PAD_ZOOM = Math.max(PAD_ZOOM, 0.8);
        }
        window.__PAD_ZOOM__ = PAD_ZOOM;
        window.__KIDS_ZOOM__ = 1.1;
        console.info('PAD_ZOOM', PAD_ZOOM);

        document.head.insertAdjacentHTML(
            'beforeend',
            \`<style>
        :root {
          --pad-zoom: \${PAD_ZOOM};
        }
        </style>\`
        );</script>
    ${proxyScript}
    ${assetScripts}
    ${assetStyles}
</head>

<body>
    <div id="root"></div>
${loadingMarkup}
</body>
${loadingScript}

</html>`);
})();

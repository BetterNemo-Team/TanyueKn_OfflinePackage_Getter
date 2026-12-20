/**
 * KittenN 离线包 —— API 同源代理客户端（登录弹窗页面里也会被注入）
 *
 * 两件事：
 *   1. 把离线包发往 *.codemao.cn 的 XHR / fetch 改写成同源的
 *      /__proxy/<host>/<path>，由 Cloudflare Pages Function
 *      （functions/__proxy/[[path]].js）代发，绕开上游「按来源」的 CORS 白名单。
 *   2. 把登录弹窗的 iframe 换成同源代理地址 —— 登录页的接口请求、Set-Cookie 都会落在本站；
 *      上游 Domain=.codemao.cn 的 Cookie 由代理改写成 Path=/__proxy/，后续所有上游代理请求
 *      自动带上，登录态完全走 HttpOnly Cookie，不在 localStorage 里存 token。
 *
 * 为什么只改 XHR / fetch：
 *   · 离线包所有接口调用都走 axios，浏览器里 axios 用的是 XMLHttpRequest；
 *   · <script>/<link>/<img>/<audio> 这类标签加载不受 CORS 约束，改走代理
 *     只会白白多绕一跳；WebSocket 同理，所以都不动。
 *
 * 关闭方式：启动链接上加 ?proxy=0（启动器的「调试 → 关闭 API 代理」开关）。
 * 注意：关掉之后登录态也会一起失效（接口不走代理就没有本站 Cookie）。
 *
 * 白名单与 functions/__proxy/[[path]].js 保持一致：*.codemao.cn。
 */
(function () {
    "use strict";

    var PREFIX = "/__proxy/";

    /** 旧版曾把登录 token 写进 localStorage，已改为代理 Cookie，顺手清掉遗留值 */
    try {
        localStorage.removeItem("kn-editor-token");
    } catch (err) {
        /* ignore */
    }

    /** CDN / 上传 / 埋点：自带跨域头或走标签加载，绕代理只会更慢 */
    var SKIP_HOSTS = {
        "creation.bcmcdn.com": 1,
        "creation.codemao.cn": 1,
        "static.codemao.cn": 1,
        "static-am.codemao.cn": 1,
        "dev-static.codemao.cn": 1,
        "dev-cdn-common.codemao.cn": 1,
        "kn-cdn.codemao.cn": 1,
        "cdn-community.codemao.cn": 1,
        "download.codemao.cn": 1,
        "online-education.codemao.cn": 1,
        "shence-data.codemao.cn": 1,
        "creation-sentry-forward.codemao.cn": 1,
        "up.qbox.me": 1,
    };

    var enabled = true;
    var forceProduction = false;
    try {
        var params = new URLSearchParams(window.location.search);
        enabled = params.get("proxy") !== "0";
        // 调试开关：非生产域名一律改写成生产域名（dev-* 那些域名公网不可达）
        forceProduction = params.get("forceProd") === "1";
    } catch (err) {
        /* ignore */
    }
    if (!enabled) return;

    function shouldProxyHost(hostname) {
        var host = String(hostname || "").toLowerCase();
        if (!host) return false;
        if (SKIP_HOSTS[host]) return false;
        return host.slice(-11) === ".codemao.cn";
    }

    /**
     * 非生产域名 → 生产域名。
     *
     * 依据离线包自己的环境映射表（main.js 里的 o.ZP）：
     *   production:  t=""       n="api"           i="api"
     *   development: t="dev-"   n="backend-dev"   i="backend-dev"
     *   test:        t="test-"  n="test-api"      i="test-api"
     *   staging:     t="staging-" n="backend-test" i="backend-test"
     * 所以 dev-api-creation → api-creation、backend-dev → api、test-api → api，其余按前缀剥。
     */
    var PROD_ALIASES = {
        "backend-dev.codemao.cn": "api.codemao.cn",
        "backend-test.codemao.cn": "api.codemao.cn",
        "test-api.codemao.cn": "api.codemao.cn",
    };
    var ENV_PREFIX = /^(dev|test|staging|test\d+)-(.+)$/;

    function toProductionHost(hostname) {
        var host = String(hostname || "").toLowerCase();
        if (PROD_ALIASES[host]) return PROD_ALIASES[host];
        var matched = ENV_PREFIX.exec(host);
        if (matched && matched[2].slice(-11) === ".codemao.cn") return matched[2];
        return host;
    }

    /**
     * 需要代理则返回同源路径，否则返回 null（原样放行）
     * @param {string} raw
     * @returns {string|null}
     */
    function rewrite(raw) {
        if (!raw) return null;
        var text = String(raw);
        if (text.indexOf(PREFIX) === 0) return null;
        if (text.slice(0, 2) === "//") text = "https:" + text;

        var url;
        try {
            url = new URL(text, window.location.href);
        } catch (err) {
            return null;
        }

        if (url.protocol !== "https:" && url.protocol !== "http:") return null;
        if (url.origin === window.location.origin) return null;
        if (!shouldProxyHost(url.hostname)) return null;

        // forceProd：dev-/test-/staging- 一律改走生产（这些域名从公网根本不可达）
        if (forceProduction) url.hostname = toProductionHost(url.hostname);

        return PREFIX + url.hostname + url.pathname + url.search;
    }

    /* ------------------------------ XHR ------------------------------ */

    /** 被代理的请求最少给这么长的超时（毫秒） */
    var PROXIED_MIN_TIMEOUT = 60000;
    /** 超过这个时长就打一条慢请求日志，方便定位是哪一跳慢 */
    var SLOW_MS = 5000;

    var XHR = window.XMLHttpRequest;
    if (XHR && XHR.prototype) {
        var nativeOpen = XHR.prototype.open;
        var nativeSend = XHR.prototype.send;

        XHR.prototype.open = function (method, url) {
            var args = Array.prototype.slice.call(arguments);
            this.__knUrl = String(url);
            var next = rewrite(url);
            if (next) {
                args[1] = next;
                this.__knUrl = next;
            }
            return nativeOpen.apply(this, args);
        };

        /**
         * 放宽被代理请求的超时。
         *
         * 离线包的 axios 统一写死 20s；而请求要绕一圈 Worker 再到国内源
         * （实测同一接口：直连 0.36s，走代理 5.8s，波动更大），登录验票那种
         * 本身就要几秒的接口很容易顶到 20s 被 axios 自己 abort
         * （"ECONNABORTED: timeout of 20000 ms exceeded"）。
         * 这里只在「真正走了代理」的请求上抬高下限，不代理的原样保留。
         */
        var timeoutDesc = Object.getOwnPropertyDescriptor(XHR.prototype, "timeout");
        if (timeoutDesc && timeoutDesc.set && timeoutDesc.get) {
            Object.defineProperty(XHR.prototype, "timeout", {
                configurable: true,
                enumerable: timeoutDesc.enumerable,
                get: timeoutDesc.get,
                set: function (value) {
                    var proxied = this.__knUrl && String(this.__knUrl).indexOf(PREFIX) === 0;
                    var number = Number(value);
                    if (proxied && number > 0 && number < PROXIED_MIN_TIMEOUT) {
                        return timeoutDesc.set.call(this, PROXIED_MIN_TIMEOUT);
                    }
                    return timeoutDesc.set.call(this, value);
                },
            });
        }

        XHR.prototype.send = function () {
            var self = this;

            if (this.__knUrl && String(this.__knUrl).indexOf(PREFIX) === 0) {
                var started = Date.now();
                var report = function (outcome) {
                    var cost = Date.now() - started;
                    if (cost >= SLOW_MS) {
                        console.warn("[kn-proxy] 慢请求 " + cost + "ms (" + outcome + ") " + self.__knUrl);
                    }
                };
                this.addEventListener("load", function () {
                    report("status " + self.status);
                });
                this.addEventListener("error", function () {
                    report("network error");
                });
                this.addEventListener("timeout", function () {
                    report("timeout");
                });
            }

            return nativeSend.apply(this, arguments);
        };
    }

    /* ------------------------------ fetch ------------------------------ */

    var nativeFetch = window.fetch;
    if (nativeFetch) {
        window.fetch = function (input, init) {
            var target = input;

            if (typeof input === "string" || input instanceof URL) {
                var next = rewrite(String(input));
                if (next) target = next;
            } else if (window.Request && input instanceof window.Request) {
                var nextUrl = rewrite(input.url);
                if (nextUrl) {
                    try {
                        target = new window.Request(nextUrl, input);
                    } catch (err) {
                        target = input;
                    }
                }
            }

            // 改写到同源 /__proxy/ 后，浏览器默认会带上该路径下的代理 Cookie
            return nativeFetch.call(this, target, init);
        };
    }

    /* ------------------------------ 登录 iframe 同源化 ------------------------------ */

    /**
     * 登录弹窗指向 shequ.codemao.cn/codemao_login；这里换成同源路由 /codemao_login
     * （**保留原始路径**），让登录页的接口请求也能走代理、把 Set-Cookie 落在本站。
     *
     * 不能复用 /__proxy/<host>/codemao_login：登录页是社区 SPA，按
     * location.pathname 匹配路由，前缀一变就直接渲染「404 页面找不到」。
     * 上游主机由 functions/codemao_login.js 按 URL 上的 env 参数决定。
     */
    function rewriteIframeSrc(value) {
        if (!value) return null;
        var text = String(value);
        if (text.indexOf(PREFIX) === 0) return null;

        var url;
        try {
            url = new URL(text, window.location.href);
        } catch (err) {
            return null;
        }
        if (url.pathname.indexOf("/codemao_login") !== 0) return null;
        if (!shouldProxyHost(url.hostname)) return null;
        if (url.origin === window.location.origin) return null;
        return url.pathname + url.search;
    }

    var nativeSetAttribute = window.Element && window.Element.prototype.setAttribute;
    if (nativeSetAttribute) {
        window.Element.prototype.setAttribute = function (name, value) {
            if (this.tagName === "IFRAME" && String(name).toLowerCase() === "src") {
                var next = rewriteIframeSrc(value);
                if (next) return nativeSetAttribute.call(this, name, next);
            }
            return nativeSetAttribute.apply(this, arguments);
        };
    }

    var iframeProto = window.HTMLIFrameElement && window.HTMLIFrameElement.prototype;

    /** src 访问器可能挂在原型链上层，逐层找 */
    function findSrcDescriptor(proto) {
        var current = proto;
        while (current) {
            var descriptor = Object.getOwnPropertyDescriptor(current, "src");
            if (descriptor && descriptor.set) return descriptor;
            current = Object.getPrototypeOf(current);
        }
        return null;
    }

    var srcDescriptor = findSrcDescriptor(iframeProto);
    if (iframeProto && srcDescriptor) {
        Object.defineProperty(iframeProto, "src", {
            configurable: true,
            enumerable: srcDescriptor.enumerable,
            get: srcDescriptor.get,
            set: function (value) {
                var next = rewriteIframeSrc(value);
                return srcDescriptor.set.call(this, next || value);
            },
        });
    }

    /** 兜底：src 已经被写进 DOM（例如 innerHTML 插入）的情况 */
    if (window.MutationObserver && document.documentElement) {
        new MutationObserver(function (records) {
            for (var i = 0; i < records.length; i++) {
                var record = records[i];
                var nodes = [];
                if (record.type === "attributes") {
                    nodes.push(record.target);
                } else {
                    for (var j = 0; j < record.addedNodes.length; j++) nodes.push(record.addedNodes[j]);
                }
                for (var k = 0; k < nodes.length; k++) {
                    var node = nodes[k];
                    if (!node || node.tagName !== "IFRAME") continue;
                    var next = rewriteIframeSrc(node.getAttribute("src"));
                    if (next) nativeSetAttribute.call(node, "src", next);
                }
            }
        }).observe(document.documentElement, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["src"],
        });
    }

    /** 排查用：window.__knProxy */
    window.__knProxy = {
        prefix: PREFIX,
        authMode: "cookie",
        forceProduction: forceProduction,
        rewrite: rewrite,
        rewriteIframeSrc: rewriteIframeSrc,
        toProductionHost: toProductionHost,
    };

    console.info(
        "[kn-proxy] *.codemao.cn 接口已改走 " +
            PREFIX +
            "（Cookie 鉴权，加 ?proxy=0 可关闭）" +
            (forceProduction ? "；非生产域名已映射到生产环境" : ""),
    );
})();

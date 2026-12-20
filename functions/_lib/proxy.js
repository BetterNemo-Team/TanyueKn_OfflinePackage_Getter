/**
 * 反向代理内核（被 functions/__proxy/[[path]].js 与 functions/codemao_login.js 共用）
 *
 * 为什么需要代理：
 *   *.codemao.cn 的接口只对 codemao 自家域名（shequ / kn）回
 *   Access-Control-Allow-Origin，对 pages.dev 直接 "Invalid CORS request"；
 *   api-creation 甚至带 Origin 就 403。唯一可靠的绕法是同源代发。
 *
 * 改这个文件前务必知道的四件事：
 *   1. 必须删掉 Origin / Referer，否则上游 CORS 过滤器直接拒。
 *   2. 只在 *.codemao.cn 范围内转发，别放开到任意域名（否则就是公开开放代理）。
 *   3. Cookie 要做域转换：上游 Set-Cookie 去掉 Domain，按上游域写回 pages.dev 上的 Path：
 *      Domain=*.codemao.cn 的共享 Cookie 落到 /__proxy/（各代理上游都能带上，等价于上游
 *      .codemao.cn 跨子域共享），host-only Cookie 落在 /__proxy/<host>/。不做这层，登录态落不到本站。
 *   4. 响应里的 content-encoding / content-length 不能透传：Workers 的 fetch
 *      已经解压过，原样带回会让浏览器解码失败。
 */

export const PREFIX = "/__proxy/";
export const PROXY_CLIENT = "/proxy-client.js";

/**
 * 登录页上游主机。
 *
 * 只指生产环境：dev-shequ / test-shequ 这些域名从公网不可达（DNS 都解析不了），
 * 指过去只会得到 502。离线包的 env 参数照样透传，登录页本身用哪套配置由
 * 上游页面决定，与 KN 选的环境无关。
 */
export const LOGIN_HOST = "shequ.codemao.cn";

/** 只代理 codemao 自家域 */
export function isCodemaoHost(host) {
    return host === "codemao.cn" || host.slice(-11) === ".codemao.cn";
}

/** 逐跳头 + 会让上游 CORS 过滤器判定「非预期来源」的头，一律不发 */
const DROP_REQUEST_HEADERS = new Set([
    "host",
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
    "content-length",
    "origin",
    "referer",
    "accept-encoding",
    "cdn-loop",
    "cf-connecting-ip",
    "cf-connecting-ipv6",
    "cf-ipcountry",
    "cf-ray",
    "cf-visitor",
    "cf-worker",
    "cf-ew-via",
    "x-forwarded-for",
    "x-forwarded-proto",
    "x-forwarded-host",
    "x-real-ip",
    "true-client-ip",
]);

/** 响应里不能原样透传的头 */
const DROP_RESPONSE_HEADERS = new Set([
    "content-encoding",
    "content-length",
    "transfer-encoding",
    "connection",
    "keep-alive",
    "set-cookie",
    "server",
    "alt-svc",
    "via",
    "cf-cache-status",
    "cf-ray",
    "x-cache",
    "content-security-policy",
    "content-security-policy-report-only",
    "x-frame-options",
]);

const TIMEOUT_MS = 30000;

export function json(status, payload) {
    return new Response(JSON.stringify(payload, null, 2), {
        status,
        headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}

function forwardRequestHeaders(source) {
    const headers = new Headers();
    source.forEach(function (value, key) {
        const name = key.toLowerCase();
        if (DROP_REQUEST_HEADERS.has(name)) return;
        if (name.slice(0, 4) === "sec-") return;
        headers.set(key, value);
    });
    return headers;
}

/**
 * 上游 Cookie 的 Domain 决定它在 pages.dev 上的 Path：
 *   Domain=.codemao.cn  → Path=/__proxy/（跨本站代理的各个 codemao 上游共享，等价上游 .codemao.cn）
 *   Domain=某.codemao.cn → Path=/__proxy/某.codemao.cn/
 *   host-only            → Path=/__proxy/<host>/
 */
function cookiePathFor(host, domainAttr) {
    if (!domainAttr) return PREFIX + host + "/";
    const domain = domainAttr.replace(/^\./, "").toLowerCase();
    if (domain === "codemao.cn") return PREFIX;
    if (domain.slice(-11) === ".codemao.cn") return PREFIX + domain + "/";
    return PREFIX + host + "/";
}

/**
 * 把上游的 Set-Cookie 改写成本站可用的 Cookie。
 * 去掉 Domain，按原始作用域重写 Path；不同上游的 host-only 会话不会互相覆盖。
 */
function relaySetCookie(value, host, secure) {
    const parts = String(value).split(";");
    const pair = parts.shift();
    if (!pair || pair.indexOf("=") === -1) return null;

    const attrs = [];
    let hasSecure = false;
    let domainAttr = "";
    for (const raw of parts) {
        const attr = raw.trim();
        if (!attr) continue;
        const name = attr.split("=")[0].trim().toLowerCase();
        if (name === "domain") {
            domainAttr = attr.slice(attr.indexOf("=") + 1).trim();
            continue;
        }
        if (name === "path" || name === "samesite") continue;
        if (name === "secure") {
            hasSecure = true;
            continue;
        }
        attrs.push(attr);
    }
    attrs.push("Path=" + cookiePathFor(host, domainAttr));
    attrs.push("SameSite=Lax");
    if (hasSecure || secure) attrs.push("Secure");

    return pair.trim() + "; " + attrs.join("; ");
}

/** 代理出去的 HTML 都要注入改写脚本，否则页内请求还是会撞 CORS */
function injectProxyClient(html) {
    if (html.indexOf("proxy-client.js") > -1) return html;
    const tag = '<script src="' + PROXY_CLIENT + '"></script>';
    const head = html.match(/<head[^>]*>/i);
    if (head) {
        const at = head.index + head[0].length;
        return html.slice(0, at) + tag + html.slice(at);
    }
    return tag + html;
}

/**
 * 把 request 转发到 https://<host><path><search>
 * @param {Request} request
 * @param {string} host 上游主机（必须在 *.codemao.cn 内）
 * @param {string} path 上游路径（以 / 开头）
 * @param {string} search 原始查询串（含 ?，可为空）
 */
export async function proxyTo(request, host, path, search) {
    const target = "https://" + host + path + (search || "");

    let body;
    if (request.method !== "GET" && request.method !== "HEAD") {
        // 缓冲而不是流式透传：这些接口的请求体都是小 JSON，
        // 缓冲后不依赖 runtime 的 duplex 行为，行为更可控。
        const buffer = await request.arrayBuffer();
        if (buffer.byteLength) body = buffer;
    }

    const controller = new AbortController();
    const timer = setTimeout(function () {
        controller.abort();
    }, TIMEOUT_MS);

    let upstream;
    try {
        upstream = await fetch(target, {
            method: request.method,
            headers: forwardRequestHeaders(request.headers),
            body: body,
            redirect: "follow",
            signal: controller.signal,
        });
    } catch (err) {
        const message = err && err.message ? err.message : String(err);
        const aborted = controller.signal.aborted;
        return json(aborted ? 504 : 502, {
            error: aborted ? "upstream timeout" : "upstream fetch failed",
            target: target,
            message: message,
        });
    } finally {
        clearTimeout(timer);
    }

    const secure = new URL(request.url).protocol === "https:";

    const headers = new Headers();
    upstream.headers.forEach(function (value, key) {
        if (DROP_RESPONSE_HEADERS.has(key.toLowerCase())) return;
        headers.set(key, value);
    });

    // Cookie 域转换：上游 -> 本站
    const setCookies =
        typeof upstream.headers.getSetCookie === "function"
            ? upstream.headers.getSetCookie()
            : [upstream.headers.get("set-cookie")].filter(Boolean);
    for (const cookie of setCookies) {
        const relayed = relaySetCookie(cookie, host, secure);
        if (relayed) headers.append("set-cookie", relayed);
    }

    headers.set("x-kn-proxy", host);

    const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
    if (contentType.indexOf("text/html") > -1) {
        const html = await upstream.text();
        headers.delete("content-length");
        return new Response(injectProxyClient(html), {
            status: upstream.status,
            statusText: upstream.statusText,
            headers: headers,
        });
    }

    if (request.method === "HEAD" || upstream.status === 204 || upstream.status === 304) {
        return new Response(null, { status: upstream.status, headers: headers });
    }

    return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: headers,
    });
}

/**
 * /__proxy/<上游主机名>/<原始路径>?<原始查询>  →  https://<上游主机名>/<原始路径>?<原始查询>
 *
 * 例：/__proxy/api.codemao.cn/tiger/v3/web/accounts/profile
 *     →  https://api.codemao.cn/tiger/v3/web/accounts/profile
 *
 * 内核与共同约定见 functions/_lib/proxy.js。
 */

import { PREFIX, isCodemaoHost, json, proxyTo } from "../_lib/proxy.js";

export async function onRequest(context) {
    const request = context.request;
    const url = new URL(request.url);

    if (url.pathname.slice(0, PREFIX.length) !== PREFIX) return json(404, { error: "not a proxy route" });

    const rest = url.pathname.slice(PREFIX.length);

    // 部署自检：GET /__proxy/__health
    if (rest === "__health") {
        return json(200, { ok: true, scope: "*.codemao.cn", prefix: PREFIX });
    }

    const slash = rest.indexOf("/");
    const host = (slash === -1 ? rest : rest.slice(0, slash)).toLowerCase();
    const path = slash === -1 ? "/" : rest.slice(slash);

    if (!isCodemaoHost(host)) return json(403, { error: "host not allowed", host: host });

    if (request.method === "OPTIONS") {
        return new Response(null, {
            status: 204,
            headers: {
                "access-control-allow-origin": "*",
                "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS",
                "access-control-allow-headers": "*",
                "access-control-max-age": "86400",
            },
        });
    }

    return proxyTo(request, host, path, url.search);
}

#!/usr/bin/env node
/**
 * 从 web/achieves/{version}.html 中提取版本哈希数据，写入版本数据文件 web/verdata.js。
 * 额外提取 crc_libs，并给出相邻版本的 hash 变动报告。
 *
 * 版本数据文件是唯一的版本来源，web/loader.js 只读取 window.verData，不再内置数据。
 *
 * 用法：
 *   node extract.js                                  # 扫描 web/achieves，写入 web/verdata.js
 *   node extract.js web/achieves                     # 指定目录
 *   node extract.js web/achieves web/verdata.js      # 指定目录 + 输出文件
 *   node extract.js --report CHANGES.txt             # 同时把变动报告写入文件
 *   node extract.js --stdout                         # 只打印到 stdout，不写文件
 */
'use strict';

const fsp = require('fs/promises');
const path = require('path');

// jsCrcLibs 加进来，防止 crc_libs 的 hash 后续变动
const HASH_KEYS = ['jsMain', 'jsVendors', 'jsBase', 'jsCrcLibs', 'cssMain', 'cssBase'];
const KEY_TO_FILE = {
    jsMain: 'main.js',
    jsVendors: 'main-vendors.js',
    jsBase: 'base.js',
    jsCrcLibs: 'crc_libs.js',
    cssMain: 'main.css',
    cssBase: 'base.css',
};
const DEFAULT_DIR = 'web/achieves';
const DEFAULT_OUT = 'web/verdata.js';
const USAGE = `
用法: node extract.js [目录] [输出文件] [--report 报告文件] [--stdout]

参数:
  目录        包含 {version}.html 的目录，默认 ${DEFAULT_DIR}
  输出文件    版本数据文件路径，默认 ${DEFAULT_OUT}
  --report    额外把"相邻版本变动报告"写入指定文件（同时始终打印到 stderr）
  --stdout    不写文件，仅把版本数据打印到 stdout

版本数据文件内容为 \`window.verData = {...}\`，由 web/loader.js 与
web/launcher.config.js 指定版本数据文件路径的启动器页共同读取。

示例:
  node extract.js
  node extract.js web/achieves web/verdata.js
  node extract.js --report CHANGES.txt
  node extract.js --stdout | head
`.trim();

/* ---------------------------- 解析 HTML ---------------------------- */

/**
 * 提取 window.verData = {...} 对象。
 * 用花括号配对方式截取字面量，再用 new Function 求值（源文件是自家构建产物，可信任）。
 */
function extractVerDataObject(html) {
    const anchor = html.indexOf('window.verData');
    if (anchor === -1) return null;

    const start = html.indexOf('{', anchor);
    if (start === -1) return null;

    let depth = 0;
    let end = -1;
    for (let i = start; i < html.length; i++) {
        const ch = html[i];
        if (ch === '{') depth++;
        else if (ch === '}') {
            depth--;
            if (depth === 0) {
                end = i + 1;
                break;
            }
        }
    }
    if (end === -1) return null;

    try {
        const obj = new Function(`return (${html.slice(start, end)});`)();
        return obj && typeof obj === 'object' ? obj : null;
    } catch {
        return null;
    }
}

/**
 * 抓取页面引用的外部脚本、样式与内联全局开关（按文档出现顺序）。
 * 兼容两种样式写法：
 *   <link rel="stylesheet" href="...">（rel/href 顺序不限）
 *   <script>var link=document.createElement('link'); link.href='...'</script>
 */
function collectAssets(html) {
    const scripts = [];
    for (const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)) {
        if (!scripts.includes(m[1])) scripts.push(m[1]);
    }

    const refs = [];
    for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
        const tag = m[0];
        if (!/rel\s*=\s*["']stylesheet["']/i.test(tag)) continue;
        const hm = tag.match(/href\s*=\s*["']([^"']+)["']/i);
        if (hm) refs.push({ i: m.index, u: hm[1] });
    }
    for (const m of html.matchAll(/link\.href\s*=\s*['"]([^'"]+)['"]/g)) {
        refs.push({ i: m.index, u: m[1] });
    }
    refs.sort((a, b) => a.i - b.i);
    const styles = [];
    for (const r of refs) {
        if (!styles.includes(r.u)) styles.push(r.u);
    }

    const flags = {};
    for (const m of html.matchAll(/window\.(__[A-Z0-9_]+__)\s*=\s*(true|false)(?=[;\s<])/g)) {
        flags[m[1]] = m[2] === 'true';
    }
    for (const m of html.matchAll(/window\.(__[A-Z0-9_]+__)\s*=\s*['"]([^'"]*)['"]\s*[;\s<]/g)) {
        if (!(m[1] in flags)) flags[m[1]] = m[2];
    }
    return { scripts, styles, flags };
}

/**
 * 从资源 URL 里抠 hash。
 *   .../js/main.xxxxxxxx.js         -> jsMain
 *   .../js/main-vendors.xxxxxxxx.js -> jsVendors
 *   .../js/base.xxxxxxxx.js         -> jsBase
 *   .../js/crc_libs.xxxxxxxx.js     -> jsCrcLibs
 *   .../css/main.xxxxxxxx.css       -> cssMain
 *   .../css/base.xxxxxxxx.css       -> cssBase
 * 旧版构建还有 commons / vendor / blink / crc_stage_heart 等文件，不在这 6 个字段里，
 * 由 legacy 资源清单（scripts / styles）完整记录。
 */
function extractFromUrls(html) {
    const { scripts, styles } = collectAssets(html);
    const out = {};
    const re = /\/(?:static\/)?(js|css)\/([A-Za-z0-9_-]+)\.([0-9a-f]{6,})\.(js|css)\b/;
    for (const [urls, kind] of [[scripts, 'js'], [styles, 'css']]) {
        for (const url of urls) {
            const m = url.match(re);
            if (!m || m[1] !== kind) continue;
            const name = m[2];
            const hash = m[3];
            let key = null;
            if (kind === 'js') {
                if (name === 'main') key = 'jsMain';
                else if (name === 'main-vendors') key = 'jsVendors';
                else if (name === 'base') key = 'jsBase';
                else if (name === 'crc_libs') key = 'jsCrcLibs';
            } else {
                if (name === 'main') key = 'cssMain';
                else if (name === 'base') key = 'cssBase';
            }
            if (key && !out[key]) out[key] = hash;
        }
    }
    return Object.keys(out).length ? out : null;
}

/** 从单个 HTML 文件拿到该版本的数据 */
function extractFromHtml(html, fileVersion) {
    const obj = extractVerDataObject(html);
    if (obj) {
        if (obj[fileVersion]) return { data: obj[fileVersion], source: 'verData' };
        const firstKey = Object.keys(obj)[0];
        if (firstKey) {
            return {
                data: obj[firstKey],
                source: 'verData',
                warning: `未找到版本键 "${fileVersion}"，回退使用 "${firstKey}"`,
            };
        }
    }

    const assets = collectAssets(html);
    const fromUrls = extractFromUrls(html);

    // 6 个现代产物字段齐全才按现代构建处理；旧版（只含 base/main 或额外 commons/blink/vendor 等）
    // 即使能抠出部分 hash，也必须保存完整资源清单，否则 loader 会拼出错误地址。
    const isModern = fromUrls && HASH_KEYS.every((key) => fromUrls[key]);
    if (isModern) return { data: fromUrls, source: 'urls' };

    if (assets.scripts.length || assets.styles.length) {
        const legacy = {
            ...(fromUrls || {}),
            scripts: assets.scripts,
            styles: assets.styles,
        };
        if (Object.keys(assets.flags).length) legacy.flags = assets.flags;
        // 1.2.2 起旧版页面本来就带 #init-loading，bundle 会更新/收起它；
        // 更早的版本没有这个节点，loader 不能再注入加载动画（否则一直盖住页面）。
        if (/\bid\s*=\s*["']init-loading["']/.test(html)) legacy.initLoading = true;
        return { data: legacy, source: 'legacy' };
    }

    if (fromUrls) return { data: fromUrls, source: 'urls' };
    return null;
}

/* ---------------------------- 版本排序 ---------------------------- */

function compareVersionsDesc(a, b) {
    // "latest" 之类的别名排在所有数字版本之后
    const isNumA = /^\d/.test(a);
    const isNumB = /^\d/.test(b);
    if (isNumA !== isNumB) return isNumA ? -1 : 1;

    const pa = a.split(/[.\-+]/).map((n) => parseInt(n, 10) || 0);
    const pb = b.split(/[.\-+]/).map((n) => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
        const d = (pb[i] || 0) - (pa[i] || 0); // 降序
        if (d !== 0) return d;
    }
    return a < b ? 1 : a > b ? -1 : 0;
}

/* ---------------------------- 输出渲染 ---------------------------- */

const FILE_HEADER = `/**
 * 版本数据文件（自动生成，请勿手动编辑）
 *
 * 由 \`node extract.js\` 从 web/achieves/*.html 提取生成。
 * 每个版本记录构建产物的内容哈希，loader.js 据此拼接 CDN 资源地址。
 *
 * 键为版本号，另外包含一个 \`latest\` 别名（最新一次抓取的快照）。
 */`;

function render(verData) {
    const lines = [FILE_HEADER, 'window.verData = {'];
    for (const ver of Object.keys(verData)) {
        const entry = verData[ver];
        lines.push(`  "${ver}": {`);
        for (const key of HASH_KEYS) {
            const val = entry[key];
            if (val) lines.push(`    ${key}: "${val}",`);
        }
        for (const key of ['scripts', 'styles']) {
            const list = entry[key];
            if (!Array.isArray(list) || !list.length) continue;
            lines.push(`    ${key}: [`);
            for (const url of list) lines.push(`      ${JSON.stringify(url)},`);
            lines.push('    ],');
        }
        if (entry.flags && typeof entry.flags === 'object' && Object.keys(entry.flags).length) {
            lines.push(`    flags: ${JSON.stringify(entry.flags)},`);
        }
        if (entry.initLoading === true) {
            lines.push('    initLoading: true,');
        }
        lines.push('  },');
    }
    lines.push('};', '');
    return lines.join('\n');
}

/**
 * 把版本数据条目转换成「文件名 -> 标识（hash 或完整 URL）」映射，用于生成改动报告。
 * 旧版构建用 scripts/styles 的完整清单对比，现代构建继续按 6 个 hash 字段对比。
 */
function versionFiles(entry) {
    const files = {};
    const legacy = Array.isArray(entry.scripts) || Array.isArray(entry.styles);
    if (legacy) {
        for (const url of [...(entry.scripts || []), ...(entry.styles || [])]) {
            const base = url.split('/').pop().split('?')[0];
            const label = base.replace(/\.[0-9a-f]{6,}(\.(?:js|css))$/, '$1');
            files[label] = url;
        }
        return files;
    }
    for (const key of HASH_KEYS) {
        if (entry[key]) files[KEY_TO_FILE[key]] = entry[key];
    }
    return files;
}

function changedFiles(prev, cur) {
    const a = versionFiles(prev);
    const b = versionFiles(cur);
    const labels = [...new Set([...Object.keys(b), ...Object.keys(a)])];
    return labels.filter((label) => (a[label] || '') !== (b[label] || ''));
}

/**
 * 生成相邻版本变动报告。
 * 输出按版本降序，逐行展示 "当前版本 vs 更旧版本 -> 变动了哪些字段"。
 */
function buildReport(sorted) {
    const versions = Object.keys(sorted);
    if (!versions.length) return '';
    const width = Math.max(...versions.map((v) => v.length));
    const lines = ['版本对比（相对更旧的上一版）：'];
    for (let i = 0; i < versions.length; i++) {
        const cur = versions[i];
        const prev = versions[i + 1];
        if (!prev) {
            lines.push(`  ${cur.padEnd(width)}  （基线，无更旧版本）`);
            continue;
        }
        const changed = changedFiles(sorted[prev], sorted[cur]);
        const label = changed.length ? changed.join(', ') : '(无变动)';
        lines.push(`${cur} 更新文件：${label}`);
    }
    return lines.join('\n') + '\n';
}

/* ------------------------------ 主流程 ------------------------------ */

async function main() {
    const rawArgs = process.argv.slice(2);
    const positional = [];
    let reportFile = null;
    let stdoutOnly = false;
    for (let i = 0; i < rawArgs.length; i++) {
        const a = rawArgs[i];
        if (a === '--report' || a === '-r') {
            if (!rawArgs[i + 1]) {
                console.error('[error] --report 缺少文件路径');
                process.exitCode = 1;
                return;
            }
            reportFile = path.resolve(rawArgs[++i]);
        } else if (a === '--stdout') {
            stdoutOnly = true;
        } else if (a === '--help' || a === '-h') {
            console.log(USAGE);
            return;
        } else {
            positional.push(a);
        }
    }

    const dir = path.resolve(positional[0] || DEFAULT_DIR);
    const outFile = stdoutOnly ? null : path.resolve(positional[1] || DEFAULT_OUT);

    let entries;
    try {
        entries = await fsp.readdir(dir);
    } catch (err) {
        console.error(`[error] 无法读取目录 ${dir}: ${err.message}`);
        process.exitCode = 1;
        return;
    }

    const htmlFiles = entries.filter((f) => f.toLowerCase().endsWith('.html')).sort();
    if (htmlFiles.length === 0) {
        console.error(`[error] 目录 ${dir} 中没有 .html 文件`);
        process.exitCode = 1;
        return;
    }

    const verData = Object.create(null);
    const warnings = [];
    let parsed = 0;

    for (const file of htmlFiles) {
        const fileVersion = path.basename(file, path.extname(file));
        const absPath = path.join(dir, file);
        const html = await fsp.readFile(absPath, 'utf8');

        const result = extractFromHtml(html, fileVersion);
        if (!result) {
            warnings.push(`${file}: 未找到 window.verData，也无法从 URL 推断，已跳过`);
            continue;
        }
        if (result.warning) warnings.push(`${file}: ${result.warning}`);

        const clean = {};
        for (const key of HASH_KEYS) {
            const val = result.data[key];
            if (typeof val === 'string' && val) clean[key] = val;
        }
        for (const key of ['scripts', 'styles']) {
            const list = result.data[key];
            if (!Array.isArray(list) || !list.length) continue;
            clean[key] = list.filter((item) => typeof item === 'string' && item);
        }
        if (result.data.flags && typeof result.data.flags === 'object' && Object.keys(result.data.flags).length) {
            clean.flags = result.data.flags;
        }
        if (result.data.initLoading === true) clean.initLoading = true;
        if (Object.keys(clean).length === 0) {
            warnings.push(`${file}: 解析出的数据为空，已跳过`);
            continue;
        }
        if (verData[fileVersion]) {
            warnings.push(`${fileVersion}: 版本重复，后者覆盖前者`);
        }
        verData[fileVersion] = { ...(verData[fileVersion] || {}), ...clean };
        parsed++;
    }

    // 按版本号降序（latest 排在最后）
    const sorted = {};
    for (const ver of Object.keys(verData).sort(compareVersionsDesc)) {
        sorted[ver] = verData[ver];
    }

    const output = render(sorted);
    const report = buildReport(sorted);

    // 提示信息走 stderr，避免污染 stdout
    for (const w of warnings) console.error(`[warn] ${w}`);
    console.error(`[ok] 解析 ${parsed} 个 HTML，得到 ${Object.keys(sorted).length} 个版本`);

    // 变动报告始终打到 stderr
    if (report) {
        console.error('');
        process.stderr.write(report);
    }

    if (reportFile) {
        await fsp.writeFile(reportFile, report, 'utf8');
        console.error(`\n[ok] 变动报告已写入 ${reportFile}`);
    }

    if (outFile) {
        await fsp.mkdir(path.dirname(outFile), { recursive: true });
        await fsp.writeFile(outFile, output, 'utf8');
        console.error(`[ok] 版本数据已写入 ${outFile}`);
    } else {
        process.stdout.write(output);
    }
}

main().catch((err) => {
    console.error('[error]', err);
    process.exitCode = 1;
});

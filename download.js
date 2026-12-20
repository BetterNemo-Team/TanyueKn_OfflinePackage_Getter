const fs = require("fs");
const https = require("https");

// CDN 返回的错误内容特征
const NO_SUCH_KEY = Buffer.from("NoSuchKey");
const BASE_URL = "https://creation.bcmcdn.com/neko/web/release";
const UNAVAILABLE_FILE = "unavailable.json";
const VERDATA_FILE = "web/verdata.js";
// 同时下载数：旧版一个版本就有 10+ 个资源，放开并发会同时拉几百 MB
const MAX_CONCURRENCY = 6;

// ---------------- 无法访问列表的读写 ----------------

let unavailable = new Set();

// 启动时加载已有的记录（文件不存在或内容损坏时按空处理）
try {
    const raw = fs.readFileSync(UNAVAILABLE_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : parsed.unavailable;
    if (Array.isArray(list)) list.forEach((p) => unavailable.add(p));
} catch (err) {
    if (err.code !== "ENOENT") {
        console.error("读取 unavailable.json 出错:", err);
    }
}

// 异步串行写入，避免并发写坏文件
let writing = false;
let dirty = false;

function saveUnavailable() {
    dirty = true;
    if (!writing) flushUnavailable();
}

function flushUnavailable() {
    if (!dirty) return;
    dirty = false;
    writing = true;

    const data = JSON.stringify({ unavailable: [...unavailable].sort() }, null, 2) + "\n";
    const tmp = UNAVAILABLE_FILE + ".tmp";

    fs.writeFile(tmp, data, (err) => {
        if (err) {
            console.error("保存 unavailable.json 出错:", err);
            writing = false;
            return;
        }
        fs.rename(tmp, UNAVAILABLE_FILE, (err2) => {
            writing = false;
            if (err2) {
                console.error("替换 unavailable.json 出错:", err2);
                return;
            }
            if (dirty) flushUnavailable();
        });
    });
}

function markUnavailable(path) {
    if (unavailable.has(path)) return;
    unavailable.add(path);
    console.log(`已记录无法访问: ${path}`);
    saveUnavailable();
}

// ---------------- 下载队列 ----------------

const queue = [];
const queued = new Set();
let active = 0;

function schedule(recordPath, localPath, url) {
    if (unavailable.has(recordPath)) return;
    if (fs.existsSync(localPath)) return;
    if (queued.has(recordPath)) return;
    queued.add(recordPath);
    queue.push({ recordPath, localPath, url });
    pump();
}

function pump() {
    while (active < MAX_CONCURRENCY && queue.length) {
        const job = queue.shift();
        active++;
        download(job, () => {
            active--;
            pump();
        });
    }
}

function download(job, done) {
    const { recordPath, localPath, url } = job;
    let finished = false;
    const finish = () => {
        if (finished) return;
        finished = true;
        done();
    };

    https
        .get(url, (response) => {
            const chunks = [];
            response.on("data", (chunk) => chunks.push(chunk));
            response.on("end", () => {
                const content = Buffer.concat(chunks);

                // 保存前检查：内容里包含 NoSuchKey 说明文件不存在，不落盘
                if (content.indexOf(NO_SUCH_KEY) !== -1) {
                    console.log(`文件无法访问: ${recordPath}`);
                    markUnavailable(recordPath);
                    finish();
                    return;
                }
                if (response.statusCode !== 200) {
                    console.log(`文件无法访问: ${recordPath} (HTTP ${response.statusCode})`);
                    markUnavailable(recordPath);
                    finish();
                    return;
                }

                fs.writeFile(localPath, content, (err) => {
                    if (err) {
                        console.error(`保存 ${recordPath} 出错:`, err);
                    } else {
                        console.log(`${recordPath} 下载完成`);
                    }
                    finish();
                });
            });
        })
        .on("error", (err) => {
            // 网络类错误可能是临时的，不写入 unavailable.json
            console.error(`下载 ${recordPath} 出错:`, err);
            finish();
        });
}

// ---------------- 主流程 ----------------

// 版本数据统一从 verdata.js 读取（由 extract.js 生成），loader.js 不再内置数据
fs.readFile(VERDATA_FILE, "utf-8", (err, data) => {
    if (err) {
        console.error("读取版本数据文件出错:", err);
        return;
    }
    // verdata.js 的内容是 `window.verData = {...}`，用一个假的 window 接住即可
    const sandbox = {};
    new Function("window", data)(sandbox);
    const verData = sandbox.verData;
    if (!verData) {
        console.error("版本数据文件中没有 window.verData:", VERDATA_FILE);
        return;
    }
    Object.keys(verData).forEach((ver) => {
        const entry = verData[ver];

        // 旧版构建：verdata 里保存了完整 scripts / styles（绝对 CDN 地址）
        const legacy = Array.isArray(entry.scripts) || Array.isArray(entry.styles);
        if (legacy) {
            [...(entry.scripts || []), ...(entry.styles || [])].forEach((url) => {
                let parsed;
                try {
                    parsed = new URL(url);
                } catch (err2) {
                    console.error(`非法资源地址 (${ver}): ${url}`);
                    return;
                }
                const match = parsed.pathname.match(/\/static\/(js|css)\/(.+)$/);
                if (!match) {
                    console.error(`无法识别的静态资源路径 (${ver}): ${url}`);
                    return;
                }
                const rel = `${match[1]}/${match[2]}`;
                const recordPath = `/static/${rel}`;
                const localPath = `./web/static/${rel}`;
                schedule(recordPath, localPath, parsed.toString());
            });
            return;
        }

        const { jsMain, jsVendors, jsBase, cssMain, cssBase, jsCrcLibs } = entry;
        const paths = [
            `/static/js/main.${jsMain}.js`,
            `/static/js/main-vendors.${jsVendors}.js`,
            `/static/js/base.${jsBase}.js`,
            `/static/css/main.${cssMain}.css`,
            `/static/css/base.${cssBase}.css`,
            `/static/js/crc_libs.${jsCrcLibs}.js`,
        ];
        paths.forEach((path) => {
            schedule(path, "./web" + path, BASE_URL + path);
        });
    });
});

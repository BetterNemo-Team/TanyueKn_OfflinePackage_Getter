const fs = require("fs");
const https = require("https");

// CDN 返回的错误内容特征
const NO_SUCH_KEY = Buffer.from("NoSuchKey");
const BASE_URL = "https://creation.bcmcdn.com/neko/web/release";
const UNAVAILABLE_FILE = "unavailable.json";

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

// ---------------- 下载 ----------------

function download(path, localPath) {
    https.get(`${BASE_URL}${path}`, (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () => {
            const content = Buffer.concat(chunks);

            // 保存前检查：内容里包含 NoSuchKey 说明文件不存在，不落盘
            if (content.indexOf(NO_SUCH_KEY) !== -1) {
                console.log(`文件无法访问: ${path}`);
                markUnavailable(path);
                return;
            }
            if (response.statusCode !== 200) {
                console.log(`文件无法访问: ${path} (HTTP ${response.statusCode})`);
                markUnavailable(path);
                return;
            }

            fs.writeFile(localPath, content, (err) => {
                if (err) {
                    console.error(`保存 ${path} 出错:`, err);
                    return;
                }
                console.log(`${path} 下载完成`);
            });
        });
    }).on("error", (err) => {
        // 网络类错误可能是临时的，不写入 unavailable.json
        console.error(`下载 ${path} 出错:`, err);
    });
}

// ---------------- 主流程 ----------------

fs.readFile("web/loader.js", "utf-8", (err, data) => {
    if (err) {
        console.error("读取文件出错:", err);
        return;
    }
    class URLSearchParams {
        constructor(query) {
            this.query = query;
        }
        get(key) {
            return "1.8.53";
        }
    }
    const window = { location: { search: "" } };
    const document = { write: () => {} };
    eval(data);
    const verData = window.verData;
    Object.keys(verData).forEach(ver => {
        const { jsMain, jsVendors, jsBase, cssMain, cssBase, jsCrcLibs } = verData[ver];
        const paths = [
            `/static/js/main.${jsMain}.js`,
            `/static/js/main-vendors.${jsVendors}.js`,
            `/static/js/base.${jsBase}.js`,
            `/static/css/main.${cssMain}.css`,
            `/static/css/base.${cssBase}.css`,
            `/static/js/crc_libs.${jsCrcLibs}.js`,
        ];
        paths.forEach(path => {
            // 已确认无法访问的直接跳过
            if (unavailable.has(path)) return;
            const localPath = './web' + path;
            if (fs.existsSync(localPath)) return;
            console.log(`缺失 ${path}`);
            download(path, localPath);
        });
    });
});
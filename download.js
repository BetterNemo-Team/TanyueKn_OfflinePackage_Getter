const fs = require("fs");
const https = require("https");

// CDN 返回的错误内容特征
const NO_SUCH_KEY = Buffer.from("NoSuchKey");

function download(path, localPath) {
    https.get(`https://creation.bcmcdn.com/neko/web/release${path}`, (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () => {
            const content = Buffer.concat(chunks);

            // 保存前检查：内容里包含 NoSuchKey 说明文件不存在，不落盘
            if (content.indexOf(NO_SUCH_KEY) !== -1) {
                console.log(`文件无法访问: ${path}`);
                return;
            }
            if (response.statusCode !== 200) {
                console.log(`文件无法访问: ${path} (HTTP ${response.statusCode})`);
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
        console.error(`下载 ${path} 出错:`, err);
    });
}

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
            return "1.8.50";
        }
    }
    const window = { location: { search: "" } };
    const document = { write: () => {} };
    eval(data);
    const verData = window.verData;
    Object.keys(verData).forEach(ver => {
        const { jsMain, jsVendors, jsBase, cssMain } = verData[ver];
        const paths = [
            `/static/js/main.${jsMain}.js`,
            `/static/js/main-vendors.${jsVendors}.js`,
            `/static/js/base.${jsBase}.js`,
            `/static/css/main.${cssMain}.css`,
        ];
        paths.forEach(path => {
            const localPath = './web' + path;
            if (fs.existsSync(localPath)) return;
            console.log(`缺失 ${path}`);
            download(path, localPath);
        });
    });
});
#!/usr/bin/env node
// 取 QQ 群机器人的 group_openid（用于 GitHub Actions 的 QQ_GROUP_OPENID Secret）
//
// 背景：group_openid 是「机器人视角」的群 ID，每个机器人拿到的值都不一样，
// 没有直接查询群的接口，只能从群事件里拿：把机器人拉进目标群后，在群里 @机器人 发一句话，
// 平台会推送 GROUP_AT_MESSAGE_CREATE 事件，事件体里的 d.group_openid 就是它。
//
// 用法（需要 Node.js >= 22，自带 fetch 和 WebSocket；不需要安装任何依赖）：
//   QQ_BOT_APPID=你的AppID QQ_BOT_SECRET=你的AppSecret node docs/tools/qq_group_openid.mjs
//   # 然后在目标群里 @机器人 随便发一句话，脚本打印出 group_openid 后自动退出
//
// 可选环境变量：QQ_BOT_API_BASE（默认 https://api.bot.qq.com）

const APPID = process.env.QQ_BOT_APPID;
const SECRET = process.env.QQ_BOT_SECRET;
const API = process.env.QQ_BOT_API_BASE || 'https://api.bot.qq.com';
const INTENT_GROUP_AND_C2C = 1 << 25;

if (!APPID || !SECRET) {
  console.error('缺少环境变量 QQ_BOT_APPID / QQ_BOT_SECRET');
  process.exit(1);
}

async function main() {
  // 1. access_token
  const tokenRes = await fetch(`${API}/app/getAppAccessToken`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ appId: APPID, clientSecret: SECRET }),
  });
  const tokenJson = await tokenRes.json().catch(() => ({}));
  const accessToken = tokenJson.access_token;
  if (!accessToken) {
    console.error('获取 access_token 失败：', JSON.stringify(tokenJson));
    process.exit(1);
  }
  console.log('已获取 access_token（有效期 %s 秒）', tokenJson.expires_in ?? '?');

  // 2. 通用 WSS 接入点
  const gwRes = await fetch(`${API}/gateway`, {
    headers: { Authorization: `QQBot ${accessToken}` },
  });
  const gwJson = await gwRes.json().catch(() => ({}));
  if (!gwJson.url) {
    console.error('获取网关地址失败：', JSON.stringify(gwJson));
    process.exit(1);
  }
  console.log('网关地址：', gwJson.url);
  console.log('请现在到目标群里 @机器人 发一句话，等待事件推送……（Ctrl+C 取消）');

  // 3. 连接网关
  const ws = new WebSocket(gwJson.url);
  let seq = null;
  let heartbeatTimer = null;

  ws.addEventListener('open', () => console.log('WebSocket 已连接'));
  ws.addEventListener('error', (e) => console.error('WebSocket 错误：', e?.message || e));

  ws.addEventListener('close', (e) => {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    console.error(`WebSocket 已关闭：code=${e.code} reason=${e.reason || '(空)'}`);
    console.error('若 code=4004/4914 等，通常是机器人未申请 GROUP_AND_C2C_EVENT（群聊）事件权限，或 AppID 与机器人不匹配。');
    process.exit(1);
  });

  ws.addEventListener('message', (ev) => {
    let payload;
    try {
      payload = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data));
    } catch {
      return;
    }
    if (typeof payload.s === 'number') seq = payload.s;

    switch (payload.op) {
      case 10: {
        // Hello：开始心跳 + 鉴权
        const interval = payload.d?.heartbeat_interval || 45000;
        heartbeatTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ op: 1, d: seq }));
          }
        }, interval);
        ws.send(
          JSON.stringify({
            op: 2,
            d: {
              token: `QQBot ${accessToken}`,
              intents: INTENT_GROUP_AND_C2C,
              shard: [0, 1],
              properties: { $os: 'linux', $browser: 'curl', $device: 'curl' },
            },
          }),
        );
        break;
      }
      case 0: {
        const { t, d } = payload;
        if (t === 'READY') {
          console.log('鉴权成功（READY），机器人：', d?.user?.username || '(unknown)');
        } else if (t === 'GROUP_ADD_ROBOT') {
          console.log('[事件] 机器人被添加到群：group_openid =', d?.group_openid, ' 操作人 =', d?.op_member_openid || d?.member_openid || '?');
          console.log('（这是机器人入群事件，可直接使用该 group_openid；若与服务端无交互，仍建议用 @机器人 的 GROUP_AT_MESSAGE_CREATE 再确认一次）');
        } else if (t === 'GROUP_AT_MESSAGE_CREATE') {
          console.log('');
          console.log('===== 收到群 @机器人 消息 =====');
          console.log('group_openid :', d?.group_openid);
          console.log('member_openid:', d?.author?.member_openid);
          console.log('content      :', d?.content);
          console.log('===============================');
          console.log('');
          console.log('把上面的 group_openid 填到仓库 Secrets：QQ_GROUP_OPENID');
          if (heartbeatTimer) clearInterval(heartbeatTimer);
          ws.close();
          process.exit(0);
        } else {
          console.log(`[事件] ${t}`, d?.group_openid ? `group_openid=${d.group_openid}` : '');
        }
        break;
      }
      case 7:
        console.warn('服务端要求重连（op=7），请重新运行本脚本');
        break;
      case 9:
        console.error('鉴权失败（op=9 Invalid Session），请检查 AppID/AppSecret 以及群聊事件权限，payload =', JSON.stringify(payload.d));
        break;
      default:
        break;
    }
  });
}

main().catch((err) => {
  console.error('运行出错：', err);
  process.exit(1);
});

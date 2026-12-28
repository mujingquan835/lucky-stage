// Isolated LAN rehearsal. No lottery app, login, user data or database.
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import QRCode from "qrcode";
import WebSocket from "ws";
import { createKartRooms } from "../server/kart.ts";
const ip = process.argv[2],
  port = Number(process.argv[3] || 3218);
if (
  !Object.values(networkInterfaces())
    .flat()
    .some((n) => n.address === ip)
)
  throw Error("请指定局域网 IPv4 地址");
const origin = "http://" + ip + ":" + port;
const kart = createKartRooms();
const { code } = kart.create({ activityName: "海岛试驾 · 加入后自动发车" });
const url = origin + "/kart/join/" + code;
const qr = await QRCode.toBuffer(url, { width: 440, margin: 3 });
const bundle = await build({
  stdin: {
    contents: `import {createRoot} from "react-dom/client";
 import "./web/src/styles.css";import "./web/src/arcade-theme.css";
 import Stage from "./web/src/kart/StageKartArena";
 import Phone from "./web/src/kart/KartController";
 createRoot(document.getElementById("root")).render(location.pathname==="/screen"?
 <main className="stage stage-v2 theme-arcade"><Stage activityId="demo" activityName="海岛试驾" /></main>:<Phone code="${code}"/>);`,
    loader: "tsx",
    resolveDir: process.cwd(),
  },
  jsx: "automatic",
  bundle: true,
  write: false,
  minify: true,
  publicPath: "/",
  outfile: "try.js",
  external: ["/campaign/*", "/themes/*"],
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "practice-copy",
      setup(b) {
        b.onLoad({ filter: /KartController\.tsx$/ }, async ({ path }) => ({
          loader: "tsx",
          contents: (await readFile(path, "utf8"))
            .replace("重力感应转向（推荐）", "重力感应转向")
            .replace("经典按键转向", "经典按键转向（推荐）")
            .replace(
              "等待主持人开启下一局",
              "8 秒后自动再来一局 · 退出请关闭页面",
            )
            .replace("进入横屏赛场 ↗", "进入试驾 · 自动发车 ↗")
            .replace("等待主持人发车", "即将自动发车"),
        }));
      },
    },
  ],
});
const server = createServer((req, res) => {
  const path = req.url;
  res.setHeader("Cache-Control", "no-store");
  const send = (mime, data) => {
    res.setHeader("Content-Type", mime);
    res.end(data);
  };
  if (req.headers.host !== ip + ":" + port || req.method !== "GET") {
    res.writeHead(403);
    return res.end();
  }
  const local = req.socket.remoteAddress === ip;
  if (path === "/qr.png" || path === "/api/kart/rooms/" + code + "/qr")
    return send("image/png", qr);
  if (path === "/api/kart/rooms/" + code + "/info")
    return send("application/json", JSON.stringify(kart.getPublicInfo(code)));
  if (
    local &&
    path === "/api/activities/demo/kart/room" &&
    req.headers["x-requested-with"] === "lottery"
  )
    return send(
      "application/json",
      JSON.stringify({ room: kart.getHostSnapshot(code) }),
    );
  if (path === "/") {
    res.writeHead(302, { Location: "/kart/join/" + code });
    return res.end();
  }
  if (path === "/kart/join/" + code || (local && path === "/screen"))
    return send(
      "text/html; charset=utf-8",
      '<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>潮线卡丁车 · 海岛试驾</title><link rel="stylesheet" href="/try.css"><div id="root"></div><script src="/try.js"></script></html>',
    );
  const file = bundle.outputFiles.find(
    (f) => path === "/" + f.path.split("/").pop(),
  );
  if (file)
    return send(
      path.endsWith(".css") ? "text/css" : "application/javascript",
      file.contents,
    );
  res.writeHead(404);
  res.end();
});
kart.attach(server, origin);
server.listen(port, ip, () => console.log(url));
const bots = new Set();
let start = 0,
  reset = 0,
  joined = false;
function opponents() {
  for (const [i, name] of [
    "小北",
    "阿夏",
    "陆一鸣",
    "方圆",
    "小麦",
  ].entries()) {
    const ws = new WebSocket(origin.replace("http", "ws") + "/kart-socket", {
      origin,
    });
    ws.on("error", () => {});
    ws.on("open", () => ws.send(JSON.stringify({ type: "join", code, name })));
    ws.on("message", (raw) => {
      const msg = JSON.parse(raw);
      if (msg.type !== "joined") return;
      bots.add(msg.id);
      const timer = setInterval(() => {
        if (ws.readyState !== 1) return clearInterval(timer);
        const t = Date.now() / 1000 + i * 2;
        ws.send(
          JSON.stringify({
            type: "input",
            steer: Math.sin(t * 2) * 0.36,
            boost: t % 6 < 1,
            drift: t % 5 < 0.45,
            useItem: t % 4 < 0.13,
          }),
        );
      }, 120);
    });
  }
}
setInterval(() => {
  const room = kart.getHostSnapshot(code);
  if (!room) process.exit(0);
  const human = room.drivers.some((d) => d.connected && !bots.has(d.id));
  if (room.phase === "lobby") {
    if (!human) {
      start = 0;
      return;
    }
    if (!joined) {
      joined = true;
      opponents();
    }
    if (!start) start = Date.now() + 4800;
    if (Date.now() >= start) {
      kart.control(code, { action: "start" });
      start = 0;
    }
  } else if (room.phase === "results") {
    if (!reset) reset = Date.now() + 8000;
    if (Date.now() >= reset) {
      kart.control(code, { action: "reset" });
      reset = 0;
      start = Date.now();
    }
  }
}, 200);

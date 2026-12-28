import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const dir = await mkdtemp(join(tmpdir(), "lottery-e2e-"));
const port = Number(process.env.KART_DEMO_PORT ?? 3198),
  origin = `http://localhost:${port}`;
const sockets = [];
let logs = "",
  browser;
const server = spawn(process.execPath, ["--import", "tsx", "server/index.ts"], {
  env: {
    ...process.env,
    ADMIN_USER: "admin",
    ADMIN_PASSWORD: "test-e2e-password-123",
    PORT: String(port),
    APP_ORIGIN: origin,
    DATA_DIR: dir,
    HOST: "127.0.0.1",
  },
});
server.stdout.on("data", (d) => (logs += d));
server.stderr.on("data", (d) => (logs += d));
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(origin + "/api/health")).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
    if (i === 99) throw Error(logs);
  }
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--window-size=1440,950"],
  });
  const context = await browser.newContext({
      viewport: null,
    }),
    page = await context.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mkdir("test-results", { recursive: true });
  await page.goto(origin);
  await page.getByLabel("登录密码").fill("test-e2e-password-123");
  await page.getByRole("button", { name: "登录工作台" }).click();
  await page.getByRole("button", { name: "体验示例活动" }).click();
  await page
    .getByRole("heading", { name: "美好相聚 · 幸运盛典", exact: true })
    .waitFor();
  const req = async (path, method = "GET", body) => {
    const r = await context.request.fetch(origin + "/api" + path, {
      method,
      headers: { Origin: origin, "X-Requested-With": "lottery" },
      ...(body !== undefined ? { data: body } : {}),
    });
    const data = await r.json();
    assert.ok(r.ok(), JSON.stringify(data));
    return data;
  };

  const a = await req("/activities", "POST", { name: "年会竞速挑战" });
  const path = "/activities/" + a.id + "/kart";
  const { room } = await req(path + "/room", "POST", { requireRoster: false });
  const stage = await context.newPage();
  const capture = await context.newCDPSession(stage);
  const { windowId, bounds } = await capture.send("Browser.getWindowForTarget");
  const [w, h] = await stage.evaluate(() => [innerWidth, innerHeight]);
  await capture.send("Browser.setWindowBounds", {
    windowId,
    bounds: { width: 1280 + bounds.width - w, height: 720 + bounds.height - h },
  });
  await stage.waitForFunction(() => innerWidth === 1280 && innerHeight === 720);
  stage.on("pageerror", (e) => errors.push(e.message));
  await stage.goto(origin + "/stage/" + a.id);
  await stage.getByTestId("stage-kart-lobby").waitFor();
  const p = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(origin + "/kart/join/" + room.code);
  await p.locator("#kart-name").fill("林小满");
  await p.getByRole("button", { name: /进入横屏赛场/ }).click();
  await stage.getByText("林小满").first().waitFor();
  const WS = (await import("ws")).default;
  for (const [i, name] of [
    "小北",
    "阿夏",
    "陈晨",
    "李佳宁",
    "周宇",
    "王凯",
    "陆一鸣",
    "方圆",
    "小麦",
  ].entries()) {
    await new Promise((yes, no) => {
      const ws = new WS(origin.replace("http", "ws") + "/kart-socket", {
        origin,
      });
      sockets.push(ws);
      ws.on("error", no);
      ws.on("open", () =>
        ws.send(JSON.stringify({ type: "join", code: room.code, name })),
      );
      ws.on("message", (data) => {
        const m = JSON.parse(data);
        if (m.type === "error") no(Error(m.error));
        if (m.type === "joined") {
          yes();
          const timer = setInterval(() => {
            if (ws.readyState !== 1) return clearInterval(timer);
            ws.send(
              JSON.stringify({
                type: "input",
                steer: Math.sin(Date.now() / 710 + i) * 0.45,
                boost: i % 3 === 0,
                drift: false,
              }),
            );
          }, 140);
        }
      });
    });
  }
  await stage.bringToFront();
  const phone = await p.context().newCDPSession(p);
  // CDP clips the composited mobile view if the outer browser window is only
  // as high as the emulated viewport. Make room for the native toolbar too.
  const mobileWindow = await phone.send("Browser.getWindowForTarget");
  await phone.send("Browser.setWindowBounds", {
    windowId: mobileWindow.windowId,
    bounds: { width: 844 + bounds.width - w, height: 390 + bounds.height - h },
  });
  await p.waitForTimeout(300);
  async function startRecording(capture, prefix) {
    const frames = [];
    capture.on("Page.screencastFrame", ({ data, sessionId, metadata }) => {
      void capture
        .send("Page.screencastFrameAck", { sessionId })
        .catch(() => {});
      const file = join(dir, prefix + frames.length + ".jpg");
      writeFileSync(file, Buffer.from(data, "base64"));
      frames.push({ file, t: metadata.timestamp });
    });
    await capture.send("Page.startScreencast", {
      format: "jpeg",
      quality: 86,
      maxWidth: 1280,
      maxHeight: 720,
      everyNthFrame: 2,
    });
    return frames;
  }
  const frames = await startRecording(capture, "screen");
  const mobileFrames = await startRecording(phone, "mobile");
  const points = {};
  for (const [id, key] of ["左转", "右转", "漂移集气", "氮气加速"].entries()) {
    const rect = await p.getByLabel(key, { exact: true }).boundingBox();
    points[key] = {
      id: id + 1,
      x: rect.x + rect.width / 2,
      y: rect.y + rect.height / 2,
    };
  }
  async function hold(ms, ...keys) {
    await phone.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: keys.map((k) => points[k]),
    });
    await p.waitForTimeout(ms);
    await phone.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  }
  async function drive() {
    await p.waitForTimeout(1400);
    await hold(730, "氮气加速");
    for (let i = 0; i < 6; i++) {
      await p.waitForTimeout(1050);
      await hold(350, i % 3 === 1 ? "右转" : "左转", "漂移集气");
      await p.waitForTimeout(160);
      await hold(630, "氮气加速");
    }
  }
  await req(path + "/control", "POST", { action: "start" });
  await stage.locator(".gp-caption").waitFor();
  assert.equal(await stage.locator(".gp-tower li").count(), 10);
  const driving = drive();
  for (const i of [0, 1, 2, 3]) {
    await stage.waitForTimeout(i === 0 ? 1350 : 4080);
    console.log(await stage.locator(".gp-caption").innerText());
    await stage.screenshot({
      path: "test-results/live10-" + i + ".jpg",
      quality: 91,
    });
    await p.screenshot({
      path: "test-results/racephone-" + i + ".jpg",
      quality: 91,
    });
  }

  await driving;
  await phone.send("Page.stopScreencast");
  await stage
    .getByText("冲线直击", { exact: true })
    .waitFor({ timeout: 65000 });
  await stage.screenshot({ path: "test-results/kart-finish.jpg", quality: 92 });
  await stage.waitForTimeout(2600);
  await capture.send("Page.stopScreencast");
  assert.deepEqual(errors, []);
  function save(frames, output, filter) {
    assert.ok(frames.length > 100);
    const list = join(dir, "frames.txt");
    writeFileSync(
      list,
      frames
        .map(
          ({ file, t }, i) =>
            "file '" +
            file +
            "'\nduration " +
            Math.max(0.001, (frames[i + 1]?.t ?? t + 0.04) - t),
        )
        .join("\n"),
    );
    execFileSync("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      list,
      "-vf",
      filter + ",fps=25,format=yuv420p",
      "-c:v",
      "libx264",
      "-crf",
      "19",
      "-preset",
      "veryfast",
      "-movflags",
      "+faststart",
      output,
    ]);
  }
  save(mobileFrames, "test-results/kart-phone.mp4", "scale=1280:-2");
  save(
    frames,
    "test-results/kart-broadcast.mp4",
    "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2",
  );
  console.log("十人转播及手机录屏完成", frames.length, mobileFrames.length);
} finally {
  for (const ws of sockets) ws.terminate();
  const closing = browser?.close().catch(() => {});
  await Promise.race([
    closing,
    new Promise((resolve) => setTimeout(resolve, 4000).unref()),
  ]);
  if (server.exitCode === null && !server.signalCode) {
    const exited = new Promise((resolve) => server.once("exit", resolve));
    server.kill();
    await exited;
  }
  await rm(dir, { recursive: true, force: true });
  console.log("演练服务和临时数据已清理");
}

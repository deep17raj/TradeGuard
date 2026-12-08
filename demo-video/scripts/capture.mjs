// Records REAL footage of the REAL TradeGuard app (no mock-ups): drives a headless browser against
// the live server, injects a visible cursor, and screencasts every repaint. Frames become an MP4 via ffmpeg.
// Usage: node scripts/capture.mjs scam|counter|seller
//   scam    = a LIVE paid run (about $0.06 of test USDC) of the scam-listing sample
//   counter = free replay of a saved trade that cleared at a counter-offer
//   seller  = free replay of a saved trade the seller agent blocked
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const OUT = join(HERE, "..", "public", "footage");
const TMP = join(HERE, "..", ".capture-tmp");
const PORT = 8790;
const BASE = `http://127.0.0.1:${PORT}`;
const CHROME = join(HERE, "..", "node_modules", ".remotion", "chrome-headless-shell", "158.0.8127.2-remotion-v3", "win64", "chrome-headless-shell-win64", "chrome-headless-shell.exe");
const mode = process.argv[2] || "scam";
const RECORDS = { counter: "2026-12-07T18-14-12-414Z-e313ca", seller: "2026-12-07T18-15-16-257Z-3f8a1b" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

async function startServer() {
  const child = spawn(process.execPath, ["src/server.js"], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), HOST: "127.0.0.1" }, stdio: "ignore" });
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(`${BASE}/api/config`); if (r.ok) return child; } catch {}
    await sleep(250);
  }
  child.kill(); throw new Error("server did not start");
}

const CURSOR_JS = `(() => {
  if (document.getElementById("__cur")) return;
  const c = document.createElement("div"); c.id = "__cur";
  c.style.cssText = "position:fixed;left:0;top:0;width:28px;height:28px;z-index:2147483647;pointer-events:none;filter:drop-shadow(0 3px 5px rgba(0,0,0,.35))";
  c.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M4 2l15 9-6.5 1.5L9 19z" fill="#111827" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const r = document.createElement("div"); r.id = "__rip";
  r.style.cssText = "position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #0f766e;z-index:2147483646;pointer-events:none;opacity:0";
  document.body.append(r, c);
  document.addEventListener("mousemove", (e) => { c.style.transform = "translate(" + (e.clientX - 3) + "px," + (e.clientY - 2) + "px)"; });
  document.addEventListener("mousedown", (e) => { r.style.transition = "none"; r.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px) scale(.4)"; r.style.opacity = ".9";
    requestAnimationFrame(() => requestAnimationFrame(() => { r.style.transition = "transform .45s ease-out, opacity .45s ease-out"; r.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px) scale(1.5)"; r.style.opacity = "0"; })); });
})()`;

async function main() {
  const server = await startServer();
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1280, height: 720, deviceScaleFactor: 1.5 } });
  const page = await browser.newPage();
  const frames = [];
  const client = await page.createCDPSession();
  client.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
    frames.push({ t: metadata.timestamp, data });
    try { await client.send("Page.screencastFrameAck", { sessionId }); } catch {}
  });

  const mouse = { x: 640, y: 360 };
  async function glide(x, y, ms = 600) {
    const steps = Math.max(8, Math.round(ms / 16));
    const sx = mouse.x, sy = mouse.y;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      await page.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e);
      await sleep(ms / steps);
    }
    mouse.x = x; mouse.y = y;
  }
  async function center(handle) {
    await handle.evaluate((el) => el.scrollIntoView({ block: "nearest" }));
    const b = await handle.boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }
  async function clickEl(handle, ms = 650) { const p = await center(handle); await glide(p.x, p.y, ms); await sleep(120); await page.mouse.down(); await sleep(70); await page.mouse.up(); }
  async function smoothScroll(to, ms = 1400) {
    await page.evaluate((to, ms) => new Promise((res) => {
      const from = window.scrollY, t0 = performance.now();
      const step = (now) => { const k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; window.scrollTo(0, from + (to - from) * e); k < 1 ? requestAnimationFrame(step) : res(); };
      requestAnimationFrame(step);
    }), to, ms);
  }
  const top = (sel, off = 70) => page.$eval(sel, (el, off) => el.getBoundingClientRect().top + window.scrollY - off, off);
  const startCast = () => client.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  const stopCast = () => client.send("Page.stopScreencast");

  let name;
  try {
    await page.goto(BASE, { waitUntil: "networkidle0" });
    await page.evaluate("document.documentElement.style.scrollBehavior='auto'");
    await page.evaluate(CURSOR_JS);
    await page.mouse.move(640, 380); mouse.x = 640; mouse.y = 380;
    await sleep(900);

    if (mode === "scam") {
      name = "scam-live";
      await startCast(); await sleep(1400);
      const exs = await page.$$(".ex");
      await clickEl(exs[3]); await sleep(1500);                       // Scam listing example
      await smoothScroll(0, 300);
      await sleep(900);
      await clickEl(await page.$("#go"), 800);                        // Run both agents
      await sleep(1200);
      await page.waitForSelector("#verdict .verdict", { timeout: 120000 });
      await sleep(1800);
      const t = await top("#result", 80);
      await smoothScroll(t, 900); await sleep(2600);
      await smoothScroll(t + 420, 1400); await sleep(2600);
      await smoothScroll(t + 780, 1400); await sleep(2200);
    } else {
      name = mode === "counter" ? "counter-replay" : "seller-replay";
      await startCast(); await sleep(1200);
      await smoothScroll(await top("#history", 90), 1100); await sleep(1100);
      const row = await page.$(`tr[data-id="${RECORDS[mode]}"]`);
      if (!row) throw new Error("saved record not found in the history list");
      await clickEl(row, 800);
      await page.waitForSelector("#verdict .verdict", { timeout: 20000 });
      await sleep(1400);
      const t = await top("#steps", 60);
      await smoothScroll(t, 900); await sleep(2200);
      await smoothScroll(t + 380, 1300); await sleep(2800);
      await smoothScroll(t + 800, 1400); await sleep(2600);
      await smoothScroll(t + 1150, 1400); await sleep(1800);
    }
    await stopCast(); await sleep(300);
  } finally {
    if (name && frames.length) {
      rmSync(TMP, { recursive: true, force: true }); mkdirSync(TMP, { recursive: true });
      const lines = [];
      frames.forEach((f, i) => {
        writeFileSync(join(TMP, `f${String(i).padStart(5, "0")}.jpg`), Buffer.from(f.data, "base64"));
        const dur = i < frames.length - 1 ? Math.max(0.001, frames[i + 1].t - f.t) : 0.5;
        lines.push(`file 'f${String(i).padStart(5, "0")}.jpg'`, `duration ${dur.toFixed(4)}`);
      });
      lines.push(`file 'f${String(frames.length - 1).padStart(5, "0")}.jpg'`);
      writeFileSync(join(TMP, "list.txt"), lines.join("\n"));
      const out = join(OUT, `${name}.mp4`);
      const r = spawnSync("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", join(TMP, "list.txt"), "-vf", "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "17", "-preset", "medium", out], { stdio: "pipe" });
      if (r.status !== 0) console.error(r.stderr?.toString().slice(-600));
      const span = frames[frames.length - 1].t - frames[0].t;
      console.log(`${name}: ${frames.length} frames over ${span.toFixed(1)}s -> ${out}`);
      rmSync(TMP, { recursive: true, force: true });
    }
    await browser.close(); server.kill();
  }
}
main().catch((e) => { console.error("capture failed:", e.message); process.exit(1); });

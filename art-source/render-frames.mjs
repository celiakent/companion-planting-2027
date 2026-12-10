// Renders every frame of the Three Sisters painting to JPEGs using headless Google Chrome (macOS path).
// usage: node render-frames.mjs <outDir> [fps=30] [seconds=5.5] [sceneSeconds=7.8]
// The scene's timings run 7.8 s; the video plays them in `seconds`, so 5.5 runs the scene about 1.4x faster.
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync, rmSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const [outDir = "frames", fpsArg = "30", secArg = "5.5", sceneArg = "7.8"] = process.argv.slice(2);
const fps = +fpsArg, N = Math.round(+secArg * fps) + 1, speed = +sceneArg / +secArg;
rmSync(outDir, { recursive: true, force: true }); mkdirSync(outDir, { recursive: true });
const port = 9600 + Math.floor(Math.random() * 300);
const profile = mkdtempSync(join(tmpdir(), "sisters-"));
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
try {
  let target;
  for (let t = 0; t < 40 && !target; t++) { await sleep(250); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page"); } catch {} }
  ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } };
  await send("Page.enable"); await send("Runtime.enable");
  await send("Page.navigate", { url: new URL("./render.html", import.meta.url).href });
  await sleep(800);
  for (let i = 0; i < N; i++) {
    const res = await send("Runtime.evaluate", { expression: `renderFrame(${(i / fps) * speed}, true, "image/jpeg", 0.96)`, returnByValue: true });
    if (!res.result?.value) throw new Error("render failed at frame " + i);
    writeFileSync(`${outDir}/f${String(i).padStart(4, "0")}.jpg`, Buffer.from(res.result.value.data.split(",")[1], "base64"));
  }
  console.log(`rendered ${N} frames to ${outDir}`);
} finally { chrome.kill("SIGKILL"); rmSync(profile, { recursive: true, force: true }); }

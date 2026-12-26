// Open the built site in Chrome (as installed on CI runners), report script
// errors, sideways overflow, and empty charts, and save screenshots.
// Usage: node scripts/check-page.mjs [screenshot folder]
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { ROOT } from "./hash.mjs";

const SITE = join(ROOT, "_site");
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const server = createServer((q, r) => {
  try {
    const f = join(SITE, normalize(new URL(q.url, "http://x").pathname));
    r.writeHead(200, { "content-type": TYPES[extname(f)] || "text/plain" }).end(readFileSync(f));
  } catch {
    r.writeHead(404).end();
  }
}).listen(8765);

const chrome = spawn("google-chrome", ["--headless=new", "--no-sandbox", "--remote-debugging-port=9333", "--user-data-dir=/tmp/simsim-chrome", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 120 && !target; i++) {
  await sleep(250);
  target = await fetch("http://127.0.0.1:9333/json").then((r) => r.json()).then((l) => l.find((t) => t.type === "page")).catch(() => null);
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
let problems = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id) waiting.get(d.id)?.(d.result || d.error);
  else if (d.method === "Runtime.exceptionThrown") problems.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  else if (d.method === "Log.entryAdded" && d.params.entry.level === "error") problems.push(`${d.params.entry.text} ${d.params.entry.url || ""}`);
};
const send = (method, params = {}) => new Promise((r) => {
  waiting.set(++id, r);
  ws.send(JSON.stringify({ id, method, params }));
});
const run = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
await send("Page.enable");
await send("Runtime.enable");
await send("Log.enable");

let failed = 0;
const pages = readdirSync(SITE).filter((f) => f.endsWith(".html"));
for (const [w, h, scheme] of [[1280, 900, "light"], [390, 800, "dark"]]) {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });
  for (const p of pages) {
    const tabs = p === "lab.html" ? ["pop", "eco", "living", "cell", "body", "grown", "mat"] : [""];
    problems = [];
    await send("Page.navigate", { url: `http://127.0.0.1:8765/${p}` });
    await sleep(p === "lab.html" ? 2500 : 900);
    for (const tab of tabs) {
      if (tab) {
        await run(`document.querySelector('[data-tab=${tab}]').click()`);
        await sleep(3500);
      }
      const state = await run(`({
        over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        empty: [...document.querySelectorAll('figure[data-chart] .plot')].filter((e) => !e.querySelector('svg, table')).length,
        shown: ${tab ? `!document.getElementById(${JSON.stringify(tab)}).hidden` : true},
        blank: [...document.querySelectorAll('canvas')].filter((c) => c.clientWidth && !c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v)).map((c) => c.id),
        live: ${tab ? `${JSON.stringify(tab)} === 'pop' ? simsim.pop.world.t : ${JSON.stringify(tab)} === 'eco' ? simsim.eco.world.t && simsim.eco.world.agents.length : ${JSON.stringify(tab)} === 'living' ? simsim.living.world.t && simsim.living.world.agents.length : ${JSON.stringify(tab)} === 'cell' ? simsim.cell.world.time : ${JSON.stringify(tab)} === 'grown' ? simsim.grown.world.t : ${JSON.stringify(tab)} === 'body' ? simsim.body.world.t : simsim.mat.trace.length` : 1},
      })`);
      const bad = problems.length || !state || state.over > 0 || state.empty || state.blank.length || !state.live || !state.shown;
      if (bad) failed++;
      console.log(`${bad ? "FAIL" : "ok  "} ${w} ${p} ${tab} ${JSON.stringify(state)} ${problems.slice(0, 3).join(" | ")}`);
      if (tab === "body") {
        // Try one creature of every sort that the menu offers.
        const n = await run(`document.getElementById('b-who').options.length`);
        for (let k = 0; k < n; k++) {
          problems = [];
          const s = await run(`(() => { const w = document.getElementById('b-who'); w.value = ${k}; w.onchange(); return w.selectedOptions[0].text; })()`);
          await sleep(500);
          const t = await run(`simsim.body.world.t`);
          if (problems.length || !(t > 0)) {
            failed++;
            console.log(`FAIL ${w} body "${s}" ${t} ${problems.slice(0, 2).join(" | ")}`);
          }
        }
      }
      if (p === "index.html" || p === "principles.html") {
        // Press one button and expect as many visible items as its number says.
        const f = await run(`(() => {
          const b = [...document.querySelectorAll('button[data-facet]')].find((e) => +e.querySelector('strong').textContent > 0);
          const n = +b.querySelector('strong').textContent;
          b.click();
          const seen = document.querySelectorAll('#items [data-facets]:not([hidden])').length;
          b.click();
          return { n, seen, all: document.querySelectorAll('#items [data-facets]:not([hidden])').length, total: document.querySelectorAll('#items [data-facets]').length };
        })()`);
        const wrong = !f || f.n !== f.seen || f.all !== f.total;
        if (wrong) failed++;
        console.log(`${wrong ? "FAIL" : "ok  "} ${w} ${p} filter ${JSON.stringify(f)}`);
      }
      if (shots) {
        const full = !["principles.html", "plan.html"].includes(p);
        const size = (await send("Page.getLayoutMetrics")).cssContentSize;
        const r = await send("Page.captureScreenshot", { format: "jpeg", quality: 70, captureBeyondViewport: full, clip: { x: 0, y: 0, width: w, height: full ? Math.min(size.height, 3600) : h, scale: 1 } });
        writeFileSync(join(shots, `${w}-${p.replace(".html", "")}${tab ? "-" + tab : ""}.jpg`), Buffer.from(r.data, "base64"));
      }
    }
  }
}
ws.close();
chrome.kill();
server.close();
console.log(failed ? `${failed} page states failed` : "All pages passed");
process.exit(failed ? 1 : 0);

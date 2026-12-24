// The First neuron tab: a creature made of eight cells. Its front cells can
// carry a process, a thin extension that takes a signal toward the back.
import { RNG } from "../engine/rng.js";
import { ROWS, SUBSTANCES as M, TISSUE_SIZE } from "../engine/tissue.js";
import { PROCESS_SIZE, ProcessWorld, developProcess, randomProcess } from "../engine/process.js";
import { css, drawCreature, fit } from "./draw.js";

const $ = (id) => document.getElementById(id);
const COLORS = ["--s0", "--s3", "--s2"];

export const cells = {
  world: null, paused: false, options: [], values: null, trail: [],
  setup(sliders, champions, seed) {
    this.seed = seed;
    const pad = (g) => Float64Array.from({ length: PROCESS_SIZE }, (_, i) => (i < TISSUE_SIZE ? g[i] : 0));
    const best = (id, cond, n) => (champions[id] || []).filter((c) => c.cond === cond).sort((a, b) => b.metrics.items - a.metrics.items).slice(0, n);
    const say = (c) => `seed ${c.seed}, ${c.metrics.items.toFixed(1)} items`;
    for (const c of best("E31", "growing body, may grow", 4)) this.options.push([`Process evolved as the body grew, E31 ${say(c)}`, Float64Array.from(c.genome), 3]);
    for (const c of best("E31", "growing body, without", 1)) this.options.push([`Same history without a process, E31 ${say(c)}`, Float64Array.from(c.genome), 3, false]);
    for (const c of best("E27", "beside, without", 3)) this.options.push([`No neurons, short body, E27 ${say(c)}`, pad(c.genome), 0, false]);
    this.options.push(["Random cells", null, 0]);
    $("c-who").innerHTML = this.options.map(([n], i) => `<option value="${i}">${n}</option>`).join("");
    this.values = sliders($("c-ctl"), [
      ["reach", "Rows from receptors to effectors", 0, 3, 0.1, 0],
      ["length", "Length of the process, in rows", 0, 3, 0.1, 0],
      ["speed", "Speed", 1, 8, 1, 2],
    ], (key) => {
      if (key !== "speed") this.start(true);
    });
    $("c-who").onchange = () => this.pick();
    $("c-restart").onclick = () => this.pick();
    $("c-light").onchange = () => this.start(true);
    $("c-pause").onclick = (e) => {
      this.paused = !this.paused;
      e.target.textContent = this.paused ? "Continue" : "Pause";
    };
    this.pick();
  },
  set(key, v) {
    const input = $(`c-ctl-${key}`);
    input.value = v;
    this.values[key] = +input.value;
    input.previousElementSibling.textContent = input.value;
  },
  pick() {
    const [, genome, reach, grow = true] = this.options[$("c-who").value];
    this.ph = developProcess(genome ?? randomProcess(new RNG(this.seed())), { grow });
    this.set("reach", reach);
    this.set("length", this.ph.length);
    $("c-ctl-length").disabled = !grow; // these genomes have no genes for a process
    this.start(false);
  },
  // A change of the body keeps the creature where it is.
  start(keep) {
    const old = this.world;
    const w = new ProcessWorld({ ...this.ph, length: this.values.length }, new RNG(this.seed()), { reach: this.values.reach, lesion: $("c-light").checked ? null : [0], dt: 0.025 });
    if (keep && old) for (const k of ["x", "y", "th", "items", "time", "gained", "spent", "hunger", "taste"]) w[k] = old[k];
    else this.trail = [];
    this.world = w;
  },
  tick() {
    const w = this.world;
    if (!this.paused)
      for (let k = 0; k < this.values.speed; k++) {
        w.step();
        if (Math.round(w.time / w.o.dt) % 6 === 0) this.trail.push([w.x, w.y]);
      }
    if (this.trail.length > 500) this.trail.splice(0, this.trail.length - 500);
    this.drawWorld();
    this.drawCells();
    $("c-t").textContent = w.time.toFixed(0);
    $("c-n").textContent = w.gained;
    $("c-r").textContent = w.time > 5 ? ((40 * w.gained) / w.time).toFixed(1) : "–";
    $("c-u").textContent = w.spent.toFixed(1);
  },
  drawWorld() {
    const w = this.world;
    const [c, W, H] = fit($("cell-world"));
    const s = Math.min(W, H) / w.o.arena;
    const ox = (W - s * w.o.arena) / 2;
    c.strokeStyle = css("--line");
    c.strokeRect(ox + 0.5, 0.5, s * w.o.arena - 1, H - 1);
    c.strokeStyle = css("--s7");
    c.lineWidth = 1.5;
    c.beginPath();
    this.trail.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](ox + x * s, y * s));
    c.stroke();
    c.fillStyle = css("--s3");
    for (let i = 0; i < w.o.nItems; i++) {
      c.beginPath();
      c.arc(ox + w.items[3 * i] * s, w.items[3 * i + 1] * s, 5, 0, 7);
      c.fill();
    }
    drawCreature(c, ox + w.x * s, w.y * s, w.th, 14, css("--s0"));
  },
  // Front at the top. Each cell shows its three substances as bars, up for more
  // than none and down for less.
  drawCells() {
    const { sheet, o } = this.world;
    const [c, W, H] = fit($("cell-sheet"));
    const h = (H - 40) / ROWS;
    const size = Math.min(h - 10, W * 0.24);
    const cx = (side) => W / 2 + (side ? 1 : -1) * size * 0.75;
    const cy = (row) => 26 + h * (row + 0.5);
    c.font = "12px system-ui, sans-serif";
    c.textAlign = "center";
    c.fillStyle = css("--muted");
    c.fillText("Receptors, left and right", W / 2, 12);
    for (let row = 0; row < ROWS; row++)
      for (let side = 0; side < 2; side++) {
        const x = cx(side) - size / 2;
        const y = cy(row) - size / 2;
        const drive = Math.max(0, 1 - Math.abs(o.reach - row));
        c.fillStyle = css("--wash");
        c.strokeStyle = drive ? css("--ink") : css("--line");
        c.lineWidth = 1 + 2 * drive;
        c.beginPath();
        c.roundRect(x, y, size, size, 10);
        c.fill();
        c.stroke();
        for (let k = 0; k < M; k++) {
          const v = sheet.c[(2 * row + side) * M + k];
          const bar = (v * size) / 2.6;
          c.fillStyle = css(COLORS[k]);
          const wide = size / (M + 2);
          c.fillRect(x + (size * (k + 1)) / (M + 1) - wide / 2, cy(row) - Math.max(0, bar), wide, Math.max(1, Math.abs(bar)));
        }
      }
    const long = this.values.length;
    if (long > 0)
      for (let side = 0; side < 2; side++) {
        const x = cx(side) + (side ? 1 : -1) * (size / 2 + 10);
        const v = sheet.signal[side];
        c.strokeStyle = c.fillStyle = css(v >= 0 ? "--s0" : "--bad");
        c.lineWidth = 2 + 5 * Math.abs(v);
        c.beginPath();
        c.moveTo(x, cy(0));
        c.lineTo(x, cy(0) + long * h);
        c.stroke();
        c.beginPath();
        c.arc(x, cy(0) + long * h, 6, 0, 7);
        c.fill();
      }
  },
};

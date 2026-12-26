import { RNG } from "../engine/rng.js";
import { SENSES, mutate, randomGenome } from "../engine/genome.js";
import { FLAT_PLAN } from "../engine/flat.js";
import { DEFAULT_POP, PopulationWorld } from "../engine/population.js";
import { BODY_PLAN, World3D } from "../engine/world3d.js";
import { MIRROR_SIZE, developMirror, randomMirror } from "../engine/mirror.js";
import { develop } from "../engine/develop.js";
import { FAMILIES, eigenvalues, lyapunov, memoryCapacity, randomMatrix } from "../engine/dynamics.js";
import { SHAPE, SHAPED_SIZE, ShapedWorld, developShaped, randomShaped } from "../engine/shape.js";
import { SENSED_SIZE, SensedWorld, developSensed, randomSensed } from "../engine/sensors.js";
import { cells } from "./cells.js";
import { ecology } from "./ecology.js";
import { grown } from "./grown.js";
import { living } from "./living.js";
import { css, drawMatrix, drawPopulation, fit, plot } from "./draw.js";

const $ = (id) => document.getElementById(id);
const growFor = (plan) => (g) => (g.length === MIRROR_SIZE ? developMirror(g, plan) : develop(g, plan));
const growFlat = growFor(FLAT_PLAN);
const growBody = growFor(BODY_PLAN);
const seed = () => String(Math.floor(Math.random() * 1e9));
const champions = await fetch("data/champions.json").then((r) => r.json()).catch(() => ({}));
let active = "pop";

document.querySelectorAll("[data-tab]").forEach((b) =>
  b.addEventListener("click", () => {
    active = b.dataset.tab;
    document.querySelectorAll("[data-tab]").forEach((x) => x.setAttribute("aria-selected", x === b));
    document.querySelectorAll("[role=tabpanel]").forEach((x) => (x.hidden = x.id !== active));
    if (active === "mat") matrix.draw();
  }),
);

function sliders(root, defs, onChange) {
  const values = {};
  for (const [key, label, min, max, step, value, show = (v) => v] of defs) {
    const d = document.createElement("div");
    d.className = "ctl";
    const id = `${root.id}-${key}`;
    d.innerHTML = `<label for="${id}">${label}</label><output></output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}">`;
    const input = d.querySelector("input");
    const out = d.querySelector("output");
    const set = () => {
      values[key] = +input.value;
      out.textContent = show(values[key]);
    };
    input.addEventListener("input", () => {
      set();
      onChange(key, values[key]);
    });
    set();
    root.appendChild(d);
  }
  return values;
}

function regions(plan) {
  const { idx, n } = plan;
  return [["Senses", 0, idx.taste], ["Body", idx.taste, idx.inter], ["Inter", idx.inter, idx.modulator], ["Motor", idx.motor, n]];
}

// Population ---------------------------------------------------------------
const pop = {
  world: null, picked: null, paused: false, counts: [], food: [],
  values: null,
  start(founders) {
    const v = this.values;
    this.world = new PopulationWorld(new RNG(seed()), { ...this.options(v), floor: founders ? 0 : 30, grow: growFlat, newcomer: $("p-growth").value === "plain" ? randomGenome : randomMirror }, founders);
    this.picked = null;
    this.chosen = false;
    this.counts = [];
    this.food = [];
  },
  options: (v) => ({
    foodRate: v.food, deletion: v.deletion, brainPrice: v.price, slope: v.slope, cue: v.cue,
    mutation: { ...DEFAULT_POP.mutation, sd: v.mutation },
  }),
  change(key) {
    Object.assign(this.world.o, this.options(this.values));
    if (key === "gain") for (const a of this.world.agents) a.rec.g[this.values.cue] = a.ph.gains[this.values.cue] * this.values.gain;
  },
  tick() {
    const w = this.world;
    if (!this.paused) {
      for (let k = 0; k < this.values.speed; k++) w.step();
      if (this.values.gain !== 1) this.change("gain");
      this.counts.push(w.agents.length);
      this.food.push(w.food.length);
      if (this.counts.length > 600) {
        this.counts = this.counts.filter((_, i) => i % 2);
        this.food = this.food.filter((_, i) => i % 2);
      }
    }
    drawPopulation($("pop-world"), w, this.picked);
    const s = w.stats();
    $("p-t").textContent = Math.round(s.t);
    $("p-n").textContent = s.n;
    $("p-g").textContent = s.gen.toFixed(1);
    $("p-l").textContent = s.lines.toFixed(1);
    $("p-s").textContent = Math.round(s.synapses);
    $("p-h").textContent = w.deaths.hunger;
    $("p-c").textContent = w.deaths.chance;
    plot($("pop-plot"), [this.food, this.counts], ["--s1", "--s0"]);
    this.picked ||= w.agents[0];
    if (this.picked) {
      const a = this.picked;
      const gone = !w.agents.includes(a);
      if (gone && !this.chosen) this.picked = null;
      $("brain-cap").textContent = `Creature ${a.id}: ${a.ph.src.length} synapses, ate ${a.eaten}${gone ? ", now dead" : `, energy ${a.energy.toFixed(1)}`}`;
      drawMatrix($("pop-brain"), a.brain.matrix(), a.ph.n, regions(FLAT_PLAN));
    }
  },
};
pop.values = sliders($("p-ctl"), [
  ["food", "Food per second", 0, 20, 0.5, 8],
  ["deletion", "Random deletion per second", 0, 0.1, 0.001, 0.002],
  ["mutation", "Mutation size", 0, 1, 0.05, 0.3],
  ["price", "Price of neural activity", 0, 6, 0.1, 1],
  ["slope", "Tilt of the ground", 0, 1.5, 0.05, 0],
  ["cue", "Food gives off", 0, 4, 1, 0, (v) => ["light", "sound", "heat", "pressure", "texture"][v]],
  ["gain", "Sensitivity to that signal", 0, 5, 0.1, 1, (v) => `${v} times inherited`],
  ["speed", "Speed", 1, 12, 1, 2],
], (k) => pop.change(k));
pop.start(null);
$("p-random").onclick = () => pop.start(null);
const foragers = () => {
  const list = $("p-growth").value === "plain" ? champions.E02 : (champions.E11 || []).filter((c) => c.cond === "both");
  return (list || []).map((c) => Float64Array.from(c.genome));
};
$("p-evolved").onclick = () => pop.start(foragers().length ? foragers() : null);
$("p-growth").onchange = () => pop.start(null);
$("p-pause").onclick = (e) => {
  pop.paused = !pop.paused;
  e.target.textContent = pop.paused ? "Continue" : "Pause";
};
$("p-storm").onclick = () => {
  const w = pop.world;
  const x = Math.random() * w.o.size;
  const y = Math.random() * w.o.size;
  w.lastStorm = { x, y, t: w.t };
  for (const a of w.agents) if ((a.x - x) ** 2 + (a.y - y) ** 2 < w.o.stormRadius ** 2) a.doomed = true;
};
$("pop-world").addEventListener("pointerdown", (e) => {
  const b = e.target.getBoundingClientRect();
  const L = pop.world.o.size;
  const x = ((e.clientX - b.left) / b.width) * L;
  const y = ((e.clientY - b.top) / b.height) * L;
  let best = 9;
  for (const a of pop.world.agents) {
    const d = (a.x - x) ** 2 + (a.y - y) ** 2;
    if (d < best) {
      best = d;
      pop.picked = a;
      pop.chosen = true;
    }
  }
});

// Light, sound, heat, pressure, touch, gravity
const SENSOR_COLORS = ["--s3", "--s4", "--bad", "--s2", "--s5", "--ink"];
const STEPS = [0.02, 0.01, 0.005, 0.0025];

// 3D body --------------------------------------------------------------------
const bodyLab = {
  genome: null, world: null, paused: false, trace: [], yaw: -0.9, pitch: 0.42, trail: [], frames: 0,
  start() {
    const v = this.values;
    const off = [...document.querySelectorAll("#b-senses input")].filter((i) => !i.checked).map((i) => +i.value);
    const o = { gravity: v.gravity, friction: v.friction, bumps: v.bumps, drag: v.drag, foodAngle: 1.8, lesion: off };
    const sensed = this.genome.length === SENSED_SIZE;
    const shaped = sensed || this.genome.length === SHAPED_SIZE;
    if (sensed) o.cue = this.cue ?? 0;
    this.world = sensed ? new SensedWorld(developSensed(this.genome), new RNG(seed()), o) : shaped ? new ShapedWorld(developShaped(this.genome), new RNG(seed()), o) : new World3D(this.genome, new RNG(seed()), { ...o, phenotype: growBody(this.genome) });
    // Muscle commands to plot: swing of every leg first, then lift.
    const motors = this.world.body.feet.map((ft, l) => ft.motor ?? 2 * l);
    this.order = [...motors, ...motors.map((m) => m + 1)];
    $("b-shape").hidden = !shaped;
    $("b-key").hidden = !sensed;
    if (sensed) {
      const have = [...new Set(this.world.ph.sensors.map((q) => q.sense))];
      $("b-key").innerHTML = have.length ? have.map((k) => `<span><i style="background: var(${SENSOR_COLORS[k]})"></i>${SENSES[k][0].toUpperCase() + SENSES[k].slice(1)} sensor</span>`).join("") : "This body has no sensors.";
    }
    this.setStep(v.step);
    this.trace = [];
    this.trail = [];
    this.focus = this.world.c.slice();
    this.frames = 0;
  },
  setStep(k) {
    this.world.o.dt = STEPS[k];
    this.world.o.substeps = Math.max(1, Math.round(STEPS[k] / 0.004));
  },
  tick() {
    const w = this.world;
    if (!this.paused) {
      for (let k = 0; k < Math.round(0.02 / w.o.dt); k++) w.step();
      if (!Number.isFinite(w.c[0])) return this.start();
      this.trace.push(Array.from(w.act));
      if (this.trace.length > 300) this.trace.shift();
      if (this.frames % 10 === 0) {
        this.trail.push([w.c[0], w.c[1]]);
        if (this.trail.length > 150) this.trail.shift();
      }
    }
    this.render();
    const last = this.trail.at(-6);
    $("b-t").textContent = w.t.toFixed(1);
    $("b-e").textContent = w.eaten;
    $("b-d").textContent = w.dist.toFixed(1);
    $("b-v").textContent = last ? (Math.hypot(w.c[0] - last[0], w.c[1] - last[1]) / (6 * 10 * 0.02)).toFixed(1) : "0.0";
    $("b-u").textContent = w.spent.toFixed(1);
    if (this.frames++ % 25 === 0) drawMatrix($("body-brain"), w.brain.matrix(), w.ph.n, regions(w.ph.plan));
    const [c, W, H] = fit($("body-trace"));
    const rows = this.order.length;
    this.order.forEach((m, k) => {
      const y0 = ((k + 0.5) * H) / rows;
      c.strokeStyle = css(k < rows / 2 ? "--s0" : "--s1");
      c.lineWidth = 1.5;
      c.beginPath();
      this.trace.forEach((a, i) => c.lineTo((i / 300) * W, y0 - a[m] * (H / (2.25 * rows))));
      c.stroke();
    });
  },
  project(p) {
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const x = p[0] - this.focus[0];
    const y = p[1] - this.focus[1];
    const z = p[2] - 0.3;
    const u = x * cy - y * sy;
    const v = x * sy + y * cy;
    const depth = 6.5 + v * cp - z * sp;
    const s = this.scale / Math.max(0.5, depth);
    return [this.w / 2 + u * s, this.h * 0.56 - (v * sp + z * cp) * s, depth, s];
  },
  ground(px, py) {
    // Invert the projection on the plane z = 0 by a short search.
    let best = null;
    for (let i = -60; i <= 60; i++)
      for (let j = -60; j <= 60; j++) {
        const p = [this.focus[0] + i / 8, this.focus[1] + j / 8, 0];
        const q = this.project(p);
        const d = (q[0] - px) ** 2 + (q[1] - py) ** 2;
        if (q[2] > 0.6 && (!best || d < best.d)) best = { d, p };
      }
    return best.p;
  },
  render() {
    const w = this.world;
    const [c, W, H] = fit($("body-world"));
    this.w = W;
    this.h = H;
    this.scale = 1.05 * W;
    for (let k = 0; k < 2; k++) this.focus[k] += 0.06 * (w.c[k] - this.focus[k]);
    const gx = Math.round(this.focus[0]);
    const gy = Math.round(this.focus[1]);
    c.lineWidth = 1;
    const seg = (a, b) => {
      const p = this.project(a);
      const q = this.project(b);
      if (p[2] < 0.6 || q[2] < 0.6) return;
      c.beginPath();
      c.moveTo(p[0], p[1]);
      c.lineTo(q[0], q[1]);
      c.stroke();
    };
    c.strokeStyle = css("--line");
    const step = w.o.bumps ? 0.5 : 1;
    for (let i = -7; i <= 7; i += step)
      for (let j = -7; j < 7; j += step) {
        const at = (x, y) => [x, y, w.height(x, y)];
        seg(at(gx + i, gy + j), at(gx + i, gy + j + step));
        seg(at(gx + j, gy + i), at(gx + j + step, gy + i));
      }
    c.strokeStyle = css("--s7");
    c.lineWidth = 2;
    this.trail.forEach((p, i) => i && seg([...this.trail[i - 1], w.height(...this.trail[i - 1])], [...p, w.height(...p)]));
    // Food and its glow
    const f = this.project(w.food);
    if (f[2] > 0.6) {
      const g = c.createRadialGradient(f[0], f[1], 0, f[0], f[1], f[3] * 0.9);
      g.addColorStop(0, css("--s3"));
      g.addColorStop(1, css("--s3") + "00");
      c.globalAlpha = 0.45;
      c.fillStyle = g;
      c.beginPath();
      c.arc(f[0], f[1], f[3] * 0.9, 0, 7);
      c.fill();
      c.globalAlpha = 1;
      c.fillStyle = css("--s3");
      c.beginPath();
      c.arc(f[0], f[1], f[3] * 0.13, 0, 7);
      c.fill();
      c.strokeStyle = css("--s3");
      c.lineWidth = 1.5;
      seg(w.food, [w.food[0], w.food[1], w.height(w.food[0], w.food[1])]);
    }
    const node = (i) => [w.p[3 * i], w.p[3 * i + 1], w.p[3 * i + 2]];
    // Shadow
    c.fillStyle = css("--ink");
    c.globalAlpha = 0.09;
    for (let i = 0; i < w.body.n; i++) {
      const p = node(i);
      const q = this.project([p[0], p[1], w.height(p[0], p[1])]);
      c.beginPath();
      c.ellipse(q[0], q[1], 0.2 * q[3], 0.09 * q[3], 0, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    // Parts sorted from far to near
    const parts = [];
    const sides = [[0, 1, 5, 4], [4, 5, 9, 8], [2, 3, 7, 6], [6, 7, 11, 10], [1, 3, 7, 5], [5, 7, 11, 9], [0, 2, 6, 4], [4, 6, 10, 8], [0, 1, 3, 2], [8, 9, 11, 10]];
    for (const s of sides) {
      const q = s.map((i) => this.project(node(i)));
      parts.push({ d: q.reduce((a, p) => a + p[2], 0) / 4, face: q, front: s[0] === 0 && s[1] === 1 && s[2] === 3 });
    }
    w.body.feet.forEach((ft, l) => {
      const top = ft.anchors.slice(0, 4).reduce((a, i) => node(i).map((v, k) => a[k] + v / 4), [0, 0, 0]);
      const a = this.project(top);
      const b = this.project(node(ft.f));
      parts.push({ d: (a[2] + b[2]) / 2 - 0.05, leg: [a, b], act: w.act[ft.motor ?? 2 * l], load: w.load[l] });
    });
    // Sensors, where the genome put them
    for (const q of w.ph.sensors || [])
      for (let side = 0; side < 2; side++) {
        const at = this.project(w.place(q, side));
        parts.push({ d: at[2] - 0.3, sensor: at, color: SENSOR_COLORS[q.sense] });
      }
    parts.sort((a, b) => b.d - a.d);
    for (const p of parts) {
      if (p.sensor) {
        c.fillStyle = css(p.color);
        c.strokeStyle = css("--surface");
        c.lineWidth = 2;
        c.beginPath();
        c.arc(p.sensor[0], p.sensor[1], Math.max(4, 0.055 * p.sensor[3]), 0, 7);
        c.fill();
        c.stroke();
      } else if (p.face) {
        c.fillStyle = css(p.front ? "--s1" : "--s0");
        c.strokeStyle = css("--surface");
        c.lineWidth = 1.5;
        c.beginPath();
        p.face.forEach((q) => c.lineTo(q[0], q[1]));
        c.closePath();
        c.fill();
        c.stroke();
      } else {
        c.strokeStyle = css(p.act > 0 ? "--s2" : "--s7");
        c.lineCap = "round";
        c.lineWidth = Math.max(3, 0.09 * p.leg[0][3]);
        c.beginPath();
        c.moveTo(p.leg[0][0], p.leg[0][1]);
        c.lineTo(p.leg[1][0], p.leg[1][1]);
        c.stroke();
        c.lineCap = "butt";
        c.fillStyle = css(p.load > 0 ? "--ink" : "--muted");
        c.beginPath();
        c.arc(p.leg[1][0], p.leg[1][1], Math.max(3, 0.07 * p.leg[1][3]), 0, 7);
        c.fill();
      }
    }
  },
};
bodyLab.values = sliders($("b-ctl"), [
  ["gravity", "Gravity", 0, 20, 0.1, 9.8, (v) => `${v} m/s²`],
  ["friction", "Ground friction", 0, 2, 0.05, 0.9],
  ["bumps", "Ground relief", 0, 0.3, 0.01, 0, (v) => `${v} m`],
  ["drag", "Thickness of the medium", 0, 2, 0.02, 0.02],
  ["step", "Time step of the brain", 0, 3, 1, 2, (v) => `${STEPS[v]} s`],
], (k, v) => (k === "step" ? bodyLab.setStep(v) : (bodyLab.world.o[k] = v)));
SENSES.forEach((s, k) => {
  const l = document.createElement("label");
  l.innerHTML = `<input type="checkbox" value="${k}" checked>${s[0].toUpperCase() + s.slice(1)}`;
  l.querySelector("input").addEventListener("change", (e) => {
    const { rec, ph } = bodyLab.world;
    const on = [...document.querySelectorAll("#b-senses input")].map((i) => i.checked);
    if (ph.sensors) rec.list = ph.sensors.filter((q) => on[q.sense]);
    else rec.g[k] = e.target.checked ? ph.gains[k] : 0;
  });
  $("b-senses").appendChild(l);
});
const who = $("b-who");
const options = [];
const body = (id, seed, label, cond) => {
  const c = (champions[id] || []).find((x) => x.seed === seed && (!cond || x.cond === cond));
  if (c) options.push([label, Float64Array.from(c.genome), c]);
};
// Bodies recorded with varied, fine steps come first, best first.
(champions.E16 || []).filter((c) => c.cond === "mirrored").sort((x, y) => y.metrics.progress - x.metrics.progress).slice(0, 5)
  .forEach((c) => options.push([`Mirrored growth, E16 seed ${c.seed} (gains ${c.metrics.progress.toFixed(1)} m)`, Float64Array.from(c.genome)]));
body("E13", 8, "Slow walker, E13 seed 8", "mirrored");
body("E13", 3, "Slow walker, E13 seed 3", "mirrored");
body("E13", 2, "Time-step cheat, E13 seed 2", "mirrored");
body("E10", 6, "Time-step cheat, E10 seed 6");
(champions.E22 || []).filter((c) => c.cond === "body and brain").sort((x, y) => y.metrics.progress - x.metrics.progress).slice(0, 5)
  .forEach((c) => options.push([`Evolved body and brain, E22 seed ${c.seed} (gains ${c.metrics.progress.toFixed(1)} m)`, Float64Array.from(c.genome)]));
(champions.E26 || []).filter((c) => c.cond === "light" || c.cond === "heat").sort((x, y) => y.metrics.progress - x.metrics.progress).slice(0, 6)
  .forEach((c) => options.push([`Evolved sensors, food gives off ${c.cond}, E26 seed ${c.seed} (gains ${c.metrics.progress.toFixed(1)} m)`, Float64Array.from(c.genome), c]));
options.push(["Random body, brain, and sensors", "sensed"]);
options.push(["Random body and brain", "shaped"]);
options.push(["Random brain, standard body", null]);
options.forEach(([t], i) => who.add(new Option(t, i)));
const showGenes = () => {
  const shaped = bodyLab.genome.length >= SHAPED_SIZE;
  $("b-genes").replaceChildren();
  if (!shaped) return;
  const first = SHAPED_SIZE - SHAPE.length;
  sliders($("b-genes"), SHAPE.map((name, k) => [`g${k}`, name[0].toUpperCase() + name.slice(1), -2, 2, 0.05, Math.max(-2, Math.min(2, bodyLab.genome[first + k])), (v) => v.toFixed(2)]), (key, v) => {
    bodyLab.genome = Float64Array.from(bodyLab.genome);
    bodyLab.genome[first + +key.slice(1)] = v;
    bodyLab.start();
  });
};
const choose = () => {
  const g = options[who.value][1];
  bodyLab.cue = options[who.value][2]?.cond === "heat" ? 2 : 0;
  bodyLab.genome = g === "sensed" ? randomSensed(new RNG(seed())) : g === "shaped" ? randomShaped(new RNG(seed())) : g || randomMirror(new RNG(seed()));
  bodyLab.start();
  showGenes();
};
who.onchange = choose;
$("b-restart").onclick = () => (options[who.value][1] instanceof Float64Array ? bodyLab.start() : choose());
$("b-mutate").onclick = () => {
  bodyLab.genome = mutate(bodyLab.genome, new RNG(seed()), { rateMin: 0.05, rateMax: 0.3 });
  bodyLab.start();
  showGenes();
};
$("b-pause").onclick = (e) => {
  bodyLab.paused = !bodyLab.paused;
  e.target.textContent = bodyLab.paused ? "Continue" : "Pause";
};
choose();
const bw = $("body-world");
bw.addEventListener("pointermove", (e) => {
  if (e.buttons) {
    bodyLab.yaw += e.movementX / 150;
    bodyLab.pitch = Math.max(0.1, Math.min(1.45, bodyLab.pitch + e.movementY / 200));
  }
});
bw.addEventListener("dblclick", (e) => {
  const b = bw.getBoundingClientRect();
  const w = bodyLab.world;
  const p = bodyLab.ground(e.clientX - b.left, e.clientY - b.top);
  w.food = [p[0], p[1], w.height(p[0], p[1]) + 0.4];
  w.dist = Math.hypot(w.food[0] - w.c[0], w.food[1] - w.c[1]);
});

// Matrix -----------------------------------------------------------------------
const matrix = {
  n: 80, base: null, x: null, trace: [], rng: new RNG(seed()),
  make() {
    this.base = randomMatrix($("m-f").value, this.n, 1, this.rng);
    this.x = Float64Array.from({ length: this.n }, () => this.rng.normal());
    this.trace = [];
    this.scale();
  },
  scale() {
    this.W = this.base.map((v) => v * this.values.g);
    this.draw();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.measure(), 60);
  },
  measure() {
    const { W, n } = this;
    const r = new RNG("measure");
    const l = lyapunov(W, n, r, { burn: 500, steps: 1500 });
    $("m-l").textContent = l.toFixed(3);
    $("m-m").textContent = memoryCapacity(W, n, r).toFixed(1);
    $("m-w").textContent = l < -0.02 ? "Settles" : l > 0.02 ? "Irregular" : "Near the edge";
  },
  draw() {
    if (active !== "mat" || !this.W) return;
    drawMatrix($("mat-w"), this.W, this.n);
    const ev = eigenvalues(this.W, this.n);
    let r = 0;
    for (const [a, b] of ev) r = Math.max(r, Math.hypot(a, b));
    $("m-r").textContent = r.toFixed(2);
    const [c, w, h] = fit($("mat-e"));
    const s = (0.46 * Math.min(w, h)) / Math.max(1.3, r);
    c.strokeStyle = css("--line");
    c.beginPath();
    c.moveTo(0, h / 2);
    c.lineTo(w, h / 2);
    c.moveTo(w / 2, 0);
    c.lineTo(w / 2, h);
    c.stroke();
    c.strokeStyle = css("--muted");
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(w / 2, h / 2, s, 0, 7);
    c.stroke();
    for (const [a, b] of ev) {
      c.fillStyle = css(a > 1 ? "--s1" : "--s0");
      c.beginPath();
      c.arc(w / 2 + a * s, h / 2 - b * s, 3.5, 0, 7);
      c.fill();
    }
  },
  tick() {
    const { W, n, x } = this;
    const y = new Float64Array(n);
    for (let k = 0; k < 2; k++) {
      for (let j = 0; j < n; j++) y[j] = Math.tanh(x[j]);
      for (let i = 0; i < n; i++) {
        let u = 0;
        for (let j = 0; j < n; j++) u += W[i * n + j] * y[j];
        x[i] += 0.1 * (u - x[i]);
      }
      this.trace.push(Array.from(y.subarray(0, 12)));
    }
    while (this.trace.length > 500) this.trace.shift();
    const [c, w, h] = fit($("mat-trace"));
    for (let m = 0; m < 12; m++) {
      const y0 = ((m + 0.5) * h) / 12;
      c.strokeStyle = css(["--s0", "--s1", "--s2"][m % 3]);
      c.lineWidth = 1.5;
      c.beginPath();
      this.trace.forEach((a, i) => c.lineTo((i / 500) * w, y0 - a[m] * (h / 26)));
      c.stroke();
    }
  },
};
for (const k in FAMILIES) $("m-f").add(new Option(FAMILIES[k], k));
matrix.values = sliders($("m-ctl"), [["g", "Coupling", 0, 3, 0.05, 1.5]], () => matrix.scale());
$("m-f").onchange = () => matrix.make();
$("m-new").onclick = () => matrix.make();
$("m-kick").onclick = () => {
  for (let i = 0; i < matrix.n; i++) matrix.x[i] += 2 * matrix.rng.normal();
};
matrix.make();

ecology.setup(sliders, champions, seed);
living.setup(sliders, champions, seed);
cells.setup(sliders, champions, seed);
grown.setup(sliders, champions, seed);
const panes = { pop, eco: ecology, living, cell: cells, body: bodyLab, grown, mat: matrix };
let last = 0;
function frame(t) {
  // The body world advances 0.02 s a frame, so it is capped at 50 frames a second.
  if ((active !== "body" && active !== "grown") || t - last >= 19) {
    last = t;
    if (!document.hidden) panes[active].tick();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.simsim = panes; // for tests and tinkering in the console

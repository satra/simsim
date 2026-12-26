// The Grown bodies tab: animals whose body grows from one kind of part.
import { CreatureWorld, describe, developCreature, randomCreature } from "../engine/creature.js";
import { mutate } from "../engine/genome.js";
import { RNG } from "../engine/rng.js";
import { settle } from "../engine/settle.js";
import { SENSING_SIZE, SensingWorld, developSensing } from "../engine/stretch.js";
import { css, fit } from "./draw.js";

const $ = (id) => document.getElementById(id);
const MEDIA = [["air", 1.2], ["20, as for a large insect", 20], ["100, as for a small insect", 100], ["400", 400], ["water", 1000]];
// Corners of a box, and its faces with outward order.
const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1, (i & 2) / 2 - 0.5, (i & 4) / 4 - 0.5]);
const FACES = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
const LIGHTS = [0.55, 1, 0.8, 0.7, 0.75, 0.85];

const shade = (hex, k) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).join()})`;

const pairs = (n) => `${n} ${n === 1 ? "pair" : "pairs"} of limbs`;

export const grown = {
  world: null, genome: null, paused: false, yaw: -0.8, pitch: 0.4, trail: [], frames: 0, options: [],
  setup(sliders, champions, seed) {
    this.seed = seed;
    const best = (champions.E36 || []).filter((c) => /beat$/.test(c.cond) && !/no beat/.test(c.cond)).sort((a, b) => b.metrics.progress - a.metrics.progress).slice(0, 8);
    for (const c of best) this.options.push([`Evolved, E36 seed ${c.seed}, ${c.metrics.progress.toFixed(1)} m gained, ${pairs(c.metrics.pairs)}`, Float64Array.from(c.genome), /one-piece/.test(c.cond) ? 1 : 8]);
    const leapers = (champions.E38 || []).filter((c) => /20$|100$|400$/.test(c.cond)).sort((a, b) => b.metrics.gained - a.metrics.gained);
    for (const [k, medium] of [["medium of 20", 1], ["medium of 100", 2], ["medium of 400", 3]])
      for (const c of leapers.filter((x) => x.cond === k).slice(0, 2)) this.options.push([`Leaps from 5 m, E38 seed ${c.seed}, ${k}, ${c.metrics.gained.toFixed(1)} m`, Float64Array.from(c.genome), 8, medium]);
    // Bodies that can feel their joints, or whose cells were settled before birth.
    const steering = (champions.E41 || []).slice().sort((a, b) => b.metrics.progress - a.metrics.progress).slice(0, 5);
    for (const c of steering) {
      const settled = /sensitive|both/.test(c.cond);
      this.options.push([`Turns to food, E41 seed ${c.seed}, ${c.metrics.progress.toFixed(1)} m gained, ${pairs(c.metrics.pairs)}`, Float64Array.from(c.genome), 8, undefined,
        { joints: /joint|both/.test(c.cond), develop: (g) => (settled ? settle(developSensing(g)) : developSensing(g)) }]);
    }
    for (const cond of ["sunlight", "food"])
      for (const c of (champions.E43 || []).filter((x) => x.cond === cond).sort((a, b) => b.metrics.fitness - a.metrics.fitness).slice(0, 3))
        this.options.push([`Lives on ${cond}, E43 seed ${c.seed}, ${c.metrics.mass.toFixed(1)} kg, ${Math.round(100 * c.metrics.leaf)}% leaf`, Float64Array.from(c.genome), 8, undefined, { joints: false, develop: (g) => developSensing(g.subarray(0, SENSING_SIZE)) }]);
    this.options.push(["Random genes", null, 8]);
    $("g-who").innerHTML = this.options.map(([n], i) => `<option value="${i}">${n}</option>`).join("");
    this.values = sliders($("g-ctl"), [
      ["gravity", "Gravity", 0, 20, 0.2, 9.8, (v) => `${v} m/s²`],
      ["friction", "Ground friction", 0, 2, 0.05, 0.9],
      ["medium", "Medium", 0, MEDIA.length - 1, 1, 0, (v) => MEDIA[v][0]],
    ], () => this.world && Object.assign(this.world.body.o, this.physics()));
    $("g-who").onchange = () => this.pick();
    $("g-restart").onclick = () => this.start();
    $("g-mutate").onclick = () => {
      this.genome = mutate(this.genome, new RNG(seed()), { rateMin: 0.05, rateMax: 0.3, sd: 0.3 });
      this.start();
    };
    $("g-light").onchange = () => this.start();
    $("g-beat").onchange = () => (this.world.o.rhythm = $("g-beat").checked);
    $("g-pause").onclick = (e) => {
      this.paused = !this.paused;
      e.target.textContent = this.paused ? "Continue" : "Pause";
    };
    const canvas = $("grown-world");
    canvas.addEventListener("pointermove", (e) => {
      if (!(e.buttons & 1)) return;
      this.yaw += e.movementX * 0.008;
      this.pitch = Math.max(0.05, Math.min(1.45, this.pitch + e.movementY * 0.006));
    });
    this.pick();
  },
  physics() {
    const v = this.values;
    return { gravity: v.gravity, friction: v.friction, medium: MEDIA[v.medium][1] };
  },
  set(key, v) {
    const input = $(`g-ctl-${key}`);
    input.value = v;
    input.dispatchEvent(new Event("input"));
  },
  pick() {
    const [, genome, limb, leap, kind] = this.options[$("g-who").value];
    this.leap = leap;
    this.set("medium", leap ?? 0);
    this.genome = genome ?? randomCreature(new RNG(this.seed()));
    this.limb = limb;
    this.kind = kind;
    this.start();
  },
  start() {
    const ph = this.kind ? this.kind.develop(this.genome) : developCreature(this.genome, { limb: this.limb });
    this.world = new (this.kind ? SensingWorld : CreatureWorld)(ph, new RNG(this.seed()), { ...this.physics(), joints: this.kind?.joints, rhythm: $("g-beat").checked, foodAngle: this.leap ? 0.4 : 1.2, ...(this.leap ? { height: 5, foodDist: 12 } : {}), price: 0, substeps: 8, lesion: $("g-light").checked ? null : [0] });
    this.trail = [];
    this.focus = this.world.c.slice();
    const d = describe(ph);
    $("g-form").textContent = `${d.parts} parts, ${d.pairs} pair${d.pairs === 1 ? "" : "s"} of limbs with up to ${d.segments} part${d.segments === 1 ? "" : "s"} each, ${ph.joints.length} moving axes, ${d.mass.toFixed(1)} kg`;
  },
  tick() {
    const w = this.world;
    if (!this.paused) {
      w.step();
      // A leap ends on the ground. It starts again after a moment.
      if (this.leap && w.load.some((v) => v > 0) && (this.down = (this.down ?? 0) + 1) > 60) {
        this.down = 0;
        return this.start();
      }
      if (!Number.isFinite(w.c[0]) || Math.abs(w.c[2]) > 40) return this.start();
      if (this.frames++ % 10 === 0) {
        this.trail.push([w.c[0], w.c[1], 0]);
        if (this.trail.length > 200) this.trail.shift();
      }
    }
    const last = this.trail.at(-6);
    $("g-t").textContent = w.t.toFixed(1);
    $("g-e").textContent = w.eaten;
    $("g-d").textContent = w.dist.toFixed(1);
    $("g-v").textContent = last ? (Math.hypot(w.c[0] - last[0], w.c[1] - last[1]) / 1.1).toFixed(1) : "0.0";
    $("g-u").textContent = (w.spent + w.growth).toFixed(1);
    this.draw();
  },
  project(p) {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const x = p[0] - this.focus[0], y = p[1] - this.focus[1], z = p[2] - 0.15 - (this.leap ? this.focus[2] : 0);
    const v = x * sy + y * cy;
    const depth = 3 + v * cp - z * sp;
    const s = this.scale / Math.max(0.3, depth);
    return [this.w / 2 + (x * cy - y * sy) * s, this.h * 0.58 - (v * sp + z * cp) * s, depth, s];
  },
  draw() {
    const w = this.world;
    const [c, W, H] = fit($("grown-world"));
    Object.assign(this, { w: W, h: H, scale: 0.95 * W });
    for (let k = 0; k < 2; k++) this.focus[k] += 0.08 * (w.c[k] - this.focus[k]);
    this.focus[2] = Math.max(0, w.c[2] - 0.6);
    const line = (a, b) => {
      const p = this.project(a), q = this.project(b);
      if (p[2] < 0.4 || q[2] < 0.4) return;
      c.beginPath();
      c.moveTo(p[0], p[1]);
      c.lineTo(q[0], q[1]);
      c.stroke();
    };
    c.lineWidth = 1;
    c.strokeStyle = css("--line");
    const gx = Math.round(this.focus[0] * 2) / 2, gy = Math.round(this.focus[1] * 2) / 2;
    for (let i = -5; i <= 5; i += 0.5) for (let j = -5; j < 5; j += 1) {
      line([gx + i, gy + j, 0], [gx + i, gy + j + 1, 0]);
      line([gx + j, gy + i, 0], [gx + j + 1, gy + i, 0]);
    }
    c.strokeStyle = css("--s7");
    c.lineWidth = 2;
    this.trail.forEach((p, i) => i && line(this.trail[i - 1], p));
    const f = this.project(w.food);
    if (f[2] > 0.4) {
      c.fillStyle = css("--s3");
      c.beginPath();
      c.arc(f[0], f[1], Math.max(4, 0.08 * f[3]), 0, 7);
      c.fill();
    }
    const { links, parts, x, R, pos, load } = w.body;
    const body = css("--s0"), limb = css("--s2"), head = css("--s1");
    const faces = [];
    links.forEach((l, i) => {
      if (l.part < 0) return;
      const P = parts[l.part];
      const o = 9 * i;
      const at = CORNERS.map(([a, b, d]) => {
        const v = [a * P.length, b * P.width, d * P.thickness];
        return [0, 1, 2].map((k) => pos[k] + x[3 * i + k] + R[o + 3 * k] * v[0] + R[o + 3 * k + 1] * v[1] + R[o + 3 * k + 2] * v[2]);
      });
      // Shadow
      c.fillStyle = css("--ink");
      c.globalAlpha = 0.08;
      c.beginPath();
      for (const k of [0, 1, 3, 2]) { const q = this.project([at[k][0], at[k][1], 0]); c.lineTo(q[0], q[1]); }
      c.fill();
      c.globalAlpha = 1;
      const q = at.map((p) => this.project(p));
      const color = l.part === 0 ? head : P.side === 0 ? body : limb;
      FACES.forEach((s, k) => {
        const [a, b, d] = s.map((j) => q[j]);
        // Only faces that look toward the viewer are drawn.
        if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0) return;
        faces.push({ d: s.reduce((t, j) => t + q[j][2] / 4, 0), p: s.map((j) => q[j]), color: shade(color, LIGHTS[k]), edge: load[l.part] > 0 });
      });
    });
    faces.sort((a, b) => b.d - a.d);
    for (const s of faces) {
      c.fillStyle = s.color;
      c.strokeStyle = css(s.edge ? "--ink" : "--surface");
      c.lineWidth = 1;
      c.beginPath();
      s.p.forEach((q) => c.lineTo(q[0], q[1]));
      c.closePath();
      c.fill();
      c.stroke();
    }
  },
};

// 3D world: a soft body of point masses and springs with four legs, on ground
// with gravity, friction, and an optional medium. Muscles are springs whose
// rest length is set by motor cells (equilibrium-point control), with a lag.
// x is forward at rest, y is left, z is up. Units: meters, kilograms, seconds.

import { Brain } from "./brain.js";
import { cellPlan, develop, morphology } from "./develop.js";
import { Receptors, fieldStrength, LIGHT, SOUND, HEAT, PRESSURE, TOUCH, GRAVITY } from "./senses.js";
import { NS } from "./genome.js";

const LEGS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
// Two motor cells per leg: swing (forward and back) and lift.
export const BODY_MOTORS = LEGS.flatMap(([ap, ml]) => [
  [ap, ml, 0.5],
  [ap, ml, -0.5],
]);
export const BODY_PLAN = cellPlan(BODY_MOTORS);

export const DEFAULT_3D = {
  dt: 0.02,
  substeps: 5,
  life: 12,
  gravity: 9.8,
  friction: 0.9,
  drag: 0.02, // medium, per node (N s/m)
  bumps: 0, // ground relief in meters
  cue: LIGHT,
  foodDist: 3,
  foodAngle: Math.PI, // food appears within +- this angle of the heading
  brain: {},
  price: 1, // weight of energy use in fitness
  costMuscle: 0.01,
  costWork: 0.002,
  lesion: null,
  gainScale: null,
  cut: false, // control: no sensory input reaches the brain
  record: null,
};

export function buildBody(m) {
  // m: morphology factors around 1
  const len = 0.5 * m[0];
  const wid = 0.28 * m[1];
  const leg = 0.4 * m[2];
  const hh = 0.12;
  const pos = [];
  const z0 = leg + hh;
  // 0..11: three sections (front, middle, back) x left/right x bottom/top
  for (const sx of [1, 0, -1])
    for (const sy of [1, -1]) for (const sz of [-1, 1]) pos.push([sx * len, sy * wid, z0 + sz * hh]);
  const node = (sec, side, top) => sec * 4 + (side > 0 ? 0 : 2) + top;
  const springs = [];
  const add = (a, b) => springs.push([a, b]);
  for (let s = 0; s < 3; s++) {
    const q = [0, 1, 2, 3].map((k) => 4 * s + k);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) add(q[i], q[j]);
    if (s < 2) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) add(4 * s + i, 4 * s + 4 + j);
  }
  const nBody = springs.length;
  const feet = [];
  for (const [ap, ml] of LEGS) {
    const f = pos.length;
    const hip = [0.55 * ap * len, ml * (wid + 0.08), 0];
    pos.push([hip[0], hip[1], z0 - hh - leg]);
    const outer = ap > 0 ? 0 : 2;
    const anchors = [node(outer, ml, 0), node(1, ml, 0), node(outer, ml, 1), node(1, ml, 1), node(outer, -ml, 0), node(1, -ml, 0)];
    feet.push({ f, ml, hip, leg, first: springs.length, anchors });
    for (const a of anchors) add(a, f);
  }
  const n = pos.length;
  const mass = new Float64Array(n).fill(0.14);
  for (const { f } of feet) mass[f] = 0.1;
  const rest = Float64Array.from(springs, ([a, b]) => Math.hypot(pos[a][0] - pos[b][0], pos[a][1] - pos[b][1], pos[a][2] - pos[b][2]));
  return { n, pos, springs, rest, nBody, feet, mass, k: 500 * m[3], strength: m[4], z0, hh };
}

export class World3D {
  constructor(genome, rng, opts = {}) {
    const o = (this.o = { ...DEFAULT_3D, ...opts });
    this.rng = rng;
    this.ph = o.phenotype || develop(genome, BODY_PLAN);
    this.brain = new Brain(this.ph, o.brain);
    this.rec = new Receptors(this.ph, { lesion: o.lesion, gainScale: o.gainScale });
    const b = (this.body = buildBody(o.morph || morphology(genome)));
    const n = b.n;
    this.p = new Float64Array(3 * n);
    this.v = new Float64Array(3 * n);
    this.f = new Float64Array(3 * n);
    for (let i = 0; i < n; i++) this.p.set(b.pos[i], 3 * i);
    this.rest = Float64Array.from(b.rest);
    this.act = new Float64Array(8);
    this.load = new Float64Array(4);
    this.s = new Float64Array(2 * NS);
    this.t = 0;
    this.taste = 0;
    this.hunger = 1;
    this.eaten = 0;
    this.progress = 0;
    this.spent = 0;
    this.work = 0;
    this.weight = o.gravity * b.mass.reduce((s, m) => s + m, 0);
    this.phase = [rng.uniform(0, 6.28), rng.uniform(0, 6.28)];
    this.frame();
    this.placeFood();
  }
  height(x, y) {
    const A = this.o.bumps;
    return A ? A * (Math.sin(1.3 * x + this.phase[0]) * Math.sin(1.7 * y + this.phase[1]) - 0) : 0;
  }
  center() {
    const { p } = this;
    let x = 0;
    let y = 0;
    let z = 0;
    for (let i = 0; i < 12; i++) {
      x += p[3 * i];
      y += p[3 * i + 1];
      z += p[3 * i + 2];
    }
    return [x / 12, y / 12, z / 12];
  }
  frame() {
    const { p } = this;
    const avg = (ids) => {
      const q = [0, 0, 0];
      for (const i of ids) for (let k = 0; k < 3; k++) q[k] += p[3 * i + k] / ids.length;
      return q;
    };
    const unit = (a, b) => {
      const d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      const l = Math.hypot(...d) || 1;
      return d.map((v) => v / l);
    };
    this.fwd = unit(avg([0, 1, 2, 3]), avg([8, 9, 10, 11]));
    this.left = unit(avg([0, 1, 4, 5, 8, 9]), avg([2, 3, 6, 7, 10, 11]));
    this.head = avg([0, 1, 2, 3]);
    this.c = this.center();
  }
  placeFood() {
    const { o, rng, c, fwd } = this;
    const a = Math.atan2(fwd[1], fwd[0]) + rng.uniform(-o.foodAngle, o.foodAngle);
    const x = c[0] + o.foodDist * Math.cos(a);
    const y = c[1] + o.foodDist * Math.sin(a);
    this.food = [x, y, this.height(x, y) + 0.4];
    this.dist = Math.hypot(x - c[0], y - c[1]);
  }
  stimuli() {
    const { s, o, food, head, fwd, left, load } = this;
    s.fill(0);
    const d = [food[0] - head[0], food[1] - head[1], food[2] - head[2]];
    const r = Math.hypot(...d) + 1e-9;
    const c = Math.SQRT1_2;
    for (let side = 0; side < 2; side++) {
      const g = side ? -1 : 1;
      if (o.cue === LIGHT) {
        const cos = (c * (d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2]) + g * c * (d[0] * left[0] + d[1] * left[1] + d[2] * left[2])) / r;
        s[2 * LIGHT + side] = cos > 0 ? cos * fieldStrength(LIGHT, r) : 0;
      } else if (o.cue === SOUND || o.cue === HEAT) {
        const e = Math.hypot(d[0] - 0.5 * (fwd[0] + g * left[0]), d[1] - 0.5 * (fwd[1] + g * left[1]), d[2]);
        s[2 * o.cue + side] = (o.cue === SOUND ? (Math.sin(6.28 * this.t) > 0 ? 1.5 : 0) : 1) * fieldStrength(o.cue, e);
      }
      const a = load[side];
      const b = load[2 + side];
      s[2 * PRESSURE + side] = (a + b) / (this.weight / 2 + 1e-9);
      s[2 * TOUCH + side] = o.friction * ((a > 0 ? 0.5 : 0) + (b > 0 ? 0.5 : 0));
      s[2 * GRAVITY + side] = -fwd[2] - g * left[2];
    }
    if (o.cut) s.fill(0);
    return s;
  }
  step() {
    const { o, brain, body } = this;
    const dt = o.dt;
    const idx = this.ph.plan.idx;
    this.spent += this.rec.sense(this.stimuli(), brain.input, dt, this.rng);
    if (o.cut) brain.input.fill(0);
    brain.input[idx.taste] = 3 * this.taste;
    brain.input[idx.hunger] = this.hunger;
    this.spent += brain.step(dt);
    this.taste *= 1 - dt / 0.5;
    this.hunger += (1 - this.hunger) * (dt / 10);
    let tone = 0;
    for (let l = 0; l < 4; l++) {
      for (let k = 0; k < 2; k++) {
        const u = brain.y[idx.motor + 2 * l + k];
        this.act[2 * l + k] += (u - this.act[2 * l + k]) * Math.min(1, dt / 0.06);
        tone += Math.abs(this.act[2 * l + k]);
      }
      const ft = body.feet[l];
      const swing = 0.22 * body.strength * this.act[2 * l];
      const lift = 0.14 * body.strength * this.act[2 * l + 1];
      const x = ft.hip[0] + swing;
      const y = ft.hip[1];
      const z = body.z0 - body.hh - ft.leg + lift;
      for (let q = 0; q < ft.anchors.length; q++) {
        const a = body.pos[ft.anchors[q]];
        this.rest[ft.first + q] = Math.hypot(a[0] - x, a[1] - y, a[2] - z);
      }
    }
    const w0 = this.work;
    for (let k = 0; k < o.substeps; k++) this.physics(dt / o.substeps);
    this.spent += o.costMuscle * tone * dt + o.costWork * (this.work - w0);
    this.t += dt;
    this.frame();
    const d = Math.hypot(this.food[0] - this.c[0], this.food[1] - this.c[1]);
    this.progress += this.dist - d;
    this.dist = d;
    if (d < 0.8) {
      this.eaten++;
      this.taste = 1;
      this.hunger = Math.max(-1, this.hunger - 0.7);
      this.placeFood();
    }
  }
  physics(h) {
    const { p, v, f, body, o, load } = this;
    const { springs, mass, k, n, nBody } = body;
    f.fill(0);
    for (let q = 0; q < springs.length; q++) {
      const a = 3 * springs[q][0];
      const b = 3 * springs[q][1];
      const dx = p[b] - p[a];
      const dy = p[b + 1] - p[a + 1];
      const dz = p[b + 2] - p[a + 2];
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-12;
      const rate = ((v[b] - v[a]) * dx + (v[b + 1] - v[a + 1]) * dy + (v[b + 2] - v[a + 2]) * dz) / l;
      const ks = q < nBody ? k : 0.8 * k;
      const T = ks * (l - this.rest[q]) + 2.0 * rate;
      if (q >= nBody) {
        const pw = -ks * (l - this.rest[q]) * rate; // work done by muscle on the body
        if (pw > 0) this.work += pw * h;
      }
      const fx = (T * dx) / l;
      const fy = (T * dy) / l;
      const fz = (T * dz) / l;
      f[a] += fx;
      f[a + 1] += fy;
      f[a + 2] += fz;
      f[b] -= fx;
      f[b + 1] -= fy;
      f[b + 2] -= fz;
    }
    for (let i = 0; i < n; i++) {
      const j = 3 * i;
      const m = mass[i];
      f[j] -= o.drag * v[j];
      f[j + 1] -= o.drag * v[j + 1];
      f[j + 2] -= o.drag * v[j + 2] + m * o.gravity;
      const depth = this.height(p[j], p[j + 1]) - p[j + 2];
      let N = 0;
      if (depth > 0) {
        N = Math.max(0, 3000 * depth - 15 * v[j + 2]);
        f[j + 2] += N;
      }
      v[j] += (h * f[j]) / m;
      v[j + 1] += (h * f[j + 1]) / m;
      v[j + 2] += (h * f[j + 2]) / m;
      if (N > 0) {
        // Coulomb friction that can stop a slide but never reverse it.
        const s = Math.hypot(v[j], v[j + 1]);
        const r = s > 0 ? Math.max(0, 1 - (o.friction * N * h) / (m * s)) : 0;
        v[j] *= r;
        v[j + 1] *= r;
      }
      p[j] += h * v[j];
      p[j + 1] += h * v[j + 1];
      p[j + 2] += h * v[j + 2];
      if (i >= 12) load[i - 12] = N;
    }
  }
  energy() {
    // Kinetic, gravitational, and elastic energy (for tests).
    const { p, v, body, o } = this;
    let E = 0;
    for (let i = 0; i < body.n; i++) {
      E += 0.5 * body.mass[i] * (v[3 * i] ** 2 + v[3 * i + 1] ** 2 + v[3 * i + 2] ** 2) + body.mass[i] * o.gravity * p[3 * i + 2];
    }
    return E;
  }
}

export function life3d(genome, rng, opts = {}) {
  const w = new World3D(genome, rng, opts);
  const start = w.c.slice();
  const steps = Math.round(w.o.life / w.o.dt);
  let path = 0;
  let last = start;
  for (let t = 0; t < steps; t++) {
    w.step();
    if (t % 25 === 24) {
      path += Math.hypot(w.c[0] - last[0], w.c[1] - last[1]);
      last = w.c.slice();
    }
    if (w.o.record) w.o.record(w);
    if (!Number.isFinite(w.c[0])) return { fitness: -5, eaten: 0, progress: 0, path: 0, spent: 0, broke: true };
  }
  return { fitness: w.eaten + 0.25 * w.progress - w.o.price * w.spent, eaten: w.eaten, progress: w.progress, path, spent: w.spent, broke: false };
}

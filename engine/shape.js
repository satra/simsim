// A 3D body whose shape is written in the genome, next to the brain.
//
// Sixteen genes at the end of the genome set the shape. Each one changes the
// mechanics or the senses in a known way:
//
//   length, width     inertia when turning, and the base that keeps it upright
//   stiffness         how much of a step the trunk absorbs
//   strength          range of each step, paid for in muscle upkeep
//   pairs of legs     one to three. More legs are steadier and cost more to run
//   leg length        stride and height, one gene per pair
//   leg position      where each pair is attached along the trunk
//   stance            how far the feet stand out to the side
//   swing or lift     how each muscle pair divides its range
//   eye angle         how far apart the two light receptors look. A wide angle
//                     makes left and right differ more, and a narrow one sees
//                     farther ahead
//
// With all sixteen at zero, the body is the standard four-legged one. The brain
// plan always has motor cells for three pairs, and the cells of a missing pair
// drive nothing.

import { cellPlan } from "./develop.js";
import { MIRROR_SIZE, developMirror, randomMirror } from "./mirror.js";
import { GRAVITY, HEAT, LIGHT, PRESSURE, SOUND, TOUCH, fieldStrength } from "./senses.js";
import { World3D } from "./world3d.js";

export const SHAPE = [
  "length", "width", "stiffness", "strength", "leg front", "leg middle", "leg back",
  "place front", "place middle", "place back", "pair front", "pair middle", "pair back", "stance", "swing", "eyes",
];
export const SHAPED_SIZE = MIRROR_SIZE + SHAPE.length;
const PLACES = [1, 0, -1];
export const SHAPED_PLAN = cellPlan(
  PLACES.flatMap((ap) => [1, -1].flatMap((ml) => [[ap, ml, 0.5], [ap, ml, -0.5]])),
);

export function randomShaped(rng) {
  const g = new Float64Array(SHAPED_SIZE);
  g.set(randomMirror(rng));
  for (let i = MIRROR_SIZE; i < SHAPED_SIZE; i++) g[i] = 0.4 * rng.normal();
  return g;
}

// Genes to measures. Each stays within a range that the physics can carry.
export function shapeOf(genes) {
  const f = (k, r) => Math.exp(r * Math.tanh(genes[k]));
  const present = [genes[10] > -0.8, genes[11] > 0.8, genes[12] > -0.8];
  if (!present.some(Boolean)) present[1] = true;
  return {
    length: 0.5 * f(0, 0.5),
    width: 0.28 * f(1, 0.5),
    stiffness: f(2, 0.4),
    strength: f(3, 0.5),
    legs: PLACES.map((ap, k) => ({
      present: present[k],
      long: 0.4 * f(4 + k, 0.5),
      at: 0.55 * ap + 0.4 * Math.tanh(genes[7 + k]),
    })),
    stance: 0.08 + 0.1 * Math.tanh(genes[13]),
    swing: 0.22 * f(14, 0.5),
    lift: 0.14 * f(14, -0.5),
    eyes: (Math.PI / 4) * f(15, 0.6),
  };
}
export const STANDARD = shapeOf(new Float64Array(SHAPE.length));

export function developShaped(g, { fixed = false } = {}) {
  const ph = developMirror(g.subarray(0, MIRROR_SIZE), SHAPED_PLAN);
  return { ...ph, shape: fixed ? STANDARD : shapeOf(g.subarray(MIRROR_SIZE)) };
}

export function buildShaped(m) {
  const { length: len, width: wid } = m;
  const hh = 0.12;
  const legs = m.legs.filter((l) => l.present);
  const z0 = Math.max(...legs.map((l) => l.long)) + hh;
  const pos = [];
  for (const sx of [1, 0, -1]) for (const sy of [1, -1]) for (const sz of [-1, 1]) pos.push([sx * len, sy * wid, z0 + sz * hh]);
  const node = (sec, side, top) => sec * 4 + (side > 0 ? 0 : 2) + top;
  const springs = [];
  for (let s = 0; s < 3; s++) {
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) springs.push([4 * s + i, 4 * s + j]);
    if (s < 2) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) springs.push([4 * s + i, 4 * s + 4 + j]);
  }
  const nBody = springs.length;
  const feet = [];
  m.legs.forEach((leg, pair) => {
    if (!leg.present) return;
    for (const ml of [1, -1]) {
      const f = pos.length;
      const hip = [leg.at * len, ml * (wid + m.stance), 0];
      pos.push([hip[0], hip[1], z0 - hh - leg.long]);
      const a = leg.at >= 0 ? 0 : 1; // the two trunk sections nearest to the hip
      const anchors = [node(a, ml, 0), node(a + 1, ml, 0), node(a, ml, 1), node(a + 1, ml, 1), node(a, -ml, 0), node(a + 1, -ml, 0)];
      feet.push({ f, ml, hip, leg: leg.long, pair, motor: 4 * pair + (ml > 0 ? 0 : 2), first: springs.length, anchors });
      for (const b of anchors) springs.push([b, f]);
    }
  });
  const n = pos.length;
  // Trunk mass follows its area, so a large body is heavy as well as steady.
  const area = (len * wid) / (0.5 * 0.28);
  const mass = new Float64Array(n).fill(0.14 * (0.4 + 0.6 * area));
  for (const { f, leg } of feet) mass[f] = 0.1 * (0.5 + (0.5 * leg) / 0.4);
  const rest = Float64Array.from(springs, ([a, b]) => Math.hypot(pos[a][0] - pos[b][0], pos[a][1] - pos[b][1], pos[a][2] - pos[b][2]));
  return { n, pos, springs, rest, nBody, feet, mass, k: 500 * m.stiffness * (0.4 + 0.6 * area), strength: m.strength, z0, hh };
}

export class ShapedWorld extends World3D {
  constructor(ph, rng, opts = {}) {
    super(null, rng, { ...opts, phenotype: ph, morph: [1, 1, 1, 1, 1] });
    this.shape = ph.shape;
    const b = (this.body = buildShaped(ph.shape));
    this.p = new Float64Array(3 * b.n);
    this.v = new Float64Array(3 * b.n);
    this.f = new Float64Array(3 * b.n);
    for (let i = 0; i < b.n; i++) this.p.set(b.pos[i], 3 * i);
    this.rest = Float64Array.from(b.rest);
    this.act = new Float64Array(12);
    this.load = new Float64Array(b.feet.length);
    this.weight = this.o.gravity * b.mass.reduce((s, m) => s + m, 0);
    this.frame();
    this.placeFood();
  }
  stimuli() {
    const { s, o, food, head, fwd, left, load, body, shape } = this;
    s.fill(0);
    const d = [food[0] - head[0], food[1] - head[1], food[2] - head[2]];
    const r = Math.hypot(...d) + 1e-9;
    const ahead = Math.cos(shape.eyes);
    const aside = Math.sin(shape.eyes);
    for (let side = 0; side < 2; side++) {
      const g = side ? -1 : 1;
      if (o.cue === LIGHT) {
        const cos = (ahead * (d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2]) + g * aside * (d[0] * left[0] + d[1] * left[1] + d[2] * left[2])) / r;
        s[2 * LIGHT + side] = cos > 0 ? cos * fieldStrength(LIGHT, r) : 0;
      } else if (o.cue === SOUND || o.cue === HEAT) {
        const e = Math.hypot(d[0] - 0.5 * (fwd[0] + g * left[0]), d[1] - 0.5 * (fwd[1] + g * left[1]), d[2]);
        s[2 * o.cue + side] = (o.cue === SOUND ? (Math.sin(6.28 * this.t) > 0 ? 1.5 : 0) : 1) * fieldStrength(o.cue, e);
      }
      let sum = 0;
      let down = 0;
      let feet = 0;
      for (let l = 0; l < body.feet.length; l++) {
        if (body.feet[l].ml !== g) continue;
        sum += load[l];
        down += load[l] > 0 ? 1 : 0;
        feet++;
      }
      s[2 * PRESSURE + side] = sum / (this.weight / 2 + 1e-9);
      s[2 * TOUCH + side] = feet ? (o.friction * down) / feet : 0;
      s[2 * GRAVITY + side] = -fwd[2] - g * left[2];
    }
    if (o.cut) s.fill(0);
    return s;
  }
  step() {
    const { o, brain, body, shape } = this;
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
    for (const ft of body.feet) {
      for (let k = 0; k < 2; k++) {
        const m = ft.motor + k;
        this.act[m] += (brain.y[idx.motor + m] - this.act[m]) * Math.min(1, dt / 0.06);
        tone += Math.abs(this.act[m]) * body.strength;
      }
      const x = ft.hip[0] + shape.swing * body.strength * this.act[ft.motor];
      const y = ft.hip[1];
      const z = body.z0 - body.hh - ft.leg + shape.lift * body.strength * this.act[ft.motor + 1];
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
}

export function shapedLife(ph, rng, opts = {}) {
  const w = new ShapedWorld(ph, rng, opts);
  const steps = Math.round(w.o.life / w.o.dt);
  const every = Math.max(1, Math.round(0.5 / w.o.dt));
  let path = 0;
  let last = w.c.slice();
  for (let t = 1; t <= steps; t++) {
    w.step();
    if (t % every === 0) {
      path += Math.hypot(w.c[0] - last[0], w.c[1] - last[1]);
      last = w.c.slice();
    }
    if (w.o.record) w.o.record(w);
    if (!Number.isFinite(w.c[0])) return { fitness: -5, eaten: 0, progress: 0, path: 0, spent: 0, broke: true };
  }
  return { fitness: w.eaten + 0.25 * w.progress - w.o.price * w.spent, eaten: w.eaten, progress: w.progress, path, spent: w.spent, broke: false };
}

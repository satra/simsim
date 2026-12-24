// A 3D body whose genes also decide which sensors it has, how many, where they
// sit, and which way they look.
//
// Each of the six senses can have up to two pairs, one sensor on each side.
// Five genes describe a pair: built or not, place along the body, distance from
// the midline, height, and the direction it faces. Sensitivity and adaptation
// stay with the sense, as before.
//
// The place matters twice. It changes what reaches the sensor, and it is where
// its cell grows, so the wiring rule sees the distance to every other cell.
//
//   light      only from the direction that the eye faces, at its own distance
//   sound      by the distance from the sensor to the source, in pulses
//   heat       the same, over a short range and with a slow receptor
//   pressure   load on the feet, weighted by how near each hip is
//   touch      contact of the feet, weighted in the same way
//   gravity    tilt of the body, wherever the sensor sits
//
// Everything that is built has a price for existing: each pair of sensors, each
// pair of legs, and the mass of the trunk, on top of the cells, synapses, and
// activity of the brain. Sensitivity costs more on top of that.

import { NS } from "./genome.js";
import { MIRROR_SIZE, developMirror } from "./mirror.js";
import { GRAVITY, HEAT, LIGHT, PRESSURE, SENSE_NOISE, SOUND, TOUCH, fieldStrength } from "./senses.js";
import { SHAPED_PLAN, SHAPED_SIZE, SHAPE, ShapedWorld, buildShaped, randomShaped, shapeOf } from "./shape.js";

export const PAIRS = 2;
export const PER_PAIR = 5;
export const CHANNELS = 2 * NS * PAIRS;
export const SENSED_SIZE = SHAPED_SIZE + NS * PAIRS * PER_PAIR;
export const UPKEEP = { sensor: 0.2, sensitivity: 0.004, legs: 0.02, trunk: 0.02 }; // energy per second

export function randomSensed(rng) {
  const g = new Float64Array(SENSED_SIZE);
  g.set(randomShaped(rng));
  for (let i = SHAPED_SIZE; i < SENSED_SIZE; i++) g[i] = 0.7 * rng.normal();
  return g;
}

const STANDARD_PLACE = { along: 1, out: 1, up: 0, facing: Math.PI / 4 };

// placed: false reads the place genes as the standard front corners.
export function sensorsOf(genes, { placed = true } = {}) {
  const list = [];
  for (let k = 0; k < NS; k++) {
    for (let p = 0; p < PAIRS; p++) {
      const o = (k * PAIRS + p) * PER_PAIR;
      const place = placed
        ? { along: Math.tanh(genes[o + 1]), out: 0.55 + 0.45 * Math.tanh(genes[o + 2]), up: Math.tanh(genes[o + 3]), facing: (Math.PI / 2) * (1 + Math.tanh(genes[o + 4])) }
        : STANDARD_PLACE;
      list.push({ sense: k, pair: p, built: genes[o] > 0, ...place });
    }
  }
  return list;
}

export function planFor(sensors) {
  const base = SHAPED_PLAN;
  const cells = [];
  for (let p = 0; p < PAIRS; p++) {
    for (let k = 0; k < NS; k++) {
      const s = sensors[k * PAIRS + p];
      // The same axes as the motor cells of the legs, with the front at 1.
      for (const side of [1, -1]) cells.push({ cls: base.cells[2 * k].cls, pos: [s.along, side * s.out, 0.5 * s.up] });
    }
  }
  const more = CHANNELS - 2 * NS;
  cells.push(...base.cells.slice(2 * NS));
  const idx = Object.fromEntries(Object.entries(base.idx).map(([n, v]) => [n, n === "senses" ? 0 : v + more]));
  return { cells, idx, n: cells.length, nMotor: base.nMotor };
}
const channel = (s, side) => 2 * (s.pair * NS + s.sense) + side; // side: 0 left, 1 right

export function developSensed(g, opts = {}) {
  const sensors = sensorsOf(g.subarray(SHAPED_SIZE), opts);
  const plan = planFor(sensors);
  const ph = developMirror(g.subarray(0, MIRROR_SIZE), plan);
  // A sensor that is not built has no cell, and nothing listens to it.
  const alive = Uint8Array.from(ph.alive);
  for (const s of sensors) if (!s.built) alive[channel(s, 0)] = alive[channel(s, 1)] = 0;
  const ptr = new Int32Array(ph.n + 1);
  const keep = [];
  for (let i = 0; i < ph.n; i++) {
    for (let k = ph.ptr[i]; k < ph.ptr[i + 1]; k++) if (alive[ph.src[k]]) keep.push(k);
    ptr[i + 1] = keep.length;
  }
  const pick = (v) => v.constructor.from(keep, (k) => v[k]);
  const gptr = new Int32Array(ph.n + 1);
  const gkeep = [];
  for (let i = 0; i < ph.n; i++) {
    for (let k = ph.gptr[i]; k < ph.gptr[i + 1]; k++) if (alive[ph.gsrc[k]]) gkeep.push(k);
    gptr[i + 1] = gkeep.length;
  }
  const shape = shapeOf(g.subarray(MIRROR_SIZE, SHAPED_SIZE));
  return {
    ...ph, alive, ptr, src: pick(ph.src), w: pick(ph.w), eta: pick(ph.eta),
    gptr, gsrc: Int32Array.from(gkeep, (k) => ph.gsrc[k]), gw: Float64Array.from(gkeep, (k) => ph.gw[k]),
    shape, sensors: sensors.filter((s) => s.built),
  };
}

// The receptor model of senses.js, for any number of sensors.
class SensorArray {
  constructor(ph, { lesion = null } = {}) {
    this.list = ph.sensors.filter((s) => !lesion?.includes(s.sense));
    this.g = ph.gains;
    this.rate = ph.gainAdapt;
    this.adaptation = new Float64Array(CHANNELS);
    this.slow = new Float64Array(CHANNELS);
    this.cost = ph.sensors.reduce((c, s) => c + UPKEEP.sensor + UPKEEP.sensitivity * Math.min(20, this.g[s.sense]), 0);
  }
  sense(s, out, dt, rng) {
    out.fill(0, 0, CHANNELS);
    for (const { sense: k, pair } of this.list) {
      for (let side = 0; side < 2; side++) {
        const i = 2 * (pair * NS + k) + side;
        let v = s[i];
        if (k === HEAT) v = this.slow[i] += (v - this.slow[i]) * Math.min(1, dt / 0.3);
        const g = this.g[k] / (1 + 4 * this.rate[k] * this.adaptation[i]);
        const r = (g * v) / (1 + g * Math.abs(v));
        this.adaptation[i] += (Math.abs(r) - this.adaptation[i]) * Math.min(1, dt / 2);
        out[i] = 2 * r + SENSE_NOISE * rng.normal();
      }
    }
    return this.cost * dt;
  }
}

const TRUNK = buildShaped(shapeOf(new Float64Array(SHAPE.length))).mass.subarray(0, 12).reduce((s, m) => s + m, 0);

export class SensedWorld extends ShapedWorld {
  constructor(ph, rng, opts = {}) {
    super(ph, rng, opts);
    this.rec = new SensorArray(ph, { lesion: opts.lesion });
    this.s = new Float64Array(CHANNELS);
    const mass = this.body.mass.subarray(0, 12).reduce((s, m) => s + m, 0);
    this.rest0 = UPKEEP.legs * ph.shape.legs.filter((l) => l.present).length + (UPKEEP.trunk * mass) / TRUNK;
  }
  // Where a sensor is now, from the pose of the trunk.
  place(s, side) {
    const { c, fwd, left, shape } = this;
    const a = s.along * shape.length;
    const b = (side ? -1 : 1) * s.out * shape.width;
    const h = 0.12 * s.up;
    const up = [fwd[1] * left[2] - fwd[2] * left[1], fwd[2] * left[0] - fwd[0] * left[2], fwd[0] * left[1] - fwd[1] * left[0]];
    return [0, 1, 2].map((k) => c[k] + a * fwd[k] + b * left[k] + h * up[k]);
  }
  stimuli() {
    const { s, o, food, fwd, left, load, body, shape } = this;
    s.fill(0);
    for (const q of this.rec.list) {
      for (let side = 0; side < 2; side++) {
        const g = side ? -1 : 1;
        const i = channel(q, side);
        if (q.sense === GRAVITY) {
          s[i] = -fwd[2] - g * left[2];
          continue;
        }
        if (q.sense === PRESSURE || q.sense === TOUCH) {
          let v = 0;
          body.feet.forEach((ft, l) => {
            const near = Math.exp(-Math.hypot(q.along * shape.length - ft.hip[0], g * q.out * shape.width - ft.hip[1]) / 0.3);
            v += near * (q.sense === PRESSURE ? load[l] / (this.weight / 2 + 1e-9) : load[l] > 0 ? o.friction : 0);
          });
          s[i] = v;
          continue;
        }
        if (q.sense !== o.cue) continue;
        const at = this.place(q, side);
        const d = [food[0] - at[0], food[1] - at[1], food[2] - at[2]];
        const r = Math.hypot(...d) + 1e-9;
        if (q.sense === LIGHT) {
          const ahead = Math.cos(q.facing);
          const aside = g * Math.sin(q.facing);
          const cos = (ahead * (d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2]) + aside * (d[0] * left[0] + d[1] * left[1] + d[2] * left[2])) / r;
          s[i] = cos > 0 ? cos * fieldStrength(LIGHT, r) : 0;
        } else s[i] = (q.sense === SOUND ? (Math.sin(6.28 * this.t) > 0 ? 1.5 : 0) : 1) * fieldStrength(q.sense, r);
      }
    }
    if (o.cut) s.fill(0);
    return s;
  }
  step() {
    super.step();
    this.spent += this.rest0 * this.o.dt;
  }
}

export function sensedLife(ph, rng, opts = {}) {
  const w = new SensedWorld(ph, rng, opts);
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
    if (!Number.isFinite(w.c[0])) return { fitness: -5, eaten: 0, progress: 0, path: 0, spent: 0, broke: true };
  }
  return { fitness: w.eaten + 0.25 * w.progress - w.o.price * w.spent, eaten: w.eaten, progress: w.progress, path, spent: w.spent, broke: false };
}

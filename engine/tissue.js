// Control without neurons.
//
// The body is a small sheet of cells, two across and four from front to back.
// Every cell carries out the same reactions, written in the genome, among three
// substances. Substances leak into neighboring cells, and that is the only way
// for a signal to cross the body.
//
//   dc_ik/dt = [ -c_ik + tanh( sum_m K_km c_im + sum_s S_ks r_is + H_k hunger + b_k
//                              + V_k v_i ) ] / tau_k + D_k (neighbors - c_ik) / size^2
//
// The front pair of cells carries the receptors, left and right. One pair moves
// the body: the same front pair, so that receptors act on effectors next to
// them, or a pair farther back, so that the signal has to travel. Travel time
// grows with the square of body size, as diffusion does. The midline is a wider
// gap than the one between neighbors on a side, so less leaks across it.
// Two cells of the same type can differ only through what reaches them and
// through their place, V, which is a fixed gradient from front to back.
//
// Reactions can feed back on themselves, so a sheet can hold a state or beat a
// rhythm. Nothing here changes with experience, apart from the state itself.
//
// Substances cost energy to make. Neurons, when the genome builds them, add
// their output to the same two effectors and pay the usual price of a brain.
// One gene builds them when it is above zero, and also sets how strongly they
// act, so a first neuron can be weak.

import { Brain } from "./brain.js";
import { FLAT_PLAN, sensesFromItems } from "./flat.js";
import { NS } from "./genome.js";
import { MIRROR_SIZE, developMirror, randomMirror } from "./mirror.js";
import { LIGHT, PRESSURE, Receptors } from "./senses.js";

export const SUBSTANCES = 3;
export const ROWS = 4;
const ACROSS = 0.25; // leak across the midline, relative to the leak along a side
const M = SUBSTANCES;
const SIZES = { K: M * M, S: M * (NS + 1), H: M, b: M, V: M, tau: M, D: M, out: M, gain: NS };
export const TISSUE = {};
let off = 0;
for (const [k, n] of Object.entries(SIZES)) {
  TISSUE[k] = { start: off, size: n };
  off += n;
}
export const TISSUE_SIZE = off;
// Layout of the whole genome: sheet, the gene that builds neurons, then a brain.
export const NERVE_GENE = TISSUE_SIZE;
export const BODY_SIZE = TISSUE_SIZE + 1 + MIRROR_SIZE;
export const COST_SUBSTANCE = 0.002; // per unit made, per second: the price of firing in a neuron

export function randomBody(rng, { nerves = -0.5 } = {}) {
  const g = new Float64Array(BODY_SIZE);
  for (let i = 0; i < TISSUE_SIZE; i++) g[i] = 0.8 * rng.normal();
  // Everyone starts without neurons, and one gene has to change to build them.
  g[NERVE_GENE] = nerves;
  g.set(randomMirror(rng), TISSUE_SIZE + 1);
  return g;
}

const clip = (v, m) => Math.max(-m, Math.min(m, v));

export function developBody(g, { nerves = null } = {}) {
  const at = (k, i = 0) => g[TISSUE[k].start + i];
  const all = (k, f) => Float64Array.from({ length: TISSUE[k].size }, (_, i) => f(at(k, i)));
  const has = nerves ?? g[NERVE_GENE] > 0;
  const force = has ? Math.tanh(Math.max(nerves ? 0.5 : 0, g[NERVE_GENE])) : 0;
  return {
    K: all("K", (v) => 2 * v), S: all("S", (v) => 2 * v), H: all("H", (v) => v), b: all("b", (v) => v), V: all("V", (v) => v), out: all("out", (v) => 2 * v),
    tau: all("tau", (v) => 0.25 * Math.exp(clip(v, 1))), // 0.09 to 0.7 s
    D: all("D", (v) => 3 * Math.exp(clip(v, 1))), // exchange with a neighbor per second, in a body of size 1
    gains: all("gain", (v) => Math.exp(clip(v, 4))), gainAdapt: new Float64Array(NS).fill(0.27),
    force,
    nerves: has ? developMirror(g.subarray(TISSUE_SIZE + 1), FLAT_PLAN) : null,
  };
}

export class Sheet {
  constructor(ph, size = 1) {
    this.ph = ph;
    this.size = size;
    this.c = new Float64Array(2 * ROWS * M);
    this.d = new Float64Array(2 * ROWS * M);
  }
  // r: receptor signals, left then right for each sense, then taste.
  step(dt, r, taste, hunger) {
    const { ph, c, d, size } = this;
    let made = 0;
    for (let row = 0; row < ROWS; row++) {
      const place = 1 - (2 * row) / (ROWS - 1);
      for (let side = 0; side < 2; side++) {
        const i = (2 * row + side) * M;
        for (let k = 0; k < M; k++) {
          let u = ph.b[k] + ph.V[k] * place + ph.H[k] * hunger;
          for (let m = 0; m < M; m++) u += ph.K[k * M + m] * c[i + m];
          if (row === 0) {
            for (let s = 0; s < NS; s++) u += ph.S[k * (NS + 1) + s] * r[2 * s + side];
            u += ph.S[k * (NS + 1) + NS] * taste;
          }
          const make = Math.tanh(u);
          made += Math.abs(make);
          let flow = 0;
          let links = ACROSS;
          flow += ACROSS * c[(2 * row + 1 - side) * M + k];
          if (row > 0) (flow += c[i - 2 * M + k]), links++;
          if (row < ROWS - 1) (flow += c[i + 2 * M + k]), links++;
          // Implicit in the cell itself, so any exchange rate is stable.
          const a = dt / ph.tau[k];
          const b = (dt * ph.D[k]) / size ** 2;
          d[i + k] = (c[i + k] + a * make + b * flow) / (1 + a + b * links);
        }
      }
    }
    c.set(d);
    return COST_SUBSTANCE * made * dt;
  }
  // Drive on the left and right effectors, which sit in the given row.
  output(row) {
    const { ph, c } = this;
    return [0, 1].map((side) => {
      let u = 0;
      for (let k = 0; k < M; k++) u += ph.out[k] * c[(2 * row + side) * M + k];
      return u;
    });
  }
}

export const DEFAULT_LIFE = {
  size: 1, // body size. Speed and reach stay the same, and only signal travel changes
  reach: ROWS - 1, // rows between receptors and effectors, 0 to 3
  arena: 20,
  dt: 0.05,
  life: 40,
  nItems: 10,
  cue: LIGHT,
  brainPrice: 1,
  costMove: 0.01,
  lesion: null,
  mute: null, // "tissue" or "nerves": silence one of the two at the effectors
  record: null,
};
const EAR = Math.PI / 4;

// Foraging in the flat world of flat.js, with either kind of control.
export function bodyLife(ph, rng, opts = {}) {
  const o = { ...DEFAULT_LIFE, ...opts };
  const sheet = new Sheet(ph, o.size);
  const rec = new Receptors(ph, { lesion: o.lesion });
  const nerves = ph.nerves;
  const brain = nerves ? new Brain(nerves, { plastic: false }) : null;
  const L = o.arena;
  let x = L / 2;
  let y = L / 2;
  let th = rng.uniform(0, 2 * Math.PI);
  const items = new Float64Array(3 * o.nItems);
  const place = (i) => {
    do {
      items[3 * i] = rng.uniform(0.8, L - 0.8);
      items[3 * i + 1] = rng.uniform(0.8, L - 0.8);
    } while ((items[3 * i] - x) ** 2 + (items[3 * i + 1] - y) ** 2 < 9);
  };
  for (let i = 0; i < o.nItems; i++) place(i);
  const s = new Float64Array(2 * NS);
  const r = new Float64Array(2 * NS);
  const wall = (px, py) => Math.exp(-Math.max(0, Math.min(px, py, L - px, L - py)) / 0.4);
  let taste = 0;
  let hunger = 1;
  let gained = 0;
  let spent = 0;
  let neural = 0;
  for (let t = Math.round(o.life / o.dt), time = 0; t > 0; t--, time += o.dt) {
    s.fill(0);
    sensesFromItems(items, o.nItems, null, [o.cue], x, y, th, time, s, 1);
    if (x < 1 || x > L - 1 || y < 1 || y > L - 1) {
      s[2 * PRESSURE] += wall(x + 0.5 * Math.cos(th + EAR), y + 0.5 * Math.sin(th + EAR));
      s[2 * PRESSURE + 1] += wall(x + 0.5 * Math.cos(th - EAR), y + 0.5 * Math.sin(th - EAR));
    }
    spent += rec.sense(s, r, o.dt, rng);
    spent += sheet.step(o.dt, r, taste, hunger);
    let [l, q] = o.mute === "tissue" ? [0, 0] : sheet.output(o.reach);
    if (brain) {
      const { idx } = nerves.plan;
      brain.input.set(r);
      brain.input[idx.taste] = 3 * taste;
      brain.input[idx.hunger] = hunger;
      const c = o.brainPrice * brain.step(o.dt);
      spent += c;
      neural += c;
      if (o.mute !== "nerves") {
        l += ph.force * brain.x[idx.motor];
        q += ph.force * brain.x[idx.motor + 1];
      }
    }
    const ml = Math.tanh(l);
    const mr = Math.tanh(q);
    const v = 1.5 * (ml + mr);
    th += 2.5 * (mr - ml) * o.dt;
    x = Math.min(L - 0.3, Math.max(0.3, x + v * Math.cos(th) * o.dt));
    y = Math.min(L - 0.3, Math.max(0.3, y + v * Math.sin(th) * o.dt));
    spent += o.costMove * (ml * ml + mr * mr) * o.dt;
    taste *= 1 - o.dt / 0.5;
    hunger += (1 - hunger) * (o.dt / 10);
    for (let i = 0; i < o.nItems; i++) {
      if ((items[3 * i] - x) ** 2 + (items[3 * i + 1] - y) ** 2 < 0.49) {
        gained++;
        taste = 1;
        hunger = Math.max(-1, hunger - 0.7);
        place(i);
      }
    }
    if (o.record) o.record({ x, y, th, sheet, brain, items });
  }
  return { fitness: gained - spent, gained, spent, neural };
}

// The memory tasks of memory.js for a body without neurons. Each trial shows
// light on one side and sound on the other, and a turn picks a side. With
// `delay`, the turn is scored only after the cue has been gone for that long.
export function sheetMemory(ph, rng, opts = {}) {
  const o = { dt: 0.05, trials: 16, reach: 0, size: 1, delay: 0, learn: false, scramble: false, erase: false, costWeight: 0.02, ...opts };
  const sheet = new Sheet(ph, o.size);
  const rec = new Receptors(ph);
  const s = new Float64Array(2 * NS);
  const r = new Float64Array(2 * NS);
  let spent = 0;
  let good = o.learn ? rng.int(2) : 0; // 0: light is food, 1: sound is food
  const swapAt = o.learn ? (o.trials >> 2) + rng.int(o.trials >> 1) : -1;
  const run = (seconds, taste = 0) => {
    let turn = 0;
    for (let t = Math.round(seconds / o.dt); t > 0; t--) {
      spent += rec.sense(s, r, o.dt, rng) + sheet.step(o.dt, r, taste, 0.5);
      const [l, q] = sheet.output(o.reach).map(Math.tanh);
      spent += 0.01 * (l * l + q * q) * o.dt;
      turn += (l - q) * o.dt;
    }
    return turn;
  };
  let score = 0;
  for (let k = 0; k < o.trials; k++) {
    if (k === swapAt) good = 1 - good;
    const left = rng.int(2);
    s.fill(0);
    s[left ? 2 : 0] = 1;
    s[left ? 1 : 3] = 1;
    let turn = run(1);
    if (o.delay) {
      s.fill(0);
      run(o.delay / 2);
      if (o.erase) sheet.c.fill(0);
      run(o.delay / 2);
      turn = run(1);
    }
    turn += 0.02 * rng.normal();
    let taste = 0;
    if (Math.abs(turn) > 0.05) {
      const hit = (turn > 0 ? 1 - left : left) === good ? 1 : -1;
      score += hit / o.trials;
      taste = o.scramble ? (rng.uniform() < 0.5 ? 1 : -1) : hit;
    }
    run(0.5, taste);
    s.fill(0);
    run(0.5);
  }
  return { score, fitness: score - o.costWeight * spent };
}

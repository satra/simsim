// Development: genome vector -> nervous system.
//
// 1. Identity.  Each cell reads morphogens at its position and the signal of
//    its class; a small gene regulatory network settles to an expression
//    pattern e_i.
// 2. Survival.  Interneurons with a negative survival readout are removed.
// 3. Wiring.    Attraction from j to i is e_i' O e_j, reduced with distance.
// 4. Pruning.   Connections weaker than a threshold are removed.
// 5. Function.  Time constant, resting drive, adaptation, and plasticity are
//    read out from the same expression pattern.
//
// The wiring rule follows the genetic connectome model of Barabasi and
// colleagues (W = X' O X); the regulatory step makes X itself a product of the
// genome instead of a free table.

import { G, P, NC, NS, NMORPH, LAYOUT, CLASSES, GENOME_SIZE } from "./genome.js";

const CLASS_ID = Object.fromEntries(CLASSES.map((c, i) => [c, i]));
export const N_INTER = 16;

// Cells of a body plan. Both worlds share the sensory layout so that a brain
// evolved in one can be placed in the other.
export function cellPlan(motors) {
  const cells = [];
  for (let k = 0; k < NS; k++) {
    for (const ml of [1, -1]) cells.push({ cls: CLASS_ID[CLASSES[k]], pos: [-1, ml, 0] });
  }
  cells.push({ cls: CLASS_ID.taste, pos: [-1, 0, 0.5] });
  cells.push({ cls: CLASS_ID.hunger, pos: [-1, 0, -0.5] });
  const cols = N_INTER / 4;
  for (let c = 0; c < cols; c++) {
    const ap = -0.6 + (1.2 * c) / (cols - 1);
    for (const ml of [0.8, 0.3, -0.3, -0.8]) {
      cells.push({ cls: CLASS_ID.inter, pos: [ap, ml, c % 2 ? 0.4 : -0.4] });
    }
  }
  cells.push({ cls: CLASS_ID.modulator, pos: [0, 0, 1] });
  for (const pos of motors) cells.push({ cls: CLASS_ID.motor, pos });
  const idx = {
    senses: 0,
    taste: 2 * NS,
    hunger: 2 * NS + 1,
    inter: 2 * NS + 2,
    modulator: 2 * NS + 2 + N_INTER,
    motor: 2 * NS + 3 + N_INTER,
  };
  return { cells, idx, n: cells.length, nMotor: motors.length };
}

export const FLAT_MOTORS = [
  [1, 1, 0],
  [1, -1, 0],
];

// Exponential gene readouts are bounded, so long drift cannot overflow them.
const grow = (v) => Math.exp(Math.max(-4, Math.min(4, v)));
const sigmoid = (v) => 1 / (1 + Math.exp(-v));

function readout(g, block, e, eo) {
  const s = LAYOUT[block].start;
  let v = g[s + G];
  for (let a = 0; a < G; a++) v += g[s + a] * e[eo + a];
  return v;
}

export function senseGains(g) {
  const s = LAYOUT.gain.start;
  return Float64Array.from({ length: NS }, (_, k) => Math.exp(Math.max(-5, Math.min(4, g[s + k]))));
}

export function morphology(g) {
  const s = LAYOUT.morph.start;
  return Float64Array.from({ length: NMORPH }, (_, k) => Math.exp(0.4 * Math.tanh(g[s + k])));
}

// Returns a phenotype: everything the brain needs, with synapses in compressed
// rows (row = receiving neuron).
export function develop(g, plan, opts = {}) {
  if (g.length !== GENOME_SIZE) return developDirect(g, plan, opts);
  const n = plan.n;
  const e = new Float64Array(n * G);
  const next = new Float64Array(G);
  const R = LAYOUT.R.start;
  const M = LAYOUT.M.start;
  const C = LAYOUT.C.start;
  for (let i = 0; i < n; i++) {
    const { cls, pos } = plan.cells[i];
    const drive = new Float64Array(G);
    for (let a = 0; a < G; a++) {
      drive[a] =
        g[M + a * P] + g[M + a * P + 1] * pos[0] + g[M + a * P + 2] * pos[1] +
        g[M + a * P + 3] * pos[2] + g[C + a * NC + cls];
    }
    for (let t = 0; t < 12; t++) {
      for (let a = 0; a < G; a++) {
        let u = drive[a];
        for (let b = 0; b < G; b++) u += g[R + a * G + b] * e[i * G + b];
        next[a] = e[i * G + a] + 0.4 * (Math.tanh(u) - e[i * G + a]);
      }
      e.set(next, i * G);
    }
  }

  const tau = new Float64Array(n);
  const bias = new Float64Array(n);
  const adapt = new Float64Array(n);
  const alive = new Uint8Array(n).fill(1);
  for (let i = 0; i < n; i++) {
    tau[i] = 0.05 * Math.exp(2.3 * sigmoid(readout(g, "tau", e, i * G)) * 1.3);
    bias[i] = readout(g, "bias", e, i * G);
    adapt[i] = 3 * Math.max(0, Math.tanh(readout(g, "adapt", e, i * G)));
    if (i >= plan.idx.inter && i < plan.idx.modulator) {
      alive[i] = readout(g, "alive", e, i * G) + 0.8 > 0 ? 1 : 0;
    }
  }

  const w = LAYOUT.wire.start;
  const reach = 1.2 * grow(g[w]);
  const thr = 0.25 * grow(g[w + 1]);
  const scale = (opts.scale ?? 0.6) * grow(g[w + 2]);
  const gapStrength = 0.5 * Math.max(0, Math.tanh(g[w + 3]));
  const O = LAYOUT.O.start;
  const H = LAYOUT.H.start;
  const J = LAYOUT.J.start;
  const ptr = new Int32Array(n + 1);
  const src = [];
  const wt = [];
  const eta = [];
  const gptr = new Int32Array(n + 1);
  const gsrc = [];
  const gwt = [];
  let born = 0;
  const firstEffector = plan.idx.inter;
  for (let i = 0; i < n; i++) {
    if (alive[i] && i >= firstEffector) {
      const Oe = new Float64Array(G);
      const He = new Float64Array(G);
      for (let b = 0; b < G; b++) {
        for (let a = 0; a < G; a++) {
          Oe[b] += e[i * G + a] * g[O + a * G + b];
          He[b] += e[i * G + a] * g[H + a * G + b];
        }
      }
      const pi = plan.cells[i].pos;
      for (let j = 0; j < n; j++) {
        if (!alive[j]) continue;
        const pj = plan.cells[j].pos;
        const d2 = (pi[0] - pj[0]) ** 2 + (pi[1] - pj[1]) ** 2 + (pi[2] - pj[2]) ** 2;
        const near = Math.exp(-Math.sqrt(d2) / reach);
        let r = 0;
        let h = 0;
        for (let b = 0; b < G; b++) {
          r += Oe[b] * e[j * G + b];
          h += He[b] * e[j * G + b];
        }
        r *= near;
        born++;
        const mag = Math.abs(r) - thr;
        if (mag > 0) {
          src.push(j);
          wt.push(Math.sign(r) * mag * scale);
          eta.push(Math.max(0, Math.tanh(h)));
        }
        if (gapStrength > 0 && j !== i && d2 < 1) {
          let s = 0;
          for (let b = 0; b < G; b++) s += g[J + b] * e[i * G + b] * e[j * G + b];
          if (s > 0.3) {
            gsrc.push(j);
            gwt.push(gapStrength * Math.tanh(s));
          }
        }
      }
    }
    ptr[i + 1] = src.length;
    gptr[i + 1] = gsrc.length;
  }
  const p = LAYOUT.plast.start;
  return {
    n, plan, e, tau, bias, adapt, alive,
    ptr, src: Int32Array.from(src), w: Float64Array.from(wt), eta: Float64Array.from(eta),
    gptr, gsrc: Int32Array.from(gsrc), gw: Float64Array.from(gwt),
    born,
    rule: {
      corr: g[p], pre: g[p + 1], post: g[p + 2], // three-factor rule terms
      rate: 4 * grow(g[p + 3]),
      decay: 0.02 * grow(g[p + 4]), // pull back to the inherited weight
      floor: sigmoid(g[p + 5]), // plasticity left after the critical period
      tauCrit: 20 * grow(g[p + 6]),
    },
    gains: senseGains(g),
    gainAdapt: Float64Array.from({ length: NS }, (_, k) => sigmoid(g[LAYOUT.gainAdapt.start + k] - 1)),
  };
}

// Control: every connection is its own gene (no development).
export function directSize(plan) {
  const n = plan.n;
  const targets = n - plan.idx.inter;
  return targets * n * 2 + 3 * n + 7 + 2 * NS;
}

export function randomDirect(plan, rng) {
  const n = plan.n;
  const targets = n - plan.idx.inter;
  const g = new Float64Array(directSize(plan));
  for (let i = 0; i < g.length; i++) g[i] = 0.5 * rng.normal();
  // Weights start at the same scale as developed weights (see tests).
  for (let i = 0; i < targets * n; i++) g[i] = 0.9 * rng.normal();
  return g;
}

function developDirect(g, plan) {
  const n = plan.n;
  const first = plan.idx.inter;
  const targets = n - first;
  const ptr = new Int32Array(n + 1);
  const src = [];
  const wt = [];
  const eta = [];
  for (let i = 0; i < n; i++) {
    if (i >= first) {
      for (let j = 0; j < n; j++) {
        const k = (i - first) * n + j;
        const mag = Math.abs(g[k]) - 0.5;
        if (mag > 0) {
          src.push(j);
          wt.push(Math.sign(g[k]) * mag * 1.2);
          eta.push(Math.max(0, Math.tanh(g[targets * n + k])));
        }
      }
    }
    ptr[i + 1] = src.length;
  }
  let o = 2 * targets * n;
  const tau = new Float64Array(n);
  const bias = new Float64Array(n);
  const adapt = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    tau[i] = 0.05 * Math.exp(2.3 * 1.3 * sigmoid(g[o + i]));
    bias[i] = g[o + n + i];
    adapt[i] = 3 * Math.max(0, Math.tanh(g[o + 2 * n + i]));
  }
  o += 3 * n;
  return {
    n, plan, e: new Float64Array(n * G), tau, bias, adapt, alive: new Uint8Array(n).fill(1),
    ptr, src: Int32Array.from(src), w: Float64Array.from(wt), eta: Float64Array.from(eta),
    gptr: new Int32Array(n + 1), gsrc: new Int32Array(0), gw: new Float64Array(0),
    born: targets * n,
    rule: {
      corr: g[o], pre: g[o + 1], post: g[o + 2],
      rate: 4 * grow(g[o + 3]), decay: 0.02 * grow(g[o + 4]),
      floor: sigmoid(g[o + 5]), tauCrit: 20 * grow(g[o + 6]),
    },
    gains: Float64Array.from({ length: NS }, (_, k) => Math.exp(Math.max(-5, Math.min(4, g[o + 7 + k])))),
    gainAdapt: Float64Array.from({ length: NS }, (_, k) => sigmoid(g[o + 7 + NS + k] - 1)),
  };
}

// Control: keep every cell and the multiset of weights, plasticity, and degree
// of each receiving cell, but draw the senders at random.
export function rewire(ph, rng) {
  const src = new Int32Array(ph.src.length);
  const living = [];
  for (let j = 0; j < ph.n; j++) if (ph.alive[j]) living.push(j);
  for (let i = 0; i < ph.n; i++) {
    const pick = rng.shuffle(living.slice());
    for (let k = ph.ptr[i], q = 0; k < ph.ptr[i + 1]; k++, q++) src[k] = pick[q];
  }
  return { ...ph, src };
}

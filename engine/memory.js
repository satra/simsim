// Memory world: the choice world with silent periods, erasable stores, and a
// third place to keep a memory.
//
// A brain can hold what happened to it in four places.
//
//   activity  x and y, the ongoing state of the network, and the trace q
//   fatigue   a, z, and receptor adaptation: short-lived traces of use
//   cells     h, a lasting change in the excitability of a cell
//   synapses  W, a lasting change in connection strength
//
// h is new here. It follows the same gate m as synaptic learning, and adds to
// the drive of its own cell:
//
//   dh_i/dt = c(age) kappa_i m (A q_i + B) - d h_i
//
// Each store can be erased alone, so a control can ask where a memory was.

import { Brain } from "./brain.js";
import { FLAT_PLAN } from "./flat.js";
import { G, NS } from "./genome.js";
import { MIRROR_SIZE, developMirror, randomMirror } from "./mirror.js";
import { LIGHT, Receptors, SOUND } from "./senses.js";

const EXTRA = G + 1 + 4; // readout of kappa, then own-activity term, constant, rate, and decay
export const MEMORY_SIZE = MIRROR_SIZE + EXTRA;
export const STORES = ["activity", "fatigue", "cells", "synapses"];

export function randomMemory(rng) {
  const g = new Float64Array(MEMORY_SIZE);
  g.set(randomMirror(rng));
  for (let i = MIRROR_SIZE; i < MEMORY_SIZE; i++) g[i] = 0.5 * rng.normal();
  return g;
}

const grow = (v) => Math.exp(Math.max(-4, Math.min(4, v)));

export function developMemory(g, plan = FLAT_PLAN) {
  const ph = developMirror(g.subarray(0, MIRROR_SIZE), plan);
  const k = MIRROR_SIZE;
  const kappa = new Float64Array(ph.n);
  for (let i = plan.idx.inter; i < ph.n; i++) {
    let v = g[k + G];
    for (let b = 0; b < G; b++) v += g[k + b] * ph.e[i * G + b];
    kappa[i] = ph.alive[i] ? Math.max(0, Math.tanh(v)) : 0;
  }
  const r = k + G + 1;
  return { ...ph, kappa, cellRule: { own: g[r], constant: g[r + 1], rate: 2 * grow(g[r + 2]), decay: 0.02 * grow(g[r + 3]) } };
}

export class MemoryBrain extends Brain {
  constructor(ph, opts = {}) {
    super(ph, opts);
    this.h = new Float64Array(this.n);
    this.store = !!opts.cells && ph.kappa?.some((v) => v > 0);
  }
  step(dt) {
    if (!this.store) return super.step(dt);
    const { ph, h, input, q } = this;
    for (let i = ph.plan.idx.inter; i < this.n; i++) input[i] += h[i];
    const cost = super.step(dt);
    for (let i = ph.plan.idx.inter; i < this.n; i++) input[i] -= h[i];
    const m = this.y[this.mod];
    const gate = m > 0.1 ? m - 0.1 : m < -0.1 ? m + 0.1 : 0;
    const r = ph.cellRule;
    const c = (ph.rule.floor + (1 - ph.rule.floor) * Math.exp(-this.age / ph.rule.tauCrit)) * r.rate * gate * dt;
    const d = Math.min(1, r.decay * dt);
    for (let i = ph.plan.idx.inter; i < this.n; i++) {
      if (ph.kappa[i]) h[i] = Math.max(-3, Math.min(3, h[i] * (1 - d) + c * ph.kappa[i] * (r.own * q[i] + r.constant)));
    }
    return cost;
  }
  erase(store, rec) {
    if (store === "activity") for (const v of [this.x, this.y, this.q]) v.fill(0);
    else if (store === "fatigue") for (const v of [this.a, this.z, rec.adaptation, rec.slow]) v.fill(0);
    else if (store === "cells") this.h.fill(0);
    else if (store === "synapses") this.resetWeights();
    else throw new Error(`unknown store ${store}`);
  }
}

export const DEFAULT_MEMORY = {
  dt: 0.05,
  trials: 32,
  pairs: [[LIGHT, SOUND]],
  meaning: "drawn", // "drawn": which cue is food is drawn at birth. 0 or 1: that cue is food at birth.
  swapEvery: 0, // swap the meanings every n trials, or draw them anew before every trial if n is 1
  reversal: true, // meanings swap once, at a trial drawn from the middle half of life
  cueTime: 1.0,
  delay: 0, // seconds between the end of the cue and the moment that a turn counts
  tasteTime: 0.5,
  gapTime: 0.5,
  pauses: 0, // trials, drawn at random, that follow a long silent period
  silence: 8, // length of a silent period in seconds
  silenceAt: null, // test: put one silent period before this trial instead
  strength: 1,
  minTurn: 0.05,
  costWeight: 0.02,
  brain: {},
  tasteScramble: false,
  erase: null, // stores to erase before every trial
  record: null,
};

export function memoryLife(ph, rng, opts = {}) {
  const o = { ...DEFAULT_MEMORY, ...opts };
  const brain = new MemoryBrain(ph, o.brain);
  const rec = new Receptors(ph);
  const { idx } = ph.plan;
  const swapAt = o.reversal ? (o.trials >> 2) + rng.int(Math.max(1, o.trials >> 1)) : -1;
  const pauses = new Set(o.silenceAt === null ? [] : [o.silenceAt]);
  if (o.silenceAt === null) while (pauses.size < o.pauses) pauses.add(1 + rng.int(o.trials - 1));
  const good = o.pairs.map(() => (o.meaning === "drawn" ? rng.int(2) : o.meaning));
  const s = new Float64Array(2 * NS);
  const outcomes = new Int8Array(o.trials);
  const steps = (t) => Math.round(t / o.dt);
  let spent = 0;
  let motor = 0;
  const tick = (taste) => {
    spent += rec.sense(s, brain.input, o.dt, rng);
    brain.input[idx.taste] = 3 * taste;
    brain.input[idx.hunger] = 0.5;
    spent += brain.step(o.dt);
    const l = brain.y[idx.motor];
    const r = brain.y[idx.motor + 1];
    motor += (l * l + r * r) * o.dt;
    if (o.record) o.record({ brain, rec, s, taste });
    return l - r;
  };
  for (let k = 0; k < o.trials; k++) {
    if (o.swapEvery === 1) for (let p = 0; p < good.length; p++) good[p] = rng.int(2);
    else if (k === swapAt || (o.swapEvery && k && k % o.swapEvery === 0)) for (let p = 0; p < good.length; p++) good[p] = 1 - good[p];
    s.fill(0);
    if (pauses.has(k)) for (let t = steps(o.silence); t > 0; t--) tick(0);
    if (o.erase) for (const e of o.erase) brain.erase(e, rec);
    const p = o.pairs.length > 1 ? rng.int(o.pairs.length) : 0;
    const cues = o.pairs[p];
    const leftCue = rng.int(2);
    s[2 * cues[leftCue]] = o.strength;
    s[2 * cues[1 - leftCue] + 1] = o.strength;
    let turn = 0;
    // The turn counts during the cue, or during the second after the delay.
    for (let t = steps(o.cueTime); t > 0; t--) turn += tick(0) * o.dt;
    if (o.delay > 0) {
      s.fill(0);
      for (let t = steps(o.delay); t > 0; t--) tick(0);
      turn = 0;
      for (let t = steps(o.cueTime); t > 0; t--) turn += tick(0) * o.dt;
    }
    turn += 0.02 * rng.normal();
    let taste = 0;
    if (Math.abs(turn) > o.minTurn) {
      const chosen = turn > 0 ? 1 - leftCue : leftCue;
      outcomes[k] = chosen === good[p] ? 1 : -1;
      taste = o.tasteScramble ? (rng.uniform() < 0.5 ? 1 : -1) : outcomes[k];
    }
    for (let t = steps(o.tasteTime); t > 0; t--) tick(taste);
    s.fill(0);
    for (let t = steps(o.gapTime); t > 0; t--) tick(0);
  }
  let score = 0;
  for (const v of outcomes) score += v;
  score /= o.trials;
  return { fitness: score - o.costWeight * (spent + 0.01 * motor), score, outcomes, spent, brain, rec };
}

// Two lives that differ only in which cue is food, followed by silence. If the
// two networks end in different states, the difference is a memory that needs
// no input. `apart` is the largest difference in output between them, and
// `speed` is how fast the first one still moves.
export function afterSilence(ph, makeRng, opts, silence = 60) {
  const o = { ...DEFAULT_MEMORY, ...opts, reversal: false };
  const quiet = new Float64Array(2 * NS);
  const end = [0, 1].map((flip) => {
    const rng = makeRng();
    const life = memoryLife(ph, rng, { ...o, meaning: flip });
    const { brain, rec } = life;
    rec.noise = 0;
    let last = null;
    for (let t = Math.round(silence / o.dt); t > 0; t--) {
      rec.sense(quiet, brain.input, o.dt, rng);
      brain.input[ph.plan.idx.taste] = 0;
      if (t === 1) last = Float64Array.from(brain.y);
      brain.step(o.dt);
    }
    return { y: Float64Array.from(brain.y), speed: Math.max(...brain.y.map((v, i) => Math.abs(v - last[i]))) / o.dt };
  });
  return { apart: Math.max(...end[0].y.map((v, i) => Math.abs(v - end[1].y[i]))), speed: end[0].speed };
}

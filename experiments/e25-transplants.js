import { readFileSync } from "node:fs";
import { RNG } from "../engine/rng.js";
import { LIGHT, SOUND, Receptors } from "../engine/senses.js";
import { NS } from "../engine/genome.js";
import { MemoryBrain, STORES, developMemory } from "../engine/memory.js";
import { ARMS } from "./memory-common.js";
import { range, round } from "./common.js";

const DT = 0.05;
const ticks = (s) => Math.round(s / DT);

// A brain that is led through trials by hand, so that parts of its state can be
// exchanged with those of another brain at any moment.
class Subject {
  constructor(ph, brain, rng) {
    this.brain = new MemoryBrain(ph, brain);
    this.rec = new Receptors(ph);
    this.rng = rng;
    this.idx = ph.plan.idx;
    this.s = new Float64Array(2 * NS);
  }
  run(seconds, taste = 0) {
    let turn = 0;
    for (let t = ticks(seconds); t > 0; t--) {
      this.rec.sense(this.s, this.brain.input, DT, this.rng);
      this.brain.input[this.idx.taste] = 3 * taste;
      this.brain.input[this.idx.hunger] = 0.5;
      this.brain.step(DT);
      turn += (this.brain.y[this.idx.motor] - this.brain.y[this.idx.motor + 1]) * DT;
    }
    return turn + 0.02 * this.rng.normal();
  }
  show(left) {
    // left: which cue is on the left, 0 for light and 1 for sound
    this.s.fill(0);
    if (left === null) return;
    this.s[2 * (left ? SOUND : LIGHT)] = 1;
    this.s[2 * (left ? LIGHT : SOUND) + 1] = 1;
  }
  choose(left) {
    this.show(left);
    const turn = this.run(1);
    return Math.abs(turn) < 0.05 ? null : turn > 0 ? 1 - left : left; // the cue it turned to
  }
  parts(store) {
    const { x, y, q, a, z, h, w } = this.brain;
    return { activity: [x, y, q], fatigue: [a, z, this.rec.adaptation, this.rec.slow], cells: [h], synapses: [w] }[store];
  }
  receive(donor, stores) {
    for (const s of stores) this.parts(s).forEach((v, k) => v.set(donor.parts(s)[k]));
    if (stores.includes("synapses")) this.brain.changed = true;
  }
}

// Two copies of one brain live the same 12 trials, except for which cue is
// food. Then the host takes a store from the donor and faces one more trial.
// +1 is a choice that fits what the donor learned, and -1 one that fits what
// the host learned.
function meaningTrial(ph, brain, tag, stores, silence) {
  const pair = [0, 1].map((good) => {
    const rng = new RNG(tag);
    const a = new Subject(ph, brain, rng);
    for (let k = 0; k < 12; k++) {
      const c = a.choose(rng.int(2));
      a.run(0.5, c === null ? 0 : c === good ? 1 : -1);
      a.show(null);
      a.run(0.5);
    }
    a.run(silence);
    return a;
  });
  pair[0].receive(pair[1], stores);
  const c = pair[0].choose(new RNG(`${tag}/last`).int(2));
  return c === null ? 0 : c === 1 ? 1 : -1;
}

// The same for a cue that has to be held through a delay. The two copies saw
// the light on different sides, and the store changes hands halfway.
function holdTrial(ph, brain, tag, stores, delay) {
  const side = new RNG(tag).int(2);
  const pair = [side, 1 - side].map((left) => {
    const a = new Subject(ph, brain, new RNG(`${tag}/noise`));
    a.choose(left);
    a.show(null);
    a.run(delay / 2);
    return a;
  });
  pair[0].receive(pair[1], stores);
  pair[0].run(delay / 2);
  const turn = pair[0].run(1);
  if (Math.abs(turn) < 0.05) return 0;
  // Above 0 is a right turn. The donor saw the light on the other side.
  const lightOnRight = side === 1;
  return turn > 0 === lightOnRight ? -1 : 1;
}

const GROUPS = {
  "learn, all stores": { from: "E17", cond: "both", arm: "both", test: meaningTrial, wait: 0 },
  "learn, synapses": { from: "E17", cond: "synapses", arm: "synapses", test: meaningTrial, wait: 0 },
  "learn, cells": { from: "E17", cond: "cells", arm: "cells", test: meaningTrial, wait: 0 },
  "learn, neither": { from: "E17", cond: "fixed", arm: "fixed", test: meaningTrial, wait: 0 },
  "after 8 s, all stores": { from: "E17", cond: "both", arm: "both", test: meaningTrial, wait: 8 },
  "after 8 s, neither": { from: "E17", cond: "fixed", arm: "fixed", test: meaningTrial, wait: 8 },
  "hold 1 s": { from: "E18", cond: "hold1", arm: "both", test: holdTrial, wait: 1 },
  "hold 4 s": { from: "E18", cond: "hold4", arm: "both", test: holdTrial, wait: 4 },
};

const results = {};
const champion = (id, cond, seed) => {
  results[id] ||= JSON.parse(readFileSync(new URL(`../results/${id}.json`, import.meta.url), "utf8")).rows;
  return Float64Array.from(results[id].find((x) => x.cond === cond && x.seed === seed).genome);
};

export default {
  id: "E25",
  slug: "transplants",
  stage: 4,
  title: "Memory transplants",
  principles: ["L1", "C2"],
  question: "If one store is moved from a brain with a different past, does the memory move with it?",
  hypothesis:
    "In the brains of E17 that had every store, synapses carry the memory of what a cue means. Moving synapses shifts the next choice toward the donor's past by at least 0.1 more than moving activity does.",
  control:
    "The same brain, trials, and noise on both sides, with only the meaning of the cues exchanged. Moving nothing and moving every store give the two ends of the scale. Erasing a store, as in E17, can also disturb a network that needs it for other reasons, and a transplant avoids that.",
  rule: "Where the result differs from E17, the transplant decides where a memory is said to be.",
  // The champions come from these recorded runs.
  config: { seeds: 10, tests: 200, from: { E17: "94932c23da76836c", E18: "1aae919205d3e43a" } },
  jobs: (c) => Object.keys(GROUPS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const { from, cond: source, arm, test, wait } = GROUPS[cond];
    const ph = developMemory(champion(from, source, seed));
    const score = (stores) => range(c.tests).reduce((s, i) => s + test(ph, ARMS[arm], `E25/${cond}/${seed}#${i}`, stores, wait) / c.tests, 0);
    const none = score([]);
    const all = score(STORES);
    // A shift of 1 means that every choice moved from the host's past to the
    // donor's. The largest possible shift is `memory`.
    const sign = Math.sign(all - none) || 1;
    const shift = (stores) => round(((score(stores) - none) / 2) * sign);
    return { metrics: { memory: round(Math.abs(all - none) / 2), ...Object.fromEntries(STORES.map((s) => [s, shift([s])])), inside: shift(["activity", "fatigue"]), lasting: shift(["cells", "synapses"]) } };
  },
  primary: { kind: "within", cond: "learn, all stores", a: "synapses", b: "activity", min: 0.1 },
  secondary: [
    { kind: "within", cond: "learn, synapses", a: "synapses", b: "activity", min: 0.1, label: "Synapses only: shift from synapses against activity" },
    { kind: "within", cond: "learn, neither", a: "activity", b: "fatigue", min: 0.1, label: "Neither lasting store: shift from activity against fatigue" },
    { kind: "within", cond: "after 8 s, all stores", a: "synapses", b: "activity", min: 0.1, label: "All stores, after 8 s of silence: shift from synapses against activity" },
    { kind: "within", cond: "after 8 s, neither", a: "activity", b: "fatigue", min: 0.1, label: "Neither lasting store, after 8 s of silence: shift from activity against fatigue" },
    { kind: "within", cond: "hold 4 s", a: "activity", b: "fatigue", min: 0.1, label: "Hold 4 s: shift from activity against fatigue" },
  ],
};

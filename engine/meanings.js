// A choice world with several meanings to learn at once, for any kind of body.
//
// Each pair of senses gives two cues, and which one is food is drawn for each
// pair at birth. A body that remembers only its last result can keep one
// meaning at a time. Keeping all of them takes a store for each.
import { NS } from "./genome.js";
import { Receptors } from "./senses.js";
import { MemoryBrain } from "./memory.js";
import { Sheet } from "./tissue.js";

export const PAIRS = [[0, 1], [2, 3], [4, 5]]; // light or sound, heat or pressure, touch or gravity

// Both bodies answer the same call: receptor signals and taste in, turn out.
export function sheetBody(ph) {
  const sheet = new Sheet(ph);
  const input = new Float64Array(2 * NS);
  return {
    input,
    step(dt, taste) {
      const spent = sheet.step(dt, input, taste, 0.5);
      const [l, r] = sheet.output(0).map(Math.tanh);
      return { spent: spent + 0.01 * (l * l + r * r) * dt, turn: (l - r) * dt };
    },
  };
}

export function brainBody(ph, stores) {
  const brain = new MemoryBrain(ph, stores);
  const { taste: T, hunger: H, motor: M } = ph.plan.idx;
  return {
    input: brain.input,
    step(dt, taste) {
      brain.input[T] = 3 * taste;
      brain.input[H] = 0.5;
      const spent = brain.step(dt);
      const l = brain.y[M];
      const r = brain.y[M + 1];
      return { spent: spent + 0.01 * (l * l + r * r) * dt, turn: (l - r) * dt };
    },
  };
}

export function meaningsLife(ph, body, rng, opts = {}) {
  const o = { dt: 0.05, pairs: 1, trialsEach: 12, scramble: false, costWeight: 0.02, ...opts };
  const rec = new Receptors(ph);
  const s = new Float64Array(2 * NS);
  const good = o.good ?? PAIRS.map(() => rng.int(2));
  const trials = o.pairs * o.trialsEach;
  const outcomes = [];
  let spent = 0;
  const run = (seconds, taste = 0) => {
    let turn = 0;
    for (let t = Math.round(seconds / o.dt); t > 0; t--) {
      spent += rec.sense(s, body.input, o.dt, rng);
      const r = body.step(o.dt, taste);
      spent += r.spent;
      turn += r.turn;
    }
    return turn;
  };
  let score = 0;
  for (let k = 0; k < trials; k++) {
    const p = rng.int(o.pairs);
    const left = rng.int(2); // which cue of the pair is on the left
    s.fill(0);
    s[2 * PAIRS[p][left]] = 1;
    s[2 * PAIRS[p][1 - left] + 1] = 1;
    const turn = run(1) + 0.02 * rng.normal();
    const hit = Math.abs(turn) < 0.05 ? 0 : (turn > 0 ? 1 - left : left) === good[p] ? 1 : -1;
    outcomes.push({ pair: p, hit });
    score += hit / trials;
    run(0.5, o.scramble && hit ? (rng.uniform() < 0.5 ? 1 : -1) : hit);
    s.fill(0);
    run(0.5);
  }
  // Energy per trial has the same weight in short and long lives.
  return { score, outcomes, fitness: score - (o.costWeight * spent * 32) / trials };
}

// Score on trials whose pair is not the one seen just before. A body that keeps
// only its last result scores nothing here.
export function afterAnother(lives) {
  let sum = 0;
  let n = 0;
  for (const { outcomes } of lives)
    for (let k = 1; k < outcomes.length; k++)
      if (outcomes[k].pair !== outcomes[k - 1].pair) {
        const seen = outcomes.slice(0, k).some((q) => q.pair === outcomes[k].pair && q.hit);
        if (seen) (sum += outcomes[k].hit), n++;
      }
  return n ? sum / n : 0;
}

// Choice world: the smallest world that needs learning within a lifetime.
//
// Each trial shows two cues, one on each side, in two different senses. One cue
// is food and the other is toxin; which is which is drawn at random at birth
// and swaps at half life. The creature turns left or right with the same two
// motors it uses in the flat world, then tastes the outcome. Across lives no
// fixed rule scores above zero.

import { Brain } from "./brain.js";
import { develop } from "./develop.js";
import { Receptors, LIGHT, SOUND } from "./senses.js";
import { NS } from "./genome.js";
import { FLAT_PLAN } from "./flat.js";

export const DEFAULT_CHOICE = {
  dt: 0.05,
  trials: 32,
  pairs: [[LIGHT, SOUND]], // each pair of cues has its own meaning to learn
  reversal: true,
  cueTime: 1.0,
  tasteTime: 0.5,
  gapTime: 0.5,
  strength: 1,
  minTurn: 0.05,
  price: 1,
  costWeight: 0.02, // fitness per unit energy; the score is in [-1, 1]
  brain: {},
  tasteScramble: false,
  resetEvery: 0, // control: restore the inherited weights every n trials
  lesion: null,
  record: null,
};

export function choiceLife(genome, rng, opts = {}) {
  const o = { ...DEFAULT_CHOICE, ...opts };
  const ph = o.phenotype || develop(genome, FLAT_PLAN);
  const brain = new Brain(ph, o.brain);
  const rec = new Receptors(ph, { lesion: o.lesion });
  const { idx } = ph.plan;
  const good = o.pairs.map(() => rng.int(2));
  const s = new Float64Array(2 * NS);
  const outcomes = new Int8Array(o.trials);
  const nCue = Math.round(o.cueTime / o.dt);
  const nTaste = Math.round(o.tasteTime / o.dt);
  const nGap = Math.round(o.gapTime / o.dt);
  let spent = 0;
  let motor = 0;
  const tick = (taste, phase, trial) => {
    spent += rec.sense(s, brain.input, o.dt, rng);
    brain.input[idx.taste] = 3 * taste;
    brain.input[idx.hunger] = 0.5;
    spent += o.price * brain.step(o.dt);
    const l = brain.y[idx.motor];
    const r = brain.y[idx.motor + 1];
    motor += (l * l + r * r) * o.dt;
    if (o.record) o.record({ trial, phase, taste, brain, rec, s, good, outcomes });
    return l - r;
  };
  for (let k = 0; k < o.trials; k++) {
    if (o.reversal && k === o.trials >> 1) for (let p = 0; p < good.length; p++) good[p] = 1 - good[p];
    if (o.resetEvery && k > 0 && k % o.resetEvery === 0) brain.resetWeights();
    const p = o.pairs.length > 1 ? rng.int(o.pairs.length) : 0;
    const cues = o.pairs[p];
    const leftCue = rng.int(2);
    s.fill(0);
    s[2 * cues[leftCue]] = o.strength;
    s[2 * cues[1 - leftCue] + 1] = o.strength;
    let turn = 0;
    // The left motor drives a right turn, as in the flat world.
    for (let t = 0; t < nCue; t++) turn += tick(0, 0, k) * o.dt;
    turn += 0.02 * rng.normal();
    let taste = 0;
    if (Math.abs(turn) > o.minTurn) {
      const chosen = turn > 0 ? 1 - leftCue : leftCue; // right turn picks the right cue
      outcomes[k] = chosen === good[p] ? 1 : -1;
      taste = o.tasteScramble ? (rng.uniform() < 0.5 ? 1 : -1) : outcomes[k];
    }
    for (let t = 0; t < nTaste; t++) tick(taste, 1, k);
    s.fill(0);
    for (let t = 0; t < nGap; t++) tick(0, 2, k);
  }
  let score = 0;
  for (const v of outcomes) score += v;
  score /= o.trials;
  return { fitness: score - o.costWeight * (spent + 0.01 * motor), score, outcomes, spent, brain, ph };
}

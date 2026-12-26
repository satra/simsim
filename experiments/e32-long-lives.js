import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { growOnce } from "../engine/mirror.js";
import { developMemory, randomMemory } from "../engine/memory.js";
import { LONG_FORMS, LongTransformer, TRIAL, longLife, longTokens } from "../engine/longlife.js";
import { brainOps } from "../engine/ops.js";
import { ARMS } from "./memory-common.js";
import { mean, pack, range, round } from "./common.js";

const STEP = 0.25; // seconds. E20 showed that brains lose little with steps this long
export const LENGTHS = [32, 100, 320, 1000]; // trials without taste
const LOADS = { one: 1, three: 3 };
const BRAINS = { brain: ARMS.both, "fixed brain": ARMS.fixed };
const NETS = {
  "transformer": { form: "stream", batches: 800, lives: 6 },
  "transformer, window": { form: "stream", window: 32, batches: 3000, lives: 40 }, // looks back over 8 trials
  "transformer, trials": { form: "trials", batches: 600, lives: 40 },
};
// Lives in evolution and training have 8 to 128 trials without taste.
const recallOf = (rng) => Math.round(8 * Math.exp(rng.uniform() * Math.log(16)));
const loadAt = (part) => (part < 0.25 ? 1 : part < 0.5 ? 2 : 3);

export default {
  id: "E32",
  slug: "long-lives",
  stage: 4,
  title: "Long lives, brains against transformers",
  principles: ["P1", "P2", "L1", "R3"],
  question: "When early lessons have to last, do evolved brains become cheaper than transformers as life gets longer, at the same score?",
  hypothesis:
    "With one meaning to keep over 1,000 trials without taste, a brain spends at most one tenth of the operations of a transformer that looks back over its whole life, for every correct choice above chance. In log10 units, the difference is at least 1.",
  control:
    "Both learn on lives with 8 to 128 trials without taste and are tested on longer ones. A transformer that looks back over only 8 trials has a constant cost. Another gets every trial as one ready-made token. Brains whose synapses and cells cannot change have to hold the lesson in activity. All of it is repeated with three meanings.",
  rule: "If brains win only against a full look back, the comparison moves to memories that a short window cannot refresh. If they lose on three meanings, capacity is the next target, not energy.",
  config: { seeds: 8, gens: 160, pop: 96, worlds: 4, batch: 16, tests: 60 },
  jobs: (c) => Object.keys(LOADS).flatMap((load) => [...Object.keys(BRAINS), ...Object.keys(NETS)].flatMap((kind) => range(c.seeds, 1).map((seed) => ({ cond: `${load}: ${kind}`, seed })))),
  run({ cond, seed }, c) {
    const [load, kind] = cond.split(": ");
    return kind in BRAINS ? brainRun(cond, LOADS[load], BRAINS[kind], seed, c) : netRun(cond, LOADS[load], NETS[kind], seed, c);
  },
  primary: { kind: "between", a: "one: transformer", b: "one: brain", metric: "logPerGain", min: 1 },
  secondary: [
    { kind: "between", a: "one: transformer", b: "one: brain", metric: "score1000", min: 0.1, label: "One meaning, 1,000 trials: score, transformer against brain" },
    { kind: "between", a: "one: transformer, window", b: "one: brain", metric: "logPerGain", min: 1, label: "One meaning: operations per gain (log10), short window against brain" },
    { kind: "between", a: "one: transformer, trials", b: "one: brain", metric: "logPerGain", min: 1, label: "One meaning: operations per gain (log10), ready-made trials against brain" },
    { kind: "within", cond: "one: brain", a: "score32", b: "score1000", min: 0.1, label: "One meaning, brain: score over 32 trials against 1,000" },
    { kind: "between", a: "three: transformer", b: "three: brain", metric: "logPerGain", min: 1, label: "Three meanings: operations per gain (log10), transformer against brain" },
    { kind: "between", a: "three: transformer", b: "three: brain", metric: "score1000", min: 0.1, label: "Three meanings, 1,000 trials: score, transformer against brain" },
    { kind: "between", a: "one: brain", b: "one: fixed brain", metric: "score1000", min: 0.1, label: "One meaning, 1,000 trials: score, changeable against fixed brain" },
  ],
};

// Score is the mean over all trials without taste, late only over the last 32.
// Operations are per trial. The last measure divides the operations of a long
// life by the correct choices it gained above chance.
function summary(lives) {
  const m = {};
  for (const n of LENGTHS) {
    const { score, late, ops } = lives(n);
    Object.assign(m, { [`score${n}`]: round(score), [`late${n}`]: round(late), [`ops${n}`]: Math.round(ops) });
  }
  const n = LENGTHS[LENGTHS.length - 1];
  return { ...m, logPerGain: round(Math.log10(m[`ops${n}`] / Math.max(0.02, m[`score${n}`]))) };
}

function brainRun(cond, pairs, stores, seed, c) {
  const grow = growOnce((g) => developMemory(g));
  const res = evolve({
    evaluate: (g, w, gen) => {
      const ph = grow(g);
      const good = [w.int(2), w.int(2), w.int(2)];
      const recall = recallOf(w);
      const o = { dt: STEP, pairs: Math.min(pairs, loadAt(gen / c.gens)), recall };
      return mean([good, good.map((v) => 1 - v)].map((m) => longLife(ph, stores, w, { ...o, good: m }).fitness));
    },
    init: randomMemory,
    rng: new RNG(`E32/${cond}/${seed}`),
    ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 32 },
  });
  const ph = grow(res.champion);
  const ops = brainOps(ph, stores);
  const test = (recall, n, o = {}) => range(n).map((i) => longLife(ph, stores, new RNG(`E32/test/${seed}/${recall}#${i}`), { dt: STEP, pairs, recall, ...o }));
  return {
    metrics: {
      ...summary((n) => {
        const l = test(n, c.tests);
        return { score: mean(l.map((r) => r.recall)), late: mean(l.map((r) => r.late)), ops: (ops.perStep * TRIAL) / STEP };
      }),
      scrambled: round(mean(test(100, c.tests, { scramble: true }).map((r) => r.recall))),
      half: round(mean(test(100, c.tests, { dt: STEP / 2 }).map((r) => r.recall))),
      cells: ops.cells, synapses: ops.synapses,
    },
    curve: res.history.map((h) => round(h.best, 3)), genome: pack(res.champion),
  };
}

function netRun(cond, pairs, { form, window, batches, lives }, seed, c) {
  const rng = new RNG(`E32/${cond}/${seed}`);
  const net = new LongTransformer({ inputs: LONG_FORMS[form].inputs, window }, rng);
  const smoke = c.gens < 10;
  for (let b = 0; b < (smoke ? 3 : batches); b++) {
    let n = 0;
    for (let i = 0; i < c.batch; i++) {
      const life = longTokens(net, rng, { form, pairs, recall: recallOf(rng), explore: 0.1, learn: true });
      net.backward(life.d);
      n += life.trials;
    }
    net.adam(b < 0.7 * batches ? 0.01 : 0.003, 1 / n);
  }
  return {
    metrics: {
      ...summary((recall) => {
        const n = Math.min(c.tests, recall < 1000 ? 40 : smoke ? 1 : lives);
        const before = net.macs;
        const l = range(n).map((i) => longTokens(net, new RNG(`E32/test/${seed}/${recall}#${i}`), { form, pairs, recall }));
        return { score: mean(l.map((r) => r.recall)), late: mean(l.map((r) => r.late)), ops: (net.macs - before) / l.reduce((s, r) => s + r.trials, 0) };
      }),
      numbers: net.size(),
    },
  };
}

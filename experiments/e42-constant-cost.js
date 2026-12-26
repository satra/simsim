import { RNG } from "../engine/rng.js";
import { LONG_FORMS, longTokens } from "../engine/longlife.js";
import { GatedUnit, LinearAttention } from "../engine/recurrent.js";
import e37 from "./e37-lessons-with-areas.js";
import { mean, range, round } from "./common.js";

const LENGTHS = [32, 100, 320, 1000]; // trials without taste
const NETS = {
  "gated unit, trials": { Net: GatedUnit, form: "trials", d: 8, batches: 1500 },
  "linear attention, trials": { Net: LinearAttention, form: "trials", d: 8, batches: 1500 },
  "gated unit": { Net: GatedUnit, form: "stream", d: 8, batches: 3000 },
};
const EVOLVED = "evolved, fast connections";
// As in E32 and E37: lives in training have 8 to 128 trials without taste.
const recallOf = (rng) => Math.round(8 * Math.exp(rng.uniform() * Math.log(16)));

export default {
  id: "E42",
  slug: "constant-cost",
  stage: 4,
  title: "Trained networks with a constant cost",
  principles: ["P1", "P2", "L1"],
  question: "Do evolved networks with fast connections still learn for less energy when the comparison is a trained network that never reads its past again?",
  hypothesis:
    "A small trained network with gated units, which gets each trial as one ready-made token, keeps three lessons over 1,000 trials for at most a third of the operations per gain of the evolved networks. In log10 units, the difference is at least 0.5.",
  control:
    "The evolved networks are the eight lineages of E37 with fast connections. The trained networks see the tokens of the transformers in E32 and E37, and are trained on lives of the same length. One of them reads the raw stream, without the work of parsing done for it.",
  rule: "If supported, a low cost over a long life comes from not reading the past again, and is not special to these evolved networks. What evolution and local rules add is then measured in the number of lives needed to learn, not in operations.",
  config: { seeds: 8, batch: 16, tests: 40, e37: e37.config },
  jobs: (c) => [EVOLVED, ...Object.keys(NETS)].flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const smoke = c.seeds < 3;
    if (cond === EVOLVED) {
      const r = e37.run({ cond: "fast", seed }, smoke ? { ...c.e37, gens: 3, pop: 8, tests: 2 } : c.e37);
      return { metrics: { ...r.metrics, weights: null }, curve: r.curve };
    }
    const { Net, form, d, batches } = NETS[cond];
    const rng = new RNG(`E42/${cond}/${seed}`);
    const net = new Net({ inputs: LONG_FORMS[form].inputs, d }, rng);
    const total = smoke ? 3 : batches;
    for (let b = 0; b < total; b++) {
      let n = 0;
      for (let i = 0; i < c.batch; i++) {
        const life = longTokens(net, rng, { form, pairs: 3, recall: recallOf(rng), explore: 0.1, learn: true });
        net.backward(life.d);
        n += life.trials;
      }
      net.adam(b < 0.7 * total ? 0.01 : 0.003, 1 / n);
    }
    const m = {};
    for (const recall of LENGTHS) {
      const before = net.macs;
      const lives = range(smoke ? 1 : c.tests).map((i) => longTokens(net, new RNG(`E42/test/${seed}/${recall}#${i}`), { form, pairs: 3, recall }));
      m[`score${recall}`] = round(mean(lives.map((l) => l.recall)));
      m[`late${recall}`] = round(mean(lives.map((l) => l.late)));
      m[`ops${recall}`] = Math.round((net.macs - before) / lives.reduce((s, l) => s + l.trials, 0));
    }
    return { metrics: { ...m, logPerGain: round(Math.log10(m.ops1000 / Math.max(0.02, m.score1000))), scrambled: null, upkeep: null, weights: net.size() } };
  },
  primary: { kind: "between", a: EVOLVED, b: "gated unit, trials", metric: "logPerGain", min: 0.5 },
  secondary: [
    { kind: "between", a: EVOLVED, b: "linear attention, trials", metric: "logPerGain", min: 0.5, label: "Operations per gain (log10), evolved against linear attention with ready-made trials" },
    { kind: "between", a: EVOLVED, b: "gated unit", metric: "logPerGain", min: 0.5, label: "Operations per gain (log10), evolved against a gated unit that reads the raw stream" },
    { kind: "between", a: "gated unit, trials", b: EVOLVED, metric: "score1000", min: 0.1, label: "Score over 1,000 trials, gated unit with ready-made trials against evolved" },
    { kind: "between", a: "gated unit, trials", b: "linear attention, trials", metric: "score1000", min: 0.1, label: "Score over 1,000 trials, gated unit against linear attention" },
  ],
};

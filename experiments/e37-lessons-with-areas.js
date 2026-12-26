import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { developAreas, randomAreas, tissue, upkeep } from "../engine/areas.js";
import { eventOps, lessonLife } from "../engine/lessons.js";
import { LONG_FORMS, LongTransformer, longTokens } from "../engine/longlife.js";
import { mean, pack, range, round } from "./common.js";

const LENGTHS = [32, 100, 320, 1000]; // trials without taste
const ARMS = {
  "bare": {},
  "fast": { fast: true },
  "fast and gating": { fast: true, gating: true },
  "all": { fast: true, gating: true, competition: true, room: true },
};
const NETS = {
  "transformer": { form: "stream", batches: 800, lives: 6 },
  "transformer, trials": { form: "trials", batches: 600, lives: 40 },
};
// As in E32: lives in evolution and training have 8 to 128 trials without taste.
const recallOf = (rng) => Math.round(8 * Math.exp(rng.uniform() * Math.log(16)));
const part = (x, from, to) => Math.max(0, Math.min(1, (x - from) / (to - from)));

export default {
  id: "E37",
  slug: "lessons-with-fast-connections",
  stage: 4,
  title: "Three lessons with fast connections",
  principles: ["P1", "P2", "L1", "R3"],
  question: "Can evolved networks whose connections change within seconds keep three lessons for a long life, at a much lower cost than a transformer?",
  hypothesis:
    "With three lessons to keep over 1,000 trials without taste, networks with fast connections spend at most one tenth of the operations of a transformer that looks back over its whole life, for every correct choice above chance. In log10 units, the difference is at least 1.",
  control:
    "The same networks of areas without fast connections, and with gating, competition, and room added. A second transformer gets each trial as one ready-made token, which is as much as the evolved networks get. The life is that of E32, where brains with other growth rules scored 0.20 with three lessons.",
  rule: "If supported, the circuit is looked at for the parts that hold the lessons, and it is tried in the creatures that move. If it fails with long lives only, lives in evolution are made longer.",
  config: { seeds: 8, gens: 120, pop: 96, worlds: 2, batch: 16, tests: 60, price: 0.02 },
  jobs: (c) => [...Object.keys(ARMS), ...Object.keys(NETS)].flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    return cond in ARMS ? areasRun(cond, seed, c) : netRun(cond, seed, c);
  },
  primary: { kind: "between", a: "transformer", b: "fast", metric: "logPerGain", min: 1 },
  secondary: [
    { kind: "between", a: "fast", b: "bare", metric: "score1000", min: 0.3, label: "Score over 1,000 trials, fast connections against bare" },
    { kind: "between", a: "fast", b: "transformer", metric: "score1000", min: 0, label: "Score over 1,000 trials, fast connections against transformer" },
    { kind: "between", a: "transformer, trials", b: "fast", metric: "logPerGain", min: 0.3, label: "Operations per gain (log10), transformer with ready-made trials against fast connections" },
    { kind: "between", a: "fast and gating", b: "fast", metric: "score1000", min: 0.1, label: "Score over 1,000 trials, gating added to fast connections" },
    { kind: "within", cond: "fast", a: "score32", b: "score1000", min: 0.1, label: "Fast connections: score over 32 trials against 1,000" },
  ],
};

function summary(lives) {
  const m = {};
  for (const n of LENGTHS) {
    const { score, late, ops } = lives(n);
    Object.assign(m, { [`score${n}`]: round(score), [`late${n}`]: round(late), [`ops${n}`]: Math.round(ops) });
  }
  return { ...m, logPerGain: round(Math.log10(m.ops1000 / Math.max(0.02, m.score1000))) };
}

function areasRun(cond, seed, c) {
  const allow = ARMS[cond];
  const random = tissue(new RNG(`E37/tissue/${seed}`), allow);
  const res = evolve({
    evaluate: (g, w, gen) => {
      const net = developAreas(g, allow);
      const x = gen / c.gens;
      const o = { pairs: x < 0.25 ? 1 : x < 0.5 ? 2 : 3, recall: recallOf(w) };
      const good = [w.int(2), w.int(2), w.int(2)];
      const score = mean([good, good.map((v) => 1 - v)].map((m) => lessonLife(net, random, w, { ...o, good: m }).score));
      // Operations have a price, which starts once learning had time to appear.
      return score - (c.price * part(x, 0.4, 0.7) * eventOps(net)) / 1000;
    },
    init: (rng) => randomAreas(rng),
    rng: new RNG(`E37/${cond}/${seed}`),
    ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 32 },
  });
  const net = developAreas(res.champion, allow);
  const ops = eventOps(net);
  const test = (recall, o = {}) => range(c.tests).map((i) => lessonLife(net, random, new RNG(`E37/test/${seed}/${recall}#${i}`), { recall, ...o }));
  return {
    metrics: {
      ...summary((n) => {
        const l = test(n);
        // Tasted trials are two events, and the others one.
        return { score: mean(l.map((r) => r.recall)), late: mean(l.map((r) => r.late)), ops: (ops * (n + 2 * (l[0].trials - n))) / l[0].trials };
      }),
      scrambled: round(mean(test(100, { scramble: true }).map((r) => r.recall))), upkeep: round(upkeep(net), 2),
    },
    curve: res.history.map((h) => round(h.best, 3)), genome: pack(res.champion),
  };
}

function netRun(cond, seed, c) {
  const { form, batches, lives } = NETS[cond];
  const rng = new RNG(`E37/${cond}/${seed}`);
  const net = new LongTransformer({ inputs: LONG_FORMS[form].inputs }, rng);
  const smoke = c.gens < 10;
  for (let b = 0; b < (smoke ? 3 : batches); b++) {
    let n = 0;
    for (let i = 0; i < c.batch; i++) {
      const life = longTokens(net, rng, { form, pairs: 3, recall: recallOf(rng), explore: 0.1, learn: true });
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
        const l = range(n).map((i) => longTokens(net, new RNG(`E37/test/${seed}/${recall}#${i}`), { form, pairs: 3, recall }));
        return { score: mean(l.map((r) => r.recall)), late: mean(l.map((r) => r.late)), ops: (net.macs - before) / l.reduce((s, r) => s + r.trials, 0) };
      }),
      scrambled: null, upkeep: null,
    },
  };
}

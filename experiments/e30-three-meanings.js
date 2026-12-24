import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { growOnce } from "../engine/mirror.js";
import { developMemory, randomMemory } from "../engine/memory.js";
import { TISSUE_SIZE, developBody } from "../engine/tissue.js";
import { afterAnother, brainBody, meaningsLife, sheetBody } from "../engine/meanings.js";
import { ARMS } from "./memory-common.js";
import { mean, pack, range, round } from "./common.js";

const STEPS = [0.05, 0.025]; // worlds alternate between these
const FINE = 0.0125;

const KINDS = {
  "no neurons": { init: (rng) => Float64Array.from({ length: TISSUE_SIZE }, () => 0.8 * rng.normal()), develop: (g) => developBody(g, { nerves: false }), body: sheetBody },
  "fixed brain": { init: randomMemory, develop: (g) => developMemory(g), body: (ph) => brainBody(ph, ARMS.fixed) },
  brain: { init: randomMemory, develop: (g) => developMemory(g), body: (ph) => brainBody(ph, ARMS.both) },
};
// Lineages meet one meaning first, then two, then three. In trial runs that began
// with three at once, almost nothing evolved.
const loadAt = (part) => (part < 0.25 ? 1 : part < 0.5 ? 2 : 3);
const LOADS = { one: 1, three: 3 };

export default {
  id: "E30",
  slug: "three-meanings",
  stage: 4,
  title: "Three meanings to learn at once",
  principles: ["R7", "L1", "C4", "R3"],
  question: "Does a brain with changeable synapses learn more than a body without neurons when there are three meanings to keep instead of one?",
  hypothesis: "With three meanings, brains with changeable synapses score at least 0.1 higher per life than bodies without neurons.",
  control:
    "The same bodies with one meaning, brains whose synapses and cells cannot change, and taste with a random sign. A second score counts only trials that follow a different pair of cues, where remembering the last result is no help.",
  rule: "If supported, stored weights are credited with capacity, and later tasks use many meanings. If not, the task grows further before brains are compared with transformers again.",
  config: { seeds: 8, gens: 140, pop: 96, worlds: 4, tests: 100 },
  jobs: (c) => Object.keys(LOADS).flatMap((load) => Object.keys(KINDS).flatMap((kind) => range(c.seeds, 1).map((seed) => ({ cond: `${load}, ${kind}`, seed })))),
  run({ cond, seed }, c) {
    const [load, kind] = cond.split(", ");
    const { init, develop, body } = KINDS[kind];
    const grow = growOnce(develop);
    const pairs = LOADS[load];
    let k = 0;
    const res = evolve({
      evaluate: (g, w, gen) => {
        // Two lives with opposite meanings, so that a fixed preference earns
        // nothing and lucky draws do not hide the first signs of learning.
        const ph = grow(g);
        const good = [w.int(2), w.int(2), w.int(2)];
        const dt = STEPS[k++ % 2];
        return mean([good, good.map((v) => 1 - v)].map((m) => meaningsLife(ph, body(ph), w, { pairs: Math.min(pairs, loadAt(gen / c.gens)), dt, good: m }).fitness));
      },
      init,
      rng: new RNG(`E30/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 48 },
    });
    const ph = grow(res.champion);
    const lives = (o) => range(c.tests).map((i) => meaningsLife(ph, body(ph), new RNG(`E30/test/${seed}#${i}`), { pairs, dt: FINE, ...o }));
    const score = (l) => round(mean(l.map((r) => r.score)));
    const intact = lives({});
    return {
      metrics: { intact: score(intact), scrambled: score(lives({ scramble: true })), coarse: score(lives({ dt: STEPS[0] })), another: round(afterAnother(intact)) },
      curve: res.history.map((h) => round(h.best, 3)), genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "three, brain", b: "three, no neurons", metric: "intact", min: 0.1 },
  secondary: [
    { kind: "between", a: "one, brain", b: "one, no neurons", metric: "intact", min: 0.1, label: "One meaning, brain against no neurons" },
    { kind: "between", a: "three, brain", b: "three, fixed brain", metric: "intact", min: 0.1, label: "Three meanings, changeable against fixed brain" },
    { kind: "between", a: "three, brain", b: "three, no neurons", metric: "another", min: 0.1, label: "After a different pair of cues, brain against no neurons" },
    { kind: "within", cond: "three, brain", a: "intact", b: "scrambled", min: 0.2, label: "Three meanings, true taste against scrambled taste" },
  ],
};

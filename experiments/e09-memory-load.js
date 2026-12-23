import { RNG } from "../engine/rng.js";
import { randomGenome } from "../engine/genome.js";
import { develop } from "../engine/develop.js";
import { FLAT_PLAN } from "../engine/flat.js";
import { choiceLife } from "../engine/choice.js";
import { evolve } from "../engine/evolve.js";
import { HEAT, LIGHT, PRESSURE, SOUND } from "../engine/senses.js";
import { overWorlds, pack, range, round } from "./common.js";

const ONE = [[LIGHT, SOUND]];
const TWO = [[LIGHT, SOUND], [HEAT, PRESSURE]];

export default {
  id: "E09",
  slug: "memory-load",
  stage: 4,
  title: "Learning two pairs of cues",
  principles: ["L1", "L2", "R3", "C4"],
  question: "Does storing what was learned in synapses pay more when there is more to remember?",
  hypothesis:
    "Activity can hold one choice but is a poor store for two independent ones. After evolving on one pair and then on two, plastic lineages score at least 0.1 higher than fixed lineages in the two-pair world.",
  control: "Lineages with fixed synapses and the same history, and taste with a random sign.",
  rule: "If supported, plastic synapses stay on for all later stages. If not, the smaller fixed-weight solutions are analyzed first.",
  config: { seeds: 8, pre: 60, post: 60, pop: 96, worlds: 6, trials: 48, tests: 100 },
  jobs: (c) => ["plastic", "fixed"].flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const brain = { plastic: cond === "plastic" };
    const ga = { pop: c.pop, worlds: c.worlds };
    const fit = (pairs, trials) => (g, w) => choiceLife(g, w, { pairs, trials, brain }).fitness;
    const pre = evolve({ evaluate: fit(ONE, 32), init: randomGenome, rng: new RNG(`E09/pre/${cond}/${seed}`), ga: { ...ga, gens: c.pre, finalWorlds: 4 } });
    const res = evolve({
      evaluate: fit(TWO, c.trials), init: randomGenome, start: pre.population,
      rng: new RNG(`E09/post/${cond}/${seed}`), ga: { ...ga, gens: c.post, finalWorlds: 48 },
    });
    const g = res.champion;
    const test = (o) =>
      overWorlds(c.tests, `E09/test/${seed}`, (rng) => ({ score: choiceLife(g, rng, { pairs: TWO, trials: c.trials, brain, ...o }).score })).score;
    return {
      metrics: {
        two: test({}), scrambled: test({ tasteScramble: true }), frozen: test({ brain: { plastic: false } }), one: test({ pairs: ONE }),
        synapses: develop(g, FLAT_PLAN).src.length,
      },
      history: [...pre.history, ...res.history].map((h) => [round(h.best, 3), round(h.median, 3)]),
      genome: pack(g),
    };
  },
  primary: { kind: "between", a: "plastic", b: "fixed", metric: "two", min: 0.1 },
  secondary: [
    { kind: "within", cond: "plastic", a: "two", b: "scrambled", min: 0.1, label: "Plastic lineages: true taste against scrambled taste" },
    { kind: "within", cond: "fixed", a: "two", b: "scrambled", min: 0.1, label: "Fixed lineages: true taste against scrambled taste" },
  ],
};

import { RNG } from "../engine/rng.js";
import { FLAT_PLAN } from "../engine/flat.js";
import { choiceLife } from "../engine/choice.js";
import { evolve } from "../engine/evolve.js";
import { developMirror, growOnce, randomMirror } from "../engine/mirror.js";
import { pack, range, round } from "./common.js";

export default {
  id: "E14",
  slug: "mirror-learning",
  stage: 4,
  title: "Learning with mirrored growth",
  principles: ["L1", "L2", "R3", "V2", "V5"],
  question: "With mirrored growth, how often does within-life learning evolve, and do plastic synapses then learn better than activity alone?",
  hypothesis:
    "Learning evolves in at least 8 of 10 plastic lineages (score at least 0.1 above the scrambled taste control), and plastic lineages score at least 0.1 higher than fixed lineages.",
  control: "Fixed-synapse lineages, taste with a random sign, and plasticity switched off in the evolved brain. E04 gives the same test with plain growth.",
  rule: "The arm that learns better, or the simpler one if they tie, goes on to larger memory loads.",
  config: { seeds: 10, gens: 80, pop: 96, worlds: 6, trials: 32, tests: 100 },
  jobs: (c) => ["plastic", "fixed"].flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const brain = { plastic: cond === "plastic" };
    const grow = growOnce((g) => developMirror(g, FLAT_PLAN));
    const res = evolve({
      evaluate: (g, w) => choiceLife(null, w, { trials: c.trials, brain, phenotype: grow(g) }).fitness,
      init: randomMirror,
      rng: new RNG(`E14/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 48 },
    });
    const phenotype = grow(res.champion);
    const test = (extra) => {
      const byTrial = new Float64Array(c.trials);
      let score = 0;
      for (let i = 0; i < c.tests; i++) {
        const r = choiceLife(null, new RNG(`E14/test/${seed}#${i}`), { trials: c.trials, phenotype, brain, ...extra });
        score += r.score / c.tests;
        r.outcomes.forEach((v, k) => (byTrial[k] += v / c.tests));
      }
      return { score: round(score), byTrial: Array.from(byTrial, (v) => round(v, 3)) };
    };
    const intact = test({});
    return {
      metrics: {
        intact: intact.score, scrambled: test({ tasteScramble: true }).score,
        frozen: test({ brain: { plastic: false } }).score, synapses: phenotype.src.length,
      },
      byTrial: intact.byTrial,
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]),
      genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "plastic", b: "fixed", metric: "intact", min: 0.1 },
  secondary: [
    { kind: "within", cond: "plastic", a: "intact", b: "scrambled", min: 0.1, label: "Plastic: true taste against scrambled taste" },
    { kind: "within", cond: "fixed", a: "intact", b: "scrambled", min: 0.1, label: "Fixed: true taste against scrambled taste" },
    { kind: "within", cond: "plastic", a: "intact", b: "frozen", min: 0, label: "Plastic: plasticity on against off" },
  ],
};

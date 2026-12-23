import { RNG } from "../engine/rng.js";
import { randomGenome } from "../engine/genome.js";
import { develop } from "../engine/develop.js";
import { FLAT_PLAN } from "../engine/flat.js";
import { choiceLife } from "../engine/choice.js";
import { evolve } from "../engine/evolve.js";
import { pack, range, round } from "./common.js";

function test(genome, tag, c, extra = {}) {
  const byTrial = new Float64Array(c.trials);
  let score = 0;
  const phenotype = develop(genome, FLAT_PLAN);
  for (let i = 0; i < c.tests; i++) {
    const r = choiceLife(genome, new RNG(`${tag}#${i}`), { trials: c.trials, phenotype, ...extra });
    score += r.score / c.tests;
    r.outcomes.forEach((v, k) => (byTrial[k] += v / c.tests));
  }
  return { score: round(score), byTrial: Array.from(byTrial, (v) => round(v, 3)) };
}

export default {
  id: "E04",
  slug: "learning",
  stage: 4,
  title: "Learning which cue is food",
  principles: ["L1", "L2", "R3", "V5", "S1"],
  question: "When the meaning of two cues is drawn at random in each life and swaps halfway, does within-life learning evolve, and where is it stored?",
  hypothesis:
    "Evolved creatures score at least 0.1 above the same creatures given a taste signal with a random sign. Lineages with plastic synapses score higher than lineages with fixed synapses.",
  control:
    "Taste with the right timing and a random sign, plasticity switched off in the evolved brain, and separate lineages that never had plasticity.",
  rule: "Continue to larger memory loads if learning evolves in at least half of the seeds. A fixed-weight lineage that learns is evidence for memory in activity, not in synapses.",
  config: { seeds: 10, gens: 80, pop: 96, worlds: 6, trials: 32, tests: 100 },
  jobs: (c) => ["plastic", "fixed"].flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const brain = { plastic: cond === "plastic" };
    const res = evolve({
      evaluate: (g, w) => choiceLife(g, w, { trials: c.trials, brain }).fitness,
      init: randomGenome,
      rng: new RNG(`E04/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 48 },
    });
    const g = res.champion;
    const tag = `E04/test/${seed}`;
    const intact = test(g, tag, c, { brain });
    return {
      metrics: {
        intact: intact.score,
        scrambled: test(g, tag, c, { brain, tasteScramble: true }).score,
        frozen: test(g, tag, c, { brain: { plastic: false } }).score,
        synapses: develop(g, FLAT_PLAN).src.length,
      },
      byTrial: intact.byTrial,
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]),
      genome: pack(g),
    };
  },
  primary: { kind: "within", cond: "plastic", a: "intact", b: "scrambled", min: 0.1 },
  secondary: [
    { kind: "within", cond: "fixed", a: "intact", b: "scrambled", min: 0.1, label: "Fixed synapses: true taste against scrambled taste" },
    { kind: "within", cond: "plastic", a: "intact", b: "frozen", min: 0, label: "Plastic lineages: plasticity on against off" },
    { kind: "between", a: "plastic", b: "fixed", metric: "intact", min: 0, label: "Plastic against fixed lineages" },
  ],
};

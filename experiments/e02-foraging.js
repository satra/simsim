import { RNG } from "../engine/rng.js";
import { randomGenome, shuffleGenome } from "../engine/genome.js";
import { develop, randomDirect, rewire } from "../engine/develop.js";
import { FLAT_PLAN, flatLife } from "../engine/flat.js";
import { evolve } from "../engine/evolve.js";
import { LIGHT } from "../engine/senses.js";
import { forageTest, pack, range, round } from "./common.js";

export default {
  id: "E02",
  slug: "foraging",
  stage: 2,
  title: "Foraging with grown and listed wiring",
  principles: ["S8", "R2", "G1", "G3", "D3", "P1", "P2"],
  question: "Does selection on a genome that grows its wiring produce foraging, and does growth beat a genome that lists every connection?",
  hypothesis:
    "Evolved genomes gather at least 2 more food items per life than the same genomes with values shuffled within each block. Grown wiring (260 genes) does at least as well as listed wiring (1372 genes) after the same number of evaluations.",
  control:
    "Shuffled genome, random genome, the evolved brain with senders redrawn at random, and the evolved brain with its light receptors removed.",
  rule: "Continue to learning if the evolved genome beats the shuffled one. Keep grown wiring as the default only if it is not clearly worse than listed wiring.",
  config: { seeds: 8, gens: 80, pop: 64, worlds: 4, tests: 48 },
  jobs: (c) => ["grown", "listed"].flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const tag = `E02/${cond}/${seed}`;
    const res = evolve({
      evaluate: (g, w) => flatLife(g, w).fitness,
      init: cond === "listed" ? (r) => randomDirect(FLAT_PLAN, r) : randomGenome,
      rng: new RNG(tag),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds },
    });
    const g = res.champion;
    const ph = develop(g, FLAT_PLAN);
    const rng = new RNG(tag + "/controls");
    const test = (x, o) => forageTest(x, `E02/test/${seed}`, o, c.tests);
    const m = test(g, { phenotype: ph });
    const metrics = { evolved: m.gained, spent: m.spent, synapses: ph.src.length, cells: ph.alive.reduce((s, v) => s + v, 0) };
    if (cond === "grown") {
      metrics.shuffled = test(shuffleGenome(g, rng)).gained;
      metrics.random = test(randomGenome(rng)).gained;
      metrics.rewired = test(g, (i) => ({ phenotype: rewire(ph, rng.fork("rw" + i)) })).gained;
      metrics.blind = test(g, { phenotype: ph, lesion: [LIGHT] }).gained;
    }
    return { metrics, history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]), genome: cond === "grown" ? pack(g) : undefined };
  },
  primary: { kind: "within", cond: "grown", a: "evolved", b: "shuffled", min: 2 },
  secondary: [
    { kind: "within", cond: "grown", a: "evolved", b: "rewired", min: 0, label: "Evolved wiring against redrawn senders" },
    { kind: "within", cond: "grown", a: "evolved", b: "blind", min: 0, label: "Intact against light receptors removed" },
    { kind: "between", a: "grown", b: "listed", metric: "evolved", min: 0, label: "Grown against listed wiring" },
  ],
};

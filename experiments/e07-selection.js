import { RNG } from "../engine/rng.js";
import { PopulationWorld } from "../engine/population.js";
import { flatLife } from "../engine/flat.js";
import { mean, range, round } from "./common.js";

export function ability(genomes, tag, c, grow = null) {
  const rng = new RNG(tag);
  const f = [];
  for (let i = 0; i < c.sample; i++) {
    const g = genomes[rng.int(genomes.length)];
    f.push(flatLife(g, rng.fork(i), grow ? { phenotype: grow(g) } : {}).gained);
  }
  return round(mean(f));
}

export default {
  id: "E07",
  slug: "selection",
  stage: 6,
  title: "Selection without a fitness function",
  principles: ["R2", "R5"],
  question: "Starting from random genomes, does competition for food alone improve foraging beyond drift?",
  hypothesis:
    "After 1500 s, genomes sampled from the living population gather at least 0.5 more items in a standard test than genomes from a neutral shadow that had the same births and deaths assigned at random.",
  control: "A neutral shadow population inside each run, after Bedau and colleagues. Random genomes arrive in both whenever fewer than 30 creatures are left.",
  rule: "If supported, open-ended runs without a stated objective are used in later stages.",
  config: { seeds: 12, T: 1500, foodRate: 8, floor: 30, sample: 150 },
  jobs: (c) => range(c.seeds, 1).map((seed) => ({ cond: "world", seed })),
  run({ seed }, c) {
    const w = new PopulationWorld(new RNG(`E07/${seed}`), { foodRate: c.foodRate, floor: c.floor, shadow: true });
    const series = [];
    const every = c.T * 2;
    for (let t = 0; t < c.T * 10; t++) {
      if (t % every === 0) {
        const s = w.stats();
        const tag = `E07/series/${seed}/${t}`;
        const small = { sample: 60 };
        series.push({
          t: Math.round(w.t), n: s.n, lines: round(s.lines, 2), synapses: round(s.synapses, 1),
          living: ability(w.agents.map((a) => a.genome), tag, small), shadow: ability(w.shadow, tag, small),
        });
      }
      w.step();
    }
    const s = w.stats();
    const living = w.agents.map((a) => a.genome);
    return {
      metrics: {
        living: ability(living, `E07/test/${seed}`, c), shadow: ability(w.shadow, `E07/test/${seed}`, c),
        n: s.n, lines: round(s.lines, 2), generation: round(s.gen, 1), synapses: round(s.synapses, 1),
      },
      series,
    };
  },
  primary: { kind: "within", a: "living", b: "shadow", min: 0.5 },
};

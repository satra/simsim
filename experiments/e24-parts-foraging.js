import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { growOnce } from "../engine/mirror.js";
import { flatLife } from "../engine/flat.js";
import { randomMemory } from "../engine/memory.js";
import { PARTS, developWithout } from "../engine/parts.js";
import { LIGHT } from "../engine/senses.js";
import { forageTest, pack, range, round } from "./common.js";

// Parts that act on learning are left out, because nothing here is learned.
const USED = Object.keys(PARTS).filter((p) => !["gate", "period", "decay"].includes(p));

export default {
  id: "E24",
  slug: "parts-foraging",
  stage: 2,
  title: "Parts removed: foraging",
  principles: ["Y3", "Q2", "N1", "C1", "C4", "D3", "V3", "Y4", "S8"],
  question: "Which parts of the brain does foraging by light need, when lineages evolve without them?",
  hypothesis: "Foraging by light needs cells between the senses and the motors. Lineages without interneurons gather at least 2 fewer items per life.",
  control: "Lineages with every part, the same genome, and the same worlds.",
  rule: "A part that can go without loss in foraging and in learning (E23) is dropped from later models, unless another world gives it work.",
  config: { seeds: 8, gens: 80, pop: 64, worlds: 4, tests: 48 },
  jobs: (c) => USED.flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const brain = { plastic: false, ...PARTS[cond].brain };
    const grow = growOnce((g) => developWithout(g, cond));
    const res = evolve({
      evaluate: (g, w) => flatLife(null, w, { phenotype: grow(g), brain }).fitness,
      init: randomMemory,
      rng: new RNG(`E24/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds },
    });
    const phenotype = grow(res.champion);
    const test = (o) => round(forageTest(null, `E24/test/${seed}`, { phenotype, brain, ...o }, c.tests).gained);
    return { metrics: { items: test({}), blind: test({ lesion: [LIGHT] }), fine: test({ dt: 0.0125 }), synapses: phenotype.src.length }, genome: pack(res.champion) };
  },
  primary: { kind: "between", a: "none", b: "between", metric: "items", min: 2 },
  secondary: USED.filter((p) => p !== "none" && p !== "between").map((p) => ({ kind: "between", a: "none", b: p, metric: "items", min: 2, label: `Items lost without: ${PARTS[p].label.toLowerCase()}` })),
};

import { RNG } from "../engine/rng.js";
import { randomGenome } from "../engine/genome.js";
import { develop } from "../engine/develop.js";
import { BODY_PLAN, life3d } from "../engine/world3d.js";
import { evolve, priceAt } from "../engine/evolve.js";
import { overWorlds, pack, range, round } from "./common.js";

export default {
  id: "E03",
  slug: "cost-timing",
  stage: 3,
  title: "Energy price before and after movement",
  principles: ["P1", "P2", "M6", "R2"],
  question: "Does charging full price for neural and muscle energy from the first generation prevent movement from evolving?",
  hypothesis:
    "Lineages that pay from the start settle on small, silent brains. Lineages that pay only after generation 30 travel at least 1 m farther in 8 s at the end, under the same final price.",
  control: "Identical worlds, seeds, and final price. Only the generation at which the price begins differs.",
  rule: "If supported, later movement experiments introduce the price late, and the plan records that the result depends on this schedule.",
  config: { seeds: 8, gens: 60, pop: 64, worlds: 2, price: 0.3, angle: 0.6, life: 8, tests: 16 },
  jobs: (c) => ["early", "late"].flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const o = { life: c.life, foodAngle: c.angle };
    const res = evolve({
      evaluate: (g, w, gen) =>
        life3d(g, w, { ...o, price: c.price * (cond === "early" ? 1 : priceAt(gen, c.gens, 0.5, 0.8)) }).fitness,
      init: randomGenome,
      rng: new RNG(`E03/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 8 },
    });
    const t = overWorlds(c.tests, `E03/test/${seed}`, (rng) => {
      const r = life3d(res.champion, rng, o);
      return { path: r.path, progress: r.progress, eaten: r.eaten, spent: r.spent };
    });
    return {
      metrics: { ...t, synapses: develop(res.champion, BODY_PLAN).src.length },
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]),
      genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "late", b: "early", metric: "path", min: 1 },
  secondary: [{ kind: "between", a: "late", b: "early", metric: "synapses", min: 0, label: "Synapses kept, late against early price" }],
};

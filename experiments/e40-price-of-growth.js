import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { creatureLife, describe, developCreature, randomCreature } from "../engine/creature.js";
import { growOnce } from "../engine/mirror.js";
import { LIGHT } from "../engine/senses.js";
import { mean, overWorlds, pack, range, round } from "./common.js";

// What each group pays for: running a body, and building it. The engine counts
// 100 J as one item of food and 50 J for a kilogram of growth. Here an item is
// worth 2,000 J, and a kilogram costs 200 J, so that a gait can pay for itself.
const RUN = 0.05, BUILD = 0.2;
const ARMS = { "free": [0, 0], "running costs": [RUN, 0], "running and growth cost": [RUN, BUILD] };

export default {
  id: "E40",
  slug: "price-of-growth",
  stage: 7,
  title: "The price of growing a body",
  principles: ["P1", "M6", "D3", "R4"],
  question: "When a body has to pay for the tissue it builds as well as for running it, do smaller and simpler bodies evolve, and do they still reach food?",
  hypothesis:
    "Champions that pay for growth as well as for running weigh at most two thirds of champions that pay for running alone. As a natural logarithm of weight, the difference is at least 0.4.",
  control:
    "The same genes with no price at all. Running costs are upkeep for every kilogram, more for muscle under tension, and the work of the muscles. Growth costs 200 J for every kilogram, paid once. One item of food is worth 2,000 J. Prices start at 40% of the run and are full at 70%, once bodies can move.",
  rule: "If bodies shrink but still reach food, growth keeps its price in all later worlds with grown bodies. If they stop moving, food is made richer before anything else is changed.",
  config: { seeds: 8, gens: 60, pop: 64, angle: 0.8, life: 6, tests: 16 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const [running, building] = ARMS[cond];
    const grow = growOnce(developCreature);
    const part = (gen, from, to) => Math.max(0, Math.min(1, (gen / c.gens - from) / (to - from)));
    const res = evolve({
      evaluate: (g, w, gen) => mean([1, -1].map((side) => {
        const r = creatureLife(grow(g), w, { rhythm: true, side, price: 0, life: c.life, foodAngle: 0.4 + (c.angle - 0.4) * part(gen, 0.4, 0.8), substeps: side > 0 === gen % 2 > 0 ? 4 : 6 });
        return r.broke ? r.fitness : r.fitness - part(gen, 0.4, 0.7) * (running * r.spent + building * r.growth);
      })),
      init: randomCreature,
      rng: new RNG(`E40/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: 1, finalWorlds: 3 },
    });
    const ph = developCreature(res.champion);
    const test = (o) => overWorlds(c.tests, `E40/test/${seed}`, (rng, i) => {
      const r = creatureLife(ph, rng, { rhythm: true, price: 0, life: 8, foodAngle: c.angle, side: i % 2 ? 1 : -1, substeps: 16, ...o });
      return { path: r.path, progress: r.progress, eaten: r.eaten, spent: r.spent };
    });
    const full = test({});
    return {
      metrics: {
        ...full, progressBlind: test({ lesion: [LIGHT] }).progress, coarse: test({ substeps: 4 }).progress,
        ...Object.fromEntries(Object.entries(describe(ph)).map(([k, v]) => [k, v === null ? null : round(v, 3)])),
        logMass: round(Math.log(ph.mass)), joulesPerMeter: round((full.spent * 100) / Math.max(0.5, full.path), 1), synapses: ph.src.length,
      },
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]), genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "running costs", b: "running and growth cost", metric: "logMass", min: 0.4 },
  secondary: [
    { kind: "between", a: "free", b: "running costs", metric: "logMass", min: 0.4, label: "Weight (natural log), no price against a price on running" },
    { kind: "between", a: "free", b: "running and growth cost", metric: "progress", min: 0.5, label: "Ground gained, no price against both prices" },
    { kind: "between", a: "free", b: "running and growth cost", metric: "parts", min: 2, label: "Number of parts, no price against both prices" },
  ],
};

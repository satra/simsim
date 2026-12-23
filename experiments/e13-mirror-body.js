import { RNG } from "../engine/rng.js";
import { BODY_PLAN, life3d } from "../engine/world3d.js";
import { evolve, priceAt } from "../engine/evolve.js";
import { GRAVITY, LIGHT, PRESSURE, TOUCH } from "../engine/senses.js";
import { developMirror, growOnce, randomMirror } from "../engine/mirror.js";
import { overWorlds, pack, range, round } from "./common.js";

const ARMS = { mirrored: { fold: true, crossing: true }, plain: { fold: false, crossing: false } };

export default {
  id: "E13",
  slug: "mirror-body",
  stage: 7,
  title: "Mirrored growth in the 3D body",
  principles: ["V2", "M4", "M5", "S6"],
  question: "Does mirrored growth, which was found in the flat world, also help a four-legged body walk and steer?",
  hypothesis:
    "Under the schedule of E08, mirrored lineages gain at least 2 m more ground on the light in 8 s than plain lineages with the same number of genes, and lose the gain when light is removed.",
  control: "Plain growth with the same 296 genes, worlds, and schedule. Each sense is removed in turn, and gravity is halved and doubled after evolution.",
  rule: "If supported, mirrored growth is the default for combined 3D populations (stage 8).",
  config: { seeds: 8, gens: 60, pop: 64, worlds: 3, price: 0.05, angle: 1.2, life: 8, tests: 32 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const grow = growOnce((g) => developMirror(g, BODY_PLAN, ARMS[cond]));
    const res = evolve({
      evaluate: (g, w, gen) =>
        life3d(g, w, {
          phenotype: grow(g), life: c.life,
          price: c.price * priceAt(gen, c.gens, 0.5, 0.9),
          foodAngle: 0.4 + (c.angle - 0.4) * priceAt(gen, c.gens, 0.2, 0.6),
        }).fitness,
      init: randomMirror,
      rng: new RNG(`E13/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 12 },
    });
    const g = res.champion;
    const test = (o = {}) =>
      overWorlds(c.tests, `E13/test/${seed}`, (rng) => {
        const r = life3d(g, rng, { phenotype: grow(g), life: c.life, foodAngle: c.angle, ...o });
        return { path: r.path, progress: r.progress, eaten: r.eaten, spent: r.spent };
      });
    const full = test();
    return {
      metrics: {
        path: full.path, progress: full.progress, eaten: full.eaten, spent: full.spent,
        progressBlind: test({ lesion: [LIGHT] }).progress,
        progressNoGravitySense: test({ lesion: [GRAVITY] }).progress,
        progressNoFeet: test({ lesion: [TOUCH, PRESSURE] }).progress,
        progressHalfG: test({ gravity: 4.9 }).progress, progressDoubleG: test({ gravity: 19.6 }).progress,
        synapses: grow(g).src.length,
      },
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]),
      genome: pack(g),
    };
  },
  primary: { kind: "between", a: "mirrored", b: "plain", metric: "progress", min: 2 },
  secondary: [
    { kind: "within", cond: "mirrored", a: "progress", b: "progressBlind", min: 0, label: "Mirrored: intact against light removed" },
    { kind: "between", a: "mirrored", b: "plain", metric: "path", min: 0, label: "Distance traveled, mirrored against plain" },
    { kind: "within", cond: "mirrored", a: "progressDoubleG", b: "progressBlind", min: 0, label: "Mirrored: double gravity against light removed" },
  ],
};

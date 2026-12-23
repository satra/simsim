import { RNG } from "../engine/rng.js";
import { BODY_PLAN, life3d } from "../engine/world3d.js";
import { evolve, priceAt } from "../engine/evolve.js";
import { LIGHT } from "../engine/senses.js";
import { developMirror, growOnce, randomMirror } from "../engine/mirror.js";
import { overWorlds, pack, range, round } from "./common.js";

const ARMS = { mirrored: { fold: true, crossing: true }, plain: { fold: false, crossing: false } };
// The brain step differs between the three worlds that score each genome, so a
// gait tied to one step cannot win. The physics step stays at or below 5 ms.
const STEPS = [{ dt: 0.01, substeps: 2 }, { dt: 0.007, substeps: 2 }, { dt: 0.004, substeps: 1 }];

export default {
  id: "E16",
  slug: "varied-steps",
  stage: 7,
  title: "Mirrored growth in 3D, with varied time steps",
  principles: ["V2", "M4", "M5"],
  question: "E13 was set aside because its best bodies exploited the 0.02 s time step. Does mirrored growth help walking and steering when no single step can be exploited?",
  hypothesis:
    "Tested at a step of 0.0025 s, which was never used in evolution, mirrored lineages gain at least 0.5 m more ground on the light in 8 s than plain lineages with the same number of genes.",
  control: "Plain growth with the same genes, worlds, and steps, light removed, and the step of 0.02 s that was exploited before.",
  rule: "If supported, mirrored bodies go on to the combined 3D population. If bodies walk but do not steer, longer evolution and a turning curriculum come first.",
  config: { seeds: 8, gens: 80, pop: 64, price: 0.05, angle: 1.2, life: 8, tests: 24 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const grow = growOnce((g) => developMirror(g, BODY_PLAN, ARMS[cond]));
    const res = evolve({
      evaluate: (g, w, gen) =>
        STEPS.reduce((s, step) => s + life3d(g, w.fork(step.dt), {
          ...step, phenotype: grow(g), life: c.life,
          price: c.price * priceAt(gen, c.gens, 0.5, 0.9),
          foodAngle: 0.4 + (c.angle - 0.4) * priceAt(gen, c.gens, 0.2, 0.6),
        }).fitness / STEPS.length, 0),
      init: randomMirror,
      rng: new RNG(`E16/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: 1, finalWorlds: 4 },
    });
    const g = res.champion;
    const test = (o) =>
      overWorlds(c.tests, `E16/test/${seed}`, (rng) => {
        const r = life3d(g, rng, { dt: 0.0025, substeps: 1, phenotype: grow(g), life: c.life, foodAngle: c.angle, ...o });
        return { path: r.path, progress: r.progress, eaten: r.eaten };
      });
    const full = test({});
    return {
      metrics: {
        ...full, progressBlind: test({ lesion: [LIGHT] }).progress,
        progressCoarse: test({ dt: 0.02, substeps: 5 }).progress, synapses: grow(g).src.length,
      },
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]),
      genome: pack(g),
    };
  },
  primary: { kind: "between", a: "mirrored", b: "plain", metric: "progress", min: 0.5 },
  secondary: [
    { kind: "within", cond: "mirrored", a: "progress", b: "progressBlind", min: 0, label: "Mirrored: intact against light removed" },
    { kind: "within", cond: "plain", a: "progress", b: "progressBlind", min: 0, label: "Plain: intact against light removed" },
    { kind: "between", a: "mirrored", b: "plain", metric: "path", min: 0, label: "Distance traveled, mirrored against plain" },
  ],
};

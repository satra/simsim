import { RNG } from "../engine/rng.js";
import { evolve, priceAt } from "../engine/evolve.js";
import { LIGHT } from "../engine/senses.js";
import { growOnce } from "../engine/mirror.js";
import { STANDARD, developShaped, randomShaped, shapedLife } from "../engine/shape.js";
import { overWorlds, pack, range, round } from "./common.js";

const ARMS = { "body and brain": { fixed: false }, "brain only": { fixed: true } };
// As in E16, three different steps score each genome, and a fourth tests it.
const STEPS = [{ dt: 0.01, substeps: 2 }, { dt: 0.007, substeps: 2 }, { dt: 0.004, substeps: 1 }];

export default {
  id: "E22",
  slug: "shape",
  stage: 7,
  title: "Genes that shape the body",
  principles: ["M4", "M5", "M6", "V2"],
  question: "Do creatures reach food better when evolution can shape the body along with the brain?",
  hypothesis:
    "Tested at a step of 0.0025 s, which was never used in evolution, lineages whose genes shape the body gain at least 0.5 m more ground on the light in 8 s than lineages with the standard four-legged body.",
  control:
    "Lineages with the same genome, mutation, and worlds, whose sixteen shape genes are read as zero. The evolved brain is also placed in the standard body, which shows how far the two depend on each other.",
  rule: "If supported, shaped bodies replace the standard one in later 3D worlds. If not, the added genes are not worth their cost at this length of evolution.",
  config: { seeds: 10, gens: 80, pop: 64, price: 0.05, angle: 1.2, life: 8, tests: 24 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const grow = growOnce((g) => developShaped(g, ARMS[cond]));
    const res = evolve({
      evaluate: (g, w, gen) =>
        STEPS.reduce((s, step) => s + shapedLife(grow(g), w.fork(step.dt), {
          ...step, life: c.life,
          price: c.price * priceAt(gen, c.gens, 0.5, 0.9),
          foodAngle: 0.4 + (c.angle - 0.4) * priceAt(gen, c.gens, 0.2, 0.6),
        }).fitness / STEPS.length, 0),
      init: randomShaped,
      rng: new RNG(`E22/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: 1, finalWorlds: 4 },
    });
    const ph = grow(res.champion);
    const test = (o, body = ph) =>
      overWorlds(c.tests, `E22/test/${seed}`, (rng) => {
        const r = shapedLife(body, rng, { dt: 0.0025, substeps: 1, life: c.life, foodAngle: c.angle, ...o });
        return { path: r.path, progress: r.progress, eaten: r.eaten, spent: r.spent };
      });
    const m = ph.shape;
    return {
      metrics: {
        ...test({}), progressBlind: test({ lesion: [LIGHT] }).progress, progressStandard: test({}, { ...ph, shape: STANDARD }).progress,
        progressCoarse: test({ dt: 0.02, substeps: 5 }).progress,
        pairs: m.legs.filter((l) => l.present).length, length: round(m.length), width: round(m.width), stiffness: round(m.stiffness), strength: round(m.strength),
        leg: round(Math.max(...m.legs.filter((l) => l.present).map((l) => l.long))), stance: round(m.stance), swing: round(m.swing), eyes: round((m.eyes * 180) / Math.PI, 1),
        synapses: ph.src.length,
      },
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]),
      genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "body and brain", b: "brain only", metric: "progress", min: 0.5 },
  secondary: [
    { kind: "within", cond: "body and brain", a: "progress", b: "progressStandard", min: 0.5, label: "Shaped: own body against the standard body with the same brain" },
    { kind: "within", cond: "body and brain", a: "progress", b: "progressBlind", min: 0.5, label: "Shaped: intact against light removed" },
    { kind: "within", cond: "brain only", a: "progress", b: "progressBlind", min: 0.5, label: "Standard: intact against light removed" },
    { kind: "between", a: "body and brain", b: "brain only", metric: "path", min: 0.5, label: "Distance traveled, shaped against standard" },
  ],
};

import { RNG } from "../engine/rng.js";
import { FLAT_PLAN, flatLife } from "../engine/flat.js";
import { evolve } from "../engine/evolve.js";
import { LIGHT } from "../engine/senses.js";
import { developMirror, growOnce, randomMirror } from "../engine/mirror.js";
import { forageTest, pack, range, round } from "./common.js";

const ARMS = {
  both: { fold: true, crossing: true },
  fold: { fold: true, crossing: false },
  crossing: { fold: false, crossing: true },
  neither: { fold: false, crossing: false },
};

export default {
  id: "E11",
  slug: "mirror",
  stage: 2,
  title: "Mirrored growth and midline crossing",
  principles: ["G1", "G3", "V2", "S8"],
  question: "In E02, grown brains wandered blind while listed brains used light. Does growing the two halves of the body alike, with a separate rule for crossing the midline, let grown brains evolve to use light?",
  hypothesis:
    "Lineages with mirrored cells and a crossing rule gather at least 3 more items per life than lineages with neither, and lose most of that when the light receptors are removed. Either change alone gives less than both.",
  control: "The same 296 genes, worlds, price, and number of evaluations with neither change, with mirrored cells only, and with the crossing rule only.",
  rule: "If supported, mirrored growth becomes the default for stages 4 to 8, and E05 is repeated with ancestors that use light.",
  config: { seeds: 10, gens: 80, pop: 64, worlds: 4, tests: 48 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const grow = growOnce((g) => developMirror(g, FLAT_PLAN, ARMS[cond]));
    const res = evolve({
      evaluate: (g, w) => flatLife(null, w, { phenotype: grow(g) }).fitness,
      init: randomMirror,
      rng: new RNG(`E11/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds },
    });
    const phenotype = grow(res.champion);
    const test = (o) => forageTest(null, `E11/test/${seed}`, { phenotype, ...o }, c.tests);
    const m = test({});
    return {
      metrics: { evolved: m.gained, spent: m.spent, blind: test({ lesion: [LIGHT] }).gained, synapses: phenotype.src.length },
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]),
      genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "both", b: "neither", metric: "evolved", min: 3 },
  secondary: [
    { kind: "within", cond: "both", a: "evolved", b: "blind", min: 0, label: "Both changes: intact against light removed" },
    { kind: "within", cond: "neither", a: "evolved", b: "blind", min: 0, label: "Neither change: intact against light removed" },
    { kind: "between", a: "both", b: "fold", metric: "evolved", min: 0, label: "Both against mirrored cells only" },
    { kind: "between", a: "both", b: "crossing", metric: "evolved", min: 0, label: "Both against crossing rule only" },
  ],
};

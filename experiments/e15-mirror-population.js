import { RNG } from "../engine/rng.js";
import { FLAT_PLAN } from "../engine/flat.js";
import { PopulationWorld } from "../engine/population.js";
import { developMirror, randomMirror } from "../engine/mirror.js";
import { ability } from "./e07-selection.js";
import { range, round } from "./common.js";

const ARMS = { mirrored: { fold: true, crossing: true }, plain: { fold: false, crossing: false } };

export default {
  id: "E15",
  slug: "mirror-population",
  stage: 6,
  title: "Open-ended competition with mirrored growth",
  principles: ["R2", "R5", "V2"],
  question: "Without a fitness function, do populations with mirrored growth become better foragers than populations with plain growth?",
  hypothesis:
    "After 1500 s from random genomes, creatures sampled from mirrored populations gather at least 2 more items in a standard test than creatures from plain populations.",
  control: "Plain growth with the same 296 genes, and a neutral shadow inside each run.",
  rule: "If supported, the combined 3D population (stage 8) starts from mirrored random genomes.",
  config: { seeds: 12, T: 1500, foodRate: 8, floor: 30, sample: 150 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const grow = (g) => developMirror(g, FLAT_PLAN, ARMS[cond]);
    const w = new PopulationWorld(new RNG(`E15/${cond}/${seed}`), { foodRate: c.foodRate, floor: c.floor, shadow: true, grow, newcomer: randomMirror });
    const series = [];
    const every = c.T * 2;
    const small = { sample: 60 };
    for (let t = 0; t < c.T * 10; t++) {
      if (t % every === 0) {
        const s = w.stats();
        const tag = `E15/series/${seed}/${t}`;
        series.push({
          t: Math.round(w.t), n: s.n, synapses: round(s.synapses, 1),
          living: ability(w.agents.map((a) => a.genome), tag, small, grow), shadow: ability(w.shadow, tag, small, grow),
        });
      }
      w.step();
    }
    const s = w.stats();
    return {
      metrics: {
        living: ability(w.agents.map((a) => a.genome), `E15/test/${seed}`, c, grow), shadow: ability(w.shadow, `E15/test/${seed}`, c, grow),
        n: s.n, lines: round(s.lines, 2), generation: round(s.gen, 1), synapses: round(s.synapses, 1),
      },
      series,
    };
  },
  primary: { kind: "between", a: "mirrored", b: "plain", metric: "living", min: 2 },
  secondary: [
    { kind: "within", cond: "mirrored", a: "living", b: "shadow", min: 0, label: "Mirrored: living against neutral shadow" },
    { kind: "within", cond: "plain", a: "living", b: "shadow", min: 0, label: "Plain: living against neutral shadow" },
  ],
};

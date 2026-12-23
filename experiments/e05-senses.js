import { RNG } from "../engine/rng.js";
import { NS, SENSES, randomGenome } from "../engine/genome.js";
import { senseGains } from "../engine/develop.js";
import { flatLife } from "../engine/flat.js";
import { evolve } from "../engine/evolve.js";
import { forageTest, mean, range, round } from "./common.js";

export default {
  id: "E05",
  slug: "senses",
  stage: 5,
  title: "Retuning the senses when the physics changes",
  principles: ["S1", "S2", "S3", "S4", "S5", "S6", "S7"],
  question: "If food stops shining and starts to sound, warm, press, roughen the ground, or bend it, does a nervous system built for light help or hinder the change?",
  hypothesis:
    "Over the 30 generations after the change, lineages that descend from light foragers gather more food than lineages that start from random genomes. Letting the sensitivities evolve helps compared with holding them fixed.",
  control: "Random starting genomes in the new world, and descendants whose six sensitivity genes cannot change.",
  rule: "If ancestry helps, later stages build senses one after another. If it hinders, they start fresh or keep several senses active from the beginning.",
  config: { seeds: 6, pre: 60, post: 30, pop: 64, worlds: 4, tests: 48 },
  jobs: (c) => range(c.seeds, 1).flatMap((seed) => range(NS - 1, 1).map((sense) => ({ cond: SENSES[sense], sense, seed }))),
  run({ cond, sense, seed }, c) {
    const ga = { pop: c.pop, worlds: c.worlds };
    const world = (k) => (g, w) => flatLife(g, w, { cues: [k] }).fitness;
    const pre = evolve({ evaluate: world(0), init: randomGenome, rng: new RNG(`E05/pre/${seed}`), ga: { ...ga, gens: c.pre } });
    const out = {};
    const curves = {};
    const gains = [];
    for (const arm of ["open", "held", "fresh"]) {
      const curve = [];
      const res = evolve({
        evaluate: world(sense),
        init: randomGenome,
        start: arm === "fresh" ? null : pre.population,
        rng: new RNG(`E05/${arm}/${cond}/${seed}`),
        ga: { ...ga, gens: c.post, frozen: arm === "held" ? ["gain", "gainAdapt"] : null },
        onGen: (gen, scored) => {
          curve.push(round(scored[0].f, 3));
          if (arm === "open") gains.push(round(Math.log(mean(scored.map((s) => senseGains(s.g)[sense]))), 3));
        },
      });
      curves[arm] = curve;
      out[arm] = forageTest(res.champion, `E05/test/${seed}`, { cues: [sense] }, c.tests).gained;
      out[arm + "Mean"] = round(mean(curve));
    }
    out.before = forageTest(pre.champion, `E05/test/${seed}`, { cues: [sense] }, c.tests).gained;
    return { metrics: out, curves, gains };
  },
  primary: { kind: "within", a: "open", b: "fresh", min: 0.5 },
  secondary: [
    { kind: "within", a: "open", b: "held", min: 0, label: "Sensitivity free against held" },
    { kind: "within", a: "openMean", b: "freshMean", min: 0, label: "Average over the 30 generations, descendants against fresh starts" },
  ],
};

import { RNG } from "../engine/rng.js";
import { NS, SENSES } from "../engine/genome.js";
import { FLAT_PLAN, flatLife } from "../engine/flat.js";
import { evolve } from "../engine/evolve.js";
import { LIGHT } from "../engine/senses.js";
import { developMirror, growOnce, randomMirror } from "../engine/mirror.js";
import { forageTest, mean, range, round } from "./common.js";

export default {
  id: "E12",
  slug: "senses-again",
  stage: 5,
  title: "Retuning the senses, with ancestors that see",
  principles: ["S1", "S2", "S3", "S4", "S5", "S6", "S7"],
  question: "E05 asked whether a nervous system built for light helps or hinders a change of signal, but its ancestors turned out to be blind wanderers. What happens when the ancestors do use light?",
  hypothesis:
    "Over the 30 generations after the change, descendants of light foragers gather at least 1 more item than lineages that start from random genomes. Letting the sensitivities evolve helps compared with holding them fixed.",
  control: "Random starting genomes in the new world, and descendants whose working sensitivities are held at the values of the best ancestor. The ancestors are tested with light removed, so that a blind ancestor is visible in the data.",
  rule: "If ancestry helps, later stages add senses one after another. If it hinders, they start fresh or keep several senses active from the beginning.",
  config: { seeds: 8, pre: 60, post: 30, pop: 64, worlds: 4, tests: 48 },
  jobs: (c) => range(c.seeds, 1).flatMap((seed) => range(NS - 1, 1).map((sense) => ({ cond: SENSES[sense], sense, seed }))),
  run({ cond, sense, seed }, c) {
    const grow = growOnce((g) => developMirror(g, FLAT_PLAN));
    const ga = { pop: c.pop, worlds: c.worlds };
    const pre = evolve({
      evaluate: (g, w) => flatLife(null, w, { phenotype: grow(g) }).fitness,
      init: randomMirror, rng: new RNG(`E12/pre/${seed}`), ga: { ...ga, gens: c.pre },
    });
    const ancestor = grow(pre.champion);
    const { gains, gainAdapt } = ancestor;
    const hold = growOnce((g) => ({ ...developMirror(g, FLAT_PLAN), gains, gainAdapt }));
    const cues = [sense];
    const test = (phenotype, o) => forageTest(null, `E12/test/${seed}`, { phenotype, ...o }, c.tests).gained;
    const out = { ancestorLight: test(ancestor, {}), ancestorBlind: test(ancestor, { lesion: [LIGHT] }), before: test(ancestor, { cues }) };
    const curves = {};
    const sens = [];
    for (const arm of ["open", "held", "fresh"]) {
      const build = arm === "held" ? hold : grow;
      const curve = [];
      const res = evolve({
        evaluate: (g, w) => flatLife(null, w, { phenotype: build(g), cues }).fitness,
        init: randomMirror,
        start: arm === "fresh" ? null : pre.population,
        rng: new RNG(`E12/${arm}/${cond}/${seed}`),
        ga: { ...ga, gens: c.post },
        onGen: (_, scored) => {
          curve.push(round(scored[0].f, 3));
          if (arm === "open") sens.push(round(Math.log(mean(scored.map((s) => grow(s.g).gains[sense]))), 3));
        },
      });
      curves[arm] = curve;
      out[arm] = test(build(res.champion), { cues });
      out[arm + "Mean"] = round(mean(curve));
    }
    return { metrics: out, curves, gains: sens };
  },
  primary: { kind: "within", a: "open", b: "fresh", min: 1 },
  secondary: [
    { kind: "within", a: "ancestorLight", b: "ancestorBlind", min: 0, label: "Ancestors in the light world: intact against light removed" },
    { kind: "within", a: "open", b: "held", min: 0, label: "Sensitivity free against held" },
    { kind: "within", a: "openMean", b: "freshMean", min: 0, label: "Average over the 30 generations, descendants against fresh starts" },
  ],
};

import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { learnItem, look, randomEye, rings, wiring } from "../engine/eye.js";
import { mean, pack, range, round } from "./common.js";

const BOTH = { activity: 0.1, wire: 0.02 };
const ARMS = {
  "no limits": {},
  "few cells": { stride: 2 },
  "dim light": { dim: 1 },
  "costly activity": { activity: BOTH.activity },
  "costly wires": { wire: BOTH.wire },
  "both costs": BOTH,
  "all limits": { ...BOTH, stride: 2, dim: 0.3 },
  "both costs, no structure": { ...BOTH, slope: 0 },
  "both costs, broad light only": { ...BOTH, need: "broad" },
  "both costs, no selection": BOTH,
};

export default {
  id: "E33",
  slug: "center-surround",
  stage: 5,
  title: "Center-surround wiring, chance or cause",
  principles: ["P3", "D3", "R5", "P2"],
  question: "Does a sheet of cells evolve center-surround wiring, which limits and which kind of world cause it, and does it help with a task it did not evolve for?",
  hypothesis:
    "When activity and long wires both cost energy and neighboring places look alike, at least half more lineages evolve center-surround wiring than lineages with the same mutations and no selection.",
  control:
    "Each limit alone, scenes in which every receptor is independent, an animal that needs only the light over a broad area, and mutation without selection. Each connection has its own gene, so no round or opposed pattern is built in. A pattern counts as center-surround when distance alone explains at least 60% of it and the opposite sign around the center adds up to at least a quarter of the center.",
  rule: "If supported, the same three checks (it recurs, it has a cause, it carries over) are applied to other wiring patterns, attention first. If chance does as well, the pattern is not used as a motif.",
  config: { seeds: 20, gens: 2000, pop: 96, repeats: 24, lessons: 50 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const o = ARMS[cond];
    const chance = cond.endsWith("no selection");
    const draws = new RNG(`E33/chance/${seed}`);
    const track = [];
    const res = evolve({
      evaluate: (g) => (chance ? draws.uniform() : look(wiring(g), o).fitness),
      init: (rng) => randomEye(rng, 0.1),
      rng: new RNG(`E33/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: 1, finalWorlds: 1, sd: 0.1 },
      onGen: (gen, scored) => {
        if (gen % 50 === 0 || gen === c.gens - 1) {
          const q = rings(wiring(scored[0].g));
          track.push([gen, round(q.round, 3), round(q.surround, 3), q.motif]);
        }
      },
    });
    const w = wiring(res.champion);
    const seen = look(w, o), shape = rings(w);
    // Learning is compared at equal output, so stronger wiring has no advantage.
    const even = w.map((v) => v / Math.sqrt(look(w).active));
    const learned = mean(range(c.repeats).map((i) => learnItem(even, new RNG(`E33/lesson/${i}`), { trials: c.lessons, rate: 0.2 })));
    return {
      metrics: {
        motif: shape.motif, round: round(shape.round), surround: round(shape.surround), seen: round(seen.seen), active: round(seen.active),
        wire: round(seen.wire), fitness: round(seen.fitness), learned: round(learned),
      },
      profile: shape.profile.map((v) => round(v, 3)), track, genome: pack(w),
    };
  },
  primary: { kind: "between", a: "both costs", b: "both costs, no selection", metric: "motif", min: 0.5 },
  secondary: [
    { kind: "between", a: "few cells", b: "no limits", metric: "motif", min: 0.5, label: "Share with the pattern, few cells against no limits" },
    { kind: "between", a: "both costs", b: "costly activity", metric: "motif", min: 0.5, label: "Share with the pattern, both costs against costly activity alone" },
    { kind: "between", a: "both costs", b: "costly wires", metric: "motif", min: 0.5, label: "Share with the pattern, both costs against costly wires alone" },
    { kind: "between", a: "both costs", b: "both costs, no structure", metric: "motif", min: 0.5, label: "Share with the pattern, scenes with structure against without" },
    { kind: "between", a: "both costs", b: "both costs, broad light only", metric: "motif", min: 0.5, label: "Share with the pattern, whole scene against broad light only" },
    { kind: "between", a: "both costs", b: "both costs, no selection", metric: "learned", min: 0.05, label: "A new task after 50 lessons, evolved against unselected wiring" },
    { kind: "between", a: "both costs", b: "costly wires", metric: "learned", min: 0.05, label: "A new task after 50 lessons, both costs against single wires" },
  ],
};

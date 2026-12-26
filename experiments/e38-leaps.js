import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { describe, developCreature, randomCreature } from "../engine/creature.js";
import { leapLife, square } from "../engine/flight.js";
import { growOnce } from "../engine/mirror.js";
import { LIGHT } from "../engine/senses.js";
import { mean, overWorlds, pack, range, round } from "./common.js";

// Density of the medium in kg per cubic meter. What matters for flight is how
// heavy a body is for the medium that its area can push. A body of 20 cm at 100
// has the same ratio as one of about 2 mm in air.
const ARMS = { "air": 1.2, "medium of 20": 20, "medium of 100": 100, "medium of 400": 400 };

export default {
  id: "E38",
  slug: "leaps",
  stage: 7,
  title: "Leaps, glides, and wings",
  principles: ["D3", "M2", "R2"],
  question: "When a creature leaps from a height and only the ground it covers before landing counts, do flat parts become wings, and does that depend on how thick the air is for its size?",
  hypothesis:
    "In a medium of 100 kg per cubic meter, which stands for an insect in air, champions cover at least 1 m more because their parts are flat than champions of the same size do in air.",
  control:
    "The value of flat parts is measured in each champion: all parts are made as thick as they are wide, with the same length and weight. Muscles are switched off to tell gliding from beating. No gene says wing, and nothing rewards flat parts or time in the air. Champions are tested at half the time step used in evolution.",
  rule: "If supported, the height is raised and energy gets a price, to see whether gliders turn into flyers. If flat parts are of no use in any medium, the growth rules may not reach them, and wings are placed by hand to check the physics.",
  config: { seeds: 8, gens: 80, pop: 64, angle: 0.4, tests: 12 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const medium = ARMS[cond];
    const grow = growOnce(developCreature);
    const res = evolve({
      evaluate: (g, w, gen) => mean([1, -1].map((side) => leapLife(grow(g), w, { medium, side, foodAngle: c.angle, substeps: side > 0 === gen % 2 > 0 ? 7 : 10 }).fitness)),
      init: randomCreature,
      rng: new RNG(`E38/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: 1, finalWorlds: 3 },
    });
    const ph = developCreature(res.champion);
    const test = (body, o = {}) => overWorlds(c.tests, `E38/test/${seed}`, (rng, i) => {
      const r = leapLife(body, rng, { medium, side: i % 2 ? 1 : -1, foodAngle: c.angle, substeps: 16, ...o });
      return { gained: r.gained, time: r.time, slope: r.slope };
    });
    const full = test(ph);
    const thick = test(square(res.champion, {}, true)).gained;
    const { flat, ...form } = describe(ph);
    return {
      metrics: {
        ...full, thick, wing: round(full.gained - thick), limp: test(ph, { limp: true }).gained, blind: test(ph, { lesion: [LIGHT] }).gained, coarse: test(ph, { substeps: 8 }).gained,
        ...Object.fromEntries(Object.entries(form).map(([k, v]) => [k, round(v, 3)])),
        // How far parts are from square, whichever way they are turned. 1 is square.
        flatness: round(Math.exp(mean(ph.parts.map((p) => Math.abs(Math.log(p.width / p.thickness))))), 2),
      },
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]), genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "medium of 100", b: "air", metric: "wing", min: 1 },
  secondary: [
    { kind: "between", a: "medium of 100", b: "air", metric: "gained", min: 1, label: "Ground covered, medium of 100 against air" },
    { kind: "within", cond: "medium of 100", a: "gained", b: "limp", min: 1, label: "Medium of 100: with muscles against without" },
    { kind: "within", cond: "medium of 20", a: "gained", b: "limp", min: 1, label: "Medium of 20: with muscles against without" },
    { kind: "between", a: "medium of 100", b: "air", metric: "flatness", min: 0.5, label: "Width over thickness of the parts, medium of 100 against air" },
  ],
};

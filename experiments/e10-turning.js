import { RNG } from "../engine/rng.js";
import { randomGenome } from "../engine/genome.js";
import { develop } from "../engine/develop.js";
import { BODY_PLAN, World3D, life3d } from "../engine/world3d.js";
import { evolve } from "../engine/evolve.js";
import { LIGHT } from "../engine/senses.js";
import { overWorlds, pack, range, round } from "./common.js";

// One life with the first item at a fixed angle from the heading.
function turnLife(genome, rng, angle, c, o = {}) {
  const w = new World3D(genome, rng, { foodDist: c.dist, foodAngle: 2, price: 0, ...o });
  w.food = [w.c[0] + c.dist * Math.cos(angle), w.c[1] + c.dist * Math.sin(angle), w.food[2]];
  w.dist = c.dist;
  const steps = Math.round(c.life / w.o.dt);
  for (let t = 0; t < steps; t++) {
    w.step();
    if (!Number.isFinite(w.c[0])) return { fitness: -5, progress: 0, eaten: 0 };
  }
  return { fitness: w.eaten + 0.25 * w.progress, progress: w.progress, eaten: w.eaten };
}

export default {
  id: "E10",
  slug: "turning",
  stage: 7,
  title: "Turning toward light in 3D",
  principles: ["M4", "M5", "S2", "V5"],
  question: "Does steering evolve in the 3D body when every genome must reach light on both sides?",
  hypothesis:
    "With food always ahead, walking blind already earns about 80% of the gain, so sight has little value. When each genome is tested at two angles on each side, evolved bodies gain at least 0.5 m more ground on the light with sight than without it.",
  control: "The same evolved bodies with the light receptors removed. E08 is the comparison schedule, with food within 70 degrees of the heading.",
  rule: "If supported, the 3D stages use even angles. If only some lineages steer, their circuits are compared with those that do not.",
  config: { seeds: 8, gait: 25, gens: 130, pop: 80, life: 8, dist: 3, angles: [-1.8, -0.9, 0.9, 1.8], tests: 12 },
  jobs: (c) => range(c.seeds, 1).map((seed) => ({ cond: "evolved", seed })),
  run({ seed }, c) {
    const res = evolve({
      // First a gait with food ahead, then the same four angles for everyone.
      evaluate: (g, w, gen) =>
        gen < c.gait
          ? life3d(g, w, { life: c.life, foodAngle: 0.4, price: 0 }).fitness
          : c.angles.reduce((s, a) => s + turnLife(g, w.fork(a), a, c).fitness / c.angles.length, 0),
      init: randomGenome,
      rng: new RNG(`E10/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: 1, finalWorlds: 6 },
    });
    const g = res.champion;
    const at = (a, o) => overWorlds(c.tests, `E10/test/${seed}/${a}`, (rng) => ({ p: turnLife(g, rng, a, c, o).progress })).p;
    const see = c.angles.map((a) => at(a));
    const blind = c.angles.map((a) => at(a, { lesion: [LIGHT] }));
    const avg = (v) => round(v.reduce((s, x) => s + x, 0) / v.length);
    return {
      metrics: { see: avg(see), blind: avg(blind), worstSide: round(Math.min((see[0] + see[1]) / 2, (see[2] + see[3]) / 2)), synapses: develop(g, BODY_PLAN).src.length },
      see, blind,
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]),
      genome: pack(g),
    };
  },
  primary: { kind: "within", a: "see", b: "blind", min: 0.5 },
};

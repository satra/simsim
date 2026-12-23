import { RNG } from "../engine/rng.js";
import { randomGenome, shuffleGenome } from "../engine/genome.js";
import { develop } from "../engine/develop.js";
import { BODY_PLAN, life3d } from "../engine/world3d.js";
import { evolve, priceAt } from "../engine/evolve.js";
import { GRAVITY, LIGHT, PRESSURE, TOUCH } from "../engine/senses.js";
import { overWorlds, pack, range, round } from "./common.js";

export default {
  id: "E08",
  slug: "steering",
  stage: 7,
  title: "Walking and steering in 3D",
  principles: ["M1", "M2", "M3", "M4", "M5", "M6", "S6"],
  question: "Can a grown nervous system move a soft four-legged body with gravity and friction, and does it steer by light?",
  hypothesis:
    "Evolved bodies cover at least 2 m more in 8 s than bodies with shuffled genomes, and they gain more ground on the light with sight than without it.",
  control: "Shuffled genomes, all senses cut (rhythm generated inside the network only), each sense removed in turn, and gravity at half and double strength.",
  rule: "Walking without steering counts as a partial result: the log records it, and the next step is a curriculum for turning, not a larger body.",
  config: { seeds: 8, gens: 100, pop: 64, worlds: 3, price: 0.05, angle: 1.2, life: 8, tests: 32 },
  jobs: (c) => range(c.seeds, 1).map((seed) => ({ cond: "evolved", seed })),
  run({ seed }, c) {
    const res = evolve({
      evaluate: (g, w, gen) =>
        life3d(g, w, {
          life: c.life,
          price: c.price * priceAt(gen, c.gens, 0.5, 0.9),
          foodAngle: 0.4 + (c.angle - 0.4) * priceAt(gen, c.gens, 0.2, 0.6),
        }).fitness,
      init: randomGenome,
      rng: new RNG(`E08/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 12 },
    });
    const test = (g, o = {}) =>
      overWorlds(c.tests, `E08/test/${seed}`, (rng) => {
        const r = life3d(g, rng, { life: c.life, foodAngle: c.angle, ...o });
        return { path: r.path, progress: r.progress, eaten: r.eaten, spent: r.spent };
      });
    const g = res.champion;
    const full = test(g);
    const shuffled = test(shuffleGenome(g, new RNG(`E08/shuffle/${seed}`)));
    const blind = test(g, { lesion: [LIGHT] });
    const cut = test(g, { cut: true });
    return {
      metrics: {
        path: full.path, pathShuffled: shuffled.path, pathCut: cut.path,
        progress: full.progress, progressBlind: blind.progress, progressCut: cut.progress,
        progressNoGravitySense: test(g, { lesion: [GRAVITY] }).progress,
        progressNoFeet: test(g, { lesion: [TOUCH, PRESSURE] }).progress,
        pathHalfG: test(g, { gravity: 4.9 }).path, pathDoubleG: test(g, { gravity: 19.6 }).path,
        eaten: full.eaten, synapses: develop(g, BODY_PLAN).src.length,
      },
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]),
      genome: pack(g),
    };
  },
  primary: { kind: "within", a: "path", b: "pathShuffled", min: 2 },
  secondary: [
    { kind: "within", a: "progress", b: "progressBlind", min: 0, label: "Ground gained on the light, with sight against without" },
    { kind: "within", a: "pathCut", b: "pathShuffled", min: 0, label: "Distance with every sense cut, against shuffled genomes" },
  ],
};

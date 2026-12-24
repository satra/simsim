import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { growOnce } from "../engine/mirror.js";
import { TISSUE_SIZE, developBody, sheetMemory } from "../engine/tissue.js";
import { onset } from "./memory-common.js";
import { mean, pack, range, round } from "./common.js";

const TASKS = {
  react: { trials: 16 },
  hold1: { trials: 16, delay: 1 },
  hold4: { trials: 12, delay: 4 },
  learn: { trials: 32, learn: true },
};

export default {
  id: "E28",
  slug: "sheet-memory",
  stage: 0,
  title: "Memory without neurons",
  principles: ["R7", "R1", "C2"],
  question: "Can a body without neurons hold a cue, or learn what it means, and how soon does that evolve?",
  hypothesis:
    "Reactions that feed back on themselves can hold a cue for 4 s without neurons. Clearing the substances halfway through the delay lowers the score by at least 0.5.",
  control: "Clearing every substance halfway through the delay. In the learning task, taste with a random sign. The react task needs no memory.",
  rule: "If holding and learning both evolve here, memory is dated before neurons, and the brain experiments are read as a comparison and not as an origin.",
  config: { seeds: 10, gens: 80, pop: 96, worlds: 6, tests: 100, track: 24, level: 0.25 },
  jobs: (c) => Object.keys(TASKS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const task = TASKS[cond];
    const develop = (g) => developBody(g, { nerves: false });
    const grow = growOnce(develop);
    const probe = [];
    const score = (ph, n, tag, o = {}) => round(mean(range(n).map((i) => sheetMemory(ph, new RNG(`E28/${tag}/${seed}#${i}`), { ...task, ...o }).score)));
    const res = evolve({
      evaluate: (g, w) => sheetMemory(grow(g), w, task).fitness,
      init: (rng) => Float64Array.from({ length: TISSUE_SIZE }, () => 0.8 * rng.normal()),
      rng: new RNG(`E28/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 48 },
      onGen: (gen, scored) => probe.push(score(develop(scored[0].g), c.track, `probe/${gen}`)),
    });
    const ph = grow(res.champion);
    const first = onset(probe, c.level);
    return {
      metrics: {
        intact: score(ph, c.tests, "test"), cleared: score(ph, c.tests, "test", { erase: true }), scrambled: score(ph, c.tests, "test", { scramble: true }),
        fine: score(ph, c.tests / 2, "test", { dt: 0.0125 }), onset: first, reached: first < c.gens ? 1 : 0, start: probe[0],
      },
      probe, genome: pack(res.champion),
    };
  },
  primary: { kind: "within", cond: "hold4", a: "intact", b: "cleared", min: 0.5 },
  secondary: [
    { kind: "within", cond: "hold1", a: "intact", b: "cleared", min: 0.5, label: "Hold 1 s: intact against substances cleared" },
    { kind: "within", cond: "learn", a: "intact", b: "scrambled", min: 0.1, label: "Learn: true taste against scrambled taste" },
    { kind: "between", a: "learn", b: "hold4", metric: "onset", min: 5, label: "Generations to appear, learn against hold 4 s" },
  ],
};

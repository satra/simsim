import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { describe } from "../engine/creature.js";
import { DENSITY } from "../engine/growth.js";
import { growOnce } from "../engine/mirror.js";
import { developSunlit, randomSunlit, sunlitLife } from "../engine/sunlit.js";
import { mean, overWorlds, pack, range, round } from "./common.js";

const STRONG = 2000, WEAK = 600; // watts that a square meter of pure leaf takes in
const ARMS = {
  "food": { sun: 0, food: true },
  "sunlight": { sun: STRONG, food: false },
  "food and sunlight": { sun: STRONG, food: true },
  "food and weak sunlight": { sun: WEAK, food: true },
};
const part = (x, from, to) => Math.max(0, Math.min(1, (x - from) / (to - from)));

export default {
  id: "E43",
  slug: "shape-and-source",
  stage: 7,
  title: "The source of energy and the shape of a body",
  principles: ["R2", "R7", "M6"],
  question: "Does the source of energy decide what a body looks like and whether it moves, when shape, muscles, and leaves are all left to evolution?",
  hypothesis:
    "Bodies that evolve on sunlight cover at least 1.65 times as much ground for their volume as bodies that evolve on food. In natural log units, the difference is at least 0.5.",
  control:
    "The same genes, prices, and physics with food as the only source. Sunlight falls straight down, parts shade each other, and no gene or rule says that a leaf is flat or that a plant stands still. Ground covered is divided by volume to the power of two thirds, so that size alone does not count. Two further groups have both sources, with strong or weak sunlight.",
  rule: "If supported, creatures with both sources are put into one world where they compete, shade, and eat each other. If not, the range of shapes that growth can reach is widened first.",
  config: { seeds: 6, gens: 50, pop: 64, angle: 0.8, life: 6, tests: 12 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const world = ARMS[cond];
    const grow = growOnce((g) => developSunlit(g));
    const res = evolve({
      evaluate: (g, w, gen) => mean([1, -1].map((side) => sunlitLife(grow(g), w, {
        ...world, side, life: c.life, foodAngle: c.angle, price: part(gen / c.gens, 0.5, 0.8), substeps: side > 0 === gen % 2 > 0 ? 4 : 6,
      }).fitness)),
      init: randomSunlit,
      rng: new RNG(`E43/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: 1, finalWorlds: 3 },
    });
    const ph = developSunlit(res.champion);
    const test = (body, o) => overWorlds(c.tests, `E43/test/${seed}`, (rng, i) => {
      const { broke, ...r } = sunlitLife(body, rng, { ...world, life: 8, foodAngle: c.angle, side: i % 2 ? 1 : -1, substeps: 12, ...o });
      return r;
    });
    const full = test(ph, {});
    const { mass, parts, pairs, flat } = describe(ph);
    const spread = full.area / (mass / DENSITY) ** (2 / 3);
    return {
      metrics: {
        ...full, leaf: round(ph.leaf, 3), mass: round(mass, 3), parts, pairs, flat: flat === null ? null : round(flat, 3), spread: round(spread), logSpread: round(Math.log(spread)),
        // The same shape, put to each of the two uses with all of its tissue.
        asLeaf: test({ ...ph, leaf: 1 }, { sun: STRONG, food: false }).fitness, asEater: test({ ...ph, leaf: 0 }, { sun: 0, food: true }).fitness,
      },
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]), genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "sunlight", b: "food", metric: "logSpread", min: 0.5 },
  secondary: [
    { kind: "between", a: "food", b: "sunlight", metric: "path", min: 0.5, label: "Ground traveled in 8 s, bodies on food against bodies on sunlight" },
    { kind: "between", a: "sunlight", b: "food", metric: "asLeaf", min: 0.2, label: "Energy earned from sunlight by the same shapes, all leaf" },
    { kind: "between", a: "food", b: "sunlight", metric: "asEater", min: 0.2, label: "Energy earned from food by the same shapes, all gut" },
    { kind: "between", a: "food and sunlight", b: "food and weak sunlight", metric: "leaf", min: 0.3, label: "Share of leaf with both sources, strong against weak sunlight" },
  ],
};

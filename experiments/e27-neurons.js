import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { growOnce } from "../engine/mirror.js";
import { LIGHT } from "../engine/senses.js";
import { NERVE_GENE, bodyLife, developBody, randomBody } from "../engine/tissue.js";
import { overWorlds, pack, range, round } from "./common.js";

// Rows of cells between receptors and effectors. At 0 they are neighbors.
const REACH = { beside: 0, "one row": 1, "three rows": 3 };
const NERVES = { without: { nerves: false }, "may add": {}, with: { nerves: true } };
const FREE = "may add";

export default {
  id: "E27",
  slug: "neurons",
  stage: 0,
  title: "Control before neurons",
  principles: ["R7", "R1", "P1", "N3", "S8"],
  question: "How well can a body control itself with receptors, effectors, and diffusing substances alone, and when do neurons pay for themselves?",
  hypothesis:
    "Neurons pay when the signal has to travel. With three rows of cells between receptors and effectors, lineages with neurons gather at least 2 more items per life than lineages without them. With receptors beside the effectors, they do not.",
  control:
    "The same body, senses, worlds, and prices with and without neurons. A third group starts without neurons and can add them from generation 30 on by changing one gene, with the usual price of a brain. Light removed shows how much of the foraging is guided.",
  rule: "Where bodies without neurons do as well, later results on simple tasks are no longer credited to neurons. Where neurons pay but are not added, a more gradual origin is built next.",
  config: { seeds: 8, gens: 80, pop: 64, worlds: 4, calm: 30, tests: 48 },
  jobs: (c) => Object.keys(REACH).flatMap((r) => Object.keys(NERVES).flatMap((n) => range(c.seeds, 1).map((seed) => ({ cond: `${r}, ${n}`, seed })))),
  run({ cond, seed }, c) {
    const [r, n] = cond.split(", ");
    const reach = REACH[r];
    const grow = growOnce((g) => developBody(g, NERVES[n]));
    const early = growOnce((g) => developBody(g, { nerves: false }));
    const share = [];
    let k = 0;
    const res = evolve({
      // Worlds alternate between two time steps, so neither can be exploited.
      evaluate: (g, w, gen) => bodyLife((n === FREE && gen < c.calm ? early : grow)(g), w, { reach, dt: k++ % 2 ? 0.05 : 0.025 }).fitness,
      init: randomBody,
      rng: new RNG(`E27/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds },
      onGen: (gen, scored) => share.push(round(scored.filter(({ g }) => g[NERVE_GENE] > 0).length / scored.length, 3)),
    });
    const ph = grow(res.champion);
    const test = (o) => overWorlds(c.tests, `E27/test/${seed}`, (rng) => {
      const { gained, spent, neural } = bodyLife(ph, rng, { reach, dt: 0.0125, ...o });
      return { gained, spent, neural };
    });
    const full = test({});
    return {
      metrics: {
        items: full.gained, spent: full.spent, neural: full.neural, blind: test({ lesion: [LIGHT] }).gained, muted: test({ mute: "nerves" }).gained, coarse: test({ dt: 0.05 }).gained,
        nerves: n === FREE ? share[share.length - 1] : n === "with" ? 1 : 0, champion: ph.nerves ? 1 : 0,
      },
      share, history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]), genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "three rows, with", b: "three rows, without", metric: "items", min: 2 },
  secondary: [
    { kind: "between", a: "beside, with", b: "beside, without", metric: "items", min: 2, label: "Items, receptors beside effectors: with neurons against without" },
    { kind: "between", a: "one row, with", b: "one row, without", metric: "items", min: 2, label: "Items, one row between: with neurons against without" },
    { kind: "within", cond: "beside, without", a: "items", b: "blind", min: 2, label: "No neurons, receptors beside effectors: intact against light removed" },
    { kind: "within", cond: "three rows, with", a: "items", b: "muted", min: 2, label: "Three rows, with neurons: intact against neurons silenced" },
    { kind: "between", a: "three rows, may add", b: "beside, may add", metric: "nerves", min: 0.3, label: "Share of bodies that added neurons, three rows against beside" },
  ],
};

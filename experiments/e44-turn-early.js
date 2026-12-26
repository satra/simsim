import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { creatureLife, describe, developCreature, randomCreature } from "../engine/creature.js";
import { growOnce } from "../engine/mirror.js";
import { LIGHT } from "../engine/senses.js";
import { mean, overWorlds, pack, range, round } from "./common.js";

const ARMS = { "at the side from the start": false, "ahead first, at the side later": true };

export default {
  id: "E44",
  slug: "turn-early",
  stage: 7,
  title: "The need to turn, early or late",
  principles: ["R2", "V2", "M4"],
  question: "Do jointed bodies turn toward food more often when they need to turn from the first generation than when they learn to go straight first?",
  hypothesis: "Lineages with food at the side from the first generation gain at least 0.5 m more on it in 8 s than lineages whose food lies nearly ahead at first and moves to the side in the second half of evolution.",
  control: "The same genes, bodies, muscle beat, and number of generations, and the same final task. The late schedule is that of E36, where no lineage of this kind steered. The early one is that of E41, where most did. The two were not compared within one experiment before.",
  rule: "If supported, later runs with grown bodies start with the full task. If not, the difference between E36 and E41 is put down to chance or to the length of evolution.",
  config: { seeds: 10, gens: 60, pop: 64, angle: 1.2, life: 6, tests: 16 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const develop = (g) => developCreature(g, { limb: 8 });
    const grow = growOnce(develop);
    const angle = (gen) => (ARMS[cond] ? 0.4 + (c.angle - 0.4) * Math.max(0, Math.min(1, (gen / c.gens - 0.4) / 0.5)) : c.angle);
    const res = evolve({
      evaluate: (g, w, gen) => mean([1, -1].map((side) => creatureLife(grow(g), w, {
        rhythm: true, side, price: 0, life: c.life, foodAngle: angle(gen), substeps: side > 0 === gen % 2 > 0 ? 4 : 6,
      }).fitness)),
      init: randomCreature,
      rng: new RNG(`E44/${seed}`), // both schedules start from the same founders
      ga: { gens: c.gens, pop: c.pop, worlds: 1, finalWorlds: 3 },
    });
    const ph = develop(res.champion);
    const test = (o) => overWorlds(c.tests, `E44/test/${seed}`, (rng, i) => {
      const r = creatureLife(ph, rng, { rhythm: true, price: 0, life: 8, foodAngle: c.angle, side: i % 2 ? 1 : -1, substeps: 16, ...o });
      return { path: r.path, progress: r.progress, eaten: r.eaten };
    });
    const full = test({});
    const blind = test({ lesion: [LIGHT] }).progress;
    return {
      metrics: {
        ...full, progressBlind: blind, byLight: round(full.progress - blind), steers: full.progress - blind >= 0.5 ? 1 : 0, coarse: test({ substeps: 4 }).progress,
        ...Object.fromEntries(Object.entries(describe(ph)).map(([k, v]) => [k, v === null ? null : round(v, 3)])),
      },
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]), genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "at the side from the start", b: "ahead first, at the side later", metric: "progress", min: 0.5 },
  secondary: [
    { kind: "between", a: "at the side from the start", b: "ahead first, at the side later", metric: "byLight", min: 0.5, label: "Ground gained because of light" },
    { kind: "between", a: "at the side from the start", b: "ahead first, at the side later", metric: "steers", min: 0.3, label: "Share of lineages that gain at least 0.5 m by light" },
    { kind: "between", a: "ahead first, at the side later", b: "at the side from the start", metric: "path", min: 0.5, label: "Ground covered, late against early" },
  ],
};

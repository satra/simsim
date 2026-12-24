import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { growOnce } from "../engine/mirror.js";
import { LIGHT } from "../engine/senses.js";
import { developProcess, processLife, randomProcess } from "../engine/process.js";
import { mean, overWorlds, pack, range, round } from "./common.js";

// The effectors move back over generations, from beside the receptors to three
// rows away, or sit three rows away from the start.
const lengthen = (part) => 3 * Math.max(0, Math.min(1, (part - 0.2) / 0.5));
const ARMS = {
  "growing body, without": { reach: lengthen, grow: false },
  "growing body, may grow": { reach: lengthen, grow: true },
  "long body, may grow": { reach: () => 3, grow: true },
  "long body, long at first": { reach: () => 3, grow: true, length: "any" },
  "short body, may grow": { reach: () => 0, grow: true },
};
const LONG = 1; // rows. A process this long reaches past its neighbors

export default {
  id: "E31",
  slug: "first-neurons",
  stage: 0,
  title: "A gradual origin of neurons",
  principles: ["R1", "R7", "P1", "D3"],
  question: "Do cells evolve long processes that carry signals across the body when the body itself becomes longer over generations?",
  hypothesis:
    "When effectors move from beside the receptors to three rows away over generations, lineages that can grow a process, and start with none, end up gathering at least 2 more items per life than lineages that cannot.",
  control:
    "The same bodies without the ability to grow a process, bodies that are long from the first generation, with and without long processes at first, and short bodies, where a process has nothing to add. Every row of length costs energy. Cutting the process at the end shows what it carries.",
  rule: "If supported, the first neuron is a cell that grows longer, and networks are built from such cells next. If only the group that starts long gains, the first step has to pay for another reason, and that reason is looked for.",
  config: { seeds: 10, gens: 100, pop: 96, worlds: 4, tests: 48 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const { reach, grow: can, length } = ARMS[cond];
    const develop = (g) => developProcess(g, { grow: can });
    const grow = growOnce(develop);
    const lengths = [];
    let k = 0;
    const res = evolve({
      evaluate: (g, w, gen) => processLife(grow(g), w, { reach: reach(gen / c.gens), dt: k++ % 2 ? 0.05 : 0.025 }).fitness,
      init: (rng) => randomProcess(rng, length ? { length } : {}),
      rng: new RNG(`E31/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds },
      onGen: (gen, scored) => lengths.push(round(mean(scored.map(({ g }) => develop(g).length)), 2)),
    });
    const ph = develop(res.champion);
    const test = (o) => overWorlds(c.tests, `E31/test/${seed}`, (rng) => {
      const { gained, spent } = processLife(ph, rng, { reach: reach(1), dt: 0.0125, ...o });
      return { gained, spent };
    });
    const full = test({});
    const last = lengths[lengths.length - 1];
    return {
      metrics: { items: full.gained, spent: full.spent, cut: test({ cut: true }).gained, blind: test({ lesion: [LIGHT] }).gained, coarse: test({ dt: 0.05 }).gained, length: last, long: last >= LONG ? 1 : 0 },
      lengths, history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]), genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "growing body, may grow", b: "growing body, without", metric: "items", min: 2 },
  secondary: [
    { kind: "between", a: "growing body, may grow", b: "short body, may grow", metric: "length", min: 1, label: "Length of the process in rows, growing body against short body" },
    { kind: "within", cond: "growing body, may grow", a: "items", b: "cut", min: 2, label: "Growing body: intact against process cut" },
    { kind: "between", a: "growing body, may grow", b: "long body, may grow", metric: "items", min: 2, label: "Items, body that grew longer against body long from the start" },
    { kind: "between", a: "long body, long at first", b: "long body, may grow", metric: "items", min: 2, label: "Items in a long body, long processes at first against none" },
  ],
};

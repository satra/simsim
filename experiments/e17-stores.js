import { ARMS, erased, evolveMemory, kept, settle } from "./memory-common.js";
import { range } from "./common.js";

const SILENCES = [0.5, 2, 8, 32];

export default {
  id: "E17",
  slug: "stores",
  stage: 4,
  title: "Where a memory is kept",
  principles: ["L1", "L2", "L3", "V5"],
  question: "Is a learned choice kept in ongoing activity, in short-lived fatigue, in a lasting change inside cells, or in synapses?",
  hypothesis:
    "When all four stores are available and life has silent periods of 8 s, evolution comes to rely on synapses. Erasing synaptic change before every trial leaves a score at least 0.1 lower than erasing activity does.",
  control:
    "Lineages without lasting change in cells, without synaptic change, and without either. Each store is erased alone in the evolved brain. Taste with a random sign shows how much of a score is learned.",
  rule: "The store that carries the memory becomes the default for later stages. If activity is enough, lasting change is added only where a task needs it.",
  config: { seeds: 10, gens: 90, pop: 96, worlds: 6, trials: 32, pauses: 3, silence: 8, calm: 40, tests: 100 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const world = (gen) => ({ trials: c.trials, silence: c.silence, pauses: gen < c.calm ? 0 : c.pauses });
    const run = evolveMemory(`E17/${cond}`, seed, { brain: ARMS[cond], world, ga: { gens: c.gens, pop: c.pop, worlds: c.worlds }, tests: c.tests });
    const { score } = run;
    const keep = SILENCES.map((D) => [D, kept(run, `E17/${cond}`, seed, D, 2 * c.tests)]);
    return {
      metrics: {
        intact: score(), scrambled: score({ tasteScramble: true }), ...erased(score),
        only_lasting: score({ erase: ["activity", "fatigue"] }), kept8: keep[2][1], kept32: keep[3][1],
        ...settle(run, `E17/${cond}`, seed), fine: score({ dt: 0.0125 }, c.tests / 2), synapses: run.ph.src.length,
      },
      keep, history: run.history, genome: run.genome,
    };
  },
  primary: { kind: "within", cond: "both", a: "no_activity", b: "no_synapses", min: 0.1 },
  secondary: [
    { kind: "within", cond: "fixed", a: "intact", b: "scrambled", min: 0.1, label: "Neither lasting store: intact against scrambled taste" },
    { kind: "within", cond: "fixed", a: "intact", b: "no_activity", min: 0.1, label: "Neither lasting store: intact against activity erased" },
    { kind: "within", cond: "fixed", a: "intact", b: "no_fatigue", min: 0.1, label: "Neither lasting store: intact against fatigue erased" },
    { kind: "within", cond: "cells", a: "intact", b: "no_cells", min: 0.1, label: "Cells only: intact against cell change erased" },
    { kind: "within", cond: "synapses", a: "intact", b: "no_synapses", min: 0.1, label: "Synapses only: intact against synaptic change erased" },
    { kind: "between", a: "synapses", b: "fixed", metric: "intact", min: 0.1, label: "Score, synapses only against neither" },
    { kind: "between", a: "cells", b: "fixed", metric: "intact", min: 0.1, label: "Score, cells only against neither" },
    { kind: "between", a: "both", b: "fixed", metric: "kept32", min: 0.1, label: "Kept through 32 s of silence, all stores against neither" },
  ],
};

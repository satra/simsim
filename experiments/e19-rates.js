import { ARMS, erased, evolveMemory } from "./memory-common.js";
import { range } from "./common.js";

// How often the meaning of the cues changes. Evolution can follow slow change
// with genes, and fast change leaves nothing to learn.
const RATES = {
  never: () => ({ meaning: 0, reversal: false }),
  "20 generations": (gen) => ({ meaning: Math.floor(gen / 20) % 2, reversal: false }),
  "3 generations": (gen) => ({ meaning: Math.floor(gen / 3) % 2, reversal: false }),
  "each life": () => ({ meaning: "drawn", reversal: false }),
  "8 trials": () => ({ meaning: "drawn", reversal: false, swapEvery: 8 }),
  "each trial": () => ({ meaning: "drawn", reversal: false, swapEvery: 1 }),
};

export default {
  id: "E19",
  slug: "rates",
  stage: 4,
  title: "Learning across rates of change",
  principles: ["R3", "L2"],
  question: "How fast must a world change before learning within a life evolves, and how fast is too fast?",
  hypothesis:
    "Learning evolves when meanings change once per life, and hardly at all when they never change or change on every trial. The part of the score that depends on true taste is at least 0.2 higher with change in each life than with no change.",
  control: "Taste with a random sign in the evolved brain. What remains of the score is inherited.",
  rule: "Later worlds change at the rates at which learning paid.",
  config: { seeds: 8, gens: 80, pop: 96, worlds: 6, trials: 32, tests: 100 },
  jobs: (c) => Object.keys(RATES).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const world = (gen) => ({ trials: c.trials, ...RATES[cond](Math.min(gen, c.gens - 1)) });
    const run = evolveMemory(`E19/${cond}`, seed, { brain: ARMS.both, world, ga: { gens: c.gens, pop: c.pop, worlds: c.worlds }, tests: c.tests });
    const intact = run.score();
    const scrambled = run.score({ tasteScramble: true });
    return {
      metrics: { intact, scrambled, learned: Math.round(1e4 * (intact - scrambled)) / 1e4, ...erased(run.score), fine: run.score({ dt: 0.0125 }, c.tests / 2), synapses: run.ph.src.length },
      history: run.history, genome: run.genome,
    };
  },
  primary: { kind: "between", a: "each life", b: "never", metric: "learned", min: 0.2 },
  secondary: [
    { kind: "between", a: "each life", b: "each trial", metric: "learned", min: 0.2, label: "Learned part, change in each life against each trial" },
    { kind: "between", a: "each life", b: "20 generations", metric: "learned", min: 0.2, label: "Learned part, change in each life against every 20 generations" },
    { kind: "between", a: "8 trials", b: "each life", metric: "learned", min: 0.2, label: "Learned part, change every 8 trials against each life" },
    { kind: "between", a: "never", b: "3 generations", metric: "scrambled", min: 0.2, label: "Inherited part, no change against every 3 generations" },
  ],
};

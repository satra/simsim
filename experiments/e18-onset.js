import { ARMS, erased, evolveMemory, onset } from "./memory-common.js";
import { range } from "./common.js";

// Each task asks for a little more memory than the one before it.
const TASKS = {
  react: { meaning: 0, reversal: false, trials: 16 },
  hold1: { meaning: 0, reversal: false, trials: 16, delay: 1 },
  hold4: { meaning: 0, reversal: false, trials: 12, delay: 4 },
  learn: { meaning: "drawn", reversal: true, trials: 32 },
  keep: { meaning: "drawn", reversal: true, trials: 32, pauses: 3, silence: 8 },
};

export default {
  id: "E18",
  slug: "onset",
  stage: 4,
  title: "When memory first appears",
  principles: ["C2", "L1", "R3"],
  question: "In which order do kinds of memory appear over generations, and how long does each one take?",
  hypothesis:
    "Holding a cue for one second after it has gone appears at least 5 generations before learning what a cue means, because activity that outlasts its input already exists in random networks.",
  control: "The react task has the same bodies and cues and needs no memory. Every task starts from new random genomes with all four stores available.",
  rule: "The hardest task that most lineages solve sets the memory demand of later worlds.",
  config: { seeds: 10, gens: 80, pop: 96, worlds: 6, tests: 100, track: 24, level: 0.25 },
  jobs: (c) => Object.keys(TASKS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const run = evolveMemory(`E18/${cond}`, seed, { brain: ARMS.both, world: TASKS[cond], ga: { gens: c.gens, pop: c.pop, worlds: c.worlds }, track: c.track, tests: c.tests });
    const { score, probe } = run;
    const first = onset(probe, c.level);
    return {
      metrics: { onset: first, reached: first < c.gens ? 1 : 0, start: probe[0], intact: score(), ...erased(score), fine: score({ dt: 0.0125 }, c.tests / 2), synapses: run.ph.src.length },
      probe, genome: run.genome,
    };
  },
  primary: { kind: "between", a: "learn", b: "hold1", metric: "onset", min: 5 },
  secondary: [
    { kind: "between", a: "hold1", b: "react", metric: "onset", min: 5, label: "Generations to appear, hold 1 s against react" },
    { kind: "between", a: "hold4", b: "hold1", metric: "onset", min: 5, label: "Generations to appear, hold 4 s against hold 1 s" },
    { kind: "between", a: "keep", b: "learn", metric: "onset", min: 5, label: "Generations to appear, keep through silence against learn" },
    { kind: "within", cond: "hold1", a: "intact", b: "no_activity", min: 0.1, label: "Hold 1 s: intact against activity erased between trials" },
    { kind: "within", cond: "learn", a: "no_activity", b: "no_synapses", min: 0.1, label: "Learn: activity erased against synaptic change erased" },
    { kind: "within", cond: "keep", a: "no_activity", b: "no_synapses", min: 0.1, label: "Keep: activity erased against synaptic change erased" },
  ],
};

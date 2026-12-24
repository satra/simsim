import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { growOnce } from "../engine/mirror.js";
import { NS } from "../engine/genome.js";
import { Receptors } from "../engine/senses.js";
import { developMemory, memoryLife, randomMemory } from "../engine/memory.js";
import { Sheet, TISSUE_SIZE, developBody } from "../engine/tissue.js";
import { ARMS, onset } from "./memory-common.js";
import { mean, pack, range, round } from "./common.js";

const STEPS = [0.05, 0.025]; // worlds alternate between these
const FINE = 0.0125;

// The learning task of memory.js for a sheet of cells, with an optional silence.
function sheetLearn(ph, rng, { dt, trials = 32, reversal = true, scramble = false, silenceAt = -1, silence = 0 }) {
  const sheet = new Sheet(ph);
  const rec = new Receptors(ph);
  const s = new Float64Array(2 * NS);
  const r = new Float64Array(2 * NS);
  let spent = 0;
  let good = rng.int(2);
  const swapAt = reversal ? (trials >> 2) + rng.int(trials >> 1) : -1;
  const run = (seconds, taste = 0) => {
    let turn = 0;
    for (let t = Math.round(seconds / dt); t > 0; t--) {
      spent += rec.sense(s, r, dt, rng) + sheet.step(dt, r, taste, 0.5);
      const [a, b] = sheet.output(0).map(Math.tanh);
      spent += 0.01 * (a * a + b * b) * dt;
      turn += (a - b) * dt;
    }
    return turn;
  };
  const outcomes = [];
  for (let k = 0; k < trials; k++) {
    if (k === swapAt) good = 1 - good;
    s.fill(0);
    if (k === silenceAt) run(silence);
    const left = rng.int(2);
    s[left ? 2 : 0] = 1;
    s[left ? 1 : 3] = 1;
    const turn = run(1) + 0.02 * rng.normal();
    const hit = Math.abs(turn) < 0.05 ? 0 : (turn > 0 ? 1 - left : left) === good ? 1 : -1;
    outcomes.push(hit);
    run(0.5, scramble && hit ? (rng.uniform() < 0.5 ? 1 : -1) : hit);
    s.fill(0);
    run(0.5);
  }
  const score = mean(outcomes);
  return { score, outcomes, fitness: score - 0.02 * spent };
}

const KINDS = {
  "no neurons": {
    init: (rng) => Float64Array.from({ length: TISSUE_SIZE }, () => 0.8 * rng.normal()),
    develop: (g) => developBody(g, { nerves: false }),
    life: (ph, rng, o) => sheetLearn(ph, rng, o),
  },
  brain: {
    init: randomMemory,
    develop: (g) => developMemory(g),
    life: (ph, rng, { scramble = false, silenceAt = null, silence = 0, ...o }) => memoryLife(ph, rng, { ...o, brain: ARMS.both, tasteScramble: scramble, silenceAt: silenceAt ?? null, silence }),
  },
};

export default {
  id: "E29",
  slug: "learning-without-neurons",
  stage: 0,
  title: "Learning without neurons, at finer time steps",
  principles: ["R7", "R1", "L1", "R3"],
  question: "Can a body without neurons learn what a cue means within its life, in a way that does not depend on the simulator's time step?",
  hypothesis:
    "Tested at a step of 0.0125 s, which was never used in evolution, bodies without neurons score at least 0.2 higher with true taste than with scrambled taste.",
  control:
    "Taste with a random sign. Brains with every kind of store, evolved in the same worlds with the same steps. A silence of 8 s before one trial shows how long each of them keeps what it learned.",
  rule: "If supported, learning is dated before neurons, and brains have to show what they add: longer memory, more cues, or distance.",
  config: { seeds: 10, gens: 80, pop: 96, worlds: 6, tests: 100, track: 24, level: 0.25 },
  jobs: (c) => Object.keys(KINDS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const { init, develop, life } = KINDS[cond];
    const grow = growOnce(develop);
    const lives = (ph, n, tag, o) => range(n).map((i) => life(ph, new RNG(`E29/${tag}/${seed}#${i}`), o));
    const probe = [];
    let k = 0;
    const res = evolve({
      evaluate: (g, w) => life(grow(g), w, { dt: STEPS[k++ % 2] }).fitness,
      init,
      rng: new RNG(`E29/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 48 },
      onGen: (gen, scored) => probe.push(round(mean(lives(develop(scored[0].g), c.track, `probe/${gen}`, { dt: STEPS[0] }).map((r) => r.score)), 3)),
    });
    const ph = grow(res.champion);
    const score = (o) => round(mean(lives(ph, c.tests, "test", { dt: FINE, ...o }).map((r) => r.score)));
    // As in E17: one trial after a silence, and the size of the mean choice.
    const kept = (silence) => round(Math.abs(mean(lives(ph, 2 * c.tests, `keep/${silence}`, { dt: STEPS[1], trials: 13, reversal: false, silenceAt: 12, silence }).map((r) => r.outcomes[12]))));
    const first = onset(probe, c.level);
    return {
      metrics: { intact: score({}), scrambled: score({ scramble: true }), coarse: score({ dt: STEPS[0] }), kept0: kept(0), kept2: kept(2), kept8: kept(8), onset: first, reached: first < c.gens ? 1 : 0, genes: res.champion.length },
      probe, genome: pack(res.champion),
    };
  },
  primary: { kind: "within", cond: "no neurons", a: "intact", b: "scrambled", min: 0.2 },
  secondary: [
    { kind: "within", cond: "brain", a: "intact", b: "scrambled", min: 0.2, label: "Brain: true taste against scrambled taste" },
    { kind: "between", a: "no neurons", b: "brain", metric: "intact", min: 0.1, label: "Score, no neurons against brain" },
    { kind: "between", a: "brain", b: "no neurons", metric: "onset", min: 5, label: "Generations to appear, brain against no neurons" },
    { kind: "between", a: "brain", b: "no neurons", metric: "kept8", min: 0.1, label: "Kept through 8 s of silence, brain against no neurons" },
  ],
};

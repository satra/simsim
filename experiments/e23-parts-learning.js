import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { growOnce } from "../engine/mirror.js";
import { memoryLife, randomMemory } from "../engine/memory.js";
import { PARTS, developWithout } from "../engine/parts.js";
import { mean, pack, range, round } from "./common.js";

export default {
  id: "E23",
  slug: "parts-learning",
  stage: 4,
  title: "Parts removed: learning",
  principles: ["Y3", "Q2", "N1", "C1", "C4", "D3", "V3", "Y4", "L2", "V5", "L3"],
  question: "Which parts of the brain does learning need, when lineages evolve without them?",
  hypothesis: "Learning needs a gate. Lineages in which learning is always on score at least 0.1 lower than lineages with a modulatory cell that decides when to learn.",
  control: "Lineages with every part, the same genome, and the same worlds. One part is missing in each of the other groups from the first generation on.",
  rule: "A part that can go without loss in learning and in foraging (E24) is dropped from later models, unless another world gives it work.",
  config: { seeds: 8, gens: 80, pop: 64, worlds: 6, trials: 32, tests: 100 },
  jobs: (c) => Object.keys(PARTS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const brain = { plastic: true, cells: true, ...PARTS[cond].brain };
    const grow = growOnce((g) => developWithout(g, cond));
    const res = evolve({
      evaluate: (g, w) => memoryLife(grow(g), w, { trials: c.trials, brain }).fitness,
      init: randomMemory,
      rng: new RNG(`E23/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 48 },
    });
    const ph = grow(res.champion);
    const score = (o = {}, n = c.tests) => round(mean(range(n).map((i) => memoryLife(ph, new RNG(`E23/test/${seed}#${i}`), { trials: c.trials, brain, ...o }).score)));
    return { metrics: { score: score(), scrambled: score({ tasteScramble: true }), fine: score({ dt: 0.0125 }, c.tests / 2), synapses: ph.src.length }, genome: pack(res.champion) };
  },
  primary: { kind: "between", a: "none", b: "gate", metric: "score", min: 0.1 },
  secondary: Object.keys(PARTS).filter((p) => p !== "none" && p !== "gate").map((p) => ({ kind: "between", a: "none", b: p, metric: "score", min: 0.1, label: `Score lost without: ${PARTS[p].label.toLowerCase()}` })),
};

// Shared by the memory experiments: evolve one lineage in the memory world,
// record when its memory appears, and erase each store in the champion.
import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { growOnce } from "../engine/mirror.js";
import { STORES, afterSilence, developMemory, memoryLife, randomMemory } from "../engine/memory.js";
import { mean, pack, range, round } from "./common.js";

export const ARMS = {
  fixed: { plastic: false, cells: false },
  cells: { plastic: false, cells: true },
  synapses: { plastic: true, cells: false },
  both: { plastic: true, cells: true },
};

// First generation from which the best genome passes a fresh test three times in
// a row. A lineage that never does gets the last generation.
export function onset(scores, level = 0.25, run = 3) {
  for (let k = 0; k + run <= scores.length; k++) if (scores.slice(k, k + run).every((v) => v >= level)) return k;
  return scores.length;
}

export function evolveMemory(tag, seed, { brain, world, ga, track = 0, tests = 100 }) {
  const grow = growOnce((g) => developMemory(g));
  const at = typeof world === "function" ? world : () => world;
  const probe = [];
  const last = at(ga.gens);
  const res = evolve({
    evaluate: (g, w, gen) => memoryLife(grow(g), w, { ...at(gen), brain }).fitness,
    init: randomMemory,
    rng: new RNG(`${tag}/${seed}`),
    ga: { finalWorlds: 48, ...ga },
    onGen: (gen, scored) => {
      if (!track) return;
      const ph = developMemory(scored[0].g);
      probe.push(mean(range(track).map((i) => memoryLife(ph, new RNG(`${tag}/probe/${seed}/${gen}#${i}`), { ...at(gen), brain }).score)));
    },
  });
  const ph = grow(res.champion);
  const lives = (n, extra) => range(n).map((i) => memoryLife(ph, new RNG(`${tag}/test/${seed}#${i}`), { ...last, brain, ...extra }));
  const score = (extra = {}, n = tests) => round(mean(lives(n, extra).map((r) => r.score)));
  return { ph, res, score, lives, probe: probe.map((v) => round(v, 3)), history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]), genome: pack(res.champion), brain };
}

export const erased = (score) => Object.fromEntries(STORES.map((s) => [`no_${s}`, score({ erase: [s] })]));

// What the brain still knows after a silent period of D seconds. The first
// trial after the silence is scored on its own. A brain may use what it knows
// in reverse (it can expect the meanings to have swapped), so the size of the
// mean counts, and not its sign.
export function kept({ ph, brain }, tag, seed, D, n = 200) {
  const at = 12;
  return round(Math.abs(mean(range(n).map((i) => memoryLife(ph, new RNG(`${tag}/keep/${seed}/${D}#${i}`), { brain, trials: at + 1, reversal: false, silenceAt: at, silence: D }).outcomes[at]))));
}

export function settle({ ph, brain }, tag, seed, n = 12) {
  const r = range(n).map((i) => afterSilence(ph, () => new RNG(`${tag}/settle/${seed}#${i}`), { brain, trials: 12 }));
  return { apart: round(mean(r.map((v) => v.apart))), moving: round(mean(r.map((v) => (v.speed > 0.05 ? 1 : 0)))) };
}

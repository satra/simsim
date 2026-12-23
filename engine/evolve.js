// A plain genetic algorithm: truncation selection, sexual recombination, and
// Gaussian mutation. Every genome in a generation meets the same worlds, and
// each generation meets new ones, so luck in a single world is not inherited.

import { mutate, crossover } from "./genome.js";

export const DEFAULT_GA = {
  pop: 64,
  gens: 60,
  parents: 0.25,
  elite: 2,
  worlds: 4,
  pCross: 0.4,
  rateMin: 0.01,
  rateMax: 0.3,
  sd: 0.3,
  frozen: null,
  finalists: 8,
  finalWorlds: 32,
};

// Energy price over generations: free until `from`, then a linear rise to full
// price at `to` (fractions of the run). See the log entry on the cost trap.
export function priceAt(gen, gens, from = 0.4, to = 0.8) {
  return Math.max(0, Math.min(1, (gen / gens - from) / (to - from)));
}

// evaluate(genome, worldRng) -> number. init(rng) -> genome.
export function evolve({ evaluate, init, rng, ga = {}, onGen = null, start = null }) {
  const o = { ...DEFAULT_GA, ...ga };
  let pop = start ? start.map((g) => Float64Array.from(g)) : [];
  while (pop.length < o.pop) pop.push(init(rng));
  const history = [];
  let scored = [];
  for (let gen = 0; gen < o.gens; gen++) {
    scored = pop.map((g) => {
      let f = 0;
      for (let w = 0; w < o.worlds; w++) f += evaluate(g, rng.fork(`g${gen}w${w}`), gen);
      return { g, f: f / o.worlds };
    });
    scored.sort((a, b) => b.f - a.f);
    const mean = scored.reduce((s, v) => s + v.f, 0) / scored.length;
    history.push({ best: scored[0].f, mean, median: scored[scored.length >> 1].f });
    if (onGen) onGen(gen, scored);
    if (gen === o.gens - 1) break;
    const nPar = Math.max(2, Math.round(o.parents * o.pop));
    const next = scored.slice(0, o.elite).map((s) => s.g);
    while (next.length < o.pop) {
      let child = scored[rng.int(nPar)].g;
      if (rng.uniform() < o.pCross) child = crossover(child, scored[rng.int(nPar)].g, rng);
      next.push(mutate(child, rng, o));
    }
    pop = next;
  }
  // Pick the champion on worlds that were not used for selection.
  const finalists = scored.slice(0, o.finalists).map(({ g }) => {
    let f = 0;
    for (let w = 0; w < o.finalWorlds; w++) f += evaluate(g, rng.fork(`final${w}`), o.gens);
    return { g, f: f / o.finalWorlds };
  });
  finalists.sort((a, b) => b.f - a.f);
  return { champion: finalists[0].g, history, population: scored.map((s) => s.g) };
}

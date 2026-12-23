import { RNG } from "../engine/rng.js";
import { randomGenome } from "../engine/genome.js";
import { flatLife } from "../engine/flat.js";
import { PopulationWorld } from "../engine/population.js";
import { evolve } from "../engine/evolve.js";
import { range, round } from "./common.js";

const cache = new Map();
function founders(rep, c) {
  if (!cache.has(rep)) {
    const res = evolve({
      evaluate: (g, w) => flatLife(g, w).fitness,
      init: randomGenome,
      rng: new RNG(`E06/founders/${rep}`),
      ga: { gens: c.pre, pop: 48, worlds: 3, finalWorlds: 8 },
    });
    cache.set(rep, res.population.slice(0, 12));
  }
  return cache.get(rep);
}

export default {
  id: "E06",
  slug: "extinction",
  stage: 6,
  title: "Survival under scarcity and chance",
  principles: ["R2", "R5", "R6"],
  question: "How do food supply and random deletion decide whether a population persists, and does a simple energy balance predict its size?",
  hypothesis:
    "An energy balance calibrated in one cell of the grid predicts population size within 25% in at least 80% of cells with more than 30 creatures. It predicts too many creatures near extinction, where food is hard to find.",
  control: "The mean-field prediction N = F v / (c + d e), with cost c and stored energy e measured only in the reference cell.",
  rule: "If the balance holds away from extinction, later population worlds are sized with it. The extinction boundary is recorded either way.",
  config: { reps: 5, pre: 25, food: [0.5, 1, 2, 4, 8], deletion: [0, 0.005, 0.01, 0.02, 0.04, 0.08], T: 500, ref: [4, 0.01] },
  jobs: (c) => range(c.reps, 1).flatMap((seed) => c.food.flatMap((food) => c.deletion.map((del) => ({ cond: `${food}/${del}`, food, del, seed })))),
  run({ food, del, seed }, c) {
    const w = new PopulationWorld(new RNG(`E06/${food}/${del}/${seed}`), { foodRate: food, deletion: del }, founders(seed, c));
    let n = 0;
    let k = 0;
    let store = 0;
    let gini = 0;
    let e0 = 0;
    let n0 = 0;
    const steps = c.T * 10;
    let extinct = null;
    const series = [];
    for (let t = 0; t < steps; t++) {
      w.step();
      if (t % 250 === 0) series.push(w.agents.length);
      if (!w.agents.length) {
        extinct = round(w.t, 1);
        break;
      }
      if (t === steps / 2) {
        e0 = w.eaten;
        n0 = w.t;
      }
      if (t > steps / 2 && t % 20 === 0) {
        const s = w.stats();
        n += s.n;
        store += w.agents.reduce((q, a) => q + a.energy, 0) / s.n;
        gini += s.gini;
        k++;
      }
    }
    if (extinct !== null) return { metrics: { alive: 0, n: 0, extinct }, series };
    n /= k;
    store /= k;
    const intake = (w.eaten - e0) / (w.t - n0);
    return {
      metrics: {
        alive: 1, n: round(n, 2), store: round(store, 3), gini: round(gini / k, 3), intake: round(intake, 3),
        // Cost per creature per second implied by the energy balance.
        cost: round(intake / n - del * store, 4),
        lines: round(w.stats().lines, 2),
      },
      series,
    };
  },
  primary: { kind: "meanfield", ref: [4, 0.01], tolerance: 0.25, minN: 30, share: 0.8 },
};

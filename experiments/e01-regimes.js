import { RNG } from "../engine/rng.js";
import { FAMILIES, lyapunov, memoryCapacity, randomMatrix, spectralRadius } from "../engine/dynamics.js";
import { range, round } from "./common.js";

export default {
  id: "E01",
  slug: "regimes",
  stage: 1,
  title: "Dynamical regimes of random matrices",
  principles: ["C1", "C2", "Y4"],
  question: "Is short-term memory largest near the transition from stable to irregular activity, whatever the wiring pattern?",
  hypothesis:
    "In every matrix family, linear memory capacity at coupling 0.9 to 1.1 exceeds the capacity at coupling 0.5 and at coupling 1.8.",
  control: "The same families at couplings away from the transition. The dense family is a calibration case with a known transition at coupling 1.",
  rule: "Supported if the smaller of the two gains is above 1 past input in at least five of six families. Otherwise starting coupling is treated as a free choice in later stages.",
  config: { n: 100, couplings: [0.5, 0.7, 0.9, 1.0, 1.1, 1.3, 1.5, 1.8], seeds: 8 },
  jobs: (c) => Object.keys(FAMILIES).flatMap((family) => range(c.seeds, 1).map((seed) => ({ cond: family, seed }))),
  run({ cond, seed }, c) {
    const rng = new RNG(`E01/${cond}/${seed}`);
    const curve = c.couplings.map((g) => {
      const W = randomMatrix(cond, c.n, g, rng);
      return {
        g,
        radius: round(spectralRadius(W, c.n)),
        lyapunov: round(lyapunov(W, c.n, rng)),
        memory: round(memoryCapacity(W, c.n, rng), 2),
      };
    });
    const at = (g) => curve.find((p) => p.g === g).memory;
    const near = (at(0.9) + at(1.0) + at(1.1)) / 3;
    return { metrics: { near: round(near), low: at(0.5), high: at(1.8), gain: round(near - Math.max(at(0.5), at(1.8))) }, curve };
  },
  primary: { kind: "families", metric: "gain", min: 1, need: 5 },
};

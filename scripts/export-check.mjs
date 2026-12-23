// Write a few phenotypes with inputs and engine trajectories, for the NumPy
// check in analysis/tests.
import { RNG } from "../engine/rng.js";
import { randomGenome } from "../engine/genome.js";
import { develop } from "../engine/develop.js";
import { Brain } from "../engine/brain.js";
import { FLAT_PLAN } from "../engine/flat.js";

const out = [];
for (let k = 0; k < 6; k++) {
  const rng = new RNG("check" + k);
  const ph = develop(randomGenome(rng), FLAT_PLAN);
  const n = ph.n;
  const dense = (ptr, src, v) => {
    const M = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) for (let q = ptr[i]; q < ptr[i + 1]; q++) M[i][src[q]] = v[q];
    return M;
  };
  const b = new Brain(ph);
  const inputs = [];
  const x = [];
  for (let t = 0; t < 120; t++) {
    for (let i = 0; i < 14; i++) b.input[i] = 1.5 * rng.normal();
    inputs.push(Array.from(b.input));
    b.step(0.05);
    x.push(Array.from(b.x));
  }
  out.push({
    ph: {
      W: dense(ph.ptr, ph.src, ph.w), eta: dense(ph.ptr, ph.src, ph.eta), G: dense(ph.gptr, ph.gsrc, ph.gw),
      tau: Array.from(ph.tau), bias: Array.from(ph.bias), adapt: Array.from(ph.adapt), alive: Array.from(ph.alive),
      rule: ph.rule, modulator: FLAT_PLAN.idx.modulator,
    },
    inputs, x, W: dense(ph.ptr, ph.src, b.w), opts: b.o,
  });
}
process.stdout.write(JSON.stringify(out));

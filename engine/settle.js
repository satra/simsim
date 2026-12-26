// Cells that keep themselves sensitive.
//
// A cell whose inputs add up to a large steady value sits at the end of its
// range and passes nothing on. With many muscles, a grown brain easily ends up
// there. Real neurons counter this in two ways, and both can be tried here once,
// before birth, in a brain that is active while its senses are still quiet.
//
//   inputs      a cell with too much total input scales all of it down in
//               proportion, as in synaptic scaling
//   threshold   a cell shifts its threshold until its mean drive is near zero

import { Brain } from "./brain.js";

const TIME = 4; // seconds of activity before birth
const RATE = 2; // per second, how fast a threshold follows the drive

export function settle(ph, { limit = 3, inputs = true, threshold = true } = {}) {
  const { ptr, idx = ph.plan.idx } = ph;
  const w = Float64Array.from(ph.w);
  const bias = Float64Array.from(ph.bias);
  if (inputs) {
    for (let i = 0; i < ph.n; i++) {
      let sum = 0;
      for (let k = ptr[i]; k < ptr[i + 1]; k++) sum += Math.abs(w[k]);
      if (sum > limit) for (let k = ptr[i]; k < ptr[i + 1]; k++) w[k] *= limit / sum;
    }
  }
  const out = { ...ph, w, bias };
  if (threshold) {
    const brain = new Brain(out, { plastic: false });
    brain.input[idx.hunger] = 1;
    const dt = 0.02;
    for (let t = 0; t < TIME; t += dt) {
      brain.step(dt);
      for (let i = idx.inter; i < ph.n; i++) bias[i] -= dt * RATE * brain.x[i];
    }
  }
  return out;
}

// The share of motor cells near the end of their range while a brain runs.
export const atLimit = (x, from, n) => {
  let k = 0;
  for (let i = from; i < from + n; i++) if (Math.abs(x[i]) > 1.5) k++;
  return n ? k / n : 0;
};

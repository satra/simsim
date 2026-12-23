// Operations that one life costs, for an evolved brain.
//
// The unit is a multiply-accumulate (MAC). A tanh, an exponential, or a
// division is entered as 10 of them. Cells whose output cannot reach a motor
// cell, or the modulatory cell when it gates learning, are left out, because
// any efficient implementation would skip them.

export const FUNCTION_MACS = 10;

export function neededCells(ph, learns) {
  const { idx } = ph.plan;
  const need = new Uint8Array(ph.n);
  const stack = [];
  const add = (i) => {
    if (!need[i] && ph.alive[i]) {
      need[i] = 1;
      stack.push(i);
    }
  };
  for (let i = idx.motor; i < ph.n; i++) add(i);
  if (learns) add(idx.modulator);
  while (stack.length) {
    const i = stack.pop();
    for (let k = ph.ptr[i]; k < ph.ptr[i + 1]; k++) add(ph.src[k]);
    for (let k = ph.gptr[i]; k < ph.gptr[i + 1]; k++) add(ph.gsrc[k]);
  }
  return need;
}

export function brainOps(ph, { plastic = false, cells = false } = {}) {
  const { idx } = ph.plan;
  const learns = (plastic && ph.eta.some((v) => v > 0)) || (cells && !!ph.kappa?.some((v) => v > 0));
  const need = neededCells(ph, learns);
  let n = 0;
  let receptors = 0;
  let synapses = 0;
  let gaps = 0;
  let changing = 0;
  let kappa = 0;
  for (let i = 0; i < ph.n; i++) {
    if (!need[i]) continue;
    n++;
    if (i < idx.taste) receptors++;
    for (let k = ph.ptr[i]; k < ph.ptr[i + 1]; k++) {
      synapses++;
      if (plastic && ph.eta[k] > 0) changing++;
    }
    gaps += ph.gptr[i + 1] - ph.gptr[i];
    if (cells && ph.kappa?.[i] > 0) kappa++;
  }
  const perStep =
    synapses + gaps + // drive
    n * (7 + 2 * FUNCTION_MACS) + // x, adaptation, trace, waste, output with tanh and one division
    receptors * (3 + FUNCTION_MACS) + // receptor adaptation and saturation
    3 * changing + // synaptic change, entered for every step although the gate is often closed
    3 * kappa;
  return { perStep, cells: n, synapses, changing };
}

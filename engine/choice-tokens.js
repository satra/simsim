// The choice task in token form, for the transformer. Two forms are offered.
//
//   trials  One token per trial: which cue is on the left, the last choice, and
//           its taste. The task arrives already cut into its parts.
//   stream  One token per half second of what the receptors of a brain carry:
//           light and sound on each side, taste, and the last action. The
//           network has to find the trials itself. A trial has four tokens.
//
// Training minimizes cross-entropy to the cue that is food, over whole lives.
// This is an easier signal than the brains get, which are selected on a total
// score only.

export const FORMS = { trials: { inputs: 4, perTrial: 1 }, stream: { inputs: 7, perTrial: 4 } };

export function tokenLife(net, rng, { form, trials = 32, explore = 0, noise = 0.04 }) {
  net.reset();
  let good = rng.int(2);
  const swapAt = (trials >> 2) + rng.int(trials >> 1);
  const d = [];
  let last = [0, 0];
  let score = 0;
  let loss = 0;
  const n = () => noise * rng.normal();
  for (let k = 0; k < trials; k++) {
    if (k === swapAt) good = 1 - good;
    const left = rng.int(2); // the cue on the left: 0 light, 1 sound
    let out;
    if (form === "trials") out = net.forward([left ? 1 : -1, last[0], last[1], 1])[0];
    else {
      const cue = () => [(left ? 0 : 1) + n(), (left ? 1 : 0) + n(), (left ? 1 : 0) + n(), (left ? 0 : 1) + n(), 0, 0, 1];
      net.forward(cue());
      d.push([0]);
      out = net.forward(cue())[0];
    }
    const pOne = 1 / (1 + Math.exp(-out));
    const choice = explore > 0 && rng.uniform() < explore ? rng.int(2) : out > 0 ? 1 : 0;
    const r = choice === good ? 1 : -1;
    score += r / trials;
    loss -= Math.log(Math.max(1e-12, good ? pOne : 1 - pOne)) / trials;
    d.push([pOne - good]);
    last = [choice ? 1 : -1, r];
    if (form === "stream") {
      net.forward([n(), n(), n(), n(), r, last[0], 1]);
      net.forward([n(), n(), n(), n(), 0, 0, 1]);
      d.push([0], [0]);
    }
  }
  return { score, loss, d };
}

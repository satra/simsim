// The genome is one vector of real numbers. This file says what each block of
// the vector means; develop.js says how the vector grows a nervous system.

export const G = 6; // regulatory genes
export const P = 4; // morphogens: constant, front-back, left-right, down-up
export const SENSES = ["light", "sound", "heat", "pressure", "touch", "gravity"];
export const NS = SENSES.length;
// Cell classes. Each class has its own inducing signal, so cells at the same
// place can take on different fates.
export const CLASSES = [...SENSES, "taste", "hunger", "inter", "motor", "modulator"];
export const NC = CLASSES.length;
export const NMORPH = 5; // body length, body width, leg length, stiffness, muscle strength

const blocks = [
  ["R", G * G, 0.5], // gene-gene regulation
  ["M", G * P, 1.0], // response of each gene to each morphogen
  ["C", G * NC, 1.0], // response of each gene to each cell-class signal
  ["O", G * G, 0.7], // which pre and post expression patterns attract (wiring)
  ["H", G * G, 0.5], // which pairs keep a plastic synapse
  ["J", G, 0.5], // like-with-like coupling through gap junctions
  ["tau", G + 1, 0.5], // time constant readout
  ["bias", G + 1, 0.4], // resting drive readout
  ["adapt", G + 1, 0.5], // spike-frequency-like adaptation readout
  ["alive", G + 1, 0.5], // cell survival readout (interneurons)
  ["plast", 7, 0.5], // learning rule and critical period
  ["wire", 4, 0.3], // reach, pruning threshold, scale, gap-junction strength
  ["gain", NS, 0.5], // log sensitivity of each sense
  ["gainAdapt", NS, 0.5], // within-life adaptation of each sense
  ["morph", NMORPH, 0.4], // body shape
];

export const LAYOUT = {};
let off = 0;
for (const [name, size, sd] of blocks) {
  LAYOUT[name] = { start: off, size, sd };
  off += size;
}
export const GENOME_SIZE = off;

export function randomGenome(rng) {
  const g = new Float64Array(GENOME_SIZE);
  for (const name in LAYOUT) {
    const { start, size, sd } = LAYOUT[name];
    for (let i = 0; i < size; i++) g[start + i] = sd * rng.normal();
  }
  return g;
}

// Gaussian mutation of a random subset of genes. `frozen` lists blocks that may
// not change (used by controls such as frozen sensitivities).
export function mutate(genome, rng, { rateMin = 0.01, rateMax = 0.3, sd = 0.3, frozen = null } = {}) {
  const g = Float64Array.from(genome);
  // Each child draws its own mutation rate, log-uniform, so fine and coarse
  // steps are both always present.
  const rate = rateMin * Math.exp(rng.uniform() * Math.log(rateMax / rateMin));
  for (let i = 0; i < g.length; i++) {
    if (rng.uniform() < rate) g[i] += sd * rng.normal();
  }
  if (frozen && g.length === GENOME_SIZE) {
    for (const name of frozen) {
      const { start, size } = LAYOUT[name];
      for (let i = 0; i < size; i++) g[start + i] = genome[start + i];
    }
  }
  return g;
}

export function crossover(a, b, rng) {
  const g = new Float64Array(a.length);
  for (let i = 0; i < g.length; i++) g[i] = rng.uniform() < 0.5 ? a[i] : b[i];
  return g;
}

// Permute the values inside each block. Block-wise distributions are kept, the
// arrangement that evolution found is lost.
export function shuffleGenome(genome, rng) {
  const g = Float64Array.from(genome);
  for (const name in LAYOUT) {
    const { start, size } = LAYOUT[name];
    const part = rng.shuffle(Array.from(g.subarray(start, start + size)));
    for (let i = 0; i < size; i++) g[start + i] = part[i];
  }
  return g;
}

// Mirrored development. Left and right cells read the same signals, so the two
// halves of the body grow alike, and connections that cross the midline follow
// their own wiring rule. This adds one block of genes, O2, at the end of the
// genome. Bilateral bodies and midline crossing are common in animals (V2).

import { G, GENOME_SIZE, LAYOUT, randomGenome } from "./genome.js";
import { develop } from "./develop.js";

export const MIRROR_SIZE = GENOME_SIZE + G * G;

export function randomMirror(rng) {
  const g = new Float64Array(MIRROR_SIZE);
  g.set(randomGenome(rng));
  for (let i = GENOME_SIZE; i < MIRROR_SIZE; i++) g[i] = LAYOUT.O.sd * rng.normal();
  return g;
}

const folded = new WeakMap();
function fold(plan) {
  if (!folded.has(plan)) {
    folded.set(plan, { ...plan, cells: plan.cells.map((c) => ({ ...c, pos: [c.pos[0], Math.abs(c.pos[1]), c.pos[2]] })) });
  }
  return folded.get(plan);
}

// fold: left and right cells read the same signals.
// crossing: connections across the midline follow O2 instead of O.
// Both can be switched off, as controls.
export function developMirror(g, plan, { fold: folding = true, crossing: rule = true } = {}) {
  const base = g.slice(0, GENOME_SIZE);
  const half = folding ? fold(plan) : plan;
  const same = develop(base, half);
  if (rule) base.set(g.subarray(GENOME_SIZE), LAYOUT.O.start);
  const cross = develop(base, half);
  const side = plan.cells.map((c) => Math.sign(c.pos[1]));
  const ptr = new Int32Array(plan.n + 1);
  const src = [];
  const w = [];
  const eta = [];
  for (let i = 0; i < plan.n; i++) {
    for (const [ph, crossing] of [[same, false], [cross, true]]) {
      for (let k = ph.ptr[i]; k < ph.ptr[i + 1]; k++) {
        const j = ph.src[k];
        if (side[i] * side[j] < 0 !== crossing) continue;
        src.push(j);
        w.push(ph.w[k]);
        eta.push(ph.eta[k]);
      }
    }
    ptr[i + 1] = src.length;
  }
  return { ...same, plan, ptr, src: Int32Array.from(src), w: Float64Array.from(w), eta: Float64Array.from(eta) };
}

// Evolution calls evaluate(genome, world) many times in a row with one genome,
// so growing each brain once saves most of the development time.
export function growOnce(grow) {
  let last = null;
  let ph = null;
  return (g) => {
    if (g !== last) {
      last = g;
      ph = grow(g);
    }
    return ph;
  };
}

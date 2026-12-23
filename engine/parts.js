// Brains with one part removed. Each entry changes the phenotype after growth,
// or the genome before it, and leaves the rest of evolution as it was. The
// lineage evolves without the part, so what is measured is the worth of the
// part to evolution, not the shock of losing it.

import { FLAT_PLAN } from "./flat.js";
import { LAYOUT } from "./genome.js";
import { developMemory } from "./memory.js";

const setGene = (k, v) => (g) => {
  const c = Float64Array.from(g);
  c[LAYOUT.wire.start + k] = v;
  return c;
};

export const PARTS = {
  none: { label: "Nothing removed", principles: [] },
  gaps: { label: "Gap junctions", principles: ["Y3"], after: (ph) => ({ ...ph, gptr: new Int32Array(ph.n + 1), gsrc: new Int32Array(0), gw: new Float64Array(0) }) },
  adaptation: { label: "Adaptation of cells", principles: ["C4"], after: (ph) => ({ ...ph, adapt: new Float64Array(ph.n) }) },
  waste: { label: "Waste", principles: ["Q2"], brain: { waste: false } },
  timing: { label: "Different time constants", principles: ["N1", "C4"], after: (ph) => ({ ...ph, tau: new Float64Array(ph.n).fill(0.15) }) },
  between: { label: "Interneurons", principles: ["C1"], after: (ph) => ({ ...ph, alive: ph.alive.map((v, i) => (i >= ph.plan.idx.inter && i < ph.plan.idx.modulator ? 0 : v)) }) },
  distance: { label: "Cost of distance", principles: ["D3"], before: setGene(0, 10) },
  pruning: { label: "Pruning", principles: ["V3"], before: setGene(1, -10) },
  signs: { label: "Mixed signs within a cell", principles: ["Y4"], after: oneSign },
  gate: { label: "Gate on learning", principles: ["L2"], after: openGate },
  period: { label: "Critical period", principles: ["V5"], after: (ph) => ({ ...ph, rule: { ...ph.rule, floor: 1 } }) },
  decay: { label: "Return to inherited values", principles: ["L3"], after: (ph) => ({ ...ph, rule: { ...ph.rule, decay: 0 }, cellRule: { ...ph.cellRule, decay: 0 } }) },
};

// Every sender keeps the sign of the sum of its outgoing weights.
function oneSign(ph) {
  const sum = new Float64Array(ph.n);
  ph.w.forEach((w, k) => (sum[ph.src[k]] += w));
  return { ...ph, w: ph.w.map((w, k) => Math.abs(w) * (sum[ph.src[k]] < 0 ? -1 : 1)) };
}

// The modulatory cell gets no input and stays at a steady output of about 0.6,
// so learning is always on.
function openGate(ph) {
  const m = ph.plan.idx.modulator;
  const set = (v, value) => {
    const c = Float64Array.from(v);
    c[m] = value;
    return c;
  };
  const row = (v, ptr) => v.map((x, k) => (k >= ptr[m] && k < ptr[m + 1] ? 0 : x));
  return { ...ph, w: row(ph.w, ph.ptr), eta: row(ph.eta, ph.ptr), gw: row(ph.gw, ph.gptr), bias: set(ph.bias, Math.atanh(0.65)), adapt: set(ph.adapt, 0) };
}

export function developWithout(g, part, plan = FLAT_PLAN) {
  const { before, after } = PARTS[part];
  const ph = developMemory(before ? before(g) : g, plan);
  return after ? after(ph) : ph;
}

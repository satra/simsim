// Shared pieces of the experiments.
import { RNG } from "../engine/rng.js";
import { flatLife } from "../engine/flat.js";

export const range = (n, from = 0) => Array.from({ length: n }, (_, i) => i + from);
export const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
export const round = (v, d = 4) => (Number.isFinite(v) ? Number(v.toFixed(d)) : null);
export const pack = (g) => Array.from(g, (v) => Number(v.toPrecision(6)));

// Mean of numeric outputs over test worlds that were never used in evolution.
export function overWorlds(n, tag, fn) {
  const acc = {};
  for (let i = 0; i < n; i++) {
    const r = fn(new RNG(`${tag}#${i}`), i);
    for (const k in r) acc[k] = (acc[k] || 0) + r[k] / n;
  }
  for (const k in acc) acc[k] = round(acc[k]);
  return acc;
}

export const forageTest = (genome, tag, opts = {}, n = 48) =>
  overWorlds(n, tag, (rng, i) => {
    const o = typeof opts === "function" ? opts(i) : opts;
    const r = flatLife(genome, rng, o);
    return { gained: r.gained, spent: r.spent, net: r.fitness };
  });

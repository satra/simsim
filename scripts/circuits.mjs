// Which connections does an evolved forager need? Remove each synapse alone,
// measure the loss in items gathered, and print the ones that matter.
// Usage: node scripts/circuits.mjs E02 [seed]
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RNG } from "../engine/rng.js";
import { develop } from "../engine/develop.js";
import { FLAT_PLAN, flatLife } from "../engine/flat.js";
import { SENSES } from "../engine/genome.js";
import { ROOT } from "./hash.mjs";

const [id = "E02", only] = process.argv.slice(2);
const { idx } = FLAT_PLAN;
const name = (i) =>
  i < idx.taste ? `${SENSES[i >> 1]} ${i % 2 ? "right" : "left"}` : i === idx.taste ? "taste" : i === idx.hunger ? "hunger"
    : i < idx.modulator ? `inter ${i - idx.inter + 1}` : i === idx.modulator ? "modulator" : i === idx.motor ? "left motor" : "right motor";
const score = (ph, n = 40) => {
  let s = 0;
  for (let k = 0; k < n; k++) s += flatLife(null, new RNG("circuit" + k), { phenotype: ph }).gained / n;
  return s;
};
const rows = JSON.parse(readFileSync(join(ROOT, "results", `${id}.json`))).rows.filter((r) => r.genome && (!only || r.seed === +only));
for (const r of rows) {
  const ph = develop(Float64Array.from(r.genome), FLAT_PLAN);
  const full = score(ph);
  const drop = [];
  for (let i = 0; i < ph.n; i++)
    for (let k = ph.ptr[i]; k < ph.ptr[i + 1]; k++) {
      const w = Float64Array.from(ph.w);
      w[k] = 0;
      drop.push([full - score({ ...ph, w, eta: new Float64Array(ph.eta.length) }), `${name(ph.src[k])} to ${name(i)} (${ph.w[k].toFixed(2)})`]);
    }
  drop.sort((a, b) => b[0] - a[0]);
  const need = drop.filter((d) => d[0] > 0.2 * full);
  console.log(`seed ${r.seed}: ${full.toFixed(1)} items, ${drop.length} synapses, ${need.length} needed: ${need.slice(0, 8).map((d) => d[1]).join(", ")}`);
}

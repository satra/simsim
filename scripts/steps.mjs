// Does an evolved result survive a finer time step? Runs stored champions at
// the step they evolved with and at finer ones.
// Usage: node scripts/steps.mjs E13
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RNG } from "../engine/rng.js";
import { GENOME_SIZE } from "../engine/genome.js";
import { develop } from "../engine/develop.js";
import { developMirror, MIRROR_SIZE } from "../engine/mirror.js";
import { FLAT_PLAN, flatLife } from "../engine/flat.js";
import { choiceLife } from "../engine/choice.js";
import { BODY_PLAN, life3d } from "../engine/world3d.js";
import { ROOT } from "./hash.mjs";

const TESTS = {
  body: { ids: ["E03", "E08", "E10", "E13", "E16"], plan: BODY_PLAN, unit: "m gained on the light", steps: [{ dt: 0.02 }, { dt: 0.01, substeps: 2 }, { dt: 0.005, substeps: 1 }, { dt: 0.0025, substeps: 1 }], run: (g, phenotype, w, o) => life3d(g, w, { phenotype, life: 8, foodAngle: 1.2, ...o }).progress },
  flat: { ids: ["E02", "E11"], plan: FLAT_PLAN, unit: "items", steps: [{ dt: 0.05 }, { dt: 0.025 }, { dt: 0.01 }], run: (g, phenotype, w, o) => flatLife(null, w, { phenotype, ...o }).gained },
  choice: { ids: ["E04", "E14"], plan: FLAT_PLAN, unit: "score", steps: [{ dt: 0.05 }, { dt: 0.025 }, { dt: 0.01 }], run: (g, phenotype, w, o, r) => choiceLife(null, w, { phenotype, brain: { plastic: r.cond === "plastic" }, ...o }).score },
};
const id = process.argv[2];
const t = Object.values(TESTS).find((x) => x.ids.includes(id));
if (!t) throw new Error("Give one of " + Object.values(TESTS).flatMap((x) => x.ids).join(", "));
console.log(`${id}: ${t.unit} at time steps ${t.steps.map((s) => s.dt + " s").join(", ")}`);
for (const r of JSON.parse(readFileSync(join(ROOT, "results", `${id}.json`))).rows) {
  if (!r.genome || ![GENOME_SIZE, MIRROR_SIZE].includes(r.genome.length)) continue;
  const g = Float64Array.from(r.genome);
  const mirrored = ["both", "mirrored", "plastic", "fixed"].includes(r.cond);
  const ph = g.length === MIRROR_SIZE ? developMirror(g, t.plan, { fold: mirrored || r.cond === "fold", crossing: mirrored || r.cond === "crossing" }) : develop(g, t.plan);
  const at = t.steps.map((o) => {
    let s = 0;
    for (let i = 0; i < 10; i++) s += t.run(g, ph, new RNG("step" + i), o, r) / 10;
    return s.toFixed(2);
  });
  console.log(`${r.cond} ${r.seed}: ${at.join("  ")}`);
}

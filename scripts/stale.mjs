// Print, as JSON, the experiments whose stored result does not match the
// current source. CI uses this list to decide what to run.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { EXPERIMENTS } from "../experiments/index.js";
import { ROOT, experimentFile, sourceHash } from "./hash.mjs";

const stale = EXPERIMENTS.filter(({ id }) => {
  const f = join(ROOT, "results", `${id}.json`);
  return !existsSync(f) || JSON.parse(readFileSync(f)).source !== sourceHash(experimentFile(id));
}).map((e) => e.id);
console.log(JSON.stringify(stale));

import e01 from "./e01-regimes.js";
import e02 from "./e02-foraging.js";
import e03 from "./e03-cost-timing.js";
import e04 from "./e04-learning.js";
import e05 from "./e05-senses.js";
import e06 from "./e06-extinction.js";
import e07 from "./e07-selection.js";
import e08 from "./e08-steering.js";
import e09 from "./e09-memory-load.js";
import e10 from "./e10-turning.js";
import e11 from "./e11-mirror.js";
import e12 from "./e12-senses-again.js";
import e13 from "./e13-mirror-body.js";
import e14 from "./e14-mirror-learning.js";
import e15 from "./e15-mirror-population.js";
import e16 from "./e16-varied-steps.js";

export const EXPERIMENTS = [e01, e02, e03, e04, e05, e06, e07, e08, e09, e10, e11, e12, e13, e14, e15, e16];
export const byId = Object.fromEntries(EXPERIMENTS.map((e) => [e.id, e]));

import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { developAreas, randomAreas, recallLife, tissue, upkeep } from "../engine/areas.js";
import { lessonLife } from "../engine/lessons.js";
import { mean, range, round } from "./common.js";

const ALLOW = { fast: true };
// blur of 0.5 makes the cue of a question unrelated to the cue of its event, so
// attention is of no use and an average of all events is the best answer.
const ARMS = { "from recall": { blur: 0 }, "from averaging": { blur: 0.5 }, "from random genes": null };

export default {
  id: "E39",
  slug: "carry-over",
  stage: 4,
  title: "Does attention carry over",
  principles: ["L1", "R3", "G1"],
  question: "Does the attention circuit that evolved for recall help evolution with a task it did not evolve for, learning from the taste of its own choices?",
  hypothesis:
    "Populations that evolved recall score at least 0.2 higher in the lessons, over the first 20 generations of the new task, than populations that start from random genes.",
  control:
    "Populations that evolved for as long on a version of recall in which cues say nothing, so that attention is of no use. They show what any evolved start is worth. All populations can use fast connections in both tasks.",
  rule: "If supported, attention passes all three checks for a motif in this model. If the start from averaging does as well, the gain comes from evolved genes in general and not from the circuit.",
  config: { seeds: 12, pre: 80, gens: 41, pop: 96, worlds: 2, price: 0.003 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const random = tissue(new RNG(`E39/tissue/${seed}`), ALLOW);
    const task = ARMS[cond];
    const init = (rng) => randomAreas(rng);
    const first = task && evolve({
      evaluate: (g, w) => {
        const net = developAreas(g, ALLOW);
        return mean([4, 8].map((pairs) => recallLife(net, random, w.fork(`p${pairs}`), { pairs, blur: task.blur }).score)) - c.price * upkeep(net);
      },
      init, rng: new RNG(`E39/first/${cond}/${seed}`), ga: { gens: c.pre, pop: c.pop, worlds: c.worlds, finalWorlds: 4 },
    });
    const curve = [];
    evolve({
      evaluate: (g, w) => {
        const net = developAreas(g, ALLOW);
        const good = [w.int(2), w.int(2), w.int(2)];
        return mean([good, good.map((v) => 1 - v)].map((m) => lessonLife(net, random, w, { pairs: 3, recall: 32, good: m }).recall));
      },
      init, start: first ? first.population : null,
      rng: new RNG(`E39/lessons/${seed}`), ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 2 },
      // The better quarter of the population, which becomes the parents.
      onGen: (gen, scored) => curve.push(round(mean(scored.slice(0, scored.length >> 2).map((s) => s.f)), 3)),
    });
    return {
      metrics: { first: curve[0], early: round(mean(curve.slice(0, 21))), end: curve[curve.length - 1], before: first ? round(first.history[first.history.length - 1].best, 3) : null },
      curve,
    };
  },
  primary: { kind: "between", a: "from recall", b: "from random genes", metric: "early", min: 0.2 },
  secondary: [
    { kind: "between", a: "from recall", b: "from averaging", metric: "early", min: 0.2, label: "First 20 generations, start from recall against start from averaging" },
    { kind: "between", a: "from recall", b: "from random genes", metric: "first", min: 0.2, label: "First generation, start from recall against random genes" },
    { kind: "between", a: "from recall", b: "from random genes", metric: "end", min: 0.1, label: "After 40 generations, start from recall against random genes" },
  ],
};

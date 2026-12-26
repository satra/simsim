import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { attention, developAreas, randomAreas, recallLife, tissue, upkeep } from "../engine/areas.js";
import { mean, pack, range, round } from "./common.js";

const ARMS = {
  "bare": {},
  "gating": { gating: true },
  "competition and room": { competition: true, room: true },
  "fast": { fast: true },
  "fast and gating": { fast: true, gating: true },
  "fast, competition, and room": { fast: true, competition: true, room: true },
  "all": { fast: true, gating: true, competition: true, room: true },
};
const LOADS = [4, 8, 16];

export default {
  id: "E35",
  slug: "attention",
  stage: 4,
  title: "What attention needs",
  principles: ["L1", "Y2", "G1", "P2"],
  question: "Which abilities do neurons need before evolution finds attention, recall of a past event by how well its cue matches the present one?",
  hypothesis:
    "With connections that change within seconds, networks evolve answers that depend on the matching past event and not on the others. Without them they do not. The difference in selectivity is at least 0.5.",
  control:
    "The same networks without added abilities, with signals that multiply, and with competition among cells and room for four times as many cells, each with and without fast connections. All cues and contents are new in every life, so genes cannot store them. Attention is measured by behavior: one past event is changed, and the change in the answer to its own cue is compared with the change in the other answers.",
  rule: "If supported, fast connections are added to the growing brains of the choice world, where three lessons were too many (E32). If networks without them do as well, the task is too easy to show attention, and cues that share parts are used.",
  config: { seeds: 8, gens: 200, pop: 96, worlds: 2, tests: 60, price: 0.003 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const allow = ARMS[cond];
    const random = tissue(new RNG(`E35/tissue/${seed}`), allow);
    const res = evolve({
      evaluate: (g, w) => {
        const net = developAreas(g, allow);
        return mean(LOADS.map((pairs) => recallLife(net, random, w.fork(`p${pairs}`), { pairs, price: c.price }).fitness));
      },
      init: (rng) => randomAreas(rng),
      rng: new RNG(`E35/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 16 },
    });
    const net = developAreas(res.champion, allow);
    const score = (o) => round(mean(range(c.tests).map((i) => recallLife(net, random, new RNG(`E35/test/${seed}/${i}`), o).score)));
    const at = range(8).map((i) => attention(net, random, `E35/change/${seed}/${i}`, RNG, { pairs: 8 }));
    const [one, two, answer] = net.areas;
    return {
      metrics: {
        ...Object.fromEntries([2, 4, 8, 16, 32].map((n) => [`score${n}`, score({ pairs: n })])), blurred: score({ pairs: 8, blur: 0.1 }),
        match: round(mean(at.map((a) => a.match))), rest: round(mean(at.map((a) => a.rest))), selective: round(mean(at.map((a) => a.match - a.rest))),
        upkeep: round(upkeep(net), 2),
        // The shortest route: content sets the answer, and the cue is tied to it by a fast connection.
        direct: answer.from[0].fast && answer.from[1].point ? 1 : 0,
        detour: [one, two].some((a, k) => answer.from[2 + k].fast && (a.from[0].chance || a.from[0].point || a.from[0].fast)) ? 1 : 0,
        competes: one.sharp || two.sharp ? 1 : 0,
      },
      history: res.history.filter((_, i) => i % 5 === 0).map((h) => [round(h.best, 3), round(h.median, 3)]), genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "fast", b: "bare", metric: "selective", min: 0.5 },
  secondary: [
    { kind: "between", a: "fast", b: "gating", metric: "selective", min: 0.5, label: "Selectivity, fast connections against gating" },
    { kind: "between", a: "fast", b: "competition and room", metric: "selective", min: 0.5, label: "Selectivity, fast connections against competition and room" },
    { kind: "between", a: "fast, competition, and room", b: "fast", metric: "score32", min: 0.05, label: "Score with 32 pairs, competition and room added to fast connections" },
    { kind: "between", a: "fast, competition, and room", b: "fast", metric: "blurred", min: 0.05, label: "Score with blurred cues, competition and room added to fast connections" },
    { kind: "between", a: "fast and gating", b: "fast", metric: "score16", min: 0.05, label: "Score with 16 pairs, gating added to fast connections" },
  ],
};

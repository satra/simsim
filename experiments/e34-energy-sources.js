import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { FLAT_PLAN, flatLife } from "../engine/flat.js";
import { MIRROR_SIZE, developMirror, randomMirror } from "../engine/mirror.js";
import { HEAT, LIGHT } from "../engine/senses.js";
import { SOURCES, SourceWorld, livings, organs, randomForager } from "../engine/sources.js";
import { mean, pack, range, round } from "./common.js";

const SEVERAL = { sun: 20, plants: 8, patches: 8 };
const ARMS = {
  "several sources, strong trade-off": { supply: SEVERAL, power: 2 },
  "several sources, weak trade-off": { supply: SEVERAL, power: 0.5 },
  "one source, strong trade-off": { supply: { sun: 0, plants: 36, patches: 0 }, power: 2 },
  "several sources, half untrained": { supply: SEVERAL, power: 2, half: true },
  "half untrained, twice the sunlight": { supply: { ...SEVERAL, sun: 40 }, power: 2, half: true },
  "the same, then the sun fades": { supply: { ...SEVERAL, sun: 40 }, power: 2, half: true, fade: true },
};

export default {
  id: "E34",
  slug: "energy-sources",
  stage: 6,
  title: "Several sources of energy",
  principles: ["R2", "R6", "S2"],
  question: "Does one world with several sources of energy split into different ways of living, and does that depend on how much is lost by being good at everything?",
  hypothesis:
    "With sunlight, scattered plants, rich patches, and other creatures as sources, and organs that work better when a body invests in one of them, populations end up with at least 0.5 more different diets than populations in which a bit of every organ works well.",
  control:
    "The same sources with a weak trade-off, and one source that gives the same energy in total. All populations of a seed start from the same foragers, with organs drawn at random. Different diets are counted as an effective number. It is 1 when all creatures eat alike and 4 when every source has its own specialists in equal numbers. In another group half of the founders have random brains, so that some hardly move, and a further group also gets twice the sunlight. In the last group that sunlight fades to nothing between 60% and 80% of the run.",
  rule: "If supported, the same sources and organs move to the bodies that grow from one kind of part. If ways of living do not depend on the trade-off, place and timing of food are tested next.",
  config: { seeds: 10, T: 3000, gens: 40, pop: 64, every: 100 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    // Foragers that already steer to plants and patches, so that failure to find
    // food does not hide the effect of the sources.
    const first = evolve({
      evaluate: (g, w, gen) => flatLife(g, w, { phenotype: developMirror(g, FLAT_PLAN), cues: [LIGHT, HEAT], dt: gen % 2 ? 0.1 : 0.05, brainPrice: 0.3 }).fitness,
      init: randomMirror, rng: new RNG(`E34/first/${seed}`), ga: { gens: c.gens, pop: c.pop, worlds: 2, finalWorlds: 2 },
    });
    const draw = new RNG(`E34/organs/${seed}`);
    const founders = range(96).map((k) => {
      const g = randomForager(draw);
      g.set(first.population[k % Math.min(16, first.population.length)]);
      return g;
    });
    const { fade, half, ...o } = ARMS[cond];
    // Foragers never stop moving, which leaves cannot pay for. So in one group
    // every second founder has a brain with random genes.
    if (half) for (let k = 0; k < founders.length; k += 2) founders[k].set(randomMirror(draw));
    const w = new SourceWorld(new RNG(`E34/${cond}/${seed}`), { ...o, fade: fade ? { source: "sun", from: 0.6 * c.T, to: 0.8 * c.T } : null }, founders);
    const series = [];
    const every = Math.min(c.every, c.T / 10);
    for (let t = 1; t <= c.T * 10; t++) {
      w.step();
      if (t % (every * 10)) continue;
      const l = livings(w.agents);
      const fast = l.speed.map((v, k) => (k && v !== null ? [v, l.share[k]] : [0, 0]));
      const others = fast.reduce((s, [, n]) => s + n, 0);
      series.push({
        t: Math.round(w.t), n: w.agents.length, kinds: round(l.kinds, 3), mixed: round(l.mixed, 3), share: l.share.map((v) => round(v, 3)),
        still: l.speed[0] === null ? null : round(l.speed[0], 3), moving: others ? round(fast.reduce((s, [v, n]) => s + v * n, 0) / others, 3) : null,
      });
    }
    const last = series.slice(-Math.round(0.2 * series.length));
    const before = series.slice(Math.round(0.4 * series.length), Math.round(0.6 * series.length));
    const avg = (list, f) => { const v = list.map(f).filter((x) => x !== null); return v.length ? round(mean(v)) : null; };
    const both = last.filter((s) => s.still !== null && s.moving !== null);
    const all = Object.values(w.deaths).reduce((a, b) => a + b, 0);
    // One creature for each way of living, for the simulator.
    const pick = SOURCES.map((_, k) => w.agents.filter((a) => a.age >= 10 && a.income[k] > 0.5 * a.income.reduce((x, y) => x + y, 0)).sort((a, b) => b.energy - a.energy)[0]);
    return {
      metrics: {
        kinds: avg(last, (s) => s.kinds), before: avg(before, (s) => s.kinds), n: avg(last, (s) => s.n), nBefore: avg(before, (s) => s.n), mixed: avg(last, (s) => s.mixed),
        ...Object.fromEntries(SOURCES.map((s, k) => [s, avg(last, (x) => x.share[k])])),
        still: avg(both, (s) => s.still), moving: avg(both, (s) => s.moving), slower: avg(both, (s) => s.moving - s.still),
        eaten: round(w.deaths.eaten / all), generation: round(mean(w.agents.map((a) => a.gen)), 1),
      },
      series, examples: pick.map((a) => (a ? { organs: organs(a.genome).map((v) => round(v, 3)), genome: pack(a.genome.subarray(0, MIRROR_SIZE)) } : null)),
    };
  },
  primary: { kind: "between", a: "several sources, strong trade-off", b: "several sources, weak trade-off", metric: "kinds", min: 0.5 },
  secondary: [
    { kind: "between", a: "several sources, strong trade-off", b: "one source, strong trade-off", metric: "kinds", min: 0.5, label: "Different diets, several sources against one" },
    { kind: "between", a: "several sources, half untrained", b: "several sources, strong trade-off", metric: "sun", min: 0.1, label: "Share of creatures that live on sunlight, half of the founders untrained against all trained" },
    { kind: "between", a: "half untrained, twice the sunlight", b: "several sources, half untrained", metric: "sun", min: 0.1, label: "Share of creatures that live on sunlight, twice the sunlight" },
    { kind: "within", cond: "half untrained, twice the sunlight", a: "moving", b: "still", min: 0.3, label: "Half untrained, twice the sunlight: speed of creatures that live on food against those that live on sunlight" },
    { kind: "between", a: "several sources, weak trade-off", b: "several sources, strong trade-off", metric: "mixed", min: 0.2, label: "Share of creatures with mixed income, weak against strong trade-off" },
    { kind: "within", cond: "the same, then the sun fades", a: "before", b: "kinds", min: 0, label: "Different diets, before and after sunlight fades" },
    { kind: "within", cond: "the same, then the sun fades", a: "nBefore", b: "n", min: 0, label: "Number of creatures, before and after sunlight fades" },
  ],
};

import { RNG } from "../engine/rng.js";
import { evolve, priceAt } from "../engine/evolve.js";
import { HEAT, LIGHT, SOUND } from "../engine/senses.js";
import { SENSES } from "../engine/genome.js";
import { growOnce } from "../engine/mirror.js";
import { UPKEEP, developSensed, randomSensed, sensedLife } from "../engine/sensors.js";
import { mean, overWorlds, pack, range, round } from "./common.js";

const ARMS = {
  light: { cue: LIGHT },
  heat: { cue: HEAT },
  "light, sensors free": { cue: LIGHT, free: true },
  "light, fixed places": { cue: LIGHT, placed: false },
};
const STEPS = [{ dt: 0.01, substeps: 2 }, { dt: 0.007, substeps: 2 }, { dt: 0.004, substeps: 1 }];

export default {
  id: "E26",
  slug: "sensors",
  stage: 5,
  title: "Genes that choose and place the sensors",
  principles: ["S7", "S2", "S4", "S5", "S6", "D3", "R2"],
  question: "When every sensor has a price, do lineages keep the senses that their world rewards, lose the others, and place them where they help?",
  hypothesis:
    "Lineages keep light sensors where food gives off light and lose them where it gives off heat. At the end, the light world has at least 0.5 more pairs of light sensors per body than the heat world.",
  control:
    "The same genome in both worlds, with half of all sensors built at the start. A group whose sensors cost nothing shows what chance does to a useless sense. A group whose sensors sit at the front corners shows what choosing a place is worth.",
  rule: "If senses follow the world, sensor genes stay in later 3D worlds. If the price only removes sensors of every kind, it is lowered before anything else is tried.",
  config: { seeds: 8, gens: 80, pop: 64, price: 0.05, angle: 1.2, life: 8, tests: 24 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const { cue, free = false, placed = true } = ARMS[cond];
    const grow = growOnce((g) => developSensed(g, { placed }));
    // Sensors that cost nothing get back what the engine takes for them.
    const refund = (ph, life) => (free ? life * ph.sensors.reduce((s, q) => s + UPKEEP.sensor + UPKEEP.sensitivity * Math.min(20, ph.gains[q.sense]), 0) : 0);
    const res = evolve({
      evaluate: (g, w, gen) => {
        const ph = grow(g);
        const price = c.price * priceAt(gen, c.gens, 0.2, 0.5);
        return price * refund(ph, c.life) + STEPS.reduce((s, step) => s + sensedLife(ph, w.fork(step.dt), {
          ...step, cue, price, life: c.life, foodAngle: 0.4 + (c.angle - 0.4) * priceAt(gen, c.gens, 0.2, 0.6),
        }).fitness / STEPS.length, 0);
      },
      init: randomSensed,
      rng: new RNG(`E26/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: 1, finalWorlds: 4 },
    });
    const ph = grow(res.champion);
    const test = (o) =>
      overWorlds(c.tests, `E26/test/${seed}`, (rng) => {
        const r = sensedLife(ph, rng, { dt: 0.0025, substeps: 1, cue, life: c.life, foodAngle: c.angle, ...o });
        return { path: r.path, progress: r.progress, eaten: r.eaten };
      });
    // Sensors are averaged over the final population, which is steadier than one body.
    const all = res.population.map((g) => developSensed(g, { placed }).sensors);
    const pairs = Object.fromEntries(SENSES.map((name, k) => [name, round(mean(all.map((l) => l.filter((q) => q.sense === k).length)))]));
    const eyes = ph.sensors.filter((q) => q.sense === cue);
    return {
      metrics: {
        ...test({}), progressBlind: test({ lesion: [cue] }).progress, pairs: round(mean(all.map((l) => l.length))), ...pairs, never: pairs[SENSES[SOUND]],
        along: eyes.length ? round(mean(eyes.map((q) => q.along))) : null, facing: eyes.length ? round((mean(eyes.map((q) => q.facing)) * 180) / Math.PI, 1) : null,
        legs: ph.shape.legs.filter((l) => l.present).length, synapses: ph.src.length,
      },
      sensors: ph.sensors.map((q) => ({ sense: SENSES[q.sense], along: round(q.along, 2), out: round(q.out, 2), up: round(q.up, 2), facing: round((q.facing * 180) / Math.PI, 0) })),
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]),
      genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "light", b: "heat", metric: "light", min: 0.5 },
  secondary: [
    { kind: "between", a: "heat", b: "light", metric: "heat", min: 0.5, label: "Pairs of heat sensors, heat world against light world" },
    { kind: "between", a: "light, sensors free", b: "light", metric: "never", min: 0.5, label: "Pairs of sound sensors, which are never useful: free against priced" },
    { kind: "between", a: "light", b: "light, fixed places", metric: "progress", min: 0.5, label: "Ground gained, chosen places against fixed places" },
    { kind: "within", cond: "light", a: "progress", b: "progressBlind", min: 0.5, label: "Light world: intact against light sensors removed" },
    { kind: "within", cond: "heat", a: "progress", b: "progressBlind", min: 0.5, label: "Heat world: intact against heat sensors removed" },
  ],
};

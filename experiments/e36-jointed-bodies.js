import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { creatureLife, describe, developCreature, randomCreature } from "../engine/creature.js";
import { growOnce } from "../engine/mirror.js";
import { LIGHT } from "../engine/senses.js";
import { mean, overWorlds, pack, range, round } from "./common.js";

const ARMS = {
  "joints and a beat": { rhythm: true, limb: 8 },
  "joints, no beat": { rhythm: false, limb: 8 },
  "one-piece limbs and a beat": { rhythm: true, limb: 1 },
};

export default {
  id: "E36",
  slug: "jointed-bodies",
  stage: 7,
  title: "Bodies grown from one kind of part",
  principles: ["M4", "R7", "M2", "V2"],
  question: "Can bodies with joints and any number of limbs grow from one kind of part and learn to walk to food through evolution, and does it help when muscles have a beat of their own?",
  hypothesis:
    "Bodies whose muscles have a beat of their own, which the brain can change, gain at least 1 m more on the food in 8 s than bodies whose joints move only when brain cells tell them to.",
  control:
    "The same genes for growth and brain without a beat, and limbs that stay in one piece. Champions are tested at a time step a quarter as long as the one used in evolution, with food on both sides, and with the light sense removed. Tissue, growth, and work cost nothing here, so that the price does not decide the shape before there is a gait.",
  rule: "If supported, the beat stays, and the same parts are tried in thicker media, where flat parts can carry a body. If bodies walk but do not steer, sensing of the joints is added first.",
  config: { seeds: 8, gens: 80, pop: 64, angle: 1.2, life: 6, tests: 16 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const { rhythm, limb } = ARMS[cond];
    const develop = (g) => developCreature(g, { limb });
    const grow = growOnce(develop);
    const wider = (gen) => 0.4 + (c.angle - 0.4) * Math.max(0, Math.min(1, (gen / c.gens - 0.4) / 0.5));
    const res = evolve({
      evaluate: (g, w, gen) => mean([1, -1].map((side) => creatureLife(grow(g), w, {
        rhythm, side, price: 0, life: c.life, foodAngle: wider(gen), substeps: side > 0 === gen % 2 > 0 ? 4 : 6,
      }).fitness)),
      init: randomCreature,
      rng: new RNG(`E36/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: 1, finalWorlds: 3 },
    });
    const ph = develop(res.champion);
    const test = (o) => overWorlds(c.tests, `E36/test/${seed}`, (rng, i) => {
      const r = creatureLife(ph, rng, { rhythm, price: 0, life: 8, foodAngle: c.angle, side: i % 2 ? 1 : -1, substeps: 16, ...o });
      return { path: r.path, progress: r.progress, eaten: r.eaten, spent: r.spent };
    });
    const full = test({});
    const form = describe(ph);
    return {
      metrics: {
        ...full, progressBlind: test({ lesion: [LIGHT] }).progress, coarse: test({ substeps: 4 }).progress,
        ...Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v === null ? null : round(v, 3)])), synapses: ph.src.length,
      },
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]), genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "joints and a beat", b: "joints, no beat", metric: "progress", min: 1 },
  secondary: [
    { kind: "between", a: "joints and a beat", b: "one-piece limbs and a beat", metric: "progress", min: 0.5, label: "Ground gained, jointed limbs against one-piece limbs" },
    { kind: "within", cond: "joints and a beat", a: "progress", b: "progressBlind", min: 0.5, label: "Joints and a beat: intact against light sense removed" },
    { kind: "between", a: "joints and a beat", b: "joints, no beat", metric: "path", min: 1, label: "Distance covered, beat against no beat" },
  ],
};

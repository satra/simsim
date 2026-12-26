import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { describe } from "../engine/creature.js";
import { growOnce } from "../engine/mirror.js";
import { LIGHT } from "../engine/senses.js";
import { atLimit, settle } from "../engine/settle.js";
import { SensingWorld, developSensing, randomSensing, sensingLife } from "../engine/stretch.js";
import { mean, overWorlds, pack, range, round } from "./common.js";

const ARMS = {
  "neither": { joints: false, settled: false },
  "joint sense": { joints: true, settled: false },
  "sensitive cells": { joints: false, settled: true },
  "both": { joints: true, settled: true },
};

// How often motor cells sit at the end of their range, and how much their mean
// output differs between food on the left and food on the right.
function motorCells(ph, opts, seed) {
  const n = ph.joints.length;
  if (!n) return { stuck: null, light: null };
  const from = ph.plan.idx.motor;
  let stuck = 0;
  const [l, r] = [1, -1].map((side) => {
    const w = new SensingWorld(ph, new RNG(`E41/cells/${seed}`), { ...opts, side });
    const m = new Float64Array(n);
    for (let t = 0; t < 100; t++) {
      w.step();
      stuck += atLimit(w.brain.x, from, n) / 200;
      for (let k = 0; k < n; k++) m[k] += w.brain.y[from + k] / 100;
    }
    return m;
  });
  return { stuck: round(stuck, 3), light: round(mean(Array.from(l, (v, k) => Math.abs(v - r[k]))), 3) };
}

export default {
  id: "E41",
  slug: "sensitive-cells",
  stage: 7,
  title: "Joint sense and cells that stay sensitive",
  principles: ["L3", "S1", "M4", "V2"],
  question: "Do walking bodies with many joints turn toward food once muscles report their own length, or once cells keep themselves sensitive before birth?",
  hypothesis: "Jointed bodies with a sense of joint angle and cells that stay sensitive gain at least 0.5 m more on food at the side in 8 s than bodies with neither.",
  control: "The same bodies and muscle beat with only one of the two, and with neither. Champions are tested with the light sense removed, with the joint sense removed, and at a finer time step. Food lies to the side from the first generation in every group. Tissue and work cost nothing, as in E36.",
  rule: "If supported, the better of the two stays in all grown bodies, and the sources of energy move to them. If not, the number of muscles that one brain signal reaches is tested next.",
  config: { seeds: 6, gens: 60, pop: 64, angle: 1.2, life: 6, tests: 16 },
  jobs: (c) => Object.keys(ARMS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const { joints, settled } = ARMS[cond];
    const develop = (g) => {
      const ph = developSensing(g, { limb: 8 });
      return settled ? settle(ph) : ph;
    };
    const grow = growOnce(develop);
    const base = { joints, rhythm: true, price: 0, foodAngle: c.angle };
    const res = evolve({
      evaluate: (g, w, gen) => mean([1, -1].map((side) => sensingLife(grow(g), w, { ...base, side, life: c.life, substeps: side > 0 === gen % 2 > 0 ? 4 : 6 }).fitness)),
      init: randomSensing,
      rng: new RNG(`E41/${cond}/${seed}`),
      ga: { gens: c.gens, pop: c.pop, worlds: 1, finalWorlds: 3 },
    });
    const ph = develop(res.champion);
    const test = (o) => overWorlds(c.tests, `E41/test/${seed}`, (rng, i) => {
      const r = sensingLife(ph, rng, { ...base, life: 8, side: i % 2 ? 1 : -1, substeps: 16, ...o });
      return { path: r.path, progress: r.progress, eaten: r.eaten };
    });
    return {
      metrics: {
        ...test({}), progressBlind: test({ lesion: [LIGHT] }).progress, progressNumb: test({ joints: false }).progress, coarse: test({ substeps: 4 }).progress,
        ...motorCells(ph, { ...base, substeps: 8 }, seed),
        ...Object.fromEntries(Object.entries(describe(ph)).map(([k, v]) => [k, v === null ? null : round(v, 3)])), synapses: ph.src.length,
      },
      history: res.history.map((h) => [round(h.best, 3), round(h.median, 3)]), genome: pack(res.champion),
    };
  },
  primary: { kind: "between", a: "both", b: "neither", metric: "progress", min: 0.5 },
  secondary: [
    { kind: "between", a: "sensitive cells", b: "neither", metric: "progress", min: 0.5, label: "Ground gained, sensitive cells against neither" },
    { kind: "between", a: "joint sense", b: "neither", metric: "progress", min: 0.5, label: "Ground gained, joint sense against neither" },
    { kind: "within", cond: "both", a: "progress", b: "progressBlind", min: 0.5, label: "Both: intact against light sense removed" },
    { kind: "between", a: "neither", b: "sensitive cells", metric: "stuck", min: 0.2, label: "Motor cells at the end of their range, neither against sensitive cells" },
  ],
};

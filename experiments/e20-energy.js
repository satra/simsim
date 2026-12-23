import { RNG } from "../engine/rng.js";
import { evolve } from "../engine/evolve.js";
import { growOnce } from "../engine/mirror.js";
import { developMemory, memoryLife, randomMemory } from "../engine/memory.js";
import { Transformer } from "../engine/transformer.js";
import { FORMS, tokenLife } from "../engine/choice-tokens.js";
import { brainOps } from "../engine/ops.js";
import { ARMS } from "./memory-common.js";
import { mean, pack, range, round } from "./common.js";

const LIFE = 64; // seconds in one life of 32 trials
const NETS = {
  "transformer, stream": { form: "stream", d: 4, heads: 1, lr: 0.01, batches: 400 },
  "transformer, stream, wide": { form: "stream", d: 8, heads: 2, lr: 0.005, batches: 200 },
  "transformer, trials": { form: "trials", d: 4, heads: 1, lr: 0.01, batches: 200 },
};
const STEP = { brain: 0.05, "brain, coarse steps": 0.25 };

export default {
  id: "E20",
  slug: "energy",
  stage: 4,
  title: "Operations for learning, brains against transformers",
  principles: ["P1", "P2", "P3", "L2"],
  question: "Do evolved brains learn the choice task with far fewer operations than small transformers do?",
  hypothesis:
    "An evolved brain spends at most one tenth of the operations per life of a transformer that reads the same sensor stream. In log10 units, the difference is at least 1.",
  control:
    "The same task, with swaps at random times and the same receptor noise. The transformers are the smallest that learn it. One reads what the receptors carry twice per second, and one gets each trial as a ready-made token.",
  rule: "If the brains are not cheaper, the largest term in their cost is the next target. If they are, the comparison moves to tasks with more to remember.",
  config: { seeds: 8, gens: 80, pop: 96, worlds: 6, tests: 100, batch: 16 },
  jobs: (c) => [...Object.keys(STEP), ...Object.keys(NETS)].flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    return cond in STEP ? brainRun(cond, seed, c) : netRun(cond, seed, c);
  },
  primary: { kind: "between", a: "transformer, stream", b: "brain", metric: "logOps", min: 1 },
  secondary: [
    { kind: "between", a: "transformer, stream", b: "brain, coarse steps", metric: "logOps", min: 1, label: "Operations per life (log10), stream transformer against brain with coarse steps" },
    { kind: "between", a: "transformer, trials", b: "brain", metric: "logOps", min: 1, label: "Operations per life (log10), trial transformer against brain" },
    { kind: "between", a: "transformer, stream", b: "brain", metric: "logTrain", min: 1, label: "Operations to reach the final state (log10), stream transformer against brain" },
    { kind: "between", a: "transformer, stream", b: "brain", metric: "score", min: 0.1, label: "Score, stream transformer against brain" },
    { kind: "between", a: "brain, coarse steps", b: "brain", metric: "score", min: 0.1, label: "Score, brain with coarse steps against brain" },
  ],
};

function brainRun(cond, seed, c) {
  const dt = STEP[cond];
  const brain = ARMS.both;
  const grow = growOnce((g) => developMemory(g));
  const cost = growOnce((g) => (brainOps(grow(g), brain).perStep * LIFE) / dt);
  let total = 0;
  const curve = [];
  const res = evolve({
    evaluate: (g, w) => {
      total += cost(g);
      return memoryLife(grow(g), w, { brain, dt }).fitness;
    },
    init: randomMemory,
    rng: new RNG(`E20/${cond}/${seed}`),
    ga: { gens: c.gens, pop: c.pop, worlds: c.worlds, finalWorlds: 48 },
    onGen: (gen, scored) => {
      if (gen % 4 && gen !== c.gens - 1) return;
      const ph = developMemory(scored[0].g);
      curve.push([round(Math.log10(total), 3), round(mean(range(40).map((i) => memoryLife(ph, new RNG(`E20/probe/${seed}/${gen}#${i}`), { brain, dt }).score)), 3)]);
    },
  });
  const ph = grow(res.champion);
  const ops = brainOps(ph, brain);
  let act = 0;
  let n = 0;
  const lives = range(c.tests).map((i) => memoryLife(ph, new RNG(`E20/test/${seed}#${i}`), { brain, dt }));
  memoryLife(ph, new RNG(`E20/activity/${seed}`), { brain, dt, record: ({ brain: b }) => {
    for (let i = ph.plan.idx.inter; i < ph.n; i++) if (ph.alive[i]) (act += Math.abs(b.y[i])), n++;
  } });
  const perLife = (ops.perStep * LIFE) / dt;
  return {
    metrics: {
      score: round(mean(lives.map((r) => r.score))), ops: perLife, logOps: round(Math.log10(perLife)), logTrain: round(Math.log10(total)),
      cells: ops.cells, synapses: ops.synapses, numbers: ops.synapses + 5 * ops.cells, activity: round(act / n),
    },
    curve, genome: pack(res.champion),
  };
}

function netRun(cond, seed, c) {
  const { form, d, heads, lr, batches } = NETS[cond];
  const steps = c.gens < 10 ? 3 : batches; // smoke runs stay short
  const rng = new RNG(`E20/${cond}/${seed}`);
  const net = new Transformer({ d, heads, T: 32 * FORMS[form].perTrial, inputs: FORMS[form].inputs }, rng);
  const curve = [];
  let perLife = 0;
  const test = (n, tag) => {
    const before = net.macs;
    const s = mean(range(n).map((i) => tokenLife(net, new RNG(`E20/${tag}/${seed}#${i}`), { form }).score));
    perLife = (net.macs - before) / n;
    net.macs = before; // testing is not training
    return s;
  };
  // A backward pass costs about twice a forward pass. Updating the parameters
  // costs about 12 operations each.
  const spent = () => 3 * net.macs + 12 * net.size() * net.steps;
  for (let b = 0; b < steps; b++) {
    for (let i = 0; i < c.batch; i++) net.backward(tokenLife(net, rng, { form, explore: 0.1 }).d);
    net.adam(lr, 1 / (c.batch * 32));
    if (b % Math.max(1, steps / 20) === 0 || b === steps - 1) curve.push([round(Math.log10(spent()), 3), round(test(40, `probe/${b}`), 3)]);
  }
  const score = test(c.tests, "test");
  return {
    metrics: { score: round(score), ops: perLife, logOps: round(Math.log10(perLife)), logTrain: round(Math.log10(spent())), numbers: net.size() },
    curve,
  };
}

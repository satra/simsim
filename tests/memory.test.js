import test from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { MEMORY_SIZE, MemoryBrain, STORES, afterSilence, developMemory, memoryLife, randomMemory } from "../engine/memory.js";
import { Receptors } from "../engine/senses.js";
import { Transformer } from "../engine/transformer.js";
import { FORMS, tokenLife } from "../engine/choice-tokens.js";
import { brainOps, neededCells } from "../engine/ops.js";
import { onset } from "../experiments/memory-common.js";

const both = { plastic: true, cells: true };

test("each erasure clears its own store and no other", () => {
  const rng = new RNG("erase");
  const kept = (b, r) => ({ activity: b.x, fatigue: b.a, cells: b.h, synapses: b.w.map((w, k) => w - b.ph.w[k]), receptors: r.adaptation });
  const size = (v) => v.reduce((s, x) => s + Math.abs(x), 0);
  let seen = 0;
  for (let k = 0; k < 40; k++) {
    const ph = developMemory(randomMemory(rng));
    for (const store of STORES) {
      const { brain, rec } = memoryLife(ph, new RNG(`e${k}`), { brain: both, trials: 6 });
      const before = Object.fromEntries(Object.entries(kept(brain, rec)).map(([n, v]) => [n, size(v)]));
      if (!before.cells || !before.synapses) continue;
      brain.erase(store, rec);
      const after = Object.fromEntries(Object.entries(kept(brain, rec)).map(([n, v]) => [n, size(v)]));
      for (const n of STORES) assert.equal(after[n], n === store ? 0 : before[n]);
      assert.equal(after.receptors, store === "fatigue" ? 0 : before.receptors);
      seen++;
    }
  }
  assert.ok(seen > 8);
});

test("without lasting stores, the memory brain matches the plain one", () => {
  const ph = developMemory(randomMemory(new RNG("plain")));
  const a = memoryLife(ph, new RNG("w"), { brain: { plastic: false, cells: false } });
  const b = memoryLife({ ...ph, kappa: ph.kappa.map(() => 0) }, new RNG("w"), { brain: { plastic: false, cells: true } });
  assert.deepEqual(a.outcomes, b.outcomes);
  assert.equal(a.spent, b.spent);
});

test("no fixed response scores in the memory world, and silence alone changes nothing about that", () => {
  const rng = new RNG("chance");
  let s = 0;
  const n = 300;
  for (let k = 0; k < n; k++) {
    const ph = developMemory(randomMemory(rng));
    s += memoryLife(ph, rng, { brain: { plastic: false }, erase: STORES, pauses: 2, silence: 1, trials: 16 }).score / n;
  }
  assert.ok(Math.abs(s) < 0.04, `mean score ${s}`);
});

test("two lives that differ only in meaning start alike", () => {
  const ph = developMemory(randomMemory(new RNG("pair")));
  const r = afterSilence(ph, () => new RNG("same"), { brain: { plastic: false }, trials: 2, tasteTime: 0 }, 1);
  assert.ok(r.apart < 1e-9); // nothing was tasted, so nothing can differ
});

test("onset asks for three passes in a row", () => {
  assert.equal(onset([0, 0.3, 0, 0.3, 0.3, 0.3], 0.25), 3);
  assert.equal(onset([0, 0.3, 0], 0.25), 3);
});

test("transformer gradients match finite differences", () => {
  const rng = new RNG("gradient");
  const net = new Transformer({ d: 4, heads: 2, layers: 2, T: 5, hidden: 2 }, rng);
  const tokens = Array.from({ length: 5 }, () => Array.from({ length: 4 }, () => rng.normal()));
  const goal = tokens.map(() => rng.normal());
  const run = () => {
    net.reset();
    return tokens.map((t, i) => net.forward(t)[0] - goal[i]);
  };
  const loss = () => run().reduce((s, e) => s + 0.5 * e * e, 0);
  net.backward(run().map((e) => [e]));
  for (const { v, g } of Object.values(net.p)) {
    for (let i = 0; i < v.length; i += 5) {
      const was = v[i];
      v[i] = was + 1e-5;
      const up = loss();
      v[i] = was - 1e-5;
      const down = loss();
      v[i] = was;
      assert.ok(Math.abs((up - down) / 2e-5 - g[i]) < 1e-7);
    }
  }
});

test("operations follow the sizes of the network", () => {
  const net = new Transformer({ d: 4, heads: 1, T: 32, inputs: FORMS.trials.inputs }, new RNG("ops"));
  tokenLife(net, new RNG("life"), { form: "trials" });
  // Per token: input 16, Q K V O 64, perceptron 128, output 4. Attention at
  // token t: 2 (t + 1) 4, and one exponential per earlier token.
  let expected = 32 * (16 + 64 + 128 + 4);
  for (let t = 1; t <= 32; t++) expected += 8 * t + 10 * t;
  assert.equal(net.macs, expected);
});

test("cells that cannot reach a motor are left out of the cost", () => {
  const rng = new RNG("need");
  for (let k = 0; k < 20; k++) {
    const ph = developMemory(randomMemory(rng));
    const need = neededCells(ph, false);
    const silent = { ...ph, alive: ph.alive.map((v, i) => v && need[i]) };
    const o = { brain: { plastic: false }, trials: 4 };
    // Removing them must not change behavior.
    assert.deepEqual(memoryLife(ph, new RNG(`n${k}`), o).outcomes, memoryLife(silent, new RNG(`n${k}`), o).outcomes);
    assert.ok(brainOps(ph).cells <= ph.n);
  }
});

test("cell memory follows its genes, and the genome has the stated size", () => {
  const g = randomMemory(new RNG("size"));
  assert.equal(g.length, MEMORY_SIZE);
  const ph = developMemory(g);
  const b = new MemoryBrain({ ...ph, kappa: ph.kappa.fill(0) }, both);
  const r = new Receptors(ph);
  for (let t = 0; t < 100; t++) {
    r.sense(new Float64Array(12).fill(1), b.input, 0.05, new RNG("s"));
    b.step(0.05);
  }
  assert.ok(b.h.every((v) => v === 0));
});

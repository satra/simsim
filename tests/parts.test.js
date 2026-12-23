import test from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { MemoryBrain, developMemory, randomMemory } from "../engine/memory.js";
import { PARTS, developWithout } from "../engine/parts.js";

test("each removal takes away its part and keeps the genome", () => {
  const rng = new RNG("parts");
  let pruned = 0;
  let far = 0;
  for (let k = 0; k < 20; k++) {
    const g = randomMemory(rng);
    const copy = Float64Array.from(g);
    const full = developMemory(g);
    const ph = Object.fromEntries(Object.keys(PARTS).map((p) => [p, developWithout(g, p)]));
    assert.deepEqual(g, copy);
    assert.deepEqual(ph.none.w, full.w);
    assert.equal(ph.gaps.gw.length, 0);
    assert.ok(ph.adaptation.adapt.every((v) => v === 0));
    assert.equal(new Set(ph.timing.tau).size, 1);
    const { inter, modulator } = full.plan.idx;
    assert.ok(ph.between.alive.slice(inter, modulator).every((v) => v === 0));
    assert.equal(ph.period.rule.floor, 1);
    assert.equal(ph.decay.rule.decay + ph.decay.cellRule.decay, 0);
    pruned += ph.pruning.src.length - full.src.length;
    far += ph.distance.src.length - full.src.length;
    const sign = new Map();
    ph.signs.w.forEach((w, q) => {
      const j = ph.signs.src[q];
      if (sign.has(j)) assert.equal(Math.sign(w), sign.get(j));
      sign.set(j, Math.sign(w));
    });
  }
  assert.ok(pruned > 0 && far > 0);
});

test("with an open gate, learning is on whatever the senses say", () => {
  const rng = new RNG("gate");
  for (let k = 0; k < 10; k++) {
    const ph = developWithout(randomMemory(rng), "gate");
    const m = ph.plan.idx.modulator;
    const b = new MemoryBrain(ph, { plastic: true });
    for (let t = 0; t < 400; t++) {
      for (let i = 0; i < ph.plan.idx.inter; i++) b.input[i] = 2 * rng.normal();
      b.step(0.05);
      if (t > 60) assert.ok(b.y[m] > 0.4 && b.y[m] < 0.7);
    }
  }
});

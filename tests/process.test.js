import test from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { NS } from "../engine/genome.js";
import { bodyLife } from "../engine/tissue.js";
import { LENGTH_GENE, ProcessSheet, developProcess, processLife, randomProcess } from "../engine/process.js";

test("without a process, a life is the one that tissue.js computes", () => {
  for (let i = 0; i < 6; i++) {
    const ph = developProcess(randomProcess(new RNG(`p${i}`)), { grow: false });
    for (const reach of [0, 3]) {
      const a = processLife(ph, new RNG(`w${i}`), { reach });
      const b = bodyLife({ ...ph, force: 0 }, new RNG(`w${i}`), { reach });
      assert.equal(a.gained, b.gained);
      assert.ok(Math.abs(a.spent - b.spent) < 1e-9);
    }
  }
});

test("a long process carries the difference between left and right to the back", () => {
  const g = new Float64Array(randomProcess(new RNG("x")).length);
  const set = (length) => {
    const ph = developProcess(g);
    ph.length = length;
    ph.S.fill(0);
    ph.S[0] = 2; // light makes the first substance
    ph.read.set([3, 0, 0]);
    ph.same.set([0, 3, 0]);
    ph.out.set([0, 1, 0]);
    const sheet = new ProcessSheet(ph);
    const r = new Float64Array(2 * NS);
    r[0] = 1; // light on the left
    for (let t = 0; t < 200; t++) sheet.step(0.05, r, 0, 0);
    const [l, q] = sheet.output(3);
    return l - q;
  };
  assert.ok(set(3) > 5 * Math.abs(set(0)) && set(3) > 0.1);
  assert.ok(set(2) > set(1) && set(3) > set(2), "every step longer helps");
});

test("length costs energy, and nobody starts with a process", () => {
  const g = randomProcess(new RNG("c"));
  assert.equal(developProcess(g).length, 0);
  g[LENGTH_GENE] = 1;
  const ph = developProcess(g);
  assert.equal(ph.length, 2);
  const cost = (p) => processLife(p, new RNG("d"), { lesion: [0, 1, 2, 3, 4, 5], life: 5 }).spent;
  assert.ok(cost(ph) > cost({ ...ph, length: 0 }));
});

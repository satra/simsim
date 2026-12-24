import test from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { NS } from "../engine/genome.js";
import { BODY_SIZE, NERVE_GENE, ROWS, SUBSTANCES, Sheet, bodyLife, developBody, randomBody, sheetMemory } from "../engine/tissue.js";

const quiet = () => {
  const ph = developBody(new Float64Array(BODY_SIZE));
  return { ...ph, D: Float64Array.from([3, 3, 3]) };
};

test("without reactions, substances spread and fade, and no cell overshoots", () => {
  const sheet = new Sheet(quiet());
  sheet.c[0] = 1;
  const r = new Float64Array(2 * NS);
  let before = 1;
  for (let t = 0; t < 40; t++) {
    sheet.step(0.05, r, 0, 0);
    const sum = sheet.c.reduce((s, v) => s + v, 0);
    assert.ok(sum < before && sheet.c.every((v) => v >= 0 && v < 1));
    before = sum;
  }
});

test("a signal arrives later and weaker with distance, and in larger bodies", () => {
  const drive = (row, size) => {
    const ph = quiet();
    ph.S[0] = 3; // light makes the first substance
    ph.out[0] = 1;
    const sheet = new Sheet(ph, size);
    const r = new Float64Array(2 * NS);
    r[0] = 1; // light on the left
    for (let t = 0; t < 20; t++) sheet.step(0.01, r, 0, 0);
    return sheet.output(row);
  };
  for (let row = 1; row < ROWS; row++) assert.ok(drive(row, 1)[0] < drive(row - 1, 1)[0]);
  assert.ok(drive(3, 2)[0] < drive(3, 1)[0]);
  const [l, q] = drive(0, 1);
  assert.ok(l > 2 * q);
});

test("neurons are built by their gene, act with its strength, and cost energy", () => {
  const g = randomBody(new RNG("gene"));
  assert.equal(developBody(g).nerves, null);
  g[NERVE_GENE] = 0.01;
  const weak = developBody(g);
  assert.ok(weak.nerves && weak.force < 0.02);
  const a = bodyLife(weak, new RNG("w"), { life: 10 });
  const b = bodyLife(developBody(g, { nerves: false }), new RNG("w"), { life: 10 });
  assert.ok(a.neural > 0 && b.neural === 0);
  assert.equal(new Sheet(weak).c.length, 2 * ROWS * SUBSTANCES);
});

test("bodies without neurons score zero on average in the learning task", () => {
  const rng = new RNG("zero");
  let s = 0;
  for (let k = 0; k < 200; k++) s += sheetMemory(developBody(randomBody(rng), { nerves: false }), rng, { learn: true, trials: 16 }).score / 200;
  assert.ok(Math.abs(s) < 0.05, `mean ${s}`);
});

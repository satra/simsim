import { test } from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { EYE_SIZE, REACH, WIRES, learnItem, look, randomEye, rings } from "../engine/eye.js";

const SPAN = 2 * REACH + 1, MID = (WIRES - 1) / 2;
const single = () => { const w = new Float64Array(EYE_SIZE); w[MID] = 1; return w; };
const opposed = () => { const w = single(); for (const d of [1, -1, SPAN, -SPAN]) w[MID + d] = -0.15; return w; };

test("one strong wire per cell passes on the whole scene, up to noise", () => {
  const w = single().map((v) => v * 100);
  assert.ok(look(w, { dim: 0, noise: 0.01 }).seen > 0.999);
  assert.ok(look(new Float64Array(EYE_SIZE)).seen === 0);
});

test("what is seen does not depend on where a cell sits or on the sign of its wiring", () => {
  const a = single(), b = new Float64Array(EYE_SIZE);
  b[MID + 1] = -1;
  assert.ok(Math.abs(look(a).seen - look(b).seen) < 1e-12);
});

test("fewer cells see less, and output power matches a simulated scene", () => {
  const w = opposed();
  assert.ok(look(w, { stride: 2 }).seen < look(w).seen);
  // A scene without structure: the variance of the output is the summed square of the wires.
  const s = w.reduce((t, v) => t + v * v, 0);
  assert.ok(Math.abs(look(w, { slope: 0, dim: 0 }).active - s) < 1e-9);
});

test("the pattern measure finds an opposed ring, and not a single wire or random wiring", () => {
  assert.equal(rings(opposed()).motif, 1);
  assert.equal(rings(opposed().map((v) => -v)).motif, 1);
  assert.equal(rings(single()).motif, 0);
  const rng = new RNG("rings");
  let n = 0;
  for (let i = 0; i < 1000; i++) n += rings(randomEye(rng)).motif;
  assert.ok(n < 10);
});

test("a reader learns to report a small item, and nothing through dead wires", () => {
  const mean = (w) => [1, 2, 3, 4].reduce((s, i) => s + learnItem(w, new RNG(`t${i}`)), 0) / 4;
  assert.ok(mean(single()) > 0.5);
  assert.ok(Math.abs(mean(new Float64Array(EYE_SIZE))) < 0.2);
});

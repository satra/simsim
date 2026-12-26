import { test } from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { AREAS_SIZE, attention, developAreas, recallLife, tissue } from "../engine/areas.js";

// Content sets the answer one to one, and a fast connection ties the cue to it.
const PER = AREAS_SIZE / 3;
const wired = () => {
  const g = new Float64Array(AREAS_SIZE);
  for (let k = 0; k < 3; k++) g[k * PER + 27] = 2; // slow fading
  g[2 * PER + 4] = 1; // content to answer, by place
  g[2 * PER + 3] = 1; // cue to answer, fast
  return g;
};
const random = tissue(new RNG("tissue"));
const score = (net, o) => [1, 2, 3, 4, 5, 6, 7, 8].reduce((s, i) => s + recallLife(net, random, new RNG(`life${i}`), o).score, 0) / 8;

test("a fast connection from cue to answer recalls content by its cue", () => {
  const net = developAreas(wired(), { fast: true });
  assert.ok(score(net, { pairs: 4 }) > 0.8);
  const a = attention(net, random, "x", RNG, { pairs: 4 });
  assert.ok(a.match > 0.8 && a.rest < 0.2, JSON.stringify(a));
});

test("without fast connections the same genes recall nothing in particular", () => {
  const net = developAreas(wired(), {});
  assert.ok(score(net, { pairs: 4 }) < 0.6);
  const a = attention(net, random, "x", RNG, { pairs: 4 });
  assert.ok(Math.abs(a.match - a.rest) < 0.15, JSON.stringify(a));
});

test("recall gets worse with more pairs, and nothing carries over to a new life", () => {
  const net = developAreas(wired(), { fast: true });
  assert.ok(score(net, { pairs: 4 }) > score(net, { pairs: 32 }) + 0.2);
  const one = recallLife(net, random, new RNG("same"), { pairs: 4 }).score;
  recallLife(net, random, new RNG("other"), { pairs: 16 });
  assert.equal(recallLife(net, random, new RNG("same"), { pairs: 4 }).score, one);
});

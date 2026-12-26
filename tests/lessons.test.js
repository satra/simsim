import { test } from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { AREAS_SIZE, developAreas, tissue } from "../engine/areas.js";
import { eventOps, lessonLife } from "../engine/lessons.js";

// Taste sets the answer on its side, and a fast connection ties the cue to it.
const PER = AREAS_SIZE / 3;
const wired = () => {
  const g = new Float64Array(AREAS_SIZE);
  for (let k = 0; k < 3; k++) { g[k * PER + 27] = 3; g[k * PER + 23] = -2; }
  g[2 * PER + 4] = 1; // content to answer, by place
  g[2 * PER + 3] = 1; // cue to answer, fast
  return g;
};
const random = tissue(new RNG("tissue"));
const mean = (net, o) => [1, 2, 3, 4, 5, 6, 7, 8].reduce((s, i) => s + lessonLife(net, random, new RNG(`life${i}`), o).recall, 0) / 8;

test("a fast connection that taste can set learns three lessons", () => {
  assert.ok(mean(developAreas(wired(), { fast: true }), { recall: 100 }) > 0.5);
});

test("nothing is learned without fast connections or from scrambled taste", () => {
  assert.ok(Math.abs(mean(developAreas(wired(), {}), { recall: 100 })) < 0.2);
  assert.ok(Math.abs(mean(developAreas(wired(), { fast: true }), { recall: 100, scramble: true })) < 0.4);
});

test("only areas that reach the answer count toward operations", () => {
  const g = wired();
  const before = eventOps(developAreas(g, { fast: true }));
  g[1] = 1; // a rule into the first free area, which leads nowhere
  assert.equal(eventOps(developAreas(g, { fast: true })), before);
  g[2 * PER + 8] = 1; // now it reaches the answer
  assert.ok(eventOps(developAreas(g, { fast: true })) > before);
});

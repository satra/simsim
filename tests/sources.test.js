import { test } from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { FORAGER_SIZE, SourceWorld, livings, organs, randomForager } from "../engine/sources.js";

const eater = (income) => ({ age: 50, path: 10, income });

test("the shares of a body add up to one", () => {
  const rng = new RNG("organs");
  for (let i = 0; i < 20; i++) assert.ok(Math.abs(organs(randomForager(rng)).reduce((a, b) => a + b, 0) - 1) < 1e-12);
});

test("different diets are counted between creatures, not within them", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  near(livings([eater([1, 0, 0, 0]), eater([1, 0, 0, 0])]).kinds, 1);
  near(livings([eater([1, 1, 1, 1]), eater([2, 2, 2, 2])]).kinds, 1);
  near(livings([eater([1, 0, 0, 0]), eater([0, 1, 0, 0]), eater([0, 0, 1, 0]), eater([0, 0, 0, 1])]).kinds, 4);
});

test("a forager that has found nothing yet does not count as living on sunlight", () => {
  const l = livings([eater([0.01, 0, 0, 0]), eater([0.02, 3, 0, 0])]);
  assert.equal(l.share[0], 0);
  assert.equal(l.share[1], 1);
});

test("creatures take no more energy from the sun than falls", () => {
  const w = new SourceWorld(new RNG("sun"), { supply: { sun: 5, plants: 0, patches: 0 }, start: 60, floor: 0, bite: 0 });
  for (let i = 0; i < 200; i++) w.step();
  const got = w.agents.reduce((s, a) => s + a.income[0], 0);
  assert.ok(got > 0 && got < 5 * w.t);
});

test("a supply that fades reaches zero, and biting moves energy with a loss", () => {
  const w = new SourceWorld(new RNG("fade"), { fade: { source: "sun", from: 1, to: 2 } });
  assert.equal(w.supply(0), w.o.supply.sun);
  w.t = 3;
  assert.equal(w.supply(0), 0);
  const b = new SourceWorld(new RNG("bite"), { start: 0, floor: 0, supply: { sun: 0, plants: 0, patches: 0 }, deletion: 0 });
  const teeth = new Float64Array(FORAGER_SIZE), plain = new Float64Array(FORAGER_SIZE);
  teeth[FORAGER_SIZE - 1] = 3;
  plain[FORAGER_SIZE - 1] = -3;
  const hunter = b.add(teeth, 5, 5, 3, null), prey = b.add(plain, 5.1, 5, 3, null);
  b.step();
  assert.ok(hunter.income[3] > 0.1 && prey.energy < 3 - hunter.income[3]);
  assert.ok(hunter.energy + prey.energy < 6);
});

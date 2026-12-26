import test from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { MAX_PARTS, growBody, randomGrowth } from "../engine/growth.js";
import { Linkage } from "../engine/linkage.js";
import { CreatureWorld, creatureLife, developCreature, randomCreature } from "../engine/creature.js";

const box = (length, width, thickness, extra = {}) => ({ parent: -1, side: 0, flip: 1, length, width, thickness, swing: 0, flap: 0, mass: 1000 * length * width * thickness, offset: [0, 0, 0], turn: Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1), ...extra });

test("every grown body is symmetric and stays within its size", () => {
  const sizes = new Set();
  for (let i = 0; i < 100; i++) {
    const b = growBody(randomGrowth(new RNG(`b${i}`)));
    sizes.add(b.length);
    assert.ok(b.length <= MAX_PARTS);
    assert.ok(Math.abs(b.reduce((s, p) => s + p.mass * p.center[1], 0)) < 1e-9);
  }
  assert.ok(sizes.size > 8, "bodies come in many sizes");
});

test("a tumbling body in free fall keeps its momentum, and the error shrinks with the step", () => {
  const parts = growBody(randomGrowth(new RNG("b3")));
  const run = (h) => {
    const w = new Linkage(parts, { floor: false, medium: 0 });
    const r = new RNG("spin");
    w.links.forEach((l) => (l.reach = 99));
    for (let i = 1; i < w.n; i++) w.qd[i] = 3 * r.normal();
    for (let k = 0; k < 6; k++) w.vel[k] = r.normal();
    w.pose();
    const a = w.state();
    for (let t = 0; t < 0.4 / h; t++) w.step(h);
    const b = w.state();
    return [Math.abs(b.velocity[2] - a.velocity[2] + 9.8 * 0.4), Math.abs(b.velocity[0] - a.velocity[0]), Math.abs(b.energy / a.energy - 1)];
  };
  const coarse = run(0.002);
  const fine = run(0.0005);
  fine.forEach((e, k) => assert.ok(e < 0.4 * coarse[k] + 1e-6, `${e} against ${coarse[k]}`));
  assert.ok(fine[2] < 0.05);
});

test("a body at rest on the ground presses with its whole weight", () => {
  const w = new Linkage([box(0.3, 0.2, 0.05)]);
  w.pos = [0, 0, 0.1];
  for (let t = 0; t < 1500; t++) w.step(0.002);
  assert.ok(Math.abs(w.load[0] / (w.mass * 9.8) - 1) < 0.01);
  assert.ok(Math.abs(w.qd[0]) < 1e-9 && Math.hypot(...w.vel) < 1e-3);
});

test("a plate falls to the speed at which the medium carries its weight, slower when flat than on edge", () => {
  const fall = (quat) => {
    const w = new Linkage([box(0.3, 0.3, 0.01)], { floor: false, medium: 12 });
    w.quat = quat;
    w.pose();
    for (let t = 0; t < 3000; t++) w.step(0.002);
    return -w.vel[5];
  };
  const flat = fall([1, 0, 0, 0]);
  const expected = Math.sqrt((0.9 * 9.8 * (1 - 0.012)) / (12 * 0.09));
  assert.ok(Math.abs(flat / expected - 1) < 0.02, `${flat} against ${expected}`);
  assert.ok(fall([Math.SQRT1_2, Math.SQRT1_2, 0, 0]) > 2 * flat);
});

test("a tilted plate slides sideways as it falls: lift from the same rule", () => {
  const w = new Linkage([box(0.3, 0.3, 0.01)], { floor: false, medium: 12 });
  w.quat = [Math.cos(0.2), Math.sin(0.2), 0, 0];
  w.pose();
  for (let t = 0; t < 200; t++) w.step(0.002);
  assert.ok(Math.abs(w.vel[4]) > 0.3, `sideways ${w.vel[4]}`);
});

test("a body cannot push itself through empty space", () => {
  const ph = developCreature(randomCreature(new RNG("space")));
  const w = new CreatureWorld(ph, new RNG("w"), { floor: false, medium: 0, gravity: 0 });
  const a = w.center();
  for (let t = 0; t < 100; t++) w.step();
  assert.ok(Math.hypot(...w.center().map((v, k) => v - a[k])) < 0.02);
});

test("tissue costs energy to build and to keep", () => {
  const ph = developCreature(randomCreature(new RNG("cost")));
  const heavy = { ...ph, parts: ph.parts.map((p) => ({ ...p, mass: 2 * p.mass })), mass: 2 * ph.mass };
  const [a, b] = [ph, heavy].map((p) => creatureLife(p, new RNG("w"), { life: 1, limp: true }));
  assert.ok(b.growth === 2 * a.growth && b.spent > a.spent);
});

test("a vigorous gait goes as far with coarse steps as with fine ones", () => {
  // Limbs that beat hard on the ground. A foot that could grip harder than its
  // friction for one step would make the coarse run differ.
  const rng = new RNG("gait");
  let worst = 0, far = 0;
  for (let k = 0; k < 6; k++) {
    const ph = developCreature(randomCreature(rng));
    const run = (substeps) => creatureLife(ph, new RNG(`gait${k}`), { rhythm: true, life: 3, substeps, lesion: [0, 1, 2, 3, 4, 5] }).path;
    const a = run(4), b = run(24);
    far = Math.max(far, b);
    worst = Math.max(worst, Math.abs(a - b));
  }
  assert.ok(far > 0.1, `moved only ${far} m`);
  assert.ok(worst < 0.35 * far + 0.05, `differs by ${worst} m of ${far} m`);
});

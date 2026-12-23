import test from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { BEHAVIORS, EcologyWorld, classify } from "../engine/ecology.js";
import { SHAPED_SIZE, STANDARD, ShapedWorld, buildShaped, developShaped, randomShaped, shapeOf, shapedLife } from "../engine/shape.js";
import { buildBody } from "../engine/world3d.js";

test("the food zone moves at its stated speed, and food spoils", () => {
  const w = new EcologyWorld(new RNG("zone"), { lap: 50, start: 0, floor: 0, fresh: 5 });
  assert.equal(w.center, 50);
  while (w.t < 25 - 1e-9) w.step();
  assert.ok(Math.abs(w.wrap(w.center - 100)) < 1e-6);
  // Food falls within 10 units of a center that moves 2 units per second.
  for (const f of w.food) assert.ok(Math.abs(w.wrap(f[0] - w.center)) <= 10 + 2 * 5 + 0.3);
  assert.ok(w.food.length > 20 && w.food.length <= 8 * 5 + 1);
});

test("clumps bring the same amount of food", () => {
  const made = (clump) => {
    const w = new EcologyWorld(new RNG("clump"), { clump, start: 0, floor: 0, fresh: 1e9, foodMax: 1e9 });
    const before = w.food.length;
    while (w.t < 60 - 1e-9) w.step();
    return w.food.length - before;
  };
  assert.ok(Math.abs(made(1) - 480) <= 1);
  assert.ok(Math.abs(made(12) - 480) <= 12);
});

test("kinds breed true, and the ecology world repeats for a seed", () => {
  const run = () => {
    const w = new EcologyWorld(new RNG("twice"), { size: 40, zone: 12 });
    const kind = new Map(w.agents.map((a) => [a.line, a.kind]));
    while (w.t < 60) {
      w.step();
      for (const a of w.agents) if (kind.has(a.line)) assert.equal(a.kind, kind.get(a.line));
    }
    return w.agents.map((a) => [a.id, a.x, a.energy]);
  };
  assert.deepEqual(run(), run());
});

test("behavior names follow the stated limits", () => {
  const base = { speed: 1, straight: 0.4, spin: 0.1, steer: 0 };
  assert.equal(classify({ ...base, speed: 0.1 }), "rests");
  assert.equal(classify({ ...base, steer: 0.5 }), "tracks food");
  assert.equal(classify({ ...base, steer: -0.5 }), "steers away");
  assert.equal(classify({ ...base, straight: 0.9 }), "travels");
  assert.equal(classify({ ...base, spin: 1 }), "circles");
  assert.equal(classify(base), "wanders");
  assert.equal(new Set(BEHAVIORS).size, 6);
});

test("with every shape gene at zero, the body is the standard one", () => {
  const a = buildShaped(STANDARD);
  const b = buildBody([1, 1, 1, 1, 1]);
  assert.equal(a.n, b.n);
  assert.deepEqual(a.pos.map((p) => p.map((v) => v.toFixed(9))), b.pos.map((p) => p.map((v) => v.toFixed(9))));
  assert.deepEqual([...a.mass], [...b.mass]);
  const key = (s) => s.springs.map(([i, j]) => `${i}-${j}`).sort();
  assert.deepEqual(key(a), key(b));
});

test("shape genes set what they name, and extreme genes stay stable", () => {
  const g = new Float64Array(16);
  g[11] = 2;
  assert.equal(shapeOf(g).legs.filter((l) => l.present).length, 3);
  g[10] = g[12] = -2;
  assert.equal(shapeOf(g).legs.filter((l) => l.present).length, 1);
  const rng = new RNG("extreme");
  for (let k = 0; k < 12; k++) {
    const genome = randomShaped(rng);
    assert.equal(genome.length, SHAPED_SIZE);
    for (let i = SHAPED_SIZE - 16; i < SHAPED_SIZE; i++) genome[i] = 3 * rng.normal();
    const r = shapedLife(developShaped(genome), rng, { life: 2, dt: 0.01, substeps: 2 });
    assert.ok(!r.broke && r.path < 8);
  }
});

test("a wide eye angle makes left and right differ more", () => {
  const diff = (gene) => {
    const g = randomShaped(new RNG("eyes"));
    g[SHAPED_SIZE - 1] = gene;
    const w = new ShapedWorld(developShaped(g), new RNG("w"), { foodAngle: 0 });
    w.food = [3, 1, 0.5];
    const s = w.stimuli();
    return Math.abs(s[0] - s[1]) / (s[0] + s[1]);
  };
  assert.ok(diff(1.5) > diff(-1.5) + 0.1);
});

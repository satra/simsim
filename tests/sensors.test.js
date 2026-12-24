import test from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { HEAT, LIGHT, PRESSURE } from "../engine/senses.js";
import { CHANNELS, PER_PAIR, SENSED_SIZE, SensedWorld, UPKEEP, developSensed, planFor, randomSensed, sensedLife } from "../engine/sensors.js";
import { SHAPED_SIZE } from "../engine/shape.js";

const gene = (sense, pair, k) => SHAPED_SIZE + (sense * 2 + pair) * PER_PAIR + k;
const only = (g, sense, genes) => {
  const c = Float64Array.from(g);
  for (let k = 0; k < 6; k++) for (let p = 0; p < 2; p++) c[gene(k, p, 0)] = -1;
  c[gene(sense, 0, 0)] = 1;
  genes.forEach((v, i) => (c[gene(sense, 0, i + 1)] = v));
  return c;
};

test("a sensor that is not built has no cell, no synapse, and no price", () => {
  const rng = new RNG("built");
  for (let k = 0; k < 20; k++) {
    const g = randomSensed(rng);
    assert.equal(g.length, SENSED_SIZE);
    const ph = developSensed(g);
    for (const j of ph.src) assert.ok(ph.alive[j]);
    assert.equal(ph.alive.slice(0, CHANNELS).reduce((s, v) => s + v, 0), 2 * ph.sensors.length);
    const w = new SensedWorld(ph, rng);
    assert.ok(w.rec.cost >= UPKEEP.sensor * ph.sensors.length && (ph.sensors.length || w.rec.cost === 0));
  }
});

test("the place of a sensor changes its cell and what it receives", () => {
  const g = randomSensed(new RNG("place"));
  const seen = (sense, genes, food) => {
    const ph = developSensed(only(g, sense, genes));
    const w = new SensedWorld(ph, new RNG("w"), { cue: sense });
    if (food) w.food = food;
    w.load.fill(1);
    return { s: w.stimuli().slice(2 * sense, 2 * sense + 2), pos: ph.plan.cells[2 * sense].pos };
  };
  // Heat from ahead is stronger at the front.
  const front = seen(HEAT, [3, 0, 0, 0], [2, 0, 0.5]);
  const back = seen(HEAT, [-3, 0, 0, 0], [2, 0, 0.5]);
  assert.ok(front.s[0] > 1.2 * back.s[0]);
  assert.ok(front.pos[0] > 0.9 && back.pos[0] < -0.9);
  // An eye that faces forward does not see what is behind, and the reverse.
  assert.ok(seen(LIGHT, [0, 0, 0, -3], [3, 0, 0.5]).s[0] > 0.1);
  assert.equal(seen(LIGHT, [0, 0, 0, -3], [-3, 0, 0.5]).s[0], 0);
  assert.ok(seen(LIGHT, [0, 0, 0, 3], [-3, 0, 0.5]).s[0] > 0.1);
  // The left eye receives more from the left.
  const side = seen(LIGHT, [0, 0, 0, 0], [0, 3, 0.5]).s;
  assert.ok(side[0] > side[1]);
  assert.ok(seen(PRESSURE, [0, 0, 0, 0]).s.every((v) => v > 0));
});

test("every cell of the plan has its place, and lives stay finite and repeat", () => {
  const rng = new RNG("lives");
  for (let k = 0; k < 6; k++) {
    const ph = developSensed(randomSensed(rng));
    assert.equal(planFor(Array.from({ length: 12 }, () => ({ along: 0, out: 1, up: 0 }))).n, ph.n);
    const run = () => sensedLife(ph, new RNG(`life${k}`), { life: 2, dt: 0.01, substeps: 2, cue: HEAT });
    const a = run();
    assert.ok(!a.broke && a.path < 8);
    assert.deepEqual(a, run());
  }
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { developCreature, randomCreature } from "../engine/creature.js";
import { leapLife, square } from "../engine/flight.js";

test("a limp body in empty space falls straight down in the time that gravity sets", () => {
  const ph = developCreature(randomCreature(new RNG("fall")));
  const r = leapLife(ph, new RNG("x"), { medium: 0, limp: true, substeps: 8 });
  assert.ok(Math.abs(r.gained) < 0.02, `moved ${r.gained} m`);
  assert.ok(Math.abs(r.time - Math.sqrt((2 * r.drop) / 9.8)) < 0.05);
});

test("a thicker medium slows the fall, and square parts keep length and weight", () => {
  const g = randomCreature(new RNG("fall"));
  const ph = developCreature(g);
  const time = (medium) => leapLife(ph, new RNG("x"), { medium, limp: true, substeps: 8 }).time;
  assert.ok(time(100) > 1.3 * time(1.2));
  const thick = square(g, {}, true);
  thick.parts.forEach((p, i) => {
    assert.ok(Math.abs(p.width - p.thickness) < 1e-12);
    assert.equal(p.length, ph.parts[i].length);
    assert.ok(Math.abs(p.width * p.thickness - ph.parts[i].width * ph.parts[i].thickness) < 1e-12);
  });
});

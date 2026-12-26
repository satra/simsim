import test from "node:test";
import assert from "node:assert/strict";
import { Linkage } from "../engine/linkage.js";
import { RNG } from "../engine/rng.js";
import { covered, developSunlit, randomSunlit, sunlitLife } from "../engine/sunlit.js";

const slab = (o = {}) => ({ parent: -1, side: 0, flip: 1, length: 0.4, width: 0.3, thickness: 0.02, mass: 1, offset: [0, 0, 0], ...o });
const flat = Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1);

test("a flat slab covers its length times its width, and little when it stands on edge", () => {
  const b = new Linkage([slab()]);
  assert.ok(Math.abs(covered(b) - 0.12) < 0.015, `${covered(b)}`);
  b.quat = [Math.SQRT1_2, Math.SQRT1_2, 0, 0];
  b.pose();
  assert.ok(covered(b) < 0.03, `${covered(b)}`);
});

test("a part in the shade of another adds nothing", () => {
  const one = covered(new Linkage([slab()]));
  const under = covered(new Linkage([slab(), slab({ parent: 0, turn: flat, swing: 0, flap: 0 })]));
  assert.ok(Math.abs(under - one) < 0.01);
});

test("light is income only for leaves, and food only for guts", () => {
  const ph = developSunlit(randomSunlit(new RNG("sunlit/1")));
  const life = (leaf, o) => sunlitLife({ ...ph, leaf }, new RNG("w"), { life: 2, ...o });
  assert.equal(life(0, { sun: 1000 }).light, 0);
  assert.ok(life(1, { sun: 1000 }).light > 0);
  assert.equal(life(1, { sun: 0 }).meals, 0);
  assert.equal(life(0.5, { sun: 0, food: false, price: 0 }).fitness, 0);
});

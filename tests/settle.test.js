import test from "node:test";
import assert from "node:assert/strict";
import { Brain } from "../engine/brain.js";
import { RNG } from "../engine/rng.js";
import { settle } from "../engine/settle.js";
import { SensingWorld, developSensing, randomSensing } from "../engine/stretch.js";

const bodies = Array.from({ length: 12 }, (_, s) => developSensing(randomSensing(new RNG(`settle/${s}`)), { limb: 8 })).filter((p) => p.joints.length);

const rest = (ph) => {
  const b = new Brain(ph, { plastic: false });
  b.input[ph.plan.idx.hunger] = 1;
  let sum = 0;
  let n = 0;
  for (let t = 0; t < 200; t++) {
    b.step(0.02);
    for (let i = ph.plan.idx.motor; t > 100 && i < ph.n; i++, n++) sum += Math.abs(b.x[i]);
  }
  return sum / n;
};

test("settled cells have limited input and a resting drive nearer to zero", () => {
  let before = 0;
  let after = 0;
  for (const ph of bodies) {
    const s = settle(ph);
    for (let i = 0; i < ph.n; i++) {
      let sum = 0;
      for (let k = ph.ptr[i]; k < ph.ptr[i + 1]; k++) sum += Math.abs(s.w[k]);
      assert.ok(sum <= 3 + 1e-9);
    }
    before += rest(ph);
    after += rest(s);
  }
  assert.ok(after < 0.5 * before, `${after} against ${before}`);
});

test("settling leaves the grown brain as it was", () => {
  const ph = bodies[0];
  const w = Array.from(ph.w);
  settle(ph);
  assert.deepEqual(Array.from(ph.w), w);
});

test("the joint sense reaches motor cells only when it is on", () => {
  for (const joints of [true, false]) {
    const w = new SensingWorld(bodies[1], new RNG("joint"), { joints, rhythm: true, price: 0 });
    for (let t = 0; t < 50; t++) w.step();
    const { motor } = bodies[1].plan.idx;
    const drive = Array.from(w.brain.input.slice(motor)).reduce((s, v) => s + Math.abs(v), 0);
    assert.equal(drive > 0, joints);
  }
});

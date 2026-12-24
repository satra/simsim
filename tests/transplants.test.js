import test from "node:test";
import assert from "node:assert/strict";
import e25 from "../experiments/e25-transplants.js";

test("moving nothing shifts nothing, and moving everything shifts it all", () => {
  const c = { ...e25.config, tests: 12 };
  for (const cond of ["learn, neither", "hold 1 s"]) {
    const { metrics: m } = e25.run({ cond, seed: 8 }, c);
    assert.ok(m.memory > 0.2);
    // Without lasting stores or their use, what is left is activity and fatigue.
    if (cond === "learn, neither") assert.ok(Math.abs(m.inside - m.memory) < 1e-9 && m.lasting === 0);
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { GatedUnit, LinearAttention } from "../engine/recurrent.js";
import { RNG } from "../engine/rng.js";

for (const Net of [GatedUnit, LinearAttention])
  test(`${Net.name} gradients match finite differences`, () => {
    const rng = new RNG(Net.name);
    const net = new Net({ inputs: 5, d: 4 }, rng);
    const tokens = Array.from({ length: 7 }, () => Array.from({ length: 5 }, () => rng.normal()));
    const aim = tokens.map(() => rng.normal());
    // The error counts at every second token, and all tokens change the state.
    const errors = () => {
      net.reset();
      return tokens.map((x, t) => (net.forward(x) - aim[t]) * (t % 2 ? 0 : 1));
    };
    const loss = () => errors().reduce((s, e) => s + 0.5 * e * e, 0);
    net.backward(errors());
    for (const k in net.p) {
      const { v, g } = net.p[k];
      for (const i of [0, v.length - 1]) {
        const e = 1e-5;
        const w = v[i];
        v[i] = w + e;
        const up = loss();
        v[i] = w - e;
        const down = loss();
        v[i] = w;
        assert.ok(Math.abs((up - down) / (2 * e) - g[i]) < 1e-5, `${k}[${i}]: ${(up - down) / (2 * e)} against ${g[i]}`);
      }
    }
  });

test("the cost of a token does not grow with the length of the sequence", () => {
  for (const Net of [GatedUnit, LinearAttention]) {
    const net = new Net({ inputs: 3 }, new RNG("cost"));
    net.forward([1, 0, 0]);
    const one = net.macs;
    for (let t = 1; t < 50; t++) net.forward([0, 1, 0]);
    assert.equal(net.macs, 50 * one);
  }
});

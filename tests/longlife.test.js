import test from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { LONG_FORMS, LongTransformer, longTokens } from "../engine/longlife.js";

const make = (window, seed = "n") => new LongTransformer({ ...LONG_FORMS.trials, window }, new RNG(seed));

test("the gradient agrees with small changes of each parameter", () => {
  for (const window of [Infinity, 5]) {
    const net = make(window);
    const rng = new RNG("g");
    const tokens = Array.from({ length: 20 }, () => Array.from({ length: 7 }, () => rng.normal()));
    const c = tokens.map((_, i) => (i % 3 ? 0 : rng.normal()));
    const loss = () => {
      net.reset();
      return tokens.reduce((s, x, i) => s + c[i] * net.forward(x), 0);
    };
    loss();
    net.backward(c);
    for (const k in net.p) {
      const { v, g } = net.p[k];
      for (const i of [0, v.length >> 1, v.length - 1]) {
        const e = 1e-5;
        v[i] += e;
        const up = loss();
        v[i] -= 2 * e;
        const down = loss();
        v[i] += e;
        assert.ok(Math.abs((up - down) / (2 * e) - g[i]) < 1e-5 * (1 + Math.abs(g[i])), `${k}[${i}] window ${window}`);
      }
    }
  }
});

test("a full look back costs more per trial in longer lives, and a window does not", () => {
  const per = (window, recall) => {
    const net = make(window);
    const { trials } = longTokens(net, new RNG("c"), { form: "trials", recall });
    return net.macs / trials;
  };
  assert.ok(per(Infinity, 800) > 3 * per(Infinity, 100));
  assert.ok(per(16, 800) < 1.1 * per(16, 100));
});

test("nothing is tasted after the lessons", () => {
  const seen = [];
  const net = { reset() {}, forward: (x) => (seen.push(x[12]), 1) };
  longTokens(net, new RNG("t"), { form: "stream", pairs: 1, recall: 10 });
  assert.equal(seen.length, 4 * 18);
  assert.equal(seen.slice(0, 32).filter(Boolean).length, 8);
  assert.equal(seen.slice(32).filter(Boolean).length, 0);
});

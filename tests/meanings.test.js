import test from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { NS } from "../engine/genome.js";
import { afterAnother, meaningsLife } from "../engine/meanings.js";

const PH = { gains: new Float64Array(NS).fill(1), gainAdapt: new Float64Array(NS) };

// A body written by hand that remembers what it learned about each pair, or
// only about the last pair.
function rememberer(slots) {
  const input = new Float64Array(2 * NS);
  const known = [0, 0, 0];
  let pair = 0;
  let turned = 0;
  let side = 0;
  return {
    input,
    step(dt, taste) {
      const cue = [0, 1, 2].findIndex((p) => Math.abs(input[4 * p]) + Math.abs(input[4 * p + 1]) + Math.abs(input[4 * p + 2]) + Math.abs(input[4 * p + 3]) > 1);
      if (cue < 0) return { spent: 0, turn: (turned = 0) };
      pair = cue;
      const lead = input[4 * pair] + input[4 * pair + 3] - input[4 * pair + 1] - input[4 * pair + 2];
      side = lead > 0 ? 1 : -1; // the first cue is on the left
      if (taste) {
        if (slots === 1) known.fill(0);
        known[pair] = taste * side * turned;
      }
      if (!taste) turned = (known[pair] || 1) * side; // the choice stands while it is tasted
      return { spent: 0, turn: turned * dt };
    },
  };
}

const lives = (slots, opts) => Array.from({ length: 200 }, (_, i) => meaningsLife(PH, rememberer(slots), new RNG(`m${i}`), { pairs: 3, ...opts }));
const mean = (l) => l.reduce((a, b) => a + b.score, 0) / l.length;

test("three memories are worth more than one, and one is worth nothing after another pair", () => {
  const three = lives(3);
  const one = lives(1);
  assert.ok(mean(three) > 0.85, `three ${mean(three)}`);
  assert.ok(Math.abs(mean(one) - 1 / 3) < 0.08, `one ${mean(one)}`);
  assert.ok(afterAnother(three) > 0.95);
  assert.ok(Math.abs(afterAnother(one)) < 0.08, `after another ${afterAnother(one)}`);
});

test("opposite meanings give a fixed preference nothing", () => {
  const always = () => ({ input: new Float64Array(2 * NS), step: function (dt) { return { spent: 0, turn: (this.input[0] - this.input[1]) * dt }; } });
  const good = [0, 0, 0];
  const run = (g) => meaningsLife(PH, always(), new RNG("same"), { pairs: 1, trialsEach: 40, good: g }).score;
  assert.ok(Math.abs(run(good) + run([1, 1, 1])) < 0.11);
});

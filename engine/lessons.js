// Lessons for networks of areas. The life is that of longlife.js: each pair of
// cues has a meaning drawn at birth, choices are tasted early in life only, and
// what was learned has to last.
//
// A trial is one or two events. First both cues show, one on each side, and the
// answer area turns the body: its first six cells to the left, the others to the
// right. If the choice is tasted, a second event shows the chosen cue on its
// side, and the content area carries the taste on that side.

import { AreaNetwork, CELLS } from "./areas.js";
import { LESSONS } from "./longlife.js";
import { PAIRS } from "./meanings.js";
import { FUNCTION_MACS } from "./ops.js";

const HALF = CELLS / 2;
const TICKS = 3;
const NOISE = 0.04;

export function lessonLife(net, random, rng, { pairs = 3, recall = 32, good = null, scramble = false } = {}) {
  const w = new AreaNetwork(net, random);
  const food = good ?? PAIRS.map(() => rng.int(2));
  const lessons = LESSONS * pairs;
  const trials = lessons + recall;
  const cue = new Float64Array(CELLS), content = new Float64Array(CELLS);
  let lesson = 0, right = 0, late = 0;
  const show = (cells) => {
    for (let i = 0; i < CELLS; i++) cue[i] = NOISE * rng.normal();
    for (const i of cells) cue[i] += 1;
  };
  for (let k = 0; k < trials; k++) {
    const p = rng.int(pairs);
    const left = rng.int(2); // which cue of the pair is on the left
    const cells = [PAIRS[p][left], HALF + PAIRS[p][1 - left]];
    show(cells);
    const y = w.event(cue, null, 0, 1);
    let turn = 0.02 * rng.normal();
    for (let i = 0; i < HALF; i++) turn += (y[i] - y[HALF + i]) / HALF;
    const side = Math.abs(turn) < 0.02 ? -1 : turn > 0 ? 0 : 1;
    const hit = side < 0 ? 0 : (side ? 1 - left : left) === food[p] ? 1 : -1;
    if (k < lessons) lesson += hit / lessons;
    else right += hit / recall;
    if (k >= trials - Math.min(32, recall)) late += hit / Math.min(32, recall);
    if (k < lessons && hit) {
      show([cells[side]]);
      content.fill(0);
      const taste = scramble ? (rng.uniform() < 0.5 ? 1 : -1) : hit;
      for (let i = 0; i < HALF; i++) content[side * HALF + i] = taste;
      w.event(cue, content, 1, 0);
    }
  }
  return { lesson, recall: right, late, trials, score: 0.25 * lesson + 0.75 * right };
}

// Operations of one event, in the unit of ops.js. Areas that cannot reach the
// answer are left out.
export function eventOps({ size, areas }) {
  const need = new Set([2]);
  for (let n = 0; n < 3; n++) for (const k of [...need]) areas[k].from.forEach((f, p) => { if (p > 1 && (f.point || f.broad || f.chance || f.fast)) need.add(p - 2); });
  let ops = 0;
  for (const k of need) {
    const n = size[k + 2];
    let tick = n * (3 + FUNCTION_MACS + (areas[k].sharp ? 2 : 0));
    areas[k].from.forEach((f, p) => {
      const m = size[p];
      tick += (f.point ? n : 0) + (f.broad ? n + m : 0) + (f.chance ? n * m : 0) + (f.fast ? n * m : 0);
      if (f.fast) ops += 3 * n * m; // fading and change, once for each event
    });
    ops += TICKS * tick;
  }
  return ops;
}

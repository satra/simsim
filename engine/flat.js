// Flat world: one creature with two motors on a walled plane.
//
// Items carry a cue in one sense and a value (food or toxin). Two uses:
//   foraging  one kind of item, always food
//   learning  two kinds with different cues; which kind is food is drawn at
//             random in each life, so no inherited rule can be right

import { Brain } from "./brain.js";
import { FLAT_MOTORS, cellPlan, develop } from "./develop.js";
import { Receptors, fieldStrength, LIGHT, SOUND, HEAT, PRESSURE, TOUCH, GRAVITY } from "./senses.js";
import { NS } from "./genome.js";

export const FLAT_PLAN = cellPlan(FLAT_MOTORS);

export const DEFAULT_FLAT = {
  size: 20,
  dt: 0.05,
  life: 40, // seconds
  nItems: 10,
  cues: [LIGHT],
  swapValues: false, // learning world: which cue is food is random per life
  reversal: false, // learning world: values swap again at half life
  dim: 1, // global scale on cue strength
  eatRadius: 0.7,
  foodValue: 1,
  costMove: 0.01, // per unit motor^2 per second
  brainPrice: 1, // multiplies all neural costs
  brain: {},
  lesion: null,
  gainScale: null,
  tasteScramble: false, // control: taste has the right timing and a random sign
  resetAt: null, // control: restore the inherited weights at these times
  record: null,
};

const EAR = Math.PI / 4; // receptors look 45 degrees left and right

export function sensesFromItems(items, n, cueOf, cues, x, y, th, t, s, dim) {
  // items: flat array of x, y, kind
  const cl = Math.cos(th + EAR);
  const sl = Math.sin(th + EAR);
  const cr = Math.cos(th - EAR);
  const sr = Math.sin(th - EAR);
  for (let i = 0; i < n; i++) {
    const dx = items[3 * i] - x;
    const dy = items[3 * i + 1] - y;
    const cue = cues[cueOf ? cueOf[items[3 * i + 2]] : items[3 * i + 2]];
    const d2 = dx * dx + dy * dy;
    if (d2 > 144) continue;
    const d = Math.sqrt(d2) + 1e-9;
    if (cue === LIGHT) {
      const f = (dim * fieldStrength(LIGHT, d)) / d;
      const a = dx * cl + dy * sl;
      const b = dx * cr + dy * sr;
      if (a > 0) s[0] += f * a;
      if (b > 0) s[1] += f * b;
    } else if (cue === GRAVITY) {
      // Food lies in bowls. Slope toward the item, strongest midway down.
      const slope = dim * 1.2 * (d / 1.5) * Math.exp(-(d2 / 4.5));
      s[2 * GRAVITY] += (slope * (dx * cl + dy * sl)) / d;
      s[2 * GRAVITY + 1] += (slope * (dx * cr + dy * sr)) / d;
    } else {
      // Receptors sit on the body, half a unit out along each viewing direction.
      const dl = Math.sqrt((dx - 0.5 * cl) ** 2 + (dy - 0.5 * sl) ** 2);
      const dr = Math.sqrt((dx - 0.5 * cr) ** 2 + (dy - 0.5 * sr) ** 2);
      let f = dim;
      if (cue === SOUND) f *= Math.sin(2 * Math.PI * (1.0 * t + 0.37 * i)) > 0 ? 1.5 : 0;
      s[2 * cue] += f * fieldStrength(cue, dl);
      s[2 * cue + 1] += f * fieldStrength(cue, dr);
    }
  }
}

export function flatLife(genome, rng, opts = {}) {
  const o = { ...DEFAULT_FLAT, ...opts };
  const ph = o.phenotype || develop(genome, FLAT_PLAN);
  const brain = new Brain(ph, o.brain);
  const rec = new Receptors(ph, { lesion: o.lesion, gainScale: o.gainScale });
  const { idx } = ph.plan;
  const L = o.size;
  let x = L / 2;
  let y = L / 2;
  let th = rng.uniform(0, 2 * Math.PI);
  const kinds = o.cues.length;
  const values = new Float64Array(kinds).fill(o.foodValue);
  if (o.swapValues) {
    const good = rng.int(kinds);
    for (let k = 0; k < kinds; k++) values[k] = k === good ? o.foodValue : -o.foodValue;
  }
  const items = new Float64Array(3 * o.nItems);
  const place = (i) => {
    do {
      items[3 * i] = rng.uniform(0.8, L - 0.8);
      items[3 * i + 1] = rng.uniform(0.8, L - 0.8);
    } while ((items[3 * i] - x) ** 2 + (items[3 * i + 1] - y) ** 2 < 9);
  };
  for (let i = 0; i < o.nItems; i++) {
    items[3 * i + 2] = i % kinds;
    place(i);
  }
  const s = new Float64Array(2 * NS);
  const steps = Math.round(o.life / o.dt);
  const good = new Float64Array(6); // eaten per sixth of life
  const bad = new Float64Array(6);
  let taste = 0;
  let gained = 0;
  let spent = 0;
  let hunger = 1;
  const er2 = o.eatRadius ** 2;
  let ri = 0;
  for (let t = 0; t < steps; t++) {
    const time = t * o.dt;
    if (o.reversal && t === steps >> 1) for (let k = 0; k < kinds; k++) values[k] *= -1;
    if (o.resetAt && ri < o.resetAt.length && time >= o.resetAt[ri]) {
      brain.resetWeights();
      ri++;
    }
    s.fill(0);
    sensesFromItems(items, o.nItems, null, o.cues, x, y, th, time, s, o.dim);
    // Walls press on the near side.
    if (x < 1 || x > L - 1 || y < 1 || y > L - 1) {
      s[2 * PRESSURE] += wall(x + 0.5 * Math.cos(th + EAR), y + 0.5 * Math.sin(th + EAR), L);
      s[2 * PRESSURE + 1] += wall(x + 0.5 * Math.cos(th - EAR), y + 0.5 * Math.sin(th - EAR), L);
    }
    spent += rec.sense(s, brain.input, o.dt, rng);
    brain.input[idx.taste] = 3 * taste;
    brain.input[idx.hunger] = hunger;
    spent += o.brainPrice * brain.step(o.dt);
    const ml = brain.y[idx.motor];
    const mr = brain.y[idx.motor + 1];
    const v = 1.5 * (ml + mr);
    th += 2.5 * (mr - ml) * o.dt;
    x = Math.min(L - 0.3, Math.max(0.3, x + v * Math.cos(th) * o.dt));
    y = Math.min(L - 0.3, Math.max(0.3, y + v * Math.sin(th) * o.dt));
    spent += o.costMove * (ml * ml + mr * mr) * o.dt;
    taste *= 1 - o.dt / 0.5;
    hunger += (1 - hunger) * (o.dt / 10);
    for (let i = 0; i < o.nItems; i++) {
      const dx = items[3 * i] - x;
      const dy = items[3 * i + 1] - y;
      if (dx * dx + dy * dy < er2) {
        const val = values[items[3 * i + 2]];
        gained += val;
        const part = Math.min(5, Math.floor((6 * t) / steps));
        if (val > 0) good[part]++;
        else bad[part]++;
        taste = o.tasteScramble ? (rng.uniform() < 0.5 ? 1 : -1) : Math.sign(val);
        if (val > 0) hunger = Math.max(-1, hunger - 0.7);
        place(i);
      }
    }
    if (o.record) o.record({ t, time, x, y, th, items, brain, rec, s, values, gained, taste });
  }
  return { fitness: gained - spent, gained, spent, good, bad, ph, brain };
}

function wall(x, y, L) {
  const d = Math.max(0, Math.min(x, y, L - x, L - y));
  return Math.exp(-d / 0.4);
}

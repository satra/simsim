// Grown bodies that can live on food, on sunlight, or on both.
//
// Sunlight falls straight down, and a body catches it on the ground area that it
// covers, seen from above. Parts shade what lies under them. One more gene
// divides the tissue between leaf and gut, and half an organ does a quarter of
// the work, as in sources.js. Weight, upkeep, work, and growth cost what they
// cost any grown body. So no rule says that a leaf is flat or that a plant stands
// still. If such bodies evolve, they follow from area, weight, and price.

import { SENSING_SIZE, SensingWorld, developSensing, randomSensing } from "./stretch.js";

export const SUNLIT_SIZE = SENSING_SIZE + 1;
export const ITEM = 4000; // joules in one item of food, twice as rich as in E40
export const BUILD = 200; // joules to grow a kilogram, as in E40
const CELL = 0.02; // meters, the grain at which shade is counted
const LOOK = 0.4; // seconds between two looks from above

export function randomSunlit(rng) {
  const g = new Float64Array(SUNLIT_SIZE);
  g.set(randomSensing(rng));
  g[SENSING_SIZE] = 0.6 * rng.normal();
  return g;
}

export function developSunlit(g, form = {}) {
  return { ...developSensing(g.subarray(0, SENSING_SIZE), form), leaf: 1 / (1 + Math.exp(-2 * g[SENSING_SIZE])) };
}

// The ground area that a body covers, seen from above, in square meters.
export function covered({ links, parts, x, R }) {
  const seen = new Set();
  links.forEach((l, i) => {
    if (l.part < 0) return;
    const { length, width, thickness } = parts[l.part];
    const r = R.subarray(9 * i, 9 * i + 9);
    // The three middle planes of a box cast nearly the shadow of the box.
    for (const [a, la, b, lb] of [[0, length, 1, width], [0, length, 2, thickness], [1, width, 2, thickness]]) {
      const c = 3 - a - b;
      if (Math.abs(r[6 + c]) < 0.05) continue; // seen from its edge
      const na = Math.ceil(la / (0.7 * CELL)), nb = Math.ceil(lb / (0.7 * CELL));
      for (let p = 0; p < na; p++) {
        const u = a === 0 ? ((p + 0.5) / na) * la : ((p + 0.5) / na - 0.5) * la;
        for (let q = 0; q < nb; q++) {
          const v = ((q + 0.5) / nb - 0.5) * lb;
          const h = a === 0 ? 0 : length / 2;
          const px = x[3 * i] + r[0] * h + r[a] * u + r[b] * v;
          const py = x[3 * i + 1] + r[3] * h + r[3 + a] * u + r[3 + b] * v;
          seen.add(Math.floor(px / CELL) * 4096 + Math.floor(py / CELL));
        }
      }
    }
  });
  return seen.size * CELL * CELL;
}

// sun: joules per second that a square meter of pure leaf takes in.
export function sunlitLife(ph, rng, opts = {}) {
  const o = { sun: 0, food: true, life: 8, price: 1, rhythm: true, joints: false, ...opts };
  const w = new SensingWorld(ph, rng, { ...o, price: 0 });
  const start = w.c.slice();
  const steps = Math.round(o.life / w.o.dt);
  const every = Math.round(LOOK / w.o.dt);
  let area = 0;
  let looks = 0;
  for (let t = 0; t < steps; t++) {
    if (t % every === 0) {
      area += covered(w.body);
      looks++;
    }
    w.step();
    if (!Number.isFinite(w.c[0]) || Math.abs(w.c[2]) > 50) return { fitness: -5, light: 0, meals: 0, cost: 0, area: 0, path: 0, progress: 0, broke: true };
  }
  area /= looks;
  const gut = (1 - ph.leaf) ** 2;
  const light = (o.sun * area * ph.leaf ** 2 * o.life) / ITEM;
  const meals = o.food ? gut * w.eaten : 0;
  const cost = (w.spent * 100 + BUILD * ph.mass) / ITEM; // the engine counts 100 J as one unit
  // Coming closer to food counts a little, as in every run with grown bodies.
  const near = o.food ? 0.25 * gut * w.progress : 0;
  return {
    fitness: light + meals + near - o.price * cost, light, meals, cost, area, progress: w.progress,
    path: Math.hypot(w.c[0] - start[0], w.c[1] - start[1]), broke: false,
  };
}

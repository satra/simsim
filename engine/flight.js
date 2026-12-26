// Lives in the air. A creature starts high above the ground, as if it had leaped
// from a tree, and its life ends when it touches the ground. What counts is how
// far it gets toward the food before that. A body can fall, glide, or beat its
// way forward, and no gene says which.

import { CreatureWorld, developCreature } from "./creature.js";

// The same body with every limb as thick as it is wide, or with every part so.
// Length, weight, and share of muscle stay the same, and only the flat shape is lost.
export function square(g, form = {}, all = false) {
  const ph = developCreature(g, form);
  return { ...ph, parts: ph.parts.map((p) => {
    if (p.side === 0 && !all) return p;
    const edge = Math.sqrt(p.width * p.thickness);
    return { ...p, width: edge, thickness: edge };
  }) };
}

export function leapLife(ph, rng, opts = {}) {
  const height = opts.height ?? 5;
  const w = new CreatureWorld(ph, rng, { rhythm: true, life: 10, foodDist: 40, price: 0, ...opts, height });
  const { c } = w;
  const start = c.slice();
  // Falling past the food's direction is no gain, so progress is measured along it.
  const a = Math.atan2(w.food[1] - start[1], w.food[0] - start[0]);
  const steps = Math.round(w.o.life / w.o.dt);
  let t = 0;
  for (; t < steps; t++) {
    w.step();
    if (!Number.isFinite(w.c[0]) || Math.abs(w.c[2]) > 80) return { fitness: -5, gained: 0, time: 0, drop: 0, slope: 0, spent: 0, up: 0 };
    if (w.load.some((v) => v > 0)) break;
  }
  const dx = w.c[0] - start[0], dy = w.c[1] - start[1];
  const gained = dx * Math.cos(a) + dy * Math.sin(a);
  const drop = start[2] - w.c[2];
  return { fitness: gained, gained, time: t * w.o.dt, drop, slope: gained / Math.max(0.5, drop), spent: w.spent, up: -drop / Math.max(0.1, t * w.o.dt) };
}

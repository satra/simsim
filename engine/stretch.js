// Creatures that feel their own joints.
//
// Each muscle carries a receptor for its length and for how fast the length
// changes, as muscle spindles do. The receptor drives the motor cell of the same
// muscle. Two genes set how strongly and in which direction, so a joint can
// resist a stretch, give way to it, or ignore it. The motor cell passes the
// signal on to the brain over whatever connections the genes have built.

import { CREATURE_SIZE, CreatureWorld, developCreature, randomCreature } from "./creature.js";

const STRETCH_SIZE = 2;
export const SENSING_SIZE = CREATURE_SIZE + STRETCH_SIZE;
const SPEED = 5; // radians per second that count as a full signal
const RECEPTOR = 0.0003; // energy per unit of sensitivity per joint per second, half of an eye's

export function randomSensing(rng) {
  const g = new Float64Array(SENSING_SIZE);
  g.set(randomCreature(rng));
  for (let i = CREATURE_SIZE; i < SENSING_SIZE; i++) g[i] = 0.6 * rng.normal();
  return g;
}

export function developSensing(g, form = {}) {
  return { ...developCreature(g.subarray(0, CREATURE_SIZE), form), stretch: { angle: 2 * g[CREATURE_SIZE], speed: 2 * g[CREATURE_SIZE + 1] } };
}

export class SensingWorld extends CreatureWorld {
  step() {
    const { ph, brain, body, o } = this;
    const { idx } = ph.plan;
    const { angle, speed } = ph.stretch;
    if (o.joints) {
      ph.joints.forEach((j, k) => {
        const q = (j.sign * body.q[j.link]) / j.reach;
        const v = (j.sign * body.qd[j.link]) / SPEED;
        brain.input[idx.motor + k] = angle * Math.tanh(q) + speed * Math.tanh(v) + this.rec.noise * this.rng.normal();
      });
      this.spent += RECEPTOR * (Math.abs(angle) + Math.abs(speed)) * ph.joints.length * o.dt;
    }
    super.step();
  }
}

export function sensingLife(ph, rng, opts = {}) {
  const w = new SensingWorld(ph, rng, opts);
  const start = w.c.slice();
  const steps = Math.round(w.o.life / w.o.dt);
  for (let t = 0; t < steps; t++) {
    w.step();
    if (!Number.isFinite(w.c[0]) || Math.abs(w.c[2]) > 50) return { fitness: -5, progress: 0, eaten: 0, spent: 0, path: 0, broke: true };
  }
  return {
    fitness: w.eaten + 0.25 * w.progress - w.o.price * (w.spent + w.growth),
    progress: w.progress, eaten: w.eaten, spent: w.spent,
    path: Math.hypot(w.c[0] - start[0], w.c[1] - start[1]), broke: false,
  };
}

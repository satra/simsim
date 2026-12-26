// A whole animal grown from genes: a body of jointed parts (growth.js), a brain
// whose motor cells sit at the joints, and the physics that joins them
// (linkage.js), in a world with ground, a medium, and food that gives off light.
//
// What a shape costs and what it can do follow from a few rules.
//
//   mass          volume times density
//   strength      stress of muscle * share of muscle * cross-section * half of
//                 the thickness that it pulls across
//   upkeep        per kilogram of tissue, more for muscle under tension
//   work          positive work of the muscles, at an efficiency of 25%
//   growth        a price for every kilogram that was built, paid once
//   the medium    pushes on faces by area, density, and speed squared
//
// Energy is in units of one food item.

import { Brain } from "./brain.js";
import { cellPlan } from "./develop.js";
import { GROWTH_SIZE, growBody, randomGrowth } from "./growth.js";
import { GRAVITY, Linkage } from "./linkage.js";
import { MIRROR_SIZE, developMirror, randomMirror } from "./mirror.js";
import { GRAVITY as TILT, HEAT, LIGHT, PRESSURE, Receptors, TOUCH, fieldStrength } from "./senses.js";
import { NS } from "./genome.js";

// Muscle can have a beat of its own, as in hearts and in some animals without a
// brain. Genes set how fast it is, how it is delayed along the body, between the
// two sides, and between the two directions of a joint, where it rests, and how
// strong it is. The brain can raise, lower, or shift the beat at each joint, and
// one more gene sets how far the muscles yield to it.
const RHYTHM_SIZE = 8;
export const CREATURE_SIZE = MIRROR_SIZE + GROWTH_SIZE + RHYTHM_SIZE;
const JOULES = 100; // in one item of food
const STRESS = 1e5; // pascal
const TOP_SPEED = 6; // radians per second, where a muscle has no force left
export const PRICES = { rest: 1.5, tension: 20, efficiency: 0.25, growth: 50 }; // W/kg, W/kg, share, J/kg

export function randomCreature(rng) {
  const g = new Float64Array(CREATURE_SIZE);
  g.set(randomMirror(rng));
  g.set(randomGrowth(rng), MIRROR_SIZE);
  for (let i = CREATURE_SIZE - RHYTHM_SIZE; i < CREATURE_SIZE; i++) g[i] = 0.6 * rng.normal();
  return g;
}

export function developCreature(g, form = {}) {
  const parts = growBody(g.subarray(MIRROR_SIZE), form);
  const beat = g.subarray(MIRROR_SIZE + GROWTH_SIZE);
  const reach = [0, 1, 2].map((k) => Math.max(0.05, ...parts.map((p) => Math.abs(p.center[k]))));
  const frame = new Linkage(parts);
  const joints = [];
  const motors = [];
  frame.links.forEach((l, i) => {
    if (i === 0 || l.reach === 0) return;
    const p = parts[l.joint];
    const area = p.width * p.thickness;
    const lever = 0.5 * (l.axis === 1 ? p.thickness : p.width);
    // Mirrored limbs swing in opposite directions about the same axis.
    joints.push({ link: i, reach: l.reach, sign: l.axis === 2 ? p.flip : 1, strength: STRESS * p.muscle * area * lever, tissue: p.mass * p.muscle,
      phase: 6 * beat[1] * p.center[0] + (p.center[1] < -1e-6 ? Math.PI * beat[2] : 0) + (l.axis === 1 ? 3 * beat[3] : 0),
      rest: l.axis === 1 ? beat[4] : beat[5] });
    motors.push([p.center[0] / reach[0], Math.abs(p.center[1]) < 1e-9 ? 0 : p.center[1] / reach[1], l.axis === 1 ? 0.5 : -0.5]);
  });
  const plan = cellPlan(motors);
  const ph = developMirror(g.subarray(0, MIRROR_SIZE), plan);
  const rhythm = { rate: 2 * Math.PI * Math.min(5, 1.5 * Math.exp(beat[0])), size: Math.max(0, 1.5 + beat[6]), yield: Math.min(2, 0.4 * Math.exp(beat[7])) };
  return { ...ph, plan, parts, joints, rhythm, mass: frame.mass };
}

// What a body looks like: pairs of limbs, parts in the longest limb, parts along
// the midline, and how flat the limbs are (width over thickness).
export function describe({ parts, mass }) {
  const limbs = parts.filter((p) => p.side !== 0);
  const roots = limbs.filter((p) => parts[p.parent].side === 0);
  let long = 0;
  for (const p of limbs) {
    let n = 0;
    for (let q = p; q.side !== 0; q = parts[q.parent]) n++;
    long = Math.max(long, n);
  }
  return {
    pairs: roots.length / 2, segments: long, trunk: parts.length - limbs.length, parts: parts.length, mass,
    flat: limbs.length ? limbs.reduce((s, p) => s + Math.log(p.width / p.thickness), 0) / limbs.length : null,
  };
}

export const DEFAULT_WORLD = {
  dt: 0.02, substeps: 5, life: 8, gravity: 9.8, medium: 1.2, friction: 0.9, floor: true,
  cue: LIGHT, foodDist: 3, foodAngle: Math.PI, foodRise: 0, price: 1, lesion: null, limp: false,
  rhythm: false, // muscle with a beat of its own
  side: 0, // 1 or -1: the first item lies at the full angle on that side
};

export class CreatureWorld {
  constructor(ph, rng, opts = {}) {
    const o = (this.o = { ...DEFAULT_WORLD, ...opts });
    this.ph = ph;
    this.rng = rng;
    this.brain = new Brain(ph, {});
    this.rec = new Receptors(ph, { lesion: o.lesion });
    const b = (this.body = new Linkage(ph.parts, o));
    this.act = new Float64Array(ph.joints.length);
    this.load = new Float64Array(ph.parts.length);
    ph.joints.forEach((j) => {
      b.max[j.link] = o.limp ? 0 : j.strength;
      b.kp[j.link] = j.strength / 0.25;
      b.kd[j.link] = j.strength / TOP_SPEED + 1e-5;
    });
    let low = 0;
    for (const p of ph.parts) for (const t of [0, 1]) low = Math.min(low, p.at[2] + p.frame[6] * p.length * t - Math.abs(p.frame[7]) * p.width * 0.5 - p.thickness / 2);
    b.pos[2] = -low + 0.005 + (o.height ?? 0);
    this.s = new Float64Array(2 * NS);
    this.t = this.taste = this.eaten = this.progress = this.spent = 0;
    this.growth = (PRICES.growth * ph.mass) / JOULES;
    this.hunger = 1;
    this.sense();
    this.placeFood();
  }
  sense() {
    const { R } = this.body;
    this.fwd = [-R[0], -R[3], -R[6]];
    this.left = [-R[1], -R[4], -R[7]];
    this.c = this.center();
  }
  center() {
    const { links, parts, x, R, pos, mass } = this.body;
    const c = [pos[0], pos[1], pos[2]];
    for (let i = 0; i < links.length; i++) {
      const b = links[i].part;
      if (b < 0) continue;
      const m = parts[b].mass / mass;
      const h = parts[b].length / 2;
      for (let k = 0; k < 3; k++) c[k] += m * (x[3 * i + k] + R[9 * i + 3 * k] * h);
    }
    return c;
  }
  placeFood() {
    const { o, rng, c, fwd } = this;
    const a = Math.atan2(fwd[1], fwd[0]) + (o.side && !this.eaten ? o.side * o.foodAngle : rng.uniform(-o.foodAngle, o.foodAngle));
    const z = Math.max(0.1, (o.foodRise ? c[2] : 0.1) + rng.uniform(-o.foodRise, o.foodRise));
    this.food = [c[0] + o.foodDist * Math.cos(a), c[1] + o.foodDist * Math.sin(a), z];
    this.dist = this.distance();
  }
  distance() {
    const { food, c, o } = this;
    return Math.hypot(food[0] - c[0], food[1] - c[1], o.foodRise ? food[2] - c[2] : 0);
  }
  stimuli() {
    const { s, o, food, fwd, left, body } = this;
    s.fill(0);
    const d = [0, 1, 2].map((k) => food[k] - body.pos[k]);
    const r = Math.hypot(...d) + 1e-9;
    const f = d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2];
    const l = d[0] * left[0] + d[1] * left[1] + d[2] * left[2];
    const loads = [0, 0];
    const touch = [0, 0];
    this.ph.parts.forEach((p, i) => {
      if (!this.load[i]) return;
      const y = p.center[1];
      for (let side = 0; side < 2; side++)
        if ((side ? -y : y) > -1e-9) {
          loads[side] += this.load[i];
          touch[side] += 0.5 * Math.min(1, this.load[i] / (0.02 * body.mass * GRAVITY));
        }
    });
    for (let side = 0; side < 2; side++) {
      const g = side ? -1 : 1;
      if (o.cue === LIGHT) s[2 * LIGHT + side] = Math.max(0, (Math.SQRT1_2 * (f + g * l)) / r) * fieldStrength(LIGHT, r);
      else s[2 * o.cue + side] = fieldStrength(o.cue, Math.hypot(d[0] - 0.3 * (fwd[0] + g * left[0]), d[1] - 0.3 * (fwd[1] + g * left[1]), d[2]));
      s[2 * PRESSURE + side] += loads[side] / (body.mass * 4.9);
      s[2 * TOUCH + side] += o.friction * Math.min(2, touch[side]);
      s[2 * TILT + side] += -fwd[2] - g * left[2];
    }
    return s;
  }
  step() {
    const { o, brain, body, ph, act } = this;
    const { dt } = o;
    const { idx } = ph.plan;
    this.spent += this.rec.sense(this.stimuli(), brain.input, dt, this.rng);
    brain.input[idx.taste] = 3 * this.taste;
    brain.input[idx.hunger] = this.hunger;
    this.spent += brain.step(dt);
    this.taste *= 1 - dt / 0.5;
    this.hunger += (1 - this.hunger) * (dt / 10);
    ph.joints.forEach((j, k) => {
      const y = (o.rhythm ? ph.rhythm.yield : 1) * brain.y[idx.motor + k];
      const drive = o.rhythm ? Math.tanh(ph.rhythm.size * Math.max(0, 1 + y) * Math.sin(ph.rhythm.rate * this.t + j.phase) + j.rest + y) : y;
      act[k] += (drive - act[k]) * Math.min(1, dt / 0.06);
      body.target[j.link] = j.sign * j.reach * act[k];
    });
    const before = body.push;
    // Receptors feel the mean load over a step of the brain, not its last moment.
    this.load.fill(0);
    for (let k = 0; k < o.substeps; k++) {
      body.step(dt / o.substeps);
      for (let i = 0; i < this.load.length; i++) this.load[i] += body.load[i] / o.substeps;
    }
    let joules = PRICES.rest * body.mass * dt + (body.push - before) / PRICES.efficiency;
    for (const j of ph.joints) joules += PRICES.tension * j.tissue * Math.min(1, Math.abs(body.torque[j.link]) / j.strength) * dt;
    this.spent += joules / JOULES;
    this.t += dt;
    this.sense();
    const d = this.distance();
    this.progress += this.dist - d;
    this.dist = d;
    if (d < 0.6) {
      this.eaten++;
      this.taste = 1;
      this.hunger = Math.max(-1, this.hunger - 0.7);
      this.placeFood();
    }
  }
}

export function creatureLife(ph, rng, opts = {}) {
  const w = new CreatureWorld(ph, rng, opts);
  const start = w.c.slice();
  const steps = Math.round(w.o.life / w.o.dt);
  let high = 0;
  for (let t = 0; t < steps; t++) {
    w.step();
    if (!Number.isFinite(w.c[0]) || Math.abs(w.c[2]) > 50) return { fitness: -5, progress: 0, eaten: 0, spent: 0, path: 0, high: 0, broke: true };
    high += w.c[2] / steps;
  }
  return {
    fitness: w.eaten + 0.25 * w.progress - w.o.price * (w.spent + w.growth),
    progress: w.progress, eaten: w.eaten, spent: w.spent, growth: w.growth, high,
    path: Math.hypot(w.c[0] - start[0], w.c[1] - start[1]), broke: false,
  };
}

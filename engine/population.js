// Population world: no fitness function. Creatures share one plane and one food
// supply. Eating adds energy; living, moving, sensing, and neural activity use
// it. A creature with enough energy divides, giving half to the child. A
// creature with none dies. Random deletion removes creatures without regard to
// anything they do.

import { Brain } from "./brain.js";
import { develop } from "./develop.js";
import { Receptors, fieldStrength, LIGHT, PRESSURE } from "./senses.js";
import { FLAT_PLAN, sensesFromItems } from "./flat.js";
import { NS, mutate, randomGenome } from "./genome.js";

export const DEFAULT_POP = {
  size: 40,
  dt: 0.1,
  foodRate: 6, // items per second in the whole world
  foodMax: 400,
  foodValue: 1,
  cue: LIGHT,
  deletion: 0.002, // probability per creature per second
  storm: 0, // storms per second; each clears a disk
  stormRadius: 8,
  start: 60,
  maxPop: 400,
  floor: 0, // below this count, random genomes arrive from outside
  birthEnergy: 2,
  divideAt: 6,
  basal: 0.03, // per second
  costMove: 0.04,
  brainPrice: 1,
  maxAge: 200,
  mutation: { rateMin: 0.01, rateMax: 0.3, sd: 0.3 },
  shadow: false, // keep a neutral shadow: the same births and deaths, drawn at random
  slope: 0, // tilt of the world
  gainScale: null,
  brain: {},
  sense: 7, // sensing radius
  grow: (g) => develop(g, FLAT_PLAN), // genome to nervous system
  newcomer: randomGenome, // genomes that arrive from outside
};

export class PopulationWorld {
  constructor(rng, opts = {}, founders = null) {
    this.o = { ...DEFAULT_POP, ...opts };
    this.rng = rng;
    this.t = 0;
    this.food = []; // [x, y, kind]
    this.agents = [];
    this.nextId = 1;
    this.births = 0;
    this.deaths = { hunger: 0, chance: 0, age: 0 };
    this.eaten = 0;
    this.foodDebt = 0;
    this.shadow = this.o.shadow ? [] : null;
    for (let i = 0; i < Math.min(this.o.foodMax, this.o.foodRate * 15); i++) this.dropFood();
    for (let i = 0; i < this.o.start; i++) {
      const g = founders ? founders[i % founders.length] : this.o.newcomer(rng);
      this.add(g, rng.uniform(0, this.o.size), rng.uniform(0, this.o.size), this.o.birthEnergy, null);
    }
  }
  dropFood() {
    this.food.push([this.rng.uniform(0, this.o.size), this.rng.uniform(0, this.o.size), 0]);
  }
  add(genome, x, y, energy, parent) {
    const ph = this.o.grow(genome);
    const id = this.nextId++;
    const a = {
      id, genome, ph, x, y,
      th: this.rng.uniform(0, 2 * Math.PI),
      energy,
      age: 0,
      taste: 0,
      hunger: 0.5,
      eaten: 0,
      line: parent ? parent.line : id,
      gen: parent ? parent.gen + 1 : 0,
      brain: new Brain(ph, this.o.brain),
      rec: new Receptors(ph, { gainScale: this.o.gainScale }),
      s: new Float64Array(2 * NS),
    };
    this.agents.push(a);
    if (this.shadow && !parent) this.shadow.push(genome);
    return a;
  }
  step() {
    const { o, rng } = this;
    const L = o.size;
    const dt = o.dt;
    this.foodDebt += o.foodRate * dt;
    while (this.foodDebt >= 1) {
      this.foodDebt -= 1;
      if (this.food.length < o.foodMax) this.dropFood();
    }
    // Buckets for food and creatures.
    const R = o.sense;
    const nb = Math.max(1, Math.floor(L / R));
    const cell = (v) => Math.min(nb - 1, Math.max(0, Math.floor((v / L) * nb)));
    const fb = Array.from({ length: nb * nb }, () => []);
    const ab = Array.from({ length: nb * nb }, () => []);
    for (let i = 0; i < this.food.length; i++) fb[cell(this.food[i][1]) * nb + cell(this.food[i][0])].push(i);
    for (const a of this.agents) ab[cell(a.y) * nb + cell(a.x)].push(a);
    const near = new Float64Array(3 * o.foodMax + 3);
    const taken = new Set();
    const newborn = [];
    const order = rng.shuffle(this.agents.slice());
    for (const a of order) {
      const cx = cell(a.x);
      const cy = cell(a.y);
      let n = 0;
      let best = -1;
      let bestD = 0.49;
      const s = a.s;
      s.fill(0);
      const cl = Math.cos(a.th + Math.PI / 4);
      const sl = Math.sin(a.th + Math.PI / 4);
      const cr = Math.cos(a.th - Math.PI / 4);
      const sr = Math.sin(a.th - Math.PI / 4);
      for (let gy = Math.max(0, cy - 1); gy <= Math.min(nb - 1, cy + 1); gy++) {
        for (let gx = Math.max(0, cx - 1); gx <= Math.min(nb - 1, cx + 1); gx++) {
          for (const i of fb[gy * nb + gx]) {
            if (taken.has(i)) continue;
            const f = this.food[i];
            const d2 = (f[0] - a.x) ** 2 + (f[1] - a.y) ** 2;
            if (d2 > R * R) continue;
            near[3 * n] = f[0];
            near[3 * n + 1] = f[1];
            near[3 * n + 2] = 0;
            n++;
            if (d2 < bestD) {
              bestD = d2;
              best = i;
            }
          }
          for (const b of ab[gy * nb + gx]) {
            if (b === a) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            if (dx * dx + dy * dy > 9) continue;
            s[2 * PRESSURE] += fieldStrength(PRESSURE, Math.hypot(dx - 0.5 * cl, dy - 0.5 * sl));
            s[2 * PRESSURE + 1] += fieldStrength(PRESSURE, Math.hypot(dx - 0.5 * cr, dy - 0.5 * sr));
          }
        }
      }
      sensesFromItems(near, n, null, [o.cue], a.x, a.y, a.th, this.t, s, 1);
      if (o.slope) {
        s[10] += -o.slope * sl;
        s[11] += -o.slope * sr;
      }
      let cost = a.rec.sense(s, a.brain.input, dt, rng);
      const idx = a.ph.plan.idx;
      a.brain.input[idx.taste] = 3 * a.taste;
      a.brain.input[idx.hunger] = a.hunger;
      cost += o.brainPrice * a.brain.step(dt);
      const ml = a.brain.y[idx.motor];
      const mr = a.brain.y[idx.motor + 1];
      const v = 1.5 * (ml + mr);
      a.th += 2.5 * (mr - ml) * dt;
      a.x += v * Math.cos(a.th) * dt;
      a.y += v * Math.sin(a.th) * dt - o.slope * dt;
      a.x = ((a.x % L) + L) % L;
      a.y = Math.min(L, Math.max(0, a.y));
      cost += (o.basal + o.costMove * (ml * ml + mr * mr)) * dt;
      a.taste *= 1 - dt / 0.5;
      a.hunger += (1 - a.hunger) * (dt / 10);
      if (best >= 0 && !taken.has(best)) {
        taken.add(best);
        a.energy += o.foodValue;
        a.taste = 1;
        a.hunger = Math.max(-1, a.hunger - 0.7);
        a.eaten++;
        this.eaten++;
      }
      a.energy -= cost;
      a.age += dt;
      if (a.energy > o.divideAt && this.agents.length + newborn.length < o.maxPop) {
        a.energy /= 2;
        newborn.push(a);
      }
    }
    if (taken.size) this.food = this.food.filter((_, i) => !taken.has(i));
    if (o.storm > 0 && rng.uniform() < o.storm * dt) {
      const sx = rng.uniform(0, L);
      const sy = rng.uniform(0, L);
      this.lastStorm = { x: sx, y: sy, t: this.t };
      for (const a of this.agents) {
        if ((a.x - sx) ** 2 + (a.y - sy) ** 2 < o.stormRadius ** 2) a.doomed = true;
      }
    }
    const pd = o.deletion * dt;
    const before = this.agents.length;
    this.agents = this.agents.filter((a) => {
      if (a.energy <= 0) this.deaths.hunger++;
      else if (a.doomed || rng.uniform() < pd) this.deaths.chance++;
      else if (a.age > o.maxAge) this.deaths.age++;
      else return true;
      return false;
    });
    if (this.shadow) {
      for (let k = this.agents.length; k < before; k++) {
        const i = rng.int(this.shadow.length);
        this.shadow[i] = this.shadow[this.shadow.length - 1];
        this.shadow.pop();
      }
    }
    for (const p of newborn) {
      const child = this.add(mutate(p.genome, rng, o.mutation), p.x, p.y, p.energy, p);
      if (this.shadow && this.shadow.length) {
        this.shadow.push(mutate(this.shadow[rng.int(this.shadow.length)], rng, o.mutation));
      }
      child.x = Math.min(L, Math.max(0, p.x + rng.uniform(-1, 1)));
      this.births++;
    }
    while (this.agents.length < o.floor) {
      this.add(this.o.newcomer(rng), rng.uniform(0, L), rng.uniform(0, L), o.birthEnergy, null);
    }
    this.t += dt;
  }
  stats() {
    const e = this.agents.map((a) => a.energy).sort((a, b) => a - b);
    const n = e.length;
    const lines = new Map();
    for (const a of this.agents) lines.set(a.line, (lines.get(a.line) || 0) + 1);
    let simpson = 0;
    for (const c of lines.values()) simpson += (c / n) ** 2;
    return {
      t: this.t,
      n,
      food: this.food.length,
      gini: gini(e),
      lines: n ? 1 / simpson : 0, // effective number of founding lineages
      gen: n ? this.agents.reduce((s, a) => s + a.gen, 0) / n : 0,
      synapses: n ? this.agents.reduce((s, a) => s + a.ph.src.length, 0) / n : 0,
    };
  }
}

export function gini(sorted) {
  const n = sorted.length;
  let sum = 0;
  let w = 0;
  for (let i = 0; i < n; i++) {
    sum += sorted[i];
    w += (i + 1) * sorted[i];
  }
  return sum > 0 ? (2 * w) / (n * sum) - (n + 1) / n : 0;
}

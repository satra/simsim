// A world with four sources of energy, shared by creatures that have to choose
// which of them their bodies can use.
//
//   sun      falls everywhere, weak but steady. Leaves in the same place share it
//   plants   small items, scattered, that keep coming back anywhere
//   patches  rich items, many in one place, few places, never refilled
//   flesh    the energy that other creatures carry
//
// Four genes divide one body between leaves, two kinds of gut, and teeth. The
// shares add up to one. How much of a source a body can use is its share raised
// to a power. Above one, half an organ is worth less than half, so specialists
// do better. Below one, a bit of everything is worth more. Leaves also slow a
// body down. Nothing else about ways of living is written into the world.
//
// Plants give off light and patches give off heat. Creatures make sound when
// they move, and none when they rest.

import { Brain } from "./brain.js";
import { FLAT_PLAN } from "./flat.js";
import { NS, mutate } from "./genome.js";
import { MIRROR_SIZE, developMirror, randomMirror } from "./mirror.js";
import { HEAT, LIGHT, PRESSURE, Receptors, SOUND, fieldStrength } from "./senses.js";

export const SOURCES = ["sun", "plants", "patches", "flesh"];
export const FORAGER_SIZE = MIRROR_SIZE + SOURCES.length;

export const DEFAULT_SOURCES = {
  size: 60,
  dt: 0.1,
  supply: { sun: 4, plants: 4, patches: 4 }, // energy per second in the whole world
  worth: { plants: 0.5, patches: 2 }, // energy of one item
  clump: 12, // items in one patch
  fresh: 120, // seconds until an uneaten item is gone
  fade: null, // { source, from, to }: this supply falls to zero between two times
  power: 2, // of the share of an organ
  shade: 0.3, // leaf share in one square at which half of its light is caught
  square: 5,
  drag: 3, // how much leaves slow a body
  bite: 1.5, // energy per second that teeth can take
  start: 100, floor: 30, maxPop: 400,
  birthEnergy: 2, divideAt: 6, basal: 0.03, costMove: 0.04, maxAge: 200, deletion: 0.002, sense: 7,
  mutation: { rateMin: 0.01, rateMax: 0.3, sd: 0.3 },
};

export function randomForager(rng) {
  const g = new Float64Array(FORAGER_SIZE);
  g.set(randomMirror(rng));
  for (let i = MIRROR_SIZE; i < FORAGER_SIZE; i++) g[i] = 0.7 * rng.normal();
  return g;
}

export function organs(g) {
  const e = SOURCES.map((_, i) => Math.exp(2 * g[MIRROR_SIZE + i]));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
}

const EYE = Math.PI / 4;

export class SourceWorld {
  constructor(rng, opts = {}, founders = null) {
    this.o = { ...DEFAULT_SOURCES, ...opts };
    this.o.supply = { ...DEFAULT_SOURCES.supply, ...opts.supply };
    this.rng = rng;
    this.founders = founders;
    this.t = 0;
    this.items = []; // { x, y, kind: 1 plants or 2 patches, t }
    this.agents = [];
    this.nextId = 1;
    this.debt = [0, 0, 0];
    this.births = 0;
    this.deaths = { hunger: 0, chance: 0, age: 0, eaten: 0 };
    for (let i = 0; i < 30 / this.o.dt; i++) this.grow();
    for (let i = 0; i < this.o.start; i++) this.arrive();
  }
  supply(k) {
    const { supply, fade } = this.o;
    const v = supply[SOURCES[k]];
    if (!fade || fade.source !== SOURCES[k]) return v;
    return v * Math.max(0, Math.min(1, (fade.to - this.t) / (fade.to - fade.from)));
  }
  grow() {
    const { rng, o, debt } = this;
    for (const kind of [1, 2]) {
      const n = kind === 2 ? o.clump : 1;
      const worth = o.worth[SOURCES[kind]];
      debt[kind] += this.supply(kind) * o.dt;
      while (debt[kind] >= n * worth) {
        debt[kind] -= n * worth;
        const x = rng.uniform(0, o.size), y = rng.uniform(0, o.size);
        for (let k = 0; k < n; k++) this.items.push({ kind, t: this.t, x: this.fold(x + (n > 1 ? 1.5 * rng.normal() : 0)), y: this.fold(y + (n > 1 ? 1.5 * rng.normal() : 0)) });
      }
    }
  }
  fold(v) {
    const L = this.o.size;
    return ((v % L) + L) % L;
  }
  wrap(d) {
    const L = this.o.size;
    return d - L * Math.round(d / L);
  }
  arrive() {
    const { rng, o } = this;
    const g = this.founders ? mutate(this.founders[rng.int(this.founders.length)], rng, o.mutation) : randomForager(rng);
    this.add(g, rng.uniform(0, o.size), rng.uniform(0, o.size), o.birthEnergy, null);
  }
  add(genome, x, y, energy, parent) {
    const ph = developMirror(genome.subarray(0, MIRROR_SIZE), FLAT_PLAN);
    const share = organs(genome);
    const a = {
      id: this.nextId++, parent: parent ? parent.id : 0, genome, ph, x, y, energy, share, use: share.map((s) => s ** this.o.power),
      th: this.rng.uniform(0, 2 * Math.PI), age: 0, taste: 0, hunger: 0.5, speed: 0, path: 0, income: [0, 0, 0, 0], bitten: false,
      gen: parent ? parent.gen + 1 : 0, line: parent ? parent.line : this.nextId - 1,
      brain: new Brain(ph, {}), rec: new Receptors(ph, {}), s: new Float64Array(2 * NS),
    };
    this.agents.push(a);
    return a;
  }
  // Fills the receptors, and returns the nearest item and the nearest creature in reach.
  sense(a, items, others) {
    const { s } = a;
    s.fill(0);
    const R2 = this.o.sense ** 2;
    const cl = Math.cos(a.th + EYE), sl = Math.sin(a.th + EYE), cr = Math.cos(a.th - EYE), sr = Math.sin(a.th - EYE);
    const smell = (sense, dx, dy, k) => {
      s[2 * sense] += k * fieldStrength(sense, Math.hypot(dx - 0.5 * cl, dy - 0.5 * sl));
      s[2 * sense + 1] += k * fieldStrength(sense, Math.hypot(dx - 0.5 * cr, dy - 0.5 * sr));
    };
    let meal = null, best = 0.49, prey = null, close = 0.49;
    for (const f of items) {
      if (f.taken) continue;
      const dx = this.wrap(f.x - a.x), dy = this.wrap(f.y - a.y);
      const d2 = dx * dx + dy * dy;
      if (d2 > R2) continue;
      if (d2 < best) { best = d2; meal = f; }
      if (f.kind === 2) smell(HEAT, dx, dy, 1);
      else {
        const d = Math.sqrt(d2) + 1e-9;
        const g = fieldStrength(LIGHT, d) / d;
        s[2 * LIGHT] += g * Math.max(0, dx * cl + dy * sl);
        s[2 * LIGHT + 1] += g * Math.max(0, dx * cr + dy * sr);
      }
    }
    for (const b of others) {
      if (b === a) continue;
      const dx = this.wrap(b.x - a.x), dy = this.wrap(b.y - a.y);
      const d2 = dx * dx + dy * dy;
      if (d2 > R2) continue;
      if (b.speed > 0.05) smell(SOUND, dx, dy, Math.min(1.5, b.speed));
      if (d2 < 9) smell(PRESSURE, dx, dy, 1);
      // Close relatives do not bite each other.
      if (d2 < close && b.energy > 0 && b.parent !== a.id && a.parent !== b.id && (!a.parent || a.parent !== b.parent)) { close = d2; prey = b; }
    }
    return { meal, prey };
  }
  step() {
    const { o, rng } = this;
    const { dt, size: L } = o;
    this.grow();
    this.items = this.items.filter((f) => !f.taken && this.t - f.t < o.fresh);
    const nb = Math.max(3, Math.floor(L / o.sense));
    const cell = (v) => Math.min(nb - 1, Math.floor((v / L) * nb));
    const bucket = () => Array.from({ length: nb * nb }, () => []);
    const fb = bucket(), ab = bucket();
    for (const f of this.items) fb[cell(f.y) * nb + cell(f.x)].push(f);
    // Leaves in the same square share its light.
    const m = Math.round(L / o.square);
    const plot = (a) => Math.min(m - 1, Math.floor(a.y / o.square)) * m + Math.min(m - 1, Math.floor(a.x / o.square));
    const leaves = new Float64Array(m * m);
    for (const a of this.agents) { ab[cell(a.y) * nb + cell(a.x)].push(a); leaves[plot(a)] += a.use[0]; }
    const sun = (this.supply(0) * dt) / (m * m);
    const around = (b, a) => {
      const cx = cell(a.x) + nb, cy = cell(a.y) + nb;
      const out = [];
      for (let gy = -1; gy <= 1; gy++) for (let gx = -1; gx <= 1; gx++) out.push(...b[((cy + gy) % nb) * nb + ((cx + gx) % nb)]);
      return out;
    };
    const born = [];
    for (const a of rng.shuffle(this.agents.slice())) {
      if (a.energy <= 0) continue;
      const { meal, prey } = this.sense(a, around(fb, a), around(ab, a));
      let cost = a.rec.sense(a.s, a.brain.input, dt, rng);
      const { idx } = a.ph.plan;
      a.brain.input[idx.taste] = 3 * a.taste;
      a.brain.input[idx.hunger] = a.hunger;
      cost += a.brain.step(dt);
      const ml = a.brain.y[idx.motor], mr = a.brain.y[idx.motor + 1];
      const v = (1.5 * (ml + mr)) / (1 + o.drag * a.share[0]);
      a.speed = Math.abs(v);
      a.path += a.speed * dt;
      a.th += 2.5 * (mr - ml) * dt;
      a.x = this.fold(a.x + v * Math.cos(a.th) * dt);
      a.y = this.fold(a.y + v * Math.sin(a.th) * dt);
      cost += (o.basal + o.costMove * (ml * ml + mr * mr)) * dt;
      a.taste *= 1 - dt / 0.5;
      a.hunger += (1 - a.hunger) * (dt / 10);
      const eat = (k, amount) => {
        a.energy += amount;
        a.income[k] += amount;
      };
      eat(0, (sun * a.use[0]) / (leaves[plot(a)] + o.shade));
      let gain = 0;
      if (meal && !meal.taken) {
        // Food that a gut can hardly use is left alone.
        gain = a.use[meal.kind] * o.worth[SOURCES[meal.kind]];
        if (a.share[meal.kind] > 0.1) { meal.taken = true; eat(meal.kind, gain); } else gain = 0;
      }
      if (prey && prey.energy > 0 && a.share[3] > 0.1) {
        const taken = Math.min(prey.energy, o.bite * a.use[3] * dt);
        prey.energy -= taken;
        prey.bitten = true;
        eat(3, taken * 0.8);
        gain += taken * 0.8;
      }
      if (gain > 0) {
        a.taste = Math.min(1, a.taste + gain);
        a.hunger = Math.max(-1, a.hunger - 0.7 * gain);
      }
      a.energy -= cost;
      a.age += dt;
      if (a.energy > o.divideAt && this.agents.length + born.length < o.maxPop) {
        a.energy /= 2;
        born.push(a);
      }
    }
    this.agents = this.agents.filter((a) => {
      if (a.energy <= 0) this.deaths[a.bitten ? "eaten" : "hunger"]++;
      else if (rng.uniform() < o.deletion * dt) this.deaths.chance++;
      else if (a.age > o.maxAge) this.deaths.age++;
      else { a.bitten = false; return true; }
      return false;
    });
    for (const p of born) {
      this.births++;
      this.add(mutate(p.genome, rng, o.mutation), this.fold(p.x + rng.uniform(-1, 1)), this.fold(p.y + rng.uniform(-1, 1)), p.energy, p);
    }
    while (this.agents.length < o.floor) this.arrive();
    this.t += dt;
  }
}

// How the living make a living. `kinds` is the effective number of different
// diets: the spread of the whole population's diet that lies between creatures
// and not within them, as the exponential of an entropy. It is 1 when all eat
// alike, whether each eats one thing or everything, and 4 when every source has
// its own specialists in equal numbers. `share` counts creatures that get more
// than half of their energy from one source. Only creatures that have earned at
// least one unit are counted. Every body catches a trace of light, so a young
// forager that has found nothing yet would otherwise seem to live on sunlight.
const spread = (p) => -p.reduce((s, v) => s + (v > 0 ? v * Math.log(v) : 0), 0);

export function livings(agents) {
  const of = agents.filter((a) => a.age >= 10).flatMap((a) => {
    const sum = a.income.reduce((x, y) => x + y, 0);
    if (!(sum >= 1)) return [];
    const diet = a.income.map((v) => v / sum);
    return [{ diet, top: diet.findIndex((v) => v > 0.5), speed: a.path / a.age }];
  });
  const n = of.length || 1;
  const whole = SOURCES.map((_, k) => of.reduce((s, v) => s + v.diet[k], 0) / n);
  const kinds = of.length ? Math.exp(spread(whole) - of.reduce((s, v) => s + spread(v.diet), 0) / n) : 0;
  const share = SOURCES.map((_, k) => of.filter((v) => v.top === k).length / n);
  const speed = SOURCES.map((_, k) => { const v = of.filter((x) => x.top === k); return v.length ? v.reduce((s, x) => s + x.speed, 0) / v.length : null; });
  return { kinds, share, speed, mixed: of.filter((v) => v.top < 0).length / n };
}

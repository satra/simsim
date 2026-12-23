// Ecology world: a population world whose food moves and runs out, shared by
// two kinds of creature, with a record of what each creature does.
//
//   Food falls inside a zone. The zone drifts along x, once around the world in
//   `lap` seconds (0 keeps it still). Food that nobody eats spoils after
//   `fresh` seconds, so a place that the zone has left has nothing more to give.
//   Kind 0 finds food by light and kind 1 by heat. Food gives off both. The
//   kinds do not interbreed. They compete for the same food.
//
// The world wraps around in both directions. Everything else follows the
// population world: eat to gain energy, divide when rich, die when empty, and
// face random deletion.

import { Brain } from "./brain.js";
import { FLAT_PLAN } from "./flat.js";
import { NS, mutate } from "./genome.js";
import { developMirror, randomMirror } from "./mirror.js";
import { HEAT, LIGHT, PRESSURE, Receptors, fieldStrength } from "./senses.js";

export const DEFAULT_ECOLOGY = {
  size: 100,
  dt: 0.1,
  zone: 20, // width of the zone in which food falls
  lap: 0, // seconds for the zone to go once around, or 0 to stay in place
  foodRate: 8, // items per second
  clump: 1, // items that fall together. A clump is not refilled, so a patch runs out
  foodMax: 400,
  fresh: 40, // seconds until uneaten food spoils
  start: 80,
  floor: 30, // below this number, new random creatures arrive, half of each kind
  maxPop: 400,
  birthEnergy: 2,
  divideAt: 6,
  basal: 0.03,
  costMove: 0.04,
  maxAge: 200,
  deletion: 0.002,
  sense: 7,
  mutation: { rateMin: 0.01, rateMax: 0.3, sd: 0.3 },
  brain: {},
  grow: (g) => developMirror(g, FLAT_PLAN),
  newcomer: randomMirror,
  window: 20, // seconds of behavior that make one observation
};

export const BEHAVIORS = ["rests", "tracks food", "steers away", "travels", "circles", "wanders"];
const EYE = Math.PI / 4;

export class EcologyWorld {
  constructor(rng, opts = {}) {
    this.o = { ...DEFAULT_ECOLOGY, ...opts };
    this.rng = rng;
    this.t = 0;
    this.food = []; // [x, y, time of birth]
    this.agents = [];
    this.nextId = 1;
    this.debt = 0;
    this.births = 0;
    this.eaten = 0;
    this.watching = false;
    this.seen = []; // finished observations
    for (let i = 0; i < (this.o.foodRate * 15) / this.o.clump; i++) this.dropFood();
    for (let i = 0; i < this.o.start; i++) this.arrive(i % 2);
  }
  get center() {
    const { lap, size } = this.o;
    return lap ? (size / 2 + (size * this.t) / lap) % size : size / 2;
  }
  wrap(d) {
    const L = this.o.size;
    return d - L * Math.round(d / L);
  }
  dropFood() {
    const { size, zone, clump } = this.o;
    const x = this.center + this.rng.uniform(-zone / 2, zone / 2);
    const y = this.rng.uniform(0, size);
    const spread = clump > 1 ? 1.5 : 0;
    const at = (v) => (((v + spread * this.rng.normal()) % size) + size) % size;
    for (let k = 0; k < clump; k++) this.food.push([at(x), at(y), this.t]);
  }
  arrive(kind) {
    const x = this.center + this.rng.uniform(-this.o.zone, this.o.zone);
    const L = this.o.size;
    this.add(this.o.newcomer(this.rng), kind, ((x % L) + L) % L, this.rng.uniform(0, L), this.o.birthEnergy, null);
  }
  add(genome, kind, x, y, energy, parent) {
    const ph = this.o.grow(genome);
    const a = {
      id: this.nextId++, genome, kind, ph, x, y, energy, th: this.rng.uniform(0, 2 * Math.PI), age: 0, taste: 0, hunger: 0.5,
      gen: parent ? parent.gen + 1 : 0, line: parent ? parent.line : this.nextId - 1,
      brain: new Brain(ph, this.o.brain), rec: new Receptors(ph, { lesion: [kind ? LIGHT : HEAT] }), s: new Float64Array(2 * NS),
      obs: null, last: null,
    };
    this.agents.push(a);
    return a;
  }
  sense(a, foods, others) {
    const { s } = a;
    s.fill(0);
    const R2 = this.o.sense ** 2;
    const cl = Math.cos(a.th + EYE);
    const sl = Math.sin(a.th + EYE);
    const cr = Math.cos(a.th - EYE);
    const sr = Math.sin(a.th - EYE);
    let best = null;
    let bestD = 0.49;
    for (const f of foods) {
      if (f.taken) continue;
      const dx = this.wrap(f[0] - a.x);
      const dy = this.wrap(f[1] - a.y);
      const d2 = dx * dx + dy * dy;
      if (d2 > R2) continue;
      if (d2 < bestD) {
        bestD = d2;
        best = f;
      }
      if (a.kind) {
        s[2 * HEAT] += fieldStrength(HEAT, Math.hypot(dx - 0.5 * cl, dy - 0.5 * sl));
        s[2 * HEAT + 1] += fieldStrength(HEAT, Math.hypot(dx - 0.5 * cr, dy - 0.5 * sr));
      } else {
        const d = Math.sqrt(d2) + 1e-9;
        const g = fieldStrength(LIGHT, d) / d;
        s[2 * LIGHT] += g * Math.max(0, dx * cl + dy * sl);
        s[2 * LIGHT + 1] += g * Math.max(0, dx * cr + dy * sr);
      }
    }
    let near = 0;
    for (const b of others) {
      if (b === a) continue;
      const dx = this.wrap(b.x - a.x);
      const dy = this.wrap(b.y - a.y);
      if (dx * dx + dy * dy > 9) continue;
      near++;
      s[2 * PRESSURE] += fieldStrength(PRESSURE, Math.hypot(dx - 0.5 * cl, dy - 0.5 * sl));
      s[2 * PRESSURE + 1] += fieldStrength(PRESSURE, Math.hypot(dx - 0.5 * cr, dy - 0.5 * sr));
    }
    a.near = near;
    return best;
  }
  step() {
    const { o, rng } = this;
    const { dt, size: L } = o;
    this.debt += o.foodRate * dt;
    while (this.debt >= o.clump) {
      this.debt -= o.clump;
      if (this.food.length < o.foodMax) this.dropFood();
    }
    this.food = this.food.filter((f) => !f.taken && this.t - f[2] < o.fresh);
    const nb = Math.max(3, Math.floor(L / o.sense));
    const cell = (v) => Math.min(nb - 1, Math.floor((v / L) * nb));
    const bucket = () => Array.from({ length: nb * nb }, () => []);
    const fb = bucket();
    const ab = bucket();
    for (const f of this.food) fb[cell(f[1]) * nb + cell(f[0])].push(f);
    for (const a of this.agents) ab[cell(a.y) * nb + cell(a.x)].push(a);
    const around = (b, a) => {
      const cx = cell(a.x) + nb;
      const cy = cell(a.y) + nb;
      const out = [];
      for (let gy = -1; gy <= 1; gy++) for (let gx = -1; gx <= 1; gx++) out.push(...b[((cy + gy) % nb) * nb + ((cx + gx) % nb)]);
      return out;
    };
    const born = [];
    for (const a of rng.shuffle(this.agents.slice())) {
      const meal = this.sense(a, around(fb, a), around(ab, a));
      let cost = a.rec.sense(a.s, a.brain.input, dt, rng);
      const { idx } = a.ph.plan;
      a.brain.input[idx.taste] = 3 * a.taste;
      a.brain.input[idx.hunger] = a.hunger;
      cost += a.brain.step(dt);
      const ml = a.brain.y[idx.motor];
      const mr = a.brain.y[idx.motor + 1];
      const v = 1.5 * (ml + mr);
      const turn = 2.5 * (mr - ml);
      const vx = v * Math.cos(a.th);
      const vy = v * Math.sin(a.th);
      a.th += turn * dt;
      a.x = (((a.x + vx * dt) % L) + L) % L;
      a.y = (((a.y + vy * dt) % L) + L) % L;
      cost += (o.basal + o.costMove * (ml * ml + mr * mr)) * dt;
      a.taste *= 1 - dt / 0.5;
      a.hunger += (1 - a.hunger) * (dt / 10);
      if (meal && !meal.taken) {
        meal.taken = true;
        a.energy += 1;
        a.taste = 1;
        a.hunger = Math.max(-1, a.hunger - 0.7);
        this.eaten++;
      }
      a.energy -= cost;
      a.age += dt;
      if (this.watching) this.watch(a, v, turn, vx, vy, meal !== null);
      if (a.energy > o.divideAt && this.agents.length + born.length < o.maxPop) {
        a.energy /= 2;
        born.push(a);
      }
    }
    this.agents = this.agents.filter((a) => a.energy > 0 && a.age <= o.maxAge && rng.uniform() >= o.deletion * dt);
    for (const p of born) {
      this.births++;
      const at = (q) => (((q + rng.uniform(-1, 1)) % L) + L) % L;
      this.add(mutate(p.genome, rng, o.mutation), p.kind, at(p.x), at(p.y), p.energy, p);
    }
    while (this.agents.length < o.floor) this.arrive(rng.int(2));
    this.t += dt;
  }
  // Adds one step to the observation of a creature and closes it when full.
  watch(a, v, turn, vx, vy, ate) {
    const { dt, window } = this.o;
    const c = (a.obs ||= { n: 0, ahead: 0, path: 0, dx: 0, dy: 0, turn: 0, aturn: 0, ate: 0, near: 0, fed: 0, fedPath: 0, sx: 0, sy: 0, sxx: 0, syy: 0, sxy: 0 });
    c.n++;
    c.ahead += v;
    c.path += Math.abs(v) * dt;
    c.dx += vx * dt;
    c.dy += vy * dt;
    c.turn += turn * dt;
    c.aturn += Math.abs(turn) * dt;
    c.ate += ate ? 1 : 0;
    c.near += a.near;
    if (a.taste > 0.05) {
      c.fed += dt; // within about 1.5 s of a meal
      c.fedPath += Math.abs(v) * dt;
    }
    const k = a.kind ? HEAT : LIGHT;
    const diff = a.s[2 * k] - a.s[2 * k + 1]; // more on the left is positive, as a left turn is
    c.sx += diff;
    c.sy += turn;
    c.sxx += diff * diff;
    c.syy += turn * turn;
    c.sxy += diff * turn;
    if (c.n * dt < window - dt / 2) return;
    const n = c.n;
    const vxx = c.sxx / n - (c.sx / n) ** 2;
    const vyy = c.syy / n - (c.sy / n) ** 2;
    const o = {
      id: a.id, kind: a.kind, speed: c.path / window, straight: c.path > 0.1 ? Math.hypot(c.dx, c.dy) / c.path : 0, spin: Math.abs(c.turn) / window,
      drift: c.dx / window, ate: c.ate, near: c.near / n,
      linger: c.fed > 0 && c.path > 0.1 ? 1 - c.fedPath / c.fed / (c.path / window) : null, // slower after a meal is positive
      // Some creatures swim backward. They turn away from food until it is
      // behind them, so the sign follows the direction of travel.
      back: c.ahead < 0 ? 1 : 0,
      steer: vxx > 1e-9 && vyy > 1e-6 ? (c.sxy / n - (c.sx / n) * (c.sy / n)) / Math.sqrt(vxx * vyy) * (c.ahead < 0 ? -1 : 1) : 0,
    };
    o.behavior = classify(o);
    a.last = o;
    a.obs = null;
    this.seen.push(o);
  }
}

// One name for 20 seconds of behavior. The rules are tried in this order, and
// the limits were fixed before the recorded runs.
export function classify({ speed, straight, spin, steer }) {
  if (speed < 0.2) return "rests";
  if (steer > 0.3) return "tracks food";
  if (steer < -0.3) return "steers away";
  if (straight > 0.6) return "travels";
  if (spin > 0.5) return "circles";
  return "wanders";
}

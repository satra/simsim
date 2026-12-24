// A gradual origin of neurons.
//
// The body is the sheet of tissue.js. Its front cells can grow a process, a thin
// extension toward the back. The process carries one signal, a mix of the
// substances in its own cell, and acts on the cells at its end. Length is one
// gene and can take any value, so a process can start as a bump of no use and
// grow by small steps. With length zero this is the plain sheet.
//
// The life in the flat world repeats the one in tissue.js, because recorded
// experiments depend on that file.
import { sensesFromItems } from "./flat.js";
import { NS } from "./genome.js";
import { LIGHT, PRESSURE, Receptors } from "./senses.js";
import { COST_SUBSTANCE, ROWS, SUBSTANCES as M, TISSUE_SIZE, developBody } from "./tissue.js";

const ACROSS = 0.25; // as in tissue.js
export const LENGTH_GENE = TISSUE_SIZE;
export const PROCESS_SIZE = TISSUE_SIZE + 1 + 3 * M; // length, what is read, what is driven on each side
export const PRICE_LENGTH = 0.004; // per row of length, per cell, per second

export function randomProcess(rng, { length = -0.2 } = {}) {
  const g = Float64Array.from({ length: PROCESS_SIZE }, () => 0.8 * rng.normal());
  g[LENGTH_GENE] = length === "any" ? rng.uniform(0, 1.5) : length;
  return g;
}

export function developProcess(g, { grow = true } = {}) {
  const at = (k) => g.subarray(TISSUE_SIZE + 1 + k * M, TISSUE_SIZE + 1 + (k + 1) * M);
  const twice = (v) => Float64Array.from(v, (x) => 2 * x);
  return {
    ...developBody(g, { nerves: false }),
    length: grow ? Math.max(0, Math.min(ROWS - 1, 2 * g[LENGTH_GENE])) : 0,
    read: twice(at(0)), same: twice(at(1)), cross: twice(at(2)),
  };
}

export class ProcessSheet {
  constructor(ph, { cut = false } = {}) {
    this.ph = ph;
    this.cut = cut || ph.length === 0;
    this.c = new Float64Array(2 * ROWS * M);
    this.d = new Float64Array(2 * ROWS * M);
    this.signal = [0, 0];
    // The end of the process touches the two nearest rows in proportion.
    this.near = Math.min(ROWS - 2, Math.floor(ph.length));
    this.part = ph.length - this.near;
  }
  step(dt, r, taste, hunger) {
    const { ph, c, d, signal, near, part } = this;
    let spent = 0;
    if (!this.cut)
      for (let side = 0; side < 2; side++) {
        let u = 0;
        for (let k = 0; k < M; k++) u += ph.read[k] * c[side * M + k];
        signal[side] = Math.tanh(u);
        spent += COST_SUBSTANCE * Math.abs(signal[side]) + PRICE_LENGTH * ph.length;
      }
    for (let row = 0; row < ROWS; row++) {
      const place = 1 - (2 * row) / (ROWS - 1);
      const touch = this.cut ? 0 : row === near ? 1 - part : row === near + 1 ? part : 0;
      for (let side = 0; side < 2; side++) {
        const i = (2 * row + side) * M;
        for (let k = 0; k < M; k++) {
          let u = ph.b[k] + ph.V[k] * place + ph.H[k] * hunger;
          for (let m = 0; m < M; m++) u += ph.K[k * M + m] * c[i + m];
          if (row === 0) {
            for (let s = 0; s < NS; s++) u += ph.S[k * (NS + 1) + s] * r[2 * s + side];
            u += ph.S[k * (NS + 1) + NS] * taste;
          }
          // A process that ends on its own cell has nothing new to tell it.
          if (touch && row > 0) u += touch * (ph.same[k] * signal[side] + ph.cross[k] * signal[1 - side]);
          const make = Math.tanh(u);
          spent += COST_SUBSTANCE * Math.abs(make);
          let links = ACROSS;
          let flow = ACROSS * c[(2 * row + 1 - side) * M + k];
          if (row > 0) (flow += c[i - 2 * M + k]), links++;
          if (row < ROWS - 1) (flow += c[i + 2 * M + k]), links++;
          const a = dt / ph.tau[k];
          const b = dt * ph.D[k];
          d[i + k] = (c[i + k] + a * make + b * flow) / (1 + a + b * links);
        }
      }
    }
    c.set(d);
    return spent * dt;
  }
  // The effectors can sit between two rows, so a body can lengthen smoothly.
  output(reach) {
    const { ph, c } = this;
    const row = Math.min(ROWS - 2, Math.floor(reach));
    const part = reach - row;
    return [0, 1].map((side) => {
      const i = (2 * row + side) * M;
      return ph.out.reduce((u, w, k) => u + w * ((1 - part) * c[i + k] + part * c[i + 2 * M + k]), 0);
    });
  }
}

const LIFE = { reach: ROWS - 1, arena: 20, dt: 0.05, life: 40, nItems: 10, cue: LIGHT, costMove: 0.01, lesion: null, cut: false };

// One creature and its food. The page steps it live, and experiments run it to
// the end of a life.
export class ProcessWorld {
  constructor(ph, rng, opts = {}) {
    this.o = { ...LIFE, ...opts };
    this.rng = rng;
    this.sheet = new ProcessSheet(ph, this.o);
    this.rec = new Receptors(ph, { lesion: this.o.lesion });
    this.x = this.y = this.o.arena / 2;
    this.th = rng.uniform(0, 2 * Math.PI);
    this.items = new Float64Array(3 * this.o.nItems);
    this.s = new Float64Array(2 * NS);
    this.r = new Float64Array(2 * NS);
    this.hunger = 1;
    this.taste = this.gained = this.spent = this.time = 0;
    for (let i = 0; i < this.o.nItems; i++) this.place(i);
  }
  near(i, d2) {
    return (this.items[3 * i] - this.x) ** 2 + (this.items[3 * i + 1] - this.y) ** 2 < d2;
  }
  place(i) {
    do {
      this.items[3 * i] = this.rng.uniform(0.8, this.o.arena - 0.8);
      this.items[3 * i + 1] = this.rng.uniform(0.8, this.o.arena - 0.8);
    } while (this.near(i, 9));
  }
  wall(a) {
    const L = this.o.arena;
    const px = this.x + 0.5 * Math.cos(this.th + a);
    const py = this.y + 0.5 * Math.sin(this.th + a);
    return Math.exp(-Math.max(0, Math.min(px, py, L - px, L - py)) / 0.4);
  }
  step() {
    const { o, s, r } = this;
    const { dt, arena: L } = o;
    const { x, y } = this;
    s.fill(0);
    sensesFromItems(this.items, o.nItems, null, [o.cue], x, y, this.th, this.time, s, 1);
    if (x < 1 || x > L - 1 || y < 1 || y > L - 1) {
      s[2 * PRESSURE] += this.wall(Math.PI / 4);
      s[2 * PRESSURE + 1] += this.wall(-Math.PI / 4);
    }
    this.spent += this.rec.sense(s, r, dt, this.rng) + this.sheet.step(dt, r, this.taste, this.hunger);
    const [ml, mr] = this.sheet.output(o.reach).map(Math.tanh);
    const v = 1.5 * (ml + mr);
    this.th += 2.5 * (mr - ml) * dt;
    this.x = Math.min(L - 0.3, Math.max(0.3, x + v * Math.cos(this.th) * dt));
    this.y = Math.min(L - 0.3, Math.max(0.3, y + v * Math.sin(this.th) * dt));
    this.spent += o.costMove * (ml * ml + mr * mr) * dt;
    this.taste *= 1 - dt / 0.5;
    this.hunger += (1 - this.hunger) * (dt / 10);
    for (let i = 0; i < o.nItems; i++)
      if (this.near(i, 0.49)) {
        this.gained++;
        this.taste = 1;
        this.hunger = Math.max(-1, this.hunger - 0.7);
        this.place(i);
      }
    this.time += dt;
  }
}

export function processLife(ph, rng, opts = {}) {
  const w = new ProcessWorld(ph, rng, opts);
  for (let t = Math.round(w.o.life / w.o.dt); t > 0; t--) w.step();
  return { fitness: w.gained - w.spent, gained: w.gained, spent: w.spent };
}

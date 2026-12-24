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

export function processLife(ph, rng, opts = {}) {
  const o = { reach: ROWS - 1, arena: 20, dt: 0.05, life: 40, nItems: 10, cue: LIGHT, costMove: 0.01, lesion: null, cut: false, ...opts };
  const sheet = new ProcessSheet(ph, o);
  const rec = new Receptors(ph, { lesion: o.lesion });
  const L = o.arena;
  let x = L / 2;
  let y = L / 2;
  let th = rng.uniform(0, 2 * Math.PI);
  const items = new Float64Array(3 * o.nItems);
  const near = (i, d2) => (items[3 * i] - x) ** 2 + (items[3 * i + 1] - y) ** 2 < d2;
  const place = (i) => {
    do {
      items[3 * i] = rng.uniform(0.8, L - 0.8);
      items[3 * i + 1] = rng.uniform(0.8, L - 0.8);
    } while (near(i, 9));
  };
  for (let i = 0; i < o.nItems; i++) place(i);
  const s = new Float64Array(2 * NS);
  const r = new Float64Array(2 * NS);
  const wall = (a) => {
    const px = x + 0.5 * Math.cos(th + a);
    const py = y + 0.5 * Math.sin(th + a);
    return Math.exp(-Math.max(0, Math.min(px, py, L - px, L - py)) / 0.4);
  };
  let taste = 0;
  let hunger = 1;
  let gained = 0;
  let spent = 0;
  for (let t = Math.round(o.life / o.dt), time = 0; t > 0; t--, time += o.dt) {
    s.fill(0);
    sensesFromItems(items, o.nItems, null, [o.cue], x, y, th, time, s, 1);
    if (x < 1 || x > L - 1 || y < 1 || y > L - 1) {
      s[2 * PRESSURE] += wall(Math.PI / 4);
      s[2 * PRESSURE + 1] += wall(-Math.PI / 4);
    }
    spent += rec.sense(s, r, o.dt, rng) + sheet.step(o.dt, r, taste, hunger);
    const [ml, mr] = sheet.output(o.reach).map(Math.tanh);
    const v = 1.5 * (ml + mr);
    th += 2.5 * (mr - ml) * o.dt;
    x = Math.min(L - 0.3, Math.max(0.3, x + v * Math.cos(th) * o.dt));
    y = Math.min(L - 0.3, Math.max(0.3, y + v * Math.sin(th) * o.dt));
    spent += o.costMove * (ml * ml + mr * mr) * o.dt;
    taste *= 1 - o.dt / 0.5;
    hunger += (1 - hunger) * (o.dt / 10);
    for (let i = 0; i < o.nItems; i++)
      if (near(i, 0.49)) {
        gained++;
        taste = 1;
        hunger = Math.max(-1, hunger - 0.7);
        place(i);
      }
  }
  return { fitness: gained - spent, gained, spent };
}

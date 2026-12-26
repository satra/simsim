// Trained networks with a constant cost per token, for comparison with the
// transformers in longlife.js. They read the same tokens through the same calls.
//
//   GatedUnit         A gated recurrent unit. Everything it knows is in the
//                     activity of its cells.
//   LinearAttention   Attention without competition. Keys and values are added
//                     into a small matrix that fades at a learned rate, so the
//                     past is never read again.

import { FUNCTION_MACS } from "./ops.js";

const sig = (u) => 1 / (1 + Math.exp(-u));

class Trained {
  constructor() {
    this.p = {};
    this.steps = 0;
    this.macs = 0;
  }
  mat(name, r, c, fill) {
    const n = r * c;
    this.p[name] = { r, c, v: Float64Array.from({ length: n }, fill), g: new Float64Array(n), m1: new Float64Array(n), m2: new Float64Array(n) };
  }
  size() {
    return Object.values(this.p).reduce((s, q) => s + q.v.length, 0);
  }
  mul({ r, c, v }, x) {
    const y = new Float64Array(r);
    for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) y[i] += v[i * c + j] * x[j];
    return y;
  }
  back(q, dy, x, dx) {
    for (let i = 0; i < q.r; i++) {
      const g = dy[i];
      if (g === 0) continue;
      for (let j = 0; j < q.c; j++) {
        q.g[i * q.c + j] += g * x[j];
        if (dx) dx[j] += g * q.v[i * q.c + j];
      }
    }
  }
  // As in longlife.js, with the length of the whole gradient limited to 1.
  adam(lr, scale) {
    this.steps++;
    const c1 = 1 - 0.9 ** this.steps;
    const c2 = 1 - 0.99 ** this.steps;
    let norm = 0;
    for (const k in this.p) for (const g of this.p[k].g) norm += g * g;
    const s = scale * Math.min(1, 1 / (scale * Math.sqrt(norm) + 1e-12));
    for (const k in this.p) {
      const { v, g, m1, m2 } = this.p[k];
      for (let i = 0; i < v.length; i++) {
        const u = g[i] * s;
        m1[i] += 0.1 * (u - m1[i]);
        m2[i] += 0.01 * (u * u - m2[i]);
        v[i] -= (lr * (m1[i] / c1)) / (Math.sqrt(m2[i] / c2) + 1e-8);
        g[i] = 0;
      }
    }
  }
}

export class GatedUnit extends Trained {
  constructor({ inputs, d = 8 }, rng) {
    super();
    Object.assign(this, { inputs, d });
    for (const k of ["Z", "R", "C"]) {
      this.mat(`W${k}`, d, inputs, () => rng.normal() / Math.sqrt(inputs));
      this.mat(`U${k}`, d, d, () => rng.normal() / Math.sqrt(d));
      this.mat(`b${k}`, d, 1, () => (k === "Z" ? -2 : 0)); // slow to change at first
    }
    this.mat("out", 1, d, () => 0.1 * rng.normal());
    this.reset();
  }
  reset() {
    this.tape = [];
    this.h = new Float64Array(this.d);
  }
  forward(token) {
    const { p, d, h } = this;
    const x = Float64Array.from(token);
    const gate = (k, s) => {
      const a = this.mul(p[`W${k}`], x);
      const b = this.mul(p[`U${k}`], s);
      return a.map((u, i) => u + b[i] + p[`b${k}`].v[i]);
    };
    const z = gate("Z", h).map(sig);
    const r = gate("R", h).map(sig);
    const rh = h.map((u, i) => u * r[i]);
    const c = gate("C", rh).map(Math.tanh);
    const next = h.map((u, i) => (1 - z[i]) * u + z[i] * c[i]);
    this.tape.push({ x, h, z, r, rh, c, next });
    this.h = next;
    this.macs += 3 * (d * this.inputs + d * d) + 3 * d + 3 * d * FUNCTION_MACS + d;
    return this.mul(p.out, next)[0];
  }
  backward(dOut) {
    const { p, d, tape } = this;
    let dn = new Float64Array(d);
    for (let t = tape.length - 1; t >= 0; t--) {
      const { x, h, z, r, rh, c, next } = tape[t];
      if (dOut[t]) this.back(p.out, [dOut[t]], next, dn);
      const dh = new Float64Array(d);
      const drh = new Float64Array(d);
      const gate = (k, dy, s, ds) => {
        this.back(p[`W${k}`], dy, x, null);
        this.back(p[`U${k}`], dy, s, ds);
        for (let i = 0; i < d; i++) p[`b${k}`].g[i] += dy[i];
      };
      gate("C", dn.map((g, i) => g * z[i] * (1 - c[i] * c[i])), rh, drh);
      gate("Z", dn.map((g, i) => g * (c[i] - h[i]) * z[i] * (1 - z[i])), h, dh);
      gate("R", drh.map((g, i) => g * h[i] * r[i] * (1 - r[i])), h, dh);
      for (let i = 0; i < d; i++) dh[i] += dn[i] * (1 - z[i]) + drh[i] * r[i];
      dn = dh;
    }
  }
}

export class LinearAttention extends Trained {
  constructor({ inputs, d = 8, heads = 2, hidden = 2 }, rng) {
    super();
    Object.assign(this, { inputs, d, heads, dh: d / heads, m: hidden * d });
    const m = this.m;
    this.mat("in", d, inputs, () => rng.normal() / Math.sqrt(inputs));
    // Keys and values see the last token too, as a transformer can through its
    // bias for distance.
    this.mat("prev", d, inputs, () => 0.5 * rng.normal() / Math.sqrt(inputs));
    for (const k of ["Q", "K", "V"]) this.mat(k, d, d, () => rng.normal() / Math.sqrt(d));
    this.mat("O", d, d, () => 0.2 * rng.normal() / Math.sqrt(d));
    this.mat("keep", heads, 1, () => 4); // the matrix keeps sig(4) = 98% at first
    this.mat("A", m, d, () => rng.normal() / Math.sqrt(d));
    this.mat("a", m, 1, () => 0);
    this.mat("B", d, m, () => 0.5 * rng.normal() / Math.sqrt(m));
    this.mat("out", 1, d, () => 0.1 * rng.normal());
    this.reset();
  }
  reset() {
    this.tape = [];
    this.S = new Float64Array(this.heads * this.dh * this.dh);
    this.last = new Float64Array(this.inputs);
  }
  forward(token) {
    const { p, d, heads, dh, m } = this;
    const x = Float64Array.from(token);
    const h = this.mul(p.in, x);
    const e = this.mul(p.prev, this.last);
    const g = h.map((u, i) => u + e[i]);
    const q = this.mul(p.Q, h);
    const k = this.mul(p.K, g);
    const v = this.mul(p.V, g);
    const before = this.S;
    const S = new Float64Array(before.length);
    const z = new Float64Array(d);
    for (let a = 0; a < heads; a++) {
      const keep = sig(p.keep.v[a]);
      for (let i = 0; i < dh; i++)
        for (let j = 0; j < dh; j++) {
          const n = (a * dh + i) * dh + j;
          S[n] = keep * before[n] + v[a * dh + i] * k[a * dh + j];
          z[a * dh + i] += S[n] * q[a * dh + j];
        }
    }
    const r = this.mul(p.O, z).map((u, i) => u + h[i]);
    const f = this.mul(p.A, r).map((u, i) => Math.max(0, u + p.a.v[i]));
    const y = this.mul(p.B, f).map((u, i) => u + r[i]);
    this.tape.push({ x, last: this.last, h, g, q, k, v, before, S, z, r, f, y });
    this.S = S;
    this.last = x;
    this.macs += 2 * d * this.inputs + 4 * d * d + 2 * d * m + d + 3 * heads * dh * dh;
    return this.mul(p.out, y)[0];
  }
  backward(dOut) {
    const { p, d, heads, dh, m, tape } = this;
    let dS = new Float64Array(this.S.length);
    for (let t = tape.length - 1; t >= 0; t--) {
      const s = tape[t];
      const dy = new Float64Array(d);
      const dz = new Float64Array(d);
      const dhid = new Float64Array(d);
      const dq = new Float64Array(d);
      const dk = new Float64Array(d);
      const dv = new Float64Array(d);
      if (dOut[t]) {
        this.back(p.out, [dOut[t]], s.y, dy);
        const df = new Float64Array(m);
        const dr = Float64Array.from(dy);
        this.back(p.B, dy, s.f, df);
        for (let i = 0; i < m; i++) {
          if (s.f[i] <= 0) df[i] = 0;
          p.a.g[i] += df[i];
        }
        this.back(p.A, df, s.r, dr);
        this.back(p.O, dr, s.z, dz);
        for (let i = 0; i < d; i++) dhid[i] += dr[i];
      }
      const dBefore = new Float64Array(dS.length);
      for (let a = 0; a < heads; a++) {
        const keep = sig(p.keep.v[a]);
        for (let i = 0; i < dh; i++)
          for (let j = 0; j < dh; j++) {
            const n = (a * dh + i) * dh + j;
            const u = a * dh + i;
            const w = a * dh + j;
            dq[w] += dz[u] * s.S[n];
            const g = dS[n] + dz[u] * s.q[w];
            dv[u] += g * s.k[w];
            dk[w] += g * s.v[u];
            dBefore[n] = keep * g;
            p.keep.g[a] += g * s.before[n] * keep * (1 - keep);
          }
      }
      const dg = new Float64Array(d);
      this.back(p.Q, dq, s.h, dhid);
      this.back(p.K, dk, s.g, dg);
      this.back(p.V, dv, s.g, dg);
      for (let i = 0; i < d; i++) dhid[i] += dg[i];
      this.back(p.in, dhid, s.x, null);
      this.back(p.prev, dg, s.last, null);
      dS = dBefore;
    }
  }
}

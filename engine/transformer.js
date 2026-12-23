// A small transformer for the choice task, written out with its gradients, so
// that every operation can be recorded. The tasks in token form are in choice-tokens.js.
//
// Blocks are pre-norm in the usual order (causal attention, then a two-layer
// perceptron with ReLU), without layer normalization: at one or two layers it
// trains well without it, and it costs fewer operations.

import { FUNCTION_MACS } from "./ops.js";

export class Transformer {
  constructor({ d = 16, heads = 2, layers = 1, T = 32, inputs = 4, outputs = 1, hidden = 4 }, rng) {
    Object.assign(this, { d, heads, layers, T, inputs, outputs, dh: d / heads, m: hidden * d });
    this.p = {};
    const mat = (name, r, c, s) => (this.p[name] = { r, c, v: Float64Array.from({ length: r * c }, () => s * rng.normal()) });
    mat("in", d, inputs, 1 / Math.sqrt(inputs));
    mat("pos", T, d, 0.1);
    for (let l = 0; l < layers; l++) {
      for (const k of ["Q", "K", "V", "O"]) mat(k + l, d, d, (k === "O" ? 0.5 : 1) / Math.sqrt(d));
      mat("A" + l, this.m, d, 1 / Math.sqrt(d));
      mat("a" + l, this.m, 1, 0);
      mat("B" + l, d, this.m, 0.5 / Math.sqrt(this.m));
    }
    mat("out", outputs, d, 0.1);
    for (const k in this.p) {
      const n = this.p[k].v.length;
      Object.assign(this.p[k], { g: new Float64Array(n), m1: new Float64Array(n), m2: new Float64Array(n) });
    }
    this.steps = 0;
    this.macs = 0; // multiply-accumulates of all forward passes
    this.reset();
  }
  size() {
    return Object.values(this.p).reduce((s, q) => s + q.v.length, 0);
  }
  reset() {
    this.tape = [];
  }
  mul(q, x, xo = 0) {
    const y = new Float64Array(q.r);
    for (let i = 0; i < q.r; i++) {
      let s = 0;
      for (let j = 0; j < q.c; j++) s += q.v[i * q.c + j] * x[xo + j];
      y[i] = s;
    }
    this.macs += q.r * q.c;
    return y;
  }
  // Reads one token and returns the output, keeping what later tokens need.
  forward(token) {
    const { d, heads, dh, p } = this;
    const t = this.tape.length;
    const x = this.mul(p.in, token);
    for (let i = 0; i < d; i++) x[i] += p.pos.v[t * d + i];
    const rec = { token, x: [x], layers: [] };
    this.tape.push(rec);
    let h = x;
    for (let l = 0; l < this.layers; l++) {
      const q = this.mul(p["Q" + l], h);
      const k = this.mul(p["K" + l], h);
      const v = this.mul(p["V" + l], h);
      const L = { h, q, k, v };
      rec.layers.push(L);
      const z = new Float64Array(d);
      L.att = [];
      for (let a = 0; a < heads; a++) {
        const w = new Float64Array(t + 1);
        let max = -Infinity;
        for (let s = 0; s <= t; s++) {
          const ks = this.tape[s].layers[l].k;
          let u = 0;
          for (let i = a * dh; i < (a + 1) * dh; i++) u += q[i] * ks[i];
          w[s] = u / Math.sqrt(dh);
          if (w[s] > max) max = w[s];
        }
        let sum = 0;
        for (let s = 0; s <= t; s++) sum += w[s] = Math.exp(w[s] - max);
        for (let s = 0; s <= t; s++) {
          w[s] /= sum;
          const vs = this.tape[s].layers[l].v;
          for (let i = a * dh; i < (a + 1) * dh; i++) z[i] += w[s] * vs[i];
        }
        L.att.push(w);
        this.macs += 2 * (t + 1) * dh + FUNCTION_MACS * (t + 1);
      }
      L.z = z;
      const o = this.mul(p["O" + l], z);
      const r = o.map((u, i) => u + h[i]);
      const f = this.mul(p["A" + l], r);
      for (let i = 0; i < f.length; i++) f[i] = Math.max(0, f[i] + p["a" + l].v[i]);
      const b = this.mul(p["B" + l], f);
      Object.assign(L, { r, f });
      h = b.map((u, i) => u + r[i]);
      rec.x.push(h);
    }
    rec.h = h;
    return this.mul(p.out, h);
  }
  // Adds gradients for the current sequence, given dLoss/dOutput per token.
  backward(dOut) {
    const { d, heads, dh, p, tape } = this;
    const T = tape.length;
    const back = (q, dy, x) => {
      const dx = new Float64Array(q.c);
      for (let i = 0; i < q.r; i++) {
        if (dy[i] === 0) continue;
        for (let j = 0; j < q.c; j++) {
          q.g[i * q.c + j] += dy[i] * x[j];
          dx[j] += dy[i] * q.v[i * q.c + j];
        }
      }
      return dx;
    };
    let dh_ = tape.map((r, t) => back(p.out, dOut[t], r.h));
    for (let l = this.layers - 1; l >= 0; l--) {
      const dq = tape.map(() => new Float64Array(d));
      const dk = tape.map(() => new Float64Array(d));
      const dv = tape.map(() => new Float64Array(d));
      const dPrev = [];
      for (let t = 0; t < T; t++) {
        const L = tape[t].layers[l];
        const df = back(p["B" + l], dh_[t], L.f);
        for (let i = 0; i < df.length; i++) {
          if (L.f[i] <= 0) df[i] = 0;
          p["a" + l].g[i] += df[i];
        }
        const dr = back(p["A" + l], df, L.r);
        for (let i = 0; i < d; i++) dr[i] += dh_[t][i];
        const dz = back(p["O" + l], dr, L.z);
        dPrev.push(dr);
        for (let a = 0; a < heads; a++) {
          const w = L.att[a];
          const du = new Float64Array(t + 1);
          let mean = 0;
          for (let s = 0; s <= t; s++) {
            const vs = tape[s].layers[l].v;
            for (let i = a * dh; i < (a + 1) * dh; i++) {
              du[s] += dz[i] * vs[i];
              dv[s][i] += w[s] * dz[i];
            }
            mean += w[s] * du[s];
          }
          for (let s = 0; s <= t; s++) {
            const g = (w[s] * (du[s] - mean)) / Math.sqrt(dh);
            const ks = tape[s].layers[l].k;
            for (let i = a * dh; i < (a + 1) * dh; i++) {
              dq[t][i] += g * ks[i];
              dk[s][i] += g * L.q[i];
            }
          }
        }
      }
      for (let t = 0; t < T; t++) {
        const { h } = tape[t].layers[l];
        for (const [name, g] of [["Q", dq], ["K", dk], ["V", dv]]) {
          const dx = back(p[name + l], g[t], h);
          for (let i = 0; i < d; i++) dPrev[t][i] += dx[i];
        }
      }
      dh_ = dPrev;
    }
    for (let t = 0; t < T; t++) {
      back(p.in, dh_[t], tape[t].token);
      for (let i = 0; i < d; i++) p.pos.g[t * d + i] += dh_[t][i];
    }
  }
  adam(lr, scale) {
    this.steps++;
    const c1 = 1 - 0.9 ** this.steps;
    const c2 = 1 - 0.99 ** this.steps;
    for (const k in this.p) {
      const { v, g, m1, m2 } = this.p[k];
      for (let i = 0; i < v.length; i++) {
        const u = g[i] * scale;
        m1[i] += 0.1 * (u - m1[i]);
        m2[i] += 0.01 * (u * u - m2[i]);
        v[i] -= (lr * (m1[i] / c1)) / (Math.sqrt(m2[i] / c2) + 1e-8);
        g[i] = 0;
      }
    }
  }
}

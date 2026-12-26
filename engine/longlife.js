// Long lives. A creature tastes its choices only early in life, and has to act
// on what it learned for the rest of it. Life can be made as long as needed.
//
// Each pair of cues has its own meaning, drawn at birth. During the lessons
// every choice is tasted. During the recall that follows nothing is, so what was
// learned has to last, and it gets older with every trial.
import { NS } from "./genome.js";
import { PAIRS, brainBody } from "./meanings.js";
import { FUNCTION_MACS } from "./ops.js";
import { Receptors } from "./senses.js";

export const LESSONS = 8; // tasted trials for each pair
export const TRIAL = 2; // seconds: cue 1 s, taste 0.5 s, gap 0.5 s
const LATE = 32; // the score at the end of life is taken over this many trials

export function longLife(ph, stores, rng, opts = {}) {
  const o = { dt: 0.25, pairs: 1, recall: 32, scramble: false, costWeight: 0.02, good: null, ...opts };
  const body = brainBody(ph, stores);
  const rec = new Receptors(ph);
  const s = new Float64Array(2 * NS);
  const good = o.good ?? PAIRS.map(() => rng.int(2));
  const lessons = LESSONS * o.pairs;
  const trials = lessons + o.recall;
  const steps = (t) => Math.round(t / o.dt);
  let spent = 0;
  let recall = 0;
  let lesson = 0;
  let late = 0;
  const run = (n, taste) => {
    let turn = 0;
    for (; n > 0; n--) {
      spent += rec.sense(s, body.input, o.dt, rng);
      const r = body.step(o.dt, taste);
      spent += r.spent;
      turn += r.turn;
    }
    return turn;
  };
  for (let k = 0; k < trials; k++) {
    const p = rng.int(o.pairs);
    const left = rng.int(2); // which cue of the pair is on the left
    s.fill(0);
    s[2 * PAIRS[p][left]] = 1;
    s[2 * PAIRS[p][1 - left] + 1] = 1;
    const turn = run(steps(1), 0) + 0.02 * rng.normal();
    const hit = Math.abs(turn) < 0.05 ? 0 : (turn > 0 ? 1 - left : left) === good[p] ? 1 : -1;
    if (k < lessons) lesson += hit / lessons;
    else recall += hit / o.recall;
    if (k >= trials - Math.min(LATE, o.recall)) late += hit / Math.min(LATE, o.recall);
    run(steps(0.5), k >= lessons ? 0 : o.scramble && hit ? (rng.uniform() < 0.5 ? 1 : -1) : hit);
    s.fill(0);
    run(steps(0.5), 0);
  }
  return { lesson, recall, late, trials, fitness: 0.25 * lesson + 0.75 * recall - (o.costWeight * spent * 32) / trials };
}

// ---------------------------------------------------------------------------
// The same life in tokens, for transformers.
//
//   stream  Four tokens per trial, one for each half second: what the twelve
//           receptors carry, taste, and the last action.
//   trials  One token per trial, with all the work of parsing done: which pair is
//           shown and on which side, and what the last trial taught about its pair.
export const LONG_FORMS = { stream: { inputs: 2 * NS + 3, perTrial: 4 }, trials: { inputs: 7, perTrial: 1 } };

export function longTokens(net, rng, opts = {}) {
  const o = { form: "stream", pairs: 1, recall: 32, explore: 0, noise: 0.04, learn: false, ...opts };
  net.reset();
  const good = PAIRS.map(() => rng.int(2));
  const lessons = LESSONS * o.pairs;
  const trials = lessons + o.recall;
  const { inputs } = LONG_FORMS[o.form];
  const d = [];
  let lesson = 0;
  let recall = 0;
  let late = 0;
  let last = null;
  const token = new Float64Array(inputs);
  const senses = (p, left, taste, act) => {
    for (let i = 0; i < 2 * NS; i++) token[i] = o.noise * rng.normal();
    if (p >= 0) {
      token[2 * PAIRS[p][left]] += 1;
      token[2 * PAIRS[p][1 - left] + 1] += 1;
    }
    token[2 * NS] = taste;
    token[2 * NS + 1] = act;
    token[2 * NS + 2] = 1;
    return token;
  };
  for (let k = 0; k < trials; k++) {
    const p = rng.int(o.pairs);
    const left = rng.int(2);
    let out;
    if (o.form === "stream") {
      net.forward(senses(p, left, 0, 0));
      if (o.learn) d.push(0);
      out = net.forward(senses(p, left, 0, 0));
    } else {
      token.fill(0);
      token[p] = left ? 1 : -1;
      if (last) token[3 + last[0]] = last[1];
      token[6] = 1;
      out = net.forward(token);
    }
    // The output is the side to turn to: positive for right.
    const side = o.explore && rng.uniform() < o.explore ? rng.int(2) : out > 0 ? 1 : 0;
    const chosen = side ? 1 - left : left;
    const hit = chosen === good[p] ? 1 : -1;
    if (k < lessons) lesson += hit / lessons;
    else recall += hit / o.recall;
    if (k >= trials - Math.min(LATE, o.recall)) late += hit / Math.min(LATE, o.recall);
    if (o.learn) d.push(1 / (1 + Math.exp(-out)) - (good[p] === left ? 0 : 1));
    // Which cue of this pair is food, as far as the taste tells.
    last = [p, k < lessons ? (chosen === 1 ? hit : -hit) : 0];
    if (o.form === "stream") {
      net.forward(senses(p, left, k < lessons ? hit : 0, side ? 1 : -1));
      net.forward(senses(-1, 0, 0, 0));
      if (o.learn) d.push(0, 0);
    }
  }
  return { lesson, recall, late, trials, d };
}

// ---------------------------------------------------------------------------
// A one-block transformer for sequences of any length. Position enters only as a
// learned bias for each distance up to NEAR, so the network can be trained on
// short lives and tested on long ones. With a window it looks back only so far,
// and its cost per token stops growing.
const NEAR = 12;

export class LongTransformer {
  constructor({ inputs, d = 8, heads = 2, hidden = 2, window = Infinity }, rng) {
    Object.assign(this, { inputs, d, heads, dh: d / heads, m: hidden * d, window });
    this.p = {};
    const mat = (name, r, c, s) => {
      const v = Float64Array.from({ length: r * c }, () => (s ? s * rng.normal() : 0));
      this.p[name] = { r, c, v, g: new Float64Array(r * c), m1: new Float64Array(r * c), m2: new Float64Array(r * c) };
    };
    mat("in", d, inputs, 1 / Math.sqrt(inputs));
    for (const k of ["Q", "K", "V"]) mat(k, d, d, 1 / Math.sqrt(d));
    mat("O", d, d, 0.5 / Math.sqrt(d));
    mat("bias", heads, NEAR + 1, 0); // the last place serves every larger distance
    mat("A", this.m, d, 1 / Math.sqrt(d));
    mat("a", this.m, 1, 0);
    mat("B", d, this.m, 0.5 / Math.sqrt(this.m));
    mat("out", 1, d, 0.1);
    this.steps = 0;
    this.macs = 0;
    this.cap = 0;
    this.reset();
  }
  size() {
    return Object.values(this.p).reduce((s, q) => s + q.v.length, 0);
  }
  reset() {
    this.t = 0;
  }
  room() {
    if (this.t < this.cap) return;
    this.cap = Math.max(256, 2 * this.cap);
    const widths = { token: this.inputs, h: this.d, q: this.d, k: this.d, v: this.d, z: this.d, r: this.d, f: this.m, e: this.d };
    const old = this.tape;
    this.tape = {};
    for (const n in widths) {
      this.tape[n] = new Float64Array(widths[n] * this.cap);
      if (old) this.tape[n].set(old[n]);
    }
  }
  // y[yo..] = M x[xo..]
  mul({ r, c, v }, x, xo, y, yo) {
    for (let i = 0; i < r; i++) {
      let s = 0;
      for (let j = 0; j < c; j++) s += v[i * c + j] * x[xo + j];
      y[yo + i] = s;
    }
  }
  weights(a, t, from, w) {
    const { d, dh, tape, p } = this;
    const scale = 1 / Math.sqrt(dh);
    let max = -Infinity;
    for (let s = from; s <= t; s++) {
      let u = 0;
      for (let i = a * dh; i < (a + 1) * dh; i++) u += tape.q[t * d + i] * tape.k[s * d + i];
      u = u * scale + p.bias.v[a * (NEAR + 1) + Math.min(NEAR, t - s)];
      w[s - from] = u;
      if (u > max) max = u;
    }
    let sum = 0;
    for (let i = 0; i <= t - from; i++) sum += w[i] = Math.exp(w[i] - max);
    for (let i = 0; i <= t - from; i++) w[i] /= sum;
  }
  forward(token) {
    this.room();
    const { d, heads, dh, m, p, tape, t } = this;
    const from = Math.max(0, t - this.window + 1);
    tape.token.set(token, t * this.inputs);
    this.mul(p.in, token, 0, tape.h, t * d);
    this.mul(p.Q, tape.h, t * d, tape.q, t * d);
    this.mul(p.K, tape.h, t * d, tape.k, t * d);
    this.mul(p.V, tape.h, t * d, tape.v, t * d);
    if (!this.w || this.w.length < this.cap) this.w = new Float64Array(this.cap);
    tape.z.fill(0, t * d, (t + 1) * d);
    for (let a = 0; a < heads; a++) {
      this.weights(a, t, from, this.w);
      for (let s = from; s <= t; s++) for (let i = a * dh; i < (a + 1) * dh; i++) tape.z[t * d + i] += this.w[s - from] * tape.v[s * d + i];
    }
    this.mul(p.O, tape.z, t * d, tape.r, t * d);
    for (let i = 0; i < d; i++) tape.r[t * d + i] += tape.h[t * d + i];
    this.mul(p.A, tape.r, t * d, tape.f, t * m);
    for (let i = 0; i < m; i++) tape.f[t * m + i] = Math.max(0, tape.f[t * m + i] + p.a.v[i]);
    this.mul(p.B, tape.f, t * m, tape.e, t * d);
    let out = 0;
    for (let i = 0; i < d; i++) out += p.out.v[i] * (tape.e[t * d + i] += tape.r[t * d + i]);
    // Keys and values of earlier tokens are kept, as any efficient version does.
    this.macs += d * this.inputs + 4 * d * d + 2 * d * m + d + (t - from + 1) * (2 * d + heads * FUNCTION_MACS);
    this.t++;
    return out;
  }
  backward(dOut) {
    const { d, heads, dh, m, p, tape, t: T } = this;
    const dq = new Float64Array(T * d);
    const dk = new Float64Array(T * d);
    const dv = new Float64Array(T * d);
    const dhid = new Float64Array(T * d);
    const back = (q, dy, dyo, x, xo, dx, dxo) => {
      for (let i = 0; i < q.r; i++) {
        const g = dy[dyo + i];
        if (g === 0) continue;
        for (let j = 0; j < q.c; j++) {
          q.g[i * q.c + j] += g * x[xo + j];
          if (dx) dx[dxo + j] += g * q.v[i * q.c + j];
        }
      }
    };
    const de = new Float64Array(d);
    const df = new Float64Array(m);
    const dr = new Float64Array(d);
    const dz = new Float64Array(d);
    const w = this.w;
    const du = new Float64Array(T);
    for (let t = 0; t < T; t++) {
      if (dOut[t] === 0) continue;
      const from = Math.max(0, t - this.window + 1);
      for (let i = 0; i < d; i++) {
        de[i] = dOut[t] * p.out.v[i];
        p.out.g[i] += dOut[t] * tape.e[t * d + i];
      }
      df.fill(0);
      dr.set(de);
      dz.fill(0);
      back(p.B, de, 0, tape.f, t * m, df, 0);
      for (let i = 0; i < m; i++) {
        if (tape.f[t * m + i] <= 0) df[i] = 0;
        p.a.g[i] += df[i];
      }
      back(p.A, df, 0, tape.r, t * d, dr, 0);
      back(p.O, dr, 0, tape.z, t * d, dz, 0);
      for (let i = 0; i < d; i++) dhid[t * d + i] += dr[i];
      for (let a = 0; a < heads; a++) {
        this.weights(a, t, from, w);
        let mean = 0;
        for (let s = from; s <= t; s++) {
          let u = 0;
          for (let i = a * dh; i < (a + 1) * dh; i++) {
            u += dz[i] * tape.v[s * d + i];
            dv[s * d + i] += w[s - from] * dz[i];
          }
          du[s] = u;
          mean += w[s - from] * u;
        }
        for (let s = from; s <= t; s++) {
          const g = w[s - from] * (du[s] - mean);
          p.bias.g[a * (NEAR + 1) + Math.min(NEAR, t - s)] += g;
          const h = g / Math.sqrt(dh);
          for (let i = a * dh; i < (a + 1) * dh; i++) {
            dq[t * d + i] += h * tape.k[s * d + i];
            dk[s * d + i] += h * tape.q[t * d + i];
          }
        }
      }
    }
    for (let t = 0; t < T; t++) {
      back(p.Q, dq, t * d, tape.h, t * d, dhid, t * d);
      back(p.K, dk, t * d, tape.h, t * d, dhid, t * d);
      back(p.V, dv, t * d, tape.h, t * d, dhid, t * d);
      back(p.in, dhid, t * d, tape.token, t * this.inputs, null, 0);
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

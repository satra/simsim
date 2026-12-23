// The nervous system as a dynamical system.
//
//   tau_i dx_i/dt = -x_i + sum_j W_ij y_j + sum_j g_ij (x_j - x_i)
//                   + b_i + I_i - beta_i a_i
//   y_i           = tanh(x_i) / (1 + omega z_i)
//   da_i/dt       = (y_i - a_i) / tau_a                    (fast adaptation)
//   dz_i/dt       = alpha |y_i| - z_i (1 - |y_i|) / tau_z  (waste, cleared at rest)
//   dW_ij/dt      = c(age) eta_ij m (A q_j y_i + B q_j + C y_i) - d (W_ij - W_ij(0))
//   dq_j/dt       = (y_j - q_j) / tau_q                    (presynaptic trace)
//
// m is the output of the modulatory cell. c(age) falls from 1 to a floor over
// the critical period. Energy use has a resting part, a firing part, and a part
// for transmission at each synapse.

export const DEFAULT_BRAIN = {
  plastic: true,
  tauA: 0.6,
  tauQ: 0.6,
  waste: true,
  wasteAlpha: 0.15,
  tauZ: 6,
  omega: 0.5,
  costRest: 0.0002, // per cell per second
  costFire: 0.002, // per unit |y| per second
  costSyn: 0.0002, // per unit |W y| per second
  costGrow: 0.0001, // per synapse per second (upkeep)
  wMax: 6,
};

export class Brain {
  constructor(ph, opts = {}) {
    this.ph = ph;
    this.o = { ...DEFAULT_BRAIN, ...opts };
    const n = ph.n;
    this.n = n;
    this.x = new Float64Array(n);
    this.y = new Float64Array(n);
    this.a = new Float64Array(n);
    this.z = new Float64Array(n);
    this.q = new Float64Array(n);
    this.input = new Float64Array(n);
    this.du = new Float64Array(n);
    this.w = Float64Array.from(ph.w);
    this.age = 0;
    this.spent = 0;
    this.nAlive = ph.alive.reduce((s, v) => s + v, 0);
    this.mod = ph.plan.idx.modulator;
    this.anyPlastic = this.o.plastic && ph.eta.some((v) => v > 0);
    this.changed = false;
  }

  step(dt) {
    const { ph, o, x, y, a, z, q, input, w, du } = this;
    const { ptr, src, tau, bias, adapt, alive, gptr, gsrc, gw } = ph;
    const n = this.n;
    let fire = 0;
    let syn = 0;
    for (let i = 0; i < n; i++) {
      if (!alive[i]) continue;
      let u = bias[i] + input[i] - adapt[i] * a[i];
      for (let k = ptr[i], e = ptr[i + 1]; k < e; k++) {
        const c = w[k] * y[src[k]];
        u += c;
        syn += c < 0 ? -c : c;
      }
      // Gap junctions add conductance, which shortens the effective time
      // constant. Moving toward the weighted mean cannot overshoot, so the step
      // is stable for any coupling and any dt.
      let g = 1;
      for (let k = gptr[i], e = gptr[i + 1]; k < e; k++) {
        u += gw[k] * x[gsrc[k]];
        g += gw[k];
      }
      du[i] = (u / g - x[i]) * Math.min(1, (dt * g) / tau[i]);
    }
    const da = Math.min(1, dt / o.tauA);
    const dq = Math.min(1, dt / o.tauQ);
    for (let i = 0; i < n; i++) {
      if (!alive[i]) continue;
      x[i] += du[i];
      const v = Math.tanh(x[i]) / (o.waste ? 1 + o.omega * z[i] : 1);
      y[i] = v;
      const m = v < 0 ? -v : v;
      fire += m;
      a[i] += (v - a[i]) * da;
      q[i] += (v - q[i]) * dq;
      if (o.waste) z[i] += dt * (o.wasteAlpha * m - (z[i] * (1 - m)) / o.tauZ);
    }
    this.age += dt;
    const cost =
      dt * (o.costRest * this.nAlive + o.costFire * fire + o.costSyn * syn + o.costGrow * src.length);
    this.spent += cost;
    if (this.anyPlastic) this.learn(dt);
    return cost;
  }

  learn(dt) {
    const { ph, o, y, q, w } = this;
    const { ptr, src, eta, rule } = ph;
    const m = y[this.mod];
    const gate = m > 0.1 ? m - 0.1 : m < -0.1 ? m + 0.1 : 0; // release threshold
    if (gate === 0 && !this.changed) return;
    this.changed = true;
    const c = (rule.floor + (1 - rule.floor) * Math.exp(-this.age / rule.tauCrit)) * rule.rate * gate * dt;
    const d = Math.min(1, rule.decay * dt);
    const w0 = ph.w;
    const lim = o.wMax;
    for (let i = ph.plan.idx.inter; i < this.n; i++) {
      const post = rule.post * y[i];
      const cy = rule.corr * y[i] + rule.pre;
      for (let k = ptr[i], e = ptr[i + 1]; k < e; k++) {
        if (eta[k] === 0) continue;
        let v = w[k] + c * eta[k] * (cy * q[src[k]] + post) - d * (w[k] - w0[k]);
        if (v > lim) v = lim;
        else if (v < -lim) v = -lim;
        w[k] = v;
      }
    }
  }

  resetWeights() {
    this.w.set(this.ph.w);
  }

  matrix(which = this.w) {
    const n = this.n;
    const W = new Float64Array(n * n);
    for (let i = 0; i < n; i++) {
      for (let k = this.ph.ptr[i]; k < this.ph.ptr[i + 1]; k++) W[i * n + this.ph.src[k]] = which[k];
    }
    return W;
  }
}

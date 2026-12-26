// A sheet of light receptors read by a sheet of cells. Every cell follows the
// same growth rule: one gene for the connection to each place around it. No
// gene knows about its neighbors, so smooth, round, or opposed patterns are
// not built in. What a cell sheet passes on is worked out exactly, frequency
// by frequency, for scenes with a given spectrum and for the best later reader.

export const SIDE = 16; // receptors along one side of the sheet, which wraps
export const REACH = 3; // a cell can connect up to three receptors away
const SPAN = 2 * REACH + 1;
export const WIRES = SPAN * SPAN;
export const EYE_SIZE = WIRES;
const N = SIDE * SIDE;

const at = (i) => [(i % SPAN) - REACH, Math.floor(i / SPAN) - REACH];
const DIST = Array.from({ length: WIRES }, (_, i) => Math.hypot(...at(i)));
const wrap = (k) => (k > SIDE / 2 ? k - SIDE : k);
const COS = new Float64Array(N * WIRES);
const SIN = new Float64Array(N * WIRES);
const FREQ = new Float64Array(N);
for (let f = 0; f < N; f++) {
  const u = f % SIDE, v = Math.floor(f / SIDE);
  FREQ[f] = Math.hypot(wrap(u), wrap(v));
  for (let i = 0; i < WIRES; i++) {
    const [x, y] = at(i);
    const a = (2 * Math.PI * (u * x + v * y)) / SIDE;
    COS[f * WIRES + i] = Math.cos(a);
    SIN[f * WIRES + i] = Math.sin(a);
  }
}

// Power of the scenes at each frequency, with a mean of one per receptor.
// Slope 2 gives scenes in which neighbors look alike, as in natural images.
// Slope 0 gives scenes in which every receptor is independent.
export function spectrum(slope = 2) {
  const s = Array.from(FREQ, (f) => (f * f + 1) ** (-slope / 2));
  const m = s.reduce((a, b) => a + b, 0) / N;
  return Float64Array.from(s, (v) => v / m);
}

// What the animal needs to know: the scene itself, or only the light over a
// broad area.
export function need(kind = "scene") {
  return Float64Array.from(FREQ, (f) => (kind === "scene" ? 1 : Math.exp(-f * f)));
}

export const wiring = (g) => Float64Array.from(g);

export function randomEye(rng, sd = 0.3) {
  return Float64Array.from({ length: EYE_SIZE }, () => rng.normal(0, sd));
}

export const EYE = { slope: 2, need: "scene", stride: 1, dim: 0.01, noise: 0.1, activity: 0, wire: 0 };
const cache = new Map();
const table = (key, make) => cache.get(key) ?? cache.set(key, make()).get(key);

// stride: 1 gives a cell to every receptor, and 2 one cell to every four.
// dim: noise of a receptor. noise: noise of a cell. Both are variances.
export function look(w, options = {}) {
  const o = { ...EYE, ...options };
  const S = table(`s${o.slope}`, () => spectrum(o.slope));
  const T = table(`n${o.need}`, () => need(o.need));
  const cells = SIDE / o.stride;
  const signal = new Float64Array(cells * cells), power = new Float64Array(cells * cells);
  let total = 0;
  for (let f = 0; f < N; f++) {
    let re = 0, im = 0;
    for (let i = 0; i < WIRES; i++) { re += w[i] * COS[f * WIRES + i]; im += w[i] * SIN[f * WIRES + i]; }
    const k = re * re + im * im;
    // Frequencies that a coarser sheet of cells cannot tell apart add up.
    const c = (f % SIDE) % cells + (Math.floor(f / SIDE) % cells) * cells;
    signal[c] += k * (T[f] * S[f]) ** 2;
    power[c] += k * (S[f] + o.dim);
    total += T[f] * T[f] * S[f];
  }
  const share = 1 / (o.stride * o.stride);
  let seen = 0, active = 0;
  for (let c = 0; c < signal.length; c++) {
    seen += (signal[c] * share) / (power[c] * share + o.noise);
    active += (power[c] * share) / signal.length;
  }
  seen /= total;
  let wire = 0;
  for (let i = 0; i < WIRES; i++) wire += Math.abs(w[i]) * DIST[i];
  // Costs are per receptor, so few cells also cost less.
  const spent = share * (o.activity * active + o.wire * wire);
  return { seen, active, wire, spent, fitness: seen - spent };
}

// How the wiring falls into rings around its strongest connection. The strongest
// connection is taken as positive. Round: share of the pattern that depends
// only on distance. Surround: total of the opposite sign within three
// receptors, against the total of the same sign.
export function rings(w) {
  let c = 0;
  for (let i = 1; i < WIRES; i++) if (Math.abs(w[i]) > Math.abs(w[c])) c = i;
  const sign = Math.sign(w[c]) || 1;
  const [cx, cy] = at(c);
  const sum = new Map();
  for (let i = 0; i < WIRES; i++) {
    const [x, y] = at(i);
    const r = Math.round(Math.hypot(x - cx, y - cy));
    const e = sum.get(r) ?? sum.set(r, { n: 0, s: 0 }).get(r);
    e.n++; e.s += sign * w[i];
  }
  let same = 0, other = 0, fit = 0, all = 0;
  const profile = [];
  for (let r = 0; r <= 3; r++) {
    const e = sum.get(r);
    const m = e.s / e.n;
    profile.push(m);
    if (m >= 0) same += e.s; else other -= e.s;
  }
  for (let i = 0; i < WIRES; i++) {
    const [x, y] = at(i);
    const m = sum.get(Math.round(Math.hypot(x - cx, y - cy)));
    fit += (m.s / m.n) ** 2;
    all += w[i] * w[i];
  }
  const round = all ? fit / all : 0;
  const surround = same ? other / same : 0;
  return { round, surround, profile, center: [cx, cy], motif: round >= 0.6 && surround >= 0.25 ? 1 : 0 };
}

// A scene is a sum of waves with random strengths that follow the spectrum.
// A reader behind the eye learns, one scene at a time and with a local rule,
// to report the strength of a small item at one place. Returns the correlation
// of its reports with the truth on new scenes.
const WAVES = Array.from({ length: N }, (_, f) => {
  const u = f % SIDE, v = Math.floor(f / SIDE);
  return Float64Array.from({ length: N }, (_, i) => {
    const a = (2 * Math.PI * (u * (i % SIDE) + v * Math.floor(i / SIDE))) / SIDE;
    return (Math.cos(a) + Math.sin(a)) / SIDE;
  });
});

export function learnItem(w, rng, { slope = 2, dim = 0.01, noise = 0.1, item = 1, trials = 200, tests = 200, rate = 0.1 } = {}) {
  const S = table(`s${slope}`, () => spectrum(slope));
  const home = (SIDE / 2) * SIDE + SIDE / 2;
  const { center } = rings(w);
  const seen = [];
  for (let i = 0; i < WIRES; i++) {
    const [x, y] = at(i);
    seen.push([SIDE / 2 + x - center[0], SIDE / 2 + y - center[1]]);
  }
  // The cells whose strongest connection lies near the place of the item.
  const see = () => {
    const scene = new Float64Array(N);
    for (let f = 0; f < N; f++) {
      const a = Math.sqrt(S[f]) * rng.normal(), W = WAVES[f];
      for (let i = 0; i < N; i++) scene[i] += a * W[i];
    }
    const target = item * rng.normal();
    scene[home] += target;
    for (let i = 0; i < N; i++) scene[i] += Math.sqrt(dim) * rng.normal();
    const y = new Float64Array(WIRES);
    for (let c = 0; c < WIRES; c++) {
      for (let i = 0; i < WIRES; i++) {
        const [dx, dy] = at(i);
        const x = (seen[c][0] + dx + 2 * SIDE) % SIDE, z = (seen[c][1] + dy + 2 * SIDE) % SIDE;
        y[c] += w[i] * scene[z * SIDE + x];
      }
      y[c] += Math.sqrt(noise) * rng.normal();
    }
    return { y, target };
  };
  const v = new Float64Array(WIRES);
  let sxy = 0, sxx = 0, syy = 0;
  for (let t = 0; t < trials + tests; t++) {
    const { y, target } = see();
    let p = 0, e = 1e-9;
    for (let c = 0; c < WIRES; c++) { p += v[c] * y[c]; e += y[c] * y[c]; }
    if (t < trials) for (let c = 0; c < WIRES; c++) v[c] += (rate * (target - p) * y[c]) / e;
    else { sxy += p * target; sxx += p * p; syy += target * target; }
  }
  return sxx ? sxy / Math.sqrt(sxx * syy) : 0;
}

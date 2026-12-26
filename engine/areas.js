// Small networks made of areas, for asking which abilities of neurons are needed
// before attention can evolve.
//
// Two areas receive the world: one a cue, the other what came with it. Two more
// areas are free, and one gives the answer. Genes do not list connections. They
// set rules for each pair of areas:
//
//   point     each cell to the cell at the same place
//   broad     each cell to all cells alike
//   chance    a fixed random pattern, scaled
//   fast      a connection that changes within seconds, by the product of the
//             activity on both of its sides, and fades
//
// A signal that says "something new" or "a question" can add to an area, or,
// where gating is allowed, multiply its activity and its changes. Cells in an
// area can, where competition is allowed, share a fixed amount of activity. The
// first free area can have as many cells as the others, or, where room is
// allowed, four times as many. Each ability can be left out. Everything used has
// a price.

export const CELLS = 12;
const AREAS = ["cue", "content", "one", "two", "answer"];
const FREE = [2, 3, 4]; // areas that receive projections
const RULES = 4;
const PER = RULES * AREAS.length + 8;
export const AREAS_SIZE = FREE.length * PER;
const M = CELLS;
const TICKS = 3; // steps for each event

export const ABILITIES = { fast: false, gating: false, competition: false, room: false };
const sizes = (allow) => AREAS.map((_, i) => (i === 2 && allow.room ? 4 * M : M));

export const randomAreas = (rng, sd = 0.3) => Float64Array.from({ length: AREAS_SIZE }, () => sd * rng.normal());

// A rule below a small size is not built, so a genome can leave things out.
const built = (v, at = 0.15) => (Math.abs(v) < at ? 0 : v - Math.sign(v) * at);

export function developAreas(g, allow = ABILITIES) {
  const size = sizes(allow);
  const areas = FREE.map((q, k) => {
    const o = k * PER;
    const from = AREAS.map((_, p) => ({
      point: 2 * built(g[o + RULES * p]), broad: (2 * built(g[o + RULES * p + 1])) / size[p], chance: (2 * built(g[o + RULES * p + 2])) / Math.sqrt(size[p]),
      fast: allow.fast ? built(g[o + RULES * p + 3]) : 0,
    }));
    const e = o + RULES * AREAS.length;
    return {
      from, bias: g[e], fresh: 2 * g[e + 1], asked: 2 * g[e + 2], hold: 1 / (1 + Math.exp(2 - 3 * g[e + 3])),
      gateFresh: allow.gating ? Math.exp(3 * built(g[e + 4])) : 1, gateAsked: allow.gating ? Math.exp(3 * built(g[e + 5])) : 1,
      sharp: allow.competition ? Math.max(0, 6 * built(g[e + 6])) : 0, fade: 0.5 / (1 + Math.exp(3 + 3 * g[e + 7])),
    };
  });
  return { size, areas };
}

// The random patterns are the same for every genome of a run, as if they came
// from the shape of the tissue.
export function tissue(rng, allow = ABILITIES) {
  const size = sizes(allow);
  return FREE.map((q) => AREAS.map((_, p) => Float64Array.from({ length: size[q] * size[p] }, () => rng.normal())));
}

export const pattern = (rng) => Float64Array.from({ length: M }, () => (rng.uniform() < 0.5 ? -1 : 1));
const cosine = (a, b) => {
  let s = 0, x = 1e-9, y = 1e-9;
  for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; }
  return s / Math.sqrt(x * y);
};

export class AreaNetwork {
  constructor(net, random) {
    this.net = net;
    this.random = random;
    this.y = net.size.map((n) => new Float64Array(n));
    this.x = net.size.map((n) => new Float64Array(n));
    this.u = net.size.map((n) => new Float64Array(n));
    this.P = net.areas.map((a, k) => a.from.map((f, p) => (f.fast ? new Float64Array(net.size[FREE[k]] * net.size[p]) : null)));
    this.used = 0;
  }
  // fresh: something new arrived. asked: a question was put.
  event(cue, content, fresh, asked) {
    const { net, y, x, u, P, random } = this;
    y[0].set(cue);
    if (content) y[1].set(content);
    else y[1].fill(0);
    for (let t = 0; t < TICKS; t++) {
      for (let k = 0; k < net.areas.length; k++) {
        const a = net.areas[k], U = u[FREE[k]], n = U.length;
        U.fill(a.bias + a.fresh * fresh + a.asked * asked);
        for (let p = 0; p < AREAS.length; p++) {
          const f = a.from[p], s = y[p], m = s.length, Q = P[k][p], C = random[k][p];
          if (f.broad) {
            let sum = 0;
            for (let j = 0; j < m; j++) sum += s[j];
            for (let i = 0; i < n; i++) U[i] += f.broad * sum;
          }
          if (f.point) for (let i = 0; i < n; i++) U[i] += f.point * s[i % m];
          if (f.chance)
            for (let i = 0, o = 0; i < n; i++) {
              let v = 0;
              for (let j = 0; j < m; j++) v += C[o++] * s[j];
              U[i] += f.chance * v;
            }
          if (Q)
            for (let i = 0, o = 0; i < n; i++) {
              let v = 0;
              for (let j = 0; j < m; j++) v += Q[o++] * s[j];
              U[i] += v;
            }
        }
      }
      for (let k = 0; k < net.areas.length; k++) {
        const a = net.areas[k], q = FREE[k], U = u[q], X = x[q], Y = y[q], n = U.length;
        for (let i = 0; i < n; i++) X[i] = a.hold * X[i] + (1 - a.hold) * U[i];
        const gate = (fresh ? a.gateFresh : 1) * (asked ? a.gateAsked : 1);
        if (a.sharp) {
          let top = -Infinity, sum = 0;
          for (let i = 0; i < n; i++) if (X[i] > top) top = X[i];
          for (let i = 0; i < n; i++) sum += Y[i] = Math.exp(a.sharp * (X[i] - top));
          for (let i = 0; i < n; i++) Y[i] *= (gate * Math.sqrt(M)) / sum;
        } else for (let i = 0; i < n; i++) Y[i] = gate * Math.tanh(X[i]);
        for (let i = 0; i < n; i++) this.used += Math.min(5, Math.abs(Y[i])) / M;
      }
    }
    for (let k = 0; k < net.areas.length; k++) {
      const a = net.areas[k], Y = y[FREE[k]];
      for (let p = 0; p < AREAS.length; p++) {
        const Q = P[k][p], s = y[p];
        if (!Q) continue;
        const keep = 1 - a.fade, rate = a.from[p].fast / M;
        for (let i = 0, o = 0; i < Y.length; i++) for (let j = 0; j < s.length; j++, o++) Q[o] = Math.max(-3, Math.min(3, Q[o] * keep + rate * Y[i] * s[j]));
      }
    }
    return y[4];
  }
}

// What the wiring costs to keep, in units of one full projection between two
// areas of twelve cells. Point rules use one connection for each cell, and the
// others one for each pair of cells. Fast connections cost twice as much.
export function upkeep({ size, areas }) {
  let c = 0;
  areas.forEach((a, k) => a.from.forEach((f, p) => {
    const n = size[FREE[k]], m = size[p];
    c += ((f.point ? n : 0) + ((f.broad ? 1 : 0) + (f.chance ? 1 : 0) + (f.fast ? 2 : 0)) * n * m) / (M * M);
  }));
  return c;
}

// One life: pairs of a new cue and new content are shown once, and then every
// cue is shown again, alone and in a new order. The score is how well the answer
// matches the content that came with the cue, 1 for a perfect match and 0 for none.
// `change` replaces the content of one pair, to see which answers depend on it.
export function recallLife(net, random, rng, { pairs = 4, blur = 0, change = -1, price = 0.01 } = {}) {
  const cues = Array.from({ length: pairs }, () => pattern(rng));
  const contents = Array.from({ length: pairs }, () => pattern(rng));
  const other = pattern(rng);
  const w = new AreaNetwork(net, random);
  for (let i = 0; i < pairs; i++) w.event(cues[i], i === change ? other : contents[i], 1, 0);
  const order = rng.shuffle(Array.from({ length: pairs }, (_, i) => i));
  const answers = [];
  let score = 0;
  for (const i of order) {
    // A question can blur the cue: some of its cells have the wrong sign.
    const cue = cues[i].map((v) => (rng.uniform() < blur ? -v : v));
    answers[i] = Float64Array.from(w.event(cue, null, 0, 1));
    score += cosine(answers[i], i === change ? other : contents[i]) / pairs;
  }
  const used = w.used / (2 * pairs * TICKS * FREE.length);
  return { score, used, fitness: score - price * (upkeep(net) + 3 * used), answers };
}

// The behavioral test of attention. One past event is changed. The answer to the
// matching cue should change, and the answers to other cues should not. Returns
// how much each of them moves, from 0 (no change) to 1 (unrelated) or more.
export function attention(net, random, seed, RNG, { pairs = 4 } = {}) {
  let match = 0, rest = 0, n = 0;
  for (let k = 0; k < pairs; k++) {
    const a = recallLife(net, random, new RNG(seed), { pairs }).answers;
    const b = recallLife(net, random, new RNG(seed), { pairs, change: k }).answers;
    a.forEach((v, i) => {
      const moved = 1 - cosine(v, b[i]);
      if (i === k) match += moved / pairs;
      else { rest += moved; n++; }
    });
  }
  return { match, rest: rest / Math.max(1, n) };
}

// Bodies grown from one kind of part.
//
// A part is a flat box with a length, a width, a thickness, a joint at its base,
// and some share of muscle. A part can carry another part at its tip, and a pair
// of parts at its sides. Nothing says which part is a trunk, a leg, or a wing.
//
// Growth works like the wiring of the brain: one small set of genes is read again
// and again. Every part has an inner state, a few numbers that it passes on in
// changed form. One matrix turns the state of a part into that of the part at its
// tip, and another into that of the pair at its sides. A third matrix reads the
// measures of a part from its state. So a repeated trunk, a row of similar legs
// that change from front to back, and limbs with several joints all come from the
// same few rules, and one mutation can change them together.
//
// The two parts of a pair are mirror images. Parts on the midline stay on it.

export const STATE = 5;
const MEASURES = ["length", "width", "thickness", "tip", "sides", "at", "sweep", "rise", "twist", "swing", "flap", "muscle"];
const Q = MEASURES.length;
export const GROWTH_SIZE = STATE + 2 * STATE * (STATE + 1) + Q * (STATE + 1);
export const MAX_PARTS = 17;
const MAX_DEPTH = 8;
const FADE = 0.4; // the urge to grow another part fades with distance from the first one
export const DENSITY = 1000; // kg per cubic meter of tissue

// The start of every lineage: small numbers around a simple plan, a short row of
// blocks with a pair of plain limbs each. Selection can leave it in any direction.
const START = { tip: 0.6, sides: 0.4, rise: -0.5, length: 0, width: 0, thickness: 0, at: 0, sweep: 0, twist: 0, swing: 0.3, flap: 0.3, muscle: 0 };

export function randomGrowth(rng, sd = 0.6) {
  const g = Float64Array.from({ length: GROWTH_SIZE }, () => sd * rng.normal());
  const read = STATE + 2 * STATE * (STATE + 1);
  MEASURES.forEach((m, k) => (g[read + k * (STATE + 1) + STATE] = START[m] + 0.3 * rng.normal()));
  return g;
}

const sigmoid = (v) => 1 / (1 + Math.exp(-v));

function apply(g, start, rows, s) {
  const out = new Float64Array(rows);
  for (let i = 0; i < rows; i++) {
    const o = start + i * (STATE + 1);
    let v = g[o + STATE];
    for (let j = 0; j < STATE; j++) v += g[o + j] * s[j];
    out[i] = v;
  }
  return out;
}

const mul = (a, b) => {
  const c = new Float64Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) c[3 * i + j] += a[3 * i + k] * b[3 * k + j];
  return c;
};
const rot = (axis, q) => {
  const c = Math.cos(q);
  const s = Math.sin(q);
  if (axis === 0) return Float64Array.of(1, 0, 0, 0, c, -s, 0, s, c);
  if (axis === 1) return Float64Array.of(c, 0, s, 0, 1, 0, -s, 0, c);
  return Float64Array.of(c, -s, 0, s, c, 0, 0, 0, 1);
};
const mirror = (r) => r.map((v, i) => ((i % 3 === 1) !== (Math.floor(i / 3) === 1) ? -v : v)); // M R M, with M = diag(1, -1, 1)

// Genes to a list of parts, each after the part that carries it. A part extends
// from its joint along its own x axis, with y across its width and z through its
// thickness. The first part is the front of the animal, and its x axis points back.
// limb: the largest number of parts in a row away from the midline. With 1, a
// limb is a single piece.
export function growBody(g, { limb = MAX_DEPTH } = {}) {
  const tipRule = STATE;
  const sideRule = STATE + STATE * (STATE + 1);
  const read = STATE + 2 * STATE * (STATE + 1);
  const parts = [];
  const add = (s, parent, depth, where, side, flip) => {
    const m = apply(g, read, Q, s);
    const taper = 0.92 ** depth;
    const mid = side === 0;
    const wide = mid ? 1.5 : 1; // a trunk part serves both sides of the body
    const base = parent < 0 ? null : parts[parent];
    const p = {
      parent, depth, side, flip, where,
      length: taper * 0.13 * Math.exp(0.9 * Math.tanh(m[0])),
      width: taper * wide * 0.045 * Math.exp(1.3 * Math.tanh(m[1])),
      thickness: taper * wide * 0.035 * Math.exp(1.0 * Math.tanh(m[2])),
      swing: Math.max(0, 1.2 * sigmoid(m[9]) - 0.2), // range of motion about z, in radians
      flap: Math.max(0, 1.2 * sigmoid(m[10]) - 0.2), // range about y
      muscle: 0.05 + 0.75 * sigmoid(m[11]),
      state: s, wants: { tip: m[3] > FADE * depth, sides: m[4] > FADE * depth, at: sigmoid(1.5 * m[5]) },
    };
    if (base) {
      const rise = 1.3 * Math.tanh(m[7]);
      if (where === "tip") {
        p.offset = [base.length, 0, 0];
        // A chain can bend. On the midline only up or down.
        p.turn = mid ? rot(1, -0.5 * rise) : mul(rot(2, 0.7 * Math.tanh(m[6])), rot(1, -rise));
      } else {
        p.offset = [base.wants.at * base.length, 0.5 * base.width, 0];
        // Out to the side, then swept back or forward, raised or lowered, and
        // twisted about its own length.
        p.turn = mul(mul(rot(2, Math.PI / 2 - 0.9 * Math.tanh(m[6])), rot(1, -rise)), rot(0, 1.4 * Math.tanh(m[8])));
      }
      if (flip < 0) {
        p.offset[1] = -p.offset[1];
        p.turn = mirror(p.turn);
      }
    }
    p.mass = DENSITY * p.length * p.width * p.thickness;
    parts.push(p);
    return parts.length - 1;
  };
  // A unit is one part on the midline, or two that mirror each other. Growing by
  // units keeps every body symmetric. Units near the front grow first, until the
  // body is full.
  const units = [[add(Float64Array.from(g.subarray(0, STATE), Math.tanh), -1, 0, "root", 0, 1)]];
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    const p = parts[unit[0]];
    if (p.depth >= MAX_DEPTH) continue;
    const room = () => parts.length + 2 <= MAX_PARTS;
    // Parts of this limb so far, counted from the midline.
    let along = 0;
    for (let q = p; q.side !== 0; q = parts[q.parent]) along++;
    const grows = p.side === 0 || along < limb;
    if (p.wants.sides && grows && room()) {
      const s = apply(g, sideRule, STATE, p.state).map(Math.tanh);
      if (unit.length === 1) units.push([1, -1].map((k) => add(s, unit[0], p.depth + 1, "side", k, k)));
      else for (const k of [1, -1]) if (room()) units.push(unit.map((u) => add(s, u, p.depth + 1, "side", parts[u].side, k * parts[u].side)));
    }
    if (p.wants.tip && grows && room()) {
      const s = apply(g, tipRule, STATE, p.state).map(Math.tanh);
      units.push(unit.map((u) => add(s, u, p.depth + 1, "tip", parts[u].side, parts[u].flip)));
    }
  }
  // Pose at rest, for placing motor cells and for drawing.
  for (const p of parts) {
    if (p.parent < 0) Object.assign(p, { at: [0, 0, 0], frame: rot(2, Math.PI) }); // x points back
    else {
      const b = parts[p.parent];
      p.at = [0, 1, 2].map((k) => b.at[k] + b.frame[3 * k] * p.offset[0] + b.frame[3 * k + 1] * p.offset[1]);
      p.frame = mul(b.frame, p.turn);
    }
    p.center = [0, 1, 2].map((k) => p.at[k] + (p.frame[3 * k] * p.length) / 2);
  }
  return parts;
}

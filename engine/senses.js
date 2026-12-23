// Receptors. Each sense has its own physics (how a source reaches the body) and
// they all share one receptor model:
//
//   r = g s / (1 + g |s|) + noise
//
// g is the sensitivity, set by the genome. A high g detects weak stimuli and
// saturates on strong ones; a low g does the opposite. Keeping g high costs
// energy. Within life, the working sensitivity falls with recent stimulation at
// a rate that is also set by the genome.
//
//   light     inverse-square with a facing receptor (cosine), instant
//   sound     inverse-distance, arrives in pulses, no facing
//   heat      short-range exponential field, slow receptor
//   pressure  body load or near-field push, very short range
//   touch     contact with textured ground, on or off
//   gravity   slope of the ground under the body, signed

import { NS } from "./genome.js";

export const LIGHT = 0;
export const SOUND = 1;
export const HEAT = 2;
export const PRESSURE = 3;
export const TOUCH = 4;
export const GRAVITY = 5;

export const SENSE_NOISE = 0.04;
export const SENSE_COST = 0.0006; // per unit g per receptor pair per second

export function fieldStrength(sense, d) {
  switch (sense) {
    case LIGHT:
      return 1 / (1 + (d * d) / 4);
    case SOUND:
      return 1 / (1 + d / 1.5);
    case HEAT:
      return Math.exp(-d / 2.5);
    case PRESSURE:
      return Math.exp(-d / 1.2);
    case TOUCH:
      return d < 2.2 ? 1 : 0;
    default:
      return 0;
  }
}

export class Receptors {
  constructor(ph, { noise = SENSE_NOISE, lesion = null, gainScale = null } = {}) {
    this.g = Float64Array.from(ph.gains);
    if (gainScale) for (let k = 0; k < NS; k++) this.g[k] *= gainScale[k];
    if (lesion) for (const k of lesion) this.g[k] = 0;
    this.rate = ph.gainAdapt;
    this.noise = noise;
    this.adaptation = new Float64Array(2 * NS);
    this.slow = new Float64Array(2 * NS);
    this.cost = 0;
    for (let k = 0; k < NS; k++) this.cost += SENSE_COST * Math.min(20, this.g[k]);
  }
  // s: raw stimulus, left then right for each sense. Writes into out.
  sense(s, out, dt, rng) {
    for (let k = 0; k < NS; k++) {
      const g0 = this.g[k];
      for (let side = 0; side < 2; side++) {
        const i = 2 * k + side;
        let v = s[i];
        if (k === HEAT) v = this.slow[i] += (v - this.slow[i]) * Math.min(1, dt / 0.3);
        const g = g0 / (1 + 4 * this.rate[k] * this.adaptation[i]);
        const r = (g * v) / (1 + g * Math.abs(v));
        this.adaptation[i] += (Math.abs(r) - this.adaptation[i]) * Math.min(1, dt / 2);
        out[i] = g0 === 0 ? 0 : 2 * r + this.noise * rng.normal();
      }
    }
    return this.cost * dt;
  }
}

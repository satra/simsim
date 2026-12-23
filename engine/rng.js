// Seeded random numbers (sfc32). Every run in simsim is a pure function of its
// configuration and seed, so a result can be regenerated exactly.

function hash32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export class RNG {
  constructor(seed) {
    const s = String(seed);
    this.key = s;
    this.a = hash32(s + "|a");
    this.b = hash32(s + "|b");
    this.c = hash32(s + "|c");
    this.d = 1;
    this.spare = NaN;
    for (let i = 0; i < 12; i++) this.uint();
  }
  uint() {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return t >>> 0;
  }
  uniform(lo = 0, hi = 1) {
    return lo + (hi - lo) * (this.uint() / 4294967296);
  }
  int(n) {
    return Math.floor(this.uniform() * n);
  }
  normal() {
    if (!Number.isNaN(this.spare)) {
      const v = this.spare;
      this.spare = NaN;
      return v;
    }
    let u = 0;
    while (u === 0) u = this.uniform();
    const r = Math.sqrt(-2 * Math.log(u));
    const th = 2 * Math.PI * this.uniform();
    this.spare = r * Math.sin(th);
    return r * Math.cos(th);
  }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }
  // An independent stream named by a label.
  fork(label) {
    return new RNG(this.key + "/" + label);
  }
}

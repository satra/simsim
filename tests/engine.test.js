import test from "node:test";
import assert from "node:assert/strict";
import { RNG } from "../engine/rng.js";
import { GENOME_SIZE, LAYOUT, crossover, mutate, randomGenome, shuffleGenome } from "../engine/genome.js";
import { develop, randomDirect, rewire } from "../engine/develop.js";
import { Brain } from "../engine/brain.js";
import { FLAT_PLAN, flatLife } from "../engine/flat.js";
import { choiceLife } from "../engine/choice.js";
import { Receptors, fieldStrength } from "../engine/senses.js";
import { eigenvalues, lyapunov, memoryCapacity, randomMatrix, spectralRadius } from "../engine/dynamics.js";
import { PopulationWorld, gini } from "../engine/population.js";
import { World3D, life3d } from "../engine/world3d.js";
import { MIRROR_SIZE, developMirror, randomMirror } from "../engine/mirror.js";
import { evolve, priceAt } from "../engine/evolve.js";

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ""} ${a} vs ${b}`);

test("random numbers repeat for a seed and differ between forks", () => {
  const a = new RNG("s");
  const b = new RNG("s");
  assert.deepEqual([a.uint(), a.uint()], [b.uint(), b.uint()]);
  assert.notEqual(new RNG("s").fork(1).uint(), new RNG("s").fork(2).uint());
  const r = new RNG("n");
  const v = Array.from({ length: 20000 }, () => r.normal());
  const m = v.reduce((s, x) => s + x, 0) / v.length;
  close(m, 0, 0.03);
  close(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length, 1, 0.04);
});

test("mutation leaves frozen blocks alone, and shuffling keeps each block's values", () => {
  const r = new RNG(1);
  const g = randomGenome(r);
  const m = mutate(g, r, { rateMin: 0.9, rateMax: 0.95, frozen: ["gain"] });
  const { start, size } = LAYOUT.gain;
  assert.deepEqual(m.slice(start, start + size), g.slice(start, start + size));
  assert.notDeepEqual(m, g);
  const s = shuffleGenome(g, r);
  const O = LAYOUT.O;
  assert.deepEqual(Array.from(s.slice(O.start, O.start + O.size)).sort(), Array.from(g.slice(O.start, O.start + O.size)).sort());
  assert.equal(crossover(g, m, r).length, GENOME_SIZE);
});

test("development is deterministic and senses receive no synapses", () => {
  const g = randomGenome(new RNG(2));
  const a = develop(g, FLAT_PLAN);
  const b = develop(g, FLAT_PLAN);
  assert.deepEqual(a.w, b.w);
  assert.equal(a.ptr[FLAT_PLAN.idx.inter], 0);
  for (let k = 0; k < a.src.length; k++) assert.ok(a.alive[a.src[k]]);
});

test("gap junctions are symmetric between cells that can receive", () => {
  const r = new RNG(3);
  let seen = 0;
  for (let q = 0; q < 40; q++) {
    const ph = develop(randomGenome(r), FLAT_PLAN);
    const G = new Map();
    for (let i = 0; i < ph.n; i++) for (let k = ph.gptr[i]; k < ph.gptr[i + 1]; k++) G.set(`${i},${ph.gsrc[k]}`, ph.gw[k]);
    for (const [key, v] of G) {
      const [i, j] = key.split(",").map(Number);
      if (i >= FLAT_PLAN.idx.inter && j >= FLAT_PLAN.idx.inter) {
        close(G.get(`${j},${i}`), v, 1e-12);
        seen++;
      }
    }
  }
  assert.ok(seen > 0);
});

test("rewiring keeps weights and in-degree", () => {
  const ph = develop(randomGenome(new RNG(4)), FLAT_PLAN);
  const q = rewire(ph, new RNG(5));
  assert.deepEqual(q.w, ph.w);
  assert.equal(q.src.length, ph.src.length);
  assert.notDeepEqual(q.src, ph.src);
});

test("a cell without input decays with its time constant", () => {
  const ph = develop(new Float64Array(GENOME_SIZE), FLAT_PLAN);
  const b = new Brain(ph, { waste: false });
  b.x[20] = 1;
  const tau = ph.tau[20];
  const dt = 1e-4;
  for (let t = 0; t < Math.round(tau / dt); t++) b.step(dt);
  close(b.x[20], Math.exp(-1), 1e-3);
});

test("strong gap junctions stay stable at a coarse time step", () => {
  const ph = develop(new Float64Array(GENOME_SIZE), FLAT_PLAN);
  const n = ph.n;
  const first = FLAT_PLAN.idx.inter;
  const gptr = new Int32Array(n + 1);
  const gsrc = [];
  for (let i = 0; i < n; i++) {
    if (i >= first) for (let j = first; j < n; j++) if (j !== i) gsrc.push(j);
    gptr[i + 1] = gsrc.length;
  }
  const b = new Brain({ ...ph, tau: new Float64Array(n).fill(0.05), gptr, gsrc: Int32Array.from(gsrc), gw: new Float64Array(gsrc.length).fill(0.5) });
  for (let i = first; i < n; i++) b.x[i] = i % 2 ? 1 : -1;
  for (let t = 0; t < 500; t++) b.step(0.1);
  assert.ok(b.x.every((v) => Math.abs(v) < 1), "bounded");
});

test("weights change only with plasticity and a modulatory signal", () => {
  const r = new RNG(6);
  let moved = 0;
  for (let q = 0; q < 10; q++) {
    const g = randomGenome(r);
    const run = (plastic) => {
      const b = new Brain(develop(g, FLAT_PLAN), { plastic });
      for (let t = 0; t < 200; t++) {
        for (let i = 0; i < 14; i++) b.input[i] = Math.sin(t / 5 + i);
        b.step(0.05);
      }
      return b;
    };
    const off = run(false);
    assert.deepEqual(off.w, off.ph.w);
    const on = run(true);
    if (on.w.some((v, k) => v !== on.ph.w[k])) moved++;
    for (const v of on.w) assert.ok(Number.isFinite(v));
  }
  assert.ok(moved > 0);
});

test("receptors saturate, and high sensitivity helps weak stimuli", () => {
  const ph = develop(new Float64Array(GENOME_SIZE), FLAT_PLAN);
  const out = new Float64Array(12);
  const read = (gain, s) => {
    const rec = new Receptors({ ...ph, gains: new Float64Array(6).fill(gain) }, { noise: 0 });
    rec.sense(new Float64Array(12).fill(s), out, 0.05, new RNG(0));
    return out[0];
  };
  assert.ok(read(10, 0.05) > 3 * read(1, 0.05));
  assert.ok(read(10, 1) / read(10, 0.5) < 1.2);
  assert.ok(fieldStrength(0, 1) > fieldStrength(0, 3));
});

test("eigenvalues match trace and trace of the square", () => {
  const r = new RNG(7);
  for (let n = 3; n < 40; n += 6) {
    const A = randomMatrix("dense", n, 1, r);
    const ev = eigenvalues(A, n);
    let tr = 0;
    let t2 = 0;
    for (let i = 0; i < n; i++) {
      tr += A[i * n + i];
      for (let j = 0; j < n; j++) t2 += A[i * n + j] * A[j * n + i];
    }
    assert.equal(ev.length, n);
    close(ev.reduce((s, e) => s + e[0], 0), tr, 1e-9);
    close(ev.reduce((s, e) => s + e[0] ** 2 - e[1] ** 2, 0), t2, 1e-9);
  }
  close(spectralRadius([0, 1, -1, 0], 2), 1, 1e-12);
});

test("the dense family is stable below coupling 1 and loses stability above it", () => {
  const r = new RNG(8);
  close(lyapunov(randomMatrix("dense", 120, 0.5, r), 120, r), -0.5, 0.12);
  let above = 0;
  for (let q = 0; q < 3; q++) above += lyapunov(randomMatrix("dense", 120, 2.5, r), 120, r) / 3;
  assert.ok(above > 0, `mean exponent ${above}`);
  // A memoryless network remembers almost nothing.
  assert.ok(memoryCapacity(new Float64Array(2500), 50, r) < 0.6);
});

test("worlds repeat exactly for the same seed", () => {
  const g = randomGenome(new RNG(9));
  assert.equal(flatLife(g, new RNG("w")).fitness, flatLife(g, new RNG("w")).fitness);
  assert.equal(choiceLife(g, new RNG("w")).fitness, choiceLife(g, new RNG("w")).fitness);
  assert.equal(life3d(g, new RNG("w"), { life: 2 }).fitness, life3d(g, new RNG("w"), { life: 2 }).fitness);
});

test("no fixed response can score in the choice world", () => {
  // A creature that always turns the same way, averaged over lives.
  const g = randomDirect(FLAT_PLAN, new RNG(10)).fill(0);
  const n = FLAT_PLAN.n;
  const o = 2 * (n - FLAT_PLAN.idx.inter) * n;
  g[o + n + FLAT_PLAN.idx.motor] = 1;
  let s = 0;
  for (let i = 0; i < 200; i++) s += choiceLife(g, new RNG("c" + i)).score / 200;
  close(s, 0, 0.05);
});

test("a hand-built brain with crossed connections finds food by light", () => {
  // Light on the left excites the right motor and turns the body left.
  const n = FLAT_PLAN.n;
  const first = FLAT_PLAN.idx.inter;
  const g = randomDirect(FLAT_PLAN, new RNG(11)).fill(0);
  const L = FLAT_PLAN.idx.motor;
  const o = 2 * (n - first) * n;
  g[(L - first) * n + 1] = 2;
  g[(L + 1 - first) * n + 0] = 2;
  g[o + n + L] = g[o + n + L + 1] = 0.4;
  g[o + 3 * n + 7] = 1.5;
  let seeing = 0;
  let blind = 0;
  for (let i = 0; i < 30; i++) {
    seeing += flatLife(g, new RNG("f" + i)).gained / 30;
    blind += flatLife(g, new RNG("f" + i), { lesion: [0] }).gained / 30;
  }
  assert.ok(seeing > 1.5 && seeing > 4 * blind, `${seeing} vs ${blind}`);
});

test("population counts balance births, deaths, and arrivals", () => {
  const w = new PopulationWorld(new RNG(12), { foodRate: 8, deletion: 0.02, shadow: true });
  for (let t = 0; t < 400; t++) w.step();
  const d = w.deaths.hunger + w.deaths.chance + w.deaths.age;
  assert.equal(w.agents.length, w.o.start + w.births - d);
  assert.equal(w.shadow.length, w.agents.length);
  assert.equal(gini([1, 1, 1, 1]), 0);
  close(gini([0, 0, 0, 1]), 0.75, 1e-12);
});

test("3D physics: free fall, rest, and energy", () => {
  const g = new Float64Array(GENOME_SIZE);
  const fall = new World3D(g, new RNG(1), { drag: 0, cut: true });
  for (let i = 0; i < fall.body.n; i++) fall.p[3 * i + 2] += 10;
  const z0 = fall.center()[2];
  for (let k = 0; k < 200; k++) fall.physics(0.002);
  close(z0 - fall.center()[2], 0.5 * 9.8 * 0.4 ** 2, 0.01, "free fall");

  const rest = new World3D(g, new RNG(1), {});
  for (let k = 0; k < 1000; k++) rest.physics(0.004);
  close(rest.load.reduce((s, v) => s + v, 0), rest.weight, 0.02 * rest.weight, "feet carry the weight");
  assert.ok(rest.v.every((v) => Math.abs(v) < 1e-2), "comes to rest");

  const drop = new World3D(g, new RNG(1), { drag: 0 });
  for (let i = 0; i < drop.body.n; i++) drop.p[3 * i + 2] += 0.5;
  const e0 = drop.energy();
  for (let k = 0; k < 2000; k++) {
    drop.physics(0.002);
    assert.ok(drop.energy() < e0 * 1.02, "a passive body never gains energy");
  }
});

test("a body on a frictionless floor cannot push itself along", () => {
  const w = new World3D(randomGenome(new RNG(13)), new RNG(1), { friction: 0, drag: 0 });
  const com = () => {
    let x = 0;
    let m = 0;
    for (let i = 0; i < w.body.n; i++) {
      x += w.body.mass[i] * w.p[3 * i];
      m += w.body.mass[i];
    }
    return x / m;
  };
  const x0 = com();
  for (let t = 0; t < 200; t++) w.step();
  close(com(), x0, 1e-6);
});

test("selection improves a simple objective, and the price schedule is monotonic", () => {
  const res = evolve({
    evaluate: (g) => -g.reduce((s, v) => s + v * v, 0),
    init: (r) => Float64Array.from({ length: 10 }, () => 2 * r.normal()),
    rng: new RNG(14),
    ga: { pop: 40, gens: 60, worlds: 1, finalWorlds: 1 },
  });
  assert.ok(res.history.at(-1).best > 0.1 * res.history[0].best);
  assert.equal(priceAt(0, 100), 0);
  assert.equal(priceAt(99, 100), 1);
});

test("mirrored development wires both halves alike", () => {
  const g = randomMirror(new RNG(15));
  assert.equal(g.length, MIRROR_SIZE);
  const ph = developMirror(g, FLAT_PLAN);
  const n = ph.n;
  const twin = FLAT_PLAN.cells.map((c) => FLAT_PLAN.cells.findIndex((d) => d.cls === c.cls && d.pos[0] === c.pos[0] && d.pos[1] === -c.pos[1] && d.pos[2] === c.pos[2]));
  const W = new Map();
  for (let i = 0; i < n; i++) for (let k = ph.ptr[i]; k < ph.ptr[i + 1]; k++) W.set(`${i},${ph.src[k]}`, ph.w[k]);
  assert.ok(W.size > 0);
  for (const [key, v] of W) {
    const [i, j] = key.split(",").map(Number);
    close(W.get(`${twin[i]},${twin[j]}`), v, 1e-12);
  }
  // Without folding or a crossing rule it is ordinary development.
  const plain = developMirror(g, FLAT_PLAN, { fold: false, crossing: false });
  const base = develop(g.slice(0, GENOME_SIZE), FLAT_PLAN);
  assert.deepEqual([...plain.w].sort(), [...base.w].sort());
});

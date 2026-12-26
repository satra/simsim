// The Ways of living tab: one world with four sources of energy. Creatures are
// colored by the source that gives them more than half of what they earn.
import { MIRROR_SIZE } from "../engine/mirror.js";
import { RNG } from "../engine/rng.js";
import { FORAGER_SIZE, SOURCES, SourceWorld, livings, randomForager } from "../engine/sources.js";
import { css, drawCreature, fit, plot } from "./draw.js";

const $ = (id) => document.getElementById(id);
const COLORS = ["--s5", "--s2", "--s3", "--bad"];
const NAMES = ["Live on sunlight", "On scattered plants", "On rich patches", "On other creatures"];
const MIXED = "--s7";

export const living = {
  world: null, paused: false, shares: null, mixed: [], values: null,
  setup(sliders, champions, seed) {
    this.seed = seed;
    // Creatures alive at the end of recorded worlds, or foragers with organs drawn at random.
    this.settled = (champions.E34 || []).filter((c) => /strong trade-off/.test(c.cond) && !/^one/.test(c.cond));
    this.foragers = (champions.E11 || []).filter((c) => c.cond === "both" && c.metrics.evolved > 5);
    this.values = sliders($("l-ctl"), [
      ["sun", "Sunlight, energy per second", 0, 40, 1, 20],
      ["plants", "Scattered plants", 0, 40, 1, 8],
      ["patches", "Rich patches", 0, 40, 1, 8],
      ["power", "Trade-off between organs", 0.5, 3, 0.1, 2, (v) => (v < 0.95 ? `${v}, a bit of all is best` : v > 1.05 ? `${v}, specialists do best` : "none")],
      ["bite", "Strength of a bite", 0, 6, 0.5, 1.5],
      ["speed", "Speed", 1, 10, 1, 3],
    ], () => this.apply());
    $("living-key").innerHTML = [...NAMES.map((n, k) => [n, COLORS[k]]), ["Mixed, or not yet clear", MIXED]].map(([n, c]) => `<span><i style="background: var(${c})"></i>${n}</span>`).join("");
    $("l-evolved").onclick = () => this.start("settled");
    $("l-mixed").onclick = () => this.start("foragers");
    $("l-pause").onclick = (e) => {
      this.paused = !this.paused;
      e.target.textContent = this.paused ? "Continue" : "Pause";
    };
    if (!this.settled.length) $("l-evolved").hidden = true;
    this.start(this.settled.length ? "settled" : "foragers");
  },
  // A change of the world acts at once, also on the creatures that live in it.
  apply() {
    const { o, agents } = this.world;
    const v = this.values;
    o.supply = { sun: v.sun, plants: v.plants, patches: v.patches };
    o.bite = v.bite;
    if (o.power !== v.power) {
      o.power = v.power;
      for (const a of agents) a.use = a.share.map((s) => s ** v.power);
    }
  },
  start(from) {
    const rng = new RNG(this.seed());
    const founders = [];
    if (from === "settled")
      for (const c of this.settled) {
        const g = new Float64Array(FORAGER_SIZE);
        g.set(c.genome);
        c.organs.forEach((s, k) => (g[MIRROR_SIZE + k] = Math.log(Math.max(1e-3, s)) / 2));
        founders.push(g);
      }
    else
      for (let i = 0; i < 96; i++) {
        const g = randomForager(rng);
        if (this.foragers.length) g.set(this.foragers[i % this.foragers.length].genome);
        founders.push(g);
      }
    const v = this.values;
    this.world = new SourceWorld(rng, { supply: { sun: v.sun, plants: v.plants, patches: v.patches }, power: v.power, bite: v.bite }, founders);
    this.shares = SOURCES.map(() => []);
  },
  tick() {
    const w = this.world;
    if (!this.paused) {
      for (let k = 0; k < this.values.speed; k++) w.step();
      const l = livings(w.agents);
      l.share.forEach((s, k) => this.shares[k].push(100 * s));
      if (this.shares[0].length > 600) this.shares = this.shares.map((s) => s.filter((_, i) => i % 2));
      const speed = (v) => (v === null ? "none" : v.toFixed(1));
      const food = l.speed.map((v, k) => [v, l.share[k]]).filter(([v], k) => k && v !== null);
      const n = food.reduce((s, [, m]) => s + m, 0);
      $("l-t").textContent = Math.round(w.t);
      $("l-n").textContent = w.agents.length;
      $("l-k").textContent = l.kinds.toFixed(1);
      $("l-s").textContent = speed(l.speed[0]);
      $("l-m").textContent = speed(n ? food.reduce((s, [v, m]) => s + v * m, 0) / n : null);
    }
    this.draw();
    plot($("living-share"), this.shares, COLORS);
  },
  draw() {
    const w = this.world;
    const [c, W, H] = fit($("living-world"));
    const sx = W / w.o.size, sy = H / w.o.size;
    for (const f of w.items) {
      c.fillStyle = css(COLORS[f.kind]);
      c.globalAlpha = 0.75;
      c.beginPath();
      c.arc(f.x * sx, f.y * sy, f.kind === 2 ? 3 : 1.8, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    for (const a of w.agents) {
      const sum = a.income.reduce((s, v) => s + v, 0);
      const k = sum > 0 && a.age > 5 ? a.income.findIndex((v) => v > 0.5 * sum) : -1;
      const size = 5 + 1.2 * Math.sqrt(Math.max(0, a.energy));
      const x = a.x * sx, y = a.y * sy;
      // Leaves are drawn as large as the share of the body that they take.
      if (a.share[0] > 0.15) {
        c.fillStyle = css("--s5");
        c.globalAlpha = 0.3;
        c.beginPath();
        c.arc(x, y, 5 + 13 * a.share[0], 0, 7);
        c.fill();
        c.globalAlpha = 1;
      }
      drawCreature(c, x, y, Math.atan2(Math.sin(a.th) * sy, Math.cos(a.th) * sx), size, css(k < 0 ? MIXED : COLORS[k]), 0.95);
    }
  },
};

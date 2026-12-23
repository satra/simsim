// The Migration tab: a world whose food moves, with creatures colored by what
// they were seen doing in the last 20 s.
import { RNG } from "../engine/rng.js";
import { BEHAVIORS, EcologyWorld } from "../engine/ecology.js";
import { css, drawCreature, fit, plot } from "./draw.js";

const $ = (id) => document.getElementById(id);
const COLORS = { "tracks food": "--s0", travels: "--s1", circles: "--s4", rests: "--s2", "steers away": "--bad", wanders: "--ink" };
const LAPS = [0, 4000, 2000, 1000, 500, 250, 150, 100];
const CLUMPS = [1, 4, 12, 24];

// The recorded worlds place the zone by the clock. Here its speed can change at
// any moment, so its place is added up step by step.
class LiveWorld extends EcologyWorld {
  get center() {
    return this.at ?? this.o.size / 2;
  }
  step() {
    const { lap, size, dt } = this.o;
    this.at = (this.center + (lap ? (size * dt) / lap : 0)) % size;
    super.step();
  }
}

export const ecology = {
  world: null, paused: false, counts: [], food: [], shares: null, values: null,
  setup(sliders, champions, seed) {
    this.seed = seed;
    this.founders = (champions.E21 || []).filter((c) => !/100 s/.test(c.cond));
    this.values = sliders($("e-ctl"), [
      ["lap", "Food zone goes once around in", 0, LAPS.length - 1, 1, 5, (v) => (LAPS[v] ? `${LAPS[v]} s` : "never")],
      ["clump", "Items that fall together", 0, CLUMPS.length - 1, 1, 0, (v) => CLUMPS[v]],
      ["food", "Food per second", 1, 20, 0.5, 8],
      ["fresh", "Food spoils after", 5, 120, 5, 40, (v) => `${v} s`],
      ["zone", "Width of the food zone", 8, 100, 2, 20],
      ["deletion", "Random deletion per second", 0, 0.05, 0.001, 0.002],
      ["speed", "Speed", 1, 10, 1, 3],
    ], () => Object.assign(this.world.o, this.options()));
    $("eco-key").innerHTML = BEHAVIORS.map((b) => `<span><i style="background: var(${COLORS[b]})"></i>${b[0].toUpperCase() + b.slice(1)}</span>`).join("");
    $("e-evolved").onclick = () => this.start(true);
    $("e-random").onclick = () => this.start(false);
    $("e-pause").onclick = (e) => {
      this.paused = !this.paused;
      e.target.textContent = this.paused ? "Continue" : "Pause";
    };
    this.start(true);
  },
  options() {
    const v = this.values;
    return { lap: LAPS[v.lap], clump: CLUMPS[v.clump], foodRate: v.food, fresh: v.fresh, zone: v.zone, deletion: v.deletion };
  },
  start(evolved) {
    const w = (this.world = new LiveWorld(new RNG(this.seed()), { ...this.options(), start: 0, floor: 0 }));
    w.watching = true;
    const pick = evolved && this.founders.length;
    for (let i = 0; i < 80; i++) {
      if (!pick) w.arrive(i % 2);
      else {
        const f = this.founders[i % this.founders.length];
        const x = w.center + w.rng.uniform(-10, 10);
        w.add(Float64Array.from(f.genome), f.kind ?? 0, ((x % w.o.size) + w.o.size) % w.o.size, w.rng.uniform(0, w.o.size), w.o.birthEnergy, null);
      }
    }
    w.o.floor = pick ? 0 : 30;
    this.counts = [];
    this.food = [];
    this.shares = Object.fromEntries(BEHAVIORS.map((b) => [b, []]));
  },
  tick() {
    const w = this.world;
    if (!this.paused) {
      for (let k = 0; k < this.values.speed; k++) w.step();
      w.seen.length = 0;
      this.counts.push(w.agents.length);
      this.food.push(w.food.length);
      const known = w.agents.filter((a) => a.last);
      for (const b of BEHAVIORS) this.shares[b].push(known.length ? (100 * known.filter((a) => a.last.behavior === b).length) / known.length : 0);
      if (this.counts.length > 600) {
        const half = (l) => l.filter((_, i) => i % 2);
        this.counts = half(this.counts);
        this.food = half(this.food);
        for (const b of BEHAVIORS) this.shares[b] = half(this.shares[b]);
      }
    }
    this.draw();
    const second = w.agents.filter((a) => a.kind).length;
    $("e-t").textContent = Math.round(w.t);
    $("e-a").textContent = w.agents.length - second;
    $("e-b").textContent = second;
    $("e-g").textContent = (w.agents.reduce((s, a) => s + a.gen, 0) / Math.max(1, w.agents.length)).toFixed(1);
    plot($("eco-plot"), [this.food, this.counts], ["--s1", "--s0"]);
    plot($("eco-share"), BEHAVIORS.map((b) => this.shares[b]), BEHAVIORS.map((b) => COLORS[b]));
  },
  draw() {
    const { world } = this;
    const [c, W, H] = fit($("eco-world"));
    const L = world.o.size;
    const sx = W / L;
    const sy = H / L;
    c.fillStyle = css("--wash");
    for (const k of [-1, 0, 1]) c.fillRect((world.center - world.o.zone / 2 + k * L) * sx, 0, world.o.zone * sx, H);
    c.fillStyle = css("--s3");
    for (const [x, y] of world.food) {
      c.beginPath();
      c.arc(x * sx, y * sy, 2, 0, 7);
      c.fill();
    }
    for (const a of world.agents) {
      const size = 5 + 1.2 * Math.sqrt(Math.max(0, a.energy));
      const th = Math.atan2(Math.sin(a.th) * sy, Math.cos(a.th) * sx);
      if (a.kind) drawCreature(c, a.x * sx, a.y * sy, th, size + 3, css("--muted"), 0.9);
      drawCreature(c, a.x * sx, a.y * sy, th, size, css(a.last ? COLORS[a.last.behavior] : "--s7"), 0.95);
    }
  },
};

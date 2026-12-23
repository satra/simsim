import { RNG } from "../engine/rng.js";
import { BEHAVIORS, EcologyWorld } from "../engine/ecology.js";
import { mean, pack, range, round } from "./common.js";

// Seconds for the food zone to go once around a world of 100 units, and the
// number of items that fall together. The zone moves at 100 / lap per second,
// and creatures at up to 3 per second.
const WORLDS = {
  still: { lap: 0 },
  "lap 4000 s": { lap: 4000 },
  "lap 1000 s": { lap: 1000 },
  "lap 250 s": { lap: 250 },
  "lap 100 s": { lap: 100 },
  "still, patches": { lap: 0, clump: 12 },
  "lap 250 s, patches": { lap: 250, clump: 12 },
};

export default {
  id: "E21",
  slug: "seasons",
  stage: 6,
  title: "Food that moves and runs out",
  principles: ["R2", "R3", "R6", "S8"],
  question: "Which types of behavior appear when the food source moves at different speeds and patches run out, and do creatures migrate with their food?",
  hypothesis:
    "When the food zone goes around the world in 250 s (0.4 units per second), single creatures come to migrate with it. Their mean displacement along its path is at least 0.1 units per second more than in a world with a still zone.",
  control:
    "A still zone with the same food supply. Two kinds of creature that sense food in different ways start in equal numbers and do not interbreed, so the outcome of their competition is recorded as well.",
  rule: "If creatures migrate, the 3D population gets moving food. If the population follows only through births near the food, longer lives come first.",
  config: { seeds: 8, T: 10000, watch: 1500, step: 500 },
  jobs: (c) => Object.keys(WORLDS).flatMap((cond) => range(c.seeds, 1).map((seed) => ({ cond, seed }))),
  run({ cond, seed }, c) {
    const T = c.seeds === 1 ? 600 : c.T; // smoke runs stay short
    const w = new EcologyWorld(new RNG(`E21/${cond}/${seed}`), WORLDS[cond]);
    const series = [];
    const watch = Math.min(c.watch, T / 3);
    let both = 0;
    let steps = 0;
    let lag = 0;
    let lags = 0;
    // Behavior is recorded in the last stretch, and in short samples before it.
    const take = () => {
      const s = w.seen;
      w.seen = [];
      const share = Object.fromEntries(BEHAVIORS.map((b) => [b, s.length ? round(s.filter((o) => o.behavior === b).length / s.length, 3) : 0]));
      return { s, share };
    };
    const every = Math.min(c.step, T / 4);
    while (w.t < T - 1e-6) {
      const last = w.t >= T - watch;
      const on = last || w.t % every > every - 41;
      if (!on && w.watching) {
        for (const a of w.agents) a.obs = null;
        series.push({ t: Math.round(w.t), n: w.agents.length, second: w.agents.filter((a) => a.kind).length, ...take().share });
      }
      w.watching = on;
      w.step();
      const second = w.agents.reduce((s, a) => s + a.kind, 0);
      both += second > 0 && second < w.agents.length ? 1 : 0;
      steps++;
      if (last) for (const a of w.agents) (lag += Math.abs(w.wrap(a.x - w.center))), lags++;
    }
    const { s, share } = take();
    const avg = (k) => round(mean(s.map((o) => o[k]).filter((v) => v !== null)));
    const entropy = -Object.values(share).reduce((e, p) => e + (p > 0 ? p * Math.log2(p) : 0), 0);
    const oldest = w.agents.reduce((a, b) => (b.gen > a.gen ? b : a));
    return {
      metrics: {
        n: round(mean(series.map((p) => p.n))), drift: avg("drift"), speed: avg("speed"), straight: avg("straight"), steer: avg("steer"), ate: avg("ate"), near: avg("near"), linger: avg("linger"), back: avg("back"),
        lag: round(lag / lags), entropy: round(entropy), both: round(both / steps), generations: round(mean(w.agents.map((a) => a.gen)), 1), observations: s.length, ...share,
      },
      series, kind: oldest.kind, genome: pack(oldest.genome),
    };
  },
  primary: { kind: "between", a: "lap 250 s", b: "still", metric: "drift", min: 0.1 },
  secondary: [
    { kind: "between", a: "lap 250 s", b: "still", metric: "tracks food", min: 0.2, label: "Share of time tracking food, lap of 250 s against still" },
    { kind: "between", a: "lap 100 s", b: "still", metric: "travels", min: 0.2, label: "Share of time traveling straight, lap of 100 s against still" },
    { kind: "between", a: "still, patches", b: "still", metric: "linger", min: 0.1, label: "Slowing after a meal, patches against single items" },
    { kind: "between", a: "lap 1000 s", b: "still", metric: "entropy", min: 0.3, label: "Variety of behavior in bits, lap of 1000 s against still" },
    { kind: "between", a: "lap 1000 s", b: "still", metric: "both", min: 0.2, label: "Share of time with both kinds alive, lap of 1000 s against still" },
  ],
};

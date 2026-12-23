import { RNG } from "../engine/rng.js";
import { PopulationWorld } from "../engine/population.js";
import { FLAT_PLAN } from "../engine/flat.js";
import { developMirror, randomMirror } from "../engine/mirror.js";
import { drawPopulation } from "./draw.js";

const canvas = document.getElementById("hero");
const note = document.getElementById("hero-note");
const w = new PopulationWorld(new RNG("hero" + Math.floor(Math.random() * 1e6)), { foodRate: 8, floor: 30, start: 60, grow: (g) => developMirror(g, FLAT_PLAN), newcomer: randomMirror });
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
for (let i = 0; i < 200; i++) w.step();
let seen = true;
new IntersectionObserver((e) => (seen = e[0].isIntersecting)).observe(canvas);
let k = 0;
function frame() {
  if (seen && !document.hidden) {
    w.step();
    drawPopulation(canvas, w);
    if (k++ % 30 === 0) {
      const s = w.stats();
      note.textContent = `A live population, started from random genomes. ${s.n} creatures after ${Math.round(s.t)} s, ${s.gen.toFixed(1)} generations on average.`;
    }
  }
  if (!still) requestAnimationFrame(frame);
}
frame();

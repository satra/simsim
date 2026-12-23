// Drawing helpers shared by the simulator pages.
export const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export function fit(canvas) {
  const r = Math.min(2, devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const ratio = +(canvas.dataset.ratio ||= canvas.height / canvas.width);
  const h = Math.round(w * ratio);
  if (w && (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r))) {
    canvas.width = Math.round(w * r);
    canvas.height = Math.round(h * r);
  }
  const c = canvas.getContext("2d");
  c.setTransform(r, 0, 0, r, 0, 0);
  c.clearRect(0, 0, w, h);
  return [c, w, h];
}

const mix = (a, b, p) => a.map((v, i) => Math.round(v + (b[i] - v) * p));
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Blue excites, red inhibits, and the wash color means no connection.
export function drawMatrix(canvas, W, n, marks = []) {
  const [c, w, h] = fit(canvas);
  const pad = marks.length ? 62 : 0;
  const s = Math.min((w - pad) / n, h / n);
  const zero = rgb(css("--wash"));
  const pos = rgb(css("--s0"));
  const neg = rgb(css("--bad"));
  let max = 1e-9;
  for (const v of W) max = Math.max(max, Math.abs(v));
  c.fillStyle = css("--wash");
  c.fillRect(pad, 0, s * n, s * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const v = W[i * n + j];
      if (!v) continue;
      c.fillStyle = `rgb(${mix(zero, v > 0 ? pos : neg, 0.25 + 0.75 * Math.sqrt(Math.abs(v) / max))})`;
      c.fillRect(pad + j * s, i * s, Math.max(1, s - 0.5), Math.max(1, s - 0.5));
    }
  }
  c.fillStyle = css("--muted");
  c.font = "11px system-ui, sans-serif";
  c.textBaseline = "middle";
  for (const [label, from, to] of marks) c.fillText(label, 0, ((from + to) / 2) * s);
}

export function drawCreature(c, x, y, th, size, color, alpha = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(th);
  c.globalAlpha = alpha;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(size, 0);
  c.quadraticCurveTo(0, size * 0.9, -size * 0.7, size * 0.35);
  c.lineTo(-size * 1.3, 0);
  c.lineTo(-size * 0.7, -size * 0.35);
  c.quadraticCurveTo(0, -size * 0.9, size, 0);
  c.fill();
  c.restore();
}

const LINE_COLORS = ["--s0", "--s1", "--s2", "--s4", "--s5"];
export function drawPopulation(canvas, world, picked = null) {
  const [c, w, h] = fit(canvas);
  // The world is square and the canvas is not, so the axes scale separately.
  const L = world.o.size;
  const sx = w / L;
  const sy = h / L;
  c.fillStyle = css("--s3");
  for (const [x, y] of world.food) {
    c.beginPath();
    c.arc(x * sx, y * sy, 2.6, 0, 7);
    c.fill();
  }
  const st = world.lastStorm;
  if (st && world.t - st.t < 1.5) {
    c.strokeStyle = css("--bad");
    c.lineWidth = 3;
    c.globalAlpha = 1 - (world.t - st.t) / 1.5;
    c.beginPath();
    c.ellipse(st.x * sx, st.y * sy, world.o.stormRadius * sx, world.o.stormRadius * sy, 0, 0, 7);
    c.stroke();
    c.globalAlpha = 1;
  }
  for (const a of world.agents) {
    const size = 6 + 1.6 * Math.sqrt(Math.max(0, a.energy));
    drawCreature(c, a.x * sx, a.y * sy, Math.atan2(Math.sin(a.th) * sy, Math.cos(a.th) * sx), size, css(LINE_COLORS[a.line % LINE_COLORS.length]), 0.9);
    if (a === picked) {
      c.strokeStyle = css("--ink");
      c.lineWidth = 2;
      c.beginPath();
      c.arc(a.x * sx, a.y * sy, size + 6, 0, 7);
      c.stroke();
    }
  }
}

export function plot(canvas, series, colors) {
  const [c, w, h] = fit(canvas);
  let max = 1;
  for (const s of series) for (const v of s) max = Math.max(max, v);
  c.strokeStyle = css("--line");
  c.beginPath();
  c.moveTo(0, h - 1);
  c.lineTo(w, h - 1);
  c.stroke();
  c.fillStyle = css("--muted");
  c.font = "11px system-ui, sans-serif";
  c.fillText(String(Math.round(max)), 2, 11);
  series.forEach((s, k) => {
    c.strokeStyle = css(colors[k]);
    c.lineWidth = 2;
    c.beginPath();
    s.forEach((v, i) => c.lineTo((i / Math.max(1, s.length - 1)) * w, h - 3 - (v / max) * (h - 18)));
    c.stroke();
  });
}

// Small SVG charts: strips of runs, lines with intervals, and heat maps.
const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}, parent = null, text = null) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
};
const html = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
};
export const fmt = (v) => (v === null || v === undefined ? "none" : Math.abs(v) >= 100 ? Math.round(v).toLocaleString("en-US") : String(+v.toFixed(2)));
const color = (i) => `var(--s${i})`;

export function ticks(lo, hi, n = 5) {
  if (hi === lo) hi = lo + 1;
  const raw = (hi - lo) / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw);
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

const tip = html("div", "tip", document.body);
tip.setAttribute("role", "status");
function showTip(e, rows) {
  tip.replaceChildren(...rows.map((r, i) => {
    const d = document.createElement("div");
    if (i === 0) d.className = "tip-head";
    d.textContent = r;
    return d;
  }));
  tip.style.display = "block";
  const w = tip.offsetWidth;
  tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, e.clientX + 14))}px`;
  tip.style.top = `${e.clientY + 14 + scrollY}px`;
}
const hideTip = () => (tip.style.display = "none");

function table(root, head, rows) {
  const d = html("details", "data", root);
  html("summary", "", d, "Data");
  const box = html("div", "scroll", d);
  const t = html("table", "", box);
  const tr = html("tr", "", html("thead", "", t));
  head.forEach((h) => html("th", "", tr, h));
  const b = html("tbody", "", t);
  rows.forEach((r) => {
    const q = html("tr", "", b);
    r.forEach((c) => html("td", "", q, typeof c === "number" || c === null ? fmt(c) : c));
  });
}

function legend(root, items) {
  if (items.length < 2) return;
  const l = html("div", "legend", root);
  items.forEach(({ name, color: c }) => {
    const s = html("span", "", l);
    html("i", "", s).style.background = color(c);
    s.append(name);
  });
}

function strip(root, d, W) {
  const narrow = W < 520;
  const rowH = narrow ? 46 : 32;
  const m = { l: narrow ? 8 : 190, r: 56, t: 4, b: 34 };
  const H = m.t + m.b + rowH * d.groups.length;
  const all = d.groups.flatMap((g) => [...g.values, g.lo, g.hi]).concat(0);
  const tk = ticks(Math.min(...all), Math.max(...all), narrow ? 4 : 6);
  const lo = Math.min(tk[0], ...all);
  const hi = Math.max(tk.at(-1), ...all);
  const x = (v) => m.l + ((v - lo) / (hi - lo || 1)) * (W - m.l - m.r);
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": d.title }, root);
  tk.forEach((v) => {
    el("line", { x1: x(v), x2: x(v), y1: m.t, y2: H - m.b, class: v === 0 ? "axis" : "grid" }, svg);
    el("text", { x: x(v), y: H - m.b + 16, class: "tick", "text-anchor": "middle" }, svg, fmt(v));
  });
  el("text", { x: (m.l + W - m.r) / 2, y: H - 3, class: "tick", "text-anchor": "middle" }, svg, d.unit);
  d.groups.forEach((g, i) => {
    const y = m.t + rowH * i + (narrow ? 32 : rowH / 2);
    const row = el("g", {}, svg);
    el("rect", { x: 0, y: m.t + rowH * i, width: W, height: rowH, fill: "transparent" }, row);
    const sub = g.label.startsWith("  ");
    el("text", { x: narrow ? m.l + (sub ? 12 : 0) : sub ? 14 : 0, y: narrow ? y - 14 : y + 4, class: sub ? "label sub" : "label" }, row, g.label.trim());
    g.values.forEach((v, k) => el("circle", { cx: x(v), cy: y + ((k * 7) % 9) - 4, r: 4, fill: color(g.color), class: "dot" }, row));
    el("line", { x1: x(g.lo), x2: x(g.hi), y1: y, y2: y, class: "ci" }, row);
    el("line", { x1: x(g.mean), x2: x(g.mean), y1: y - 9, y2: y + 9, class: "mean" }, row);
    el("text", { x: W, y: y + 4, class: "value", "text-anchor": "end" }, row, fmt(g.mean));
    row.addEventListener("pointermove", (e) => showTip(e, [g.label.trim(), `Mean ${fmt(g.mean)} ${d.unit}`, `95% interval ${fmt(g.lo)} to ${fmt(g.hi)}`, `${g.values.length} runs`]));
    row.addEventListener("pointerleave", hideTip);
  });
  table(root, ["Condition", "Mean", "Low", "High", "Runs"], d.groups.map((g) => [g.label.trim(), g.mean, g.lo, g.hi, g.values.map(fmt).join(", ")]));
}

function lineChart(root, d, W) {
  const H = Math.min(320, Math.max(230, W * 0.5));
  const m = { l: 50, r: 14, t: 26, b: 40 };
  const xs = d.series[0].x;
  const yv = d.series.flatMap((s) => [...s.lo, ...s.hi]);
  (d.marks || []).forEach((k) => k.y !== undefined && yv.push(k.y));
  const tk = ticks(Math.min(...yv), Math.max(...yv), 5);
  const lo = Math.min(...yv, tk[0]);
  const hi = Math.max(...yv, tk.at(-1));
  const x0 = xs[0];
  const x1 = xs.at(-1);
  const x = (v) => m.l + ((v - x0) / (x1 - x0 || 1)) * (W - m.l - m.r);
  const y = (v) => H - m.b - ((v - lo) / (hi - lo || 1)) * (H - m.t - m.b);
  legend(root, d.series);
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": d.title }, root);
  tk.forEach((v) => {
    el("line", { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), class: "grid" }, svg);
    el("text", { x: m.l - 6, y: y(v) + 4, class: "tick", "text-anchor": "end" }, svg, fmt(v));
  });
  ticks(x0, x1, W < 520 ? 4 : 7).forEach((v) => el("text", { x: x(v), y: H - m.b + 16, class: "tick", "text-anchor": "middle" }, svg, fmt(v)));
  el("text", { x: (m.l + W - m.r) / 2, y: H - 4, class: "tick", "text-anchor": "middle" }, svg, d.xlabel);
  el("text", { x: 0, y: 10, class: "tick" }, svg, d.ylabel);
  d.series.forEach((s) => {
    const up = s.x.map((v, i) => `${x(v)},${y(s.hi[i])}`);
    const dn = s.x.map((v, i) => `${x(v)},${y(s.lo[i])}`).reverse();
    el("polygon", { points: up.concat(dn).join(" "), fill: color(s.color), class: "band" }, svg);
  });
  (d.marks || []).forEach((k) => {
    if (k.y !== undefined) {
      el("line", { x1: m.l, x2: W - m.r, y1: y(k.y), y2: y(k.y), class: "ref" }, svg);
      el("text", { x: W - m.r, y: y(k.y) - 5, class: "tick", "text-anchor": "end" }, svg, k.label);
    } else {
      el("line", { x1: x(k.x), x2: x(k.x), y1: m.t, y2: H - m.b, class: "ref" }, svg);
      el("text", { x: x(k.x), y: m.t - 8, class: "tick", "text-anchor": "middle" }, svg, k.label);
    }
  });
  d.series.forEach((s) => el("polyline", { points: s.x.map((v, i) => `${x(v)},${y(s.y[i])}`).join(" "), stroke: color(s.color), class: "line" }, svg));
  const cross = el("line", { y1: m.t, y2: H - m.b, class: "cross", visibility: "hidden" }, svg);
  const hit = el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: "transparent" }, svg);
  hit.addEventListener("pointermove", (e) => {
    const box = svg.getBoundingClientRect();
    const v = x0 + ((((e.clientX - box.left) * W) / box.width - m.l) / (W - m.l - m.r)) * (x1 - x0);
    let k = 0;
    xs.forEach((q, i) => Math.abs(q - v) < Math.abs(xs[k] - v) && (k = i));
    cross.setAttribute("x1", x(xs[k]));
    cross.setAttribute("x2", x(xs[k]));
    cross.setAttribute("visibility", "visible");
    showTip(e, [`${d.xlabel} ${fmt(xs[k])}`, ...d.series.map((s) => `${s.name}: ${fmt(s.y[k])} (${fmt(s.lo[k])} to ${fmt(s.hi[k])})`)]);
  });
  hit.addEventListener("pointerleave", () => {
    cross.setAttribute("visibility", "hidden");
    hideTip();
  });
  table(root, [d.xlabel, ...d.series.map((s) => s.name)], xs.map((v, i) => [v, ...d.series.map((s) => s.y[i])]));
}

function heat(root, d) {
  const flat = d.values.flat().filter((v) => v !== null);
  const lo = Math.min(0, ...flat);
  const hi = Math.max(...flat);
  const box = html("div", "scroll", root);
  const t = html("table", "heat", box);
  const cap = html("tr", "", html("thead", "", t));
  html("th", "corner", cap, d.ylabel);
  d.xs.forEach((v) => html("th", "", cap, v));
  const b = html("tbody", "", t);
  d.values.forEach((row, i) => {
    const tr = html("tr", "", b);
    html("th", "", tr, d.ys[i]);
    row.forEach((v, j) => {
      const td = html("td", "", tr, fmt(v));
      const p = v === null ? 0 : (v - lo) / (hi - lo || 1);
      td.style.setProperty("--p", `${Math.round(p * 100)}%`);
      if (p > 0.55) td.classList.add("deep");
      td.addEventListener("pointermove", (e) => showTip(e, [`${d.ylabel}: ${d.ys[i]}`, `${d.xlabel ? d.xlabel + ": " : ""}${d.xs[j]}`, `${fmt(v)} ${d.unit}`]));
      td.addEventListener("pointerleave", hideTip);
    });
  });
  if (d.xlabel) html("p", "xlabel", root, d.xlabel);
}

export function draw(root, d) {
  const body = root.querySelector(".plot") || html("div", "plot", root);
  const open = body.querySelector("details")?.open;
  body.replaceChildren();
  const W = Math.max(280, Math.floor(body.clientWidth || 640));
  if (d.type === "strip") strip(body, d, W);
  else if (d.type === "lines") lineChart(body, d, W);
  else heat(body, d);
  if (open) body.querySelector("details").open = true;
}

document.querySelectorAll("figure[data-chart]").forEach((f) => {
  const d = JSON.parse(f.querySelector("script").textContent);
  let last = 0;
  new ResizeObserver(() => {
    const w = f.clientWidth;
    if (w && w !== last) {
      last = w;
      draw(f, d);
    }
  }).observe(f);
});

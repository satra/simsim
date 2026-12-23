// Filter the elements inside #items. Each carries its values in data-facets.
// Buttons hold several values of one facet (any of them may match), menus hold
// one value each, and different facets must all match. The choice is kept in
// the address, so a filtered view can be shared.
const items = [...document.querySelectorAll("#items [data-facets]")].map((el) => ({ el, has: JSON.parse(el.dataset.facets) }));
const buttons = [...document.querySelectorAll("button[data-facet]")];
const menus = [...document.querySelectorAll("select[data-facet]")];
const shown = document.getElementById("shown");
const clear = document.getElementById("clear");
const noun = document.querySelector("table#items") ? "principles" : "experiments";

const chosen = () => {
  const want = {};
  for (const b of buttons) if (b.getAttribute("aria-pressed") === "true") (want[b.dataset.facet] ||= []).push(b.dataset.value);
  for (const m of menus) if (m.value) want[m.dataset.facet] = [m.value];
  return want;
};
const matches = (has, want, skip) => Object.entries(want).every(([k, v]) => k === skip || v.some((x) => has[k]?.includes(x)));

function apply() {
  const want = chosen();
  let n = 0;
  for (const { el, has } of items) {
    el.hidden = !matches(has, want);
    n += !el.hidden;
  }
  // Numbers and menu entries reflect the other choices.
  for (const b of buttons) {
    const c = items.filter(({ has }) => matches(has, want, b.dataset.facet) && has[b.dataset.facet].includes(b.dataset.value)).length;
    b.querySelector("strong").textContent = c;
  }
  for (const m of menus)
    for (const o of m.options)
      if (o.value) o.disabled = !o.selected && !items.some(({ has }) => matches(has, want, m.dataset.facet) && has[m.dataset.facet].includes(o.value));
  const any = Object.keys(want).length > 0;
  shown.textContent = any ? `${n} of ${items.length} ${noun} shown.` : `All ${items.length} ${noun} shown. Select a category to filter.`;
  if (clear) clear.disabled = !any;
  const q = new URLSearchParams(Object.entries(want).flatMap(([k, v]) => v.map((x) => [k, x]))).toString();
  history.replaceState(null, "", `${location.pathname}${q ? `?${q}` : ""}${location.hash}`);
}

const start = new URLSearchParams(location.search);
for (const b of buttons) {
  b.setAttribute("aria-pressed", start.getAll(b.dataset.facet).includes(b.dataset.value));
  b.addEventListener("click", () => {
    b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
    apply();
  });
}
for (const m of menus) {
  const v = start.get(m.dataset.facet);
  if ([...m.options].some((o) => o.value === v)) m.value = v;
  m.addEventListener("change", apply);
}
clear?.addEventListener("click", () => {
  buttons.forEach((b) => b.setAttribute("aria-pressed", "false"));
  menus.forEach((m) => (m.value = ""));
  apply();
});
document.querySelector(".menus")?.removeAttribute("hidden");
apply();

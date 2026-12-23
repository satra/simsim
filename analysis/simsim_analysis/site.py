"""Build the site into _site/ from results, notes, and Markdown documents."""

from __future__ import annotations

import html
import json
import re
import shutil
from pathlib import Path

import markdown

from .figures import FIGURES
from .stats import analyze

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "_site"
REPO = "https://github.com/satra/simsim"
BADGE = {"supported": ("good", "✓", "Supported"), "not supported": ("bad", "✕", "Not supported"), "unclear": ("mid", "?", "Unclear")}
NAV = [("index.html", "Results"), ("lab.html", "Simulator"), ("log.html", "Log"), ("plan.html", "Plan"), ("principles.html", "Principles")]


def esc(s) -> str:
    return html.escape(str(s))


def md(text: str) -> str:
    out = markdown.markdown(text, extensions=["tables", "fenced_code", "toc", "sane_lists"])
    out = re.sub(r"(<table>.*?</table>)", r'<div class="scroll">\1</div>', out, flags=re.S)
    for src, dst in {"PLAN.md": "plan.html", "LOG.md": "log.html", "docs/principles.md": "principles.html"}.items():
        out = out.replace(f'href="{src}"', f'href="{dst}"')
    return out


def page(name: str, title: str, body: str, script: str = "") -> None:
    nav = "".join(f'<a href="{h}"{" aria-current=page" if h == name else ""}>{t}</a>' for h, t in NAV)
    (OUT / name).write_text(f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title><link rel="stylesheet" href="css/style.css"><link rel="icon" href="icon.svg">
</head><body><header class="top"><a class="brand" href="index.html"><img src="icon.svg" alt="" width="22" height="22">simsim</a><nav>{nav}</nav></header>
<main>{body}</main>
<footer><a href="{REPO}">Code and data</a><span>Every number on this site comes from a file in <code>results/</code>.</span></footer>
{script}</body></html>
""", encoding="utf-8")


def badge(v: str) -> str:
    cls, icon, text = BADGE[v]
    return f'<span class="badge {cls}"><b aria-hidden="true">{icon}</b>{text}</span>'


def n(v, d=2) -> str:
    return f"{v:.{d}f}"


def sentence(p: dict) -> str:
    """One plain sentence for a comparison."""
    if p["kind"] == "families":
        return f"{len(p['passed'])} of {len(p['families'])} matrix families met the criterion."
    if p["kind"] == "meanfield":
        return f"The prediction was within 25% in {p['within']} of {p['big']} cells with more than 30 creatures. In smaller populations that survived, it was too high in {p['over']} of {p['small']} cells."
    return f"{n(p['a'])} against {n(p['b'])}. The difference is {n(p['mean'])} (95% interval {n(p['lo'])} to {n(p['hi'])}). The smallest effect that matters was set at {n(p['smallest'], 1)}."


def figure(spec: dict) -> str:
    data = json.dumps(spec).replace("</", "<\\/")
    note = f"<p class=note>{esc(spec['note'])}</p>" if spec.get("note") else ""
    return f'<figure data-chart><figcaption>{esc(spec["title"])}</figcaption>{note}<div class="plot"></div><script type="application/json">{data}</script></figure>'


def note_for(res: dict) -> tuple[str, bool]:
    """Hand-written reading of a result, and whether it was written for this version."""
    f = ROOT / "notes" / f"{res['id']}.md"
    if not f.exists():
        return "", True
    head, _, text = f.read_text(encoding="utf-8").partition("\n")
    return text.strip(), head.strip() == f"source: {res['source']}"


def experiment_page(res: dict, an: dict) -> None:
    text, current = note_for(res)
    warn = "" if current else '<p class="warn">This reading was written for an earlier run of the experiment. The numbers and charts below are newer.</p>'
    reading = f"<h2>Reading</h2>{warn}{md(text)}" if text else ""
    sec = "".join(f"<tr><td>{esc(s['label'])}</td><td>{n(s['a'])}</td><td>{n(s['b'])}</td><td>{n(s['mean'])}</td><td>{n(s['lo'])} to {n(s['hi'])}</td></tr>" for s in an["secondary"])
    sec = f"<h2>Secondary comparisons</h2><p>Descriptive, with no correction for multiple comparisons.</p><div class=scroll><table><thead><tr><th>Comparison</th><th>First</th><th>Second</th><th>Difference</th><th>95% interval</th></tr></thead><tbody>{sec}</tbody></table></div>" if sec else ""
    ids = ", ".join(f'<a href="principles.html#{i.lower()}">{i}</a>' for i in res["principles"])
    cfg = "".join(f"<tr><td>{esc(k)}</td><td>{esc(json.dumps(v))}</td></tr>" for k, v in res["config"].items())
    ran = res["ran"]
    body = f"""<p class="crumb"><a href="index.html">Results</a> / Stage {res['stage']}</p>
<h1><span class="eid">{res['id']}</span> {esc(res['title'])}</h1>
<p class="lead">{esc(res['question'])}</p>
<section class="verdict">{badge(an['primary']['verdict'])}<p>{esc(sentence(an['primary']))}</p></section>
{reading}
<h2>Results</h2><div class="figs">{''.join(figure(f) for f in FIGURES[res['id']](res, an))}</div>
{sec}
<h2>Design</h2><dl class="design"><dt>Hypothesis</dt><dd>{esc(res['hypothesis'])}</dd><dt>Control</dt><dd>{esc(res['control'])}</dd><dt>Next step rule</dt><dd>{esc(res['rule'])}</dd><dt>Principles</dt><dd>{ids}</dd></dl>
<details><summary>Configuration</summary><div class=scroll><table><tbody>{cfg}</tbody></table></div><p>Ran {ran['date']} ({ran['where']}, {ran['seconds']} s, Node {ran['node']}). Source hash <code>{res['source']}</code>. <a href="{REPO}/blob/main/results/{res['id']}.json">Result file</a>.</p></details>"""
    page(f"{res['id'].lower()}.html", f"{res['id']} {res['title']}", body, '<script type="module" src="js/charts.js"></script>')


def headline(res: dict) -> str:
    text, current = note_for(res)
    first = re.split(r"\n\s*\n", text)[0] if text and current else ""
    return md(first) if first else ""


def build() -> dict:
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    for d in ("js", "css"):
        shutil.copytree(ROOT / "site" / d, OUT / d)
    shutil.copy(ROOT / "site" / "icon.svg", OUT)
    shutil.copytree(ROOT / "engine", OUT / "engine")
    (OUT / ".nojekyll").touch()

    results = [json.loads(f.read_text(encoding="utf-8")) for f in sorted((ROOT / "results").glob("E*.json"))]
    analyses = {r["id"]: analyze(r) for r in results}
    for r in results:
        experiment_page(r, analyses[r["id"]])

    data = OUT / "data"
    data.mkdir()
    champs = {r["id"]: [{"cond": x["cond"], "seed": x["seed"], "genome": x["genome"], "metrics": x["metrics"]} for x in r["rows"] if x.get("genome")] for r in results}
    (data / "champions.json").write_text(json.dumps({k: v for k, v in champs.items() if v}), encoding="utf-8")
    summary = {r["id"]: {"title": r["title"], "source": r["source"], **analyses[r["id"]]} for r in results}
    (data / "summary.json").write_text(json.dumps(summary, indent=1), encoding="utf-8")

    counts = {v: sum(a["primary"]["verdict"] == v for a in analyses.values()) for v in BADGE}
    cards = "".join(f"""<a class="card" href="{r['id'].lower()}.html"><div class="row"><span class="eid">{r['id']}</span>{badge(analyses[r['id']]['primary']['verdict'])}</div>
<h3>{esc(r['title'])}</h3>{headline(r) or '<p>' + esc(r['question']) + '</p>'}</a>""" for r in results)
    score = "".join(f'<div class="stat">{badge(v)}<strong>{c}</strong></div>' for v, c in counts.items())
    page("index.html", "simsim: evolving small nervous systems", f"""
<section class="hero"><div><h1>Evolving small nervous systems</h1>
<p>A genome grows a matrix of connections. A body senses and moves. Energy, competition, and chance decide who persists.</p>
<p><a class="button" href="lab.html">Open the simulator</a></p></div>
<div class="stage"><canvas id="hero" width="720" height="420" aria-label="A live population. Dots are food, and arrows are creatures."></canvas>
<p class="note" id="hero-note">A live population, started from random genomes.</p></div></section>
<h2>Hypotheses tested</h2><div class="stats">{score}</div>
<h2>Experiments</h2><div class="cards">{cards or '<p>No results yet.</p>'}</div>""", '<script type="module" src="js/hero.js"></script>')

    rows = "".join(f"<tr><td><a href='{r['id'].lower()}.html'>{r['id']}</a></td><td>{esc(r['title'])}</td><td>{badge(analyses[r['id']]['primary']['verdict'])}</td><td>{esc(sentence(analyses[r['id']]['primary']))}</td></tr>" for r in results)
    log = (ROOT / "LOG.md").read_text(encoding="utf-8")
    table = f"<h2>Recorded experiments</h2><div class=scroll><table class=wide><thead><tr><th>ID</th><th>Experiment</th><th>Hypothesis</th><th>Result</th></tr></thead><tbody>{rows}</tbody></table></div>"
    page("log.html", "Log", f"<article class='doc'>{md(log).replace('</p>', '</p>' + table, 1)}</article>")
    page("plan.html", "Plan", f"<article class='doc'>{md((ROOT / 'PLAN.md').read_text(encoding='utf-8'))}</article>")
    principles = md((ROOT / "docs" / "principles.md").read_text(encoding="utf-8"))
    principles = re.sub(r'<h3 id="[^"]*">([A-Z]\d+)\.', lambda m: f'<h3 id="{m[1].lower()}">{m[1]}.', principles)
    page("principles.html", "Principles", f"<article class='doc'>{principles}</article>")
    page("lab.html", "Simulator", (ROOT / "site" / "lab.html").read_text(encoding="utf-8"), '<script type="module" src="js/lab.js"></script>')
    return summary


def main() -> None:
    for k, v in build().items():
        print(f"{k} {v['primary']['verdict']:>14}  {v['title']}: {sentence(v['primary'])}")


if __name__ == "__main__":
    main()

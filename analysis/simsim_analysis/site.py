"""Build the site into _site/ from results, notes, and Markdown documents."""

from __future__ import annotations

import hashlib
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
BADGE = {"supported": ("good", "✓", "Supported"), "not supported": ("bad", "✕", "Not supported"), "unclear": ("mid", "?", "Unclear"), "set aside": ("aside", "!", "Set aside")}
STAGES = {0: "Before neurons", 1: "Regimes", 2: "Forage", 3: "Price", 4: "Learn and remember", 5: "Sense", 6: "Compete", 7: "Move"}
STATES = {
    "agrees": ("good", "✓", "Agrees", "An experiment varied it, and the result agrees."),
    "partial": ("mid", "±", "Partial", "Only part of it was tested, or results point both ways."),
    "disagrees": ("bad", "✕", "Disagrees", "An experiment varied it, and the result does not agree."),
    "not needed": ("mid", "0", "Not needed", "Lineages that evolved without it did as well, so these worlds give it no work."),
    "built in": ("aside", "=", "Built in", "The model assumes it, so no result speaks for or against it."),
    "not tested": ("none", "–", "Not tested", "The model leaves it out, or no experiment measured it."),
}
LAB = ("E02", "E10", "E11", "E13", "E16", "E21", "E22", "E26", "E27", "E31", "E36", "E38", "E41", "E43")  # champions that the simulator offers
LAB_PART = {"E27": ("beside, without", 54), "E31": ("growing body", None)}  # only these groups, and only the first genes
NAV = [("index.html", "Results"), ("lab.html", "Simulator"), ("log.html", "Log"), ("plan.html", "Plan"), ("assumptions.html", "Assumptions"), ("principles.html", "Principles")]


def esc(s) -> str:
    return html.escape(str(s))


def md(text: str) -> str:
    out = markdown.markdown(text, extensions=["tables", "fenced_code", "toc", "sane_lists"])
    out = re.sub(r"(<table>.*?</table>)", r'<div class="scroll">\1</div>', out, flags=re.S)
    for src, dst in {"PLAN.md": "plan.html", "LOG.md": "log.html", "docs/principles.md": "principles.html", "docs/assumptions.md": "assumptions.html"}.items():
        out = out.replace(f'href="{src}"', f'href="{dst}"')
    return out


def stamp() -> None:
    """Put a mark of the content on every script, style, and data address.

    Browsers keep files for some minutes. Without the mark, a returning visitor
    could get a new page with an old script.
    """
    files = sorted(f for d in ("js", "css", "engine", "data") for f in (OUT / d).rglob("*") if f.is_file())
    v = hashlib.sha256(b"".join(f.read_bytes() for f in files)).hexdigest()[:10]
    for f in [*files, *OUT.glob("*.html")]:
        if f.suffix not in (".js", ".html"):
            continue
        text = f.read_text(encoding="utf-8")
        text = re.sub(r'((?:from|import) "\.{1,2}/[\w./-]+\.js|fetch\("data/[\w-]+\.json)(?=")', rf"\1?v={v}", text)
        if f.suffix == ".html":
            text = re.sub(r'((?:src="js|href="css)/[\w-]+\.(?:js|css))(?=")', rf"\1?v={v}", text)
        f.write_text(text, encoding="utf-8")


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


def note_for(res: dict) -> dict:
    """Hand-written reading of a result.

    The file starts with header lines: `source:` names the version of the
    experiment it was written for, and `set-aside:` gives the reason when a
    fault in the method means that the verdict should not be used.
    """
    f = ROOT / "notes" / f"{res['id']}.md"
    if not f.exists():
        return {"text": "", "current": True, "aside": None}
    lines = f.read_text(encoding="utf-8").splitlines()
    head = {}
    while lines and re.match(r"^(source|set-aside): ", lines[0]):
        k, _, v = lines.pop(0).partition(": ")
        head[k] = v.strip()
    return {"text": "\n".join(lines).strip(), "current": head.get("source") == res["source"], "aside": head.get("set-aside")}


def standing(res: dict, an: dict) -> str:
    """The verdict to show: the computed one, unless the result is set aside."""
    note = note_for(res)
    return "set aside" if note["aside"] and note["current"] else an["primary"]["verdict"]


def experiment_page(res: dict, an: dict) -> None:
    note = note_for(res)
    text, current = note["text"], note["current"]
    status = standing(res, an)
    aside = f"<p class='warn'><strong>Set aside.</strong> {esc(note['aside'])} The computed verdict was: {an['primary']['verdict']}.</p>" if status == "set aside" else ""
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
<section class="verdict">{badge(status)}<p>{esc(sentence(an['primary']))}</p></section>{aside}
{reading}
<h2>Results</h2><div class="figs">{''.join(figure(f) for f in FIGURES[res['id']](res, an))}</div>
{sec}
<h2>Design</h2><dl class="design"><dt>Hypothesis</dt><dd>{esc(res['hypothesis'])}</dd><dt>Control</dt><dd>{esc(res['control'])}</dd><dt>Next step rule</dt><dd>{esc(res['rule'])}</dd><dt>Principles</dt><dd>{ids}</dd></dl>
<details><summary>Configuration</summary><div class=scroll><table><tbody>{cfg}</tbody></table></div><p>Ran {ran['date']} ({ran['where']}, {ran['seconds']} s, Node {ran['node']}). Source hash <code>{res['source']}</code>. <a href="{REPO}/blob/main/results/{res['id']}.json">Result file</a>.</p></details>"""
    page(f"{res['id'].lower()}.html", f"{res['id']} {res['title']}", body, '<script type="module" src="js/charts.js"></script>')


def facets(res: dict, status: str) -> dict:
    """Values that a visitor can filter by. World and growth rule are in notes/facets.json."""
    own = json.loads((ROOT / "notes" / "facets.json").read_text(encoding="utf-8")).get(res["id"], {})
    return {"verdict": [status], "stage": [f"{res['stage']}. {STAGES[res['stage']]}"], "world": own.get("world", []), "growth": own.get("growth", []), "principle": res["principles"]}


def principle_names() -> dict:
    text = (ROOT / "docs" / "principles.md").read_text(encoding="utf-8")
    return dict(re.findall(r"^### ([A-Z]\d+)\. (.+)$", text, flags=re.M))


def filters(items: list[dict], counts: dict) -> str:
    """Verdict buttons and facet menus. A small script makes them work."""
    names = principle_names()
    score = "".join(f'<button type="button" class="stat" data-facet="verdict" data-value="{v}" aria-pressed="false">{badge(v)}<strong>{c}</strong></button>' for v, c in counts.items())
    menus = ""
    for key, label in (("stage", "Stage"), ("world", "World"), ("growth", "Growth rule"), ("principle", "Principle")):
        values = sorted({v for i in items for v in i[key]})
        if key == "principle":
            values.sort(key=list(names).index)
        opts = "".join(f'<option value="{esc(v)}">{esc(f"{v}. {names[v]}" if key == "principle" else v)}</option>' for v in values)
        menus += f'<label>{label}<select data-facet="{key}"><option value="">All</option>{opts}</select></label>'
    return f"""<div class="stats" role="group" aria-label="Verdict">{score}</div>
<div class="menus" hidden>{menus}<button type="button" id="clear">Clear</button></div>
<p class="note" id="shown" role="status"></p>"""


def evidence(standings: dict) -> str:
    """Table of all principles, with the state of the evidence from simsim."""
    data = json.loads((ROOT / "notes" / "evidence.json").read_text(encoding="utf-8"))
    names = principle_names()
    counts = {k: sum(d["state"] == k for d in data.values()) for k in STATES}
    key = "".join(f'<button type="button" class="stat" data-facet="state" data-value="{k}" aria-pressed="false">{mark(k)}<strong>{c}</strong></button>' for k, c in counts.items())
    rows = ""
    for i, name in names.items():
        d = data[i]
        by = ", ".join(f'<a href="{e.lower()}.html">{e}</a>' for e in d.get("by", [])) or "None"
        item = {"state": [d["state"]], "group": [i[0]]}
        rows += f"<tr data-facets='{esc(json.dumps(item))}'><td><a href='#{i.lower()}'>{i}</a></td><td>{esc(name)}</td><td>{mark(d['state'])}</td><td>{esc(d['text'])}</td><td>{by}</td></tr>"
    lines = "".join(f"<li><strong>{v[2]}.</strong> {v[3]}</li>" for v in STATES.values())
    return f"""<h1>Principles</h1><p class="lead">The state of each of the {len(names)} principles after {len(standings)} experiments. A small model can agree with a principle without showing that real nervous systems follow it.</p>
<div class="stats" role="group" aria-label="State">{key}</div><p class="note" id="shown" role="status"></p>
<ul class="note">{lines}</ul>
<div class="scroll"><table class="wide" id="items"><thead><tr><th>ID</th><th>Principle</th><th>State</th><th>Finding</th><th>Experiments</th></tr></thead><tbody>{rows}</tbody></table></div>"""


def mark(state: str) -> str:
    cls, icon, text, _ = STATES[state]
    return f'<span class="badge {cls}"><b aria-hidden="true">{icon}</b>{text}</span>'


def headline(res: dict) -> str:
    note = note_for(res)
    first = re.split(r"\n\s*\n", note["text"])[0] if note["current"] else ""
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
    champs = {r["id"]: [{**({"kind": x["kind"]} if "kind" in x else {}), "cond": x["cond"], "seed": x["seed"], "genome": x["genome"][: LAB_PART.get(r["id"], ("", None))[1]], "metrics": x["metrics"]} for x in r["rows"] if x.get("genome") and x["cond"].startswith(LAB_PART.get(r["id"], ("",))[0])] for r in results if r["id"] in LAB}
    champs["E34"] = [{"cond": x["cond"], "seed": x["seed"], **e} for r in results if r["id"] == "E34" for x in r["rows"] for e in x["examples"] if e]
    (data / "champions.json").write_text(json.dumps({k: v for k, v in champs.items() if v}), encoding="utf-8")
    summary = {r["id"]: {"title": r["title"], "source": r["source"], "standing": standing(r, analyses[r["id"]]), **analyses[r["id"]]} for r in results}
    (data / "summary.json").write_text(json.dumps(summary, indent=1), encoding="utf-8")

    counts = {v: sum(standing(r, analyses[r["id"]]) == v for r in results) for v in BADGE}
    items = {r["id"]: facets(r, standing(r, analyses[r["id"]])) for r in results}
    cards = "".join(f"""<a class="card" data-facets='{esc(json.dumps(items[r['id']]))}' href="{r['id'].lower()}.html"><div class="row"><span class="eid">{r['id']}</span>{badge(standing(r, analyses[r['id']]))}</div>
<h3>{esc(r['title'])}</h3>{headline(r) or '<p>' + esc(r['question']) + '</p>'}</a>""" for r in results)
    page("index.html", "simsim: evolving small nervous systems", f"""
<section class="hero"><div><h1>Evolving small nervous systems</h1>
<p>A genome grows a matrix of connections. A body senses and moves. Energy, competition, and chance decide who persists.</p>
<p><a class="button" href="lab.html">Open the simulator</a></p></div>
<div class="stage"><canvas id="hero" width="720" height="420" aria-label="A live population. Dots are food, and arrows are creatures."></canvas>
<p class="note" id="hero-note">A live population, started from random genomes.</p></div></section>
<h2>Hypotheses tested</h2>{filters(list(items.values()), counts)}<p class=note>Set aside means that a fault in the method was found afterward, so the verdict should not be used. The page of each experiment says why.</p>
<h2>Experiments</h2><div class="cards" id="items">{cards or '<p>No results yet.</p>'}</div>""", '<script type="module" src="js/hero.js"></script><script type="module" src="js/filter.js"></script>')

    rows = "".join(f"<tr><td><a href='{r['id'].lower()}.html'>{r['id']}</a></td><td>{esc(r['title'])}</td><td>{badge(standing(r, analyses[r['id']]))}</td><td>{esc(sentence(analyses[r['id']]['primary']))}</td></tr>" for r in results)
    log = (ROOT / "LOG.md").read_text(encoding="utf-8")
    table = f"<h2>Recorded experiments</h2><div class=scroll><table class=wide><thead><tr><th>ID</th><th>Experiment</th><th>Hypothesis</th><th>Result</th></tr></thead><tbody>{rows}</tbody></table></div>"
    page("log.html", "Log", f"<article class='doc'>{md(log).replace('</p>', '</p>' + table, 1)}</article>")
    page("plan.html", "Plan", f"<article class='doc'>{md((ROOT / 'PLAN.md').read_text(encoding='utf-8'))}</article>")
    page("assumptions.html", "Assumptions", f"<article class='doc'>{md((ROOT / 'docs' / 'assumptions.md').read_text(encoding='utf-8'))}</article>")
    principles = md((ROOT / "docs" / "principles.md").read_text(encoding="utf-8"))
    principles = re.sub(r'<h3 id="[^"]*">([A-Z]\d+)\.', lambda m: f'<h3 id="{m[1].lower()}">{m[1]}.', principles)
    table = evidence({r["id"]: standing(r, analyses[r["id"]]) for r in results})
    page("principles.html", "Principles", f"{table}<article class='doc'><h2>Reference</h2>{principles.replace('<h1', '<h3', 1).replace('</h1>', '</h3>', 1)}</article>", '<script type="module" src="js/filter.js"></script>')
    page("lab.html", "Simulator", (ROOT / "site" / "lab.html").read_text(encoding="utf-8"), '<script type="module" src="js/lab.js"></script>')
    stamp()
    return summary


def main() -> None:
    for k, v in build().items():
        print(f"{k} {v['standing']:>14}  {v['title']}: {sentence(v['primary'])}")


if __name__ == "__main__":
    main()

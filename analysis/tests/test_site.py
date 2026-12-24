import json
import re

from simsim_analysis.site import OUT, ROOT, STAGES, STATES, build, principle_names


def test_every_experiment_has_facets():
    facets = json.loads((ROOT / "notes" / "facets.json").read_text())
    for f in (ROOT / "results").glob("E*.json"):
        r = json.loads(f.read_text())
        assert set(facets[r["id"]]) == {"world", "growth"}
        assert r["stage"] in STAGES
        assert set(r["principles"]) <= set(principle_names())


def test_evidence_covers_every_principle_and_cites_usable_results():
    data = json.loads((ROOT / "notes" / "evidence.json").read_text())
    assert list(data) == list(principle_names())
    for k, d in data.items():
        assert d["state"] in STATES
        assert ("by" in d) == (d["state"] in ("agrees", "partial", "disagrees", "not needed")), k
        for e in d.get("by", []):
            note = ROOT / "notes" / f"{e}.md"
            assert "set-aside:" not in note.read_text(), f"{k} cites {e}, which is set aside"


def test_every_script_address_carries_the_mark_of_the_content():
    build()
    marks = set()
    for f in [*OUT.glob("*.html"), *OUT.glob("js/*.js"), *OUT.glob("engine/*.js")]:
        text = f.read_text()
        assert not re.search(r'(?:from|import) "\.[^"?]*"|src="js[^"?]*"|href="css[^"?]*"', text), f.name
        marks |= set(re.findall(r"\?v=(\w+)\"", text))
    assert len(marks) == 1

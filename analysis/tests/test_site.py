import json

from simsim_analysis.site import ROOT, STAGES, STATES, principle_names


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

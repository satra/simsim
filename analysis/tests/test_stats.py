import numpy as np

from simsim_analysis.stats import compare, paired, verdict


def test_verdicts():
    assert verdict(paired([5, 6, 7, 5], [1, 2, 1, 1]), 2) == "supported"
    assert verdict(paired([1, 1, 1.1, 0.9], [1, 1.1, 1, 1]), 2) == "not supported"
    assert verdict(paired([0, 8, 0, 9], [1, 1, 1, 1]), 2) == "unclear"


def test_interval_covers_the_mean_about_95_percent_of_the_time():
    rng = np.random.default_rng(1)
    hits = 0
    for k in range(200):
        r = paired(rng.normal(1, 1, 30), np.zeros(30), seed=k)
        hits += r["lo"] < 1 < r["hi"]
    assert 0.88 < hits / 200 <= 1


def test_within_averages_repeated_rows_of_a_seed():
    rows = [{"cond": c, "seed": s, "metrics": {"a": s + c, "b": s}} for s in (1, 2) for c in (1, 3)]
    out = compare(rows, {"kind": "within", "a": "a", "b": "b", "min": 0})
    assert out["mean"] == 2 and out["n"] == 2


def test_mean_field_recovers_its_own_prediction():
    rows = []
    for f in (1, 4):
        for d in (0, 0.01):
            n = f / (0.1 + d * 3)
            rows.append({"food": f, "del": d, "seed": 1, "metrics": {"alive": 1, "n": n, "store": 3, "cost": f / n - d * 3}})
    out = compare(rows, {"kind": "meanfield", "ref": [4, 0.01], "tolerance": 0.25, "minN": 9, "share": 0.8})
    assert out["share"] == 1 and out["verdict"] == "supported"

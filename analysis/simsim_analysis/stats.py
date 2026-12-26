"""Verdicts from results. The unit of analysis is one evolutionary run (a seed)."""

from __future__ import annotations

import numpy as np

N_BOOT = 10_000


def interval(values: np.ndarray, rng: np.random.Generator) -> tuple[float, float]:
    """95% percentile bootstrap interval of the mean."""
    idx = rng.integers(0, len(values), (N_BOOT, len(values)))
    lo, hi = np.percentile(values[idx].mean(axis=1), [2.5, 97.5])
    return float(lo), float(hi)


def paired(a, b, seed=0) -> dict:
    d = np.asarray(a, float) - np.asarray(b, float)
    lo, hi = interval(d, np.random.default_rng(seed))
    return {"mean": float(d.mean()), "lo": lo, "hi": hi, "n": len(d), "wins": int((d > 0).sum())}


def unpaired(a, b, seed=0) -> dict:
    a, b = np.asarray(a, float), np.asarray(b, float)
    rng = np.random.default_rng(seed)
    ma = a[rng.integers(0, len(a), (N_BOOT, len(a)))].mean(axis=1)
    mb = b[rng.integers(0, len(b), (N_BOOT, len(b)))].mean(axis=1)
    lo, hi = np.percentile(ma - mb, [2.5, 97.5])
    return {"mean": float(a.mean() - b.mean()), "lo": float(lo), "hi": float(hi), "n": [len(a), len(b)]}


def verdict(effect: dict, smallest: float) -> str:
    """The rule stated in PLAN.md."""
    if effect["lo"] > 0 and effect["mean"] >= smallest:
        return "supported"
    if effect["hi"] < smallest or effect["hi"] <= 0:
        return "not supported"
    return "unclear"


def column(rows, metric, cond=None):
    return [r["metrics"][metric] for r in rows if cond is None or r["cond"] == cond]


def compare(rows: list[dict], spec: dict) -> dict:
    """Evaluate one comparison from an experiment file."""
    kind = spec["kind"]
    if kind == "within":
        # Average repeated rows of the same seed first (E05 has five senses per seed).
        chosen = [r for r in rows if spec.get("cond") in (None, r["cond"])]
        # A seed counts only where both sides could be measured.
        missing = {r["seed"] for r in chosen if None in (r["metrics"][spec["a"]], r["metrics"][spec["b"]])}
        seeds = sorted({r["seed"] for r in chosen} - missing)
        by = lambda m: [np.mean([r["metrics"][m] for r in chosen if r["seed"] == s]) for s in seeds]
        out = paired(by(spec["a"]), by(spec["b"]))
        out |= {"a": float(np.mean(by(spec["a"]))), "b": float(np.mean(by(spec["b"])))}
    elif kind == "between":
        a, b = column(rows, spec["metric"], spec["a"]), column(rows, spec["metric"], spec["b"])
        out = unpaired(a, b) | {"a": float(np.mean(a)), "b": float(np.mean(b))}
    elif kind == "families":
        fams = list(dict.fromkeys(r["cond"] for r in rows))
        means = {f: float(np.mean(column(rows, spec["metric"], f))) for f in fams}
        passed = [f for f in fams if means[f] >= spec["min"]]
        ok = len(passed) >= spec["need"]
        return {"kind": kind, "families": means, "passed": passed, "verdict": "supported" if ok else "not supported"}
    elif kind == "meanfield":
        return mean_field(rows, spec)
    else:
        raise ValueError(kind)
    return out | {"kind": kind, "smallest": spec["min"], "verdict": verdict(out, spec["min"])}


def mean_field(rows: list[dict], spec: dict) -> dict:
    """N = F v / (c + d e), with c and e taken from one reference cell and v = 1."""
    food, deletion = spec["ref"]
    ref = [r["metrics"] for r in rows if r["food"] == food and r["del"] == deletion and r["metrics"]["alive"]]
    cost = float(np.mean([m["cost"] for m in ref]))
    store = float(np.mean([m["store"] for m in ref]))
    cells = []
    for f in sorted({r["food"] for r in rows}):
        for d in sorted({r["del"] for r in rows}):
            ms = [r["metrics"] for r in rows if r["food"] == f and r["del"] == d]
            cells.append({
                "food": f, "del": d,
                "alive": float(np.mean([m["alive"] for m in ms])),
                "n": float(np.mean([m["n"] for m in ms])),
                "survivors": float(np.mean([m["n"] for m in ms if m["alive"]])) if any(m["alive"] for m in ms) else None,
                "predicted": f / (cost + d * store),
                "reference": f == food and d == deletion,
            })
    for c in cells:
        c["error"] = (c["predicted"] - c["n"]) / c["n"] if c["n"] else None
    big = [c for c in cells if c["n"] > spec["minN"] and not c["reference"]]
    within = [c for c in big if abs(c["error"]) <= spec["tolerance"]]
    small = [c for c in cells if 0 < c["n"] <= spec["minN"]]
    share = len(within) / len(big) if big else 0.0
    return {
        "kind": "meanfield", "cost": cost, "store": store, "cells": cells, "share": share,
        "big": len(big), "within": len(within), "small": len(small),
        "over": sum(c["error"] > 0 for c in small),
        "verdict": "supported" if share >= spec["share"] else "not supported",
    }


def analyze(result: dict) -> dict:
    rows = result["rows"]
    return {
        "primary": compare(rows, result["primary"]),
        "secondary": [compare(rows, s) | {"label": s["label"]} for s in result.get("secondary", [])],
    }

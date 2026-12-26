"""Chart specifications for each experiment, drawn in the browser by charts.js."""

from __future__ import annotations

import math

import numpy as np

from .stats import interval


def r(v, d=3):
    return None if v is None or not np.isfinite(v) else round(float(v), d)


def col(rows, metric, cond=None):
    return [x["metrics"][metric] for x in rows if cond in (None, x["cond"]) and metric in x["metrics"]]


def group(label, values, color=0):
    v = np.asarray(values, float)
    lo, hi = interval(v, np.random.default_rng(0))
    return {"label": label, "values": [r(x) for x in v], "mean": r(v.mean()), "lo": r(lo), "hi": r(hi), "color": color}


def strip(title, unit, groups, note=""):
    return {"type": "strip", "title": title, "unit": unit, "groups": groups, "note": note}


def line(name, x, ys, color):
    ys = np.asarray(ys, float)
    lo, hi = zip(*(interval(ys[:, i], np.random.default_rng(i)) for i in range(ys.shape[1])))
    return {"name": name, "x": [r(v) for v in x], "y": [r(v) for v in ys.mean(axis=0)], "lo": [r(v) for v in lo], "hi": [r(v) for v in hi], "color": color}


def lines(title, xlabel, ylabel, series, note="", marks=()):
    return {"type": "lines", "title": title, "xlabel": xlabel, "ylabel": ylabel, "series": series, "note": note, "marks": list(marks)}


def history(rows, conds, title, ylabel, labels, k=0):
    s = []
    for i, c in enumerate(conds):
        h = [[p[k] for p in x["history"]] for x in rows if x["cond"] == c]
        s.append(line(labels[i], range(len(h[0])), h, i))
    return lines(title, "Generation", ylabel, s)


FAMILY = {
    "dense": "All connected", "sparse": "10% connected", "dale": "Excitatory and inhibitory",
    "symmetric": "Symmetric", "modular": "Four modules", "ring": "Ring with shortcuts",
}


def e01(res, _):
    rows, g = res["rows"], res["config"]["couplings"]
    pick = lambda key: [line(FAMILY[f], g, [[p[key] for p in x["curve"]] for x in rows if x["cond"] == f], i) for i, f in enumerate(FAMILY)]
    return [
        lines("Memory capacity by coupling", "Coupling", "Past inputs remembered", pick("memory")),
        lines("Largest Lyapunov exponent by coupling", "Coupling", "Exponent (per time constant)", pick("lyapunov"),
              marks=[{"y": 0, "label": "0: edge of stability"}]),
    ]


def e02(res, _):
    rows = res["rows"]
    g = lambda m: col(rows, m, "grown")
    return [
        strip("Items gathered per life", "items", [
            group("Grown wiring, evolved", g("evolved")), group("Listed wiring, evolved", col(rows, "evolved", "listed"), 1),
            group("Senders redrawn", g("rewired"), 7), group("Light removed", g("blind"), 7),
            group("Genome shuffled", g("shuffled"), 7), group("Random genome", g("random"), 7)],
            "Each dot is one evolutionary run. Gray rows are controls for grown wiring."),
        history(rows, ["grown", "listed"], "Best creature in each generation", "Energy gathered minus spent", ["Grown wiring", "Listed wiring"]),
        strip("Synapses in the champion", "synapses", [group("Grown wiring", g("synapses")), group("Listed wiring", col(rows, "synapses", "listed"), 1)]),
    ]


def e03(res, _):
    rows = res["rows"]
    two = lambda m: [group("Price from the start", col(rows, m, "early"), 1), group("Price from halfway", col(rows, m, "late"))]
    return [strip("Distance traveled in 8 s", "m", two("path")), strip("Synapses in the champion", "synapses", two("synapses")),
            strip("Energy used in 8 s", "energy units", two("spent"))]


def e04(res, _):
    rows = res["rows"]
    trials = res["config"]["trials"]
    s = [line(n, range(1, trials + 1), [x["byTrial"] for x in rows if x["cond"] == c], i) for i, (c, n) in enumerate([("plastic", "Plastic lineages"), ("fixed", "Fixed lineages")])]
    return [
        lines("Score by trial", "Trial", "Mean score (-1 to 1)", s, "The meaning of the cues swaps after trial 16.", [{"x": trials / 2 + 0.5, "label": "Swap"}]),
        strip("Score per life", "score", [
            group("Plastic lineages", col(rows, "intact", "plastic")), group("  plasticity switched off", col(rows, "frozen", "plastic"), 7),
            group("  taste scrambled", col(rows, "scrambled", "plastic"), 7),
            group("Fixed lineages", col(rows, "intact", "fixed"), 1), group("  taste scrambled", col(rows, "scrambled", "fixed"), 7)],
            "Zero is the best possible score for any fixed response."),
    ]


ARMS = [("open", "Descendants, senses free"), ("held", "Descendants, senses held"), ("fresh", "Fresh start")]


def e05(res, _):
    rows = res["rows"]
    senses = list(dict.fromkeys(x["cond"] for x in rows))
    curves = [line(n, range(1, len(rows[0]["curves"][a]) + 1), [x["curves"][a] for x in rows], i) for i, (a, n) in enumerate(ARMS)]
    return [
        lines("Best creature after food changes from light to another signal", "Generations after the change", "Energy gathered minus spent", curves,
              "Averaged over five new signals and all seeds."),
        {"type": "heat", "title": "Items gathered at the end, by new signal", "xs": [n for _, n in ARMS], "ys": [s.capitalize() for s in senses],
         "values": [[r(np.mean(col(rows, a, s)), 2) for a, _ in ARMS] for s in senses], "xlabel": "", "ylabel": "New signal", "unit": "items"},
        lines("Sensitivity to the new signal", "Generations after the change", "Log of mean sensitivity",
              [line(s.capitalize(), range(1, len(rows[0]["gains"]) + 1), [x["gains"] for x in rows if x["cond"] == s], i) for i, s in enumerate(senses)],
              "Descendants with free senses."),
    ]


def e06(res, an):
    cells = an["primary"]["cells"]
    foods, dels = sorted({c["food"] for c in cells}), sorted({c["del"] for c in cells})
    at = {(c["food"], c["del"]): c for c in cells}
    grid = lambda f: [[f(at[(fo, d)]) for d in dels] for fo in reversed(foods)]
    base = {"type": "heat", "xs": [f"{d:g}" for d in dels], "ys": [f"{f:g}" for f in reversed(foods)], "xlabel": "Chance of random deletion, per second", "ylabel": "Food per second"}
    return [
        base | {"title": "Share of populations alive after 500 s", "values": grid(lambda c: r(c["alive"], 2)), "unit": "share"},
        base | {"title": "Creatures observed", "values": grid(lambda c: r(c["n"], 0)), "unit": "creatures", "note": "Populations that died out count as zero."},
        base | {"title": "Creatures observed, survivors only", "values": grid(lambda c: r(c["survivors"], 0)), "unit": "creatures",
                "note": "Leaves out populations that died out."},
        base | {"title": "Creatures predicted by the energy balance", "values": grid(lambda c: r(c["predicted"], 0)), "unit": "creatures",
                "note": "Calibrated in the cell with food 4 and deletion 0.01."},
    ]


def e07(res, _):
    rows = res["rows"]
    t = [p["t"] for p in rows[0]["series"]]
    s = lambda k: [[p[k] for p in x["series"]] for x in rows]
    return [
        lines("Foraging ability over time", "Simulated seconds", "Items in a standard test", [line("Living population", t, s("living"), 0), line("Neutral shadow", t, s("shadow"), 1)]),
        strip("Foraging ability at the end", "items", [group("Living population", col(rows, "living")), group("Neutral shadow", col(rows, "shadow"), 1)]),
        lines("Synapses per creature", "Simulated seconds", "Synapses", [line("Living population", t, s("synapses"), 0)]),
    ]


def e08(res, _):
    rows = res["rows"]
    c = lambda m: col(rows, m)
    return [
        strip("Distance traveled in 8 s", "m", [
            group("Evolved", c("path")), group("Every sense cut", c("pathCut"), 7), group("Genome shuffled", c("pathShuffled"), 7),
            group("Half gravity", c("pathHalfG"), 7), group("Double gravity", c("pathDoubleG"), 7)]),
        strip("Ground gained on the light in 8 s", "m", [
            group("Evolved", c("progress")), group("Light removed", c("progressBlind"), 7), group("Gravity sense removed", c("progressNoGravitySense"), 7),
            group("Foot sense removed", c("progressNoFeet"), 7), group("Every sense cut", c("progressCut"), 7)]),
        history(rows, ["evolved"], "Best creature in each generation", "Fitness", ["Evolved"]),
    ]


def e09(res, _):
    rows = res["rows"]
    return [
        strip("Score with two pairs of cues", "score", [
            group("Plastic lineages", col(rows, "two", "plastic")), group("  plasticity switched off", col(rows, "frozen", "plastic"), 7),
            group("  taste scrambled", col(rows, "scrambled", "plastic"), 7),
            group("Fixed lineages", col(rows, "two", "fixed"), 1), group("  taste scrambled", col(rows, "scrambled", "fixed"), 7)]),
        history(rows, ["plastic", "fixed"], "Best creature in each generation", "Fitness", ["Plastic", "Fixed"]) | {"marks": [{"x": res["config"]["pre"] - 0.5, "label": "Second pair added"}]},
    ]


def e10(res, _):
    rows = res["rows"]
    deg = [a * 57.2958 for a in res["config"]["angles"]]
    return [
        strip("Ground gained on the light in 8 s", "m", [group("With sight", col(rows, "see")), group("Light removed", col(rows, "blind"), 7), group("With sight, weaker side", col(rows, "worstSide"))]),
        lines("Ground gained by starting angle", "Angle of the light from the heading (degrees)", "Meters", [line("With sight", deg, [x["see"] for x in rows], 0), line("Light removed", deg, [x["blind"] for x in rows], 1)]),
        history(rows, ["evolved"], "Best creature in each generation", "Fitness", ["Evolved"]) | {"marks": [{"x": res["config"]["gait"] - 0.5, "label": "Angles widen"}]},
    ]


MIRROR = [("both", "Mirrored cells and crossing rule"), ("fold", "Mirrored cells only"), ("crossing", "Crossing rule only"), ("neither", "Neither (as in E02)")]


def e11(res, _):
    rows = res["rows"]
    g = []
    for i, (c, name) in enumerate(MIRROR):
        g += [group(name, col(rows, "evolved", c), i), group("  light removed", col(rows, "blind", c), 7)]
    return [
        strip("Items gathered per life", "items", g),
        history(rows, [c for c, _ in MIRROR], "Best creature in each generation", "Energy gathered minus spent", [n for _, n in MIRROR]),
        strip("Synapses in the champion", "synapses", [group(n, col(rows, "synapses", c), i) for i, (c, n) in enumerate(MIRROR)]),
    ]


def e12(res, an):
    rows = res["rows"]
    first = [r for r in rows if r["cond"] == rows[0]["cond"]]
    return [strip("Ancestors in the light world", "items", [group("Intact", col(first, "ancestorLight")), group("Light removed", col(first, "ancestorBlind"), 7)])] + e05(res, an)


def e13(res, _):
    rows = res["rows"]
    m = lambda k: col(rows, k, "mirrored")
    return [
        strip("Ground gained on the light in 8 s", "m", [
            group("Mirrored growth", m("progress")), group("  light removed", m("progressBlind"), 7), group("  gravity sense removed", m("progressNoGravitySense"), 7),
            group("  foot sense removed", m("progressNoFeet"), 7), group("  half gravity", m("progressHalfG"), 7), group("  double gravity", m("progressDoubleG"), 7),
            group("Plain growth", col(rows, "progress", "plain"), 1), group("  light removed", col(rows, "progressBlind", "plain"), 7)]),
        strip("Distance traveled in 8 s", "m", [group("Mirrored growth", m("path")), group("Plain growth", col(rows, "path", "plain"), 1)]),
        history(rows, ["mirrored", "plain"], "Best creature in each generation", "Fitness", ["Mirrored growth", "Plain growth"]),
    ]


def e15(res, _):
    rows = res["rows"]
    t = [p["t"] for p in rows[0]["series"]]
    s = lambda c, k: [[p[k] for p in x["series"]] for x in rows if x["cond"] == c]
    return [
        lines("Foraging ability over time", "Simulated seconds", "Items in a standard test", [line("Mirrored growth", t, s("mirrored", "living"), 0), line("Plain growth", t, s("plain", "living"), 1)]),
        strip("Foraging ability at the end", "items", [
            group("Mirrored growth", col(rows, "living", "mirrored")), group("  neutral shadow", col(rows, "shadow", "mirrored"), 7),
            group("Plain growth", col(rows, "living", "plain"), 1), group("  neutral shadow", col(rows, "shadow", "plain"), 7)]),
    ]


def e16(res, _):
    rows = res["rows"]
    g = []
    for i, (c, name) in enumerate([("mirrored", "Mirrored growth"), ("plain", "Plain growth")]):
        g += [group(name, col(rows, "progress", c), i), group("  light removed", col(rows, "progressBlind", c), 7), group("  step of 0.02 s", col(rows, "progressCoarse", c), 7)]
    return [
        strip("Ground gained on the light in 8 s", "m", g, "Tested at a step of 0.0025 s unless noted."),
        strip("Distance traveled in 8 s", "m", [group("Mirrored growth", col(rows, "path", "mirrored")), group("Plain growth", col(rows, "path", "plain"), 1)]),
        history(rows, ["mirrored", "plain"], "Best creature in each generation", "Fitness", ["Mirrored growth", "Plain growth"]),
    ]


STORES = [("no_activity", "  activity erased"), ("no_fatigue", "  fatigue erased"), ("no_cells", "  change in cells erased"), ("no_synapses", "  synaptic change erased")]
STORE_ARMS = [("fixed", "Neither lasting store"), ("cells", "Lasting change in cells"), ("synapses", "Lasting change in synapses"), ("both", "Both lasting stores")]


def e17(res, _):
    rows = res["rows"]
    figs = []
    for i, (c, name) in enumerate(reversed(STORE_ARMS)):
        g = [group("Intact", col(rows, "intact", c), 3 - i)] + [group(n.strip().capitalize(), col(rows, k, c), 7) for k, n in STORES] + [group("Taste scrambled", col(rows, "scrambled", c), 7)]
        figs.append(strip(name, "score", g, "The store is erased before every trial. A fall shows that the memory was there." if i == 0 else ""))
    sec = [p[0] for p in rows[0]["keep"]]
    keep = [line(n, sec, [[p[1] for p in x["keep"]] for x in rows if x["cond"] == c], i) for i, (c, n) in enumerate(STORE_ARMS)]
    return figs + [
        lines("What is left after a silent period", "Seconds of silence", "Size of the mean score on the next trial", keep, "Evolution met silent periods of 8 s at most."),
        history(rows, [c for c, _ in STORE_ARMS], "Best creature in each generation", "Fitness", [n for _, n in STORE_ARMS]) | {"marks": [{"x": res["config"]["calm"] - 0.5, "label": "Silent periods begin"}]},
    ]


TASKS = [("react", "React to a cue"), ("hold1", "Hold a cue for 1 s"), ("hold4", "Hold a cue for 4 s"), ("learn", "Learn what a cue means"), ("keep", "Learn, and keep it through silence")]


def e18(res, _):
    rows = res["rows"]
    gens = len(rows[0]["probe"])
    return [
        strip("Generation in which the memory first appears", "generation", [group(n, col(rows, "onset", c), i) for i, (c, n) in enumerate(TASKS)],
              f"The best genome has to score 0.25 on new lives three times in a row. Lineages that never do are placed at {res['config']['gens']}."),
        lines("Score of the best genome on new lives", "Generation", "Score", [line(n, range(gens), [x["probe"] for x in rows if x["cond"] == c], i) for i, (c, n) in enumerate(TASKS)]),
    ] + [strip(n, "score", [group("Intact", col(rows, "intact", c), i)] + [group(t.strip().capitalize(), col(rows, k, c), 7) for k, t in STORES]) for i, (c, n) in enumerate(TASKS) if i > 0]


def e19(res, _):
    rows = res["rows"]
    conds = list(dict.fromkeys(x["cond"] for x in rows))
    label = lambda c: "Never" if c == "never" else f"Every {c}" if c[0].isdigit() else c.capitalize()
    return [
        strip("Part of the score that is learned", "score", [group(label(c), col(rows, "learned", c)) for c in conds], "Score with true taste minus score with scrambled taste, by how often meanings change."),
        strip("Part of the score that is inherited", "score", [group(label(c), col(rows, "scrambled", c), 1) for c in conds], "Score with scrambled taste, in the world of the last generation."),
        strip("Total score", "score", [group(label(c), col(rows, "intact", c), 2) for c in conds]),
    ]


ENERGY = [("brain", "Brain, steps of 0.05 s"), ("brain, coarse steps", "Brain, steps of 0.25 s"), ("transformer, stream", "Transformer, sensor stream"), ("transformer, stream, wide", "Transformer, sensor stream, 8 wide"), ("transformer, trials", "Transformer, ready-made trials")]


def e20(res, _):
    rows = res["rows"]
    series = [line(n, np.mean([[p[0] for p in x["curve"]] for x in rows if x["cond"] == c], axis=0), [[p[1] for p in x["curve"]] for x in rows if x["cond"] == c], i) for i, (c, n) in enumerate(ENERGY)]
    return [
        strip("Operations in one life", "log10 operations", [group(n, col(rows, "logOps", c), i) for i, (c, n) in enumerate(ENERGY)], "One unit is a factor of ten. A life has 32 trials."),
        strip("Score per life", "score", [group(n, col(rows, "score", c), i) for i, (c, n) in enumerate(ENERGY)], "The best possible score is about 0.91, because the swap comes without warning."),
        lines("Score against operations spent on evolution or training", "Total operations (log10)", "Score", series),
        strip("Numbers that describe one network", "weights and cell constants", [group(n, col(rows, "numbers", c), i) for i, (c, n) in enumerate(ENERGY)]),
    ]


BEHAVIORS = ["tracks food", "travels", "wanders", "circles", "rests", "steers away"]


def e21(res, _):
    rows = res["rows"]
    conds = list(dict.fromkeys(x["cond"] for x in rows))
    name = lambda c: c.capitalize()
    lap = next(c for c in conds if "250" in c)
    t = [p["t"] for p in rows[0]["series"]]
    each = lambda c, k: [[p[k] for p in x["series"]] for x in rows if x["cond"] == c]
    main = [c for c in conds if "patches" not in c]
    return [
        {"type": "heat", "title": "Types of behavior at the end, by world", "xs": [b.capitalize() for b in BEHAVIORS], "ys": [name(c) for c in conds],
         "values": [[r(np.mean(col(rows, b, c)), 2) for b in BEHAVIORS] for c in conds], "xlabel": "", "ylabel": "World", "unit": "share of time",
         "note": "Each creature is watched for 20 s at a time and given one name by fixed rules."},
        strip("Displacement along the path of the food zone", "units per second", [group(name(c), col(rows, "drift", c), 0 if "patches" not in c else 2) for c in conds],
              "The zone itself moves at 0.025, 0.1, 0.4, and 1 unit per second with laps of 4000, 1000, 250, and 100 s."),
        lines("Creatures alive", "Simulated seconds", "Creatures", [line(name(c), t, each(c, "n"), i) for i, c in enumerate(main)], "New random creatures arrive when fewer than 30 are left."),
        lines(f"Share of time by behavior, {lap}", "Simulated seconds", "Share of time", [line(b.capitalize(), t, each(lap, b), i) for i, b in enumerate(BEHAVIORS[:4])]),
        strip("Share of time with both kinds of creature alive", "share", [group(name(c), col(rows, "both", c), 3) for c in conds]),
    ]


def e22(res, _):
    rows = res["rows"]
    both, brain = "body and brain", "brain only"
    b = lambda m: col(rows, m, both)
    return [
        strip("Ground gained on the light in 8 s", "m", [
            group("Genes shape the body", b("progress")), group("  same brain, standard body", b("progressStandard"), 7), group("  light removed", b("progressBlind"), 7),
            group("Standard body", col(rows, "progress", brain), 1), group("  light removed", col(rows, "progressBlind", brain), 7)], "Tested at a step of 0.0025 s, which evolution never used."),
        strip("Measures of the evolved bodies, relative to the standard one", "times the standard", [
            group("Body length", np.array(b("length")) / 0.5), group("Body width", np.array(b("width")) / 0.28), group("Longest leg", np.array(b("leg")) / 0.4),
            group("Muscle strength", b("strength")), group("Stiffness", b("stiffness")), group("Swing of the legs", np.array(b("swing")) / 0.22), group("Eye angle", np.array(b("eyes")) / 45)]),
        strip("Pairs of legs", "pairs", [group("Genes shape the body", b("pairs"))]),
        strip("Distance traveled in 8 s", "m", [group("Genes shape the body", b("path")), group("Standard body", col(rows, "path", brain), 1)]),
        history(rows, [both, brain], "Best creature in each generation", "Fitness", ["Genes shape the body", "Standard body"]),
    ]


PARTS = {"none": "Nothing removed", "gaps": "Gap junctions", "adaptation": "Adaptation of cells", "waste": "Waste", "timing": "Different time constants", "between": "Interneurons",
         "distance": "Cost of distance", "pruning": "Pruning", "signs": "Mixed signs within a cell", "gate": "Gate on learning", "period": "Critical period", "decay": "Return to inherited values"}


def parts(metric, title, unit):
    def draw(res, _):
        rows = res["rows"]
        conds = [c for c in PARTS if any(x["cond"] == c for x in rows)]
        return [
            strip(title, unit, [group(PARTS[c], col(rows, metric, c), 0 if c == "none" else 7) for c in conds], "Each row below the first is a group of lineages that evolved without that part."),
            strip("Synapses in the champion", "synapses", [group(PARTS[c], col(rows, "synapses", c), 0 if c == "none" else 7) for c in conds]),
        ]
    return draw


MOVED = [("activity", "Activity"), ("fatigue", "Fatigue"), ("cells", "Change in cells"), ("synapses", "Synaptic change")]


def e25(res, _):
    rows = res["rows"]
    conds = list(dict.fromkeys(x["cond"] for x in rows))
    titles = {"learn": "Meaning of a cue", "after 8 s": "Meaning of a cue, after 8 s of silence", "hold 1 s": "Side of a cue, held for 1 s", "hold 4 s": "Side of a cue, held for 4 s"}
    arms = {"all stores": "every store available", "synapses": "synapses only", "cells": "cells only", "neither": "no lasting store"}

    def name(c):
        head, _, arm = c.partition(", ")
        return titles[head] + (f": {arms[arm]}" if arm else "")
    return [strip(name(c), "shift", [group("Every store moved", col(rows, "memory", c))] + [group(n, col(rows, k, c), 7) for k, n in MOVED],
                  "How far the next choice moves from the host's past to the donor's. At 1, every choice moves." if i == 0 else "") for i, c in enumerate(conds)]


SENSED = [("light", "Food gives off light"), ("heat", "Food gives off heat"), ("light, sensors free", "Light, sensors cost nothing"), ("light, fixed places", "Light, places fixed")]


def e26(res, _):
    rows = res["rows"]
    senses = ["light", "sound", "heat", "pressure", "touch", "gravity"]
    conds = [c for c, _ in SENSED]
    return [
        {"type": "heat", "title": "Pairs of sensors per body at the end", "xs": [s.capitalize() for s in senses], "ys": [n for _, n in SENSED],
         "values": [[r(np.mean(col(rows, s, c)), 2) for s in senses] for c in conds], "xlabel": "", "ylabel": "World", "unit": "pairs", "note": "Bodies start with one pair of each sense on average, and two at most."},
        strip("Pairs of light sensors", "pairs", [group(n, col(rows, "light", c), i) for i, (c, n) in enumerate(SENSED)]),
        strip("Ground gained on the food in 8 s", "m", [g for i, (c, n) in enumerate(SENSED) for g in (group(n, col(rows, "progress", c), i), group("  that sense removed", col(rows, "progressBlind", c), 7))]),
        history(rows, conds, "Best creature in each generation", "Fitness", [n for _, n in SENSED]),
    ]


REACHES = [("beside", "Receptors beside effectors"), ("one row", "One row of cells between"), ("three rows", "Three rows of cells between")]


def e27(res, _):
    rows = res["rows"]
    g = []
    for c, name in REACHES:
        g += [group(name + ", no neurons", col(rows, "items", f"{c}, without")), group("  with neurons", col(rows, "items", f"{c}, with"), 1),
              group("  neurons may be added", col(rows, "items", f"{c}, may add"), 2)]
    gens = len(rows[0]["share"])
    return [
        strip("Items gathered per life", "items", g, "Tested at a step of 0.0125 s, which evolution never used."),
        strip("Items gathered with light removed, no neurons", "items", [group(n, col(rows, "blind", f"{c}, without"), 7) for c, n in REACHES]),
        lines("Share of bodies with neurons, where they may be added", "Generation", "Share of the population",
              [line(n, range(gens), [x["share"] for x in rows if x["cond"] == f"{c}, may add"], i) for i, (c, n) in enumerate(REACHES)],
              "Neurons act and cost energy from generation 30 on.", [{"x": res["config"]["calm"] - 0.5, "label": "Neurons work"}]),
    ]


def e28(res, _):
    rows = res["rows"]
    tasks = TASKS[:4]
    gens = len(rows[0]["probe"])
    g = []
    for i, (c, n) in enumerate(tasks):
        g += [group(n, col(rows, "intact", c), i)] + ([group("  substances cleared halfway", col(rows, "cleared", c), 7)] if c.startswith("hold") else [])
        g += [group("  taste scrambled", col(rows, "scrambled", c), 7)] if c == "learn" else []
    return [
        strip("Score per life, bodies without neurons", "score", g),
        strip("Generation in which the memory first appears", "generation", [group(n, col(rows, "onset", c), i) for i, (c, n) in enumerate(tasks)], f"Lineages that never get there are placed at {res['config']['gens']}."),
        lines("Score of the best genome on new lives", "Generation", "Score", [line(n, range(gens), [x["probe"] for x in rows if x["cond"] == c], i) for i, (c, n) in enumerate(tasks)]),
    ]


def e29(res, _):
    rows = res["rows"]
    kinds = [("no neurons", "No neurons"), ("brain", "Brain")]
    gens = len(rows[0]["probe"])
    g = []
    for i, (c, n) in enumerate(kinds):
        g += [group(n, col(rows, "intact", c), i), group("  taste scrambled", col(rows, "scrambled", c), 7), group("  step of 0.05 s", col(rows, "coarse", c), 7)]
    keep = [line(n, [0, 2, 8], [[x["metrics"][k] for k in ("kept0", "kept2", "kept8")] for x in rows if x["cond"] == c], i) for i, (c, n) in enumerate(kinds)]
    return [
        strip("Score per life", "score", g, "Tested at a step of 0.0125 s, which evolution never used, unless noted."),
        lines("What is left after a silent period", "Seconds of silence", "Size of the mean score on the next trial", keep),
        lines("Score of the best genome on new lives", "Generation", "Score", [line(n, range(gens), [x["probe"] for x in rows if x["cond"] == c], i) for i, (c, n) in enumerate(kinds)]),
    ]


def e30(res, _):
    rows = res["rows"]
    kinds = [("no neurons", "No neurons"), ("fixed brain", "Brain, nothing changes"), ("brain", "Brain with changeable synapses")]
    g = [group(f"{n}, {load} meaning{'s' if load == 'three' else ''}", col(rows, "intact", f"{load}, {c}"), i) for load in ("one", "three") for i, (c, n) in enumerate(kinds)]
    h = [group(n, col(rows, "another", f"three, {c}"), i) for i, (c, n) in enumerate(kinds)]
    gens = len(rows[0]["curve"])
    return [
        strip("Score per life", "score", g, "Tested at a step of 0.0125 s, which evolution never used."),
        strip("Score after a different pair of cues, three meanings", "score", h, "Remembering only the last result earns nothing here."),
        lines("Best fitness with three meanings", "Generation", "Score less energy cost", [line(n, range(gens), [x["curve"] for x in rows if x["cond"] == f"three, {c}"], i) for i, (c, n) in enumerate(kinds)]),
    ]


def e31(res, _):
    rows = res["rows"]
    kinds = [("growing body, without", "Body that lengthens, no process"), ("growing body, may grow", "Body that lengthens, process may grow"), ("long body, may grow", "Long body, process may grow"), ("long body, long at first", "Long body, long process at first"), ("short body, may grow", "Short body, process may grow")]
    g = []
    for i, (c, n) in enumerate(kinds):
        g += [group(n, col(rows, "items", c), i), group("  process cut", col(rows, "cut", c), 7)]
    gens = len(rows[0]["lengths"])
    shown = [kinds[1], kinds[2], kinds[3], kinds[4]]
    return [
        strip("Items gathered per life", "items", g, "Tested at a step of 0.0125 s, which evolution never used."),
        lines("Length of the process over generations", "Generation", "Rows of cells", [line(n, range(gens), [x["lengths"] for x in rows if x["cond"] == c], i + 1) for i, (c, n) in enumerate(shown)]),
    ]


def e32(res, _):
    rows = res["rows"]
    kinds = [("brain", "Brain with changeable synapses"), ("fixed brain", "Brain, nothing changes"), ("transformer", "Transformer, full look back"), ("transformer, window", "Transformer, last 8 trials"), ("transformer, trials", "Transformer, ready-made trials")]
    size = [32, 100, 320, 1000]
    x = [round(math.log10(n), 1) for n in size]
    pick = lambda load, get: [line(n, x, [[get(r["metrics"], k) for k in size] for r in rows if r["cond"] == f"{load}: {c}"], i) for i, (c, n) in enumerate(kinds)]
    axis = "Trials without taste (log10: 2 is 100, 3 is 1,000)"
    ops = lambda m, k: math.log10(m[f"ops{k}"])
    return [
        lines("Operations per trial by length of life, one meaning", axis, "Operations (log10)", pick("one", ops), "Each step of one is a factor of ten."),
        lines("Score by length of life, one meaning", axis, "Score", pick("one", lambda m, k: m[f"score{k}"]), "All of them learned on lives with 8 to 128 trials without taste."),
        lines("Score by length of life, three meanings", axis, "Score", pick("three", lambda m, k: m[f"score{k}"])),
        strip("Operations for each correct choice gained, 1,000 trials", "log10", [group(f"{n}, {load} meaning{'s' if load == 'three' else ''}", col(rows, "logPerGain", f"{load}: {c}"), i) for load in ("one", "three") for i, (c, n) in enumerate(kinds)]),
    ]


def e33(res, _):
    rows = res["rows"]
    kinds = list(dict.fromkeys(x["cond"] for x in rows))
    name = lambda c: c[0].upper() + c[1:]
    share = [group(name(c), [sum(col(rows, "motif", c)) / len(col(rows, "motif", c))], i % 8) for i, c in enumerate(kinds)]
    shown = ["costly activity", "costly wires", "both costs", "both costs, no structure"]
    gens = [t[0] for t in rows[0]["track"]]
    return [
        strip("Share of lineages with center-surround wiring", "share", share, "Distance alone explains at least 60% of the pattern, and the opposite sign around the center adds up to at least a quarter of the center."),
        lines("Strength of connections by distance from the center", "Distance, receptors", "Strength, center = 1", [line(name(c), range(4), [[r(v / x["profile"][0]) for v in x["profile"]] for x in rows if x["cond"] == c], i) for i, c in enumerate(shown)]),
        lines("Share of the wiring explained by distance alone, over generations", "Generation", "Share", [line(name(c), gens, [[t[1] for t in x["track"]] for x in rows if x["cond"] == c], i) for i, c in enumerate(shown)]),
        strip("A new task after 50 lessons", "correlation", [group(name(c), col(rows, "learned", c), i % 8) for i, c in enumerate(kinds)], "A reader behind the wiring learns the strength of a small item at one place. Output is scaled to equal power."),
    ]


def e34(res, _):
    rows = res["rows"]
    kinds = list(dict.fromkeys(x["cond"] for x in rows))
    name = lambda c: c[0].upper() + c[1:]
    t = [s["t"] for s in rows[0]["series"]]
    pick = lambda k, conds=kinds: [line(name(c), t, [[s[k] for s in x["series"]] for x in rows if x["cond"] == c], i) for i, c in enumerate(conds)]
    main, sunny, fade = kinds[0], kinds[-2], kinds[-1]
    diet = lambda c: [line(n, t, [[s["share"][k] for s in x["series"]] for x in rows if x["cond"] == c], i) for i, (n, k) in enumerate((("Sunlight", 0), ("Plants", 1), ("Patches", 2), ("Other creatures", 3)))]
    speeds = [x["metrics"] for x in rows if x["cond"] == sunny and x["metrics"]["still"] is not None]
    return [
        strip("Different diets at the end", "effective number", [group(name(c), col(rows, "kinds", c), i) for i, c in enumerate(kinds)], "1 means that all creatures eat alike. 4 means equal numbers of specialists for every source."),
        lines("Creatures living mainly on each source, strong trade-off", "Time, s", "Share of creatures", diet(main)),
        lines("The same, half of the founders untrained, and twice the sunlight", "Time, s", "Share of creatures", diet(sunny)),
        lines("The same while sunlight fades", "Time, s", "Share of creatures", diet(fade), "Sunlight falls to nothing between 1,800 and 2,400 s."),
        lines("Number of creatures", "Time, s", "Creatures", pick("n")),
        strip("Speed by way of living, twice the sunlight", "units per second", [group("Live on sunlight", [m["still"] for m in speeds], 0), group("Live on food", [m["moving"] for m in speeds], 1)]),
    ]


def e35(res, _):
    rows = res["rows"]
    kinds = list(dict.fromkeys(x["cond"] for x in rows))
    name = lambda c: c[0].upper() + c[1:]
    moved = []
    for i, c in enumerate(kinds):
        moved += [group(f"{name(c)}: matching cue", col(rows, "match", c), i), group("  other cues", col(rows, "rest", c), 7)]
    size = [2, 4, 8, 16, 32]
    return [
        strip("How far answers move when one past event is changed", "change", moved, "0 means no change, and 1 means that the new answer has nothing in common with the old one."),
        lines("Score by number of pairs to keep", "Pairs (log2: 1 is 2 pairs, 5 is 32)", "Match with the right content", [line(name(c), range(1, 6), [[x["metrics"][f"score{n}"] for n in size] for x in rows if x["cond"] == c], i) for i, c in enumerate(kinds)], "Networks evolved with 4, 8, and 16 pairs. The average of all contents scores 0.71 with 2 pairs and 0.18 with 32."),
        strip("Upkeep of the wiring", "projections", [group(name(c), col(rows, "upkeep", c), i) for i, c in enumerate(kinds)]),
    ]


def e36(res, _):
    rows = res["rows"]
    kinds = list(dict.fromkeys(x["cond"] for x in rows))
    name = lambda c: c[0].upper() + c[1:]
    gain = []
    for i, c in enumerate(kinds):
        gain += [group(name(c), col(rows, "progress", c), i), group("  without light", col(rows, "progressBlind", c), 7)]
    form = lambda k, title, unit, note="": strip(title, unit, [group(name(c), col(rows, k, c), i) for i, c in enumerate(kinds)], note)
    return [
        strip("Ground gained on the food in 8 s", "m", gain, "Tested at a time step a quarter as long as the one used in evolution."),
        form("path", "Distance covered in 8 s", "m"),
        form("pairs", "Pairs of limbs", "pairs"),
        form("segments", "Parts in the longest limb", "parts"),
        history(rows, kinds, "Best fitness in each generation", "Fitness", [name(c) for c in kinds]),
    ]


def e37(res, _):
    rows = res["rows"]
    kinds = list(dict.fromkeys(x["cond"] for x in rows))
    name = lambda c: c[0].upper() + c[1:]
    size = [32, 100, 320, 1000]
    x = [round(math.log10(n), 1) for n in size]
    pick = lambda get: [line(name(c), x, [[get(r["metrics"], k) for k in size] for r in rows if r["cond"] == c], i) for i, c in enumerate(kinds)]
    axis = "Trials without taste (log10: 2 is 100, 3 is 1,000)"
    return [
        lines("Score by length of life, three lessons", axis, "Score", pick(lambda m, k: m[f"score{k}"]), "1 means that every choice is right, and 0 is chance."),
        lines("Operations per trial by length of life", axis, "Operations (log10)", pick(lambda m, k: math.log10(m[f"ops{k}"])), "Each step of one is a factor of ten."),
        strip("Operations for each correct choice gained, 1,000 trials", "log10", [group(name(c), col(rows, "logPerGain", c), i) for i, c in enumerate(kinds)]),
    ]


def e38(res, _):
    rows = res["rows"]
    kinds = list(dict.fromkeys(x["cond"] for x in rows))
    name = lambda c: c[0].upper() + c[1:]
    parts = []
    for i, c in enumerate(kinds):
        parts += [group(name(c), col(rows, "gained", c), i), group("  parts as thick as wide", col(rows, "thick", c), 7), group("  muscles off", col(rows, "limp", c), 7)]
    form = lambda k, title, unit, note="": strip(title, unit, [group(name(c), col(rows, k, c), i) for i, c in enumerate(kinds)], note)
    return [
        strip("Ground covered toward the food before landing, from 5 m", "m", parts, "Media in kg per cubic meter. Air is 1.2, and water is 1,000."),
        form("slope", "Distance covered for each meter of height", "m"),
        form("flatness", "Width over thickness of the parts", "ratio", "1 is square, whichever way a part is turned."),
        form("pairs", "Pairs of limbs", "pairs"),
        history(rows, kinds, "Best distance in each generation", "m", [name(c) for c in kinds]),
    ]


def e39(res, _):
    rows = res["rows"]
    kinds = list(dict.fromkeys(x["cond"] for x in rows))
    name = lambda c: c[0].upper() + c[1:]
    curve = lambda c: [x["curve"] for x in rows if x["cond"] == c]
    return [
        lines("Score in the lessons, by generation of the new task", "Generation", "Score of the better quarter", [line(name(c), range(len(curve(c)[0])), curve(c), i) for i, c in enumerate(kinds)], "0 is chance, and 1 means that every choice after the lessons is right."),
        strip("Score over the first 20 generations", "score", [group(name(c), col(rows, "early", c), i) for i, c in enumerate(kinds)]),
    ]


def e40(res, _):
    rows = res["rows"]
    kinds = list(dict.fromkeys(x["cond"] for x in rows))
    name = lambda c: c[0].upper() + c[1:]
    form = lambda k, title, unit, note="": strip(title, unit, [group(name(c), col(rows, k, c), i) for i, c in enumerate(kinds)], note)
    gain = []
    for i, c in enumerate(kinds):
        gain += [group(name(c), col(rows, "progress", c), i), group("  without light", col(rows, "progressBlind", c), 7)]
    return [
        form("mass", "Weight of the body", "kg"),
        form("parts", "Number of parts", "parts"),
        strip("Ground gained on the food in 8 s", "m", gain),
        form("joulesPerMeter", "Energy used for each meter covered, without growth", "J"),
        history(rows, kinds, "Best fitness in each generation", "Fitness", [name(c) for c in kinds]),
    ]


def e41(res, _):
    rows = res["rows"]
    kinds = list(dict.fromkeys(x["cond"] for x in rows))
    name = lambda c: c[0].upper() + c[1:]
    form = lambda k, title, unit, note="": strip(title, unit, [group(name(c), col(rows, k, c), i) for i, c in enumerate(kinds)], note)
    gain = []
    for i, c in enumerate(kinds):
        gain += [group(name(c), col(rows, "progress", c), i), group("  without light", col(rows, "progressBlind", c), 7)]
    return [
        strip("Ground gained on the food in 8 s", "m", gain),
        form("stuck", "Motor cells at the end of their range", "share of the time"),
        form("light", "Change in motor cells when the food is on the other side", "output"),
        form("path", "Ground covered in 8 s", "m"),
        history(rows, kinds, "Best fitness in each generation", "Fitness", [name(c) for c in kinds]),
    ]


def e43(res, _):
    rows = res["rows"]
    kinds = list(dict.fromkeys(x["cond"] for x in rows))
    name = lambda c: c[0].upper() + c[1:]
    form = lambda k, title, unit, note="": strip(title, unit, [group(name(c), col(rows, k, c), i) for i, c in enumerate(kinds)], note)
    return [
        form("spread", "Ground covered for the volume of the body", "ratio", "Area seen from above over volume to the power of two thirds. A cube has 1."),
        form("path", "Ground traveled in 8 s", "m"),
        form("leaf", "Share of tissue that is leaf", "share", "The rest is gut."),
        form("mass", "Weight of the body", "kg"),
        history(rows, kinds, "Best fitness in each generation", "Items of food", [name(c) for c in kinds]),
    ]


def e44(res, _):
    rows = res["rows"]
    kinds = list(dict.fromkeys(x["cond"] for x in rows))
    name = lambda c: c[0].upper() + c[1:]
    gain = []
    for i, c in enumerate(kinds):
        gain += [group(name(c), col(rows, "progress", c), i), group("  without light", col(rows, "progressBlind", c), 7)]
    return [
        strip("Ground gained on the food in 8 s", "m", gain, "Food lies 69 degrees to one side."),
        strip("Ground covered in 8 s", "m", [group(name(c), col(rows, "path", c), i) for i, c in enumerate(kinds)]),
        history(rows, kinds, "Best fitness in each generation", "Fitness", [name(c) for c in kinds]),
    ]


FIGURES = {"E01": e01, "E02": e02, "E03": e03, "E04": e04, "E05": e05, "E06": e06, "E07": e07, "E08": e08, "E09": e09, "E10": e10, "E11": e11, "E12": e12, "E13": e13, "E14": e04, "E15": e15, "E16": e16, "E17": e17, "E18": e18, "E19": e19, "E20": e20,
    "E21": e21, "E22": e22, "E23": parts("score", "Score per life", "score"), "E24": parts("items", "Items gathered per life", "items"),
    "E25": e25, "E26": e26, "E27": e27, "E28": e28, "E29": e29, "E30": e30, "E31": e31, "E32": e32, "E33": e33, "E34": e34, "E35": e35, "E36": e36, "E37": e37, "E38": e38, "E39": e39, "E40": e40, "E41": e41, "E42": e37, "E43": e43, "E44": e44}

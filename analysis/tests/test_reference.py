import json
import subprocess
from pathlib import Path

import numpy as np
import pytest

from simsim_analysis.reference import simulate

ROOT = Path(__file__).parents[2]


@pytest.fixture(scope="module")
def cases():
    out = subprocess.run(["node", "scripts/export-check.mjs"], cwd=ROOT, capture_output=True, check=True, text=True)
    return json.loads(out.stdout)


def test_engine_matches_numpy(cases):
    moved = 0
    for case in cases:
        r = simulate(case["ph"], np.array(case["inputs"]), 0.05, case["opts"])
        np.testing.assert_allclose(r["x"], np.array(case["x"]), atol=1e-6)
        np.testing.assert_allclose(r["W"], np.array(case["W"]), atol=1e-6)
        moved += not np.allclose(r["W"], case["ph"]["W"])
    assert moved > 0, "no case exercised learning"

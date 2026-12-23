"""The core equations of PLAN.md in NumPy, written apart from the engine.

The tests run both on the same phenotype and inputs and compare trajectories,
so an error in one is unlikely to be repeated in the other.
"""

from __future__ import annotations

import numpy as np


def simulate(ph: dict, inputs: np.ndarray, dt: float, opts: dict) -> dict:
    """ph holds dense W, eta, G and per-cell tau, bias, adapt, alive."""
    W0, eta, G = (np.array(ph[k], float) for k in ("W", "eta", "G"))
    tau, bias, beta = (np.array(ph[k], float) for k in ("tau", "bias", "adapt"))
    alive = np.array(ph["alive"], bool)
    rule, mod = ph["rule"], ph["modulator"]
    exists = W0 != 0
    W = W0.copy()
    n = len(tau)
    x, y, a, z, q = (np.zeros(n) for _ in range(5))
    age, learned, xs = 0.0, False, []
    for drive in inputs:
        # Conductance form: leak of 1 plus the summed gap junctions.
        total = 1 + G.sum(axis=1)
        target = (bias + drive - beta * a + W @ y + G @ x) / total
        x = np.where(alive, x + (target - x) * np.minimum(1, dt * total / tau), 0)
        y = np.where(alive, np.tanh(x) / (1 + opts["omega"] * z), 0)
        a = a + (y - a) * min(1, dt / opts["tauA"])
        q = q + (y - q) * min(1, dt / opts["tauQ"])
        z = z + dt * (opts["wasteAlpha"] * abs(y) - z * (1 - abs(y)) / opts["tauZ"])
        age += dt
        m = np.sign(y[mod]) * max(0, abs(y[mod]) - 0.1)
        if m != 0 or learned:
            learned = True
            c = (rule["floor"] + (1 - rule["floor"]) * np.exp(-age / rule["tauCrit"])) * rule["rate"] * m * dt
            dW = c * eta * (rule["corr"] * np.outer(y, q) + rule["pre"] * q[None, :] + rule["post"] * y[:, None])
            dW -= min(1, rule["decay"] * dt) * (W - W0)
            W = np.where(exists & (eta > 0), np.clip(W + dW, -opts["wMax"], opts["wMax"]), W)
        xs.append(x.copy())
    return {"x": np.array(xs), "W": W}

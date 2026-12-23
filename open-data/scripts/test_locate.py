"""Hidden-source checks on real solved gauges (practice events only; no recorded source is read)."""
import numpy as np, pytest
from locate import *
RULES = [dict(rule="mean", delta=1 / 6), dict(rule="weighted", a=.25, b=.1, delta=1 / 6)]
ev, by = load_rows()
P = [k for k, e in ev.items() if e["group"] == "practice" and len(by[k]) >= 10 and all((ROOT / f"work/tt/{r['node']}.npz").exists() for r in by[k])][:3]
T = {k: load_T(by[k]) for k in P}
@pytest.mark.parametrize("st", RULES, ids=["mean", "weighted"])
@pytest.mark.parametrize("k", P)
def test_hidden_source_and_clock_shift(st, k):
    ok = np.where(np.isfinite(T[k]).all(0))[0]
    for s in np.random.default_rng(k).choice(ok, 2):
        r = locate(T[k][:, s], T[k], st); assert hav(r["lat"], r["lon"], LA[s], LO[s]) < 80 or r["patch_km"] > 1000   # one-sided gauges cannot tell, and must show it
        assert locate(T[k][:, s] + 7.5, T[k], st)["square"] == r["square"]
def test_wmedian():
    q = np.array([[3.], [1.], [2.]]); assert wmedian(q, np.ones((3, 1)))[0] == 2 and wmedian(q, np.array([[9.], [1.], [1.]]))[0] == 3

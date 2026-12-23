"""Choose the solver rule on PRACTICE events only. Prints and saves results/practice_tuning.json."""
import json
import numpy as np
from locate import *
ev, by = load_rows(); P = [k for k, e in ev.items() if e["group"] == "practice" and e["scorable"] == "1"]
P = [k for k in P if all((ROOT / f"work/tt/{r['node']}.npz").exists() for r in by[k])]
jobs = json.loads((ROOT / "work/jobs.json").read_text()); at = {k: i for i, k in enumerate(jobs["src_events"])}
fw = []
for k in P:
    for r in by[k]:
        z = np.load(ROOT / f"work/tt/{r['node']}.npz"); fw.append((k, r["t"], z["t_src"][at[k]], z["k_src"][at[k]]))
F = np.array(fw); F = F[np.isfinite(F).all(1)]; kmh = round(float(np.median(F[:, 3] / F[:, 1])))
e1 = (F[:, 1] - F[:, 2]) * 60; e2 = (F[:, 1] - F[:, 3] / kmh) * 60
fwd = dict(arrivals=len(F), flat_kmh=kmh, real_floor_median_abs_min=round(float(np.median(abs(e1))), 1), real_floor_median_signed_min=round(float(np.median(e1)), 1), flat_median_abs_min=round(float(np.median(abs(e2))), 1))
print("practice events", len(P), "forward", fwd)
for a, b in ((0, 1), (1, 3), (3, 6), (6, 12), (12, 60)):
    m = (F[:, 2] >= a) & (F[:, 2] < b); print("  trip", a, b, "n", m.sum(), "median abs min", np.median(abs(e1[m])).round(1), "signed", np.median(e1[m]).round(1))
D = {k: ([r["t"] for r in by[k]], load_T(by[k]), float(ev[k]["source_lat"]), float(ev[k]["source_lon"])) for k in P}
firstg = {k: min(by[k], key=lambda r: (r["t"], r["id"])) for k in P}
first = np.array([hav(firstg[k]["lat"], firstg[k]["lon"], D[k][2], D[k][3]) for k in P])
print("first gauge", np.percentile(first, [25, 50, 75]).round(), ">1000", (first > 1000).sum())
opts = [dict(rule="mean", delta=1 / 6)] + [dict(rule="weighted", a=a, b=b, delta=1 / 6) for a, b in ((.5, .1), (.25, .1), (.1, .1))]
save = []
for st in opts:
    R = [locate(D[k][0], D[k][1], st) for k in P]; m = np.array([hav(r["lat"], r["lon"], D[k][2], D[k][3]) for r, k in zip(R, P)]); p = np.array([r["patch_km"] for r in R]); g = np.array([r["disagree_min"] for r in R])
    q = np.percentile(m, [25, 50, 75]); print(st, "miss", q.round(), ">1000:", (m > 1000).sum(), "beats first", np.mean(m < first).round(2))
    row = dict(settings=st, miss_q25_50_75=[round(float(x), 1) for x in q], over_1000=int((m > 1000).sum()), beats_first=round(float(np.mean(m < first)), 3), limits=[])
    for L in (250, 500, 750, 1000, 1500):
        for dmax in (30, 60, 1e9):
            k = (p <= L) & (g <= dmax); row["limits"].append([L, dmax, int(k.sum()), int((m[k] > 1000).sum())])
    print("    [patch limit, disagree limit, answered, of those >1000 km]", row["limits"]); save.append(row)
if len(P) == sum(e["group"] == "practice" and e["scorable"] == "1" for e in ev.values()):
    (ROOT / "results/practice_tuning.json").write_text(json.dumps(dict(events=len(P), forward=fwd, first_gauge_median=round(float(np.median(first)), 1), options=save), indent=1))
else: print("PARTIAL: some gauges not solved yet, nothing saved")

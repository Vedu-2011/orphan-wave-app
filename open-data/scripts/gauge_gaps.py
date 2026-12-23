"""One row per used gauge: recorded travel time beside the time worked out from the recorded source over the real sea floor.
Only for groups that are already scored. Writes results/gauge_times.csv and results/gauge_times.json."""
import csv, json
import numpy as np
from locate import ROOT, load_rows
ev, by = load_rows(); done = [g for g in ("practice", "seen", "fresh") if (ROOT / f"results/summary_{g}.json").exists()]
j = json.loads((ROOT / "work/jobs.json").read_text()); at = {k: i for i, k in enumerate(j["src_events"])}; out = []
for k, e in ev.items():
    if e["group"] not in done: continue
    for r in by[k]:
        x = float(np.load(ROOT / f"work/tt/{r['node']}.npz")["t_src"][at[k]]) * 60
        if np.isfinite(x): out.append([k, e["group"], e["year"], r["id"], r["place"], r["lat"], r["lon"], round(r["t"] * 60), round(x, 1), round(r["t"] * 60 - x, 1), j["src_snap_km"][at[k]]])
with open(ROOT / "results/gauge_times.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["event_id", "group", "year", "row_id", "gauge", "lat", "lon", "recorded_min", "calculated_min", "gap_min", "source_moved_to_sea_km"]); w.writerows(out)
S = {}
for g in done:
    d = np.array([o[9] for o in out if o[1] == g]); S[g] = dict(gauges=len(d), median_abs_gap_min=round(float(np.median(abs(d))), 1), median_gap_min=round(float(np.median(d)), 1), within_15_min=int((abs(d) <= 15).sum()), over_60_min=int((abs(d) > 60).sum()))
(ROOT / "results/gauge_times.json").write_text(json.dumps(S, indent=1)); print(S)

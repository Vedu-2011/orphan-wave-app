"""Score one group. score.py practice | seen | fresh
Refuses seen/fresh unless docs/PREREG.md, settings.json and the scoring code are committed unchanged.
fresh also needs the seen gate to have passed, and runs once: results/FRESH_RUN.json blocks a second run."""
import csv, datetime as dt, hashlib, json, subprocess, sys
import numpy as np
from locate import *
FROZEN = ["docs/PREREG.md", "settings.json", "scripts/score.py", "scripts/locate.py", "scripts/geo.py", "scripts/travel.py", "scripts/clean.py", "scripts/make_grid.py", "data/arrivals.csv", "data/events.csv"]
FAR = 1000.; BIG = 8.0; BOOT = 10000

def git(*a): return subprocess.run(["git", "-C", str(ROOT), *a], capture_output=True, text=True, check=True).stdout.strip()
def guard():
    assert all(git("ls-files", f) for f in FROZEN), "commit the plan, settings and code first"
    assert not git("status", "--porcelain", "--", *FROZEN), "frozen files changed since the commit"
    return git("rev-parse", "HEAD")
def inputs(by, ids):
    """fingerprints of the big files git does not hold"""
    h = lambda ps: hashlib.sha256(b"".join(hashlib.sha256(p.read_bytes()).digest() for p in ps)).hexdigest()
    return dict(grid=h([ROOT / "work/grid10m.npz"]), travel_files=h([ROOT / f"work/tt/{n}.npz" for n in sorted({r["node"] for k in ids for r in by[k]})]))
def preflight(st, by, ids):
    """everything that could crash the run, checked before the one run is used up. Shows no result."""
    assert {"rule", "a", "b", "delta", "min_gauges", "max_patch_km", "max_disagree_min", "flat_kmh"} <= set(st)
    for k in ids:
        for v in (None, st["flat_kmh"]): assert np.isfinite(load_T(by[k], v)).all(0).any(), ("no square reachable", k)
    return inputs(by, ids)
def ci(v): return [round(float(x), 1) for x in np.percentile(v, [2.5, 97.5])]
def wilson(k, n):
    if not n: return None
    z = 1.959964; p = k / n; c = p + z * z / 2 / n; h = z * np.sqrt(p * (1 - p) / n + z * z / 4 / n / n); return [round(float((c - h) / (1 + z * z / n)), 3), round(float((c + h) / (1 + z * z / n)), 3)]
def block(R):
    n = len(R)
    if not n: return dict(events=0)
    s, f, l = (np.array([r[k] for r in R]) for k in ("solver_km", "first_km", "flat_km")); i = np.random.default_rng(20261223).integers(0, n, (BOOT, n)); m = lambda x: np.median(x[i], 1)
    o = dict(events=n, solver_median_km=round(float(np.median(s)), 1), solver_ci=ci(m(s)), solver_q25_q75=[round(float(x), 1) for x in np.percentile(s, [25, 75])], far_misses_over_1000=int((s > FAR).sum()), worst_km=round(float(s.max()), 1))
    for k, b in (("first", f), ("flat", l)):
        w = int((s < b).sum()); o[k] = dict(median_km=round(float(np.median(b)), 1), median_ci=ci(m(b)), gap_km=round(float(np.median(b) - np.median(s)), 1), gap_ci=ci(m(b) - m(s)), solver_closer=w, share=round(w / n, 3), share_ci=wilson(w, n), far_misses_over_1000=int((b > FAR).sum()))
    return o

def main(g):
    head = guard() if g != "practice" else None; lock = ROOT / "results/FRESH_RUN.json"
    st = json.loads((ROOT / "settings.json").read_text()); ev, by = load_rows(); R = []
    ids = [k for k, e in ev.items() if e["group"] == g and e["scorable"] == "1"]; prints = preflight(st, by, ids)
    if g == "fresh":
        seen = json.loads((ROOT / "results/summary_seen.json").read_text())
        assert not lock.exists(), "the fresh events were already scored"
        assert seen["gate"]["passed"], "gate not passed"
        assert seen["settings"] == st and seen["inputs"]["grid"] == prints["grid"] and not git("diff", "--name-only", seen["commit"], "HEAD", "--", *FROZEN), "something changed since the gate"
        lock.write_text(json.dumps(dict(at=f"{dt.datetime.now(dt.timezone.utc):%Y-%m-%d %H:%M} UTC", commit=head)))
    for k in ids:
        o = one(by[k], st, ev[k]); e = ev[k]; assert o["solver"] and o["flat"], ("no square reachable", k)
        R.append(dict(event_id=k, group=g, year=e["year"], place=e["place"], cause_code=e["cause_code"], magnitude=e["magnitude"], gauges=o["n"], source_lat=e["source_lat"], source_lon=e["source_lon"], pin_lat=o["solver"]["lat"], pin_lon=o["solver"]["lon"], solver_km=round(o["solver_km"], 1), first_km=round(o["first_km"], 1), flat_km=round(o["flat_km"], 1), first_gauge=o["first_gauge"], patch_km=o["solver"]["patch_km"], disagree_min=o["solver"]["disagree_min"], answered=int(o["answered"])))
    with open(ROOT / f"results/events_{g}.csv", "w", newline="") as f: w = csv.DictWriter(f, R[0].keys()); w.writeheader(); w.writerows(R)
    quake = [r for r in R if r["cause_code"] == "1" and r["magnitude"]]
    S = dict(group=g, label={"fresh": "never scored before", "seen": "seen in an early trial", "practice": "used to choose the rule"}[g], commit=head, settings=st, inputs=prints, all=block(R), answered=block([r for r in R if r["answered"]]), cant_tell=block([r for r in R if not r["answered"]]),
             big_quakes_m8_up=block([r for r in quake if float(r["magnitude"]) >= BIG]), smaller_quakes=block([r for r in quake if float(r["magnitude"]) < BIG]), not_a_plain_quake=block([r for r in R if r not in quake]))
    a = S["all"]; S["gate"] = dict(rule="lower median miss than both baselines, and closer in more than half the events against both", passed=all(a["solver_median_km"] < a[b]["median_km"] and a[b]["share"] > .5 for b in ("first", "flat")))
    (ROOT / f"results/summary_{g}.json").write_text(json.dumps(S, indent=1)); print(json.dumps({k: v for k, v in S.items() if k != "settings"}, indent=1))
if __name__ == "__main__": main(sys.argv[1])

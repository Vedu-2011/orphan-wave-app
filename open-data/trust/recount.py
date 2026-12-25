"""Second script for the main table. It does not import the engine or trust/table.py.
It solves every test-wave case again from the travel-time files, a different way: the best start time is always one gauge's own
start time, so it tries each gauge's and keeps the lowest cost (no weighted middle needed). Then it rebuilds the table with plain Python.
Usage: recount.py [workers=2]. Writes trust/recount.json."""
import csv, gzip, json, math, random, sys
from collections import defaultdict
from multiprocessing import get_context
from pathlib import Path
from statistics import median
import numpy as np
ROOT = Path(__file__).resolve().parents[1]; S = json.loads((ROOT / "settings.json").read_text())
def km(a, b, c, d):
    p, q, r, s = map(np.radians, (a, b, c, d)); v = lambda x, y: np.stack([np.cos(x) * np.cos(y), np.cos(x) * np.sin(y), np.sin(x)])
    return 2 * 6371 * np.arcsin(np.minimum(1, np.sqrt(((v(p, q).T - v(r, s)) ** 2).sum(-1)) / 2))
def job(a):
    src, gauges, cases = a; trip = np.stack([np.load(ROOT / f"work/tt/{n}.npz")["t"].reshape(-1) for n, _ in gauges]).astype(float); wet = trip < 65535; trip /= 1200; clock = np.array([m for _, m in gauges]) / 60; out = []
    last = None
    for key in cases:                                    # sorted, so the same set of gauges comes in a row and is set up once
        kept, late, err = key
        if kept != last: last = kept; i = [j for j in range(len(gauges)) if kept >> j & 1]; sq = np.flatnonzero(wet[i].all(0)); T = trip[i][:, sq]; w = 1 / (S["a"] + S["b"] * T); W = w.sum(0); lat = -74.75 + sq // 720 * .5; lon = -179.75 + sq % 720 * .5
        start = clock[i][:, None] + np.array([(1 if late >> j & 1 else -1) * err / 60 for j in i])[:, None] - T; c = np.full(len(sq), np.inf)
        for one in start: c = np.minimum(c, (w * np.abs(start - one)).sum(0))
        c = np.round(c / W, 6); b = int(c.argmin()); near = c <= c[b] + S["delta"]
        far = np.sort(km(lat[near], lon[near], lat[b], lon[b])); patch = far[math.ceil(.9 * len(far)) - 1]; s = start[:, b]; dis = np.abs(s - np.median(s)).mean() * 60
        out.append((key, int(sq[b]), float(km(lat[b:b + 1], lon[b:b + 1], *src)[0]), bool(len(i) >= S["min_gauges"] and round(patch, 1) <= S["max_patch_km"] and round(dis, 1) <= S["max_disagree_min"])))
    return out
if __name__ == "__main__":
    ev = {r["event_id"]: r for r in csv.DictReader(open(ROOT / "data/events.csv")) if r["group"] == "fresh" and r["scorable"] == "1"}; g = defaultdict(list); need = defaultdict(set)
    for r in csv.DictReader(open(ROOT / "data/arrivals.csv")):
        if r["used"] == "1" and r["event_id"] in ev: g[r["event_id"]].append((int(r["node"]), float(r["travel_minutes"])))
    runs = [r for r in csv.DictReader(gzip.open(ROOT / "trust/runs.csv.gz", "rt")) if r["event_id"] in ev and r["kind"] in ("base", "coin")]; key = lambda r: (int(r["kept"]), int(r["late"]), int(r["err_min"]))
    for r in runs: need[r["event_id"]].add(key(r))
    ids = sorted(ev); jobs = [((float(ev[k]["source_lat"]), float(ev[k]["source_lon"])), g[k], sorted(need[k])) for k in ids]; new = {}
    with get_context("spawn").Pool(int(sys.argv[1]) if len(sys.argv) > 1 else 2) as p:
        for k, res in zip(ids, p.imap(job, jobs)): new.update({(k, x[0]): x[1:] for x in res})
    other_pin = sum(new[r["event_id"], key(r)][0] != int(r["square"]) for r in runs); other_warn = sum(new[r["event_id"], key(r)][2] != (r["answered"] == "1") for r in runs)
    cells = defaultdict(lambda: defaultdict(list))
    for r in runs:
        assert r["keep"] == "0" or bin(int(r["kept"])).count("1") == int(r["keep"]); cells[r["keep"], r["err_min"]][r["event_id"]].append(new[r["event_id"], key(r)])
    rnd = random.Random(7); bad = []; table = []
    for want in json.loads((ROOT / "trust/results.json").read_text())["grid"]:
        if (want["waves_from"], want["clocks"]) != ("test", "coin"): continue
        d = cells["0" if want["keep"] == "all" else str(want["keep"]), str(want["clock_error_min"])]; W = [[round(x[1], 1) for x in v] for v in d.values()]; every = [m for w in W for m in w]
        got = dict(waves=len(W), middle_km=median(every), warned_pct=100 * sum(not x[2] for v in d.values() for x in v) / len(every), **{f"within_{L}": 100 * sum(m <= L for m in every) / len(every) for L in (100, 300, 1000)})
        meds = sorted(float(np.median([m for w in rnd.choices(W, k=len(W)) for m in w])) for _ in range(1000)); got["middle_ci"] = [round(meds[25], 1), round(meds[974], 1)]     # other redraws, so only close, never equal
        row = dict(keep=want["keep"], clock_error_min=want["clock_error_min"], **{k: round(v, 1) if isinstance(v, float) else v for k, v in got.items()}, first_script_middle_ci=want["middle_ci"]); table.append(row)
        bad += [(want["keep"], want["clock_error_min"], k, got[k], want[k]) for k in ("waves", "middle_km", "warned_pct", "within_100", "within_300", "within_1000") if abs(got[k] - want[k]) > .051]
    out = dict(label="done after the main test", cases_solved_again=len(new), runs_checked=len(runs), different_pin=other_pin, different_warning=other_warn, table_cells=len(table), numbers_that_differ=bad, table=table)
    (ROOT / "trust/recount.json").write_text(json.dumps(out, indent=1) + "\n"); print({k: v for k, v in out.items() if k != "table"}); [print(r["keep"], r["clock_error_min"], r["middle_km"], r["middle_ci"], r["first_script_middle_ci"]) for r in table]
    sys.exit(bool(bad or other_pin or other_warn))

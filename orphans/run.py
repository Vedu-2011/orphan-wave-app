"""Run the frozen solver on NOAA's tsunamis with an unknown or doubtful source. Plan: orphans/PLAN.md.
  python orphans/run.py pick    choose events and rows (no solver)   -> orphans/events.csv, orphans/clocks.csv
  python orphans/run.py solve   trip times + solver, once             -> orphans/results.json, orphans/examples/*.csv"""
import csv, datetime as dt, json, pathlib, subprocess, sys
from collections import Counter, defaultdict
import numpy as np
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / "scripts"))
from geo import ROOT, R, CD, CNY, CNX, hav
import travel
from locate import LA, LO, NOPE, answers, cost, locate
from clean import MAXG, SNAP_KM, spread
EXTRA = 1856                                     # Kamchatka 1956: type 6 rows, reported apart

def why_listed(e):
    w = []
    if e.get("causeCode") in (None, 0, 2): w.append("cause unknown or questionable")
    if e["eventValidity"] in (0, 1, 2): w.append(f"validity {e['eventValidity']}")
    if e.get("latitude") is None or e.get("longitude") is None: w.append("no source position")
    return w

def clock(r):
    """hours since the first day of the event's month; None when any part is missing"""
    if any(r.get(k) is None for k in ("year", "month", "arrDay", "arrHour", "arrMin")): return None
    base = dt.datetime(max(r["year"], 1), r["month"], 1); return (r["arrDay"] - 1) * 24 + r["arrHour"] + r["arrMin"] / 60

def pick():
    ev = json.loads((ROOT / "raw/events.json").read_text()); by = defaultdict(list)
    for r in json.loads((ROOT / "raw/runups.json").read_text()): by[r["tsunamiEventId"]].append(r)
    S = travel.Sea(); listed = [e for e in ev if why_listed(e)]; out, rows_out, drops, short = [], [], Counter(), []
    print("events in the list", len(ev), "| cause or source unknown or doubtful", len(listed), "| with any reading", sum(bool(by[e["id"]]) for e in listed), "| with any gauge clock", sum(any(r.get("typeMeasurementId") in (2, 3) and clock(r) is not None for r in by[e["id"]]) for e in listed))
    for e in listed:
        kept = {}
        for r in sorted((r for r in by[e["id"]] if clock(r) is not None), key=lambda r: (clock(r), r["id"])):
            types = (2, 3, 6) if e["id"] == EXTRA else (2, 3)
            if r.get("typeMeasurementId") not in types: drops["not a gauge"] += 1; continue
            if r["doubtful"] not in ("n", "m", "a"): drops["marked doubtful"] += 1; continue
            if r.get("latitude") is None or r.get("longitude") is None: drops["no position"] += 1; continue
            node, km = S.snap(r["latitude"], r["longitude"]); k = (round(r["latitude"], 2), round(r["longitude"], 2))
            if km > SNAP_KM: drops["far from sea"] += 1; continue
            if k in kept: drops["same spot"] += 1; continue
            kept[k] = dict(r, tt=clock(r), node=int(node), snap=float(km))
        if len(kept) < 4:
            if len(kept) >= 2: short.append((e["id"], e["year"], e["locationName"], len(kept)))
            continue
        used = set(spread(list(kept.values()), MAXG))
        out.append([e["id"], int(e["id"] == EXTRA), e["year"], e.get("month"), e.get("day"), e["locationName"], e.get("country"), e.get("causeCode"), e["eventValidity"], e.get("latitude"), e.get("longitude"), len(kept), len(used), "; ".join(why_listed(e))])
        for r in sorted(kept.values(), key=lambda r: (r["tt"], r["id"])):
            rows_out.append([e["id"], r["id"], r["locationName"], r["latitude"], r["longitude"], r["arrDay"], r["arrHour"], r["arrMin"], round(r["tt"] * 60), r["typeMeasurementId"], r["doubtful"], round(r["snap"], 1), r["node"], int(r["id"] in used)])
    for name, head, rows in (("events.csv", "event_id exception year month day place country cause_code validity noaa_lat noaa_lon clocks used listed_because".split(), out), ("clocks.csv", "event_id row_id gauge lat lon day hour minute clock_minutes type flag snap_km node used".split(), rows_out)):
        with open(HERE / name, "w", newline="") as f: w = csv.writer(f); w.writerow(head); w.writerows(rows)
    for o in out: print(o)
    print("dropped", dict(drops)); print("2 or 3 clocks only", short)

def trips(n):
    x = travel.dijkstra(travel.S.t, directed=True, indices=n); v = np.where(travel.S.rep >= 0, x[travel.S.rep], np.inf) * 1200.
    np.savez_compressed(ROOT / f"work/tt/{n}.npz", t=np.where(np.isfinite(v) & (v < NOPE - .5), np.round(np.where(np.isfinite(v), v, 0)), NOPE).astype("<u2"))

def solve():
    if (HERE / "results.json").exists(): sys.exit("already run once: orphans/results.json is there")
    dirty = subprocess.run(["git", "status", "--porcelain", "--", "orphans", "scripts", "settings.json"], cwd=ROOT, capture_output=True, text=True).stdout
    if dirty.strip(): sys.exit("commit the plan and code first:\n" + dirty)
    st = json.loads((ROOT / "settings.json").read_text()); by = defaultdict(list)
    for r in csv.DictReader(open(HERE / "clocks.csv")):
        if r["used"] == "1": by[r["event_id"]].append(r)
    travel.S = travel.Sea()
    for n in sorted({int(r["node"]) for v in by.values() for r in v}):
        if not (ROOT / f"work/tt/{n}.npz").exists(): trips(n)
    half = np.radians(CD / 2); area = (R ** 2 * np.radians(CD) * (np.sin(np.radians(LA) + half) - np.sin(np.radians(LA) - half)))
    res = []
    for e in csv.DictReader(open(HERE / "events.csv")):
        rows = by[e["event_id"]]; t0 = min(int(r["clock_minutes"]) for r in rows); t = np.array([(int(r["clock_minutes"]) - t0) / 60 for r in rows])
        T = np.stack([np.where(v == NOPE, np.inf, v / 1200.) for v in (np.load(ROOT / f"work/tt/{r['node']}.npz")["t"].ravel() for r in rows)])
        r = locate(t, T, st); ok = np.where(np.isfinite(T).all(0))[0]; c = cost(t, T[:, ok].astype(float), st["rule"], st["a"], st["b"]).round(6)
        pin = int(ok[c.argmin()]); patch = ok[c <= c.min() + st["delta"]]
        assert abs(LA[pin] - r["lat"]) < 1e-9 and abs(LO[pin] - r["lon"]) < 1e-9
        start = t - T[:, pin]; w = 1 / (st["a"] + st["b"] * T[:, pin]); o = np.argsort(start, kind="stable"); cw = np.cumsum(w[o]); mid = start[o][(cw >= cw[-1] / 2 - 1e-12).argmax()]
        why = "fewer than 4 gauges" if len(rows) < st["min_gauges"] else "many far-apart places fit" if r["patch_km"] > st["max_patch_km"] else "clocks disagree too much" if r["disagree_min"] > st["max_disagree_min"] else None
        leave = []
        for i in range(len(rows)):
            k = np.arange(len(rows)) != i; q = locate(t[k], T[k], st); leave.append(dict(without=rows[i]["gauge"], moves_km=round(float(hav(q["lat"], q["lon"], r["lat"], r["lon"])))))
        m = mid * 60 + t0
        res.append(dict(event_id=int(e["event_id"]), exception=e["exception"] == "1", year=int(e["year"]), month=int(e["month"]), place=e["place"], cause_code=e["cause_code"], validity=int(e["validity"]), listed_because=e["listed_because"], clocks=int(e["clocks"]), used=len(rows),
            answered=answers(r, len(rows), st), why=why, lat=r["lat"], lon=r["lon"], disagree_min=round(r["disagree_min"], 1), patch_km=round(r["patch_km"]), patch_squares=len(patch), patch_area_km2=round(float(area[patch].sum())),
            start=f"day {int(m // 1440) + 1} {int(m % 1440 // 60):02d}:{int(m % 60):02d}", noaa_km=round(float(hav(r["lat"], r["lon"], float(e["noaa_lat"]), float(e["noaa_lon"])))) if e["noaa_lat"] else None,
            gauges=[dict(gauge=g["gauge"], late_min=round(float((s - mid) * 60)), trip_min=round(float(x * 60))) for g, s, x in zip(rows, start, T[:, pin])], leave_one_out=leave))
        (HERE / "examples").mkdir(exist_ok=True)
        with open(HERE / f"examples/{e['event_id']}.csv", "w", newline="") as f:
            w = csv.writer(f); w.writerow(["gauge", "latitude", "longitude", "time"]); w.writerows([g["gauge"], g["lat"], g["lon"], int(g["clock_minutes"]) - t0] for g in rows)
    (HERE / "results.json").write_text(json.dumps(res, indent=1) + "\n")
    for r in res: print({k: v for k, v in r.items() if k not in ("gauges", "leave_one_out")}); print("   ", [(g["gauge"], g["late_min"]) for g in r["gauges"]]); print("   leave one out", [(x["without"], x["moves_km"]) for x in r["leave_one_out"]])
if __name__ == "__main__": dict(pick=pick, solve=solve)[sys.argv[1]]()

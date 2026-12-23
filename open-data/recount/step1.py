"""Rebuild groups and kept rows from raw, from the words of PREREG only."""
import json, csv, hashlib, datetime as dt, collections, pathlib, sys
import numpy as np
from scipy.spatial import cKDTree
from scipy import ndimage
ROOT = pathlib.Path(__file__).resolve().parents[1]; HERE = ROOT / "recount"
ev = {e["id"]: e for e in json.load(open(ROOT/"raw/events.json"))}
ru = json.load(open(ROOT/"raw/runups.json")); ran = set(json.load(open(ROOT/"data/trial_ids.json"))["ran"])
arr = list(csv.DictReader(open(ROOT/"data/arrivals.csv"))); drp = {int(r["row_id"]): r["reason"] for r in csv.DictReader(open(ROOT/"data/dropped.csv"))}
evc = {int(r["event_id"]): r for r in csv.DictReader(open(ROOT/"data/events.csv"))}
# sea distance: my own, nearest sea cell in a connected body of 300+ cells
sea = np.load(ROOT/"work/grid10m.npz")["sea"]; lab, n = ndimage.label(sea)
par = list(range(n+1))
def find(x):
    while par[x] != x: x = par[x]
    return x
for r in range(960):
    for d in (0,):
        if 0 <= r+d < 960 and lab[r, 0] and lab[r+d, -1]: par[find(lab[r, 0])] = find(lab[r+d, -1])
lab = np.array([find(i) for i in range(n+1)])[lab]; big = (np.bincount(lab.ravel())[lab] >= 300) & sea
y, x = np.where(big); xyz = lambda a, o: np.c_[np.cos(np.radians(a))*np.cos(np.radians(o)), np.cos(np.radians(a))*np.sin(np.radians(o)), np.sin(np.radians(a))]
tree = cKDTree(xyz(-80+(y+.5)/6, -180+(x+.5)/6))
snap = lambda a, o: 2*6371*np.arcsin(tree.query(xyz(np.array([a]), np.array([o])))[0][0]/2)

def clock(r):
    """minutes from the quake to the arrival clock, or None"""
    if any(r.get(k) is None for k in ("arrDay", "arrHour", "arrMin")): return None
    try: t0 = dt.datetime(r["year"], r["month"], r["day"], r["hour"], r["minute"])
    except (KeyError, ValueError, TypeError): return None
    c = []
    for dm in (0, 1):
        m = r["month"]+dm; yy = r["year"]+(m > 12); m = (m-1) % 12+1
        try: v = (dt.datetime(yy, m, r["arrDay"], r["arrHour"] , r["arrMin"])-t0).total_seconds()/60
        except ValueError: continue
        c.append(v)
    c = [v for v in c if v > -1440]
    return min(c, key=abs) if c else None

def rebuild(old):      # old = the first count: blank hours are not a time, hour-only rows kept as :00
    by = collections.defaultdict(list); why = {}
    for r in ru:
        h, m = r.get("travHours"), r.get("travMins")
        if h is None and m is None: continue
        i = r["id"]; e = ev.get(r["tsunamiEventId"], {})
        if r.get("typeMeasurementId") not in (2, 3): why[i] = "type"; continue
        if r["doubtful"] != "n": why[i] = "doubtful"; continue
        if r.get("latitude") is None or r.get("longitude") is None: why[i] = "pos"; continue
        if e.get("eventValidity") not in (3, 4) or e.get("latitude") is None or e.get("longitude") is None: why[i] = "event"; continue
        if old and h is None: why[i] = "blankhour"; continue
        t = (h or 0)*60+(m or 0); ck = clock(r); houronly = m is None
        if h is None and not m: why[i] = "zero"; continue
        if not old and houronly and ck is not None and 0 <= ck-t < 60: t = ck; houronly = False
        if t <= 0: why[i] = "zero"; continue
        if ck is not None and abs(ck-t) > 5 and not old: why[i] = "clock"; continue
        if snap(r["latitude"], r["longitude"]) > 60: why[i] = "snap"; continue
        by[r["tsunamiEventId"]].append(dict(id=i, t=t, la=r["latitude"], lo=r["longitude"], ho=houronly))
    out = {}
    for k, L in by.items():
        def dedupe(L):
            seen = {}
            for g in sorted(L, key=lambda g: (g["t"], g["id"])): seen.setdefault((round(g["la"], 2), round(g["lo"], 2)), g)
            return list(seen.values())
        if not old:
            sure = [g for g in L if not g["ho"]]
            if len(dedupe(sure)) >= 3: L = sure
        out[k] = dedupe(L)
        for g in L:
            if g not in out[k]: why[g["id"]] = "repeat"
    return out, why

old, _ = rebuild(True); new, why = rebuild(False)
odd = lambda k: int(hashlib.md5(f"{k}.npz".encode()).hexdigest(), 16) % 2
grp = {}
for k, L in old.items():
    n = len(L)
    if n >= 6: grp[k] = "seen" if odd(k) and k in ran else "practice" if not odd(k) or k not in ran else "seen"
    elif n >= 4: grp[k] = "fresh"
print("mine", collections.Counter(grp.values()), "theirs", collections.Counter(r["group"] for r in evc.values()))
bad = {k: (grp.get(k), evc.get(k, {}).get("group"), len(old.get(k, [])), len(new.get(k, [])), k in ran) for k in set(grp) | set(evc) if grp.get(k) != evc.get(k, {}).get("group")}
print("group differences", bad)
th = {}
for r in arr: th[int(r["row_id"])] = r
mine = {g["id"]: (k, g) for k in evc for g in new.get(k, [])}
print("rows mine", len(mine), "theirs", len(th))
rid = {r["id"]: r for r in ru}
o1 = [i for i in mine if i not in th]; o2 = [i for i in th if i not in mine]
show = lambda i: {k: rid[i].get(k) for k in ("tsunamiEventId", "locationName", "latitude", "longitude", "travHours", "travMins", "day", "hour", "minute", "arrDay", "arrHour", "arrMin")}
for i in o1[:40]: print("only mine", i, drp.get(i), show(i), clock(rid[i]))
for i in o2[:40]: print("only theirs", i, why.get(i), show(i), th[i]["travel_minutes"], clock(rid[i]))
dt_ = [(i, mine[i][1]["t"], float(th[i]["travel_minutes"])) for i in mine if i in th and abs(mine[i][1]["t"]-float(th[i]["travel_minutes"])) > .01]
print("time differs", len(dt_), dt_[:10])
ds = [abs(snap(float(r["lat"]), float(r["lon"]))-float(r["snap_km"])) for r in arr]; print("snap max gap", max(ds))
pos = [i for i in th if abs(float(th[i]["lat"])-rid[i]["latitude"])+abs(float(th[i]["lon"])-rid[i]["longitude"]) > .002]; print("position differs", len(pos))
e2 = [k for k, r in evc.items() if abs(float(r["source_lat"])-ev[k]["latitude"])+abs(float(r["source_lon"])-ev[k]["longitude"]) > .002 or int(r["kept_gauges"]) != len(new.get(k, []))
      or (ev[k].get("eqMagnitude") or None) != (float(r["magnitude"]) if r["magnitude"] else None) or int(r["cause_code"]) != ev[k]["causeCode"]]; print("events.csv field differs", [(k, evc[k], len(new.get(k, []))) for k in e2][:10])
# picks: first to see the wave, then farthest from those picked, up to 12
def hav(a, b, c, d):
    a, b, c, d = map(np.radians, (a, b, c, d)); return 12742*np.arcsin(np.sqrt(np.sin((c-a)/2)**2+np.cos(a)*np.cos(c)*np.sin((d-b)/2)**2))
pickdiff = []
for k in evc:
    L = sorted((r for r in arr if int(r["event_id"]) == k), key=lambda r: (float(r["travel_minutes"]), int(r["row_id"])))
    la, lo = (np.array([float(r[c]) for r in L]) for c in ("lat", "lon")); p = [0]; d = hav(la[0], lo[0], la, lo)
    while len(p) < min(12, len(L)): j = int(d.argmax()); p.append(j); d = np.minimum(d, hav(la[j], lo[j], la, lo))
    a = {L[j]["row_id"] for j in p}; b = {r["row_id"] for r in L if r["used"] == "1"}
    if a != b: pickdiff.append((k, len(a-b)))
print("used-gauge picks differ", pickdiff)
print("fresh kept gauges", collections.Counter(evc[k]["used_gauges"] for k in evc if evc[k]["group"] == "fresh"))
print("doubtful values among timed gauge rows", collections.Counter(r["doubtful"] for r in ru if r.get("typeMeasurementId") in (2, 3) and (r.get("travHours") is not None or r.get("travMins") is not None)))
json.dump(dict(groups_mine=collections.Counter(grp.values()), group_differences=bad, rows_mine=len(mine), rows_theirs=len(th), only_mine=o1, only_theirs=o2, time_differs=dt_, picks_differ=pickdiff), open(HERE/"step1.json", "w"), indent=1, default=str)
sp = json.load(open(ROOT/"data/split.json"))
print({k: {a: b for a, b in sp[str(k)].items() if a != "used"} for k in (5402, 2402, 1578, 1605, 5873)})
for k in (5402, 2402, 1578, 1605, 5873):
    for r in ru:
        if r["tsunamiEventId"] == k and (r.get("travHours") is not None or r.get("travMins") is not None): print(k, r["id"], r["typeMeasurementId"], r["doubtful"], r["locationName"], r["latitude"], r["longitude"], r.get("travHours"), r.get("travMins"), clock(r), why.get(r["id"]), "|", drp.get(r["id"]))
print("early-trial list: practice events not in it", [k for k, r in evc.items() if r["group"] == "practice" and k not in ran], "odd-md5 practice", [k for k, r in evc.items() if r["group"] == "practice" and odd(k)], "even-md5 seen", [k for k, r in evc.items() if r["group"] == "seen" and not odd(k)], "fresh in trial", [k for k, r in evc.items() if r["group"] == "fresh" and k in ran], "trial not scored", [k for k in ran if k not in evc])

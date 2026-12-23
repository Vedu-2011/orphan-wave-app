"""Raw catalogue -> data/arrivals.csv (kept rows), data/dropped.csv (every other timed row, with the reason),
data/split.json (which event is in which group) and work/jobs.json. Never uses the recorded source to judge a row."""
import csv, datetime as dt, hashlib, json
from collections import Counter, defaultdict
import numpy as np
from geo import ROOT, hav
from travel import Sea
MAXG, SNAP_KM, CLOCK_MIN = 12, 60, 5
EV = {e["id"]: e for e in json.loads((ROOT / "raw/events.json").read_text())}
RU = json.loads((ROOT / "raw/runups.json").read_text())

def travel(r): return (r.get("travHours") or 0) + (r.get("travMins") or 0) / 60        # blank hours, minutes 48 = 48 minutes
def clock_gap(r, e):
    """minutes between the catalogue's arrival clock and its own travel time, None when either is missing"""
    if any(r.get(k) is None for k in ("arrDay", "arrHour", "arrMin")) or any(e.get(k) is None for k in ("month", "day", "hour", "minute")): return None
    o = dt.datetime(max(e["year"], 1), e["month"], e["day"], e["hour"], e["minute"])
    want = o + dt.timedelta(hours=travel(r)); best = None
    for add in range(-1, 4):
        d = (o + dt.timedelta(days=add)).date()
        if d.day == r["arrDay"]:
            g = abs((dt.datetime(d.year, d.month, d.day, r["arrHour"] % 24, r["arrMin"]) - want).total_seconds()) / 60
            best = g if best is None else min(best, g)
    return best if best is not None else 1e6

def reason(r, e):
    if r.get("typeMeasurementId") not in (2, 3): return "not a tide gauge or deep-ocean gauge reading"
    if r["doubtful"] != "n": return "catalogue marks it doubtful"
    if r.get("latitude") is None or r.get("longitude") is None: return "no gauge position"
    if travel(r) <= 0: return "travel time zero or negative"
    if e is None or e["eventValidity"] < 3 or e.get("latitude") is None or e.get("longitude") is None: return "event unsure or has no recorded source"
    g = clock_gap(r, e)
    if g is not None and g > CLOCK_MIN: return "arrival clock and travel time disagree by more than 5 minutes"

def spread(rows, k):
    """first gauge to see the wave, then keep adding the gauge farthest from those already picked"""
    rows = sorted(rows, key=lambda r: (r["tt"], r["id"])); pick = [0]
    la = np.array([r["latitude"] for r in rows]); lo = np.array([r["longitude"] for r in rows]); d = hav(la[0], lo[0], la, lo)
    while len(pick) < min(k, len(rows)):
        i = int(np.argmax(np.where(np.isin(np.arange(len(rows)), pick), -1, d))); pick.append(i); d = np.minimum(d, hav(la[i], lo[i], la, lo))
    return [rows[i]["id"] for i in pick]

def main():
    S = Sea(); timed = sorted((r for r in RU if r.get("travHours") is not None or r.get("travMins") is not None), key=lambda r: (travel(r), r["id"]))   # earliest first, so a repeat spot keeps its first arrival
    drop, by, rawn = [], defaultdict(dict), defaultdict(set)
    for r in timed:
        e = EV.get(r["tsunamiEventId"]); why = reason(r, e)
        if r.get("travHours") is not None and why in (None, "arrival clock and travel time disagree by more than 5 minutes"): rawn[r["tsunamiEventId"]].add((round(r["latitude"], 2), round(r["longitude"], 2)))
        if why is None:
            r["tt"] = travel(r); node, km = S.snap(r["latitude"], r["longitude"]); r["node"], r["snap"] = int(node), float(km); k = (round(r["latitude"], 2), round(r["longitude"], 2))
            if km > SNAP_KM: why = "more than 60 km from open sea on the depth grid"
            elif k in by[r["tsunamiEventId"]]: why = "second reading at the same spot"
            else: by[r["tsunamiEventId"]][k] = r
        if why: drop.append((r, why))
    for k, v in by.items():                      # hour given, minutes blank, no clock to settle it: up to 59 minutes unsure
        for spot in [x for x, r in v.items() if r.get("travMins") is None and clock_gap(r, EV[k]) is None]:
            if len(v) > 3: drop.append((v.pop(spot), "minutes blank, only the hour is known"))
            else: print("kept an hour-only time because the event has just 3 gauges", k, v[spot]["locationName"])
    split = {}; ran = set(json.loads((ROOT / "data/trial_ids.json").read_text())["ran"])
    for k, n in ((k, len(v)) for k, v in rawn.items()):
        if n >= 6: g = "seen" if k in ran and int(hashlib.md5(f"{k}.npz".encode()).hexdigest(), 16) % 2 else "practice"
        elif n >= 4: g = "fresh"
        else: continue
        kept = list(by.get(k, {}).values()); e = EV[k]
        split[k] = dict(group=g, listed_gauges=n, kept_gauges=len(kept), scorable=len(kept) >= 3, used=spread(kept, MAXG) if len(kept) >= 3 else [])
    used = {i for s in split.values() for i in s["used"]}
    for k, v in by.items():
        if k not in split: drop += [(r, "event has fewer than 4 timed gauges") for r in v.values()]
    cols = ["event_id", "row_id", "year", "place", "lat", "lon", "travel_minutes", "gauge_type", "snap_km", "node", "used"]
    with open(ROOT / "data/arrivals.csv", "w", newline="") as f:
        w = csv.writer(f); w.writerow(cols)
        for k in sorted(split):
            for r in sorted(by.get(k, {}).values(), key=lambda r: (r["tt"], r["id"])):
                w.writerow([k, r["id"], r["year"], r["locationName"], r["latitude"], r["longitude"], round(r["tt"] * 60), {2: "tide gauge", 3: "deep-ocean gauge"}[r["typeMeasurementId"]], round(r["snap"], 1), r["node"], int(r["id"] in used)])
    with open(ROOT / "data/dropped.csv", "w", newline="") as f:
        w = csv.writer(f); w.writerow(["row_id", "event_id", "year", "place", "lat", "lon", "travel_hours", "travel_mins", "reason"])
        for r, why in sorted(drop, key=lambda x: x[0]["id"]): w.writerow([r["id"], r["tsunamiEventId"], r["year"], r.get("locationName"), r.get("latitude"), r.get("longitude"), r.get("travHours"), r.get("travMins"), why])
    with open(ROOT / "data/events.csv", "w", newline="") as f:
        w = csv.writer(f); w.writerow(["event_id", "group", "scorable", "kept_gauges", "used_gauges", "year", "month", "day", "place", "country", "cause_code", "magnitude", "source_lat", "source_lon"])
        for k in sorted(split):
            e, s = EV[k], split[k]; w.writerow([k, s["group"], int(s["scorable"]), s["kept_gauges"], len(s["used"]), e["year"], e.get("month"), e.get("day"), e["locationName"], e.get("country"), e.get("causeCode"), e.get("eqMagnitude"), e["latitude"], e["longitude"]])
    (ROOT / "data/split.json").write_text(json.dumps(split, indent=0))
    ids = sorted(split); src, km = S.snap([EV[k]["latitude"] for k in ids], [EV[k]["longitude"] for k in ids])
    gn = {}                                      # practice first, so tuning can begin early
    for g in ("practice", "seen", "fresh"):
        for k in ids:
            if split[k]["group"] == g: gn.update({r["node"]: 1 for r in by.get(k, {}).values() if r["id"] in used})
    (ROOT / "work/jobs.json").write_text(json.dumps(dict(gauge_nodes=list(gn), src_nodes=[int(x) for x in src], src_events=ids, src_snap_km=[round(float(x), 1) for x in km])))
    print("timed rows", len(timed), "kept", sum(len(by.get(k, {})) for k in split), "used", len(used), "dropped", len(drop), "gauge cells", len(gn))
    print(Counter(w for _, w in drop)); print(Counter((s["group"], s["scorable"]) for s in split.values())); print("not scorable", [(k, s["group"], s["kept_gauges"]) for k, s in split.items() if not s["scorable"]])
if __name__ == "__main__": main()

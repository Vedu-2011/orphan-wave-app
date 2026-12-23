"""Find the start of a tsunami from gauge times alone. Same maths for the real sea floor and the flat ocean.

For every 0.5 degree sea square s and gauge i: start_i(s) = arrival_i - trip_i(s).
At the true source every gauge implies the same start time. Two cost rules exist (settings pick one):
  mean     cost = mean |start_i - middle start|                       (hours)
  weighted a gauge the wave needs longer to reach counts for less: weight_i = 1 / (a + b * trip_i(s));
           start = weighted middle; cost = weighted mean |start_i - start|  (hours)
Pin = square with the lowest cost. Patch = all squares with cost <= best + delta.
Patch radius = the distance from the pin that holds 90% of the patch squares. Too big, or too few gauges: "Can't tell"."""
import csv, json
from collections import defaultdict
import numpy as np
from geo import ROOT, CNY, CNX, clat, clon, hav
LA, LO = (x.ravel() for x in np.meshgrid(clat, clon, indexing="ij"))
NOPE = 65535

def wmedian(q, w):
    """lower weighted median down the columns"""
    o = np.argsort(q, 0, kind="stable"); q = np.take_along_axis(q, o, 0); c = np.cumsum(np.take_along_axis(w, o, 0), 0)
    i = (c >= c[-1] / 2 - 1e-12).argmax(0); return np.take_along_axis(q, i[None], 0)[0]

def cost(t, T, rule, a=None, b=None):
    q = t[:, None] - T
    if rule == "mean": return np.abs(q - np.median(q, 0)).mean(0)
    w = 1 / (a + b * T); return (np.abs(q - wmedian(q, w)) * w).sum(0) / w.sum(0)

def locate(t, T, st):
    """t hours (any clock zero), T [gauge, square] hours with inf where unreachable"""
    ok = np.where(np.isfinite(T).all(0))[0]
    if len(ok) == 0: return None
    c = cost(np.asarray(t, float), T[:, ok].astype(float), st["rule"], st.get("a"), st.get("b")).round(6); i = int(np.argmin(c))   # ties: lowest square number
    pin = ok[i]
    patch = ok[c <= c[i] + st["delta"]]; d = hav(LA[pin], LO[pin], LA[patch], LO[patch])
    rad = float(np.sort(d)[int(np.ceil(.9 * len(d))) - 1])
    q = np.asarray(t, float) - T[:, pin]; resid = float(np.abs(q - np.median(q)).mean() * 60)
    return dict(lat=float(LA[pin]), lon=float(LO[pin]), square=int(pin), cost=float(c[i]), patch_km=round(rad, 1), patch_squares=len(patch), disagree_min=round(resid, 1))

def answers(r, n, st):
    return bool(r) and n >= st["min_gauges"] and r["patch_km"] <= st["max_patch_km"] and r["disagree_min"] <= st["max_disagree_min"]

def load_rows():
    ev = {int(r["event_id"]): r for r in csv.DictReader(open(ROOT / "data/events.csv"))}; by = defaultdict(list)
    for r in csv.DictReader(open(ROOT / "data/arrivals.csv")):
        if r["used"] == "1": by[int(r["event_id"])].append(dict(id=int(r["row_id"]), place=r["place"], lat=float(r["lat"]), lon=float(r["lon"]), t=int(r["travel_minutes"]) / 60, node=int(r["node"])))
    return ev, by

def load_T(rows, flat_kmh=None):
    out = []
    for r in rows:
        v = np.load(ROOT / f"work/tt/{r['node']}.npz")["k" if flat_kmh else "t"].ravel()
        out.append(np.where(v == NOPE, np.inf, v / (flat_kmh or 1200.)))
    return np.stack(out)

def one(rows, st, e):
    """score one event: solver, flat ocean, first gauge"""
    la, lo = float(e["source_lat"]), float(e["source_lon"]); t = [r["t"] for r in rows]; f = min(rows, key=lambda r: (r["t"], r["id"]))
    o = dict(n=len(rows), first_km=float(hav(f["lat"], f["lon"], la, lo)), first_gauge=f["place"])
    for name, v in (("solver", None), ("flat", st["flat_kmh"])):
        r = locate(t, load_T(rows, v), st); o[name] = r; o[name + "_km"] = float(hav(r["lat"], r["lon"], la, lo)) if r else None
    o["answered"] = answers(o["solver"], len(rows), st); return o

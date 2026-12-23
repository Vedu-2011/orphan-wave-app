"""My own recount of every pin, miss and summary. Reads data/arrivals.csv, data/events.csv, work/tt, settings.json. Never reads results/."""
import csv, json, math, pathlib, collections, sys
import numpy as np
ROOT = pathlib.Path(__file__).resolve().parents[1]; S = json.load(open(ROOT/"settings.json"))
lat = -74.75+.5*np.arange(300); lon = -179.75+.5*np.arange(720); LA = np.repeat(lat, 720); LO = np.tile(lon, 300)
def gc(a, b, c, d):
    a, b, c, d = map(np.radians, (a, b, c, d))
    x = np.sqrt((np.cos(c)*np.sin(d-b))**2+(np.cos(a)*np.sin(c)-np.sin(a)*np.cos(c)*np.cos(d-b))**2)
    return 6371*np.arctan2(x, np.sin(a)*np.sin(c)+np.cos(a)*np.cos(c)*np.cos(d-b))
def solve(raw, unit, T):
    """raw: gauges x squares integers, unit: per hour; T hours"""
    ok = np.flatnonzero((raw != 65535).all(0)); trip = raw[:, ok]/unit; st = T[:, None]-trip; w = 1/(S["a"]+S["b"]*trip)
    # lower weighted median without sorting: smallest start whose running weight (all starts <= it) reaches half
    half = w.sum(0)/2-1e-12; mid = np.full(len(ok), np.inf)
    for g in range(len(T)):
        run = (w*(st <= st[g])).sum(0); mid = np.where((run >= half) & (st[g] < mid), st[g], mid)
    c = np.round((w*abs(st-mid)).sum(0)/w.sum(0), 6); b = int(c.argmin()); p = ok[b]
    patch = ok[c <= c[b]+S["delta"]]; d = np.sort(gc(LA[p], LO[p], LA[patch], LO[patch])); rad = d[math.ceil(.9*len(d))-1]
    dis = np.abs(st[:, b]-np.median(st[:, b])).mean()*60
    return LA[p], LO[p], rad, dis
if __name__ == "__main__":
    A = collections.defaultdict(list)
    for r in csv.DictReader(open(ROOT/"data/arrivals.csv")): A[r["event_id"]].append(r)
    out = []
    for e in csv.DictReader(open(ROOT/"data/events.csv")):
        L = A[e["event_id"]]; U = [r for r in L if r["used"] == "1"]; T = np.array([float(r["travel_minutes"]) for r in U])/60
        z = [np.load(ROOT/f"work/tt/{r['node']}.npz") for r in U]; sa, so = float(e["source_lat"]), float(e["source_lon"])
        p = solve(np.array([q["t"].ravel() for q in z]).astype(float), 1200., T); f = solve(np.array([q["k"].ravel() for q in z]).astype(float), S["flat_kmh"], T)
        F = min(L, key=lambda r: (float(r["travel_minutes"]), int(r["row_id"])))
        tie = [float(gc(sa, so, float(r["lat"]), float(r["lon"]))) for r in L if r["travel_minutes"] == F["travel_minutes"]]
        out.append(dict(id=int(e["event_id"]), group=e["group"], n=len(U), mag=float(e["magnitude"] or "nan"), cause=int(e["cause_code"]), pin_lat=p[0], pin_lon=p[1], miss=float(gc(sa, so, p[0], p[1])),
            first=float(gc(sa, so, float(F["lat"]), float(F["lon"]))), first_ties=len(tie), first_tie_mean=float(np.mean(tie)), flat_lat=f[0], flat_lon=f[1], flat=float(gc(sa, so, f[0], f[1])), patch=float(p[2]), dis=float(p[3]),
            answered=bool(len(U) >= S["min_gauges"] and p[2] <= S["max_patch_km"] and p[3] <= S["max_disagree_min"]),
            nearest_gauge_min=float(T.min()*60), nearest_used_km=float(min(gc(sa, so, float(r["lat"]), float(r["lon"])) for r in U)), pin_to_gauge=float(min(gc(p[0], p[1], float(r["lat"]), float(r["lon"])) for r in U)), src_cost=None))
    def wil(k, n):
        if not n: return None
        z = 1.959964; q = k/n; c = (q+z*z/2/n)/(1+z*z/n); h = z*math.sqrt(q*(1-q)/n+z*z/4/n/n)/(1+z*z/n); return [k, n, k/n, c-h, c+h]
    rng = np.random.default_rng(777)
    def summ(L):
        if not L: return dict(n=0)
        M = np.array([[r["miss"], r["first"], r["flat"]] for r in L]); B = np.median(M[rng.integers(0, len(L), (10000, len(L)))], 1); q = lambda v: [float(x) for x in np.percentile(v, [2.5, 97.5])]
        m = np.median(M, 0)
        d = dict(n=len(L), median=dict(zip(("solver", "first", "flat"), map(float, m))), ci=dict(solver=q(B[:, 0]), first=q(B[:, 1]), flat=q(B[:, 2])), far=(M > 1000).sum(0).tolist())
        for j, nm in ((1, "first"), (2, "flat")):
            d["gap_"+nm] = [float(m[j]-m[0])]+q(B[:, j]-B[:, 0]); d["closer_"+nm] = wil(int((M[:, 0] < M[:, j]).sum()), len(L)); d["ties_"+nm] = int((M[:, 0] == M[:, j]).sum())
        return d
    res = {}
    for g in ("practice", "seen", "fresh"):
        L = [r for r in out if r["group"] == g]; eq = lambda r: r["cause"] == 1
        res[g] = dict(all=summ(L), answered=summ([r for r in L if r["answered"]]), cant_tell=summ([r for r in L if not r["answered"]]), big=summ([r for r in L if eq(r) and r["mag"] >= 8]), smaller=summ([r for r in L if eq(r) and not r["mag"] >= 8]), other=summ([r for r in L if not eq(r)]))
    json.dump(dict(summary=res, events=out), open(ROOT/"recount/recount.json", "w"), indent=1)
    for g in res:
        for k, v in res[g].items(): print(g, k, json.dumps(v, default=str))

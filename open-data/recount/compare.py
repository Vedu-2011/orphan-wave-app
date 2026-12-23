"""Compare recount.json (saved first) with results/, then side checks on the baselines. The side checks were not in the plan."""
import csv, json, collections, math
import numpy as np
import recount as rc
from recount import ROOT, S, gc
me = json.load(open(ROOT/"recount/recount.json")); E = {r["id"]: r for r in me["events"]}; rep = {}
for g in ("practice", "seen", "fresh"):
    T = list(csv.DictReader(open(ROOT/f"results/events_{g}.csv"))); s = json.load(open(ROOT/f"results/summary_{g}.json"))
    ids = {int(r["event_id"]) for r in T} == {r["id"] for r in me["events"] if r["group"] == g}; mx = collections.defaultdict(float); bad = []
    for r in T:
        m = E[int(r["event_id"])]
        for a, b in (("pin_lat", "pin_lat"), ("pin_lon", "pin_lon"), ("solver_km", "miss"), ("first_km", "first"), ("flat_km", "flat"), ("patch_km", "patch"), ("disagree_min", "dis")):
            d = abs(float(r[a])-m[b]); mx[a] = max(mx[a], d)
            if d > .11: bad.append((r["event_id"], a, r[a], m[b]))
        if int(r["answered"]) != m["answered"] or int(r["gauges"]) != m["n"]: bad.append((r["event_id"], "answered/gauges"))
    exact = []; ci = 0.; cirow = None
    for a, b in (("all", "all"), ("answered", "answered"), ("cant_tell", "cant_tell"), ("big_quakes_m8_up", "big"), ("smaller_quakes", "smaller"), ("not_a_plain_quake", "other")):
        x, y = s[a], me["summary"][g][b]; chk = [("events", x["events"], y["n"]), ("med", x["solver_median_km"], y["median"]["solver"]), ("far", x["far_misses_over_1000"], y["far"][0])]; cc = [("solver", x["solver_ci"], y["ci"]["solver"])]
        for j, k in ((1, "first"), (2, "flat")):
            z = x[k]; c = y["closer_"+k]; chk += [(k+" med", z["median_km"], y["median"][k]), (k+" gap", z["gap_km"], y["gap_"+k][0]), (k+" closer", z["solver_closer"], c[0]), (k+" lo", z["share_ci"][0], c[3]), (k+" hi", z["share_ci"][1], c[4]), (k+" far", z["far_misses_over_1000"], y["far"][j])]
            cc += [(k, z["median_ci"], y["ci"][k]), (k+" gap", z["gap_ci"], y["gap_"+k][1:])]
        exact += [(a,)+q for q in chk if abs(q[1]-q[2]) > .0511]
        if a == "all": print(g, "all-group intervals, theirs / mine:", [(n, p, [round(v, 1) for v in q]) for n, p, q in cc])
    print(g, "same ids", ids, "max gaps", {k: round(v, 3) for k, v in mx.items()}, "event mismatches", bad, "summary mismatches", exact); rep[g] = dict(event_mismatches=bad, summary_mismatches=exact)
print("\nfirst-gauge time ties", [(r["id"], r["group"], r["first_ties"], round(r["first"]), round(r["first_tie_mean"])) for r in me["events"] if r["first_ties"] > 1])
A = collections.defaultdict(list)
for r in csv.DictReader(open(ROOT/"data/arrivals.csv")): A[int(r["event_id"])].append(r)
ev = {int(r["event_id"]): r for r in csv.DictReader(open(ROOT/"data/events.csv"))}
def binom(k, n): return sum(math.comb(n, i) for i in range(k, n+1))/2**n
speeds = (450, 550, 650, 750); fl = {v: {} for v in speeds}
for k, L in A.items():
    U = [r for r in L if r["used"] == "1"]; T = np.array([float(r["travel_minutes"]) for r in U])/60; raw = np.array([np.load(ROOT/f"work/tt/{r['node']}.npz")["k"].ravel() for r in U]).astype(float); sa, so = float(ev[k]["source_lat"]), float(ev[k]["source_lon"])
    for v in speeds: p = rc.solve(raw, float(v), T); fl[v][k] = float(gc(sa, so, p[0], p[1]))
    O = sorted(L, key=lambda r: (float(r["travel_minutes"]), int(r["row_id"]))); X = np.array([[float(r["lat"]), float(r["lon"])] for r in O])
    E[k]["n_kept"] = len(L)
    for n in (2, 3):
        a, o = np.radians(X[:n]).T; c = np.array([np.cos(a)*np.cos(o), np.cos(a)*np.sin(o), np.sin(a)]).mean(1); E[k][f"mid{n}"] = float(gc(sa, so, np.degrees(np.arctan2(c[2], np.hypot(c[0], c[1]))), np.degrees(np.arctan2(c[1], c[0]))))
rep["side"] = {}
for g in ("practice", "seen", "fresh"):
    I = [r for r in me["events"] if r["group"] == g]; ms = np.array([r["miss"] for r in I]); f = np.array([r["first"] for r in I]); n = len(I); W = lambda b: int((ms < np.array(b)).sum())
    d = dict(solver=float(np.median(ms)), sign_p_vs_first=2*binom(W(f), n), sign_p_vs_flat=2*binom(W([r["flat"] for r in I]), n), paired_median_gain_vs_first=float(np.median(f-ms)),
      flat_by_speed={v: [round(float(np.median([fl[v][r["id"]] for r in I])), 1), W([fl[v][r["id"]] for r in I])] for v in speeds}, middle_of_first_2=[float(np.median([r["mid2"] for r in I])), W([r["mid2"] for r in I])], middle_of_first_3=[float(np.median([r["mid3"] for r in I])), W([r["mid3"] for r in I])],
      pin_within_60km_of_a_gauge=int(sum(r["pin_to_gauge"] <= 60 for r in I)), median_pin_to_gauge=float(np.median([r["pin_to_gauge"] for r in I])), median_source_to_gauge=float(np.median([r["nearest_used_km"] for r in I])))
    for nm, c in (("source<=300km of a gauge", lambda r: r["nearest_used_km"] <= 300), ("source>300km", lambda r: r["nearest_used_km"] > 300)):
        J = [r for r in I if c(r)]; d[nm] = [len(J), float(np.median([r["miss"] for r in J])), float(np.median([r["first"] for r in J])), sum(r["miss"] < r["first"] for r in J)]
    rep["side"][g] = d; print("\n"+g, json.dumps(d))
print("\nfresh list"); 
for r in sorted((r for r in me["events"] if r["group"] == "fresh"), key=lambda r: r["miss"]): e = ev[r["id"]]; print(r["id"], e["year"], e["month"], e["day"], e["place"][:26], e["country"][:12], e["magnitude"], "n", r["n"], "| miss %d first %d flat %d patch %d dis %d ans %d" % (r["miss"], r["first"], r["flat"], r["patch"], r["dis"], r["answered"]))
J = [r for r in me["events"] if r["group"] == "fresh" and ev[r["id"]]["country"] == "JAPAN"]; print("fresh in Japan", len(J), np.median([r["miss"] for r in J]), np.median([r["first"] for r in J]), sum(r["miss"] < r["first"] for r in J))
J = [r for r in me["events"] if r["group"] == "fresh" and ev[r["id"]]["country"] != "JAPAN"]; print("fresh elsewhere", len(J), np.median([r["miss"] for r in J]), np.median([r["first"] for r in J]), sum(r["miss"] < r["first"] for r in J))
# rule tie on limits, recomputed from my practice numbers
P = [r for r in me["events"] if r["group"] == "practice"]; print("practice limits", [(L, D, sum(r["patch"] <= L and r["dis"] <= D for r in P), sum(r["patch"] <= L and r["dis"] <= D and r["miss"] > 1000 for r in P), sum(r["patch"] <= L and r["dis"] <= D and r["n"] >= 4 for r in P)) for L in (500, 750, 1000, 1500) for D in (30, 60, 1e9)])
json.dump(rep, open(ROOT/"recount/compare.json", "w"), indent=1)

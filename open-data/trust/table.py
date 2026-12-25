"""Turn trust/runs.csv.gz into trust/results.json and trust/tables.md. Plan: trust/PLAN.md. Everything here is done after the main test."""
import csv, gzip, json, sys
from collections import Counter, defaultdict
from math import comb
from pathlib import Path
sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / "scripts"))
import numpy as np
from locate import load_rows, hav, LA, LO, ROOT
BIG = 1000.; BOOT = 2000; SEED = 20261223; ERR = (0, 1, 5, 15, 30); LEVELS = (0, 10, 7, 5, 4, 3); BINS = ((0, 100), (100, 300), (300, 1000), (1000, 1e9))
EV, BY = load_rows(); ST = json.loads((ROOT / "settings.json").read_text())
RUNS = []
for r in csv.DictReader(gzip.open(HERE / "runs.csv.gz", "rt")):
    RUNS.append({k: (v if k in ("group", "kind") else float(v) if k in ("miss_km", "patch_km", "disagree_min") else int(v)) for k, v in r.items()})
rnd = lambda x, d=1: None if x is None else round(float(x), d)
ci = lambda v, d=1: [rnd(x, d) for x in np.percentile(v, [2.5, 97.5])]

# ---------- 1. the main table ----------
G = defaultdict(lambda: defaultdict(list))
for r in RUNS:
    s = "test" if r["group"] == "fresh" else "nontest"
    if r["kind"] == "base": G[s, "coin", 0, 0][r["event_id"]].append(r)
    elif r["kind"] in ("coin", "bell"): G[s, r["kind"], r["keep"], r["err_min"]][r["event_id"]].append(r)
def cell(d):
    ids = sorted(d); M = np.array([[r["miss_km"] for r in d[k]] for k in ids]); n = len(ids); i = np.random.default_rng(SEED).integers(0, n, (10000 if M.shape[1] == 1 else BOOT, n))   # 10,000 where nothing is random, as in the main test
    base = np.array([G["test" if EV[k]["group"] == "fresh" else "nontest", "coin", 0, 0][k][0]["miss_km"] for k in ids])
    o = dict(waves=n, repeats=M.shape[1], middle_km=rnd(np.median(M)), middle_ci=ci([np.median(M[j]) for j in i]), same_waves_all_gauges_km=rnd(np.median(base)))
    for L in (100, 300, 1000): p = (M <= L).mean(1); o[f"within_{L}"] = rnd(p.mean() * 100); o[f"within_{L}_ci"] = ci(p[i].mean(1) * 100)
    A = np.array([[r["answered"] for r in d[k]] for k in ids]); o["warned_pct"] = rnd((1 - A).mean() * 100)
    b = M > BIG; o["big_misses_warned_pct"] = rnd((b & (A == 0)).sum() / b.sum() * 100) if b.any() else None; o["no_warning_pct_big"] = rnd((b & (A == 1)).sum() / (A == 1).sum() * 100) if A.any() else None; o["warned_pct_big"] = rnd((b & (A == 0)).sum() / (A == 0).sum() * 100); return o
grid = [dict(waves_from=s, clocks=c, keep=K or "all", clock_error_min=e, **cell(G[s, c, K, e])) for s in ("test", "nontest") for c in ("coin", "bell") for K in LEVELS for e in ERR if (s, c, K, e) in G]

# ---------- 2. the warning ----------
def reason(r):
    n = bin(r["kept"]).count("1"); return "fewer than 4 gauges" if n < ST["min_gauges"] else "patch too wide" if r["patch_km"] > ST["max_patch_km"] else "clocks disagree" if r["disagree_min"] > ST["max_disagree_min"] else "no warning"
def fisher(a, b, c, d):
    n, r, k = a + b + c + d, a + b, a + c; p = lambda x: comb(r, x) * comb(n - r, k - x) / comb(n, k); p0 = p(a)
    return sum(p(x) for x in range(max(0, k - (n - r)), min(r, k) + 1) if p(x) <= p0 * (1 + 1e-9))
def wilson(k, n):
    z = 1.959964; p = k / n; c = p + z * z / 2 / n; h = z * (p * (1 - p) / n + z * z / 4 / n / n) ** .5; return [rnd(max(0, 100 * (c - h) / (1 + z * z / n))), rnd(100 * (c + h) / (1 + z * z / n))]
def warning(rows):
    t = {w: [sum(a <= r["miss_km"] < b if a == 0 else a < r["miss_km"] <= b for r in rows if (r["answered"] == 0) == (w == "warned")) for a, b in ((0, 100.0001), (100, 300), (300, 1000), (1000, 1e9))] for w in ("warned", "no warning")}
    w, q = t["warned"], t["no warning"]; med = {n: rnd(np.median([r["miss_km"] for r in rows if (r["answered"] == 0) == (n == "warned")])) for n in t}
    assert sum(w) + sum(q) == len(rows)
    return dict(waves=len(rows), columns=["up to 100 km", "100 to 300", "300 to 1,000", "over 1,000"], table=t, middle_km=med, big_share_warned=[w[3], sum(w)], big_share_not_warned=[q[3], sum(q)], big_share_not_warned_range=wilson(q[3], sum(q)), big_misses_warned=[w[3], w[3] + q[3]],
                fisher_p=rnd(fisher(w[3], sum(w) - w[3], q[3], sum(q) - q[3]), 3), reasons=dict(Counter(reason(r) for r in rows)), reasons_of_big=dict(Counter(reason(r) for r in rows if r["miss_km"] > BIG)))
base = {s: [r for r in RUNS if r["kind"] == "base" and (r["group"] == "fresh") == (s == "test")] for s in ("test", "nontest")}
# split added after I saw the first tables: the warning limits were tuned on practice waves only, so practice waves cannot show that it works
for s in ("seen", "practice"): base[s] = [r for r in base["nontest"] if r["group"] == s]
base["seen, 6 or more gauges"] = [r for r in base["seen"] if bin(r["kept"]).count("1") >= 6]

# ---------- 3. what predicts a big miss ----------
def gap(la, lo, rows):
    a, b, o, p = (np.radians(x) for x in (la, np.array([r["lat"] for r in rows]), lo, np.array([r["lon"] for r in rows])))
    z = np.sort(np.degrees(np.arctan2(np.sin(p - o) * np.cos(b), np.cos(a) * np.sin(b) - np.sin(a) * np.cos(b) * np.cos(p - o))) % 360); return float(np.diff(np.r_[z, z[0] + 360]).max())
def feats(r):
    g = [x for i, x in enumerate(BY[r["event_id"]]) if r["kept"] >> i & 1]; e = EV[r["event_id"]]; la, lo = (np.array([x[c] for x in g]) for c in ("lat", "lon"))
    s = float(hav(la[:, None], lo[:, None], la[None], lo[None]).max())
    return dict(event_id=r["event_id"], big=r["miss_km"] > BIG, miss_km=r["miss_km"], gauges=len(g), gap_from_pin=gap(LA[r["square"]], LO[r["square"]], g), spread_km=s, one_coast=float(s < 1000), gap_from_source=gap(float(e["source_lat"]), float(e["source_lon"]), g), patch_km=r["patch_km"], disagree_min=r["disagree_min"], warned=1. - r["answered"])
def auc(x, big):
    a, b = x[big], x[~big]; return float((a[:, None] > b[None]).mean() + .5 * (a[:, None] == b[None]).mean()) if len(a) and len(b) else None
def col(F, f): return np.array([x[f] for x in F], float), np.array([x["big"] for x in F])
def auc_ci(F, f, sign):
    by = defaultdict(list)
    for x in F: by[x["event_id"]].append(x)
    P = [col(v, f) for v in by.values()]; n = len(P); v = []
    for j in np.random.default_rng(SEED).integers(0, n, (BOOT, n)):
        a = auc(sign * np.concatenate([P[q][0] for q in j]), np.concatenate([P[q][1] for q in j])); v += [a] if a is not None else []
    return ci(v, 2)
def cut(x, big):
    """risky when x >= c; best (big flagged share) - (others flagged share); a tie takes the stricter cutoff"""
    return max((float((x[big] >= c).mean() - (x[~big] >= c).mean()), float(c)) for c in np.unique(x))[1]
SETS = dict(cut=[feats(r) for r in RUNS if r["kind"] == "mix"], uncut=[feats(r) for r in base["nontest"]], test=[feats(r) for r in base["test"]])
three = ("gauges", "gap_from_pin", "spread_km"); others = ("one_coast", "gap_from_source", "patch_km", "disagree_min", "warned"); pred = {}
for f in three + others:
    x, b = col(SETS["cut"], f); sign = 1 if auc(x, b) >= .5 else -1; c = cut(sign * x, b) * sign; o = dict(risky_when=("at least " if sign > 0 else "at most ") + str(rnd(c)), cutoff=rnd(c, 4), sign=sign)
    for s, F in SETS.items():
        x, b = col(F, f); fl = sign * x >= sign * c - 1e-9
        o[s] = dict(auc=rnd(auc(sign * x, b), 2), auc_ci=auc_ci(F, f, sign), big_flagged=[int((fl & b).sum()), int(b.sum())], others_flagged=[int((fl & ~b).sum()), int((~b).sum())])
    a, q = o["test"]["big_flagged"], o["test"]["others_flagged"]; o["test"]["fisher_p"] = rnd(fisher(a[0], a[1] - a[0], q[0], q[1] - q[0]), 3); pred[f] = o
pick = max(three, key=lambda f: pred[f]["cut"]["auc"])
kuril = next(x for x in SETS["test"] if x["event_id"] == 2257)
bigs = [dict(year=EV[x["event_id"]]["year"], place=EV[x["event_id"]]["place"], **{k: rnd(v) if isinstance(v, float) else v for k, v in x.items() if k != "big"}) for x in SETS["test"] if x["big"]]
# ---------- added after review: evidence that weakens the first reading of the tables ----------
def share(rows): return {n: [sum(r["miss_km"] > BIG for r in q), len(q)] for n in ("warned", "no warning") for q in [[r for r in rows if (r["answered"] == 0) == (n == "warned")]]}
def same_way(r): return r["late"] in (0, r["kept"])
extra = dict(note="runs, not separate waves: each wave is cut 10 times. [over 1,000 km, all]", seen_cut_to={K: share([r for r in RUNS if r["group"] == "seen" and r["kind"] == "coin" and r["keep"] == K and r["err_min"] == 0]) for K in (10, 7)},
             cut_to_test_mix=dict(nontest=share([r for r in RUNS if r["kind"] == "mix"]), seen=share([r for r in RUNS if r["kind"] == "mix" and r["group"] == "seen"])), same_way_runs=[], gauges_within_1000_km={})
for K in (0, 5, 4, 3):
    for e in ERR[1:]:
        q = [r for r in RUNS if r["group"] == "fresh" and r["kind"] == "coin" and (r["keep"], r["err_min"]) == (K, e)]; extra["same_way_runs"].append(dict(keep=K or "all", clock_error_min=e, pct=rnd(100 * np.mean([same_way(r) for r in q])), middle_km_without_them=rnd(np.median([r["miss_km"] for r in q if not same_way(r)]))))
for s, F in (("test", SETS["test"]), ("uncut", SETS["uncut"])): extra["gauges_within_1000_km"][s] = {("yes" if w else "no"): dict(waves=len(q), middle_km=rnd(np.median(q)), over_1000=int(sum(m > BIG for m in q))) for w in (1., 0.) for q in [[x["miss_km"] for x in F if x["one_coast"] == w]]}
out = dict(label="done after the main test", grid=grid, warning={s: warning(v) for s, v in base.items()}, predictors=pred, picked=pick, kuril_1995={k: rnd(v) if isinstance(v, float) else v for k, v in kuril.items()}, test_big_misses=bigs, added_after_review=extra)
(HERE / "results.json").write_text(json.dumps(out, indent=1, default=int) + "\n")

# ---------- readable tables ----------
L = ["# Tables (made by trust/table.py; done after the main test)", ""]
for s, c, h in (("test", "coin", "38 test waves, every clock moved N minutes early or late"), ("nontest", "coin", "125 non-test waves (used for tuning or seen in the early trial), same errors"), ("test", "bell", "38 test waves, bell-curve clock errors, all gauges")):
    L += [f"## {h}", "", "| Gauges kept | Clock error, min | Waves | Middle miss, km (95% range) | Same waves, nothing changed | Within 100 km | Within 300 km | Within 1,000 km | Warned | Big misses warned | No warning, but over 1,000 km | Warned, and over 1,000 km |", "|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for g in grid:
        if (g["waves_from"], g["clocks"]) == (s, c): L.append(f"| {g['keep']} | {g['clock_error_min']} | {g['waves']} | {g['middle_km']:.0f} ({g['middle_ci'][0]:.0f} to {g['middle_ci'][1]:.0f}) | {g['same_waves_all_gauges_km']:.0f} | " + " | ".join(f"{g[f'within_{k}']:.0f}% ({g[f'within_{k}_ci'][0]:.0f} to {g[f'within_{k}_ci'][1]:.0f})" for k in (100, 300, 1000)) + f" | {g['warned_pct']:.0f}% | {g['big_misses_warned_pct']:.0f}% | {'none unwarned' if g['no_warning_pct_big'] is None else format(g['no_warning_pct_big'], '.0f') + '%'} | {g['warned_pct_big']:.0f}% |")
    L.append("")
for s, v in out["warning"].items():
    L += [f"## Warning against miss size, {v['waves']} {s} waves, nothing changed", "", "| | " + " | ".join(v["columns"]) + " | Middle miss, km |", "|---|---|---|---|---|---|"] + [f"| {k} | " + " | ".join(map(str, t)) + f" | {v['middle_km'][k]:.0f} |" for k, t in v["table"].items()] + ["", f"Reasons: {v['reasons']}. Reasons on misses over 1,000 km: {v['reasons_of_big']}. No warning but over 1,000 km: {v['big_share_not_warned'][0]} of {v['big_share_not_warned'][1]} (95% range {v['big_share_not_warned_range'][0]:.0f}% to {v['big_share_not_warned_range'][1]:.0f}%). Fisher p {'= ' + str(v['fisher_p']) if v['fisher_p'] else 'under 0.001'}.", ""]
L += [f"## What predicts a miss over 1,000 km (picked: {pick})", "", "| Measure | Risky when | AUC, cut non-test waves | AUC, uncut non-test | AUC, 38 test waves | Test: big misses flagged | Test: others flagged | p |", "|---|---|---|---|---|---|---|---|"]
for f, o in pred.items(): L.append(f"| {f} | {o['risky_when']} | " + " | ".join(f"{o[s]['auc']} ({o[s]['auc_ci'][0]} to {o[s]['auc_ci'][1]})" for s in SETS) + f" | {o['test']['big_flagged'][0]} of {o['test']['big_flagged'][1]} | {o['test']['others_flagged'][0]} of {o['test']['others_flagged'][1]} | {o['test']['fisher_p']} |")
L += ["", "## The test waves missed by over 1,000 km", "", "| Year | Place | Miss, km | Gauges | Angle gap from pin | Longest gauge-to-gauge distance, km | Warned |", "|---|---|---|---|---|---|---|"] + [f"| {b['year']} | {b['place']} | {b['miss_km']:.0f} | {b['gauges']} | {b['gap_from_pin']:.0f} | {b['spread_km']:.0f} | {'yes' if b['warned'] else '**no**'} |" for b in bigs]
L += ["", "## Added after review", "", "```json", json.dumps(extra, indent=1), "```"]
(HERE / "tables.md").write_text("\n".join(L) + "\n"); print("\n".join(L))

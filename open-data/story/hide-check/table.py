"""Joins the shards into runs.csv and summary.json. python3 table.py <shard.json>..."""
import csv, json, statistics as st, sys, random
from pathlib import Path
P = Path(__file__).parent; S = [json.load(open(f)) for f in sys.argv[1:]]
assert len({(s["seed"], s["n"], s["skipped"]) for s in S}) == 1
rows = sorted((r for s in S for r in s["rows"]), key=lambda r: r["i"]); assert [r["i"] for r in rows] == list(range(S[0]["n"]))
rnd = random.Random(1)
def ci(v):
    m = sorted(st.median(rnd.choices(v, k=len(v))) for _ in range(10000)); return [round(m[250]), round(m[9749])]
def look(k):
    v = [r[k] for r in rows]; km = [x["km"] for x in v]; a = [x["km"] for x in v if x["answered"]]; c = [x["km"] for x in v if not x["answered"]]; f = [x["first_km"] for x in v]
    m = lambda z: round(st.median(z)) if z else None
    return dict(middle_km=m(km), range_95=ci(km), answered=len(a), answered_km=m(a), cant_tell=len(c), cant_tell_km=m(c), over_1000=sum(x > 1000 for x in km),
        answered_over_1000=sum(x > 1000 for x in a), worst_km=round(max(km)), within_100=sum(x <= 100 for x in km), within_300=sum(x <= 300 for x in km), first_gauge_km=m(f), closer_than_first=sum(x < y for x, y in zip(km, f)))
out = dict(seed=S[0]["seed"], spots=len(rows), skipped_no_gauge_can_hear=S[0]["skipped"], usual=look("usual"), one_clock_3h_wrong=look("broken"))
(P / "summary.json").write_text(json.dumps(out, indent=1) + "\n")
with open(P / "runs.csv", "w", newline="") as fh:
    w = csv.writer(fh); w.writerow("i lat lon km answered gauges first_km broken_km broken_answered".split())
    for r in rows: u, b = r["usual"], r["broken"]; w.writerow([r["i"], r["lat"], r["lon"], round(u["km"], 1), int(u["answered"]), u["gauges"], round(u["first_km"], 1), round(b["km"], 1), int(b["answered"])])
print(json.dumps(out, indent=1))

"""Step 3: a SCRIPT (not a person) compares 20 catalogue arrival times with other published tables.
Fixed before looking: same event date, same gauge name (text before the first comma, accents, digits and brackets
removed; exactly one gauge on each side after removing repeat sensors). 10 pairs drawn from the two papers and 10 from the US
National Tsunami Warning Center pages, seed 20261223. All matches are saved as well."""
import csv, datetime as dt, json, random, re, unicodedata
from collections import defaultdict
from geo import ROOT
def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower().split(",")[0]
    s = re.sub(r"\(.*?\)|\bd\d\b|\d", " ", s); return " ".join(re.sub(r"[^a-z ]", " ", s).split())
ev = {int(r["event_id"]): r for r in csv.DictReader(open(ROOT / "data/events.csv"))}
cat = defaultdict(list); raw = {e["id"]: e for e in json.loads((ROOT / "raw/events.json").read_text())}
for r in csv.DictReader(open(ROOT / "data/arrivals.csv")):
    e = ev[int(r["event_id"])]
    if e["month"] and e["day"]: cat[(f'{int(e["year"]):04d}-{int(e["month"]):02d}-{int(e["day"]):02d}', norm(r["place"]))].append(r)
pub = defaultdict(list)
for r in csv.DictReader(open(ROOT / "data/published_arrivals.csv")): pub[(r["source_key"], r["event_date_utc"], norm(r["station"]))].append(r)
def iso(s): return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
M = []
for (src, day, name), L in sorted(pub.items()):
    c = cat.get((day, name), [])
    if len(c) != 1 or not name: continue
    p = L[0]                                              # first listed sensor of the gauge
    if len({norm(x["station"]) for x in L}) != 1: continue
    mins = float(p["travel_minutes"]) if p["travel_minutes"] else (iso(p["arrival_utc"]) - iso(p["origin_utc_in_source"])).total_seconds() / 60
    M.append(dict(source=src, kind="ntwc" if src.startswith("ntwc") else "paper", event_id=c[0]["event_id"], date=day, gauge=c[0]["place"], published_name=p["station"], row_id=c[0]["row_id"], catalogue_min=int(c[0]["travel_minutes"]), published_min=round(mins, 1), gap_min=round(int(c[0]["travel_minutes"]) - mins, 1), group=ev[int(c[0]["event_id"])]["group"]))
rng = random.Random(20261223); S = []
for k in ("paper", "ntwc"):
    pool = [m for m in M if m["kind"] == k]; S += rng.sample(pool, min(10, len(pool)))
for name, rows in (("published_check_20.csv", S), ("published_check_all.csv", M)):
    with open(ROOT / "results" / name, "w", newline="") as f: w = csv.DictWriter(f, rows[0].keys()); w.writeheader(); w.writerows(rows)
def summ(rows):
    g = sorted(abs(r["gap_min"]) for r in rows); n = len(g)
    return dict(n=n, median_abs_gap_min=(g[n // 2] + g[(n - 1) // 2]) / 2 if n else None, within_5=sum(x <= 5 for x in g), within_15=sum(x <= 15 for x in g), over_60=sum(x > 60 for x in g))
out = dict(checked_by="script, not a person", sample_of_20=summ(S), sample_papers=summ([r for r in S if r["kind"] == "paper"]), sample_ntwc=summ([r for r in S if r["kind"] == "ntwc"]), all_matches=summ(M), all_papers=summ([r for r in M if r["kind"] == "paper"]), all_ntwc=summ([r for r in M if r["kind"] == "ntwc"]))
(ROOT / "results/published_check.json").write_text(json.dumps(out, indent=1)); print(json.dumps(out, indent=1))
for r in S: print(r["source"], r["gauge"], "|", r["published_name"], r["catalogue_min"], r["published_min"], r["gap_min"])

"""Fill public/data from lane os2 (~/Hackathons/_data/orphanwave). Only reads there. Run: npm run import-data
Uses data/app when os2 has exported it. Before that, runs os2's own export code on practice events, writing here."""
import csv, json, math, pathlib, shutil, sys
HERE = pathlib.Path(__file__).resolve().parents[1]; OUT = HERE / "public/data"
SRC = pathlib.Path.home() / "Hackathons/_data/orphanwave"
IDS, BAD = [1762, 5802, 1867, 4682, 5763, 2260], 2260      # opener first; all from the practice group
WANT = 60                                                  # gauge spots for "Hide one yourself"
for d in ("tt", "km"): shutil.rmtree(OUT / d, ignore_errors=True)
OUT.mkdir(parents=True, exist_ok=True)
if (SRC / "data/app/events.json").exists():
    shutil.copytree(SRC / "data/app", OUT, dirs_exist_ok=True); made = "copied from os2 data/app"
else:
    sys.path.insert(0, str(SRC / "scripts")); import export_app
    export_app.OUT = OUT; export_app.main(IDS, BAD); made = "os2 export code, practice events"
shutil.rmtree(OUT / "km", ignore_errors=True)              # flat-ocean maps: not used on any screen yet

rows = [r for r in csv.DictReader(open(SRC / "data/arrivals.csv")) if r["used"] == "1"]
spots = sorted({r["node"]: r for r in reversed(rows)}.values(), key=lambda r: int(r["row_id"]))
def km(a, b):
    p, q, u, v = (math.radians(float(x)) for x in (a["lat"], b["lat"], a["lon"], b["lon"]))
    return 12742 * math.asin(math.sqrt(min(1, math.sin((q - p) / 2) ** 2 + math.cos(p) * math.cos(q) * math.sin((v - u) / 2) ** 2)))
pick = [spots[0]]; near = [km(pick[0], s) for s in spots]  # always add the gauge farthest from those already picked
while len(pick) < WANT:
    i = max(range(len(spots)), key=near.__getitem__); pick.append(spots[i]); near = [min(n, km(spots[i], s)) for n, s in zip(near, spots)]
typical = json.loads((SRC / "results/practice_tuning.json").read_text())["forward"]["real_floor_median_abs_min"]
(OUT / "network.json").write_text(json.dumps(dict(typicalClockErrorMin=typical, clockErrorSource="orphanwave results/practice_tuning.json forward.real_floor_median_abs_min",
    gauges=[dict(place=r["place"], lat=float(r["lat"]), lon=float(r["lon"])) for r in pick]), indent=1))
fresh = json.loads((SRC / "results/summary_fresh.json").read_text())   # the only score the page may show
a, b, c = fresh["all"], fresh["answered"], fresh["cant_tell"]
(OUT / "score.json").write_text(json.dumps(dict(source="orphanwave results/summary_fresh.json", commit=fresh["commit"], events=a["events"], medianKm=a["solver_median_km"],
    firstGaugeKm=a["first"]["median_km"], gapCiKm=a["first"]["gap_ci"], flatKm=a["flat"]["median_km"], closerThanFirst=a["first"]["solver_closer"], over1000=a["far_misses_over_1000"], worstKm=a["worst_km"],
    answered=b["events"], answeredMedianKm=b["solver_median_km"], refused=c["events"], refusedMedianKm=c["solver_median_km"]), indent=1))
(OUT / "SOURCE.json").write_text(json.dumps(dict(made=made), indent=1))
print(made, "|", sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file()) // 1024, "KB in all")

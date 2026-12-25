"""Fill public/data from my separate data project, which is not in this repo. Only reads there. Run: npm run import-data
ORPHANWAVE_DATA is the data project's folder. Without it, the one beside this repo is used.
Every scored wave goes in: its gauges, the frozen scorer's pin and misses, the flat ocean's pin, and one packed trip map per gauge."""
import csv, gzip, json, math, os, pathlib, shutil, sys
import numpy as np
HERE = pathlib.Path(__file__).resolve().parents[1]; OUT = HERE / "public/data"
SRC = pathlib.Path(os.environ.get("ORPHANWAVE_DATA") or HERE.parent / "_data/orphanwave")
sys.dont_write_bytecode = True; sys.path.insert(0, str(SRC / "scripts"))
from export_app import CAUSE
from geo import hav
from locate import load_T, load_rows, locate
PICKED = [1762, 1902, 5413, 5802, 2398, 2257]              # the six chosen in the data project for the first list. The app picks its own opener: OPENER in src/components/words.ts
WANT = 60                                                  # gauge spots for "Hide one yourself"

def pack(a):
    """Lossless. Each square is stored as its gap from what its neighbours suggest, low bytes first, then high bytes, then
    one bit per square for "cannot be reached". Undone by unpackTrips() in src/engine/load.ts."""
    shut = a == 65535; f = a.astype(np.int64).ravel()
    at = np.maximum.accumulate(np.where(~shut.ravel(), np.arange(f.size), 0)); f = f[at].reshape(a.shape)
    if shut.ravel()[0]: f.ravel()[: int(np.argmin(shut.ravel()))] = 0
    guess = np.zeros_like(f); guess[:, 1:] += f[:, :-1]; guess[1:] += f[:-1]; guess[1:, 1:] -= f[:-1, :-1]
    gap = ((f - guess + 32768) % 65536 - 32768); zig = np.where(gap >= 0, gap * 2, -gap * 2 - 1).astype("<u2").tobytes()
    return gzip.compress(zig[0::2] + zig[1::2] + np.packbits(shut.ravel(), bitorder="little").tobytes(), 9, mtime=0)

def km(a, b): return float(hav(a["lat"], a["lon"], b["lat"], b["lon"]))
st = json.loads((SRC / "settings.json").read_text()); ev, by = load_rows()
res = {int(r["event_id"]): r for g in ("practice", "seen", "fresh") for r in csv.DictReader(open(SRC / f"results/events_{g}.csv"))}
ids = PICKED + sorted((k for k in res if k not in PICKED), key=lambda k: (int(ev[k]["year"]), k))

for d in ("tt", "km"): shutil.rmtree(OUT / d, ignore_errors=True)
(OUT / "tt").mkdir(parents=True)
for node in sorted({q["node"] for k in ids for q in by[k]}):
    (OUT / f"tt/{node}.bin.gz").write_bytes(pack(np.load(SRC / f"work/tt/{node}.npz")["t"].reshape(300, 720)))

out = []
for k in ids:
    e, r, G = ev[k], res[k], by[k]; src = dict(lat=float(e["source_lat"]), lon=float(e["source_lon"]))
    flat = locate([q["t"] for q in G], load_T(G, st["flat_kmh"]), st); flat = dict(lat=flat["lat"], lon=flat["lon"])
    assert abs(km(flat, src) - float(r["flat_km"])) < 0.06, ("flat pin does not match the results file", k)
    near = min(G, key=lambda q: km(q, src))                # how far the wave started from the closest gauge used
    out.append(dict(id=k, year=int(e["year"]), month=int(e["month"]), day=int(e["day"]), place=e["place"], country=e["country"], magnitude=float(e["magnitude"]) if e["magnitude"] else None, cause=CAUSE[int(e["cause_code"])], source=src, group=e["group"], picked=k in PICKED,
        gauges=[dict(rowId=q["id"], place=q["place"], lat=q["lat"], lon=q["lon"], minutes=round(q["t"] * 60), node=q["node"]) for q in G],
        result=dict(pin=dict(lat=float(r["pin_lat"]), lon=float(r["pin_lon"])), flatPin=flat, missKm=float(r["solver_km"]), firstGauge=r["first_gauge"], firstGaugeKm=float(r["first_km"]), flatKm=float(r["flat_km"]), patchKm=float(r["patch_km"]), disagreeMin=float(r["disagree_min"]), answered=r["answered"] == "1", nearestGaugeKm=round(km(near, src), 1),
            gaugeSpreadKm=round(max(km(a, b) for a in G for b in G), 1))))
(OUT / "events.json").write_text(json.dumps(out, separators=(",", ":")).replace('},{"id"', '},\n{"id"'))
(OUT / "settings.json").write_text(json.dumps(st, indent=1)); shutil.copy(SRC / "data/app/depth_05deg.u16.gz", OUT)

# The command-line tool works out trips for gauges nobody has listed, so it needs the fine map the scorer used (1/6 degree).
# Each sea square holds log(hours per km) in 65,535 steps, 0 = land. That is good to 0.003%. Opened by cli/fine.ts.
z = np.load(SRC / "work/grid10m.npz"); LO, HI = math.log(8e-4), math.log(0.03); slow = np.where(z["sea"], z["slow"], 0.03)
assert slow.min() > 8e-4 and slow.max() <= 0.03
steps = np.where(z["sea"], 1 + np.round((np.log(slow.astype("f8")) - LO) / (HI - LO) * 65534), 0).astype("<u2").tobytes()
(HERE / "cli/sea-fine.bin.gz").write_bytes(gzip.compress(steps[0::2] + steps[1::2], 9, mtime=0))

rows = [r for r in csv.DictReader(open(SRC / "data/arrivals.csv")) if r["used"] == "1"]
spots = [dict(place=r["place"], lat=float(r["lat"]), lon=float(r["lon"])) for r in sorted({r["node"]: r for r in reversed(rows)}.values(), key=lambda r: int(r["row_id"]))]
pick = [spots[0]]; near = [km(pick[0], s) for s in spots]  # always add the gauge farthest from those already picked
while len(pick) < WANT:
    i = max(range(len(spots)), key=near.__getitem__); pick.append(spots[i]); near = [min(n, km(spots[i], s)) for n, s in zip(near, spots)]
forward = json.loads((SRC / "results/practice_tuning.json").read_text())["forward"]
(OUT / "network.json").write_text(json.dumps(dict(typicalClockErrorMin=forward["real_floor_median_abs_min"], flatClockErrorMin=forward["flat_median_abs_min"], clockErrorSource="orphanwave results/practice_tuning.json forward", gauges=pick), indent=1))

fresh = json.loads((SRC / "results/summary_fresh.json").read_text()); a, b, c, big = (fresh[x] for x in ("all", "answered", "cant_tell", "big_quakes_m8_up"))
F = [e["result"] for e in out if e["group"] == "fresh"]    # the near/far split is my own look after scoring, not part of the plan
halves = {n: dict(events=len(v), medianKm=round(float(np.median(v)), 1)) for n, v in (("near", [r["missKm"] for r in F if r["nearestGaugeKm"] <= 300]), ("far", [r["missKm"] for r in F if r["nearestGaugeKm"] > 300]))}
(OUT / "score.json").write_text(json.dumps(dict(source="orphanwave results/summary_fresh.json", commit=fresh["commit"], events=a["events"], medianKm=a["solver_median_km"], ciKm=a["solver_ci"],
    firstGaugeKm=a["first"]["median_km"], gapCiKm=a["first"]["gap_ci"], flatKm=a["flat"]["median_km"], closerThanFirst=a["first"]["solver_closer"], closerThanFlat=a["flat"]["solver_closer"], over1000=a["far_misses_over_1000"], firstOver1000=a["first"]["far_misses_over_1000"], flatOver1000=a["flat"]["far_misses_over_1000"], worstKm=a["worst_km"],
    answered=b["events"], answeredMedianKm=b["solver_median_km"], refused=c["events"], refusedMedianKm=c["solver_median_km"], bigEvents=big["events"], bigMedianKm=big["solver_median_km"], bigOver1000=big["far_misses_over_1000"], nearGauge=halves["near"], farFromGauge=halves["far"]), indent=1))
(OUT / "SOURCE.json").write_text(json.dumps(dict(made="scripts/import-data.py", waves=len(out), gaugeMaps=len(list((OUT / "tt").iterdir()))), indent=1))
print((OUT / "SOURCE.json").read_text(), (OUT / "score.json").read_text(), sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file()) // 1024, "KB in all")

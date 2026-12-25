"""South Africa 1981 only: when would the wave have left NOAA's own estimated spot, going by each clock?
Written AFTER the one run in run.py, to describe the clocks. It scores nothing and changes no result.
  python orphans/clock_check.py   -> orphans/from-noaa-spot.json   (needs work/tt from run.py solve)"""
import csv, json, pathlib, sys
import numpy as np
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / "scripts"))
from geo import ROOT, hav
from locate import LA, LO, NOPE
E = next(e for e in csv.DictReader(open(HERE / "events.csv")) if e["event_id"] == "2129")
rows = [r for r in csv.DictReader(open(HERE / "clocks.csv")) if r["event_id"] == "2129"]
T = np.stack([np.load(ROOT / f"work/tt/{r['node']}.npz")["t"].ravel() for r in rows]).astype(float)
d = np.where((T != NOPE).all(0), hav(float(E["noaa_lat"]), float(E["noaa_lon"]), LA, LO), np.inf); s = int(d.argmin())
hm = lambda m: f"{int(round(m)) // 60 % 24}:{int(round(m)) % 60:02d}"
out = dict(event_id=2129, noaa_lat=float(E["noaa_lat"]), noaa_lon=float(E["noaa_lon"]), square_lat=float(LA[s]), square_lon=float(LO[s]), square_km=round(float(d[s])), noaa_start="7:10",
    gauges=[dict(gauge=r["gauge"], noaa_row=int(r["row_id"]), clock=f"{r['hour']}:{int(r['minute']):02d}", trip_min=round(float(t) / 20), left=hm(int(r["clock_minutes"]) % 1440 - float(t) / 20)) for r, t in zip(rows, T[:, s])])
(HERE / "from-noaa-spot.json").write_text(json.dumps(out, indent=1) + "\n")
for g in out["gauges"]: print(g)

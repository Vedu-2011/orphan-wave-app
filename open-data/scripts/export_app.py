"""Small files for the app (shape: Computational Science/docs/CONTRACT.md). Usage: export_app.py ID ID ... --bad ID"""
import gzip, json, sys
import numpy as np
from locate import *
OUT = ROOT / "data/app"; CAUSE = {0: "unknown", 1: "earthquake", 2: "questionable earthquake", 3: "earthquake and landslide", 4: "volcano and earthquake", 5: "volcano, earthquake and landslide", 6: "volcano", 7: "volcano and landslide", 8: "landslide", 9: "weather", 10: "explosion", 11: "tide"}
def gz(p, b): p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(gzip.compress(b, 9, mtime=0))
def main(ids, bad):
    st = json.loads((ROOT / "settings.json").read_text()); ev, by = load_rows(); res = {}
    for g in ("practice", "seen", "fresh"):
        p = ROOT / f"results/events_{g}.csv"
        if p.exists(): res.update({int(r["event_id"]): r for r in csv.DictReader(open(p))})
    out = []
    for k in ids:
        e, r = ev[k], res[k]; G = by[k]
        for q in G:
            z = np.load(ROOT / f"work/tt/{q['node']}.npz")
            for d, a in (("tt", "t"), ("km", "k")): gz(OUT / d / f"{q['node']}.u16.gz", z[a].astype("<u2").tobytes())
        out.append(dict(id=k, year=int(e["year"]), month=int(e["month"]), day=int(e["day"]), place=e["place"], country=e["country"], magnitude=float(e["magnitude"]) if e["magnitude"] else None, cause=CAUSE[int(e["cause_code"])], source=dict(lat=float(e["source_lat"]), lon=float(e["source_lon"])), group=e["group"], good=k != bad,
            gauges=[dict(rowId=q["id"], place=q["place"], lat=q["lat"], lon=q["lon"], minutes=round(q["t"] * 60), node=q["node"]) for q in G],
            result=dict(pin=dict(lat=float(r["pin_lat"]), lon=float(r["pin_lon"])), missKm=float(r["solver_km"]), firstGaugeKm=float(r["first_km"]), flatKm=float(r["flat_km"]), patchKm=float(r["patch_km"]), disagreeMin=float(r["disagree_min"]), answered=r["answered"] == "1")))
    gz(OUT / "depth_05deg.u16.gz", (ROOT / "data/depth_05deg.u16").read_bytes()); (OUT / "events.json").write_text(json.dumps(out, indent=1)); (OUT / "settings.json").write_text(json.dumps(st, indent=1))
    print(len(out), "events", sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file()) // 1024, "KB")
if __name__ == "__main__":
    a = sys.argv[1:]; b = int(a[a.index("--bad") + 1]); main([int(x) for x in a if x != "--bad"], b)

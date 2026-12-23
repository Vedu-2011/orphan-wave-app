"""Work the score out again from this repo alone. Needs Python 3 and NumPy.
Run: python3 scripts/rescore.py          the 38 test waves and the broken-clock check
     python3 scripts/rescore.py --all    all 163 waves
Takes the gauge times from open-data/data, the trip maps the site uses from public/data/tt, and the frozen rule and settings.
Finds every pin again and checks it against open-data/results, then works out the summary.
Not covered: the flat-ocean guess and the trip maps themselves. Those need the full run in open-data/README.md."""
import csv, gzip, json, pathlib, sys
from multiprocessing import get_context
import numpy as np
HERE = pathlib.Path(__file__).resolve().parents[1]; OPEN = HERE / "open-data"
sys.dont_write_bytecode = True; sys.path.insert(0, str(OPEN / "scripts"))
from locate import answers, hav, load_rows, locate

def trips(node):
    """hours from one gauge to every sea square; undoes pack() in import-data.py"""
    b = np.frombuffer(gzip.decompress((HERE / f"public/data/tt/{node}.bin.gz").read_bytes()), np.uint8); n = 300 * 720
    z = b[:n].astype(np.int64) + 256 * b[n:2 * n].astype(np.int64); gap = np.where(z % 2 == 0, z // 2, -(z + 1) // 2).reshape(300, 720)
    shut = np.unpackbits(b[2 * n:], bitorder="little")[:n].astype(bool)
    return np.where(shut, np.inf, gap.cumsum(0).cumsum(1).ravel() % 65536 / 1200.)

st = json.loads((OPEN / "settings.json").read_text()); ev, by = load_rows()

def wave(r):
    """one row of a results file: is the answer the same, and how far does the pin go when one clock is 3 hours late?"""
    rows = by[int(r["event_id"])]; T = np.stack([trips(q["node"]) for q in rows]); t = np.array([q["t"] for q in rows]); a = locate(t, T, st)
    la, lo = float(r["source_lat"]), float(r["source_lon"]); km = float(hav(a["lat"], a["lon"], la, lo)); f = min(rows, key=lambda q: (q["t"], q["id"]))
    first = float(hav(f["lat"], f["lon"], la, lo)); moved = []
    same = (a["lat"], a["lon"]) == (float(r["pin_lat"]), float(r["pin_lon"])) and round(km, 1) == float(r["solver_km"]) and round(first, 1) == float(r["first_km"]) and answers(a, len(rows), st) == (r["answered"] == "1")
    for i in range(len(rows) if r["group"] == "fresh" else 0):
        u = t.copy(); u[i] += 3; b = locate(u, T, st); moved.append(float(hav(a["lat"], a["lon"], b["lat"], b["lon"])))
    return same, km, first, moved

def summary(out):
    bad = 0; km, first = (np.array([o[i] for o in out]) for i in (1, 2)); moved = np.array([m for o in out for m in o[3]])
    S = json.loads((OPEN / "results/summary_fresh.json").read_text())["all"]; B = json.loads((OPEN / "story/broken-clock.json").read_text())
    for name, now, was in (("test waves", len(km), S["events"]), ("middle miss, km", round(float(np.median(km)), 1), S["solver_median_km"]), ("first gauge's middle miss, km", round(float(np.median(first)), 1), S["first"]["median_km"]),
                           ("closer than the first gauge", int((km < first).sum()), S["first"]["solver_closer"]), ("more than 1,000 km off", int((km > 1000).sum()), S["far_misses_over_1000"]),
                           ("broken clock, tries", len(moved), B["runs"]), ("broken clock, middle move in km", round(float(np.median(moved))), B["median_move_km"]), ("broken clock, moved over 1,000 km", int((moved > 1000).sum()), B["moved_over_1000_km"])):
        bad += now != was; print(f"  {name}: {now} ({'same as' if now == was else 'DIFFERENT FROM'} the published {was})")
    return bad

def main():
    bad = 0
    with get_context("spawn").Pool(3) as pool:
        for g in ("fresh", "seen", "practice") if "--all" in sys.argv else ("fresh",):
            R = list(csv.DictReader(open(OPEN / f"results/events_{g}.csv"))); out = pool.map(wave, R, chunksize=1)
            print(f"{g}: {len(R)} waves worked out again", flush=True)
            for r, o in zip(R, out):
                if not o[0]: bad += 1; print("  different:", r["event_id"], r["year"], r["place"])
            if g == "fresh": bad += summary(out)
    print("Everything matches." if not bad else f"{bad} differences."); sys.exit(bool(bad))
if __name__ == "__main__": main()

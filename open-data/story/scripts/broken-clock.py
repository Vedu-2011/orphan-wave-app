"""Side check, run after the score and not in the plan: on the 38 test waves, set one clock 3 hours late,
one gauge at a time, and measure how far the pin moves from where it was. Writes story/broken-clock.json."""
import json, sys
from pathlib import Path
sys.dont_write_bytecode = True
root = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(root / "scripts"))
import numpy as np
from locate import load_rows, load_T, locate, hav
st = json.load(open(root / "settings.json")); ev, by = load_rows(); moves = []; waves = 0
for e, rows in by.items():
    if ev[e]["group"] != "fresh": continue
    waves += 1; T = load_T(rows); t = np.array([r["t"] for r in rows]); a = locate(t, T, st)
    for i in range(len(rows)):
        u = t.copy(); u[i] += 3; b = locate(u, T, st); moves.append(float(hav(a["lat"], a["lon"], b["lat"], b["lon"])))
m = np.array(moves)
out = dict(waves=waves, runs=len(m), median_move_km=round(float(np.median(m))), moved_over_1000_km=int((m > 1000).sum()), moved_over_1000_pct=round(float((m > 1000).mean() * 100)))
json.dump(out, open(root / "story/broken-clock.json", "w"), indent=1); print(out)

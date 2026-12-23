"""Apply the choosing rule in docs/PREREG.md to results/practice_tuning.json and write settings.json."""
import json
from geo import ROOT
T = json.loads((ROOT / "results/practice_tuning.json").read_text())
best = min(T["options"], key=lambda o: (o["miss_q25_50_75"][1], o["over_1000"]))
ok = [l for l in best["limits"] if l[3] == 0]; L = min(ok, key=lambda l: (-l[2], l[0], l[1]))
s = dict(rule=best["settings"]["rule"], a=best["settings"].get("a"), b=best["settings"].get("b"), delta=best["settings"]["delta"], min_gauges=4, max_patch_km=L[0], max_disagree_min=min(L[1], 100000), flat_kmh=T["forward"]["flat_kmh"])
(ROOT / "settings.json").write_text(json.dumps(s, indent=1) + "\n"); print(s, "| practice answered", L[2], "of", T["events"])

"""Count why each wave is on the list, from NOAA's raw file. Same rules as run.py. Added after the run, when a review
found that "source or cause is doubtful" described only some of them.  python orphans/count.py -> orphans/counts.json"""
import json, pathlib
from collections import defaultdict
HERE = pathlib.Path(__file__).resolve().parent; RAW = HERE.parent / "raw"
ev = json.loads((RAW / "events.json").read_text()); by = defaultdict(list)
for r in json.loads((RAW / "runups.json").read_text()): by[r["tsunamiEventId"]].append(r)
origin = lambda e: e.get("causeCode") in (None, 0, 2) or e.get("latitude") is None or e.get("longitude") is None
unsure = lambda e: e["eventValidity"] in (0, 1, 2)
gauge = lambda e: any(r.get("typeMeasurementId") in (2, 3) and all(r.get(k) is not None for k in ("year", "month", "arrDay", "arrHour", "arrMin")) for r in by[e["id"]])
listed = [e for e in ev if origin(e) or unsure(e)]
out = dict(all=len(ev), listed=len(listed), no_place_or_cause=sum(map(origin, ev)), only_unsure_it_was_a_tsunami=sum(unsure(e) and not origin(e) for e in ev), with_a_gauge_clock=sum(map(gauge, listed)))
(HERE / "counts.json").write_text(json.dumps(out, indent=1) + "\n"); print(out)

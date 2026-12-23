"""Rebuild every app event's pin from the shipped files only, the way the browser does, and match the scorer."""
import gzip, json
import numpy as np
from geo import ROOT
from locate import locate, answers
A = ROOT / "data/app"
def test_app_files():
    E = json.loads((A / "events.json").read_text()); st = json.loads((A / "settings.json").read_text())
    assert st == json.loads((ROOT / "settings.json").read_text()) and len(E) == 6 and sum(not e["good"] for e in E) == 1
    d = np.frombuffer(gzip.decompress((A / "depth_05deg.u16.gz").read_bytes()), "<u2"); assert d.size == 300 * 720
    for e in E:
        T = []
        for g in e["gauges"]:
            v = np.frombuffer(gzip.decompress((A / f"tt/{g['node']}.u16.gz").read_bytes()), "<u2"); assert v.size == 300 * 720
            assert np.frombuffer(gzip.decompress((A / f"km/{g['node']}.u16.gz").read_bytes()), "<u2").size == 300 * 720
            T.append(np.where(v == 65535, np.inf, v / 1200))
        r = locate([g["minutes"] / 60 for g in e["gauges"]], np.stack(T), st); w = e["result"]
        assert (r["lat"], r["lon"]) == (w["pin"]["lat"], w["pin"]["lon"]) and r["patch_km"] == w["patchKm"] and r["disagree_min"] == w["disagreeMin"] and answers(r, len(T), st) == w["answered"]

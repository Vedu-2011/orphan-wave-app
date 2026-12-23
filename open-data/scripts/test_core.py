"""Physics checks on the solver. Run: .venv/bin/python -m pytest -q scripts/test_core.py"""
import numpy as np
from scipy.sparse.csgraph import dijkstra
from geo import G, hav
from travel import edges
LAT = -60 + (np.arange(120) + .5); LON = -180 + (np.arange(360) + .5)          # 1 degree toy ocean
def flatsea(depth=4000.): return np.ones((120, 360), bool), np.full((120, 360), 1000 / 3600 / np.sqrt(G * depth))
def at(la, lo): return int((la + 60) // 1) * 360 + int((lo + 180) // 1)

def test_speed_at_4000m(): assert abs(np.sqrt(G * 4000) - 198) < .5
def test_flat_ocean_matches_great_circle_and_wraps():
    sea, s = flatsea(); t, _ = edges(sea, s, LAT, LON); a = at(10.5, 170.5); d = dijkstra(t, indices=a)
    for la, lo in ((10.5, -160.5), (40.5, 170.5), (-20.5, 150.5), (35.5, -170.5), (15.5, 140.5), (-10.5, -175.5)):
        want = hav(10.5, 170.5, la, lo) / (np.sqrt(G * 4000) * 3.6); assert abs(d[at(la, lo)] / want - 1) < .035, (la, lo, d[at(la, lo)] / want)
def test_there_and_back():
    sea, s = flatsea(); s = s * np.random.default_rng(1).uniform(.5, 2, s.shape); t, _ = edges(sea, s, LAT, LON); a, b = at(0.5, 0.5), at(30.5, 60.5)
    assert abs(dijkstra(t, indices=a)[b] - dijkstra(t, indices=b)[a]) < 1e-9
def test_wall_forces_long_way():
    sea, s = flatsea(); sea[10:, 180] = False; t, _ = edges(sea, s, LAT, LON); idx = np.full(sea.shape, -1); idx[sea] = np.arange(sea.sum())
    sea2, s2 = flatsea(); t2, _ = edges(sea2, s2, LAT, LON)
    assert dijkstra(t, indices=idx[60, 178])[idx[60, 182]] > 5 * dijkstra(t2, indices=at(.5, -1.5))[at(.5, 2.5)]
def test_no_leak_through_diagonal_wall():
    sea, s = flatsea(); 
    for i in range(120): sea[i, 100 + i] = False
    sea[:, 330] = False; t, _ = edges(sea, s, LAT, LON); idx = np.full(sea.shape, -1); idx[sea] = np.arange(sea.sum())
    assert not np.isfinite(dijkstra(t, indices=idx[60, 100])[idx[60, 200]])

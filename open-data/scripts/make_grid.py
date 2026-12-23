"""ETOPO 2022 (60 arc-second) -> 10 arc-minute solver grid.
A cell is sea when at least 30% of its 100 pixels are below sea level (keeps straits open).
Its slowness is the mean of 1/sqrt(g*depth) over the wet pixels, depth floored at 10 m."""
import sys
import h5py, numpy as np
from geo import ROOT, G, FNY, FNX, CNY, CNX
f = h5py.File(ROOT / "raw/etopo/ETOPO_2022_v1_60s_N90W180_surface.nc")
z = f["z"]; lat = f["lat"][:]; lon = f["lon"][:]
assert z.shape == (10800, 21600) and lat[0] < lat[-1] and lon[0] < lon[-1], (z.shape, lat[:2], lon[:2])
z = z[600:10200]                                           # 80S..80N
wetf = np.empty((FNY, FNX), "f4"); slow = np.empty((FNY, FNX), "f4"); depth = np.empty((FNY, FNX), "f4")
for j in range(0, FNY, 60):
    b = z[j * 10:(j + 60) * 10].reshape(60, 10, FNX, 10).transpose(0, 2, 1, 3).reshape(60, FNX, 100)
    wet = b < 0; n = np.maximum(wet.sum(-1), 1)
    wetf[j:j + 60] = wet.mean(-1)
    slow[j:j + 60] = np.where(wet, 1 / np.sqrt(G * np.maximum(-b, 10)), 0).sum(-1) / n * 1000 / 3600   # hours per km
    depth[j:j + 60] = np.where(wet, -b, 0).sum(-1) / n
sea = wetf >= 0.30
(ROOT / "work").mkdir(exist_ok=True)
np.savez_compressed(ROOT / "work/grid10m.npz", sea=sea, slow=slow, depth=depth)
c = np.where(sea, depth, 0)[30:930].reshape(CNY, 3, CNX, 3); k = sea[30:930].reshape(CNY, 3, CNX, 3).sum((1, 3))
d05 = np.where(k > 0, np.maximum(c.sum((1, 3)) / np.maximum(k, 1), 1), 0).round().astype("<u2")
(ROOT / "data").mkdir(exist_ok=True); d05.tofile(ROOT / "data/depth_05deg.u16")
print("sea share", sea.mean().round(4), "0.5deg sea cells", (d05 > 0).sum(), "deepest", d05.max())

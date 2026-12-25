"""Cuts the sharp sea-floor tiles the magnifier uses, from the same ETOPO 2022 file as bake-globe.py, at its own 1 arc minute.
The sea floor and the coasts are not softened. Land more than 40 km from the sea is, as the magnifier never looks there and it would double the download. Only for looks: the solver never reads them. Needs h5py, numpy, scipy, pillow and cwebp.
  python3 scripts/bake-near.py <ETOPO_2022_v1_60s nc file> <coast.npy from bake-coast.py> <out folder> [quality] [every nth tile]
A tile is 15 degrees wide (900 squares). Four maps stacked: slope east, slope north, height, and km to the coast (a step is 12/127 km)."""
import os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import h5py, numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter

src, coast, out = sys.argv[1:4]; Q = sys.argv[4] if len(sys.argv) > 4 else "60"; NTH = int(sys.argv[5]) if len(sys.argv) > 5 else 1
W, H, T = 21600, 10800, 900
z = h5py.File(src)["z"]; shore = np.load(coast, mmap_mode="r")
px = np.pi / H
sq = lambda s: np.sign(s) * np.sqrt(np.minimum(np.abs(s), 40) / 40)
byte = lambda a: np.clip(np.round(127.5 + 127.5 * a), 0, 255).astype(np.uint8)
os.makedirs(out, exist_ok=True)
def strip(r):
    """One row of tiles, north first, with a spare line above and below for the slopes."""
    top = r * T - 1; g = np.asarray(z[H - (top + T + 2):H - top], np.float32)[::-1]
    floor = -0.62 * (np.clip(-g, 0, 9000) / 6500) ** 0.9; hill = 0.42 * (np.clip(g, 0, 7000) / 5000) ** 0.85; lay = floor + hill
    km = (np.asarray(shore[np.clip(np.arange(top, top + T + 2), 0, H - 1)], np.float32) - 128) * 40 / 127
    inland = np.clip((km - 22) / 17, 0, 1); lay += (uniform_filter(uniform_filter(lay, 13), 13) - lay) * inland
    lat = (90 - (np.arange(top, top + T + 2) + .5) * 180 / H) * np.pi / 180
    dx = (np.roll(lay, -1, 1) - np.roll(lay, 1, 1)) / (2 * px * np.maximum(np.cos(lat), .08))[:, None]; dy = np.zeros_like(lay); dy[1:-1] = (lay[:-2] - lay[2:]) / (2 * px)
    return np.stack([byte(sq(dx))[1:-1], byte(sq(dy))[1:-1], byte(np.where(g < 0, -0.10 + floor, 0.10 + hill))[1:-1], np.clip(np.round(128 + km[1:-1] / 12 * 127), 0, 255).astype(np.uint8)])
def save(job):
    p, a = job; t = tempfile.mktemp(suffix=".png"); Image.fromarray(a).save(t, compress_level=1)
    subprocess.run(["cwebp", "-quiet", "-q", Q, "-m", "4", t, "-o", p], check=True); os.remove(t); return os.path.getsize(p)
sizes = []
with ThreadPoolExecutor(4) as ex:
    for r in range(1, 11):  # 75 N to 75 S
        s = strip(r); sizes += ex.map(save, [(f"{out}/{r}-{c}.webp", s[:, :, c * T:(c + 1) * T].reshape(4 * T, T)) for c in range(24) if (r * 7 + c) % NTH == 0])
print(Q, len(sizes), "tiles", sum(sizes) // 1024, "KB, biggest", max(sizes) // 1024, "KB")

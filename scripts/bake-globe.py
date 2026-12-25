"""Bakes the globe's relief picture from ETOPO 2022 (the same NOAA sea floor the solver's map comes from).
Only for looks: the solver never reads it. Needs h5py, numpy, scipy, pillow and cwebp.
  python3 scripts/bake-globe.py <ETOPO_2022_v1_60s nc file> <width> <out.webp>
One grey picture, three maps stacked: slope east, slope north, height. North is at the top of each."""
import subprocess, sys, tempfile, os
import h5py, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

src, W, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
H = W // 2
z = h5py.File(src)["z"]
f = 21600 // 4320
g = np.zeros((2160, 4320), np.float32)
for r in range(0, 2160, 120):  # strips keep it small in memory
    g[r:r + 120] = z[r * f:(r + 120) * f].reshape(120, f, 4320, f).mean((1, 3))
g = g[::-1]  # north first
# Height as a picture: sea below the middle grey, land above it. The jump at the coast keeps the coastline crisp, and is only in this map.
sea = g < 0
floor = -0.62 * (np.clip(-g, 0, 9000) / 6500) ** 0.9; hill = 0.42 * (np.clip(g, 0, 7000) / 5000) ** 0.85
def soft(a, s): return gaussian_filter(a, (s, s), mode=("nearest", "wrap"))
h = soft(np.where(sea, -0.10 + floor, 0.10 + hill), 0.45)
# Slopes come from the ground without that jump, so a coast has no raised edge. Hardly softened, so the ridges stay sharp.
under = soft(floor, 0.35); over = soft(hill, 0.35)
size = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize((W, H), Image.BOX if W < 4320 else Image.BICUBIC))
h, lay = size(h), size(under + over)
lat = (90 - (np.arange(H) + .5) * 180 / H) * np.pi / 180
px = np.pi / H  # radians a square
dx = (np.roll(lay, -1, 1) - np.roll(lay, 1, 1)) / (2 * px * np.maximum(np.cos(lat), .08))[:, None]
dy = -np.gradient(lay, axis=0) / px
# Slopes are squashed so small ridges keep some of the 256 steps.
sq = lambda s: np.sign(s) * np.sqrt(np.minimum(np.abs(s), 40) / 40)
enc = np.vstack([127.5 + 127.5 * sq(dx), 127.5 + 127.5 * sq(dy), (h + 1) * 127.5])
t = tempfile.mktemp(suffix=".png")
Image.fromarray(np.clip(np.round(enc), 0, 255).astype(np.uint8)).save(t)
subprocess.run(["cwebp", "-quiet", "-q", sys.argv[4] if len(sys.argv) > 4 else "72", "-m", "6", t, "-o", out], check=True)
os.remove(t)
print(out, os.path.getsize(out) // 1024, "KB", h.min(), h.max())

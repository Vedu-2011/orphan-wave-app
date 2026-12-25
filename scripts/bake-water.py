"""Makes the picture of small waves the page lays over the sea. It is made up, not measured: it is only there to look like water.
Waves of many lengths are added up so that the picture repeats without a seam. Three maps stacked: slope across, slope up,
and the bright lines that light makes on the floor of shallow water. Needs numpy, scipy, pillow and cwebp.
  python3 scripts/bake-water.py <out.webp>"""
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
N = 512; rng = np.random.default_rng(11)
k = np.fft.fftfreq(N, 1 / N); kx, ky = np.meshgrid(k, k); K = np.hypot(kx, ky); K[0, 0] = 1
def sea(lo, hi, fall, wind, spread):
    way = np.cos(np.arctan2(ky, kx) - wind); amp = K ** -fall * np.exp(-(lo / K) ** 4) * np.exp(-(K / hi) ** 2) * (spread + (1 - spread) * way ** 2); amp[0, 0] = 0
    f = amp * (rng.normal(size=(N, N)) + 1j * rng.normal(size=(N, N))); d = lambda a: np.real(np.fft.ifft2(a)); h, sx, sy = d(f), d(2j * np.pi * kx * f), d(2j * np.pi * ky * f)
    return h, sx, sy
h, sx, sy = sea(5, 62, 2.45, .5, .22)
# Real crests are sharper than troughs: pull the surface toward the crests.
s = np.std(sx); y, x = np.mgrid[0:N, 0:N]; from scipy.ndimage import map_coordinates
pull = 2.0 / s; at = [y - sy * pull, x - sx * pull]; sx, sy = (map_coordinates(a, at, order=1, mode="grid-wrap") for a in (sx, sy))
s = np.std(np.hypot(sx, sy)) + np.mean(np.hypot(sx, sy))
# Light bends at a calmer surface and gathers in lines on the floor.
_, cx, cy = sea(4, 13, 2.2, 0, 1); c = np.std(cx); M = 4; yy, xx = np.mgrid[0:N * M, 0:N * M] / M
up = lambda a: map_coordinates(a, [yy, xx], order=1, mode="grid-wrap"); X = (xx + up(cx) / c * 13) % N; Y = (yy + up(cy) / c * 13) % N
light = np.histogram2d(Y.ravel(), X.ravel(), bins=N, range=[[0, N], [0, N]])[0]; light = gaussian_filter(light, .8, mode="wrap") / M / M; light = np.clip((light - .8) / 3.2, 0, 1) ** .8
b = lambda a: np.clip(np.round(a), 0, 255).astype(np.uint8)
t = tempfile.mktemp(suffix=".png"); Image.fromarray(np.vstack([b(127.5 + 127.5 * sx / s / 1.6), b(127.5 + 127.5 * sy / s / 1.6), b(light * 255)])).save(t)
subprocess.run(["cwebp", "-quiet", "-q", "78", "-m", "6", t, "-o", sys.argv[1]], check=True); os.remove(t); print(os.path.getsize(sys.argv[1]) // 1024, "KB")

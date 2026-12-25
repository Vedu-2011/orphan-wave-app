"""Bakes the colour of the land. Only for looks: the solver never reads it.
Colour: NASA Blue Marble Next Generation, July 2004 (NASA Earth Observatory, public domain). Heights: ETOPO 2022 (NOAA).
  python3 -I scripts/bake-land.py <ETOPO_2022_v1_60s nc file> <blue marble 5400x2700 jpg> <A|B|C> <out folder>
A: the photo's own colour, muted. B: a colour for each height and latitude, no photo. C (the one the site uses): the photo's colour spread soft and wide, tinted by height,
with big lakes in the sea's blue, pale deserts brought down to a warm tan and the darkest forest lifted.
Under the sea it carries on the colour of the nearest land, so no blue can bleed in at a coast."""
import os, subprocess, sys, tempfile
import h5py, numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, binary_erosion, distance_transform_edt, gaussian_filter, label, maximum_filter, minimum_filter

src, photo, kind, out = sys.argv[1:5]
W, H = 5400, 2700
z = h5py.File(src)["z"]
g = np.zeros((H, W), np.float32)
for r in range(0, H, 100): g[r:r + 100] = z[r * 4:(r + 100) * 4].reshape(100, 4, W, 4).mean((1, 3))
g = g[::-1]  # north first
lat = (90 - (np.arange(H, dtype=np.float32) + .5) * 180 / H)[:, None] * np.ones((1, W), np.float32)
land = g > 0
GREY = np.array([.30, .59, .11], np.float32)
def soft(a, s): return np.stack([gaussian_filter(a[..., i], s, mode=("nearest", "wrap")) for i in range(3)], -1)
def spread(c, sure):
    at = distance_transform_edt(~sure, return_distances=False, return_indices=True)
    return c[at[0], at[1]]
def ramp(x, stops):
    xs = [s[0] for s in stops]; return np.stack([np.interp(x, xs, [s[1][i] for s in stops]).astype(np.float32) for i in range(3)], -1)
up = np.clip(g, 0, 7000)
ICE = np.array([232, 235, 234], np.float32)
if kind == "B":
    low = ramp(np.abs(lat), [(0, (104, 124, 84)), (10, (120, 134, 90)), (18, (178, 158, 116)), (30, (190, 166, 124)), (40, (142, 144, 102)), (55, (108, 126, 92)), (66, (134, 138, 116)), (75, (196, 200, 192)), (90, (232, 235, 234))])
    high = ramp(up, [(0, (150, 144, 104)), (1200, (164, 142, 106)), (3000, (160, 140, 118)), (4500, (190, 180, 166)), (6500, (236, 236, 232))])
    k = np.clip(up / 2200, 0, 1)[..., None]; c = low * (1 - k) + high * k
    c = np.where(((lat < -60) | ((lat > 60) & (g > 1300)))[..., None], ICE, c); c = soft(c, 5)
else:
    p = np.asarray(Image.open(photo).convert("RGB")).astype(np.float32) / 255
    # Lakes and shore water are not a land colour.
    wet = (p[..., 2] > p[..., 0] * 1.25) & (p[..., 2] > p[..., 1] * 1.08)
    flat = maximum_filter(g, 3) - minimum_filter(g, 3) < .6  # still water has no slope
    lakes, _ = label((flat & (p @ GREY < .30) | wet) & (g > 1) & binary_erosion(land, iterations=5)); size = np.bincount(lakes.ravel()); size[0] = 0; lakes = (size >= 40)[lakes]
    sure = binary_erosion(land, iterations=2) & ~(binary_dilation(lakes, iterations=5) if kind == "C" else wet) & ~wet
    p = spread(p, sure) ** .58
    grey = (p @ GREY)[..., None]
    if kind == "A":
        c = (.10 + (grey + (p - grey) * .92) * .82) * 255 * np.array([1.0, .985, .95], np.float32)
    else:
        wide = soft(p, 7); g2 = (wide @ GREY)[..., None]
        wide = (g2 + (wide - g2) * 1.12) * .72 + (p - soft(p, 14)) * .40 + .155
        k = (np.clip((gaussian_filter(up, 2) - 900) / 3600, 0, 1) * .34)[..., None] * (1 - np.clip((g2 - .74) / .12, 0, 1))
        c = wide * (1 - k) + np.array([.70, .60, .50], np.float32) * k
        l = (c @ GREY)[..., None]; to = np.where(l > .56, .56 + .10 * np.tanh((l - .56) / .10 * .8), np.where(l < .40, .40 - (.40 - l) * .55, l)); c = c * to / np.maximum(l, .01)
        sand = np.clip((l - .56) / .14, 0, 1); c = c * (1 - sand * np.array([-.03, .015, .10], np.float32)) * 255
    white = np.clip((grey - .80) / .12, 0, 1); c = c * (1 - white) + ICE * white
if kind == "C": lake = gaussian_filter(lakes.astype(np.float32), .7)[..., None]; c = c * (1 - lake) + np.array([44, 100, 138], np.float32) * lake
c = spread(np.clip(c, 0, 255), land)
im = Image.fromarray(c.astype(np.uint8)); os.makedirs(out, exist_ok=True)
for name, w, q in (("land-4k", 4096, "62"), ("land-2k", 2048, "60")):
    t = tempfile.mktemp(suffix=".png"); im.resize((w, w // 2), Image.LANCZOS).save(t)
    subprocess.run(["cwebp", "-quiet", "-q", q, "-m", "6", "-sharp_yuv", t, "-o", f"{out}/{name}.webp"], check=True); os.remove(t); print(kind, name, os.path.getsize(f"{out}/{name}.webp") // 1024, "KB", flush=True)

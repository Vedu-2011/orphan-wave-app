"""How far every spot is from the nearest coast, in km: under 0 at sea, over 0 on land. The page draws the coast from it as a
line, so it is thin and smooth at any zoom. The coast is Natural Earth 1:10m (public domain), land and small islands.
Only for looks: the solver never reads it. Needs numpy, scipy, pillow.
  python3 scripts/bake-coast.py <folder with ne_10m_land.zip and ne_10m_minor_islands.zip> <work file .npy>
Writes one 21600 x 10800 picture, one byte a spot: 128 is the coast itself, and a step is 40/127 km."""
import io, os, struct, sys, zipfile
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

S, T, PAD, MAX = 3, 900, 26, 40.  # finer squares while measuring, squares a tile, spare squares round it, km
KM = 111.195 / 60

def rings(path):
    z = zipfile.ZipFile(path); b = z.read(next(n for n in z.namelist() if n.endswith(".shp"))); at, out = 100, []
    while at < len(b):
        n = struct.unpack(">i", b[at + 4:at + 8])[0] * 2; r = b[at + 8:at + 8 + n]; at += 8 + n
        if struct.unpack("<i", r[:4])[0] == 0: continue
        parts, pts = struct.unpack("<2i", r[36:44]); starts = list(struct.unpack(f"<{parts}i", r[44:44 + 4 * parts])) + [pts]
        xy = np.frombuffer(r, "<f8", pts * 2, 44 + 4 * parts).reshape(-1, 2)
        for a, e in zip(starts, starts[1:]):
            q = xy[a:e]; hole = np.sum(q[:-1, 0] * q[1:, 1] - q[1:, 0] * q[:-1, 1]) > 0  # rings that run the other way are holes
            out.append((hole, q))
    return out
def tile(rc):
    r, c = rc; side = (T + 2 * PAD) * S; west, north = -180 + c * 15 - PAD / 60, 90 - r * 15 + PAD / 60
    im = Image.new("1", (side, side)); d = ImageDraw.Draw(im); k = 60 * S; any_ = False
    for hole, q in RINGS:
        for turn in (-360, 0, 360):
            x, y = (q[:, 0] + turn - west) * k, (north - q[:, 1]) * k
            if x.max() < 0 or x.min() > side or y.max() < 0 or y.min() > side: continue
            d.polygon(list(zip((x - .5).tolist(), (y - .5).tolist())), fill=0 if hole else 1); any_ = True
    a = np.array(im)
    if north > 90: a[:PAD * S] = a[PAD * S]
    if r == 11: a[-PAD * S:] = a[-PAD * S - 1]
    if a.all() or not a.any(): return rc, np.full((T, T), 255 if a.any() else 0, np.uint8)
    lat = np.clip(90 - r * 15 - 7.5, -84, 84); near = (KM / S, KM / S * np.cos(np.radians(lat)))
    f = np.where(a, distance_transform_edt(a, near) - near[0] / 2, near[0] / 2 - distance_transform_edt(~a, near)).astype(np.float32)
    f = f[PAD * S:-PAD * S, PAD * S:-PAD * S].reshape(T, S, T, S).mean((1, 3))
    return rc, np.clip(np.round(128 + f / MAX * 127), 0, 255).astype(np.uint8)
RINGS = sorted((x for n in ("ne_10m_land", "ne_10m_minor_islands") for x in rings(os.path.join(sys.argv[1], n + ".zip"))), key=lambda x: x[0]) if len(sys.argv) > 1 else []
if __name__ == "__main__":
    print(len(RINGS), "rings,", sum(len(q) for _, q in RINGS), "points,", sum(h for h, _ in RINGS), "holes", flush=True)
    whole = np.zeros((10800, 21600), np.uint8)
    with ProcessPoolExecutor(4) as ex:
        for (r, c), a in ex.map(tile, [(r, c) for r in range(12) for c in range(24)]): whole[r * T:(r + 1) * T, c * T:(c + 1) * T] = a
    np.save(sys.argv[2], whole); print("land", round(float((whole > 128).mean()), 3))

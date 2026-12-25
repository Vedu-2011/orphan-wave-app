"""The land for the globe drawn without a graphics chip: colour with its hills lit from the upper left, clear where the sea is.
Only for looks: the solver never reads it. Made from the finished pictures, so both globes show the same land.
  python3 scripts/bake-drawn.py public/look <out.webp>"""
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
look, out = sys.argv[1:3]
W, H = 2048, 1024
rel = np.asarray(Image.open(f"{look}/relief-4k.webp").convert("L"), float) / 255 * 2 - 1
h = rel.shape[0] // 3; east, north, high = (rel[i * h:(i + 1) * h] for i in range(3))
col = np.asarray(Image.open(f"{look}/land-4k.webp").convert("RGB").resize((rel.shape[1], h), Image.LANCZOS), float)
bend = lambda s: s * np.abs(s) * 40 * .055 * 1.9
light = np.clip(1.02 + (bend(east) - bend(north)) * .62, .55, 1.3)
rgb = np.clip(col * light[..., None], 0, 238).astype("uint8")
a = np.clip(high / .09 * .5 + .5, 0, 1)
im = Image.fromarray(np.dstack([rgb, (a * 255).astype("uint8")])).resize((W, H), Image.BOX)
t = tempfile.mktemp(suffix=".png"); im.save(t)
subprocess.run(["cwebp", "-quiet", "-q", "78", "-m", "6", "-exact", t, "-o", out], check=True); os.remove(t)
print(os.path.getsize(out) // 1024, "KB")

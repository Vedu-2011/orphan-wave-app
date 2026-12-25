"""The coast map for the whole globe, from bake-coast.py's work file. python3 scripts/shrink-coast.py <coast.npy> <width> <out.webp>"""
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; W = int(sys.argv[2]); t = tempfile.mktemp(suffix=".png")
Image.fromarray(np.load(sys.argv[1])).resize((W, W // 2), Image.BOX).save(t, compress_level=1)
subprocess.run(["cwebp", "-quiet", "-q", "55", "-m", "6", t, "-o", sys.argv[3]], check=True); os.remove(t); print(sys.argv[3], os.path.getsize(sys.argv[3]) // 1024, "KB")

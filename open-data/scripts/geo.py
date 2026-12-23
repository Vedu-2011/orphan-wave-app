"""Shared grid + distance helpers."""
import pathlib
import numpy as np
ROOT = pathlib.Path(__file__).resolve().parents[1]
R = 6371.0; G = 9.81
# Fine grid (solver): 10 arc-minute cells, 80S-80N. Coarse grid (answers, app files): 0.5 degree cells, 75S-75N.
FD = 1 / 6; FLAT0 = -80.0; FNY, FNX = 960, 2160
CD = 0.5; CLAT0 = -75.0; CNY, CNX = 300, 720
flat = FLAT0 + (np.arange(FNY) + .5) * FD; flon = -180 + (np.arange(FNX) + .5) * FD
clat = CLAT0 + (np.arange(CNY) + .5) * CD; clon = -180 + (np.arange(CNX) + .5) * CD

def hav(a1, o1, a2, o2):
    a1, o1, a2, o2 = map(np.radians, (a1, o1, a2, o2))
    h = np.sin((a2 - a1) / 2) ** 2 + np.cos(a1) * np.cos(a2) * np.sin((o2 - o1) / 2) ** 2
    return 2 * R * np.arcsin(np.sqrt(np.clip(h, 0, 1)))

def xyz(a, o):
    a, o = np.radians(a), np.radians(o)
    return np.stack([np.cos(a) * np.cos(o), np.cos(a) * np.sin(o), np.sin(a)], -1)

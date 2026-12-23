"""Shortest travel times from every gauge over the real sea floor, and sea distances for the flat ocean.
Resumable: one file per gauge cell in work/tt. Usage: travel.py [workers]"""
import json, sys, time
from multiprocessing import get_context
import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra, connected_components
from scipy.spatial import cKDTree
from geo import *
TT = ROOT / "work/tt"; NOPE = 65535
MOVES = [(0, 1), (1, 0), (1, 1), (1, -1), (1, 2), (1, -2), (2, 1), (2, -1)]     # and their reverses: 16 directions

def edges(sea, slow, lat, lon):
    ny, nx = sea.shape; idx = np.full(sea.shape, -1); idx[sea] = np.arange(sea.sum())
    s = np.where(sea, slow, np.nan); jj, ii = np.meshgrid(np.arange(nx), np.arange(ny)); A, B, T, K = [], [], [], []
    for dy, dx in MOVES:
        y = ii[:ny - dy]; x = jj[:ny - dy]; at = lambda v, a, b: v[y + a, (x + b) % nx]
        m = (at(s, 0, 0) + at(s, dy, dx)) / 2
        if dy == 1 and abs(dx) == 1: ok = at(sea, 0, dx) | at(sea, 1, 0)         # no squeezing between two land corners
        elif abs(dx) == 2: h = dx // 2; m = (m + (at(s, 0, h) + at(s, 1, h)) / 2) / 2; ok = True
        elif dy == 2: m = (m + (at(s, 1, 0) + at(s, 1, dx)) / 2) / 2; ok = True
        else: ok = True
        ok = ok & np.isfinite(m)
        d = hav(lat[y], lon[x], lat[y + dy], lon[(x + dx) % nx])
        A.append(at(idx, 0, 0)[ok]); B.append(at(idx, dy, dx)[ok]); T.append((d * m)[ok]); K.append(d[ok])
    A, B, T, K = map(np.concatenate, (A, B, T, K)); n = int(sea.sum()); ij = (np.r_[A, B], np.r_[B, A])
    return csr_matrix((np.r_[T, T].astype("f8"), ij), (n, n)), csr_matrix((np.r_[K, K].astype("f8"), ij), (n, n))

class Sea:
    def __init__(self):
        z = np.load(ROOT / "work/grid10m.npz"); sea = z["sea"]
        self.t, k = edges(sea, z["slow"], flat, flon)
        assert np.array_equal(self.t.indices, k.indices) and np.array_equal(self.t.indptr, k.indptr)
        self.k = csr_matrix((k.data, self.t.indices, self.t.indptr), k.shape); del k             # share the index arrays
        yy, xx = np.where(sea); self.la, self.lo = flat[yy], flon[xx]
        lab = connected_components(self.t, directed=False)[1]; big = np.bincount(lab)[lab] >= 300   # drop lakes and ponds
        self.keep = np.where(big)[0]; self.tree = cKDTree(xyz(self.la[big], self.lo[big]))
        # one stand-in fine cell per 0.5 degree square: the kept sea cell nearest its centre
        idx = np.full(sea.shape, -1); idx[yy[big], xx[big]] = self.keep
        b = idx[30:930].reshape(CNY, 3, CNX, 3).transpose(0, 2, 1, 3).reshape(CNY, CNX, 9)[..., [4, 1, 3, 5, 7, 0, 2, 6, 8]]
        self.rep = np.where((b >= 0).any(-1), np.take_along_axis(b, (b >= 0).argmax(-1)[..., None], -1)[..., 0], -1)
    def snap(self, a, o):
        d, i = self.tree.query(xyz(np.asarray(a, float), np.asarray(o, float)))
        return self.keep[i], 2 * R * np.arcsin(d / 2)

def init():
    global S, SRC
    S = Sea(); SRC = np.array(json.loads((ROOT / "work/jobs.json").read_text())["src_nodes"])

def run(n):
    out = {}
    for name, g, u in (("t", S.t, 1200.), ("k", S.k, 1.)):       # t in 1/1200 hour (3 seconds); k in km
        x = dijkstra(g, directed=True, indices=n)   # both directions are already in the graph
        v = np.where(S.rep >= 0, x[S.rep], np.inf) * u
        out[name] = np.where(np.isfinite(v) & (v < NOPE - .5), np.round(np.where(np.isfinite(v), v, 0)), NOPE).astype("<u2")
        out[name + "_src"] = x[SRC].astype("f4")
    tmp = TT / f"{n}.tmp.npz"; np.savez_compressed(tmp, **out); tmp.rename(TT / f"{n}.npz")

if __name__ == "__main__":
    TT.mkdir(parents=True, exist_ok=True); t0 = time.time()
    J = [n for n in json.loads((ROOT / "work/jobs.json").read_text())["gauge_nodes"] if not (TT / f"{n}.npz").exists()]
    lim = int(sys.argv[2]) if len(sys.argv) > 2 else len(J); J = J[:lim]; print("to do", len(J), flush=True)
    with get_context("spawn").Pool(int(sys.argv[1]) if len(sys.argv) > 1 else 3, init) as p:
        for i, _ in enumerate(p.imap_unordered(run, J), 1):
            if i % 25 == 0 or i == len(J): print(i, "of", len(J), round(time.time() - t0), "s", flush=True)

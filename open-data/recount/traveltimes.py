"""My own second-order-free fast sweep replacement: heap fast marching (Eikonal, first order) on the 10-minute grid, 5 fresh gauges, compared with work/tt t."""
import csv, json, heapq, math, pathlib, sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
ROOT = pathlib.Path(__file__).resolve().parents[1]
z = np.load(ROOT/"work/grid10m.npz"); sea, dep, slow = z["sea"], z["depth"].astype(float), z["slow"]
v = np.sqrt(9.81*np.maximum(dep, 10))*3.6; my = 1/v                       # hours per km, straight from the plan's words
print("their slow vs mine, max relative gap on sea", float(np.nanmax(abs(slow[sea]/my[sea]-1))), "median", float(np.median(slow[sea]/my[sea])))
NY, NX = sea.shape; la = -80+(np.arange(NY)+.5)/6; dy = 6371*math.radians(1/6); dxr = dy*np.cos(np.radians(la))
def march(src):
    T = np.full(NY*NX, np.inf); done = np.zeros(NY*NX, bool); ok = sea.ravel(); s = np.where(sea, my, 0).ravel(); T = T.tolist(); done = done.tolist(); okl = ok.tolist(); sl = s.tolist(); dx = dxr.tolist()
    y0, x0 = divmod(src, NX); H = []
    # exact start inside a small disc (3 cells) to cut the source error
    for j in range(y0-1, y0+2):
        for i in range(x0-1, x0+2):
            n = j*NX+i % NX
            if okl[n]: T[n] = math.hypot((j-y0)*dy, (i-x0)*dx[y0])*(sl[n]+sl[src])/2; heapq.heappush(H, (T[n], n))
    inf = math.inf
    while H:
        t, n = heapq.heappop(H)
        if done[n]: continue
        done[n] = True; y, x = divmod(n, NX)
        for m, yy in ((n-NX, y-1), (n+NX, y+1), (n-x+(x-1) % NX, y), (n-x+(x+1) % NX, y)):
            if yy < 0 or yy >= NY or not okl[m] or done[m]: continue
            xx = m-yy*NX; b = yy*NX
            a = min(T[b+(xx-1) % NX], T[b+(xx+1) % NX]); c = min(T[m-NX] if yy else inf, T[m+NX] if yy < NY-1 else inf); f = sl[m]; hx = dx[yy]
            best = min(a+hx*f, c+dy*f)
            if a < inf and c < inf:
                p, q = 1/hx**2, 1/dy**2; B = p*a+q*c; D = B*B-(p+q)*(p*a*a+q*c*c-f*f)
                if D >= 0:
                    u = (B+math.sqrt(D))/(p+q)
                    if u >= max(a, c): best = min(best, u)
            if best < T[m]: T[m] = best; heapq.heappush(H, (best, m))
    return np.array(T).reshape(NY, NX)
fresh = {r["event_id"] for r in csv.DictReader(open(ROOT/"data/events.csv")) if r["group"] == "fresh"}
R = sorted({(int(r["node"]), r["place"], float(r["lat"]), float(r["lon"])) for r in csv.DictReader(open(ROOT/"data/arrivals.csv")) if r["event_id"] in fresh}); pick = [R[int(i)] for i in np.random.default_rng(5).choice(len(R), 5, replace=False)]
ys, xs = np.where(sea); out = []
for node, place, a, o in pick:
    y, x = ys[node], xs[node]; T = march(int(y*NX+x))[30:930]                       # node = number of the sea cell in reading order
    mid = T.reshape(300, 3, 720, 3)[:, 1, :, 1]; t = np.load(ROOT/f"work/tt/{node}.npz")["t"].astype(float); t[t == 65535] = np.nan; t /= 1200
    m = np.isfinite(t) & np.isfinite(mid) & (t > .25); g = t[m]/mid[m]-1
    r = dict(node=node, place=place, cell=[float(la[y]), float(-180+(x+.5)/6)], gauge=[a, o], squares=int(m.sum()), median_pct=float(100*np.median(g)), median_abs_pct=float(100*np.median(abs(g))), p5=float(100*np.percentile(g, 5)), p95=float(100*np.percentile(g, 95)), median_gap_min=float(60*np.median(t[m]-mid[m]))); print(r, flush=True); out.append(r)
json.dump(out, open(ROOT/"recount/traveltimes.json", "w"), indent=1)

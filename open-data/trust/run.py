"""Solve every dropped-gauge and shifted-clock case with the unchanged engine. Plan: trust/PLAN.md.
Usage: run.py [workers=2]. Resumable: one file per wave in trust/parts (not in git); then joins them into trust/runs.csv.gz."""
import csv, gzip, io, json, sys, time
from multiprocessing import get_context
from pathlib import Path
sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent / "scripts"))
import numpy as np
from locate import load_rows, load_T, locate, answers, hav, ROOT
SEED = 20261223; LEVELS = (0, 10, 7, 5, 4, 3); ERR = (0, 1, 5, 15, 30); REPS = dict(fresh=200, seen=10, practice=10); MIX = [3] * 4 + [4] * 23 + [5] * 10 + [6]
COLS = "event_id group kind keep err_min rep kept late square miss_km patch_km disagree_min answered".split()
bits = lambda idx: sum(1 << int(i) for i in idx)

def wave(k):
    """kind: base = nothing changed, coin = plan part 1, bell = side check, mix = cut to the test waves' gauge counts.
    kept and late are bit masks over the wave's used gauges in the order of data/arrivals.csv."""
    out = HERE / f"parts/{k}.csv"
    if out.exists(): return k
    rows, e = BY[k], EV[k]; g = e["group"]; T = load_T(rows); t = np.array([r["t"] for r in rows]); n = len(rows); src = float(e["source_lat"]), float(e["source_lon"]); memo = {}; R = []
    def solve(idx, shift, key):
        if key not in memo:
            r = locate(t[idx] + shift / 60, T[idx], ST)
            memo[key] = (r["square"], round(float(hav(r["lat"], r["lon"], *src)), 1), r["patch_km"], r["disagree_min"], int(answers(r, len(idx), ST)))
        return memo[key]
    def add(kind, keep, err, rep, idx, sign):
        kept, late = bits(idx), bits(i for i in idx if sign[i] > 0) if err else 0
        R.append((k, g, kind, keep, err, rep, kept, late) + solve(idx, sign[idx] * err, (kept, late, err)))
    zero = np.zeros(n); add("base", 0, 0, 0, np.arange(n), zero); rng = np.random.default_rng([SEED, k])
    for rep in range(REPS[g]):
        perm = rng.permutation(n); sign = rng.choice([-1., 1.], n)
        for keep in LEVELS:
            if keep > n: continue
            idx = np.sort(perm[:keep]) if keep else np.arange(n)
            for err in ERR:
                if keep or err: add("coin", keep, err, rep, idx, sign)
    if g == "fresh":
        rng = np.random.default_rng([SEED, k, 1])
        for rep in range(100):
            z = rng.standard_normal(n)
            for err in ERR[1:]: R.append((k, g, "bell", 0, err, rep, (1 << n) - 1, 0) + solve(np.arange(n), z * err, ("bell", rep, err)))
    else:
        rng = np.random.default_rng([SEED, k, 2])
        for rep in range(10):
            m = min(int(rng.choice(MIX)), n); add("mix", m, 0, rep, np.sort(rng.permutation(n)[:m]), zero)
    tmp = out.with_suffix(".tmp")
    with open(tmp, "w", newline="") as f: csv.writer(f).writerows(R)
    tmp.rename(out); return k

def init():
    global EV, BY, ST
    EV, BY = load_rows(); ST = json.loads((ROOT / "settings.json").read_text())

if __name__ == "__main__":
    init(); (HERE / "parts").mkdir(exist_ok=True); t0 = time.time()
    ids = sorted((k for k, e in EV.items() if e["scorable"] == "1" and e["group"] in REPS), key=lambda k: -len(BY[k]))
    with get_context("spawn").Pool(int(sys.argv[1]) if len(sys.argv) > 1 else 2, init) as p:
        for i, _ in enumerate(p.imap_unordered(wave, ids), 1):
            if i % 10 == 0 or i == len(ids): print(i, "of", len(ids), round(time.time() - t0), "s", flush=True)
    buf = io.StringIO(); w = csv.writer(buf, lineterminator="\n"); w.writerow(COLS)
    for k in sorted(ids): w.writerows(csv.reader(open(HERE / f"parts/{k}.csv")))
    (HERE / "runs.csv.gz").write_bytes(gzip.compress(buf.getvalue().encode(), 9, mtime=0)); print("rows", buf.getvalue().count("\n") - 1)

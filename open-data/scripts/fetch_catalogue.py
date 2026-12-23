"""Download NOAA's tsunami catalogue (events + run-ups) through its public API.
Writes raw/events.json and raw/runups.json untouched, plus raw/FETCHED.txt."""
import datetime, json, pathlib, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
BASE = "https://www.ngdc.noaa.gov/hazel/hazard-service/api/v1/tsunamis/"
RAW = pathlib.Path(__file__).resolve().parents[1] / "raw"

def page(kind, p):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(f"{BASE}{kind}?page={p}&itemsPerPage=200", timeout=40) as r:
                return json.load(r)
        except Exception:
            if attempt == 3: raise
            time.sleep(2 * (attempt + 1))

def pull(kind):
    first = page(kind, 1)
    with ThreadPoolExecutor(4) as ex:                       # 4 at a time: polite, still quick
        rest = list(ex.map(lambda p: page(kind, p), range(2, first["totalPages"] + 1)))
    items = first["items"] + [i for d in rest for i in d["items"]]
    ids = [i["id"] for i in items]
    assert len(items) == first["totalItems"] and len(set(ids)) == len(ids), (kind, len(items), first["totalItems"])
    items.sort(key=lambda i: i["id"])
    (RAW / f"{kind}.json").write_text(json.dumps(items))
    return f"{kind}: {len(items)} rows"

if __name__ == "__main__":
    RAW.mkdir(exist_ok=True)
    out = [f"fetched {datetime.datetime.now(datetime.timezone.utc):%Y-%m-%d %H:%M} UTC from {BASE}"] + [pull(k) for k in ("events", "runups")]
    (RAW / "FETCHED.txt").write_text("\n".join(out) + "\n"); print("\n".join(out))

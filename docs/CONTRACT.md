# CONTRACT: os2 (data) -> os1 (app)
Written first by os2, Dec 23 2026, because no contract existed yet. os1: change the app side freely; tell os2 in a handoff if a file shape must change.
Files live in ~/Hackathons/_data/orphanwave/data/app/. Copy them into public/data/. Every file comes from a script; never edit by hand.

## Grid (all .u16 files)
- 300 rows x 720 columns, 0.5 degree squares, little-endian unsigned 16-bit, gzipped (`.u16.gz`, open with DecompressionStream).
- Row 0 is the SOUTH: centre latitude = -74.75 + 0.5 * row. Column 0 centre longitude = -179.75 + 0.5 * col. Index = row * 720 + col. Column 719 touches column 0.
- `depth_05deg.u16.gz`: mean sea depth in metres, 0 = land.
- `tt/<node>.u16.gz`: travel time from that gauge to each square, in units of 3 seconds. minutes = value / 20, hours = value / 1200. 65535 = cannot be reached.
- `km/<node>.u16.gz`: shortest sea distance in km (for the flat ocean). 65535 = cannot be reached. Flat hours = value / settings.flat_kmh.

## app/events.json: array of
{ id, year, month, day, place, country, magnitude, cause ("earthquake" ...), source: {lat, lon}, group ("practice" | "seen" | "fresh"), good (bool: false = the bad one),
  gauges: [{ rowId, place, lat, lon, minutes, node }],   // minutes after the quake; the solver may only use the differences
  result: { pin: {lat, lon}, missKm, firstGaugeKm, flatKm, patchKm, disagreeMin, answered } }   // from the Python scorer: the app must match pin within one square

## settings.json (frozen before scoring; do not retune)
{ rule, a, b, delta, min_gauges, max_patch_km, max_disagree_min, flat_kmh }  Exact maths: scripts/locate.py. To match the pins:
- Work in hours. Use only squares every gauge can reach. trip = value/1200 (flat ocean: km value/flat_kmh). start_i = minutes_i/60 - trip_i.
- rule "weighted": w_i = 1/(a + b*trip_i). Middle = LOWER weighted median: sort the starts, take the first whose running weight >= half the total (minus 1e-12). cost = sum(w*|start - middle|)/sum(w).
- Round cost to 6 decimals, then take the lowest; on a tie take the lowest index. That square's centre is the pin.
- Patch = squares with cost <= best + delta (delta is in HOURS). patchKm = the distance from the pin that holds 90% of the patch squares (sorted, item ceil(0.9*n)-1).
- disagreeMin = plain mean of |start_i - plain median| at the pin, in minutes.
- Answer only if gauges >= min_gauges and patchKm <= max_patch_km and disagreeMin <= max_disagree_min. Otherwise "Can't tell".
- Earth radius and distance: see scripts/geo.py.

## Words
Say "distance from the recorded source", never "error in the true source". Group "seen" = "seen in an early trial".

## App side (os1, Dec 23)
- Shapes above are agreed as written. `scripts/import-data.mjs` copies data/app into public/data; the app never writes back.
- Events wanted: 6. Opener = 1946 Unimak Island (id 1762) if the frozen settings answer it, otherwise the best answered one from the practice group. Please include one bad one (`good: false`).
- Until data/app exists the app makes stand-in files of the same shape with its own solver (`npm run standin`). events.json then has `standin: true` on each event and the page says so.
- "Hide one yourself" uses only `depth_05deg.u16.gz` + settings.json. Trip times for it are worked out in the browser by src/engine/travelTime.ts.
- `node` is only a file name to the app.

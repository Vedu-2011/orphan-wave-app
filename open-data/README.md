# The open data behind Orphan Wave
The gauge times I used, every one I threw out and why, the plan I fixed before scoring, the code, and the score.

**For past waves only. In a real event follow official warnings.**

## Check it in a minute
From the main folder, with Python 3 and NumPy:
```
python3 scripts/rescore.py           # the 38 test waves, about half a minute
python3 scripts/rescore.py --all     # all 163 waves
npm run open-data:check              # these copies are unchanged (needs npm install)
```
`rescore.py` finds every pin again from the gauge times and the trip maps the site uses, then compares it with `results/`. No Node? `cd open-data && shasum -a 256 -c SHA256SUMS` checks the files too.

## What is here
| Path | What it is |
|---|---|
| `data/arrivals.csv` | 3,170 gauge times I kept, from 163 waves |
| `data/dropped.csv` | 998 timed rows I did not keep, each with its reason |
| `data/events.csv` | the 163 waves, their group and the recorded source |
| `data/split.json`, `data/trial_ids.json` | how the waves were put in groups |
| `docs/PREREG.md` | the plan, fixed before the test waves were scored |
| `docs/CREDITS.md` | sources and AI use |
| `settings.json` | the frozen settings |
| `scripts/` | cleaning, trip times, solver, score and tests |
| `results/` | one row per wave, one row per gauge, and the summaries |
| `recount/` | a second program that worked the score out again. A separate Claude agent wrote it, and its complaints are in `RECOUNT.md` |
| `story/` | the broken-clock check, run after the score and not in the plan |
| `story/hide-check/` | 400 hidden waves run through the site's own code, after the main test. Middle miss 212 km, and "Can't tell" on 93. Start with [RESULTS.md](story/hide-check/RESULTS.md). To run it again, see below |
| `trust/` | done after the main test: how far off the pin is with fewer gauges or worse clocks, and whether the warning goes with the big misses. Start with [RESULTS.md](trust/RESULTS.md). Run its commands from this folder. `table.py` works as it is. `run.py` and `recount.py` need `work/tt/`, the trip times `travel.py` makes |

These are copies from my data project. Three things there are not here: NOAA's raw downloads, the trip-time files (`travel.py` makes them, and the same trips are repacked in `../public/data/tt`), and the tables of times taken from papers, because one paper is under copyright (the few numbers I compared with it are listed in LICENSE-DATA.md). So links to `docs/CLAIMS.md` or `data/published_*` inside the copies go nowhere.

## Columns
**arrivals.csv**

| Column | Meaning |
|---|---|
| `event_id`, `row_id` | NOAA's numbers for the wave and for the reading |
| `year`, `place` | year, and the gauge's name as NOAA writes it |
| `lat`, `lon` | gauge position in degrees, south and west negative |
| `travel_minutes` | minutes from the recorded start to the first wave at the gauge |
| `gauge_type` | tide gauge or deep-ocean gauge |
| `snap_km` | how far I moved the gauge to reach open sea on my grid |
| `node` | number of that sea square on the grid, and the name of its trip map |
| `used` | 1 if the solver got it. At most 12 per wave |

**dropped.csv** has the same ids and places, `travel_hours` and `travel_mins` as NOAA lists them, and `reason`.

**events.csv**: `group` is `practice` (used to choose the rule), `seen` (already seen in a rough early trial) or `fresh` (the 38 test waves, scored once). `source_lat` and `source_lon` are the recorded source. It is an estimate too, usually an earthquake's epicentre, so I say "distance from the recorded source".

## The score
The 38 test waves: middle miss 126.2 km, 95% range 91.6 to 283.9. Guessing the first gauge: 227.8 km. A flat ocean: 448.1 km.

Read these with it:
- 7 of the 38 are more than 1,000 km off.
- The gap to the first-gauge guess runs from -7.7 to 198.4 km, so it touches zero.
- 126 km is not the app's accuracy. It counts 31 waves where the app says "Can't tell".
- "Can't tell" did badly. The 7 waves it answered have a middle miss of 245.9 km, the 31 it refused 111.0 km.

## Run the 400 hidden waves again
From the main folder, after `npm install`. It takes one to three minutes.
```
APP="$PWD" npx tsx open-data/story/hide-check/run.mts 20261224 400 0 1 hidden-waves.json
python3 open-data/story/hide-check/table.py hidden-waves.json
npm run open-data:check
```
`table.py` prints the numbers and writes `runs.csv` and `summary.json` over mine. If the last line says every file still matches, you got the same 400 answers. RESULTS.md names an older copy of the app. I ran it again on Dec 24, 2026 with the code in this repo, and both files came out the same.

This is not a real test: the app makes the wave and looks for it on the same map. The result on real waves is the 126 km below.

## Run everything from the start
Do this in a copy of the folder. It downloads NOAA's files and takes hours.
```
cp -R open-data ../orphan-wave-rerun && cd ../orphan-wave-rerun
python3.12 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
cd scripts
python fetch_catalogue.py            # NOAA's waves and gauge times, into ../raw/
mkdir -p ../raw/etopo
#   put the ETOPO 2022 60 second surface file (link in docs/CREDITS.md) here:
#   ../raw/etopo/ETOPO_2022_v1_60s_N90W180_surface.nc
python make_grid.py                  # sea depth on 10-minute squares
python clean.py                      # kept and dropped rows
python travel.py 2                   # trip times from every gauge, the slow part
python score.py practice
python -m pytest -q test_core.py test_clean.py test_locate.py
```
- NOAA updates its list, so a new download can differ from mine of Dec 23, 2026.
- `score.py seen` needs the folder to be a git repo with the plan, code and settings committed.
- `score.py fresh` stops, because `results/FRESH_RUN.json` says the test waves were already scored. That lock is on purpose. `rescore.py` works the numbers out again without that lock, and so does `recount/recount.py` once `travel.py` has made the trip files.
- `test_app.py`, `check_published.py` and `scripts/published/` need files that are not here.
- I have not run this whole list again from this copy. I have run `rescore.py --all`: all 163 pins match.

## Was the plan really fixed first?
The proof is the order of the commits in my data project: plan frozen 4:16:36 AM, test waves scored 4:17:23 AM, Dec 23, 2026, Pacific time. The two are 47 seconds apart because the code was ready. This folder cannot prove it on its own.

## Licence
Code MIT, my part of the tables CC BY 4.0, NOAA cited. The details are in [LICENSE-DATA.md](LICENSE-DATA.md).

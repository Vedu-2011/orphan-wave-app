# When can the pin be believed?
**Everything here was done after the main test.** No rule, setting, sealed test or score changed. The main result is still 126 km on 38 test waves.
"Miss" is distance from the source NOAA recorded. Ranges in brackets are 95%. All tables: [tables.md](tables.md). Plan, written first: [PLAN.md](PLAN.md).

## Short answer
- **On the 38 test waves, nothing I tried says reliably which pins are badly wrong.** Not the app's warning, not a simple rule. Those waves have 3 to 6 gauges.
- **On my other waves the warning does help, but it isn't a promise.** When I cut the 125 non-test waves to 3 to 6 gauges, 4% of pins without a warning were over 1,000 km off (12 of 286 runs), against 34% of pins with one (326 of 964). On the early-trial waves alone, which didn't set the warning, it was 6% against 37%. I don't know why the test waves differ. They may just be too few.
- More gauges help. In the 66 early-trial waves, none of the 27 pins without a warning was over 1,000 km off (range 0% to 12%). Cutting those waves to 10 or 7 gauges at random let a few through: 8 of 379 runs (2%).
- The warning is about huge misses only. In those 66 waves the middle miss was about the same with it (168 km) and without it (172 km).

## 1. Fewer gauges, worse clocks
Every clock moved exactly N minutes, early or late by coin flip, on top of the errors already in the data.

| 38 test waves | Middle miss, km | Within 100 km | Within 300 km | Within 1,000 km |
|---|---|---|---|---|
| All gauges, clocks as recorded | 126 (92 to 284) | 40% | 68% | 82% |
| All gauges, 1 minute off | 139 (92 to 288) | 40% | 66% | 83% |
| All gauges, 5 minutes off | 169 (107 to 305) | 36% | 65% | 82% |
| All gauges, 15 minutes off | 271 (175 to 397) | 23% | 53% | 75% |
| All gauges, 30 minutes off | 288 (218 to 397) | 20% | 51% | 76% |
| Cut to 5 gauges, clocks as recorded (11 waves; 101 uncut) | 101 (52 to 874) | 47% | 52% | 82% |
| Cut to 4 gauges, clocks as recorded (34 waves; 112 uncut) | 139 (90 to 284) | 41% | 70% | 86% |
| Cut to 3 gauges, clocks as recorded | 246 (139 to 397) | 28% | 56% | 74% |
| Cut to 3 gauges, 30 minutes off | 320 (219 to 611) | 18% | 49% | 70% |

The test waves have only 3 to 6 gauges, so 10 and 7 could not be run on them. On the 125 other waves (used for tuning or seen before), with clocks as recorded, the middle miss was 142 km with all gauges, then 164, 199, 234, 299 and 467 km with 10, 7, 5, 4 and 3. The 10, 7 and 5 rows leave out waves that have fewer gauges; tables.md shows the same waves uncut beside each row.

## 2. Does the warning go with the big misses?
| 38 test waves | Up to 100 km | 100 to 300 | 300 to 1,000 | Over 1,000 | Middle miss |
|---|---|---|---|---|---|
| "Can't tell" | 14 | 7 | 4 | 6 | 111 km |
| No warning | 1 | 4 | 1 | **1** (Kuril 1995, 6,208 km) | 246 km |

**Not on the test waves.** It warned on 6 of the 7 big misses, but on 25 of the other 31 waves too. I found no sign that it helps there (Fisher p = 1.0), though 7 big misses is too few to be sure.
On the 66 early-trial waves it did work: all 11 big misses were warned, and none of the 27 waves without a warning was a big miss (range 0% to 12%, p = 0.002). Most of those waves have 8 or more gauges.

## 3. What best predicts a miss over 1,000 km?
AUC is the chance that a big miss ranks as riskier than a smaller one. 0.5 is a coin flip. Direction and cutoff were set on the 125 non-test waves, cut to 3 to 6 gauges.

| | Non-test waves | 38 test waves | Test: big misses flagged | Test: others flagged |
|---|---|---|---|---|
| Gauge count (4 or fewer) | 0.55 | 0.65 (0.35 to 0.92) | 5 of 7 | 22 of 31 |
| **Angle gap around the pin (231° or more), the one picked** | **0.71** | **0.51 (0.26 to 0.74)** | 5 of 7 | 14 of 31 |
| Longest gauge-to-gauge distance (604 km or more) | 0.57 | 0.73 (0.49 to 0.95) | 5 of 7 | 13 of 31 |

**The angle gap was best on the non-test waves (0.82 without cutting them) and failed its one check on the test waves.** Distance between gauges scored higher there, but switching to it now would be picking the winner after the race, and its range still touches a coin flip.
"All gauges on one coast" was not the danger sign I expected. In the 23 test waves with every gauge within 1,000 km of the others, the middle miss was 85 km, with 2 big misses. In the other 15 it was 421 km, with 5. On the non-test waves that link was weak, and it vanished without cutting (0.49).
The gap measured from the *recorded* source did better (0.78, then 0.76, range 0.48 to 0.95), but nobody knows the source in real use.
**Kuril 1995 slips past all three.** It has 5 gauges, an angle gap of 180° and gauges within 409 km of each other.

## Limits
- Only 7 big misses among the test waves, so part 3 is weak evidence either way. I also knew each test wave's miss before I wrote the plan.
- "One coast" is a distance between gauges. It does not look at the coastline.
- Real clock errors are not all the same size. With bell-curve errors the middle miss was 139, 184, 252 and 306 km.
- With coin flips, sometimes every clock moves the same way, and then the pin can't move. That is 12% of runs with all gauges and 25% with 3. Without those runs, 30 minutes off gives a middle miss of 312 km with all gauges and 341 km with 3.
- Runs are repeated cuts of the same waves, not separate waves.
- Added after I saw the first tables: splitting part 2 into practice and early-trial waves, the counts of misses without a warning, and the coin-flip and 1,000 km group counts. Rows where nothing is random use 10,000 redraws, not 2,000, to match the main test.

## Check and rerun
`trust/recount.py` solved all 13,733 different cases in the test table again its own way, without the engine: same pin and same warning in every one, and every middle miss and share matched (recount.json). It reuses the same gauge picks, coin flips and travel-time files. It does not recheck the other 125 waves, the ranges or part 3.
`python trust/run.py 2` (about 30 minutes, needs work/ from the main README), then `python trust/table.py`, then `python trust/recount.py 2`.

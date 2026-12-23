# The plan, fixed before scoring
Written Dec 23, 2026. Committed before any "seen" or "fresh" event was scored with this code. The commit time is the proof.

## Question
Using only the times a tsunami reached its gauges, how far does the solver's pin land from the source recorded in NOAA's catalogue? Is that closer than two plain guesses?
The recorded source is usually an earthquake epicentre. So this is "distance from the recorded source", not "error in the true source".

## Events
A row counts if it is a tide-gauge or deep-ocean gauge reading, is not marked doubtful, has a position and a travel time, belongs to an event of validity 3 or 4 with a recorded source, sits within 60 km of sea on the grid, is not a repeat at the same spot, and has an arrival clock that agrees with its own travel time within 5 minutes (when both exist). Every other timed row is in data/dropped.csv with its reason. No row is judged by the recorded source position.

| Group | Rule | Events | Use |
|---|---|---|---|
| practice | 6 or more gauges, and even md5 of "<event id>.npz" (plus 3 the early trial could not run) | 59 | choosing the rule |
| seen | 6 or more gauges, odd md5 | 66 | "seen in an early trial" on Dec 23, with a rougher solver and grid. It is the go / no-go gate, not a clean test |
| **fresh** | 4 or 5 gauges listed | 38 | **the clean test, scored once** |

**Fixed after a code review, before any seen or fresh score:**
- Rows with blank hours and minutes above 0 ("48 minutes") used to be dropped, which threw away some of the nearest gauges and made the first-gauge guess look worse. They now count. The group of each event was not changed by this, so fresh stays the 38 events with 4 or 5 gauges listed in the first count (one of them now has 6).
- When only the hour is given and no arrival clock settles it, the time can be up to 59 minutes off. Such a row is dropped, unless its event would fall below 3 gauges.
- When a spot has two readings, the earliest is kept.

Some fresh events have only 3 gauges left after these rules. They stay in the score. The solver must still place a pin, but the app would say "Can't tell".
A few fresh events are related (1910 and 1912 are the same day and place; 2099 is within about a day of a practice and a seen event). Their times are separate, but the 95% ranges treat events as independent, so they are a little too narrow.
Fresh events have fewer gauges than practice events, so they are harder. They are a different kind of event, not a random draw.
Up to 12 gauges per event: the first to see the wave, then each time the one farthest from those already picked.

## Solver
Speed = sqrt(9.81 x depth), depth at least 10 m, ETOPO 2022 averaged to 10-minute cells. A cell is sea when 30% or more of it is wet. Shortest path in 16 directions. Answers on 0.5 degree squares from 75S to 75N.
At each square every gauge implies a start time (arrival minus trip). The pin is the square where they disagree least. The exact formula is at the top of scripts/locate.py and the numbers are in settings.json.
**How the rule was chosen (practice events only).** Four options were tried: plain average, and an average where far gauges count less, with (a, b) = (0.5, 0.1), (0.25, 0.1), (0.1, 0.1). Picked: lowest median miss.
Result on practice, middle miss: plain average 138 km, then 135, 125 and **107 km for (0.1, 0.1), which was picked**. The four are close, so this choice is a small one. This rule leans toward squares near a gauge, which helps when a source is close to one and hurts when it is not.
Frozen settings: weighted, a 0.1, b 0.1, patch step 10 minutes, at least 4 gauges, patch radius up to 750 km, disagreement up to 60 minutes, flat ocean 550 km/h. All in settings.json.
An earlier formula (a likelihood form) was dropped before any practice score was read, because it failed the hidden-source test.

## "Can't tell"
The patch is every 0.5 degree square whose disagreement is within 10 minutes of the best. Patch radius is the distance from the pin that holds 90% of those squares. The app answers only with 4 or more gauges, a patch radius within max_patch_km, and a disagreement at the pin within max_disagree_min.
Limits come from practice events: the pair that answers the most while no answered practice event is more than 1,000 km off. On a tie, the smaller limits.

## Baselines
1. **Near the first gauge:** the position of the first gauge to see the wave, out of all kept gauges.
2. **Flat ocean:** the same solver, gauges, coastlines and rule, but one speed everywhere (flat_kmh, the middle of sea distance / travel time over practice arrivals).

## What is reported
- **Main number:** median miss in km on all 38 fresh events, "Can't tell" ones included.
- Against each baseline: median miss, gap in medians, and share of events where the solver is closer. A tie counts against the solver.
- **A far miss** is more than 1,000 km.
- 95% intervals: 10,000 redraws of events for medians and gaps, seed 20261223; Wilson for shares.
- Separately: answered / "Can't tell"; earthquakes of magnitude 8.0 and up (5 fresh) / smaller (30) / events that were not a plain earthquake (3). Groups this small are shown, not claimed.
- The 66 get the same numbers under "seen in an early trial".

## Go / no-go
The solver passes if, on the 66, its median miss is lower than both baselines and it is closer than each in more than half the events. If not, stop there and leave the fresh events unscored.
The script only opens the fresh events if the plan, code, settings and depth grid are the same as when the 66 passed.
If it passes, the fresh events are scored once and whatever comes out is published. No changes to the rule afterwards.

# Real orphans: the plan, fixed before the engine ran on any of them
Written Dec 24, 2026. The commit time is the proof. I had read NOAA's rows and comments for these events, but had not run the solver on them.

## Question
NOAA's tsunami list has events whose cause or source is unknown or doubtful. For the ones with enough gauge clocks, what does the frozen solver say, and how much of the sea fits nearly as well?
**There is no true answer to check against. Nothing here is "solved".**

## Which events
Same download as the main score (Dec 23, 2026). An event is on the list if any of these is true:
- NOAA's cause code is 0 (unknown), 2 (questionable earthquake) or blank
- NOAA's validity is 0, 1 or 2 (not a sure tsunami)
- NOAA gives no source position

It has **enough clocks** if 4 or more gauge spots are left after the row rules. 4 is the solver's own frozen limit.

## Row rules: the main score's rules, with two forced changes
Kept: tide gauge or deep-ocean gauge only (types 2 and 3), a position, within 60 km of sea on the grid, one reading per spot (the earliest), at most 12 gauges picked by the same spreading rule. Rows marked doubtful "y" are dropped.
1. **Clock, not travel time.** With no known start NOAA has no travel time for most of these. I use the arrival day, hour and minute. The solver never uses the start time, only gaps between clocks. A row needs all three. The same rule is used for every event, including those that do have travel times.
2. **Flags "m" and "a" are allowed.** In the download "m" sits almost only on weather-made waves and "a" only on three volcanic air-wave events. I read them as the kind of wave, not a bad reading. That is my reading; I did not find NOAA's definition.

**One exception, reported apart:** Kamchatka 1956. NOAA codes its rows as type 6, so the rule above drops it, but NOAA's own comment says the wave was recorded on tide gauges. It is run and shown, and is never in the main count.

## Solver
Nothing changes: scripts/locate.py, scripts/travel.py, settings.json, the depth grid. The website's TypeScript solver is run on the same clocks as a second check.

## What is reported for each event
Pin or "Can't tell" with the reason; patch radius; patch area in km2 and squares; minutes of disagreement; each gauge's minutes early or late at the best spot; how far the best spot moves when each gauge is left out in turn; what NOAA says is known; distance to NOAA's position when there is one.
Weather-made waves are marked. The solver assumes one starting point and a free wave. A moving storm breaks that, so a pin there is only "the point that fits best".

## Targets, set now
1. 3 or more events have enough clocks (without the exception).
2. At least 1 of them gets a pin.
3. South Africa 1981: NOAA's comment says its position was itself worked out backwards from arrival times. Best spot within 200 km of it, whether or not the app says "Can't tell". This tests agreement with an earlier estimate, not truth.

Run once. Reported whatever comes out.

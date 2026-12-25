# Real orphans: results
Run once on Dec 24, 2026, after the plan in `PLAN.md` was committed. The solver and its settings were not changed.
There is no true answer for these waves, so nothing here is solved. A pin is a guess to check.

## The result
NOAA's list has 3,146 tsunamis. My rule picked 1,532 of them. For 697, NOAA has no position, or an unknown or doubtful cause. For the other 835, it isn't sure there was a tsunami at all, though it lists a place and a cause. Only 28 of the 1,532 have even one gauge clock, and **5 have the four or more I need. I got a pin for 2 and "Can't tell" for 3.**

| Wave | Clocks used | Answer | Area that fits nearly as well | What NOAA's list says |
|---|---|---|---|---|
| Off South Africa, May 11, 1981 | 7 | **Pin**, 34.25° S, 18.25° E | 22,980 km², most within 192 km | NOAA calls it a possible tsunami and files the cause as a landslide, but its notes say the source isn't settled. No big quake came before it and the weather was normal. An undersea landslide is one idea. Someone worked a spot out from arrival times, 90 km south of Cape Agulhas |
| Vancouver Island, Aug 29, 2023 | 6 | **Pin**, 48.25° N, 123.25° W | 14,488 km², most within 134 km | Made by air-pressure waves, very local. No source position |
| US East Coast, June 13, 2013 | 12 of 37 | Can't tell: clocks disagree by 96 min | 234,790 km² | Complex, still under review, at least partly weather. A slump on the shelf edge may have helped. No source position |
| Mar del Plata, Dec 7, 2022 | 9 | Can't tell: clocks disagree by 123 min | 4,787 km² | Weather. No source position |
| South Kuril Islands, Oct 16, 2011 | 4 | Can't tell: many far-apart places fit | 79 million km² | Weather. No source position |

"Fits nearly as well" means the solver's own score is within 10 minutes of the best spot's. That score counts far gauges for less. "Clocks disagree by" is a plain average of all the gauges, so the two are different numbers. A small area does not mean a right answer: Mar del Plata's is the smallest here, and its clocks disagree the most.

**Kamchatka, March 30, 1956, kept apart as the plan said.** NOAA doesn't confirm what kind of reading its times are. 7 clocks, "Can't tell", 1.5 million km² fits. The best single spot is 1,227 km from the volcano NOAA lists. NOAA's notes say the blast's air wave probably made it, so it didn't have to start in the sea at one spot.

## My three targets
1. At least 3 waves with enough clocks: 5. This was not a real test. I had already counted them when I wrote the target down.
2. At least 1 pin: **met**, 2.
3. The 1981 best spot within 200 km of NOAA's estimate: **missed**, 238 km. That estimate also came from arrival times, so a hit would have meant agreement and not truth.

## How far to trust the two pins
- **1981 leans on two gauges.** Take out Simonstown or Saldanha Bay and the pin moves 368 km. Take out any other and it stays put. The pin sits next to Simonstown, and my rule is known to pull pins toward gauges. The clocks disagree by 54 minutes on average, close to my limit of 60. At the pin, Mossel Bay is 104 minutes early and East London 92 minutes late.
- **2023 is steadier on paper, but the method doesn't suit it.** Taking out any one gauge moves it 37 km at most. But air-pressure waves push the sea along a path, and my method looks for one point.
- NOAA puts three of the five down to weather, and a fourth (2013) at least partly. The one-point idea is shaky for them. Only 1981 is a real "where did it start?" case.
- On my 38 scored waves, 1 of the 7 I answered was more than 1,000 km off with no warning. These pins carry the same risk.

## Clocks a researcher could check
I looked at these after the run. I can't say which clock is wrong, or if any is.
- **1981, three gauges with the same time.** NOAA lists 14:35 for Port Elizabeth, East London and Richards Bay (rows 16113, 16114, 16115). From NOAA's own spot, the four western clocks say the wave left between 9:26 and 9:56. Port Elizabeth and East London say about 12:25, and Richards Bay says 11:20.
- **How much that shows.** NOAA's spot was itself worked out from arrival times, so some agreement is expected. The two late ones are the odd part.
- **1981, the start time.** NOAA lists 7:10. That is more than 2 hours before any of those.
- **2013, Chesapeake Bay.** Baltimore, Annapolis and Tolchester Beach (rows 27734, 27724, 27726) are listed between 13:00 and 13:22. The next gauge is at 14:58. Baltimore is 683 minutes early for my best spot. It may be a separate wave made by the same storm.

The times are in `clocks.csv` with NOAA's row numbers. The 1981 trips from NOAA's spot are in `from-noaa-spot.json`.

## Next to published work
I read these five papers for how they use arrival times. I did not find the original 1981 study that NOAA cites.

| Paper | What they did | Next to mine |
|---|---|---|
| [Ortiz and Bilham, 2003](https://doi.org/10.1029/2002JB001941), the 1881 Car Nicobar wave | Traced arrival times back from 5 of 8 old tide gauges, before modern seismographs. Smallest average error 3 min. Then matched the wave shapes | They worked out how wrong each clock could be. I use NOAA’s list as it is |
| [Baptista and others, 2016](https://doi.org/10.5194/nhess-16-1967-2016), the 1941 Atlantic wave | Traced back to a spot 10 km from the quake's centre. Smallest average error 7 min. Then used wave shapes | They had a known quake to compare with |
| [Heidarzadeh and Satake, 2014](https://doi.org/10.1093/gji/ggu297), the 2013 Pakistan wave | Tracing back pointed offshore of Jiwani. Then they tested causes. An undersea slump fitted best, and they still call it a possible source | The closest to a real orphan. Their answer needed wave models, which I don't have |
| [Ye and others, 2020](https://doi.org/10.1126/sciadv.aaz1377), the 2018 Anak Krakatau wave | Four gauges traced back to the volcano. Satellite pictures and quake records showed the landslide | Arrival times were one clue out of several |
| [Pires and Miranda, 2003](https://doi.org/10.5194/nhess-3-341-2003), on methods | Say that tracing back can find the edge of a source, but not its shape | The same limit applies to mine |

Tracing waves back is old, and these papers do it with better clocks and more evidence. Their 3 and 7 minutes and my 54 are not the same measure, but the gap is a fair sign of how rough the 1981 clocks are. What I add is small: the same fixed rule run on every wave in NOAA's list that had enough clocks, with the area, the refusals and the odd clocks shown.

## Fixed after a review
The first version of this page said all 1,532 waves had a doubtful source or cause. That was wrong for 835 of them, as above. `count.py` now makes the counts, in `counts.json`. No answer changed.

## Check it
`npm run find -- orphans/examples/2129.csv map.svg --times-ok` runs one in the app's code. The website's solver, written separately in TypeScript, gave the same spot and the same verdict on all six.
`run.py`, `clock_check.py` and `count.py` ran in my data project. They need its `scripts` folder, NOAA's raw files and the sea grid.

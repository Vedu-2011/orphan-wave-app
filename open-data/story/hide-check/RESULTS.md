# How often does "Hide a tsunami" work?
Done on Dec 24, 2026, after the main test. Plan first: [PLAN.md](PLAN.md), commit 5fd5030. Run once. Every run is in [runs.csv](runs.csv), all numbers are in [summary.json](summary.json). The main result is still 126 km on 38 real waves.

| 400 hidden waves | Usual clock mistakes | One clock also 3 hours wrong |
|---|---|---|
| Middle miss | **212 km** (95% range 188 to 229) | 307 km (278 to 339) |
| Pin within 300 km | 278 of 400 | 197 of 400 |
| Said "Can't tell" | 93 | 153 |
| Middle miss when it answered | 181 km | 243 km |
| Middle miss when it said "Can't tell" | 432 km | 612 km |
| Over 1,000 km off, all | 13 | 45 |
| Over 1,000 km off, with no warning | **0 of 307** | 7 of 247 |
| Guessing the first gauge, middle miss | 1,245 km | 1,289 km |
| Pin closer than that guess | 386 of 400 | 364 of 400 |

## What it says
- A hidden wave usually gets a pin a few hundred km away, not on the spot.
- On these waves "Can't tell" goes with the bad pins. On the 38 real test waves it didn't.
- **I used to say a hidden wave is easier than a real one. By distance that is not so:** 212 km against 126 km. I don't know why. My first guess was that hidden spots are far from any gauge. A look at `runs.csv` afterwards, not in the plan, argues against it: sorted by distance to the first gauge, the four groups of 100 have middle misses of 204, 199, 214 and 223 km.

## Limits
- The broken clock is always 3 hours late, never early.
- The app makes the wave and looks for it on the same sea map, so a wrong map can't show up here. It also hides the wave exactly on a square it searches, and 10 of 400 were exact hits. This says nothing about how well it does on real waves.
- The clock mistakes are bell-curve ones, half of them under 12.6 minutes. That size came from the practice waves.
- The network is the site's 60 gauges, with 8 used each time. The 38 real test waves had 3 to 6.
- 2 spots no gauge can hear were skipped and replaced.
- A tap can also land outside 60°S to 60°N. Those spots were not tried.

## Run it again
`APP=<app folder at 63d954b> tsx run.mts 20261224 400 0 1 all.json`, then `python3 table.py all.json`. About a minute.

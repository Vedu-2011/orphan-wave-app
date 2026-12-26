# Orphan Wave
Finds where a past tsunami started, using arrival times and a map of sea depth. Everything runs in the browser.

Live: https://orphan-wave.vercel.app

**For past waves only. In a real event follow official warnings.**

![Bismarck Sea, 2002: the pin lands 90 km from the recorded source. The middle miss of all 38 test waves is 126 km](docs/screenshots/screens/laptop-found.jpg)

I picked the wave in this picture. The app had never been tuned on it, and it did better here than on most. Of the 7 test waves it answered, this is the closest. Their middle miss is 246 km.

## Why
Some old tsunamis were written down only by the clocks they reached. The wave's trip can be run backwards: a long wave moves at √(g × depth), so each gauge gives a guess at the start time for every square of sea. Where the guesses agree best is the best spot. The idea is decades old. What I built is a version anyone can run on 163 real waves. I tested it on 38 I had never scored before, and left the bad misses in.

## How well it does
I fixed the plan, then scored 38 test waves once.

| | Middle miss from the recorded source |
|---|---|
| Orphan Wave | 126 km (95% range 92 to 284) |
| Guess the first gauge the wave reached | 228 km |
| Same search on a flat ocean | 448 km |

Read these with it:
- 7 of the 38 are more than 1,000 km off.
- The gap to the first-gauge guess runs from -8 to 198 km, so it touches zero.
- The 126 km counts 31 waves where the app says "Can't tell". That label did badly: the 7 waves it answered have a middle miss of 246 km, the 31 it refused 111 km.
- The recorded source is an estimate too, so I say "distance from the recorded source".

Work every number out again, about half a minute, with Python 3 and NumPy:
```
python3 scripts/rescore.py
```

## Run it
I used Node 25. Next.js needs at least 20.9.
```
npm install
npm run dev              # http://localhost:3160
npm test                 # solver, data and command-line tests
npm run typecheck && npm run lint
npx playwright install chromium
npm run e2e              # builds, then runs the browser tests
npm run open-data:check  # the open data is unchanged
```

## Pages
- `/` opens with "Hide a tsunami. I'll find where it began." Press **Try it yourself** and tap the sea, or let it pick a spot. A tap on land or past the edge of the map uses the nearest sea and says so. The wave runs out to the gauges, then back to a pin, and the page says how far off the pin is. Sometimes it says "Can't tell". Then you can break one gauge's clock and watch the answer change. **Watch a real one** runs the Bismarck Sea tsunami of 2002, a real test wave it got 90 km off. Any other real wave: `/?wave=<id>`. Further down is how it works, then six real waves, two of which it got badly wrong (tap one, then **Run this wave**), and the score.
- `/own` takes your own gauge times, gives a best spot or "Can't tell", and saves a report. Nothing you paste leaves your browser.
- `/waves` lists every wave with its miss, and compares the app with two simple guesses.
- `/misses` shows every test wave that came out more than 1,000 km off and why, what one broken clock does, and the table to download.
- `/orphans` runs five real waves whose start nobody is sure of. Two got a pin, three got "Can't tell", and none is solved. The plan, clocks and results are in [orphans/](orphans/RESULTS.md).
- `/how` is one worked example to check with a calculator.

## The same thing from the command line
```
npm run find -- examples/bismarck-2002.csv map.svg
```
The CSV starts with the line `gauge,latitude,longitude,time`. Times can be:
- minutes: `174`
- hours and minutes: `2:54`. Past midnight keep counting: 2:30 the next day is `26:30`. Times under 24:00 make the tool stop and ask, because 0:10 looks the same on both days. If they are right, add `--times-ok`
- UTC dates: `1946-04-01T15:23Z`. The wave must be at least 30 days old

Tabs or semicolons from a spreadsheet work too. Only the gaps between the times matter. End the map's name in `.svg` for a picture or `.geojson` for map software. `examples/alaska-1946.csv` is a longer list, 12 gauges. `examples/kuril-1995.csv` is a wave the tool gets badly wrong while sounding sure.

## What is where
- `src/engine/`: wave speed, trip times, the search, and when to say "Can't tell"
- `cli/`: the command-line tool. Same solver, same settings
- `src/own/`: the worker and the report behind `/own`
- `src/components/`, `src/app/`: the globe, the charts and the pages
- `public/data/`: made by `npm run import-data`, which needs my data project. Never edited by hand. File shapes: [docs/CONTRACT.md](docs/CONTRACT.md)
- [open-data/](open-data/README.md): the gauge times, every row I threw out and why, the plan, the scripts and the results
- `scripts/check-trips.ts`: checks the tool's trip times against the published ones

## Built with
TypeScript, Next.js (static export), React, web workers, canvas, SVG and plain CSS. Python and NumPy for the data. Vitest, Playwright and axe for tests. No server, no database, no AI model in the app.

## What was hard
- **Clocks.** With one gauge set 3 hours late, the pin moved more than 1,000 km in 18% of 160 tries.
- **Hidden waves aren't easier.** I hid 400 and the middle miss was 212 km, against 126 on the 38 real ones. I don't know why. The app said "Can't tell" on 93. [Plan, runs and how to repeat it](open-data/story/hide-check/RESULTS.md).
- **Gauges on one coast.** For the Kuril Islands wave of 1995, all five are in British Columbia. The app answers with confidence and is 6,208 km off.
- **Knowing when to stop.** On practice waves the ones my "Can't tell" rule let through did a bit better than the ones it stopped (102 km against 123). On the test waves they did worse. I left the rule alone, because changing it after seeing the score would be cheating.

## Credits and licence
[docs/CREDITS.md](docs/CREDITS.md) lists the data, code, fonts and AI use. Claude (Anthropic) wrote the code, tests and docs to my plan. Code is [MIT](LICENSE). My part of the tables is CC BY 4.0, with NOAA cited: [open-data/LICENSE-DATA.md](open-data/LICENSE-DATA.md).
